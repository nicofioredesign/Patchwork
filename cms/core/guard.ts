import type { CmsDoc, CmsNode } from './types.ts'
import { roots, walk } from './ops.ts'
import { codeOf } from './i18n.ts'
import { parseRich, STYLE_MARKS } from './rich.ts'

/** full = tutto; content = solo testi, link, immagini e SEO; view = guarda e basta; ai = tutto, tranne inserire codice HTML. */
export type Role = 'full' | 'content' | 'view' | 'ai'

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

/** Confronta prima e dopo, non le singole operazioni: non c'è un giro largo che passi. Restituisce il motivo del rifiuto. */
export function guard(before: CmsDoc, after: CmsDoc, role: Role): string | null {
  if (role === 'view') return 'Hai un accesso in sola visione.'
  if (role === 'content' && skeleton(before) !== skeleton(after)) return 'Il design è bloccato: qui si modificano testi, link, immagini e SEO.'
  if (role === 'content') { const old = looks(before); for (const l of looks(after)) if (!old.has(l)) return 'Colori, font e misure del testo fanno parte del design: puoi usare grassetto, corsivo e link.' }
  // chi controlla questi codici riceve i dati di chi visita: li mette una persona
  if (role === 'ai' && JSON.stringify(before.site.track ?? {}) !== JSON.stringify(after.site.track ?? {})) return 'I codici di Google e Pixel li imposta una persona, da Impostazioni.'
  // che cosa si raccoglie di chi visita, e come lo si chiede, lo decide una persona
  if (role === 'ai' && [before, after].map(d => { const { goals: _, ...s } = d.site.stats ?? {}; return JSON.stringify([s.base, s.detail, s.days, d.site.banner]) }).reduce((a, b) => a === b ? '' : 'x')) return 'Statistiche e banner li imposta una persona, dal pannello Statistiche. Tu puoi cambiare solo gli obiettivi.'
  if (role === 'ai') { const old = embeds(before); for (const e of embeds(after)) if (!old.has(e)) return "L'AI non può inserire codice HTML. Aggiungilo tu dallo studio." }
  return null
}

/** Un SVG aperto da solo può eseguire script: si accettano solo quelli senza codice. */
export const unsafeSvg = (s: string) => /<\s*(?:[\w.-]+:)?(script|foreignObject|iframe|object|embed|handler|!ENTITY)|[\s"'/]on[a-z]+\s*=|(javascript|data\s*:\s*text\/html)\s*:?|<!ENTITY/i.test(s.replace(/&#x?[0-9a-f]+;?/gi, m => { const n = m[2] === 'x' ? parseInt(m.slice(3), 16) : parseInt(m.slice(2), 10); return n > 0 && n < 0x10ffff ? String.fromCodePoint(n) : '' }).replace(/[\t\r\n]+(?=[a-z]*:)/gi, ''))
