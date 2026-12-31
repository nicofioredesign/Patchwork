import { BISCOTTO, linguaStudio } from '../core/lingua.ts'
import { revalidatePath, revalidateTag } from 'next/cache'
import type { Asset, CmsDoc } from '../core/types.ts'
import type { Cms } from '../runtime/define.ts'
import { applyOps, CmsError, uid, type Op } from '../core/ops.ts'
import { problem } from '../core/check.ts'
import { guard, unsafeSvg, type Role } from '../core/guard.ts'
import { account, AuthError, enterLink, guestHost, forgot, googleBack, googleStart, hostAllowed, isOpen, linksReady, login, logout, mine, passkeyLogin, passkeyStart, porte, publicLink, publicUser, resetPassword, sameOrigin, second, setupProblem, whoIs, type Who } from './auth.ts'
import { chiMcp, nuovoIndirizzo } from './mcp.ts'
import { rispondi, strumenti } from '../core/mcp.ts'
import { accessOn } from './access.ts'
import { hosting, rete } from './hosting.ts'
import { googleOn } from './google.ts'
import { mailer } from './mail.ts'
import { extras, getStore, storage, type User } from './store.ts'
import { collect, stats, statsMap } from './stats.ts'
import { report } from '../core/report.ts'
import { aiModel, aiReady, ask, assist, look as guarda, okMessages } from './ai.ts'
import { LOTTO, PESO, scrivi, vistaOk } from '../core/images.ts'
import { KEY, langName, progress, rows, wrong } from '../core/i18n.ts'
import { translate } from '../core/translate.ts'
import stack from '../stack.json'
import { stamp } from '../core/visibility.ts'
import { apply, changes, compose, expand, type Plan } from '../core/publish.ts'

const json = (data: unknown, status = 200) => Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } })
const TYPES: Record<string, [Asset['type'], string]> = {
  jpg: ['image', 'image/jpeg'], jpeg: ['image', 'image/jpeg'], png: ['image', 'image/png'], webp: ['image', 'image/webp'], avif: ['image', 'image/avif'], gif: ['image', 'image/gif'], svg: ['image', 'image/svg+xml'],
  mp4: ['video', 'video/mp4'], webm: ['video', 'video/webm'], woff2: ['font', 'font/woff2'], woff: ['font', 'font/woff'], ttf: ['font', 'font/ttf'], otf: ['font', 'font/otf'], pdf: ['file', 'application/pdf'], json: ['file', 'application/json'], zip: ['file', 'application/zip'],
}
const MAX = 100 * 1024 * 1024, PART = 8 * 1024 * 1024, /** 480 MB per un video */ PARTS = 60, /** file che possono superare il limite di una sola richiesta (4,5 MB su Vercel) e si riconoscono dai primi byte */ BIG = /^[\w-]+\.(webm|mp4|pdf|gif|jpe?g|png|webp|avif)$/
/** Il contenuto deve essere davvero ciò che dice l'estensione. */
function looksLike(ext: string, d: Uint8Array) {
  const h = Buffer.from(d.subarray(0, 16)).toString('latin1'), at = (s: string, i = 0) => h.startsWith(s, i)
  switch (ext) {
    case 'jpg': case 'jpeg': return at('\xff\xd8\xff')
    case 'png': return at('\x89PNG')
    case 'gif': return at('GIF8')
    case 'webp': return at('RIFF') && at('WEBP', 8)
    case 'avif': case 'mp4': return at('ftyp', 4)
    case 'webm': return at('\x1a\x45\xdf\xa3')
    case 'woff2': return at('wOF2')
    case 'woff': return at('wOFF')
    case 'ttf': return at('\x00\x01\x00\x00') || at('true')
    case 'otf': return at('OTTO')
    case 'pdf': return at('%PDF')
    case 'zip': return at('PK')
    case 'svg': return /<svg[\s>]/i.test(new TextDecoder().decode(d.subarray(0, 4000)))
    case 'json': try { JSON.parse(new TextDecoder().decode(d)); return true } catch { return false }
  }
  return false
}
const fileName = (n: string) => {
  const ext = n.split('.').pop()!.toLowerCase(), stem = n.slice(0, -ext.length - 1).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\w-]+/g, '-').slice(0, 60) || 'file', id = uid('f')
  return { ext, id, type: Object.hasOwn(TYPES, ext) ? TYPES[ext] : null, safe: `${stem}-${id}.${ext}` }
}

/** Legge il corpo fermandosi al limite: senza, chiunque potrebbe riempire la memoria del server prima ancora di accedere. */
async function body(req: Request, max: number): Promise<Uint8Array<ArrayBuffer>> {
  if (Number(req.headers.get('content-length') ?? 0) > max) throw new AuthError('Richiesta troppo grande.', 413)
  const parts: Uint8Array[] = []; let n = 0
  const r = req.body?.getReader(); if (r) for (;;) { const { done, value } = await r.read(); if (done) break; if ((n += value.length) > max) { void r.cancel().catch(() => {}); throw new AuthError('Richiesta troppo grande.', 413) } parts.push(value) }
  const out = new Uint8Array(n); let at = 0; for (const p of parts) { out.set(p, at); at += p.length } return out
}
const SMALL = 16_000, LARGE = 6_000_000
async function read(req: Request, max = SMALL): Promise<any> {
  const t = new TextDecoder().decode(await body(req, max)); let v: unknown
  try { v = t ? JSON.parse(t) : {} } catch { throw new AuthError('Richiesta non valida.', 400) }
  if (!v || typeof v !== 'object' || Array.isArray(v)) throw new AuthError('Richiesta non valida.', 400); return v
}
/** Cosa può caricare chi non è una persona con un account: i file vanno subito online, quindi niente archivi né dati. */
const LIMITED = ['jpg', 'jpeg', 'png', 'webp', 'avif', 'gif', 'mp4', 'webm'], AI_FILES = [...LIMITED, 'svg', 'woff2', 'pdf']

/** Ogni traduzione costa: tetto per persona, oltre a quello del fornitore. */
const spent = new Map<string, number[]>()
function spend(who: string) { const now = Date.now(), l = (spent.get(who) ?? []).filter(t => now - t < 600_000); if (l.length >= 200) throw new AuthError('Molte richieste all\'AI in poco tempo: riprova tra dieci minuti.', 429); l.push(now); spent.set(who, l) }
const lang = (doc: CmsDoc, v: unknown) => doc.site.locales?.find(l => l.code === v)?.code ?? (() => { throw new CmsError(`Lingua non trovata. Ci sono: ${doc.site.locales?.map(l => l.code).join(', ') || 'nessuna'}.`) })()

let queue: Promise<unknown> = Promise.resolve()
let last = { rev: 0, source: '' }
/** Una modifica alla volta in questo processo; tra processi diversi vale il controllo di revisione dello store. */
function mutate(cms: Cms, ops: Op[], { role, testi, per }: Pick<Who, 'role' | 'testi' | 'per'>, baseRev?: number): Promise<CmsDoc> {
  const run = async () => {
    for (let i = 0; i < 5; i++) {
      const cur = await getStore().draft()
      if (ops.some(o => o.op === 'doc.replace') && baseRev !== cur.rev) throw new CmsError('CONFLICT')
      const next = applyOps(cur, ops, cms.schema), no = guard(cur, next, role, testi) ?? (per ? guard(cur, next, per.role, per.testi) : null) ?? problem(next, cms.schema)
      if (no) throw new CmsError(no)
      next.rev = cur.rev + 1
      if (await getStore().save(next, cur.rev)) { last = { rev: next.rev, source: role === 'ai' ? 'mcp' : 'editor' }; return next }
    }
    throw new CmsError('Troppe modifiche contemporanee, riprova.')
  }
  const p = queue.then(run, run)
  queue = p.catch(() => {})
  return p
}

/** Rimette in cache le pagine pubbliche. */
const refresh = () => { revalidateTag('cms', { expire: 0 }); revalidatePath('/', 'layout') }
/** Pubblicazioni in fila: ognuna parte dal risultato di quella prima. */
let line: Promise<unknown> = Promise.resolve()
const inLine = <T,>(f: () => Promise<T>) => { const p = line.then(f, f); line = p.catch(() => {}); return p }
let look = 0
/** Salva davvero le pubblicazioni programmate già scadute. Chi visita il sito le vede già prima, vedi livePublished. */
const settle = (cms: Cms, now = false) => {
  if (!now && Date.now() < look) return Promise.resolve(); look = Date.now() + 15_000
  return inLine(async () => {
    const s = getStore(), due = (await s.plans(true)).filter(p => p.at <= Date.now()).sort((a, b) => a.at - b.at)
    for (const p of due) {
      const doc = await s.planned(p.id); if (!doc || !(await s.dropPlan(p.id))) continue
      try { const next = apply(await s.published(true), p, doc), bad = problem(next, cms.schema); if (bad) throw new CmsError(bad); await s.publish(next); await s.log({ who: p.by, what: `Pubblicazione programmata: ${p.names.slice(0, 4).join(', ')}${p.names.length > 4 ? ` e altre ${p.names.length - 4}` : ''}` }); refresh() }
      catch (e: any) {
        console.error('[cms] pubblicazione programmata', e)
        // un guasto dell'archivio passa: si rimette in attesa e si riprova. Un contenuto non valido no
        if (!(e instanceof CmsError)) { await s.putPlan(p, doc).catch(() => {}); continue }
        await s.log({ who: p.by, what: `Pubblicazione programmata non riuscita: ${String(e?.message ?? e).slice(0, 200)}` })
      }
    }
  }).catch(e => console.error('[cms] pubblicazione programmata', e))
}
/** Ciò che pubblichi a mano adesso non deve tornare indietro quando scatta una pubblicazione programmata prima. */
async function trim(done: Set<string> | null) { const s = getStore(); for (const p of await s.plans(true)) { const pick = done ? p.pick.filter(x => !done.has(x)) : []; if (pick.length === p.pick.length) continue; if (pick.length) await s.putPlan({ ...p, pick, names: p.names.filter((_, i) => pick.includes(p.pick[i])) }); else await s.dropPlan(p.id) } }

/** Un errore diventa una risposta che si capisce, senza dettagli del server. */
async function sicuro(f: () => Promise<Response>): Promise<Response> {
  try { return await f() } catch (e: any) {
      if (e instanceof AuthError) return json({ error: e.message }, e.status)
      if (e instanceof CmsError) return e.message === 'CONFLICT' ? json({ error: 'Il sito è cambiato nel frattempo.' }, 409) : json({ error: e.message }, 422)
      if (e?.code === 'EROFS' || e?.code === 'EACCES') return json({ error: `Su ${{ vercel: 'Vercel', netlify: 'Netlify' }[hosting() as string] ?? 'questo hosting'} i file sono in sola lettura: per modificare online collega Supabase, oppure pubblica su Cloudflare.` }, 500)
      console.error('[cms]', e)
      return json({ error: 'Errore del server. Il dettaglio è nel log.' }, 500)
  }
}

export function createCmsApi(cms: Cms) {
  /** L'indirizzo per ChatGPT, Claude e gli altri: ogni strumento passa dalle stesse regole dello studio. */
  async function mcp(req: Request, host: string, chiave: string) {
    if (req.method !== 'POST') return new Response(null, { status: 405, headers: { Allow: 'POST' } })
    const who = await chiMcp(req, host, chiave); if (!who) return chiave ? json({ error: 'Questo indirizzo non vale più: creane uno nuovo dallo studio.' }, 404) : json({ error: accessOn() ? 'Accesso negato: serve CMS_TOKEN.' : "Usa l'indirizzo che trovi nello studio, Impostazioni, AI e MCP." }, 401)
    const api = async (path: string, b?: unknown) => { const r = await sicuro(() => azione(new Request(`http://studio/api/cms/${path}`, b === undefined ? {} : { method: 'POST', body: JSON.stringify(b) }), path.split('?')[0], host, who)), d: any = await r.json().catch(() => ({})); if (!r.ok) throw new Error(d.error ?? `Errore ${r.status}`); return d }
    let m: unknown; try { m = JSON.parse(new TextDecoder().decode(await body(req, LARGE))) } catch (e) { if (e instanceof AuthError) throw e; return json({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'JSON non valido.' } }, 400) }
    const t = strumenti(api, who.per?.role === 'view'), l = (Array.isArray(m) ? m : [m]).slice(0, 20), out: object[] = []
    for (const x of l) { const a = await rispondi(x, t); if (a) out.push(a) }
    return out.length ? json(Array.isArray(m) ? out : out[0]) : new Response(null, { status: 202 })
  }
  const handle = (req: Request, { params }: { params: Promise<{ path: string[] }> }) => sicuro(async () => {
    const path = (await params).path.join('/'), key = `${req.method} ${path}`
      const host = req.headers.get('host') ?? ''
      // arriva dal sito pubblico, che può stare su un dominio diverso dallo studio: ha i suoi controlli
      if (key === 'POST stats') return await collect(req, host, body)
      if (!hostAllowed(host)) return json({ error: 'Non trovato.' }, 404)
      if (path === 'mcp' || /^mcp\/[^/]+$/.test(path)) return await mcp(req, host, path.slice(4))
      if (accessOn() && path.startsWith('login') && path !== 'login-link') return json({ error: 'Qui si entra con Cloudflare Access.' }, 403)
      if (key === 'GET login-google') return guestHost(host) ? json({ error: 'Non trovato.' }, 404) : new Response(null, { status: 303, headers: { Location: await googleBack(req, host), 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' } })
      if (['POST login-porte', 'POST login-google', 'POST login', 'POST login-code', 'POST login-link', 'POST login-forgot', 'POST login-reset', 'POST login-passkey', 'POST login-passkey-start'].includes(key)) {
        if (!sameOrigin(req, host)) return json({ error: 'Richiesta non valida.' }, 403)
        const b = await read(req)
        if (key === 'POST login-link') { await enterLink(String(b.code ?? '')); return json({ ok: true }) }
        if (guestHost(host)) return json({ error: 'Non trovato.' }, 404)
        if (key === 'POST login-porte') return json(await porte(host))
        if (key === 'POST login-google') return json(await googleStart(host))
        if (key === 'POST login-forgot') return json(await forgot(String(b.email ?? ''), host))
        if (key === 'POST login-reset') return json(await resetPassword(String(b.code ?? ''), String(b.password ?? '')))
        if (key === 'POST login-passkey-start') return json(await passkeyStart(host))
        if (key === 'POST login-passkey') { await passkeyLogin(b, host); return json({ ok: true }) }
        if (key === 'POST login') return json(await login(String(b.email ?? ''), String(b.password ?? '')))
        await second(String(b.ticket ?? ''), String(b.code ?? '')); return json({ ok: true })
      }
      const who = await whoIs(req)
      if (!who && guestHost(host)) return json({ error: 'Qui si entra solo con un link temporaneo valido. Se il tuo è scaduto, chiedine uno nuovo.' }, 403)
      if (!who) return accessOn() && !setupProblem() ? json({ error: 'Il tuo indirizzo non è tra gli utenti di questo studio. Chiedi al titolare di aggiungerti in Account e accessi.' }, 403) : json({ error: setupProblem() && !isOpen(host) ? setupProblem() : 'Accesso richiesto.' }, 401)
      return azione(req, path, host, who)
  })
  async function azione(req: Request, path: string, host: string, who: Who & { user?: User }): Promise<Response> {
      const key = `${req.method} ${path}`
      const role: Role = who.role, publish = role === 'full' || (['design', 'content', 'seo'].includes(role) && who.publish !== false) || (role === 'ai' && process.env.CMS_AI_PUBLISH === '1' && (!who.per || (who.per.role !== 'view' && who.per.publish !== false)))
      if ((who.per?.role ?? role) === 'view' && req.method !== 'GET' && !['logout', 'account', 'here', 'i18n-list'].includes(path)) return json({ error: 'Hai un accesso in sola visione.' }, 403)
      const store = getStore()
      if (['GET doc', 'GET rev', 'POST here', 'GET plans', 'POST publish'].includes(key)) await settle(cms, key === 'POST publish')
      switch (key) {
        case 'GET stats': {
          if (who.guest) return json({ error: 'Con un link temporaneo le statistiche non si vedono.' }, 403)
          return json(await stats(new URL(req.url).searchParams, role === 'ai' && (!who.per || ['full', 'seo'].includes(who.per.role)) ? 'ai' : role === 'full' || role === 'seo' ? 'full' : 'brief', cms.schema))
        }
        case 'GET stats-map': if ((role !== 'full' && role !== 'seo') || who.guest) return json({ error: 'Non consentito.' }, 403); return json(await statsMap(new URL(req.url).searchParams))
        case 'POST mine': if (role === 'ai') return json({ error: 'Non consentito.' }, 403); return json({ mine: await mine((await read(req)).on !== false) })
        case 'POST logout': await logout(who); return json({ ok: true })
        case 'GET doc': { const doc = await store.draft(), tecnico = !who.guest && (role === 'full' || role === 'design'); return json({ doc, publishedRev: await store.publishedRev(), role, testi: !!who.testi, me: who.user ? publicUser(who.user) : null, host: process.env.CMS_HOST || null, hosting: hosting(), stack: tecnico ? stack : null, tecnica: tecnico ? { node: process.versions?.node ?? '', rete: rete(req), email: await mailer(), google: googleOn() } : null, storage: await storage(), access: accessOn(), canPublish: publish, mine: role === 'ai' ? false : await mine(), guest: who.guest ? { name: who.name, exp: who.guest.exp } : null, links: linksReady(), ai: aiReady() && !who.guest && role !== 'view' ? aiModel() : '' }) }
        case 'GET rev': { const rev = await store.rev(); return json({ rev, source: last.rev === rev ? last.source : '' }) }
        case 'POST here': {
          // chi sei lo dice il server, dalla sessione: dal browser arriva solo cosa stai guardando
          const b = await read(req), t = (v: unknown, n = 80) => typeof v === 'string' && /^[\w.:*-]*$/.test(v) ? v.slice(0, n) : '', tab = t(b.tab, 24), now = Date.now()
          if (role === 'ai' || !tab) return json({ error: 'Richiesta non valida.' }, 400)
          if (b.bye) { await store.gone(tab, who.id); return json({ ok: true }) }
          const all = await store.here({ tab, who: who.id, name: who.name, at: now, view: t(b.view), sel: t(b.sel), inner: t(b.inner), path: t(b.path, 200), writing: !!b.writing }, now - 15_000), rev = await store.rev()
          return json({ rev, source: last.rev === rev ? last.source : '', others: all.filter(p => p.tab !== tab || p.who !== who.id).map(({ who: w, ...p }) => ({ ...p, me: w === who.id })) })
        }
        case 'GET users': if (role !== 'full') return json({ error: 'Non consentito.' }, 403); return json((await store.users()).map(publicUser))
        case 'GET links': if (role !== 'full') return json({ error: 'Non consentito.' }, 403); return json((await store.links()).sort((a, b) => b.at.localeCompare(a.at)).map(publicLink))
        case 'GET log': if (role !== 'full') return json({ error: 'Non consentito.' }, 403); return json(await store.logs())
        case 'POST account': { if (role === 'ai') return json({ error: 'Non consentito.' }, 403); if (who.guest) return json({ error: 'Con un link temporaneo non c\'è un account da gestire.' }, 403); const b = await read(req); if (b.action === 'app-add' && who.user && !accessOn()) return json(await nuovoIndirizzo(who.user, b.name, host)); return json(await account(who.user, String(b.action), b, host, who.iat)) }
        case 'POST upload-url': {
          const n = fileName(String((await read(req)).name ?? ''))
          if (!n.type || !BIG.test(n.safe)) return json({ direct: null })
          if (((who.guest || role === 'seo') && !LIMITED.includes(n.ext)) || (role === 'ai' && !AI_FILES.includes(n.ext))) return json({ error: 'Con questo accesso non puoi caricare file di questo tipo.' }, 403)
          const x = await extras()
          if (x.uploadUrl) return json({ direct: { ...(await x.uploadUrl(n.safe)), type: n.type[1] } })
          return json(x.parts ? { parts: { name: n.safe, id: await x.parts.start(n.safe, n.type[1]), size: PART } } : { direct: null })
        }
        case 'POST upload-part': {
          const u = new URL(req.url).searchParams, x = await extras(), name = u.get('name') ?? '', n = Number(u.get('n')), data = await body(req, PART)
          if (!x.parts || !BIG.test(name) || !Number.isInteger(n) || n < 1 || n > PARTS) return json({ error: 'Richiesta non valida.' }, 400)
          return json({ tag: await x.parts.put(name, u.get('id') ?? '', n, data) })
        }
        case 'POST upload-done': {
          const b = await read(req), x = await extras(), name = String(b.name)
          if (!x.parts || !BIG.test(name) || !Array.isArray(b.tags) || b.tags.length > PARTS) return json({ error: 'Richiesta non valida.' }, 400)
          const r = await x.parts.done(name, String(b.id), b.tags.map(String)), ext = name.split('.').pop()!
          if (!looksLike(ext, r.head)) { await x.parts.remove(name); return json({ error: `Il contenuto non corrisponde a un file .${ext}.` }, 415) }
          if (!/\.(webm|mp4)$/.test(name) && r.size > MAX) { await x.parts.remove(name); return json({ error: 'Il file supera i 100 MB.' }, 413) }
          return json({ url: r.url, size: r.size })
        }
        case 'GET schema': return json(cms.schema)
        case 'GET audit': {
          return json(report(await store.draft(), cms.schema))
        }
        case 'POST i18n-list': {
          // per l'AI via MCP: i testi da tradurre con la loro posizione, a pezzi
          const doc = await store.draft(), b = await read(req), code = lang(doc, b.locale), state = b.state === 'all' ? null : b.state === 'old' ? ['old'] : ['missing', 'old'], out: object[] = []; let size = 0, left = 0, skip = Math.max(0, Number(b.offset) || 0)
          for (const g of rows(doc, cms.schema, code)) for (const u of g.units) { if (state && !state.includes(u.state)) continue; if (typeof b.page === 'string' && b.page && ![g.id, g.name.toLowerCase()].includes(b.page.toLowerCase()) && g.id !== b.page) continue; if (skip > 0) { skip--; continue } if (out.length >= 60 || size > 12_000) { left++; continue } size += u.text.length; out.push({ key: u.key, dove: `${g.kind} ${g.name}, ${u.label}`, tipo: u.kind, testo: u.text, ...(u.t && u.state !== 'missing' ? { traduzione: u.t, ...(u.state === 'old' ? { stato: 'l\'originale è cambiato' } : {}) } : {}) }) }
          return json({ da: doc.site.lang, a: code, glossario: doc.site.glossary ?? '', testi: out, altri: left, avanzamento: progress(doc, cms.schema, code) })
        }
        case 'POST i18n-save': {
          const doc = await store.draft(), b = await read(req, LARGE), code = lang(doc, b.locale), known = new Map(rows(doc, cms.schema, code).flatMap(g => g.units).map(u => [u.key, u])), entries: Record<string, string> = {}, scartate: { key: string; perche: string }[] = []
          if (!Array.isArray(b.items) || b.items.length > 500) return json({ error: 'Nessuna traduzione.' }, 400)
          for (const x of b.items) { const u = typeof x?.key === 'string' && KEY.test(x.key) ? known.get(x.key) : undefined, bad = !u ? 'chiave sconosciuta' : wrong(u.kind, u.text, x.text); if (bad) scartate.push({ key: String(x?.key).slice(0, 200), perche: bad }); else entries[x.key] = x.text }
          const next = Object.keys(entries).length ? await mutate(cms, [{ op: 'i18n.set', locale: code, entries }], who) : doc
          return json({ salvate: Object.keys(entries).length, scartate, avanzamento: progress(next, cms.schema, code) })
        }
        case 'POST translate': {
          if (role === 'ai' || who.guest) return json({ error: 'Questa funzione usa il credito AI del sito: serve un account.' }, 403)
          const b = await read(req, 200_000), doc = await store.draft(), code = lang(doc, b.locale); spend(who.id)
          if (!Array.isArray(b.keys) || !b.keys.length || b.keys.length > 80 || b.keys.some((k: unknown) => typeof k !== 'string' || !KEY.test(k))) return json({ error: 'Richiesta non valida.' }, 400)
          return json(await translate(ask, doc, cms.schema, code, b.keys, b.review !== false).catch(e => { if (e instanceof AuthError) throw e; throw new AuthError(e.message, 502) }))
        }
        case 'POST alt': {
          // le foto arrivano già piccole dal browser: così funziona su ogni hosting, anche con gli SVG. Qui non si salva nulla
          if (role === 'ai' || role === 'view' || who.guest) return json({ error: 'Questa funzione usa il credito AI del sito: serve un account che può modificare.' }, 403)
          const b = await read(req, LOTTO * PESO + 10_000); if (!Array.isArray(b.items) || !b.items.length || b.items.length > LOTTO || !b.items.every(vistaOk)) return json({ error: 'Richiesta non valida.' }, 400)
          const doc = await store.draft(); spend(who.id)
          return json(await scrivi(guarda, doc, b.items, `${langName(doc.site.lang, 'en')} (${doc.site.lang})`).catch(e => { if (e instanceof AuthError) throw e; throw new AuthError('Il modello ha dato una risposta che non riesco a leggere. Riprova.', 502) }))
        }
        case 'GET history': return json(await store.history())
        case 'GET version': {
          if (role !== 'full' && role !== 'design') return json({ error: 'Non consentito.' }, 403)
          const doc = await store.version(new URL(req.url).searchParams.get('id') ?? ''); return doc ? json(doc) : json({ error: 'Versione non trovata.' }, 404)
        }
        case 'POST assist': {
          // un passo dell'assistente. Qui non si modifica nulla: le modifiche passano da ops, con i permessi di chi sta usando lo studio
          if (role === 'ai' || role === 'view' || who.guest) return json({ error: 'Questa funzione usa il credito AI del sito: serve un account che può modificare.' }, 403)
          const b = await read(req, 600_000); if (!okMessages(b.messages)) return json({ error: 'Richiesta non valida.' }, 400)
          spend(who.id); return json(await assist(b.messages).catch(e => { if (e instanceof AuthError) throw e; throw new AuthError(e.message, 502) }))
        }
        case 'POST ops': {
          const b = await read(req, LARGE)
          if (!Array.isArray(b.ops) || !b.ops.length || b.ops.length > 2000) return json({ error: 'Nessuna operazione.' }, 400)
          if (role === 'ai' && b.ops.some((o: Op) => o?.op === 'doc.replace')) return json({ error: "L'AI non può sostituire l'intero sito." }, 403)
          const doc = await mutate(cms, b.ops, who, b.baseRev)
          return json({ rev: doc.rev })
        }
        case 'GET online': return json(await store.published(true))
        case 'GET plans': return json((await store.plans(true)).sort((a, b) => a.at - b.at).map(({ byId, by, ...p }) => ({ ...p, by: who.guest || role === 'ai' ? '' : by, mine: byId === who.id })))
        case 'POST unplan': {
          if (!publish) return json({ error: 'Con questo accesso non puoi pubblicare.' }, 403)
          const id = String((await read(req)).id), p = (await store.plans(true)).find(x => x.id === id); if (!p || !(await store.dropPlan(id))) return json({ error: 'Questa pubblicazione non c\'è più: forse è già andata online.' }, 404)
          await store.log({ who: who.email || who.name, what: `Annullata la pubblicazione programmata per ${new Date(p.at).toISOString().slice(0, 16).replace('T', ' ')} UTC` }); refresh(); return json({ ok: true })
        }
        // un orologio esterno può chiamarlo, ma non serve: senza, le pagine cambiano alla prima visita dopo l'orario
        case 'POST tick': await settle(cms, true); return json({ ok: true })
        case 'POST backup-done': { if (role !== 'full' && role !== 'ai') return json({ error: 'Non consentito.' }, 403); await store.log({ who: who.email || who.name, what: 'Backup scaricato' }); return json({ ok: true }) }
        case 'POST publish': {
          if (role === 'ai' && process.env.CMS_AI_PUBLISH !== '1') return json({ error: 'Le modifiche sono in bozza: la pubblicazione la fa una persona, dallo studio. Per permetterla anche all\'AI imposta CMS_AI_PUBLISH=1.' }, 403)
          if (!publish) return json({ error: 'Con questo accesso non puoi pubblicare: le modifiche restano in bozza.' }, 403)
          const b = await read(req, 200_000), all = b.pick === undefined || b.pick === null
          if (!all && (!Array.isArray(b.pick) || !b.pick.length || b.pick.length > 5000 || b.pick.some((x: unknown) => typeof x !== 'string' || x.length > 200))) return json({ error: 'Scegli almeno una modifica.' }, 400)
          const doc = await store.draft(), who_ = who.email || who.name
          if (b.at !== undefined) {
            if (who.guest) return json({ error: 'Con un link temporaneo non si programma: chiedi a chi ti ha invitato.' }, 403)
            const at = Number(b.at); if (!Number.isInteger(at) || at < Date.now() + 30_000 || at > Date.now() + 366 * 864e5) return json({ error: 'Scegli un orario nel futuro, entro un anno.' }, 422)
            const online = await store.published(true), list = changes(online, doc), pick = all ? new Set(list.map(c => c.id)) : expand(online, doc, b.pick), chosen = list.filter(c => pick.has(c.id)); if (!chosen.length) return json({ error: 'Non c\'è nulla da pubblicare.' }, 422)
            if ((await store.plans(true)).length >= 20) return json({ error: 'Ci sono già 20 pubblicazioni programmate.' }, 422)
            const bad = problem(compose(online, doc, pick), cms.schema); if (bad) return json({ error: bad }, 422)
            const plan: Plan = { id: uid('g'), at, by: who_, byId: who.id, made: Date.now(), pick: chosen.map(c => c.id), names: chosen.map(c => c.name) }
            await store.putPlan(plan, doc); await store.log({ who: who_, what: `Programmata la pubblicazione di ${chosen.length === 1 ? chosen[0].name : `${chosen.length} modifiche`}` }); revalidateTag('cms', { expire: 0 })
            return json({ plan: plan.id, at })
          }
          return json(await inLine(async () => {
            const online = await store.published(true), pick = all ? null : expand(online, doc, b.pick), next = compose(online, doc, pick), bad = problem(next, cms.schema); if (bad) throw new CmsError(bad)
            const names = pick && changes(online, doc).filter(c => pick.has(c.id)).map(c => c.name)
            await store.publish({ ...next, lastmod: stamp(online, next, new Date().toISOString()) }); await trim(pick)
            await store.log({ who: who_, what: names && next.rev !== doc.rev ? `Pubblicato solo: ${names.slice(0, 4).join(', ')}${names.length > 4 ? ` e altre ${names.length - 4}` : ''}` : `Pubblicata la revisione ${doc.rev}` })
            refresh(); return { rev: next.rev, part: next.rev !== doc.rev }
          }))
        }
        case 'POST restore': {
          if (role !== 'full' && role !== 'design') return json({ error: 'Le versioni le ripristina chi ha il ruolo Admin o Design.' }, 403)
          const doc = await store.version(String((await read(req)).id)); if (!doc) return json({ error: 'Versione non trovata.' }, 404)
          const cur = await store.draft()
          const { rev } = await mutate(cms, [{ op: 'doc.replace', doc }], who, cur.rev)
          await store.log({ who: who.email || who.name, what: `Ripristinata la revisione ${doc.rev}` })
          return json({ rev })
        }
        case 'POST upload': {
          const f = (await new Response(await body(req, MAX + 1_000_000), { headers: { 'Content-Type': req.headers.get('content-type') ?? '' } }).formData().catch(() => null))?.get('file')
          if (!(f instanceof File)) return json({ error: 'Nessun file.' }, 400)
          const { ext, type: t, id, safe } = fileName(f.name)
          if (!t) return json({ error: `I file .${ext} non sono supportati.` }, 415)
          if (((who.guest || role === 'seo') && !LIMITED.includes(ext)) || (role === 'ai' && !AI_FILES.includes(ext))) return json({ error: who.guest || role === 'seo' ? 'Con questo accesso puoi caricare solo immagini e video.' : `L'AI non può caricare file .${ext}: aggiungilo tu dallo studio.` }, 403)
          if (f.size > MAX) return json({ error: 'Il file supera i 100 MB.' }, 413)
          const data = new Uint8Array(await f.arrayBuffer())
          if (ext === 'svg' && unsafeSvg(new TextDecoder().decode(data))) return json({ error: 'Questo SVG contiene codice eseguibile: esportalo di nuovo senza script.' }, 415)
          if (!looksLike(ext, data)) return json({ error: `Il contenuto non corrisponde a un file .${ext}.` }, 415)
          const url = await store.upload(safe, t[1], data)
          return json({ id, name: f.name, url, type: t[0], size: f.size } satisfies Asset)
        }
      }
      return json({ error: 'Non trovato.' }, 404)
  }
  return { GET: handle, POST: handle }
}

/** I file caricati dallo studio. Quelli già presenti in public/ li serve direttamente l'hosting, senza passare di qui. */
export async function serveUpload(req: Request, { params }: { params: Promise<{ file: string }> }) {
  const { file: name } = await params, ext = name.split('.').pop()!.toLowerCase(), t = Object.hasOwn(TYPES, ext) ? TYPES[ext] : null, x = await extras()
  if (!/^[\w-]+\.\w+$/.test(name) || !t || !x.file) return new Response('Non trovato', { status: 404 })
  // Safari chiede i video a intervalli: senza questa risposta non li riproduce
  const m = req.headers.get('range')?.match(/^bytes=(\d*)-(\d*)$/), range = m && (m[1] || m[2]) ? m[1] ? { from: +m[1], ...(m[2] ? { to: +m[2] } : {}) } : { last: +m[2] } : undefined
  const f = await x.file(name, range); if (!f) return new Response('Non trovato', { status: 404 })
  if (!f.body) return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${f.size}` } })
  const part = f.from !== undefined
  return new Response(f.body, { status: part ? 206 : 200, headers: { 'Content-Type': t[1], 'Content-Length': String(part ? f.to! - f.from! + 1 : f.size), ...(part ? { 'Content-Range': `bytes ${f.from}-${f.to}/${f.size}` } : {}), 'Accept-Ranges': 'bytes', 'Cache-Control': 'public, max-age=31536000, immutable', 'X-Content-Type-Options': 'nosniff', 'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; img-src data:; media-src 'self'; sandbox" } })
}

/** HTML dello studio: un'app a sé, così i CSS del sito e quelli dell'editor non si toccano. */
export async function studioHtml(req: Request) {
  if (!hostAllowed(req.headers.get('host') ?? '')) return new Response('Non trovato', { status: 404 })
  const store = process.env.CMS_SUPABASE_URL ? ` ${new URL(process.env.CMS_SUPABASE_URL).origin}` : ''
  const l = linguaStudio(req.headers.get('cookie')?.match(new RegExp(`(?:^|; *)${BISCOTTO}=([a-z]{2})`))?.[1], await getStore().draft().then(d => d.site.lang, () => 'it'))
  return new Response(`<!DOCTYPE html><html lang="${l}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta name="color-scheme" content="dark light"><meta name="robots" content="noindex"><title>Patchwork</title><link rel="stylesheet" href="/cms-studio/studio.css"></head><body><div id="root"></div>${l === 'it' ? '' : `<script src="/cms-studio/${l}.js"></script>`}<script type="module" src="/cms-studio/studio.js"></script></body></html>`,
    { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'no-referrer', 'X-Content-Type-Options': 'nosniff', 'Cross-Origin-Opener-Policy': 'same-origin', 'X-Robots-Tag': 'noindex',
      'Content-Security-Policy': `default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' data: https://fonts.gstatic.com${store}; img-src 'self' https: data: blob:; media-src 'self' https: blob:; connect-src 'self'${store} https://fonts.googleapis.com https://fonts.gstatic.com; frame-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'; require-trusted-types-for 'script'` } })
}
