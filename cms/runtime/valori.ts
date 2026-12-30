import type { CmsDoc, CmsNode, Schema } from '../core/types.ts'
import { resolveHref } from '../core/ops.ts'
import { boundProps, type ItemRef } from '../core/collections.ts'
import { contactOf, contactText } from '../core/contacts.ts'
import { altOf, mappaAlt } from '../core/images.ts'

/** I campi come li vuole il codice del sito: link e contatti diventano indirizzi, il resto passa intatto. */
function vivi(doc: CmsDoc, v: any): any {
  if (Array.isArray(v)) return v.map(x => vivi(doc, x))
  if (!v || typeof v !== 'object') return v
  if (typeof v.href === 'string') { const c = contactOf(doc, v.href); return { href: resolveHref(doc, v.href), ...(c ? { testo: contactText(c) } : {}) } }
  if (typeof v.src === 'string') { const a = doc.assets.find(x => x.url === v.src); return { src: v.src, alt: altOf(doc, v), ...(a?.width ? { width: a.width, height: a.height } : {}) } }
  return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, vivi(doc, x)]))
}
/** Il guscio (menu, contatti) e i dati usati da più pagine: valgono in tutto il sito. */
export const comuni = (doc: CmsDoc, schema: Schema): CmsNode[] => doc.components.map(c => c.root).filter(n => schema.blocks.find(b => b.type === n.type)?.area === 'shell')
/** I campi di un blocco solo, con dentro ciò che arriva dalle collezioni. */
export function propri(doc: CmsDoc, schema: Schema, n: CmsNode, item?: ItemRef, drafts = false): Record<string, any> {
  const d = schema.blocks.find(b => b.type === n.type); return vivi(doc, { ...d?.defaults, ...n.props, ...boundProps(doc, { ...n, lists: undefined }, item, d?.fields, drafts), ...boundProps(doc, { ...n, bind: undefined }, undefined, d?.fields, drafts) })
}
export function valori(doc: CmsDoc, schema: Schema, node?: CmsNode, item?: ItemRef, drafts = false): Record<string, any> {
  const v = Object.assign({}, ...[...comuni(doc, schema), ...(node ? [node] : [])].map(n => propri(doc, schema, n, item, drafts))), alt = mappaAlt(doc, v)
  return Object.keys(alt).length ? { ...v, $alt: alt } : v
}
