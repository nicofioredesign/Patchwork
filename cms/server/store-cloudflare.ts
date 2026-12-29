import type { CmsDoc } from '../core/types.ts'
import type { Plan } from '../core/publish.ts'
import type { Bindings } from './hosting.ts'
import type { GuestLink, LogEntry, Presence, Store, User } from './store.ts'

const TABLES = [
  `create table if not exists cms_docs (kind text primary key, rev integer not null, doc text not null, updated_at text not null)`,
  `create table if not exists cms_versions (id integer primary key autoincrement, rev integer not null, doc text not null, at text not null)`,
  `create table if not exists cms_users (id text primary key, email text not null unique, data text not null)`,
  `create table if not exists cms_links (id text primary key, data text not null)`,
  `create table if not exists cms_plans (id text primary key, data text not null, doc text not null)`,
  `create table if not exists cms_presence (id text primary key, at integer not null, data text not null)`,
  `create table if not exists cms_log (id integer primary key autoincrement, at text not null, who text not null, what text not null)`,
  `create table if not exists cms_attempts (key text not null, at integer not null)`,
  `create index if not exists cms_attempts_key on cms_attempts (key, at)`,
]
const FILE = { httpMetadata: (type: string) => ({ httpMetadata: { contentType: type, cacheControl: 'public, max-age=31536000, immutable' } }) }

/** D1 per contenuti, utenti e registro; R2 per i file. Le tabelle si creano da sole al primo avvio. */
export function cloudflareStore({ CMS_DB: db, CMS_FILES: files }: Bindings): Store {
  let ready: Promise<unknown> | undefined
  const q = async (sql: string, ...v: unknown[]) => { await (ready ??= db.batch(TABLES.map(t => db.prepare(t))).catch(e => { ready = undefined; throw e })); return db.prepare(sql).bind(...v) }
  const now = () => new Date().toISOString()
  const text = (doc: CmsDoc) => { const s = JSON.stringify(doc); if (new TextEncoder().encode(s).length > 1_900_000) throw new Error('Il sito supera i 2 MB che D1 accetta per riga.'); return s }
  const one = async (kind: string) => { const r = await (await q('select doc from cms_docs where kind = ?', kind)).first<{ doc: string }>(); return r ? JSON.parse(r.doc) as CmsDoc : null }
  const seed = async () => (await import('../../content/site.json')).default as unknown as CmsDoc
  // se due richieste arrivano insieme al primo avvio, vale quella che scrive per prima
  const draft = async () => (await one('draft')) ?? (await (await q('insert or ignore into cms_docs (kind, rev, doc, updated_at) values (?, ?, ?, ?)', 'draft', (await seed()).rev, text(await seed()), now())).run(), (await one('draft'))!)
  const change = async <T extends { v?: number }>(table: 'cms_users' | 'cms_links', id: string, fn: (x: T) => T | null): Promise<T | null> => {
    for (let i = 0; i < 6; i++) {
      const old = (await (await q(`select data from ${table} where id = ?`, id)).first<{ data: string }>())?.data; if (!old) return null
      const cur = JSON.parse(old) as T, n = fn(cur); if (!n) return null
      const next = { ...n, v: (cur.v ?? 0) + 1 }
      if ((await (await q(`update ${table} set data = ? where id = ? and data = ?`, JSON.stringify(next), id, old)).run()).meta.changes === 1) return next
    }
    throw new Error('Troppe modifiche contemporanee.')
  }
  return {
    draft,
    published: async () => (await one('published')) ?? seed(),
    plans: async () => (await (await q('select data from cms_plans')).all<{ data: string }>()).results.map(r => JSON.parse(r.data) as Plan),
    planned: async id => { const r = await (await q('select doc from cms_plans where id = ?', id)).first<{ doc: string }>(); return r ? JSON.parse(r.doc) : null },
    putPlan: async (p, doc) => { await (doc ? await q('insert into cms_plans (id, data, doc) values (?, ?, ?)', p.id, JSON.stringify(p), text(doc)) : await q('update cms_plans set data = ? where id = ?', JSON.stringify(p), p.id)).run() },
    dropPlan: async id => (await (await q('delete from cms_plans where id = ?', id)).run()).meta.changes === 1,
    publishedRev: async () => (await (await q("select rev from cms_docs where kind = 'published'")).first<{ rev: number }>())?.rev ?? 0,
    rev: async () => (await (await q("select rev from cms_docs where kind = 'draft'")).first<{ rev: number }>())?.rev ?? (await draft()).rev,
    save: async (doc, rev) => (await (await q("update cms_docs set rev = ?, doc = ?, updated_at = ? where kind = 'draft' and rev = ?", doc.rev, text(doc), now(), rev)).run()).meta.changes === 1,
    async publish(doc) {
      const s = text(doc)
      await db.batch([
        await q("insert into cms_docs (kind, rev, doc, updated_at) values ('published', ?, ?, ?) on conflict (kind) do update set rev = excluded.rev, doc = excluded.doc, updated_at = excluded.updated_at", doc.rev, s, now()),
        await q('insert into cms_versions (rev, doc, at) values (?, ?, ?)', doc.rev, s, now()),
        await q('delete from cms_versions where id not in (select id from cms_versions order by id desc limit 30)'),
      ])
    },
    history: async () => (await (await q('select id, at, rev from cms_versions order by id desc limit 30')).all<{ id: number; at: string; rev: number }>()).results.map(v => ({ ...v, id: String(v.id) })),
    version: async id => { if (!/^\d+$/.test(id)) return null; const r = await (await q('select doc from cms_versions where id = ?', Number(id))).first<{ doc: string }>(); return r ? JSON.parse(r.doc) : null },

    async upload(name, type, data) { await files.put(name, data, FILE.httpMetadata(type)); return `/uploads/${name}` },
    async file(name, range) {
      const head = range ? await files.head(name) : null
      if (range && !head) return null
      const from = range ? range.from ?? Math.max(0, head!.size - (range.last ?? 0)) : 0, to = range ? Math.min(range.to ?? head!.size - 1, head!.size - 1) : 0
      if (range && from > to) return { size: head!.size, type: '', body: null }
      const o = await files.get(name, range ? { range: { offset: from, length: to - from + 1 } } : undefined)
      return o && { size: o.size, type: o.httpMetadata?.contentType ?? 'application/octet-stream', body: o.body, ...(range ? { from, to } : {}) }
    },
    // i file grandi arrivano a pezzi: un Worker non può tenerli in memoria né ricevere più di 100 MB alla volta
    parts: {
      start: async (name, type) => (await files.createMultipartUpload(name, FILE.httpMetadata(type))).uploadId,
      put: async (name, id, n, data) => (await files.resumeMultipartUpload(name, id).uploadPart(n, data)).etag,
      async done(name, id, tags) {
        await files.resumeMultipartUpload(name, id).complete(tags.map((etag, i) => ({ partNumber: i + 1, etag })))
        const o = await files.get(name, { range: { offset: 0, length: 16 } })
        return { url: `/uploads/${name}`, size: o!.size, head: new Uint8Array(await o!.arrayBuffer()) }
      },
      remove: name => files.delete(name),
    },

    users: async () => (await (await q('select data from cms_users')).all<{ data: string }>()).results.map(r => JSON.parse(r.data) as User),
    updateUser: (id, fn) => change<User>('cms_users', id, fn),
    addUser: async u => { await (await q('insert into cms_users (id, email, data) values (?, ?, ?)', u.id, u.email, JSON.stringify(u))).run() },
    deleteUser: async id => { await (await q('delete from cms_users where id = ?', id)).run() },
    links: async () => (await (await q('select data from cms_links')).all<{ data: string }>()).results.map(r => JSON.parse(r.data) as GuestLink),
    updateLink: (id, fn) => change<GuestLink>('cms_links', id, fn),
    addLink: async l => { await (await q('insert into cms_links (id, data) values (?, ?)', l.id, JSON.stringify(l))).run() },
    deleteLink: async id => { await (await q('delete from cms_links where id = ?', id)).run() },
    async here(p, since) {
      await (await q('insert into cms_presence (id, at, data) values (?, ?, ?) on conflict (id) do update set at = excluded.at, data = excluded.data', `${p.who}/${p.tab}`, p.at, JSON.stringify(p))).run()
      if (Math.random() < .02) await (await q('delete from cms_presence where at < ?', since - 36e5)).run()
      return (await (await q('select data from cms_presence where at > ? limit 40', since)).all<{ data: string }>()).results.map(r => JSON.parse(r.data) as Presence)
    },
    gone: async (tab, who) => { await (await q('delete from cms_presence where id = ?', `${who}/${tab}`)).run() },
    log: async e => { await db.batch([await q('insert into cms_log (at, who, what) values (?, ?, ?)', now(), e.who, e.what), await q('delete from cms_log where id <= (select max(id) from cms_log) - 500')]) },
    logs: async () => (await (await q('select at, who, what from cms_log order by id desc limit 200')).all<LogEntry>()).results,
    async attempts(key, ms) {
      await db.batch([await q('insert into cms_attempts (key, at) values (?, ?)', key, Date.now()), await q('delete from cms_attempts where at < ?', Date.now() - 864e5)])
      return (await (await q('select count(*) as n from cms_attempts where key = ? and at > ?', key, Date.now() - ms)).first<{ n: number }>())!.n
    },
    clearAttempts: async key => { await (await q('delete from cms_attempts where key = ?', key)).run() },
  }
}
