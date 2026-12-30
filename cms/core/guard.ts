import type { CmsDoc, CmsNode } from './types.ts'
import { roots, walk } from './ops.ts'
import { codeOf } from './i18n.ts'
import { parseRich, STYLE_MARKS } from './rich.ts'

/** full = Admin, tutto; design = tutto tranne persone, dominio, tracciamento e codice HTML; content = testi, voci, link e immagini; seo = come il sito si trova: titoli, indirizzi, testi alternativi, dati per Google e per le AI; view = guarda e basta; ai = tutto, tranne inserire codice HTML. */
export type Role = 'full' | 'design' | 'content' | 'seo' | 'view' | 'ai'
/** I ruoli di una persona o di un link: l'AI ha il suo, e non si assegna. */
export type Persona = Exclude<Role, 'ai'>
export const PERSONE: Persona[] = ['full', 'design', 'content', 'seo', 'view']

const FIXED = ['css', 'ref', 'embed', 'tag', 'anchor', 'level', 'sizes', 'priority']
const bone = (n: CmsNode): unknown => [n.id, n.type, n.name, n.styles, n.hidden, n.motion, n.classes, n.scale, n.attrs, n.parts, n.bind, n.lists, n.type === 'collection-list' && n.props, FIXED.map(k => n.props[k]), Object.entries(n.overrides ?? {}).flatMap(([id, o]) => FIXED.filter(k => k in o).map(k => [id, k, o[k]])), n.children?.map(bone)]
/** Tutto ciò che non è contenuto: se resta identico, il design non è stato toccato. */
const skeleton = (d: CmsDoc) => JSON.stringify([d.site, d.tokens, d.type, d.classes, d.fonts, d.plugins, d.redirects.filter(r => !codeOf(d, r.from, true)), d.components.map(c => [c.id, c.name, bone(c.root)]), d.pages.map(p => [p.id, p.title, p.slug, p.kind, p.collection, p.utility, bone(p.root)]), d.collections?.map(c => [c.id, c.name, c.singular, c.slug, c.fields, c.old]), Object.entries(d.i18n ?? {}).map(([l, tr]) => [l, Object.entries(tr).filter(([k]) => /^[pc]\.[^.]+\.slug$/.test(k)).map(([k, e]) => [k, e.t]).sort()]).filter(x => x[1].length)])
const embeds = (d: CmsDoc) => {
  const s = new Set<string>()
  roots(d).forEach(r => walk(r.root, n => [n.props, ...Object.values(n.overrides ?? {})].forEach(p => { if (typeof p.embed === 'string' && p.embed) s.add(p.embed) })))
  return s
}

/** Colori, font e corpi messi dentro i testi: sono design anche loro. */
const looks = (d: CmsDoc) => {
  const s = new Set<string>()
  const visit = (v: unknown): void => { if (typeof v === 'string') { if (v.includes(']{')) for (const r of parseRich(v)) for (const k of STYLE_MARKS) if (r.m[k]) s.add(`${k}=${r.m[k]}`) } else if (v && typeof v === 'object') Object.values(v).forEach(visit) }
  roots(d).forEach(r => walk(r.root, n => { visit(n.props); visit(n.overrides) }))
  d.collections?.forEach(c => c.items.forEach(i => visit(i.values))); visit(d.i18n)
  return s
}

/** Gli indirizzi tradotti e i testi per Google nelle altre lingue. */
const CERCA = /^([pc]\.[^.]+\.slug|i\.[^.]+\.[^.]+\.\$slug|p\.[^.]+\.seo\..+)$/
/** Il sito senza ciò che tocca a chi cura la SEO: se il resto è identico, non ha toccato altro. I file nuovi passano (servono per l'immagine di condivisione), quelli di prima devono restare. */
const senzaSeo = (d: CmsDoc, ids: Set<string>): CmsDoc => { const no = undefined as any; return {
  ...d, rev: 0, lastmod: no, redirects: [], site: { ...d.site, entity: no, bots: no, disallow: no, titleTemplate: no, description: no, image: no },
  pages: d.pages.map(p => ({ ...p, slug: no, seo: no })), collections: d.collections?.map(c => ({ ...c, slug: no, old: no, items: c.items.map(i => ({ ...i, slug: no, old: no })) })),
  assets: d.assets.filter(a => ids.has(a.id)).map(a => ({ ...a, alt: no, deco: no, ai: no })),
  i18n: d.i18n && Object.fromEntries(Object.entries(d.i18n).map(([l, tr]) => [l, Object.fromEntries(Object.entries(tr).filter(([k]) => !CERCA.test(k)))])) } }
/** Il testo alternativo si può scrivere anche solo per un posto, dentro il contenuto. */
const senzaAlt = (d: CmsDoc) => JSON.stringify(d, (k, v) => k === 'alt' && typeof v === 'string' ? undefined : v)
/** Una voce già sul sito a cui è cambiato l'indirizzo. */
const spostata = (prima: CmsDoc, dopo: CmsDoc) => prima.collections?.some(c => { const ora = new Map(dopo.collections?.find(x => x.id === c.id)?.items.map(i => [i.id, i])); return c.items.some(i => { const x = ora.get(i.id); return !i.draft && !!x && (x.slug !== i.slug || JSON.stringify(x.old) !== JSON.stringify(i.old)) }) })
/** Chi riceve i dati di chi visita, e come lo si chiede. */
const misura = (d: CmsDoc) => { const { goals: _, ...s } = d.site.stats ?? {}; return JSON.stringify([d.site.track ?? {}, s.base, s.detail, s.days, d.site.banner]) }
const nuovoCodice = (before: CmsDoc, after: CmsDoc) => { const old = embeds(before); for (const e of embeds(after)) if (!old.has(e)) return true; return false }

/** Confronta prima e dopo, non le singole operazioni: non c'è un giro largo che passi. Restituisce il motivo del rifiuto. testi = chi cura la SEO può scrivere anche nelle pagine. */
export function guard(before: CmsDoc, after: CmsDoc, role: Role, testi = false): string | null {
  if (role === 'view') return 'Hai un accesso in sola visione.'
  if (role === 'design') {
    if (before.site.url !== after.site.url) return 'Il dominio lo cambia un Admin.'
    if (misura(before) !== misura(after)) return 'Codici di tracciamento, statistiche e banner li imposta un Admin.'
    if (nuovoCodice(before, after)) return 'Il codice HTML lo inserisce un Admin.'
  }
  if (role === 'seo') {
    const ids = new Set(before.assets.map(a => a.id)), a = senzaSeo(before, ids), b = senzaSeo(after, ids)
    if (!testi && senzaAlt(a) !== senzaAlt(b)) return 'Con il ruolo SEO si cambiano titoli e descrizioni per Google, indirizzi e testi alternativi: non i testi e il design della pagina.'
    if (testi && skeleton(a) !== skeleton(b)) return 'Il design è bloccato: qui si modificano SEO, testi, link e immagini.'
  }
  if (role === 'content' && spostata(before, after)) return 'Gli indirizzi li cambia chi ha il ruolo SEO, Design o Admin.'
  if (role === 'content' && skeleton(before) !== skeleton(after)) return 'Il design è bloccato: qui si modificano testi, link, immagini e SEO.'
  if (role === 'content' || (role === 'seo' && testi)) { const old = looks(before); for (const l of looks(after)) if (!old.has(l)) return 'Colori, font e misure del testo fanno parte del design: puoi usare grassetto, corsivo e link.' }
  // chi controlla questi codici riceve i dati di chi visita: li mette una persona
  if (role === 'ai' && JSON.stringify(before.site.track ?? {}) !== JSON.stringify(after.site.track ?? {})) return 'I codici di Google e Pixel li imposta una persona, da Impostazioni.'
  // che cosa si raccoglie di chi visita, e come lo si chiede, lo decide una persona
  if (role === 'ai' && [before, after].map(d => { const { goals: _, ...s } = d.site.stats ?? {}; return JSON.stringify([s.base, s.detail, s.days, d.site.banner]) }).reduce((a, b) => a === b ? '' : 'x')) return 'Statistiche e banner li imposta una persona, dal pannello Statistiche. Tu puoi cambiare solo gli obiettivi.'
  if (role === 'ai' && nuovoCodice(before, after)) return "L'AI non può inserire codice HTML. Aggiungilo tu dallo studio."
  return null
}

/** Un SVG aperto da solo può eseguire script: si accettano solo quelli senza codice. */
export const unsafeSvg = (s: string) => /<\s*(?:[\w.-]+:)?(script|foreignObject|iframe|object|embed|handler|!ENTITY)|[\s"'/]on[a-z]+\s*=|(javascript|data\s*:\s*text\/html)\s*:?|<!ENTITY/i.test(s.replace(/&#x?[0-9a-f]+;?/gi, m => { const n = m[2] === 'x' ? parseInt(m.slice(3), 16) : parseInt(m.slice(2), 10); return n > 0 && n < 0x10ffff ? String.fromCodePoint(n) : '' }).replace(/[\t\r\n]+(?=[a-z]*:)/gi, ''))
