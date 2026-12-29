import type { CmsDoc, Schema } from '../core/types.ts'
import { brief, counting, dayOf, daysBack, detail, digest, knownIn, only, readHit, type Dev, type Report, type Visit } from '../core/stats.ts'
import { insider, ip } from './auth.ts'
import { getPublished } from './published.ts'
import { getStore } from './store.ts'

const LIMIT = 8_000, VISITS = 5_000, KEEP_DAYS = 730, HOUR = 36e5
const BOT = /bot|crawl|spider|slurp|preview|headless|lighthouse|pagespeed|gtmetrix|monitor|curl|wget|python|axios|node-fetch|facebookexternalhit|whatsapp\//i
const nothing = () => new Response(null, { status: 204, headers: { 'Cache-Control': 'no-store' } })

/** Il sito online cambia di rado: rileggerlo a ogni visita sarebbe uno spreco. */
let site: { at: number; doc: CmsDoc; known: ReturnType<typeof knownIn> } | null = null
async function online() { if (!site || Date.now() - site.at > 30_000) { const doc = await getPublished(); site = { at: Date.now(), doc, known: knownIn(doc) } } return site }

/** Quante volte bussa lo stesso indirizzo. Sta solo in memoria, già mescolato, e si svuota ogni dieci minuti: non finisce mai nell'archivio. */
let knocks = new Map<string, number>(), since = 0, all = 0
function often(who: string) { const now = Date.now(); if (now - since > 6e5 || knocks.size > 20_000) { knocks = new Map(); since = now; all = 0 } const n = (knocks.get(who) ?? 0) + 1; knocks.set(who, n); return n > 300 || ++all > 60_000 }

let swept = 0
/** Riceve il messaggio della pagina. Risponde sempre allo stesso modo: chi manda cose false non scopre cosa è stato scartato. */
export async function collect(req: Request, host: string, body: (r: Request, max: number) => Promise<Uint8Array>): Promise<Response> {
  let from = ''; try { from = new URL(req.headers.get('origin') ?? '').host } catch { /* senza origine non è una pagina del sito */ }
  if (from !== host || BOT.test(req.headers.get('user-agent') || 'bot') || /prefetch|prerender/.test(req.headers.get('sec-purpose') ?? '')) return nothing()
  try {
    if (often(await ip()) || await insider()) return nothing()
    const raw = await body(req, LIMIT).catch(() => null); if (!raw) return nothing(); let m: any; try { m = JSON.parse(new TextDecoder().decode(raw)) } catch { return nothing() }
    const { doc, known } = await online(), s = doc.site.stats ?? {}, store = getStore()
    if (m && typeof m.forget === 'string' && /^[a-f0-9]{16}$/.test(m.forget)) { await store.forgetVisitor(m.forget); return nothing() }
    const hit = readHit(m, known); if (!hit) return nothing()
    const now = Date.now(), jobs: Promise<unknown>[] = []
    // le statistiche spente, o mai accese, nello studio non si raccolgono nemmeno se una pagina vecchia, rimasta in cache, le manda ancora
    if (counting(s) && hit.rows.length) jobs.push(store.count(dayOf(now), hit.rows))
    if (s.detail && hit.visit) jobs.push(store.addVisit({ at: now, ...hit.visit }))
    if (now - swept > 6 * HOUR) { swept = now; jobs.push(store.sweepStats(dayOf(now - KEEP_DAYS * 24 * HOUR), now - (s.days ?? 90) * 24 * HOUR)) }
    await Promise.all(jobs)
  } catch (e) { console.error('[cms] statistiche', e) }
  return nothing()
}

const span = (q: URLSearchParams) => { const n = Number(q.get('days')); return [1, 7, 30, 90, 365].includes(n) ? n : 30 }, dev = (q: URLSearchParams): Dev | '' => (['d', 't', 'm'] as const).find(d => d === q.get('device')) ?? ''
/** Chi ha il ruolo Contenuti riceve solo i cinque numeri: il resto non parte nemmeno dal server. */
export async function stats(q: URLSearchParams, as: 'full' | 'ai' | 'brief', schema: Schema): Promise<Report | ReturnType<typeof digest>> {
  const n = span(q), d = as === 'brief' ? '' : dev(q), store = getStore(), now = daysBack(n), old = daysBack(n * 2).slice(0, n), doc = await store.draft(), s = doc.site.stats ?? {}
  try {
    const [cur, before] = await Promise.all([store.counted(now[0], now[n - 1]), store.counted(old[0], old[n - 1])])
    if (as === 'brief') return { brief: brief(doc, schema, cur, before, n) }
    const since = Date.now() - Math.min(n, s.days ?? 90) * 24 * HOUR, visits = s.detail || q.get('detail') ? await store.visits(since, Date.now() + HOUR, VISITS) : []
    const full: Report = { days: now, now: only(cur, d), before: only(before, d), detail: visits.length || s.detail ? detail(visits.filter(v => !d || v.d === d), s.goals ?? [], VISITS) : null }
    return as === 'ai' ? digest(doc, schema, full) : full
  } catch (e) { if (/cms_stats|cms_visits|PGRST20/.test(String((e as Error)?.message))) return { sql: true }; throw e }
}
/** I punti esatti dei clic, di chi ha dato il consenso. Escono senza visitatore, visita né ora. */
export async function statsMap(q: URLSearchParams) {
  const n = span(q), d = dev(q), page = q.get('page') ?? '', s = (await getStore().draft()).site.stats ?? {}
  const l = (await getStore().visits(Date.now() - Math.min(n, s.days ?? 90) * 24 * HOUR, Date.now() + HOUR, VISITS)).filter((v: Visit) => v.p === page && (!d || v.d === d))
  return { views: l.filter(v => v.n).length, pts: l.flatMap(v => v.pts).slice(0, 8000) }
}
