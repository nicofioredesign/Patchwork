import { lingua } from './lingua.ts'
import { gemelle } from './images.ts'
import type { BlockSchema, CmsDoc, CmsNode, CmsPage, Field, Schema, Tr } from './types.ts'
import { collectionOf, templateOf } from './collections.ts'
import { roots, walk } from './ops.ts'
import { parseRich, STYLE_MARKS } from './rich.ts'

/** Le lingue del sito. La principale è quella in cui scrivi; le altre conservano solo i testi tradotti.
 *  Design, immagini e link restano unici: cambi una volta e vale ovunque.
 *
 *  Chiavi: n.<elemento>.<campo>  o.<istanza>.<elemento interno>.<campo>  p.<pagina>.title|slug|seo.title|seo.description
 *          c.<collezione>.slug  i.<collezione>.<voce>.$name|$slug|<campo>  s.description|entity.description  f.<file>.alt */
export const KEY = /^[nopcisf](\.[\w$-]+)+$/, CODE = /^[a-z]{2}(-[a-z]{2})?$/
export type UnitKind = 'testo' | 'formattato' | 'lungo' | 'immagine' | 'seo' | 'nome' | 'indirizzo'
export interface Unit { key: string; text: string; kind: UnitKind; label: string }
export interface Group { id: string; name: string; kind: 'pagina' | 'componente' | 'voce' | 'sito'; units: Unit[] }

/** Impronta breve di un testo (cyrb53): basta a sapere se è cambiato. */
export function hash(s: string) {
  let a = 0xdeadbeef, b = 0x41c6ce57
  for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677) }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909); b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909)
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36)
}
/** Campi che sono testo per la macchina, non per chi legge. */
const FIXED = ['href', 'src', 'ref', 'level', 'tag', 'embed', 'anchor', 'sizes', 'css']
const words = (t: unknown): t is string => typeof t === 'string' && /\p{L}/u.test(t) && !/^(https?:\/\/|mailto:|tel:|\/)\S*$/.test(t.trim())
export const langName = (code: string, inside = lingua()) => { try { const n = new Intl.DisplayNames([inside], { type: 'language' }).of(code) ?? code; return n[0].toUpperCase() + n.slice(1) } catch { return code } }
export const isRtl = (code: string) => /^(ar|he|fa|ur)\b/.test(code)
export const langs = (doc: CmsDoc) => [doc.site.lang, ...(doc.site.locales ?? []).map(l => l.code)]
export const publicLangs = (doc: CmsDoc) => [doc.site.lang, ...(doc.site.locales ?? []).filter(l => l.on).map(l => l.code)]

/* ---------- Tutti i testi da tradurre, nell'ordine in cui si leggono ---------- */
function fieldUnits(fields: Record<string, Field>, values: Record<string, any>, base: string, name: string, skip: (k: string) => boolean = () => false): Unit[] {
  const out: Unit[] = []
  for (const [k, f] of Object.entries(fields)) {
    if (FIXED.includes(k) || skip(k)) continue
    const v = values?.[k], key = `${base}.${k}`, label = `${name}: ${f.label.toLowerCase()}`
    if ((f.type === 'text' || f.type === 'textarea') && words(v)) out.push({ key, text: v, kind: f.rich ? 'formattato' : 'testo', label })
    else if (f.type === 'image' && words(v?.alt)) out.push({ key: `${key}.alt`, text: v.alt, kind: 'immagine', label: `${label}, descrizione` })
    else if (f.type === 'list' && Array.isArray(v)) v.forEach((x, i) => out.push(...fieldUnits(f.fields, x, `${key}.${i}`, `${name} ${i + 1}`)))
  }
  return out
}
export function groups(doc: CmsDoc, schema: Schema, code?: string): Group[] {
  const by = new Map(schema.blocks.map(b => [b.type, b])), slugs = doc.site.locales?.find(l => l.code === code)?.slugs !== false, out: Group[] = []
  const name = (n: CmsNode, b?: BlockSchema) => n.name || b?.label || n.type
  const nodes = (root: CmsNode) => {
    const l: Unit[] = []
    walk(root, n => {
      const b = by.get(n.type)
      if (n.type === 'component') { for (const [inner, o] of Object.entries(n.overrides ?? {})) { let t: CmsNode | undefined; doc.components.forEach(c => walk(c.root, x => { if (x.id === inner) t = x })); const d = t && by.get(t.type); if (d) l.push(...fieldUnits(d.fields, o, `o.${n.id}.${inner}`, name(t!, d))) } }
      else if (b && n.type !== 'collection-list') l.push(...fieldUnits(b.fields, n.props, `n.${n.id}`, name(n, b), k => !!n.bind?.[k] || !!n.lists?.[k]).map(u => n.type === 'richtext' ? { ...u, kind: 'lungo' as const } : u))
    })
    return l
  }
  const site: Unit[] = [['description', doc.site.description, 'Descrizione del sito'], ['entity.description', doc.site.entity?.description, 'Chi siete']].filter(x => words(x[1])).map(([k, text, label]) => ({ key: `s.${k}`, text: text!, kind: 'seo', label: label! }))
  if (site.length) out.push({ id: 's', name: 'Sito', kind: 'sito', units: site })
  const capo = gemelle(doc.assets), pics = doc.assets.filter(a => a.type === 'image' && (capo.get(a.id) ?? a.id) === a.id && !a.deco && words(a.alt)).map(a => ({ key: `f.${a.id}.alt`, text: a.alt!, kind: 'immagine' as const, label: a.name })); if (pics.length) out.push({ id: 'f', name: 'Immagini', kind: 'sito', units: pics })
  for (const p of doc.pages) {
    const l: Unit[] = [], hidden = p.kind === 'collection' || p.utility === 'notfound' || p.utility === 'closed'
    if (p.kind !== 'collection' && words(p.title)) l.push({ key: `p.${p.id}.title`, text: p.title, kind: 'nome', label: 'Nome della pagina' })
    if (slugs && !hidden && p.slug !== '/') l.push({ key: `p.${p.id}.slug`, text: seg(p.slug), kind: 'indirizzo', label: 'Indirizzo' })
    for (const [k, label] of [['title', 'Titolo SEO'], ['description', 'Descrizione SEO']] as const) if (words((p.seo[k] ?? '').replace(/\{[^}]*\}/g, ''))) l.push({ key: `p.${p.id}.seo.${k}`, text: p.seo[k]!, kind: 'seo', label })
    out.push({ id: p.id, name: p.kind === 'collection' ? `${collectionOf(doc, p.collection)?.name ?? p.title}: modello` : p.title, kind: 'pagina', units: [...l, ...nodes(p.root)] })
  }
  for (const c of doc.components) out.push({ id: c.id, name: c.name, kind: 'componente', units: nodes(c.root) })
  for (const c of doc.collections ?? []) {
    if (slugs && templateOf(doc, c.id) && !doc.pages.some(p => p.slug === c.slug)) out.push({ id: c.id, name: c.name, kind: 'sito', units: [{ key: `c.${c.id}.slug`, text: seg(c.slug), kind: 'indirizzo', label: 'Indirizzo della collezione' }] })
    for (const i of c.items) {
      const b = `i.${c.id}.${i.id}`, l: Unit[] = words(i.name) ? [{ key: `${b}.$name`, text: i.name, kind: 'nome', label: 'Nome' }] : []
      if (slugs && templateOf(doc, c.id)) l.push({ key: `${b}.$slug`, text: i.slug, kind: 'indirizzo', label: 'Indirizzo' })
      for (const f of c.fields) { const v = i.values[f.key]; if (f.type === 'gallery') { (Array.isArray(v) ? v : []).forEach((p, n) => { if (words(p?.alt)) l.push({ key: `${b}.${f.key}.${n}.alt`, text: p.alt, kind: 'immagine', label: `${f.label} ${n + 1}, descrizione` }) }); continue } if (f.type === 'image' ? words(v?.alt) : ['text', 'rich', 'body'].includes(f.type) && words(v)) l.push(f.type === 'image' ? { key: `${b}.${f.key}.alt`, text: v.alt, kind: 'immagine', label: `${f.label}, descrizione` } : { key: `${b}.${f.key}`, text: v, kind: f.type === 'body' ? 'lungo' : f.type === 'rich' ? 'formattato' : 'testo', label: f.label }) }
      out.push({ id: `${c.id}/${i.id}`, name: i.name, kind: 'voce', units: l })
    }
  }
  return out.filter(g => g.units.length)
}
const seg = (slug: string) => slug.split('/').filter(Boolean).at(-1) ?? ''

/* ---------- Trovare la traduzione di un testo ---------- */
const tail = (key: string) => key.split('.').at(-1)!, inList = (key: string) => /\.\d+(\.|$)/.test(key)
export type TrState = 'ok' | 'old' | 'missing'
/** Prima la chiave esatta, poi lo stesso testo già tradotto altrove: così spostare, duplicare o riordinare non fa perdere nulla.
 *  Se l'originale è cambiato resta la traduzione di prima, segnata da rivedere. Negli elenchi no: potrebbe essere di un'altra voce. */
function finder(tr: Record<string, Tr>) {
  const memo = new Map<string, string>()
  for (const [k, e] of Object.entries(tr)) memo.set(`${tail(k)}|${e.h}`, e.t)
  return (key: string, text: string): { t: string; state: TrState; old?: string } => {
    const e = Object.hasOwn(tr, key) ? tr[key] : undefined, h = hash(text); if (e?.h === h) return { t: e.t, state: 'ok' }
    const m = memo.get(`${tail(key)}|${h}`); if (m !== undefined) return { t: m, state: 'ok' }
    return e ? { t: inList(key) ? text : e.t, state: 'old', old: e.t } : { t: text, state: 'missing' }
  }
}
export interface Row extends Unit { t: string; state: TrState }
export function rows(doc: CmsDoc, schema: Schema, code: string): (Omit<Group, 'units'> & { units: Row[] })[] {
  const get = finder(doc.i18n?.[code] ?? {})
  return groups(doc, schema, code).map(g => ({ ...g, units: g.units.map(u => { const r = get(u.key, u.text); return { ...u, state: r.state, t: r.state === 'missing' ? '' : r.old ?? r.t } }) }))
}
export function progress(doc: CmsDoc, schema: Schema, code: string) {
  const l = rows(doc, schema, code).flatMap(g => g.units), n = (s: TrState) => l.filter(u => u.state === s).length
  return { total: l.length, ok: n('ok'), old: n('old'), missing: n('missing'), pct: l.length ? Math.floor(n('ok') / l.length * 100) : 100 }
}
/** Il testo di partenza di una chiave, oppure undefined se non esiste più. */
export function sourceText(doc: CmsDoc, key: string): string | undefined {
  if (!KEY.test(key)) return
  const [k, id, ...p] = key.split('.'), at = (o: any, path: string[]) => { const v = path.reduce((x, s) => x !== null && typeof x === 'object' && Object.hasOwn(x, s) ? x[s] : undefined, o); return typeof v === 'string' ? v : undefined }
  if (k === 's') return at(doc.site, [id, ...p])
  if (k === 'f') return at(doc.assets.find(a => a.id === id), p)
  if (k === 'p') { const g = doc.pages.find(x => x.id === id); return p[0] === 'slug' ? g && seg(g.slug) : p[0] === 'title' || p[0] === 'seo' ? at(g, p) : undefined }
  if (k === 'c') { const c = collectionOf(doc, id); return c && p[0] === 'slug' ? seg(c.slug) : undefined }
  if (k === 'i') { const i = collectionOf(doc, id)?.items.find(x => x.id === p[0]); return !i ? undefined : p[1] === '$name' ? i.name : p[1] === '$slug' ? i.slug : at(i.values, p.slice(1)) }
  let n: CmsNode | undefined; for (const { root } of roots(doc)) walk(root, x => { if (x.id === id) n = x })
  return k === 'n' ? at(n?.props, p) : at(n?.overrides, p)
}
const ownerGone = (doc: CmsDoc) => { const ids = new Set<string>(); roots(doc).forEach(r => walk(r.root, n => ids.add(n.id))); doc.pages.forEach(p => ids.add(p.id)); doc.assets.forEach(a => ids.add(a.id)); doc.collections?.forEach(c => { ids.add(c.id); c.items.forEach(i => ids.add(`${c.id}.${i.id}`)) }); return (key: string) => { const [k, a, b] = key.split('.'); return k !== 's' && !ids.has(k === 'i' ? `${a}.${b}` : a) } }
/** Toglie le traduzioni di elementi eliminati. */
export function prune(doc: CmsDoc) { const gone = ownerGone(doc); for (const tr of Object.values(doc.i18n ?? {})) for (const k of Object.keys(tr)) if (gone(k)) delete tr[k] }

/* ---------- Indirizzi: /lampade/mira → /en/lamps/mira ---------- */
export function paths(doc: CmsDoc, code: string): (path: string) => string {
  if (code === doc.site.lang) return p => p
  const tr = doc.i18n?.[code] ?? {}, on = doc.site.locales?.find(l => l.code === code)?.slugs !== false, get = finder(tr), at = new Map<string, string>()
  if (on) {
    for (const c of doc.collections ?? []) { at.set(c.slug, get(`c.${c.id}.slug`, seg(c.slug)).t); for (const i of c.items) at.set(`${c.slug}/${i.slug}`, get(`i.${c.id}.${i.id}.$slug`, i.slug).t) }
    for (const p of doc.pages) if (p.slug !== '/' && p.kind !== 'collection') at.set(p.slug, get(`p.${p.id}.slug`, seg(p.slug)).t)
  }
  return path => { const l = path.split('/').filter(Boolean); return `/${code}${l.map((s, i) => '/' + (at.get('/' + l.slice(0, i + 1).join('/')) ?? s)).join('')}` }
}
/** Ogni pagina e voce pubblica con il suo indirizzo in una lingua. */
export function addresses(doc: CmsDoc, code: string): Map<string, string> {
  const loc = paths(doc, code), out = new Map<string, string>()
  for (const p of doc.pages) if (!p.kind || p.utility === 'search') out.set(p.id, loc(p.slug))
  for (const c of doc.collections ?? []) if (templateOf(doc, c.id)) for (const i of c.items) if (!i.draft) out.set(`${c.id}/${i.id}`, loc(`${c.slug}/${i.slug}`))
  return out
}
/** La lingua di un indirizzo: /en/lamps → en. */
export const codeOf = (doc: CmsDoc, path: string, all = false) => { const c = path.split('/')[1] ?? ''; return doc.site.locales?.find(l => l.code === c && (all || l.on))?.code ?? '' }

/* ---------- Il documento in un'altra lingua ---------- */
const META = new WeakMap<CmsDoc, { source: CmsDoc; code: string; href: (h: string) => string }>()
/** Da dove viene un documento tradotto; per quello originale, sé stesso. */
export const original = (doc: CmsDoc) => META.get(doc)?.source ?? doc
export const localHref = (doc: CmsDoc, h: string) => META.get(doc)?.href(h) ?? h
const cache = new WeakMap<CmsDoc, Map<string, CmsDoc>>()
/** Una copia del documento con i testi e gli indirizzi tradotti. Tutto il resto del CMS la usa come se fosse un sito a sé. */
export function localize(doc: CmsDoc, code: string): CmsDoc {
  if (!code || code === doc.site.lang || !doc.site.locales?.some(l => l.code === code)) return doc
  const hit = cache.get(doc)?.get(code); if (hit) return hit
  const get = finder(doc.i18n?.[code] ?? {}), loc = paths(doc, code), tx = (key: string, t: any) => typeof t === 'string' && t ? get(key, t).t : t
  const deep = (v: any, key: string): any => typeof v === 'string' ? tx(key, v) : Array.isArray(v) ? v.map((x, i) => deep(x, `${key}.${i}`)) : v && typeof v === 'object' ? 'href' in v ? v : Object.fromEntries(Object.entries(v).map(([k, x]) => [k, FIXED.includes(k) ? x : deep(x, `${key}.${k}`)])) : v
  const props = (o: Record<string, any>, base: string) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, FIXED.includes(k) ? v : deep(v, `${base}.${k}`)]))
  const node = (n: CmsNode): CmsNode => ({ ...n, props: n.type === 'component' ? n.props : props(n.props, `n.${n.id}`), ...(n.overrides ? { overrides: Object.fromEntries(Object.entries(n.overrides).map(([i, o]) => [i, props(o, `o.${n.id}.${i}`)])) } : {}), ...(n.children ? { children: n.children.map(node) } : {}) })
  const page = (p: CmsPage): CmsPage => { const root = node(p.root); return { ...p, title: tx(`p.${p.id}.title`, p.title), slug: p.kind === 'collection' ? `${loc(p.slug.slice(0, -2))}/*` : loc(p.slug), seo: { ...p.seo, title: tx(`p.${p.id}.seo.title`, p.seo.title), description: tx(`p.${p.id}.seo.description`, p.seo.description), ...(p.seo.canonical?.startsWith('/') ? { canonical: loc(p.seo.canonical) } : {}) }, root: { ...root, attrs: { ...root.attrs, lang: code, ...(isRtl(code) ? { dir: 'rtl' } : {}) } } } }
  const capo = gemelle(doc.assets)
  const known = new Set([...addresses(doc, doc.site.lang).values()]), moved: CmsDoc['redirects'] = []
  // chi arriva con l'indirizzo originale dopo /en trova comunque la pagina giusta
  const plain = (p: string) => `/${code}${p === '/' ? '' : p}`; for (const p of known) if (loc(p) !== plain(p)) moved.push({ from: plain(p), to: loc(p) })
  const out: CmsDoc = {
    ...doc, site: { ...doc.site, lang: code, description: tx('s.description', doc.site.description), ...(doc.site.entity ? { entity: { ...doc.site.entity, description: tx('s.entity.description', doc.site.entity.description) } } : {}) },
    assets: doc.assets.map(a => a.alt ? { ...a, alt: tx(`f.${capo.get(a.id) ?? a.id}.alt`, a.alt) } : a), components: doc.components.map(c => ({ ...c, root: node(c.root) })), pages: doc.pages.map(page),
    collections: doc.collections?.map(c => ({ ...c, slug: loc(c.slug), old: undefined, items: c.items.map(i => { const b = `i.${c.id}.${i.id}`, s = loc(`${c.slug}/${i.slug}`); return { ...i, name: tx(`${b}.$name`, i.name), slug: seg(s), old: undefined, values: Object.fromEntries(Object.entries(i.values).map(([k, v]) => [k, deep(v, `${b}.${k}`)])) } }) })),
    redirects: [...doc.redirects.filter(r => codeOf(doc, r.from, true)), ...moved, ...doc.redirects.filter(r => !codeOf(doc, r.from, true)).map(r => ({ from: plain(r.from), to: loc(r.to) }))],
  }
  META.set(out, { source: doc, code, href: h => { const [, p, rest] = h.match(/^([^?#]*)([\s\S]*)$/)!; return known.has(p) ? loc(p) + rest : h } })
  if (!cache.has(doc)) cache.set(doc, new Map()); cache.get(doc)!.set(code, out)
  return out
}

/** La stessa pagina nelle altre lingue: per hreflang, sitemap e menu delle lingue. */
export function alternates(doc: CmsDoc, id: string, all = false): { code: string; path: string }[] {
  const src = original(doc), l = all ? langs(src) : publicLangs(src)
  return l.length < 2 ? [] : l.map(code => ({ code, path: addresses(src, code).get(id) ?? paths(src, code)('/') }))
}
/** Pagine e voci tradotte per meno di due terzi: restano visitabili, ma non si propongono ai motori di ricerca in quella lingua. */
export function unready(doc: CmsDoc, code: string, schema: Schema): Set<string> {
  const src = original(doc); if (code === src.site.lang) return new Set()
  return new Set(rows(src, schema, code).filter(g => { const l = g.units.filter(u => u.kind !== 'indirizzo'); return l.length > 0 && l.filter(u => u.state !== 'missing').length / l.length < 2 / 3 }).map(g => g.id))
}

/* ---------- Controllo di una traduzione ---------- */
const bag = (l: string[]) => [...l].sort().join('\n')
/** Formattazione, link, immagini e segnaposto devono essere gli stessi dell'originale. */
export function wrong(kind: UnitKind, from: string, to: string): string | null {
  if (typeof to !== 'string' || !to.trim()) return 'è vuota'
  if (kind === 'indirizzo') return /^[a-z0-9]+(-[a-z0-9]+)*$/.test(to) && to.length <= 80 ? null : 'un indirizzo ha solo lettere minuscole senza accenti, numeri e trattini'
  const marks = (s: string) => { const r = parseRich(s); return [...new Set(r.flatMap(x => [x.m.a && `link ${x.m.a}`, ...STYLE_MARKS.map(k => x.m[k] && `${k}=${x.m[k]}`)]).filter(Boolean) as string[]), ...(r.some(x => x.m.b) ? ['grassetto'] : [])] }
  const a = marks(from), b = marks(to), lost = a.find(x => !b.includes(x)), extra = b.find(x => !a.includes(x))
  if (lost) return `manca ${lost}`; if (extra) return `c'è in più ${extra}`
  const hold = (s: string) => s.match(/\{\$?\w+\}|%s/g) ?? []; if (bag(hold(from)) !== bag(hold(to))) return 'i segnaposto tra graffe sono cambiati'
  if (kind === 'lungo') { const pics = (s: string) => [...s.matchAll(/!\[[^\]]*\]\(([^)\s]+)\)/g)].map(m => m[1]), heads = (s: string) => s.split('\n').map(l => l.match(/^(#{2,4}) /)?.[1] ?? '').filter(Boolean); if (bag(pics(from)) !== bag(pics(to))) return 'le immagini sono cambiate'; if (heads(from).join() !== heads(to).join()) return 'i titoletti sono cambiati' }
  if (to.length > from.length * 4 + 80) return 'è molto più lunga dell\'originale'
  return null
}
