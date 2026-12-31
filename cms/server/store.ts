import type { Passkey } from './passkey.ts'
import type { Day, Row, Totals, Visit } from '../core/stats.ts'
import type { CmsDoc } from '../core/types.ts'
import { apply, type Plan } from '../core/publish.ts'
import type { Persona } from '../core/guard.ts'
import { bindings, building, hosting } from './hosting.ts'

/** Un assistente AI collegato con l'account di una persona. h = impronta della chiave, last = 0 se non è ancora stato usato. */
export interface App { id: string; name: string; at: number; last: number; sv: number; h: string }
export interface User { /** account Google collegato */ google?: { sub: string; email: string }; apps?: App[]; keys?: Passkey[]; id: string; email: string; name: string; role: Persona; /** false = le modifiche restano in bozza */ publish?: boolean; /** solo SEO: può cambiare anche i testi */ testi?: boolean; hash: string; /** aumenta quando si chiudono tutte le sessioni */ sv: number; owner?: boolean; envMark?: string; totp?: string; lastStep?: number; recovery?: string[]; lastLogin?: string; /** recupero password: impronta del codice e scadenza */ reset?: { h: string; exp: number }; /** sessioni chiuse con Esci, fino alla loro scadenza naturale */ out?: [string, number][]; /** cresce a ogni modifica della riga */ v?: number }
/** Un accesso a tempo. Si salva solo l'impronta del codice: chi legge l'archivio non può ricavare il link. */
export interface GuestLink { id: string; hash: string; name: string; role: Exclude<Persona, 'full'>; publish: boolean; testi?: boolean; exp: number; once: boolean; sv: number; by: string; at: string; uses: number; lastUse?: string; /** chi l'ha creato: se perde l'accesso completo, il link smette di valere */ byId?: string; out?: [string, number][]; v?: number }
/** Chi ha lo studio aperto adesso e cosa sta guardando. Dura pochi secondi, non è un registro. */
export interface Presence { tab: string; who: string; name: string; at: number; view: string; sel: string; inner: string; path: string; writing: boolean }
export interface LogEntry { at?: string; who: string; what: string }
export interface StoredFile { size: number; type: string; body: BodyInit | null; from?: number; to?: number }
export interface Version { id: string; at: string; rev: number }
export interface Store {
  draft(): Promise<CmsDoc>
  /** fresh = senza cache, per chi sta per scriverci sopra */
  published(fresh?: boolean): Promise<CmsDoc>
  publishedRev(): Promise<number>
  /** Solo il numero di revisione della bozza: si chiede spesso, quindi non rilegge tutto il sito. */
  rev(): Promise<number>
  /** Scrive la bozza solo se la revisione è ancora quella letta. */
  save(doc: CmsDoc, expectedRev: number): Promise<boolean>
  publish(doc: CmsDoc): Promise<void>
  /** Pubblicazioni programmate, senza il documento. */
  plans(fresh?: boolean): Promise<Plan[]>
  planned(id: string): Promise<CmsDoc | null>
  /** Crea, oppure aggiorna se l'id c'è già (senza doc cambia solo i dati). */
  putPlan(p: Plan, doc?: CmsDoc): Promise<void>
  /** true a una sola delle richieste che provano a toglierla insieme: è quella che la pubblica. */
  dropPlan(id: string): Promise<boolean>
  history(): Promise<Version[]>
  version(id: string): Promise<CmsDoc | null>
  upload(name: string, type: string, data: Uint8Array): Promise<string>
  /** Indirizzo firmato per caricare i file grandi direttamente nello storage, senza passare dal server. */
  uploadUrl?(name: string): Promise<{ put: string; url: string }>
  /** File serviti dal sito stesso su /uploads (assente se lo storage ha un indirizzo suo). */
  file?(name: string, range?: { from?: number; to?: number; last?: number }): Promise<StoredFile | null>
  /** Caricamento a pezzi, per i file grandi. */
  parts?: { start(name: string, type: string): Promise<string>; put(name: string, id: string, n: number, data: Uint8Array): Promise<string>; done(name: string, id: string, tags: string[]): Promise<{ url: string; size: number; head: Uint8Array }>; remove(name: string): Promise<void> }
  users(): Promise<User[]>
  /** Aggiunge. Per modificare c'è updateUser. */
  addUser(u: User): Promise<void>
  /** Rilegge la riga, la modifica e la scrive solo se nel frattempo non è cambiata. Una riga eliminata non torna in vita. null = non fatto. */
  updateUser(id: string, fn: (u: User) => User | null): Promise<User | null>
  deleteUser(id: string): Promise<void>
  links(): Promise<GuestLink[]>
  addLink(l: GuestLink): Promise<void>
  updateLink(id: string, fn: (l: GuestLink) => GuestLink | null): Promise<GuestLink | null>
  deleteLink(id: string): Promise<void>
  /** Segna la presenza di questa finestra e restituisce quelle viste da poco. */
  here(p: Presence, since: number): Promise<Presence[]>
  gone(tab: string, who: string): Promise<void>
  log(e: LogEntry): Promise<void>
  logs(): Promise<LogEntry[]>
  /** Registra un tentativo e dice quanti ce ne sono stati nella finestra di tempo. */
  attempts(key: string, windowMs: number): Promise<number>
  clearAttempts(key: string): Promise<void>
  /** Statistiche: contatori che crescono, mai righe per persona. */
  count(day: string, rows: Row[]): Promise<void>
  counted(from: string, to: string): Promise<Totals>
  /** Visite di chi ha dato il consenso, con una scadenza. */
  addVisit(v: Visit): Promise<void>
  visits(since: number, until: number, max: number): Promise<Visit[]>
  /** Chi ritira il consenso porta via anche ciò che è già arrivato. */
  forgetVisitor(v: string): Promise<void>
  sweepStats(beforeDay: string, before: number): Promise<void>
}

/** L'archivio si sceglie da solo in base a dove gira il sito:
 *  Cloudflare con D1 e R2 collegati → Cloudflare; variabili di Supabase → Supabase; altrimenti i file del progetto. */
let chosen: Promise<Store> | undefined
export type Storage = 'cloudflare' | 'supabase' | 'file'
let kind: Storage = 'file'
export const storage = async () => { await pick(); return kind }
const pick = () => chosen ??= (async () => {
  const b = await bindings()
  if (b) { kind = 'cloudflare'; return (await import('./store-cloudflare.ts')).cloudflareStore(b) }
  const { CMS_SUPABASE_URL: url, CMS_SUPABASE_KEY: key } = process.env
  if (url && key) { kind = 'supabase'; return supabaseStore(url.replace(/\/$/, ''), key, process.env.CMS_SITE ?? 'default') }
  if (hosting() === 'cloudflare' && !building()) throw new Error('Mancano i collegamenti CMS_DB (D1) e CMS_FILES (R2) nella configurazione di wrangler. Lancia: npm run cms:cloudflare')
  return fileStore()
})().catch(e => { chosen = undefined; throw e })
/** Si usa subito, senza attese: ogni metodo aspetta da sé che l'archivio sia pronto. */
const lazy = new Proxy({} as Store, { get: (_, m: string) => async (...a: unknown[]) => ((await pick()) as any)[m](...a) })
export const getStore = () => lazy
/** Il sito come lo vede chi lo visita: la versione online più le pubblicazioni programmate già scadute.
 *  Così escono in orario anche se nessuno ha lo studio aperto; la prima volta che lo studio parla col server vengono salvate davvero. */
export async function livePublished(): Promise<CmsDoc> {
  let doc = await lazy.published()
  try { for (const p of (await lazy.plans()).filter(p => p.at <= Date.now()).sort((a, b) => a.at - b.at)) { const d = await lazy.planned(p.id); if (d) doc = apply(doc, p, d) } } catch (e) { console.error('[cms] pubblicazione programmata', e) }
  return doc
}
/** Le capacità che non tutti gli archivi hanno. */
export const extras = async () => { const s = await pick(); return { uploadUrl: s.uploadUrl, parts: s.parts, file: s.file } }

/* ---------- File: content/*.json e public/uploads, versionati con git ---------- */
function fileStore(): Store {
  const io = async () => {
    const [fs, path] = await Promise.all([import('node:fs/promises'), import('node:path')])
    const dir = path.join(/* turbopackIgnore: true */ process.cwd(), 'content')
    return { fs, path, dir, up: path.join(/* turbopackIgnore: true */ process.cwd(), 'public', 'uploads') }
  }
  const read = async (f: string): Promise<CmsDoc | null> => {
    const { fs, path, dir } = await io()
    try { return JSON.parse(await fs.readFile(path.join(dir, f), 'utf8')) } catch (e: any) { if (e.code === 'ENOENT') return null; throw e }
  }
  const write = async (f: string, doc: CmsDoc) => {
    const { fs, path, dir } = await io(), dest = path.join(dir, f), tmp = `${dest}.${process.pid}.tmp`
    await fs.mkdir(path.dirname(dest), { recursive: true })
    await fs.writeFile(tmp, JSON.stringify(doc, null, 2)); await fs.rename(tmp, dest)
  }
  const draft = async () => (await read('draft.json')) ?? (await read('site.json')) ?? Promise.reject(new Error('Manca content/site.json.'))
  const published = async () => (await read('site.json')) ?? draft()
  // utenti e registro stanno in .cms/, fuori da git
  const priv = async <T,>(f: string, d: T): Promise<T> => { const { fs, path } = await io(); try { return JSON.parse(await fs.readFile(path.join(/* turbopackIgnore: true */ process.cwd(), '.cms', f), 'utf8')) } catch (e: any) { if (e.code === 'ENOENT') return d; throw e } }
  const keep = async (f: string, v: unknown) => { const { fs, path } = await io(), d = path.join(/* turbopackIgnore: true */ process.cwd(), '.cms'); await fs.mkdir(d, { recursive: true, mode: 0o700 }); await fs.writeFile(path.join(d, `${f}.tmp`), JSON.stringify(v, null, 2), { mode: 0o600 }); await fs.rename(path.join(d, `${f}.tmp`), path.join(d, f)) }
  let line: Promise<unknown> = Promise.resolve()
  const turn = <T,>(f: () => Promise<T>) => { const p = line.then(f, f); line = p.catch(() => {}); return p }
  // ciò che arriva si tiene da parte e una volta al secondo si somma al file del mese: il file resta la sola verità
  const extra = new Map<string, Map<string, [number, number]>>(), month = async (ym: string) => { const m = new Map(Object.entries(await priv<Record<string, [number, number]>>(`stats-${ym}.json`, {}))); for (const [k, v] of extra.get(ym) ?? []) { const o = m.get(k) ?? [0, 0]; m.set(k, [o[0] + v[0], o[1] + v[1]]) } return m }
  const later = (ym: string) => { setTimeout(() => void turn(async () => { const m = await month(ym); extra.delete(ym); await keep(`stats-${ym}.json`, Object.fromEntries(m)) }).catch(e => console.error('[cms] statistiche', e)), 1000) }
  const diary = async (): Promise<Visit[]> => { const { fs, path } = await io(), t = await fs.readFile(path.join(/* turbopackIgnore: true */ process.cwd(), '.cms', 'visits.jsonl'), 'utf8').catch(() => ''); return t.split('\n').flatMap(l => { try { return l ? [JSON.parse(l) as Visit] : [] } catch { return [] } }) }
  const rewrite = async (l: Visit[]) => { const { fs, path } = await io(), f = path.join(/* turbopackIgnore: true */ process.cwd(), '.cms', 'visits.jsonl'); if (!l.length) return void await fs.rm(f, { force: true }); await fs.writeFile(`${f}.tmp`, l.map(v => JSON.stringify(v) + '\n').join(''), { mode: 0o600 }); await fs.rename(`${f}.tmp`, f) }
  const tries = new Map<string, number[]>(), live = new Map<string, Presence>()
  const add = <T extends { id: string }>(f: string, x: T, clash: (o: T) => boolean) => turn(async () => { const l = await priv<T[]>(f, []); if (l.some(clash)) throw new Error('Esiste già.'); await keep(f, [...l, x]) })
  const update = <T extends { id: string; v?: number }>(f: string, id: string, fn: (x: T) => T | null) => turn(async () => { const l = await priv<T[]>(f, []), i = l.findIndex(x => x.id === id), n = i < 0 ? null : fn(l[i]); if (!n) return null; l[i] = { ...n, v: (l[i].v ?? 0) + 1 }; await keep(f, l); return l[i] })
  return {
    draft, published,
    users: () => priv<User[]>('users.json', []),
    addUser: u => add<User>('users.json', u, o => o.id === u.id || o.email === u.email), updateUser: (id, fn) => update<User>('users.json', id, fn),
    deleteUser: id => turn(async () => keep('users.json', (await priv<User[]>('users.json', [])).filter(x => x.id !== id))),
    links: () => priv<GuestLink[]>('links.json', []),
    addLink: l => add<GuestLink>('links.json', l, o => o.id === l.id), updateLink: (id, fn) => update<GuestLink>('links.json', id, fn),
    deleteLink: id => turn(async () => keep('links.json', (await priv<GuestLink[]>('links.json', [])).filter(x => x.id !== id))),
    async here(p, since) { live.set(`${p.who}/${p.tab}`, p); for (const [k, x] of live) if (x.at < since) live.delete(k); return [...live.values()] },
    async gone(tab, who) { live.delete(`${who}/${tab}`) },
    log: e => turn(async () => keep('log.json', [{ at: new Date().toISOString(), ...e }, ...await priv<LogEntry[]>('log.json', [])].slice(0, 300))),
    logs: () => priv<LogEntry[]>('log.json', []),
    async attempts(key, ms) { if (tries.size > 5000) for (const [k, t] of tries) if (t.at(-1)! < Date.now() - 36e5) tries.delete(k); const l = [...(tries.get(key) ?? []).filter(t => t > Date.now() - ms), Date.now()]; tries.set(key, l); return l.length },
    async clearAttempts(key) { tries.delete(key) },
    // un file al mese
    count: async (day, rows) => { const ym = day.slice(0, 7); let m = extra.get(ym); if (!m) { extra.set(ym, m = new Map()); later(ym) } for (const r of rows) { const k = [day, r.p, r.k, r.e, r.d].join(' '), o = m.get(k) ?? [0, 0]; m.set(k, [o[0] + r.n, o[1] + r.s]) } },
    counted: (from, to) => turn(async () => {
      const rows = new Map<string, Row>(), days = new Map<string, Day>(), up = <T extends { n: number; s: number }>(m: Map<string, T>, k: string, o: T) => { const x = m.get(k); if (x) { x.n += o.n; x.s += o.s } else m.set(k, o) }
      for (let ym = from.slice(0, 7); ym <= to.slice(0, 7); ym = new Date(Date.UTC(+ym.slice(0, 4), +ym.slice(5), 1)).toISOString().slice(0, 7)) for (const [key, [n, s]] of await month(ym)) {
        const [day, p, k, e, d] = key.split(' ') as [string, string, Row['k'], string, Row['d']]; if (day < from || day > to) continue
        up(rows, `${p} ${k} ${e} ${d}`, { p, k, e, d, n, s }); if (k === 'view' || k === 'arr' || k === 'fo') up(days, `${day} ${k} ${d}`, { day, k, d, n, s })
      }
      return { rows: [...rows.values()], days: [...days.values()] }
    }),
    addVisit: v => turn(async () => { const { fs, path } = await io(), d = path.join(/* turbopackIgnore: true */ process.cwd(), '.cms'); await fs.mkdir(d, { recursive: true, mode: 0o700 }); await fs.appendFile(path.join(d, 'visits.jsonl'), JSON.stringify(v) + '\n', { mode: 0o600 }) }),
    visits: async (since, until, max) => (await diary()).filter(v => v.at >= since && v.at < until).slice(-max),
    forgetVisitor: v => turn(async () => rewrite((await diary()).filter(x => x.v !== v))),
    sweepStats: (day, before) => turn(async () => { await rewrite((await diary()).filter(v => v.at >= before)); const { fs, path } = await io(), d = path.join(/* turbopackIgnore: true */ process.cwd(), '.cms'); for (const f of await fs.readdir(d).catch(() => [] as string[])) { const ym = f.match(/^stats-(\d{4}-\d\d)\.json$/)?.[1]; if (ym && ym < day.slice(0, 7)) await fs.unlink(path.join(d, f)) } }),
    plans: async () => (await priv<{ plan: Plan }[]>('plans.json', [])).map(x => x.plan),
    planned: async id => (await priv<{ plan: Plan; doc: CmsDoc }[]>('plans.json', [])).find(x => x.plan.id === id)?.doc ?? null,
    putPlan: (plan, doc) => turn(async () => { const l = await priv<{ plan: Plan; doc: CmsDoc }[]>('plans.json', []), i = l.findIndex(x => x.plan.id === plan.id); if (i >= 0) l[i] = { plan, doc: doc ?? l[i].doc }; else if (doc) l.push({ plan, doc }); await keep('plans.json', l) }),
    dropPlan: id => turn(async () => { const l = await priv<{ plan: Plan }[]>('plans.json', []), n = l.filter(x => x.plan.id !== id); if (n.length === l.length) return false; await keep('plans.json', n); return true }),
    publishedRev: async () => (await read('site.json'))?.rev ?? 0, rev: async () => (await draft()).rev,
    async save(doc, rev) { if ((await draft()).rev !== rev) return false; await write('draft.json', doc); return true },
    async publish(doc) {
      await write('site.json', doc)
      await write(`history/${new Date().toISOString().replace(/[:.]/g, '-')}_${doc.rev}.json`, doc)
      const { fs, path, dir } = await io(), h = path.join(dir, 'history')
      for (const f of (await fs.readdir(h)).filter(f => f.endsWith('.json')).sort().reverse().slice(30)) await fs.unlink(path.join(h, f))
    },
    async history() {
      const { fs, path, dir } = await io()
      const files = await fs.readdir(path.join(dir, 'history')).catch(() => [] as string[])
      return files.filter(f => f.endsWith('.json')).sort().reverse().map(f => {
        const [t, r] = f.slice(0, -5).split('_')
        return { id: f.slice(0, -5), at: t.replace(/T(\d\d)-(\d\d)-(\d\d)-(\d+)Z/, 'T$1:$2:$3.$4Z'), rev: Number(r) }
      })
    },
    version: async id => /^[\w-]+$/.test(id) ? read(`history/${id}.json`) : null,
    async upload(name, _type, data) {
      const { fs, path, up } = await io()
      await fs.mkdir(up, { recursive: true }); await fs.writeFile(path.join(up, name), data)
      return `/uploads/${name}`
    },
    async file(name, range) {
      const { fs, path, up } = await io(), f = path.join(up, name), st = await fs.stat(f).catch(() => null); if (!st?.isFile()) return null
      const from = range ? range.from ?? Math.max(0, st.size - (range.last ?? 0)) : 0, to = range ? Math.min(range.to ?? st.size - 1, st.size - 1) : st.size - 1
      if (from > to) return { size: st.size, type: '', body: null }
      const h = await fs.open(f)
      try { const b = new Uint8Array(to - from + 1); await h.read(b, 0, b.length, from); return { size: st.size, type: '', body: b, ...(range ? { from, to } : {}) } } finally { await h.close() }
    },
  }
}

/* ---------- Supabase: tabella cms_docs + bucket "cms" (vedi cms/supabase.sql) ---------- */
function supabaseStore(url: string, key: string, site: string): Store {
  const H = { apikey: key, ...(key.startsWith('sb_') ? {} : { Authorization: `Bearer ${key}` }) }
  const rest = async (path: string, init: RequestInit & { next?: any } = {}) => {
    const r = await fetch(`${url}/rest/v1/${path}`, { cache: 'no-store', ...init, headers: { ...H, 'Content-Type': 'application/json', ...init.headers } } as RequestInit)
    if (!r.ok) throw new Error(`Supabase ${r.status}: ${(await r.text()).slice(0, 300)}`)
    const t = await r.text(); return t ? JSON.parse(t) : null
  }
  const s = encodeURIComponent(site), CACHED = { cache: 'force-cache', next: { tags: ['cms'], revalidate: 60 } } satisfies RequestInit & { next?: any }
  const one = async (kind: string, init = {}) => (await rest(`cms_docs?site=eq.${s}&kind=eq.${kind}&select=doc`, init))?.[0]?.doc as CmsDoc | undefined
  const seed = async () => (await import('../../content/site.json')).default as unknown as CmsDoc
  const put = (kind: string, doc: CmsDoc) => rest('cms_docs?on_conflict=site,kind', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates' }, body: JSON.stringify({ site, kind, rev: doc.rev, doc, updated_at: new Date().toISOString() }) })
  const draft = async () => { const d = await one('draft'); if (d) return d; const first = await seed(); await put('draft', first); return first }
  const now = () => new Date().toISOString()
  const change = async <T extends { v?: number }>(table: string, id: string, fn: (x: T) => T | null): Promise<T | null> => {
    const row = `${table}?site=eq.${s}&id=eq.${encodeURIComponent(id)}`
    for (let i = 0; i < 6; i++) {
      const cur = (await rest(`${row}&select=data`))?.[0]?.data as T | undefined, n = cur && fn(cur); if (!n) return null
      const next = { ...n, v: (cur.v ?? 0) + 1 }
      if ((await rest(`${row}&data->>v=${cur.v === undefined ? 'is.null' : `eq.${cur.v}`}`, { method: 'PATCH', headers: { Prefer: 'return=representation' }, body: JSON.stringify({ data: next }) }))?.length === 1) return next
    }
    throw new Error('Troppe modifiche contemporanee.')
  }
  return {
    users: async () => (await rest(`cms_users?site=eq.${s}&select=data`)).map((r: any) => r.data),
    updateUser: (id, fn) => change<User>('cms_users', id, fn),
    addUser: u => rest('cms_users', { method: 'POST', body: JSON.stringify({ site, id: u.id, email: u.email, data: u }) }),
    deleteUser: id => rest(`cms_users?site=eq.${s}&id=eq.${encodeURIComponent(id)}`, { method: 'DELETE' }),
    links: async () => (await rest(`cms_links?site=eq.${s}&select=data`)).map((r: any) => r.data),
    updateLink: (id, fn) => change<GuestLink>('cms_links', id, fn),
    addLink: l => rest('cms_links', { method: 'POST', body: JSON.stringify({ site, id: l.id, data: l }) }),
    deleteLink: id => rest(`cms_links?site=eq.${s}&id=eq.${encodeURIComponent(id)}`, { method: 'DELETE' }),
    async here(p, since) {
      await rest('cms_presence?on_conflict=site,id', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates' }, body: JSON.stringify({ site, id: `${p.who}/${p.tab}`, at: p.at, data: p }) })
      if (Math.random() < .02) await rest(`cms_presence?at=lt.${since - 36e5}`, { method: 'DELETE' })
      return (await rest(`cms_presence?site=eq.${s}&at=gt.${since}&select=data`)).map((r: any) => r.data)
    },
    gone: (tab, who) => rest(`cms_presence?site=eq.${s}&id=eq.${encodeURIComponent(`${who}/${tab}`)}`, { method: 'DELETE' }),
    async log(e) {
      await rest('cms_log', { method: 'POST', body: JSON.stringify({ site, at: now(), who: e.who, what: e.what }) })
      if (Math.random() < .05) await rest(`cms_log?site=eq.${s}&at=lt.${new Date(Date.now() - 180 * 864e5).toISOString()}`, { method: 'DELETE' })
    },
    logs: () => rest(`cms_log?site=eq.${s}&select=at,who,what&order=at.desc&limit=200`),
    async attempts(key, ms) {
      const k = encodeURIComponent(key)
      await rest('cms_attempts', { method: 'POST', body: JSON.stringify({ site, key, at: now() }) })
      await rest(`cms_attempts?at=lt.${new Date(Date.now() - 864e5).toISOString()}`, { method: 'DELETE' })
      return (await rest(`cms_attempts?site=eq.${s}&key=eq.${k}&at=gt.${new Date(Date.now() - ms).toISOString()}&select=at`)).length
    },
    clearAttempts: key => rest(`cms_attempts?site=eq.${s}&key=eq.${encodeURIComponent(key)}`, { method: 'DELETE' }),
    count: async (day, rows) => { await rest('rpc/cms_stats_add', { method: 'POST', body: JSON.stringify({ p_site: site, p_day: day, p_rows: rows }) }) },
    counted: (from, to) => rest('rpc/cms_stats_read', { method: 'POST', body: JSON.stringify({ p_site: site, p_from: from, p_to: to }) }),
    addVisit: v => rest('cms_visits', { method: 'POST', body: JSON.stringify({ site, at: v.at, visitor: v.v, data: v }) }),
    // PostgREST dà mille righe alla volta
    async visits(since, until, max) { const out: Visit[] = []; for (let i = 0; i < max; i += 1000) { const l = await rest(`cms_visits?site=eq.${s}&at=gte.${since}&at=lt.${until}&select=data&order=at.desc,id.desc&offset=${i}&limit=${Math.min(1000, max - i)}`); out.push(...l.map((r: any) => r.data)); if (l.length < 1000) break } return out.reverse() },
    forgetVisitor: v => rest(`cms_visits?site=eq.${s}&visitor=eq.${encodeURIComponent(v)}`, { method: 'DELETE' }),
    async sweepStats(day, before) { await rest(`cms_stats?site=eq.${s}&day=lt.${day}`, { method: 'DELETE' }); await rest(`cms_visits?site=eq.${s}&at=lt.${before}`, { method: 'DELETE' }) },
    async uploadUrl(name) {
      const path = `${s}/${encodeURIComponent(name)}`, r = await fetch(`${url}/storage/v1/object/upload/sign/cms/${path}`, { method: 'POST', headers: { ...H, 'Content-Type': 'application/json' }, body: '{}' })
      if (!r.ok) throw new Error(`Supabase storage ${r.status}`)
      return { put: `${url}/storage/v1${(await r.json()).url}`, url: `${url}/storage/v1/object/public/cms/${path}` }
    },
    draft,
    published: async fresh => (await one('published', fresh ? {} : CACHED)) ?? seed(),
    plans: async fresh => (await rest(`cms_plans?site=eq.${s}&select=data`, fresh ? {} : CACHED)).map((r: any) => r.data),
    planned: async id => (await rest(`cms_plans?site=eq.${s}&id=eq.${encodeURIComponent(id)}&select=doc`, CACHED))?.[0]?.doc ?? null,
    putPlan: (p, doc) => doc ? rest('cms_plans', { method: 'POST', body: JSON.stringify({ site, id: p.id, data: p, doc }) }) : rest(`cms_plans?site=eq.${s}&id=eq.${encodeURIComponent(p.id)}`, { method: 'PATCH', body: JSON.stringify({ data: p }) }),
    dropPlan: async id => (await rest(`cms_plans?site=eq.${s}&id=eq.${encodeURIComponent(id)}&select=id`, { method: 'DELETE', headers: { Prefer: 'return=representation' } }))?.length === 1,
    publishedRev: async () => (await rest(`cms_docs?site=eq.${s}&kind=eq.published&select=rev`))?.[0]?.rev ?? 0,
    rev: async () => (await rest(`cms_docs?site=eq.${s}&kind=eq.draft&select=rev`))?.[0]?.rev ?? (await draft()).rev,
    async save(doc, rev) {
      const rows = await rest(`cms_docs?site=eq.${s}&kind=eq.draft&rev=eq.${rev}`, { method: 'PATCH', headers: { Prefer: 'return=representation' }, body: JSON.stringify({ rev: doc.rev, doc, updated_at: new Date().toISOString() }) })
      return rows?.length === 1
    },
    async publish(doc) { await put('published', doc); await rest('cms_versions', { method: 'POST', body: JSON.stringify({ site, rev: doc.rev, doc }) })
      // si tengono le ultime 30, come nello studio: senza, ogni pubblicazione aggiunge una copia intera del sito per sempre
      const old = (await rest(`cms_versions?site=eq.${s}&select=id&order=id.desc&offset=30&limit=1`))?.[0]?.id; if (old) await rest(`cms_versions?site=eq.${s}&id=lte.${old}`, { method: 'DELETE' }) },
    history: async () => (await rest(`cms_versions?site=eq.${s}&select=id,at,rev&order=at.desc&limit=30`)).map((v: any) => ({ ...v, id: String(v.id) })),
    version: async id => /^\d+$/.test(id) ? (await rest(`cms_versions?site=eq.${s}&id=eq.${id}&select=doc`))?.[0]?.doc ?? null : null,
    async upload(name, type, data) {
      const path = `${s}/${encodeURIComponent(name)}`
      const r = await fetch(`${url}/storage/v1/object/cms/${path}`, { method: 'POST', headers: { ...H, 'Content-Type': type, 'cache-control': '31536000' }, body: data as BodyInit })
      if (!r.ok) throw new Error(`Caricamento non riuscito (${r.status}).`)
      return `${url}/storage/v1/object/public/cms/${path}`
    },
  }
}
