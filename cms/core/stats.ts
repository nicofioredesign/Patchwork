import type { Banner, CmsDoc, CmsNode, CmsPage, Goal, Schema, SiteStats } from './types.ts'
import { find, roots, walk } from './ops.ts'
import { plain } from './rich.ts'
import { valuesOf } from './entries.ts'

/* Statistiche: cosa arriva dalla pagina, come si somma, come si racconta. Qui non c'è mai nulla che riconosca una persona. */

export type Dev = 'd' | 't' | 'm'
// ['t']: scritta così perché una chiave t semplice per testi.mjs è un identificativo, e il nome non verrebbe tradotto
export const DEV: Record<Dev, string> = { d: 'Computer', ['t']: 'Tablet', m: 'Telefono' }
/** Un contatore: pagina, cosa, su quale elemento, da quale dispositivo. n = volte, s = secondi. */
export interface Row { p: string; k: Kind; e: string; d: Dev; n: number; s: number }
/** view pagina vista, arr arrivo da fuori (e = da dove), exit uscita, sec sezione raggiunta, clk clic, out contatto o sito esterno, rage clic ripetuti, dead clic a vuoto, fs fi fo fk modulo visto, iniziato, inviato, riuscito */
export type Kind = 'view' | 'arr' | 'exit' | 'sec' | 'clk' | 'out' | 'rage' | 'dead' | 'fs' | 'fi' | 'fo' | 'fk'
export interface Day { day: string; k: 'view' | 'arr' | 'fo'; d: Dev; n: number; s: number }
/** Una pagina vista da chi ha dato il consenso. v e s sono codici casuali creati dal suo browser. */
export interface Visit { at: number; /** 1 = la pagina vista, 0 = il seguito della stessa */ n: 0 | 1; v: string; s: string; p: string; d: Dev; prev: string; ref: string; ord: string[]; pts: [key: string, x: number, y: number, dead: 0 | 1][]; stop: [form: string, field: string][] }
export interface Totals { rows: Row[]; days: Day[]; /** in almeno un giorno il conteggio si è fermato al limite */ full?: boolean }

const KEY = /^[\w-]{1,60}(\|[\w.:-]{1,80})?$/, PAGE = /^[\w-]{1,60}(\/[\w-]{1,60})?$/, HOST = /^(?=.{1,100}$)[a-z0-9-]+(\.[a-z0-9-]+)*$/, OUT = /^(tel|mail|wa|(?=.{1,100}$)[a-z0-9-]+(\.[a-z0-9-]+)+)$/, CODE = /^[a-f0-9]{16}$/, FIELD = /^[\w.[\]-]{1,60}$/
const int = (v: unknown, max: number) => typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(max, Math.round(v))) : 0
const list = (v: unknown, max: number): any[] => Array.isArray(v) ? v.slice(0, max).filter(Array.isArray) : []
/** Il messaggio della pagina diventa contatori. Tutto ciò che non ha la forma giusta, o non esiste nel sito, si butta: il messaggio può scriverlo chiunque. */
export function readHit(m: any, known: { pages: Set<string>; ids: Set<string> }): { rows: Row[]; visit: Omit<Visit, 'at'> | null } | null {
  if (!m || typeof m !== 'object' || typeof m.p !== 'string' || !PAGE.test(m.p) || !known.pages.has(m.p) || !['d', 't', 'm'].includes(m.d)) return null
  const p = m.p as string, d = m.d as Dev, rows: Row[] = [], ok = (k: unknown): k is string => typeof k === 'string' && KEY.test(k) && known.ids.has(k.split('|')[0]), add = (k: Kind, e: string, n: number, s = 0) => { if (!n && !s) return; const o = rows.find(r => r.k === k && r.e === e); if (o) { o.n += n; o.s += s } else rows.push({ p, k, e, d, n, s }) }
  add('view', '', m.n ? 1 : 0, int(m.t, 3600))
  if (m.n && typeof m.r === 'string') add('arr', HOST.test(m.r) ? m.r.replace(/^(www|m|l|lm)\./, '') : 'diretto', 1)
  if (m.x) add('exit', '', 1)
  for (const [k, s, n] of list(m.s, 60)) if (ok(k)) add('sec', k, n ? 1 : 0, int(s, 3600))
  for (const [k, q, n] of list(m.c, 80)) if (['clk', 'rage', 'dead', 'fs', 'fi', 'fo', 'fk'].includes(k) && ok(q)) add(k, q, int(n, k === 'clk' || k === 'dead' ? 50 : 5)); else if (k === 'out' && typeof q === 'string' && OUT.test(q)) add('out', q, int(n, 50))
  const c = m.v; let visit: Omit<Visit, 'at'> | null = null
  if (c && typeof c === 'object' && CODE.test(c.v) && CODE.test(c.s)) visit = {
    n: c.n ? 1 : 0, v: c.v, s: c.s, p, d, prev: typeof c.p === 'string' && known.pages.has(c.p) ? c.p : '', ref: m.n && typeof m.r === 'string' ? HOST.test(m.r) ? m.r.replace(/^(www|m|l|lm)\./, '') : 'diretto' : '',
    ord: (Array.isArray(c.o) ? c.o : []).slice(0, 40).filter(ok), pts: list(c.k, 60).filter(q => ok(q[0])).map(q => [q[0], int(q[1], 100), int(q[2], 100), q[3] ? 1 : 0]), stop: list(c.f, 10).filter(q => ok(q[0]) && typeof q[1] === 'string' && FIELD.test(q[1])).map(q => [q[0], q[1]]),
  }
  return rows.length || visit ? { rows, visit } : null
}
/** Le pagine e gli elementi che il sito ha davvero. */
export function knownIn(doc: CmsDoc) {
  const pages = new Set(doc.pages.filter(p => p.kind !== 'collection').map(p => p.id)), ids = new Set<string>()
  for (const c of doc.collections ?? []) for (const i of c.items) if (!i.draft) pages.add(`${c.id}/${i.id}`)
  for (const r of roots(doc)) walk(r.root, n => { ids.add(n.id) })
  return { pages, ids }
}

/** Le statistiche di base si raccolgono solo dopo che una persona le ha accese. */
export const counting = (s: SiteStats | undefined) => s?.base === 'on' || s?.base === 'consent'

/* ---------- Nomi ---------- */
export function nodeName(doc: CmsDoc, schema: Schema, n: CmsNode): string { return n.name || (n.type === 'component' ? doc.components.find(c => c.id === n.props.ref)?.name : schema.blocks.find(b => b.type === n.type)?.label) || n.type }
export function pageName(doc: CmsDoc, key: string): string { const [a, b] = key.split('/'); if (!b) return doc.pages.find(p => p.id === a)?.title ?? 'Pagina eliminata'; const c = doc.collections?.find(c => c.id === a); return c?.items.find(i => i.id === b)?.name ?? 'Voce eliminata' }
/** Le sezioni di una pagina, dall'alto in basso. Un contenitore che raccoglie altre sezioni si apre. */
export function sectionsOf(doc: CmsDoc, schema: Schema, page: CmsPage): { id: string; name: string }[] {
  const out: { id: string; name: string }[] = [], big = (n: CmsNode) => n.type === 'section' || n.type === 'component' || !schema.blocks.find(b => b.type === n.type)?.primitive
  const go = (l: CmsNode[]) => { for (const n of l) if (n.type !== 'section' && ['container', 'stack'].includes(n.type) && n.children?.length && (n.props.tag === 'main' || n.children.filter(big).length > 1)) go(n.children); else if (n.type !== 'divider') out.push({ id: n.id, name: nodeName(doc, schema, n) }) }
  go(page.root.children ?? []); return out.slice(0, 60)
}
const read = (v: any, path: string) => path.split('.').reduce((o, k) => o?.[k], v)
/** "Bottone: Guarda le lampade", oppure "Apertura, link 2" se il testo non si può leggere. */
export function keyName(doc: CmsDoc, schema: Schema, key: string): { name: string; where: string; gone?: boolean } {
  const [id, sub = ''] = key.split('|'), h = find(doc, id); if (!h) return { name: 'Elemento eliminato', where: '', gone: true }
  const where = h.owner.kind === 'page' ? doc.pages.find(p => p.id === h.owner.id)?.title ?? '' : doc.components.find(c => c.id === h.owner.id)?.name ?? '', own = nodeName(doc, schema, h.node), text = (v: unknown) => typeof v === 'string' ? plain(v).trim().slice(0, 60) : ''
  const both = (a: string) => a === where || a === text(h.node.props.text) ? where : `${a}, ${where}`
  if (!sub) return { name: text(h.node.props.text) || own, where: text(h.node.props.text) ? both(own) : where }
  const vals = valuesOf(doc, schema, { id }), v = read(vals, sub), near = text(v) || text(v?.alt) || (/\.\d+\./.test(`.${sub}.`) ? text(Object.values(read(vals, sub.split('.').slice(0, 2).join('.')) ?? {}).find(x => typeof x === 'string' && x)) : '')
  const WORD: Record<string, string> = { a: 'link', button: 'pulsante', summary: 'domanda', img: 'immagine', form: 'modulo', embed: 'modulo esterno', input: 'campo', iframe: 'riquadro' }, [t, i] = sub.split(':')
  const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
  return { name: near || cap(i ? /^\d+$/.test(i) ? `${WORD[t] ?? 'elemento'} ${i}` : i.replace(/[-_]+/g, ' ') : schema.blocks.find(b => b.type === h.node.type)?.fields[sub.split('.')[0]]?.label ?? own), where: both(own) }
}
const SITES: [RegExp, string][] = [[/(^|\.)google\./, 'Google'], [/(^|\.)bing\.com$/, 'Bing'], [/duckduckgo/, 'DuckDuckGo'], [/instagram/, 'Instagram'], [/facebook|^fb\./, 'Facebook'], [/linkedin|^lnkd\.in$/, 'LinkedIn'], [/^t\.co$|twitter|^x\.com$/, 'X'], [/tiktok/, 'TikTok'], [/pinterest|^pin\.it$/, 'Pinterest'], [/behance/, 'Behance'], [/youtu/, 'YouTube'], [/whatsapp|^wa\.me$/, 'WhatsApp'], [/chatgpt|openai/, 'ChatGPT'], [/claude\.ai/, 'Claude'], [/perplexity/, 'Perplexity']]
export const siteName = (h: string) => h === 'diretto' ? 'Diretto o sconosciuto' : SITES.find(([r]) => r.test(h))?.[1] ?? h
export const outName = (h: string) => ({ tel: 'Telefono', mail: 'Email', wa: 'WhatsApp' })[h] ?? siteName(h)

/* ---------- Somme ---------- */
export const only = (t: Totals, d?: Dev | ''): Totals => d ? { ...t, rows: t.rows.filter(r => r.d === d), days: t.days.filter(r => r.d === d) } : t
export const sum = (rows: { k: string; n: number; s: number }[], k: string, f: 'n' | 's' = 'n') => rows.reduce((a, r) => r.k === k ? a + r[f] : a, 0)
/** Raggruppa per una chiave, dal più alto. */
export function top(rows: Row[], k: Kind, by: (r: Row) => string): { key: string; n: number; s: number }[] { const m = new Map<string, { key: string; n: number; s: number }>(); for (const r of rows) if (r.k === k) { const key = by(r), o = m.get(key) ?? { key, n: 0, s: 0 }; o.n += r.n; o.s += r.s; m.set(key, o) } return [...m.values()].sort((a, b) => b.n - a.n || b.s - a.s) }
/** I moduli confermati contano al posto dei tentativi: un modulo ha l'uno o l'altro, mai la somma. */
export function forms(rows: Row[]) { const keys = new Set(rows.filter(r => /^f[siok]$/.test(r.k)).map(r => r.e)); return [...keys].map(key => { const l = rows.filter(r => r.e === key), sent = sum(l, 'fo'), done = sum(l, 'fk'); return { key, seen: sum(l, 'fs'), started: sum(l, 'fi'), sent: done || sent, sure: done > 0, outside: key.endsWith('|embed') } }).sort((a, b) => b.sent - a.sent || b.seen - a.seen) }
export function goalCount(rows: Row[], g: Goal): number {
  if (g.on === 'click') return rows.reduce((a, r) => r.k === 'clk' && r.e === g.target ? a + r.n : a, 0)
  if (g.on === 'out') return rows.reduce((a, r) => r.k === 'out' && (g.target === 'any' ? ['tel', 'mail', 'wa'].includes(r.e) : r.e === g.target) ? a + r.n : a, 0)
  if (g.on === 'page') return rows.reduce((a, r) => r.k === 'view' && r.p === g.target ? a + r.n : a, 0)
  if (g.on === 'form') return forms(rows).filter(f => g.target === 'any' || f.key === g.target).reduce((a, f) => a + f.sent, 0)
  return rows.reduce((a, r) => r.k === 'sec' && r.e === g.target ? a + r.n : a, 0)
}
/** Contatti: telefono, email, WhatsApp toccati e moduli inviati. */
export const contacts = (rows: Row[]) => ['tel', 'mail', 'wa'].reduce((a, k) => a + rows.reduce((b, r) => r.k === 'out' && r.e === k ? b + r.n : b, 0), 0) + forms(rows).reduce((a, f) => a + f.sent, 0)
export function attention(doc: CmsDoc, schema: Schema, page: string, rows: Row[]) {
  const [id, item] = page.split('/'), p = item ? doc.pages.find(x => x.kind === 'collection' && x.collection === id) : doc.pages.find(x => x.id === id), mine = rows.filter(r => r.p === page), views = sum(mine, 'view'); if (!p) return []
  return sectionsOf(doc, schema, p).map(x => { const l = mine.filter(r => r.k === 'sec' && r.e === x.id), n = l.reduce((a, r) => a + r.n, 0); return { ...x, reach: views ? Math.min(1, n / views) : 0, secs: n ? l.reduce((a, r) => a + r.s, 0) / n : 0, n } })
}

/** La vista del cliente: cinque numeri e una frase. Si calcola sul server, così il resto non lascia mai il server. */
export interface Brief { arrivals: number; before: number; page: { name: string; n: number } | null; click: { name: string; n: number } | null; contacts: number; device: { name: string; share: number } | null; words: string }
export function brief(doc: CmsDoc, schema: Schema, now: Totals, before: Totals, days: number): Brief {
  const arrivals = sum(now.rows, 'arr'), old = sum(before.rows, 'arr'), pages = top(now.rows, 'view', r => r.p), clicks = top(now.rows, 'clk', r => r.e).filter(c => !keyName(doc, schema, c.key).gone), devs = top(now.rows, 'view', r => r.d), views = sum(now.rows, 'view'), c = contacts(now.rows)
  const page = pages[0] ? { name: pageName(doc, pages[0].key), n: pages[0].n } : null, click = clicks[0] ? { name: keyName(doc, schema, clicks[0].key).name, n: clicks[0].n } : null, device = devs[0] && views ? { name: DEV[devs[0].key as Dev], share: devs[0].n / views } : null
  const change = old >= 20 ? Math.round((arrivals / old - 1) * 100) : null, when = days === 1 ? 'oggi' : `negli ultimi ${days} giorni`
  const words = !arrivals && !views ? 'Ancora nessuna visita in questo periodo.' : `Il sito ha ricevuto ${arrivals} ${arrivals === 1 ? 'visita' : 'visite'} ${when}${change === null ? '' : change === 0 ? ', come nel periodo prima' : `, il ${Math.abs(change)}% in ${change > 0 ? 'più' : 'meno'} del periodo prima`}.${page ? ` La pagina più vista è ${page.name}.` : ''}${c ? ` ${c} ${c === 1 ? 'volta qualcuno ha' : 'volte qualcuno ha'} provato a contattarti.` : ''}`
  return { arrivals, before: old, page, click, contacts: c, device, words }
}

/* ---------- Con il consenso ---------- */
export interface Detail { views: number; people: number; back: number; visits: number; capped: boolean; paths: { from: string; to: string; n: number }[]; /** per pagina, la sequenza di sezioni più comune */ orders: Record<string, string[]>; stops: { form: string; field: string; n: number }[]; goals: Record<string, { ref: string; n: number }[]> }
/** Solo somme: i codici dei visitatori servono a contare e non escono da qui. */
export function detail(l: Visit[], goals: Goal[], cap: number): Detail {
  const count = <T,>(x: T[], key: (v: T) => string) => { const m = new Map<string, number>(); for (const v of x) m.set(key(v), (m.get(key(v)) ?? 0) + 1); return [...m].sort((a, b) => b[1] - a[1]) }
  const sessions = new Map<string, Visit[]>(); for (const v of [...l].sort((a, b) => a.at - b.at)) sessions.set(v.s, [...sessions.get(v.s) ?? [], v])
  const per = new Map<string, Set<string>>(); for (const v of l) per.set(v.v, (per.get(v.v) ?? new Set()).add(v.s))
  const hit = (g: Goal, v: Visit) => g.on === 'page' ? v.p === g.target : g.on === 'section' ? v.ord.includes(g.target) : g.on === 'click' ? v.pts.some(p => p[0] === g.target) : false
  return {
    views: l.filter(v => v.n).length, people: per.size, back: [...per.values()].filter(s => s.size > 1).length, visits: sessions.size, capped: l.length >= cap,
    paths: count(l.filter(v => v.n && v.prev && v.prev !== v.p), v => `${v.prev} ${v.p}`).slice(0, 12).map(([k, n]) => { const [from, to] = k.split(' '); return { from, to, n } }),
    orders: Object.fromEntries([...new Set(l.map(v => v.p))].flatMap(p => { const o = count(l.filter(v => v.p === p && v.ord.length > 1), v => v.ord.slice(0, 5).join(' '))[0]; return o ? [[p, o[0].split(' ')]] : [] })),
    stops: count(l.flatMap(v => v.stop), s => s.join(' ')).slice(0, 30).map(([k, n]) => { const [form, field] = k.split(' '); return { form, field, n } }),
    goals: Object.fromEntries(goals.filter(g => ['page', 'section', 'click'].includes(g.on)).map(g => [g.id, count([...sessions.values()].filter(s => s.some(v => hit(g, v))), s => s.find(v => v.ref)?.ref ?? 'diretto').slice(0, 5).map(([ref, n]) => ({ ref, n }))])),
  }
}

/** Ciò che lo studio riceve: tutto, oppure solo brief per chi ha il ruolo Contenuti. sql = su Supabase mancano ancora le tabelle. */
export interface Report { days?: string[]; now?: Totals; before?: Totals; detail?: Detail | null; brief?: Brief; sql?: true }

/** Per un'AI: gli stessi numeri con i nomi, già sommati. Mai una singola visita. */
export function digest(doc: CmsDoc, schema: Schema, r: Report) {
  if (r.sql) return 'Le statistiche non sono ancora attive su Supabase: va rilanciato cms/supabase.sql.'
  if (r.brief) return r.brief; const now = r.now!.rows, old = r.before!.rows, v = sum(now, 'view'), named = (k: Kind, max: number) => top(now, k, x => x.e).slice(0, max).map(x => { const m = keyName(doc, schema, x.key); return { nome: m.name, dove: m.where, elemento: x.key, volte: x.n } })
  const d = r.detail
  return {
    periodo: { da: r.days![0], a: r.days!.at(-1) }, nota: 'Somme senza riconoscere le persone: gli arrivi non sono visitatori unici. Chi blocca gli script non si vede.',
    ...(!counting(doc.site.stats) ? { stato: 'La raccolta è spenta: la accende una persona dalla Dashboard.' } : {}),
    ...(r.now!.full ? { avviso: 'In almeno un giorno si è raggiunto il limite di conteggi: quel giorno i numeri sono più bassi del vero.' } : {}),
    arrivi: { ora: sum(now, 'arr'), periodoPrima: sum(old, 'arr') }, pagineViste: { ora: v, periodoPrima: sum(old, 'view') }, secondiAttiviPerPagina: v ? Math.round(sum(now, 'view', 's') / v) : 0,
    provenienza: top(now, 'arr', x => siteName(x.e)).slice(0, 10).map(x => ({ da: x.key, arrivi: x.n })), dispositivi: top(now, 'view', x => x.d).map(x => ({ tipo: DEV[x.key as Dev], quota: `${Math.round(x.n / v * 100)}%` })),
    pagine: top(now, 'view', x => x.p).slice(0, 12).map(x => ({ pagina: pageName(doc, x.key), id: x.key, viste: x.n, secondi: Math.round(x.s / Math.max(1, x.n)), sezioni: attention(doc, schema, x.key, now).map(s => ({ nome: s.name, id: s.id, arriva: `${Math.round(s.reach * 100)}%`, secondi: Math.round(s.secs) })) })),
    clic: named('clk', 20), clicRipetuti: named('rage', 10), clicAVuoto: named('dead', 10), contattiEsterni: top(now, 'out', x => x.e).slice(0, 10).map(x => ({ verso: outName(x.key), volte: x.n })),
    moduli: forms(now).map(f => ({ nome: keyName(doc, schema, f.key).name, elemento: f.key, visto: f.seen, iniziato: f.started, inviato: f.sent, ...(f.sure ? {} : { nota: 'sono tentativi di invio, non invii confermati' }) })),
    obiettivi: (doc.site.stats?.goals ?? []).map(g => ({ id: g.id, nome: g.name, volte: goalCount(now, g), periodoPrima: goalCount(old, g) })),
    ...(d?.views ? { traChiHaAccettato: { pagineViste: d.views, visitatori: d.people, tornati: d.back, percorsi: d.paths.map(p => ({ da: pageName(doc, p.from), a: pageName(doc, p.to), volte: p.n })), campiInCuiCiSiFerma: d.stops.slice(0, 10).map(x => ({ modulo: x.form, campo: x.field, volte: x.n })) } } : {}),
  }
}

/* ---------- Controlli ---------- */
const LANG = /^[a-z]{2}(-[a-z]{2})?$/i, TINT = /^(#[0-9a-f]{3,8}|var\(--[\w-]{1,60}\)|(rgb|hsl|oklch)a?\([\d\s.,%/deg-]{1,60}\))$/i, FACE = /^(var\(--[\w-]{1,60}\)|inherit)$/
export function badStats(s: SiteStats): string | null {
  const no = 'Statistiche: impostazioni non valide.'; if (!s || typeof s !== 'object' || Array.isArray(s) || Object.keys(s).some(k => !['base', 'detail', 'days', 'goals'].includes(k))) return no
  if ((s.base !== undefined && !['on', 'consent', 'off'].includes(s.base)) || (s.detail !== undefined && typeof s.detail !== 'boolean') || (s.days !== undefined && ![30, 90, 180].includes(s.days))) return no
  if (s.goals !== undefined && (!Array.isArray(s.goals) || s.goals.length > 40)) return 'Gli obiettivi sono al massimo 40.'
  for (const g of s.goals ?? []) { const t = typeof g?.target === 'string' ? g.target : ''; if (!/^[\w-]{1,60}$/.test(g?.id ?? '') || typeof g.name !== 'string' || !g.name.trim() || g.name.length > 120) return 'Obiettivo: nome non valido.'; if (!(g.on === 'out' ? t === 'any' || OUT.test(t) : g.on === 'page' ? PAGE.test(t) : g.on === 'form' ? t === 'any' || KEY.test(t) : ['click', 'section'].includes(g.on) && KEY.test(t))) return `Obiettivo "${g.name.slice(0, 40)}": scegli cosa deve succedere.` }
  return null
}
export function badBanner(b: Banner): string | null {
  const no = 'Banner: aspetto non valido.'; if (!b || typeof b !== 'object' || Array.isArray(b)) return no
  for (const [k, v] of Object.entries(b)) {
    if (v === undefined) continue
    if (k === 'place' ? !['left', 'center', 'right', 'bar', 'window'].includes(v) : k === 'button' ? !['full', 'line', 'round'].includes(v) : ['bg', 'ink', 'accent'].includes(k) ? typeof v !== 'string' || !TINT.test(v) : k === 'font' ? typeof v !== 'string' || !FACE.test(v) : ['size', 'radius', 'pad'].includes(k) ? typeof v !== 'number' || !(v >= 0 && v <= 80) : ['flat', 'line'].includes(k) ? typeof v !== 'boolean' : k !== 'texts') return no
    if (k === 'texts') { if (!v || typeof v !== 'object' || Array.isArray(v) || Object.keys(v).length > 40) return no; for (const [l, t] of Object.entries(v as Record<string, any>)) if (!LANG.test(l) || !t || typeof t !== 'object' || Object.entries(t).some(([a, x]) => !['title', 'text', 'yes', 'no', 'pick', 'save'].includes(a) || typeof x !== 'string' || x.length > 600)) return no }
  }
  return null
}
/** Il giorno in Italia: le visite di mezzanotte e mezza sono di oggi, non di ieri. */
export const dayOf = (t: number) => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Rome' }).format(t)
export const daysBack = (n: number, now = Date.now()) => { const noon = Date.parse(`${dayOf(now)}T12:00:00Z`); /* si conta dal mezzogiorno: col cambio dell'ora nessun giorno si salta o si ripete */ return Array.from({ length: n }, (_, i) => new Date(noon - (n - 1 - i) * 864e5).toISOString().slice(0, 10)) }
