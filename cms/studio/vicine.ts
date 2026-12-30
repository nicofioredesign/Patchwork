import type { CmsDoc, CmsPage, Collection, Schema } from '../core/types.ts'
import { collectionOf, sourceOf, usesCollection, type ItemRef } from '../core/collections.ts'
import { copertina, elenchi, type Elenco } from '../core/elenchi.ts'
import { find, walk } from '../core/ops.ts'

/** I progetti (o servizi, articoli…) che la pagina aperta mostra, e quello a cui appartiene ciò che hai cliccato. */
export type Fonte = { id: string; c: Collection; /** campi che si vedono qui, dall'alto */ visti: string[]; e?: undefined } | { id: string; e: Elenco; c?: undefined }
export interface Scelta { fonte: string; voce: string; campo: string }
export const chiaveDi = (e: Elenco) => `elenco:${e.id}:${e.path}`
const intero = (doc: CmsDoc, schema: Schema, id: string) => { const n = find(doc, id)?.node; return !!n && !!schema.blocks.find(b => b.type === n.type)?.intero }
const conFoto = (doc: CmsDoc, schema: Schema) => elenchi(doc, schema).filter(e => copertina(e.field.fields, undefined) !== undefined)
export function scelta(doc: CmsDoc, schema: Schema, id: string | null, path: string | null | undefined, ref?: ItemRef): Scelta | null {
  const n = id && path ? find(doc, id)?.node : null; if (!n || !path) return null
  const s = sourceOf(doc, n, path, ref, schema); if (s) return { fonte: s.collection.id, voce: s.item.id, campo: s.key }
  // le sezioni scritte a pezzi hanno già le voci nel loro pannello
  const e = intero(doc, schema, n.id) ? conFoto(doc, schema).find(e => e.id === n.id && path.startsWith(e.path + '.')) : undefined, [i, campo] = e ? path.slice(e.path.length + 1).split('.') : []
  return e && i !== undefined ? { fonte: chiaveDi(e), voce: i, campo: campo ?? '' } : null
}
export function fonti(doc: CmsDoc, schema: Schema, p: CmsPage, ordine: Record<string, number>, ref?: ItemRef): Fonte[] {
  const m = new Map<string, string[]>(), c = (id?: string) => { if (id && !m.has(id)) m.set(id, []) }
  c(p.collection); walk(p.root, n => { for (const x of doc.collections ?? []) if (usesCollection(n, x.id)) c(x.id) })
  for (const [k] of Object.entries(ordine).sort((a, b) => a[1] - b[1])) { const at = k.indexOf('|'), n = find(doc, k.slice(0, at))?.node, s = n && sourceOf(doc, n, k.slice(at + 1), ref, schema); if (s) { c(s.collection.id); const l = m.get(s.collection.id)!; if (!l.includes(s.key)) l.push(s.key) } }
  return [...[...m].flatMap(([id, visti]): Fonte[] => { const x = collectionOf(doc, id); return x ? [{ id, c: x, visti }] : [] }), ...conFoto(doc, schema).filter(e => e.view.kind === 'page' && e.view.id === p.id).map((e): Fonte => ({ id: chiaveDi(e), e }))]
}
/** Che cosa è aperto in Collezioni: una collezione, un elenco scritto in una pagina, o niente quando se ne crea una. */
export function aperta(doc: CmsDoc, schema: Schema, id?: string): { c?: Collection; e?: Elenco; sparsi: Elenco[] } {
  const list = doc.collections ?? [], sparsi = elenchi(doc, schema), e = sparsi.find(x => chiaveDi(x) === id), c = e || id === 'nuova' ? undefined : list.find(x => x.id === id) ?? list[0]
  return { c, e: e ?? (c || id === 'nuova' ? undefined : sparsi[0]), sparsi }
}
