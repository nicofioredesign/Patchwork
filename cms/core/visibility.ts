import { entityOf } from './contacts.ts'
import type { Bots, CmsDoc, CmsNode, CmsPage, Schema } from './types.ts'
import { boundProps, fillText, itemUrl, templateOf, type ItemRef } from './collections.ts'
import { alternates, langName, localize, original, publicLangs, unready } from './i18n.ts'
import { parentPath } from './pages.ts'
import { reachable } from './css.ts'
import { PRIMITIVES } from './blocks.ts'
import { plain } from './rich.ts'

import { seoTitle } from './audit.ts'

/** Farsi trovare: motori di ricerca (SEO), risposte dirette (AEO), motori con AI (GEO).
 *  Da qui escono sitemap.xml, robots.txt, llms.txt e i dati strutturati: sempre dal documento, mai scritti a mano. */
const root = (doc: CmsDoc) => doc.site.url.replace(/\/+$/, '')
const abs = (doc: CmsDoc, u?: string) => !u ? undefined : /^https?:\/\//.test(u) ? u : u.startsWith('/') ? root(doc) + u : undefined
export interface Entry { id: string; url: string; path: string; title: string; description: string; lang: string; lastModified?: string; images: string[]; alternates: Record<string, string>; page: CmsPage; item?: ItemRef; doc: CmsDoc }

/** Tutto ciò che è pubblico e trovabile, in ogni lingua online. */
export function entries(all: CmsDoc, schema: Schema, only?: string): Entry[] {
  if (all.site.closed) return []
  const ready = new Map(publicLangs(all).map(c => [c, unready(all, c, schema)]))
  return publicLangs(all).filter(c => !only || c === only).flatMap(code => {
    const doc = localize(all, code), not = ready.get(code)!
    const list: { id: string; page: CmsPage; path: string; item?: ItemRef }[] = [
      ...doc.pages.filter(p => !p.kind).map(page => ({ id: page.id, page, path: page.slug })),
      ...(doc.collections ?? []).flatMap(c => { const page = templateOf(doc, c.id); return page ? c.items.filter(i => !i.draft).map(item => ({ id: `${c.id}/${item.id}`, page, path: itemUrl(doc, c, item), item: { collection: c, item } })) : [] })]
    return list.filter(x => !x.page.seo.noindex && !not.has(x.id) && (!x.page.seo.canonical || x.page.seo.canonical === x.path)).map(x => ({
      ...x, doc, lang: code, url: root(doc) + (x.path === '/' ? '/' : x.path), title: x.item?.item.name ?? (x.path === '/' || x.path === `/${code}` ? doc.site.name : x.page.title), description: about(doc, x.page, x.item), lastModified: all.lastmod?.[x.id],
      images: [...new Set([abs(doc, cover(x.page, x.item))].filter((u): u is string => !!u))],
      alternates: Object.fromEntries(alternates(all, x.id).filter(a => !ready.get(a.code)!.has(x.id)).map(a => [a.code, root(doc) + a.path])),
    }))
  })
}
const cover = (p: CmsPage, r?: ItemRef) => (r && p.seo.imageField ? r.item.values[p.seo.imageField]?.src : '') || p.seo.image
const about = (doc: CmsDoc, p: CmsPage, r?: ItemRef) => plain(r ? fillText(p.seo.description ?? '', doc, r) : p.seo.description ?? '').trim()
export const sitemapEntries = (doc: CmsDoc, schema: Schema) => entries(doc, schema).filter(e => !e.page.seo.nositemap)
export const sitemapUrls = (doc: CmsDoc, schema: Schema) => sitemapEntries(doc, schema).map(e => e.url)

/* ---------- robots.txt ---------- */
export const BOTS: { key: keyof Bots; name: string; hint: string; list: string[] }[] = [
  { key: 'search', name: 'Ricerca con AI', hint: 'Fanno comparire e citare il sito nelle risposte di ChatGPT, Claude e Perplexity.', list: ['OAI-SearchBot', 'Claude-SearchBot', 'PerplexityBot'] },
  { key: 'user', name: 'Letture chieste da una persona', hint: 'Aprono una pagina quando qualcuno la chiede in chat. ChatGPT e Perplexity dicono che qui robots.txt può non valere.', list: ['ChatGPT-User', 'Claude-User', 'Perplexity-User'] },
  { key: 'training', name: 'Addestramento dei modelli', hint: 'Raccolgono testi per i modelli futuri. Spegnerli non toglie il sito dalla ricerca. Google-Extended riguarda anche le fonti usate dall\'app Gemini.', list: ['GPTBot', 'ClaudeBot', 'Google-Extended', 'Applebot-Extended', 'CCBot', 'meta-externalagent', 'Amazonbot', 'Bytespider'] },
]
const PRIVATE = ['/studio', '/cms-preview', '/api/']
export function robotsRules(doc: CmsDoc): { userAgent: string | string[]; allow?: string; disallow: string | string[] }[] {
  const off = BOTS.filter(b => doc.site.bots?.[b.key] === false).flatMap(b => b.list)
  return [{ userAgent: '*', allow: '/', disallow: [...PRIVATE, ...(doc.site.disallow ?? [])] }, ...(off.length ? [{ userAgent: off, disallow: '/' }] : [])]
}
export const robotsTxt = (doc: CmsDoc) => robotsRules(doc).map(r => [...[r.userAgent].flat().map(u => `User-agent: ${u}`), ...(r.allow ? [`Allow: ${r.allow}`] : []), ...[r.disallow].flat().map(d => `Disallow: ${d}`)].join('\n')).join('\n\n') + `\n\nSitemap: ${root(doc)}/sitemap.xml\n`

/* ---------- Il testo di una pagina, come lo legge una macchina ---------- */
/** Testata, piè di pagina e altri componenti ripetuti ovunque: non sono contenuto della pagina. */
function chrome(doc: CmsDoc) { const n = new Map<string, number>(), pages = doc.pages.filter(p => !p.kind); for (const p of pages) for (const ref of new Set(reachable(doc, p.root).filter(x => x.type === 'component').map(x => x.props.ref))) n.set(ref, (n.get(ref) ?? 0) + 1); return new Set([...n].filter(([, k]) => pages.length > 1 && k > pages.length * 0.6).map(([r]) => r)) }
/** Il testo di partenza del blocco non è ancora una domanda vera. */
const SAMPLE = PRIMITIVES.find(b => b.type === 'faq')!.defaults.items[0].q
export interface Bit { kind: 'h' | 'p' | 'body' | 'faq'; level?: number; text: string; q?: string; id: string }
export function bits(doc: CmsDoc, schema: Schema, page: CmsPage, item?: ItemRef): Bit[] {
  const by = new Map(schema.blocks.map(b => [b.type, b])), skip = chrome(doc), out: Bit[] = []
  const texts = (fields: any, v: Record<string, any>, id: string, h1: boolean) => { let first = true; for (const [k, f] of Object.entries<any>(fields)) { if (['anchor', 'sizes', 'embed', 'tag', 'css'].includes(k)) continue; const x = v?.[k]; if (f.type === 'text' || f.type === 'textarea') { const t = typeof x === 'string' ? plain(x).trim() : ''; if (t) { const h = first && /tit|title|heading|nome|name/i.test(k + f.label); out.push(h ? { kind: 'h', level: h1 ? 1 : 2, text: t, id } : { kind: 'p', text: t, id }) } first = false } else if (f.type === 'list' && Array.isArray(x)) for (const y of x) { const l = Object.entries<any>(f.fields).filter(([, g]) => g.type === 'text' || g.type === 'textarea').map(([q]) => typeof y?.[q] === 'string' ? plain(y[q]).trim() : '').filter(Boolean); if (l.length) out.push({ kind: 'p', text: `- ${l.join(', ')}`, id }) } } }
  const go = (n: CmsNode, over?: CmsNode['overrides']) => {
    if (n.type === 'component') { if (skip.has(n.props.ref)) return; const c = doc.components.find(x => x.id === n.props.ref); if (c) go(c.root, n.overrides); return }
    const b = by.get(n.type), own = over?.[n.id] ? { ...n.props, ...over[n.id] } : n.props, p = n.bind || n.lists ? { ...own, ...boundProps(doc, n, item, b?.fields) } : own, t = (x: unknown) => typeof x === 'string' ? plain(x).trim() : ''
    if (n.type === 'heading') { if (t(p.text)) out.push({ kind: 'h', level: +p.level || 2, text: t(p.text), id: n.id }) }
    else if (n.type === 'text') { if (t(p.text)) out.push({ kind: 'p', text: t(p.text), id: n.id }) }
    else if (n.type === 'richtext') { if (t(p.text)) out.push({ kind: 'body', text: String(p.text).split('\n').map(l => /^!\[/.test(l) ? l : plain(l)).join('\n').trim(), id: n.id }) }
    else if (n.type === 'faq') { for (const x of p.items ?? []) if (t(x.q) && t(x.a) && t(x.q) !== SAMPLE) out.push({ kind: 'faq', q: t(x.q), text: t(x.a), id: n.id }) }
    else if (b && !b.primitive) texts(b.fields, p, n.id, p.h1 === true)
    n.children?.forEach(c => go(c, over))
  }
  go(page.root); return out
}
const md = (l: Bit[], deeper = 0) => l.map(b => b.kind === 'h' ? `${'#'.repeat(Math.min(6, (b.level ?? 2) + deeper))} ${b.text}` : b.kind === 'faq' ? `**${b.q}**\n${b.text}` : b.kind === 'body' ? b.text.replace(/^#{2,4} /gm, m => '#'.repeat(deeper) + m) : b.text).join('\n\n')

/* ---------- llms.txt ---------- */
const facts = (doc: CmsDoc) => { const e = entityOf(doc), place = [e.street, [e.zip, e.city].filter(Boolean).join(' '), e.region, e.country].filter(Boolean).join(', '); return [e.email && `Email: ${e.email}`, e.phone && `Telefono: ${e.phone}`, place && `Indirizzo: ${place}`, e.founded && `Dal: ${e.founded}`, ...(e.sameAs ?? [])].filter(Boolean).map(x => `- ${x}`) }
export function llmsTxt(all: CmsDoc, schema: Schema, full = false) {
  const doc = original(all), l = entries(doc, schema, doc.site.lang), line = (e: Entry) => `- [${e.title}](${e.url})${e.description ? `: ${e.description.replace(/\s+/g, ' ')}` : ''}`
  const head = [`# ${doc.site.name}`, ...(doc.site.description ? [`> ${plain(doc.site.description).replace(/\s+/g, ' ')}`] : []), ...(doc.site.entity?.description ? [doc.site.entity.description] : [])]
  const f = facts(doc), other = publicLangs(doc).filter(c => c !== doc.site.lang).map(c => `- [${langName(c, c)}](${root(doc)}/${c})`)
  if (!full) return [...head, ...(f.length ? ['## Contatti', f.join('\n')] : []), '## Pagine', l.filter(e => !e.item).map(line).join('\n'), ...(doc.collections ?? []).flatMap(c => { const x = l.filter(e => e.item?.collection.id === c.id); return x.length ? [`## ${c.name}`, x.map(line).join('\n')] : [] }), ...(other.length ? ['## Altre lingue', other.join('\n')] : []), `## Tutto il testo\n\n- [Contenuto completo del sito](${root(doc)}/llms-full.txt)`].join('\n\n') + '\n'
  let out = head.join('\n\n')
  for (const e of l) { const body = md(bits(e.doc, schema, e.page, e.item), 1), next = `\n\n---\n\n## ${e.title}\n\n${e.url}\n\n${body}`; if (out.length + next.length > 900_000) break; out += next }
  return out + '\n'
}

/* ---------- Dati strutturati (schema.org) ---------- */
const clean = (o: Record<string, any>): any => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== '' && v !== null && !(Array.isArray(v) && !v.length)))
export function entityNode(doc: CmsDoc) {
  const e = entityOf(doc); if (!e.type) return null
  const addr = e.street || e.city ? { '@type': 'PostalAddress', ...clean({ streetAddress: e.street, addressLocality: e.city, postalCode: e.zip, addressRegion: e.region, addressCountry: e.country }) } : undefined
  const person = e.type === 'Person'
  return { '@type': e.type, '@id': `${root(doc)}/#chi`, ...clean({ name: e.name || doc.site.name, url: `${root(doc)}/`, description: e.description, [person ? 'image' : 'logo']: abs(doc, e.logo), ...(person || !e.logo ? {} : { image: abs(doc, e.logo) }), email: e.email, telephone: e.phone, address: addr, ...(person ? {} : { foundingDate: e.founded }), sameAs: e.sameAs }) }
}
/** Descrive solo ciò che nella pagina si vede davvero: i motori scartano il resto. */
export function jsonLd(doc: CmsDoc, schema: Schema, page: CmsPage, item?: ItemRef): object | null {
  if (!/^https?:\/\//.test(doc.site.url) || (page.kind === 'utility')) return null
  const src = original(doc), path = item ? itemUrl(doc, item.collection, item.item) : page.slug, home = path === '/' || (doc !== src && path === `/${doc.site.lang}`), base = root(doc), url = base + path, name = item ? item.item.name : home ? doc.site.name : page.title, description = about(doc, page, item) || undefined
  const who = entityNode(doc), me = who ? { '@id': who['@id'] } : { '@type': 'Organization', name: doc.site.name, url: `${base}/` }, image = abs(doc, cover(page, item) || doc.site.image), mod = src.lastmod?.[item ? `${item.collection.id}/${item.item.id}` : page.id]
  const f = item?.collection.fields ?? [], date = f.find(x => x.type === 'date'), kind = page.seo.schema || (item && date && f.some(x => x.type === 'body') ? 'article' : 'page')
  const page_ = { '@type': kind === 'about' ? 'AboutPage' : kind === 'contact' ? 'ContactPage' : 'WebPage', '@id': url, ...clean({ url, name: item ? name : seoTitle(doc, page), description, inLanguage: doc.site.lang, isPartOf: { '@id': `${base}/#sito` }, primaryImageOfPage: image && { '@type': 'ImageObject', url: image }, dateModified: mod, about: home && who ? { '@id': who['@id'] } : undefined }) } as Record<string, any>
  const graph: any[] = [{ '@type': 'WebSite', '@id': `${base}/#sito`, ...clean({ url: `${base}/`, name: doc.site.name, description: doc.site.description, inLanguage: publicLangs(src), publisher: me }) }, page_]
  if (who) graph.push(who)
  const trail: { name: string; url: string }[] = []
  for (let p = parentPath(path); p; p = parentPath(p)) { const x = doc.pages.find(q => !q.kind && q.slug === p); if (x) trail.unshift({ name: x.title, url: base + p }) }
  if (!home && doc.pages[0]) { const h = doc.pages.find(p => original(doc).pages.some(q => q.id === p.id && q.slug === '/')); const all = [...(h && !trail.some(t => t.url === base + h.slug) ? [{ name: h.title, url: base + h.slug }] : []), ...trail, { name, url }]; graph.push({ '@type': 'BreadcrumbList', '@id': `${url}#percorso`, itemListElement: all.map((t, i) => ({ '@type': 'ListItem', position: i + 1, name: t.name, item: t.url })) }); page_.breadcrumb = { '@id': `${url}#percorso` } }
  if (kind === 'article') { const by = item && f.find(x => x.type === 'text' && /^aut(ore|rice)$|^author$|^firma$/i.test(x.key)), v = by && item!.item.values[by.key]; graph.push({ '@type': 'Article', '@id': `${url}#articolo`, ...clean({ headline: name, description, image, datePublished: date && item?.item.values[date.key], dateModified: mod, author: v ? { '@type': 'Person', name: plain(String(v)) } : me, publisher: me, inLanguage: doc.site.lang, mainEntityOfPage: { '@id': url } }) }) }
  const price = plain(item ? fillText(page.seo.price ?? '', doc, item) : page.seo.price ?? '').replace(/[^\d.,]/g, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.')
  if (kind === 'service' || kind === 'product') graph.push({ '@type': kind === 'service' ? 'Service' : 'Product', '@id': `${url}#offerta`, ...clean({ name, description, image, url, ...(kind === 'service' ? { provider: me } : { brand: { '@type': 'Brand', name: doc.site.name } }), offers: price ? { '@type': 'Offer', price, priceCurrency: page.seo.currency || 'EUR', url } : undefined }) })
  const faq = bits(doc, schema, page, item).filter(b => b.kind === 'faq'); if (faq.length) graph.push({ '@type': 'FAQPage', '@id': `${url}#domande`, inLanguage: doc.site.lang, mainEntity: faq.map(b => ({ '@type': 'Question', name: b.q, acceptedAnswer: { '@type': 'Answer', text: b.text } })) })
  return { '@context': 'https://schema.org', '@graph': graph }
}
/** Dentro uno <script>: niente può chiudere il tag. */
export const ldText = (o: object) => JSON.stringify(o).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029')

/* ---------- Controlli: cosa rende una pagina facile da citare ---------- */
export interface Check { ok: boolean; text: string; why: string; do?: 'faq' | 'entity' | 'seo' | 'bots' | 'domain'; nodeId?: string }
const count = (t: string) => t.split(/\s+/).filter(Boolean).length
export function answers(doc: CmsDoc, schema: Schema, page: CmsPage, item?: ItemRef): Check[] {
  const l = bits(doc, schema, page, item), h = l.filter(b => b.kind === 'h'), h1 = h.find(b => b.level === 1), first = l.slice(h1 ? l.indexOf(h1) + 1 : 0).find(b => (b.kind === 'p' && !b.text.startsWith('- ')) || b.kind === 'body'), open = first ? count(first.text.split(/\n{2,}/).find(p => !p.startsWith('#')) ?? '') : 0
  const total = l.reduce((n, b) => n + count(b.text) + count(b.q ?? ''), 0), subs = h.length - (h1 ? 1 : 0) + l.filter(b => b.kind === 'body').reduce((n, b) => n + (b.text.match(/^#{2,4} /gm)?.length ?? 0), 0), faq = l.filter(b => b.kind === 'faq'), ask = faq.length > 0 || h.some(b => b.text.trim().endsWith('?')) || l.some(b => b.kind === 'body' && /^#{2,4} .*\?\s*$/m.test(b.text)), long = faq.find(b => count(b.text) > 90)
  return [
    { ok: !!h1, text: h1 ? 'Ha un titolo principale' : 'Manca il titolo principale (H1)', why: 'Dice in una riga di cosa parla la pagina.', nodeId: h1?.id },
    { ok: open >= 6 && open <= 70, text: !first ? 'Manca un testo di apertura' : open > 70 ? `L'apertura è di ${open} parole` : open < 6 ? 'L\'apertura è troppo breve' : 'L\'apertura risponde subito', why: 'Le prime 20-60 parole dopo il titolo dovrebbero bastare da sole a capire cosa offri e a chi.', nodeId: first?.id },
    { ok: total < 300 || subs >= 2, text: total < 300 || subs >= 2 ? 'Il testo è diviso bene' : 'Un testo lungo con pochi titoletti', why: 'Titoletti chiari aiutano persone e motori a trovare il punto.' },
    { ok: total >= 120, text: total >= 120 ? `C'è abbastanza testo (${total} parole)` : `C'è poco testo (${total} parole)`, why: 'Con poco testo c\'è poco da citare. Aggiungi fatti che sai solo tu: misure, tempi, prezzi, esempi.' },
    { ok: ask, text: ask ? 'Risponde a domande precise' : 'Non risponde a nessuna domanda precisa', why: 'Le domande vere dei clienti, con la risposta nella prima frase. Google non mostra più le FAQ a tendina, ma il testo resta utile a chi legge e a chi cita.', do: 'faq' },
    ...(faq.length ? [{ ok: !long, text: long ? `Una risposta è lunga: "${long.q}"` : 'Le risposte sono brevi', why: 'Sotto le 90 parole si citano intere.', nodeId: long?.id }] : []),
    { ok: !!about(doc, page, item), text: about(doc, page, item) ? 'Ha una descrizione' : 'Manca la descrizione', why: 'Compare nei risultati e in llms.txt.', do: 'seo' as const },
  ]
}
export function siteChecks(doc: CmsDoc): Check[] {
  const e = doc.site.entity ?? {}, on = doc.site.bots?.search !== false, dom = /^https:\/\//.test(doc.site.url) && !/example\.com/.test(doc.site.url)
  return [
    { ok: dom, text: dom ? 'Il dominio è impostato' : 'Manca il dominio vero', why: 'Sitemap, lingue e dati strutturati usano indirizzi completi.', do: 'domain' },
    { ok: !!e.type && !!(e.description || doc.site.description), text: e.type ? 'Si capisce chi siete' : 'Non è scritto chi c\'è dietro al sito', why: 'Tipo di attività, descrizione e contatti finiscono nei dati strutturati di ogni pagina.', do: 'entity' },
    { ok: !!e.sameAs?.length, text: e.sameAs?.length ? 'Profili esterni collegati' : 'Nessun profilo esterno collegato', why: 'Instagram, LinkedIn, Google Maps: servono a riconoscere che siete gli stessi.', do: 'entity' },
    { ok: on, text: on ? 'La ricerca con AI può leggere il sito' : 'La ricerca con AI è bloccata', why: 'Con questi robot spenti ChatGPT, Claude e Perplexity possono non citarti.', do: 'bots' },
  ]
}

/** Cosa è cambiato rispetto alla versione online: serve per la data nella sitemap. */
export function stamp(prev: CmsDoc | null, next: CmsDoc, now: string): Record<string, string> {
  const print = (d: CmsDoc | null) => new Map<string, string>(!d ? [] : [...d.pages.filter(p => p.kind !== 'utility').map((p): [string, string] => [p.id, JSON.stringify([p.title, p.slug, p.seo, reachable(d, p.root), reachable(d, p.root).flatMap(n => [n.props.collection, ...Object.values(n.lists ?? {}).map(l => l.collection)]).filter(Boolean).map(id => d.collections?.find(c => c.id === id)?.items)])]), ...(d.collections ?? []).flatMap(c => c.items.map((i): [string, string] => [`${c.id}/${i.id}`, JSON.stringify(i)]))])
  const a = print(prev), out: Record<string, string> = {}
  for (const [id, v] of print(next)) out[id] = a.get(id) === v && prev?.lastmod?.[id] ? prev.lastmod[id] : now
  return out
}
