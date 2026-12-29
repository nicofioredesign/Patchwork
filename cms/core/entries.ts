import type { CmsDoc, CmsNode, Field, Schema } from './types.ts'
import { cloneNode, find, walk, type Op } from './ops.ts'

/** Scrive in profondità senza toccare l'originale: "items.2.name" */
export function setPath(o: any, path: string, value: any): any {
  const [k, ...rest] = path.split('.'), c = Array.isArray(o) ? [...o] : { ...o }
  c[k] = rest.length ? setPath(o?.[k], rest.join('.'), value) : value
  return c
}
export const getPath = (o: any, path: string): any => path.split('.').reduce((v, k) => v?.[k], o)

/** Un campo preciso: di un elemento, di una sezione scritta a codice o di un'istanza di componente (inner). */
export interface Ref { id: string; inner?: string | null; path: string }
const nodeOf = (doc: CmsDoc, r: Omit<Ref, 'path'>) => find(doc, r.inner || r.id)?.node
/** I valori che si vedono: quelli del blocco, dell'elemento e dell'istanza. */
export function valuesOf(doc: CmsDoc, schema: Schema, r: Omit<Ref, 'path'>): Record<string, any> {
  const n = nodeOf(doc, r); return n ? { ...schema.blocks.find(b => b.type === n.type)?.defaults, ...n.props, ...(r.inner ? find(doc, r.id)?.node.overrides?.[r.inner] : {}) } : {}
}
/** Più campi in una volta, anche dello stesso elemento. */
export function writeOps(doc: CmsDoc, schema: Schema, l: (Ref & { value: any })[]): Op[] {
  const cur = new Map<string, { r: Ref; v: Record<string, any>; keys: Set<string> }>()
  for (const x of l) { const k = `${x.id}/${x.inner ?? ''}`, c = cur.get(k) ?? { r: x, v: valuesOf(doc, schema, x), keys: new Set<string>() }; c.v = setPath(c.v, x.path, x.value); c.keys.add(x.path.split('.')[0]); cur.set(k, c) }
  return [...cur.values()].map(({ r, v, keys }) => { const props = Object.fromEntries([...keys].map(k => [k, v[k]])); return r.inner ? { op: 'override.set', id: r.id, inner: r.inner, props } : { op: 'node.update', id: r.id, props } })
}

/* ---------- Le voci di un elenco dentro una sezione: domande, link, schede… ---------- */
export interface Entry { id: string; inner?: string | null; /** percorso dell'elenco, es. "items" */ list: string; /** la voce scelta; -1 = tutto l'elenco */ index: number; items: any[]; field: Extract<Field, { type: 'list' }> }
export function entryOf(doc: CmsDoc, schema: Schema, id: string, inner?: string | null, path?: string | null): Entry | null {
  const n = nodeOf(doc, { id, inner }), b = n && schema.blocks.find(x => x.type === n.type); if (!n || !b || n.type === 'component') return null
  const vals = valuesOf(doc, schema, { id, inner }), out = (list: string, index: number, field: Field | undefined): Entry | null => field?.type === 'list' && !n.lists?.[list.split('.')[0]] ? { id, inner, list, index, items: getPath(vals, list) ?? [], field } : null
  if (!path) { const l = Object.entries(b.fields).filter(([, f]) => f.type === 'list'); return l.length === 1 ? out(l[0][0], -1, l[0][1]) : null }
  const p = path.split('.'); let f: Field | undefined = b.fields[p[0]], at = 0, hit: Entry | null = null
  while (f?.type === 'list' && p[at + 1] !== undefined) { hit = out(p.slice(0, at + 1).join('.'), +p[at + 1], f); f = f.fields[p[at + 2]]; at += 2 }
  return hit
}
/** Una voce nuova ha la stessa forma delle altre, con i testi da scrivere e le immagini da mettere. */
export function blankLike(fields: Record<string, Field>, like: Record<string, any> = {}): Record<string, any> {
  return Object.fromEntries(Object.entries(fields).map(([k, f]) => [k, f.type === 'text' || f.type === 'textarea' ? '' : f.type === 'image' ? { src: '', alt: '' } : f.type === 'link' ? { href: '#' } : f.type === 'list' ? [] : like[k] ?? (f.type === 'boolean' ? false : f.type === 'number' ? 0 : f.type === 'select' ? f.options[0]?.value : '')]))
}
const put = (doc: CmsDoc, schema: Schema, e: Entry, items: any[]) => writeOps(doc, schema, [{ id: e.id, inner: e.inner, path: e.list, value: items }])
export function addEntry(doc: CmsDoc, schema: Schema, e: Entry, item?: Record<string, any>): { ops: Op[]; index: number; first: string | null } {
  const at = e.index < 0 ? e.items.length : e.index + 1, first = Object.entries(e.field.fields).find(([, f]) => f.type === 'text' || f.type === 'textarea')?.[0] ?? null
  return { ops: put(doc, schema, e, [...e.items.slice(0, at), item ?? blankLike(e.field.fields, e.items[Math.min(at, e.items.length) - 1]), ...e.items.slice(at)]), index: at, first }
}
/** to = la posizione che avrà la voce alla fine. */
export function moveEntry(doc: CmsDoc, schema: Schema, e: Entry, to: number): Op[] | null {
  if (e.index < 0 || to === e.index || to < 0 || to >= e.items.length) return null
  const l = [...e.items]; l.splice(to, 0, ...l.splice(e.index, 1)); return put(doc, schema, e, l)
}
export const removeEntry = (doc: CmsDoc, schema: Schema, e: Entry) => put(doc, schema, e, e.items.filter((_, i) => i !== e.index))
/** Una voce lasciata vuota non arriva sul sito pubblico. */
export const blankEntry = (x: Record<string, any>, fields: Record<string, Field>) => { const l = Object.entries(fields).filter(([, f]) => f.type === 'text' || f.type === 'textarea'); return l.length > 0 && l.every(([k]) => !x?.[k]) && !Object.entries(fields).some(([k, f]) => f.type === 'image' && x?.[k]?.src) }

/* ---------- Immagini: il posto resta, cambia solo la foto ---------- */
export interface Pic extends Ref { src: string }
const scan = (fields: Record<string, Field>, v: Record<string, any> | undefined, base = ''): { path: string; src: string }[] => Object.entries(fields).flatMap(([k, f]) => f.type === 'image' ? [{ path: base + k, src: v?.[k]?.src ?? '' }] : f.type === 'list' && Array.isArray(v?.[k]) ? v![k].flatMap((x: any, i: number) => scan(f.fields, x, `${base}${k}.${i}.`)) : [])
/** Le immagini di un elemento, nell'ordine in cui si leggono. */
export function picsOf(doc: CmsDoc, schema: Schema, id: string, inner?: string | null): Pic[] {
  const n = nodeOf(doc, { id, inner }), b = n && schema.blocks.find(x => x.type === n.type)
  return b && n ? scan(Object.fromEntries(Object.entries(b.fields).filter(([k]) => !n.bind?.[k] && !n.lists?.[k])), valuesOf(doc, schema, { id, inner })).map(x => ({ id, inner, ...x })) : []
}
/** Tutte le immagini di una parte di pagina, comprese quelle nei componenti. */
export function picsIn(doc: CmsDoc, schema: Schema, node: CmsNode): Pic[] {
  const out: Pic[] = []
  walk(node, n => { if (n.type !== 'component') out.push(...picsOf(doc, schema, n.id)); else { const c = doc.components.find(x => x.id === n.props.ref); if (c) walk(c.root, x => { if (x.type !== 'component') out.push(...picsOf(doc, schema, n.id, x.id)) }) } })
  return out
}
const imageAt = (doc: CmsDoc, schema: Schema, r: Ref) => getPath(valuesOf(doc, schema, r), r.path) ?? { src: '', alt: '' }
/** Due foto si scambiano di posto. Il layout e le misure restano quelli di ogni posto. */
export function swapPics(doc: CmsDoc, schema: Schema, a: Ref, b: Ref): Op[] {
  const x = imageAt(doc, schema, a), y = imageAt(doc, schema, b), key = (r: Ref) => `${r.inner && getPath(find(doc, r.id)?.node.overrides?.[r.inner], r.path.split('.')[0]) ? `o.${r.id}.${r.inner}` : `n.${r.inner || r.id}`}.${r.path}.alt`
  const tr = Object.entries(doc.i18n ?? {}).map(([locale, t]) => ({ op: 'i18n.set' as const, locale, entries: { [key(a)]: t[key(b)]?.t ?? null, [key(b)]: t[key(a)]?.t ?? null } })).filter(o => Object.values(o.entries).some(Boolean))
  return [...writeOps(doc, schema, [{ ...a, value: y }, { ...b, value: x }]), ...tr]
}
export const putPic = (doc: CmsDoc, schema: Schema, r: Ref, img: { src: string; alt?: string }) => writeOps(doc, schema, [{ ...r, value: { ...imageAt(doc, schema, r), src: img.src, alt: img.alt ?? '' } }])

/** Una copia con lo stesso layout e i segnaposto al posto di foto e video: pronta per un altro progetto. */
export function emptied(doc: CmsDoc, schema: Schema, node: CmsNode): CmsNode {
  const n = cloneNode(node)
  walk(n, x => {
    if (x.type === 'component') { const c = doc.components.find(y => y.id === x.props.ref); if (c) walk(c.root, y => { const p = y.type === 'component' ? [] : scan(schema.blocks.find(b => b.type === y.type)?.fields ?? {}, { ...y.props, ...x.overrides?.[y.id] }); let v: any = { ...y.props, ...x.overrides?.[y.id] }; for (const q of p) v = setPath(v, q.path, { src: '', alt: '' }); if (p.length) x.overrides = { ...x.overrides, [y.id]: { ...x.overrides?.[y.id], ...Object.fromEntries([...new Set(p.map(q => q.path.split('.')[0]))].map(k => [k, v[k]])) } } }); return }
    if (x.type === 'video') { x.props = { ...x.props, src: '' }; return }
    const f = schema.blocks.find(b => b.type === x.type)?.fields; if (f) for (const q of scan(f, x.props)) x.props = setPath(x.props, q.path, { src: '', alt: '' })
  })
  return n
}
