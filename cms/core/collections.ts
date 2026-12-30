import type { CField, CItem, CmsDoc, CmsNode, CmsPage, Collection, Field, ListSource } from './types.ts'

/** Tipi di campo di una collezione. body = testo lungo con titoli, elenchi, citazioni e immagini. */
export const FIELD_TYPES: Record<CField['type'], string> = { text: 'Testo breve', rich: 'Testo formattato', body: 'Testo lungo', image: 'Immagine', video: 'Video', link: 'Link', date: 'Data', number: 'Numero', color: 'Colore', boolean: 'Sì o no' }
/** Valori che ogni voce ha sempre. */
export const BUILTIN: CField[] = [{ key: '$name', label: 'Nome', type: 'text' }, { key: '$url', label: 'Pagina della voce', type: 'link' }, { key: '$slug', label: 'Ultima parte dell\'indirizzo', type: 'text' }]
export const fieldsOf = (c: Collection): CField[] => [...BUILTIN, ...c.fields]
export const collectionOf = (doc: CmsDoc, id?: string) => doc.collections?.find(c => c.id === id)
export const templateOf = (doc: CmsDoc, id: string) => doc.pages.find(p => p.kind === 'collection' && p.collection === id)
export const itemUrl = (doc: CmsDoc, c: Collection, i: CItem) => templateOf(doc, c.id) ? `${c.slug}/${i.slug}` : ''

export interface ItemRef { collection: Collection; item: CItem }
/** Trova la voce che risponde a un indirizzo. moved = l'indirizzo è vecchio e c'è quello nuovo. */
export function matchItem(doc: CmsDoc, slug: string): (ItemRef & { page: CmsPage; moved?: string }) | null {
  const cut = slug.lastIndexOf('/'), base = slug.slice(0, cut), last = slug.slice(cut + 1); if (!last) return null
  for (const c of doc.collections ?? []) {
    const page = templateOf(doc, c.id), now = c.slug === base; if (!page || (!now && !c.old?.includes(base))) continue
    const live = c.items.filter(i => !i.draft), item = live.find(i => i.slug === last) ?? live.find(i => i.old?.includes(last))
    if (item) return { collection: c, item, page, ...(now && item.slug === last ? {} : { moved: `${c.slug}/${item.slug}` }) }
  }
  return null
}

export function listItems(c: Collection, s: Pick<ListSource, 'sort' | 'order' | 'limit' | 'offset'>, skip?: string, drafts = false): CItem[] {
  let l = c.items.filter(i => (drafts || !i.draft) && i.id !== skip)
  if (s.sort) {
    const v = (i: CItem) => s.sort === '$name' ? i.name : i.values[s.sort!] ?? ''
    l = [...l].sort((a, b) => { const x = v(a), y = v(b); return typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y), 'it', { numeric: true }) })
  }
  if (s.order === 'desc') l = [...l].reverse()
  return l.slice(s.offset || 0, s.limit ? (s.offset || 0) + s.limit : undefined)
}

const YES: Record<string, [string, string]> = { it: ['Sì', 'No'], fr: ['Oui', 'Non'], es: ['Sí', 'No'], de: ['Ja', 'Nein'], pt: ['Sim', 'Não'] }
const day = (v: string, lang: string) => { const d = new Date(v + (v.length === 10 ? 'T12:00:00' : '')); return Number.isNaN(+d) ? v : new Intl.DateTimeFormat(safeLang(lang), { dateStyle: 'long' }).format(d) }
export const safeLang = (l: string) => { try { return Intl.getCanonicalLocales(l)[0] ?? 'it' } catch { return 'it' } }
const asText = (v: any, f: CField | undefined, lang: string) => v === undefined || v === null ? '' : f?.type === 'date' ? day(String(v), lang) : f?.type === 'boolean' ? (YES[lang.slice(0, 2)] ?? ['Yes', 'No'])[v ? 0 : 1] : typeof v === 'object' ? '' : String(v)
export function rawValue(doc: CmsDoc, r: ItemRef, key: string) { return key === '$name' ? r.item.name : key === '$slug' ? r.item.slug : key === '$url' ? { href: itemUrl(doc, r.collection, r.item) || '#' } : r.item.values[key] }
/** Il valore di un campo nella forma che si aspetta il punto in cui lo metti: testo, immagine o link. */
export function itemValue(doc: CmsDoc, r: ItemRef, key: string, want?: Field['type']) {
  const f = fieldsOf(r.collection).find(x => x.key === key), v = rawValue(doc, r, key)
  if (want === 'image') return v?.src !== undefined ? v : { src: '', alt: '' }
  if (want === 'link') return v?.href !== undefined ? v : { href: f?.type === 'text' && /^(https?:\/\/|\/)/.test(String(v)) ? String(v) : '#' }
  if (want === 'video') return typeof v === 'string' ? v : ''
  if (want === 'number') return Number(v) || 0
  if (want === 'boolean') return !!v
  return asText(v, f, doc.site.lang)
}
/** Quali campi si possono collegare a un certo tipo di valore. */
export function canFill(f: CField, want: Field['type']) {
  if (want === 'image') return f.type === 'image'
  if (want === 'link') return f.type === 'link'
  if (want === 'video') return f.type === 'video'
  if (want === 'color') return f.type === 'color'
  if (want === 'number') return f.type === 'number'
  if (want === 'boolean') return f.type === 'boolean'
  return (want === 'text' || want === 'textarea') && !['image', 'link', 'video', 'boolean'].includes(f.type)
}
/** I valori che arrivano dalle collezioni, da mettere sopra quelli scritti a mano. */
export function boundProps(doc: CmsDoc, node: CmsNode, ref: ItemRef | undefined, fields: Record<string, Field> | undefined, drafts = false): Record<string, any> {
  const out: Record<string, any> = {}
  if (ref) for (const [prop, key] of Object.entries(node.bind ?? {})) out[prop] = itemValue(doc, ref, key, fields?.[prop]?.type)
  for (const [prop, s] of Object.entries(node.lists ?? {})) {
    const c = collectionOf(doc, s.collection), f = fields?.[prop]; if (!c || f?.type !== 'list') continue
    out[prop] = listItems(c, s, ref?.collection === c ? ref.item.id : undefined, drafts).map(item => Object.fromEntries([...(/^orig-\d+$/.test(item.id) ? [['_i', +item.id.slice(5)]] : []), ...Object.entries(f.fields).map(([k, sub]) => [k, s.map[k] ? itemValue(doc, { collection: c, item }, s.map[k], sub.type) : sub.type === 'image' ? { src: '', alt: '' } : sub.type === 'link' ? { href: '#' } : ''])]))
  }
  return out
}
/** Da dove arriva un testo mostrato nella pagina, per poterlo modificare con un clic. */
export function sourceOf(doc: CmsDoc, node: CmsNode, path: string, ref?: ItemRef, drafts = true): (ItemRef & { key: string; type: CField['type'] }) | null {
  const [prop, i, sub] = path.split('.'), type = (c: Collection, key: string) => fieldsOf(c).find(f => f.key === key)?.type ?? 'text'
  const s = node.lists?.[prop]
  if (s && sub) { const c = collectionOf(doc, s.collection), item = c && listItems(c, s, ref?.collection === c ? ref.item.id : undefined, drafts)[Number(i)], key = s.map[sub]; return c && item && key ? { collection: c, item, key, type: type(c, key) } : null }
  const key = node.bind?.[prop]; return ref && key ? { ...ref, key, type: type(ref.collection, key) } : null
}
/** "{$name}, un articolo di {autore}" */
export const fillText = (t: string, doc: CmsDoc, r: ItemRef) => t.replace(/\{(\$?\w+)\}/g, (_, k) => asText(rawValue(doc, r, k), r.collection.fields.find(f => f.key === k), doc.site.lang).replace(/[*\\]/g, ''))

export const usesCollection = (n: CmsNode, id: string) => (n.type === 'collection-list' && n.props.collection === id) || Object.values(n.lists ?? {}).some(s => s.collection === id)
export const fieldKey = (label: string, taken: string[]) => { const base = label.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').replace(/^(\d)/, 'c$1') || 'campo'; let k = base; for (let n = 2; taken.includes(k); n++) k = `${base}_${n}`; return k }

export const PRESETS: { name: string; singular: string; slug: string; hint: string; fields: CField[] }[] = [
  { name: 'Articoli', singular: 'Articolo', slug: '/blog', hint: 'Blog, notizie, guide', fields: [{ key: 'data', label: 'Data', type: 'date' }, { key: 'copertina', label: 'Copertina', type: 'image' }, { key: 'estratto', label: 'Estratto', type: 'text' }, { key: 'testo', label: 'Testo', type: 'body' }] },
  { name: 'Progetti', singular: 'Progetto', slug: '/progetti', hint: 'Portfolio, casi studio', fields: [{ key: 'copertina', label: 'Copertina', type: 'image' }, { key: 'cliente', label: 'Cliente', type: 'text' }, { key: 'anno', label: 'Anno', type: 'text' }, { key: 'descrizione', label: 'Descrizione', type: 'text' }, { key: 'testo', label: 'Testo', type: 'body' }] },
  { name: 'Nuova collezione', singular: 'Voce', slug: '/collezione', hint: 'Parti da zero', fields: [{ key: 'immagine', label: 'Immagine', type: 'image' }, { key: 'testo', label: 'Testo', type: 'body' }] },
]
