import type { CField, CItem, CmsDoc, CmsNode, CmsPage, Collection, Field, ListSource, Schema } from './types.ts'

/** Tipi di campo di una collezione. body = testo lungo con titoli, elenchi, citazioni e immagini. */
export const FIELD_TYPES: Record<CField['type'], string> = { text: 'Testo breve', rich: 'Testo formattato', body: 'Testo lungo', image: 'Immagine', video: 'Video', link: 'Link', date: 'Data', number: 'Numero', color: 'Colore', boolean: 'Sì o no', gallery: 'Galleria di foto' }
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
const asText = (v: any, f: CField | undefined, lang: string) => v === undefined || v === null ? '' : f?.type === 'date' ? day(String(v), lang) : f?.type === 'gallery' ? (v as any[]).filter(p => p?.src).map(p => `![${String(p.alt ?? '').replace(/[[\]]/g, '')}](${p.src})`).join('\n\n') : f?.type === 'boolean' ? (YES[lang.slice(0, 2)] ?? ['Yes', 'No'])[v ? 0 : 1] : typeof v === 'object' ? '' : String(v)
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
/** Una galleria riempie un elenco di foto di una sezione, qualunque nome abbia lì la foto. */
const fill = (doc: CmsDoc, r: ItemRef, key: string, want?: Field) => {
  const pic = want?.type === 'list' ? Object.entries(want.fields).find(([, x]) => x.type === 'image')?.[0] : undefined, v = pic && rawValue(doc, r, key)
  return pic ? (Array.isArray(v) ? v : []).filter(p => p?.src).map(p => ({ [pic]: p })) : itemValue(doc, r, key, want?.type)
}
/** Quali campi si possono collegare a un certo tipo di valore. */
export function canFill(f: CField, want: Field['type']) {
  if (want === 'image') return f.type === 'image'
  if (want === 'link') return f.type === 'link'
  if (want === 'video') return f.type === 'video'
  if (want === 'color') return f.type === 'color'
  if (want === 'number') return f.type === 'number'
  if (want === 'boolean') return f.type === 'boolean'
  if (want === 'list') return f.type === 'gallery'
  if (f.type === 'gallery') return want === 'textarea'
  return (want === 'text' || want === 'textarea') && !['image', 'link', 'video', 'boolean'].includes(f.type)
}
/** I valori che arrivano dalle collezioni, da mettere sopra quelli scritti a mano. */
export function boundProps(doc: CmsDoc, node: CmsNode, ref: ItemRef | undefined, fields: Record<string, Field> | undefined, drafts = false): Record<string, any> {
  const out: Record<string, any> = {}
  if (ref) for (const [prop, key] of Object.entries(node.bind ?? {})) out[prop] = fill(doc, ref, key, fields?.[prop])
  for (const [prop, s] of Object.entries(node.lists ?? {})) {
    const c = collectionOf(doc, s.collection), f = fields?.[prop]; if (!c || f?.type !== 'list') continue
    out[prop] = listItems(c, s, ref?.collection === c ? ref.item.id : undefined, drafts).map(item => Object.fromEntries([...(/^orig-\d+$/.test(item.id) ? [['_i', +item.id.slice(5)]] : []), ...Object.entries(f.fields).map(([k, sub]) => [k, s.map[k] ? fill(doc, { collection: c, item }, s.map[k], sub) : sub.type === 'image' ? { src: '', alt: '' } : sub.type === 'link' ? { href: '#' } : ''])]))
  }
  return out
}
/** Da dove arriva un testo mostrato nella pagina, per poterlo modificare con un clic. */
export function sourceOf(doc: CmsDoc, node: CmsNode, path: string, ref: ItemRef | undefined, schema: Schema): (ItemRef & { key: string; type: CField['type'] }) | null {
  const /* il codice importato riceve l'elenco completo, anche la voce aperta: saltarla sposterebbe tutto di un posto */ tutte = !!schema.blocks.find(b => b.type === node.type)?.intero, [prop, i, sub] = path.split('.'), type = (c: Collection, key: string) => fieldsOf(c).find(f => f.key === key)?.type ?? 'text'
  const s = node.lists?.[prop]
  if (s && sub) { const c = collectionOf(doc, s.collection), item = c && listItems(c, s, ref?.collection === c && !tutte ? ref.item.id : undefined, true)[Number(i)], key = s.map[sub]; return c && item && key ? { collection: c, item, key, type: type(c, key) } : null }
  const key = node.bind?.[prop]; return ref && key ? { ...ref, key, type: type(ref.collection, key) } : null
}
/** "{$name}, un articolo di {autore}" */
export const fillText = (t: string, doc: CmsDoc, r: ItemRef) => t.replace(/\{(\$?\w+)\}/g, (_, k) => asText(rawValue(doc, r, k), r.collection.fields.find(f => f.key === k), doc.site.lang).replace(/[*\\]/g, ''))

export const usesCollection = (n: CmsNode, id: string) => (n.type === 'collection-list' && n.props.collection === id) || Object.values(n.lists ?? {}).some(s => s.collection === id)
export const fieldKey = (label: string, taken: string[]) => { const base = label.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').replace(/^(\d)/, 'c$1') || 'campo'; let k = base; for (let n = 2; taken.includes(k); n++) k = `${base}_${n}`; return k }

export const PRESETS: { name: string; singular: string; slug: string; hint: string; fields: CField[] }[] = [
  { name: 'Articoli', singular: 'Articolo', slug: '/blog', hint: 'Blog, notizie, guide', fields: [{ key: 'data', label: 'Data', type: 'date' }, { key: 'copertina', label: 'Copertina', type: 'image' }, { key: 'estratto', label: 'Estratto', type: 'text' }, { key: 'testo', label: 'Testo', type: 'body' }] },
  { name: 'Progetti', singular: 'Progetto', slug: '/progetti', hint: 'Portfolio, casi studio', fields: [{ key: 'copertina', label: 'Copertina', type: 'image' }, { key: 'cliente', label: 'Cliente', type: 'text' }, { key: 'anno', label: 'Anno', type: 'text' }, { key: 'descrizione', label: 'Descrizione', type: 'text' }, { key: 'testo', label: 'Testo', type: 'body' }, { key: 'foto', label: 'Foto', type: 'gallery' }] },
  { name: 'Nuova collezione', singular: 'Voce', slug: '/collezione', hint: 'Parti da zero', fields: [{ key: 'immagine', label: 'Immagine', type: 'image' }, { key: 'testo', label: 'Testo', type: 'body' }] },
]

/** Vuoto: niente testo, niente foto, nessuna voce. Zero e "no" sono valori. */
export const vuoto = (v: any): boolean => v === undefined || v === null || v === '' || (Array.isArray(v) ? !v.length : typeof v === 'object' && ('src' in v ? !v.src : 'href' in v ? !v.href || v.href === '#' : false))
/** I campi ancora vuoti che le altre voci hanno quasi sempre: ciò che manca davvero, non tutto ciò che si può riempire. */
export function mancano(fields: { key: string; label: string }[], v: Record<string, any>, altre: Record<string, any>[]): string[] {
  return fields.filter(f => vuoto(v[f.key]) && (altre.length ? altre.filter(x => !vuoto(x[f.key])).length > altre.length / 2 : true)).map(f => f.label)
}
/** Le virgole dentro rgb(1, 2, 3) non dividono. */
export const pezzi = (s: any): string[] => typeof s === 'string' ? s.split(/,(?![^()]*\))/).map(x => x.trim()).filter(Boolean) : []
/** Dove sta, in un elenco scritto con le virgole, la voce che la pagina mostra su una riga sua. n = quale, se ce ne sono di uguali. null = non è una voce sola. */
export function pezzoDi(v: string, visto: string, n = 0): [number, number] | null {
  const l: [number, number][] = [], nudo = (s: string) => s.replace(/\s+/g, ' ').trim().toLowerCase(); let da = 0
  for (const x of v.split(/(,(?![^()]*\)))/)) { const t = x.trim(); if (t && t !== ',') l.push([da + x.indexOf(t), da + x.indexOf(t) + t.length]); da += x.length }
  if (l.length < 2) return null
  const hit = l.filter(([a, b]) => nudo(v.slice(a, b)) === nudo(visto)); return hit[Math.min(n, hit.length - 1)] ?? null
}
/** Riscrive una voce sola: con una virgola diventano due, vuota sparisce. Le altre non si toccano. */
export function cambiaPezzo(v: string, [a, b]: [number, number], testo: string): string {
  const t = pezzi(testo.replace(/\n/g, ', ')).join(', '); return t ? v.slice(0, a) + t + v.slice(b) : [...pezzi(v.slice(0, a)), ...pezzi(v.slice(b))].join(', ')
}
/** Ciò che le altre voci hanno già scritto in un campo, dal più usato: si sceglie invece di riscriverlo. */
export function suggeriti(values: any[], words = false): string[] {
  const n = new Map<string, number>(); for (const v of values) for (const x of words ? pezzi(v) : typeof v === 'string' ? [v.trim()] : []) if (x && x.length <= 60 && !x.includes('\n')) n.set(x, (n.get(x) ?? 0) + 1)
  return [...n].sort((a, b) => b[1] - a[1]).map(x => x[0]).slice(0, 40)
}
/** mio-progetto_02.jpg → Mio progetto 02 */
export const nomeDaFile = (f: string) => { const s = f.replace(/^.*\//, '').replace(/\.\w+$/, '').replace(/[-_]+/g, ' ').replace(/\s+/g, ' ').trim(); return s ? s[0].toUpperCase() + s.slice(1) : 'Senza nome' }

/** Una foto grigia vera, 4:3: funziona anche dove il codice del sito vuole un file. */
export const FOTO_VUOTA = '/cms-studio/segnaposto.webp'
const FRASE = 'Testo segnaposto: racconta in due o tre righe di cosa si tratta, per chi è stato fatto e che cosa lo rende diverso.'
/** Ciò che riempie un campo di una voce appena nata, così la pagina si vede già impaginata. undefined = resta vuoto, come nelle altre voci. */
export function segnaposto(f: CField, altre: Record<string, any>[] = []): any {
  const usati = altre.map(v => v[f.key]).filter(v => !vuoto(v)); if (altre.length && !usati.length && f.type !== 'gallery') return undefined
  if (f.type === 'image') return { src: FOTO_VUOTA, alt: '' }
  if (f.type === 'gallery') return [1, 2, 3, 4, 5, 6].map(() => ({ src: FOTO_VUOTA, alt: '' }))
  if (f.list === 'colors') return '#3c3c3c, #a0a0a0, #e1e1e1'
  if (f.list === 'words') return `${f.label} 1, ${f.label} 2`
  if (f.type === 'body' || f.type === 'rich') return FRASE
  return f.type === 'text' ? usati.some(v => String(v).length > 60) ? FRASE : f.label : undefined
}
export const eSegnaposto = (f: CField, v: any): boolean => f.type === 'image' ? v?.src === FOTO_VUOTA : f.type === 'gallery' ? !!v?.some?.((p: any) => p?.src === FOTO_VUOTA) : typeof v === 'string' && !!v && (v === FRASE || (f.list === 'words' ? pezzi(v).every(x => x.startsWith(`${f.label} `) && /^\d+$/.test(x.slice(f.label.length + 1))) : f.type === 'text' && v === f.label))
/** I campi che si vedono anche fuori, negli elenchi: ruoli o categoria, altrimenti il primo testo breve. */
export function inElenco(c: Collection, visti: string[] = []): CField[] {
  const t = c.fields.filter(f => f.type === 'text' && f.list !== 'colors' && !c.items.some(i => String(i.values[f.key] ?? '').length > 80)), base = t.find(f => f.list === 'words') ?? t[0]
  return t.filter(f => f === base || visti.includes(f.key)).slice(0, 4)
}
