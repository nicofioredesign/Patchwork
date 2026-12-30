import type { CField, CmsDoc, CmsNode, Collection, Field, Schema } from './types.ts'
import { roots, walk, type Op } from './ops.ts'
import { fieldKey } from './collections.ts'
import { valuesOf, type Entry } from './entries.ts'

/** Progetti, servizi, piani scritti dentro una sezione: non sono una collezione, ma si gestiscono nello stesso modo. */
export interface Elenco { id: string; path: string; label: string; dove: string; view: { kind: 'page' | 'component'; id: string }; field: Extract<Field, { type: 'list' }>; items: Record<string, any>[] }
const FOTO = /\.(png|jpe?g|webp|avif|gif|svg)([?#].*)?$/i
/** La foto che rappresenta una voce. '' = ne prevede una e manca; undefined = non ne prevede. */
export function copertina(fields: Record<string, Field>, v: Record<string, any> | undefined): string | undefined {
  let c = false
  for (const [k, f] of Object.entries(fields)) {
    if (f.type === 'image') { c = true; if (v?.[k]?.src) return v[k].src }
    if (f.type === 'video' && f.foto) { c = true; if (FOTO.test(v?.[k] ?? '')) return v![k] }
    if (f.type === 'list') { const l = (v?.[k] ?? []) as Record<string, any>[], s = l.map(x => copertina(f.fields, x)).find(Boolean); if (s) return s; if (copertina(f.fields, undefined) !== undefined) c = true }
  }
  return c ? '' : undefined
}
export const titolo = (f: Elenco['field'], v: Record<string, any>, i: number): string => { const k = f.itemLabel && typeof v[f.itemLabel] === 'string' ? f.itemLabel : Object.keys(f.fields).find(k => /^text/.test(f.fields[k].type) && v[k]); return (k && String(v[k]).trim()) || `Voce ${i + 1}` }
/** Contenuti veri: hanno una foto, un testo lungo o più testi. I menu e le etichette restano nella loro sezione. */
const conta = (fields: Record<string, Field>) => { const t = Object.values(fields).map(f => f.type); return copertina(fields, undefined) !== undefined ? t.some(x => x === 'text' || x === 'textarea') : !t.includes('link') && (t.filter(x => x === 'text' || x === 'textarea').length > 1) }
export function elenchi(doc: CmsDoc, schema: Schema): Elenco[] {
  const out: Elenco[] = []
  for (const r of roots(doc)) walk(r.root, n => {
    const b = n.type === 'component' ? undefined : schema.blocks.find(x => x.type === n.type); if (!b) return
    for (const [k, f] of Object.entries(b.fields)) if (f.type === 'list' && !n.lists?.[k] && !n.bind?.[k] && conta(f.fields)) {
      const page = doc.pages.find(p => p.id === r.owner.id), items = valuesOf(doc, schema, { id: n.id })[k]
      out.push({ id: n.id, path: k, label: f.label, dove: page?.title ?? doc.components.find(c => c.id === r.owner.id)?.name ?? '', view: r.owner, field: f, items: Array.isArray(items) ? items : [] })
    }
  })
  return out.sort((a, b) => +(copertina(b.field.fields, undefined) !== undefined) - +(copertina(a.field.fields, undefined) !== undefined))
}
export const voce = (e: Elenco, index: number): Entry => ({ id: e.id, list: e.path, index, items: e.items, field: e.field })
/** Il campo in cui va la foto quando si aggiunge una voce partendo da un file. */
export function conFoto(fields: Record<string, Field>, v: Record<string, any>, src: string): Record<string, any> {
  for (const [k, f] of Object.entries(fields)) {
    if (f.type === 'image') return { ...v, [k]: { src, alt: '' } }
    if (f.type === 'video' && f.foto) return { ...v, [k]: src }
    if (f.type === 'list' && copertina(f.fields, undefined) !== undefined) return { ...v, [k]: [conFoto(f.fields, {}, src)] }
  }
  return v
}

/** Un testo della pagina modello è uguale in tutte le voci. Così ognuna ha il suo: nasce un campo, le voci partono da ciò che c'è adesso e a schermo non cambia niente. */
export function separa(doc: CmsDoc, schema: Schema, c: Collection, n: CmsNode, k: string): { ops: Op[]; label: string } | null {
  const b = schema.blocks.find(x => x.type === n.type), f = b?.fields[k]; if (!b || !f || f.type === 'list' || f.type === 'select' || k === 'cmsSlug' || n.bind?.[k]) return null
  const val = (x: string) => n.props[x] ?? b.defaults?.[x], v = val(k), keys = Object.keys(b.fields), corto = (x: any) => typeof x === 'string' && x.trim().length > 1 && x.trim().length <= 40 && /\p{L}/u.test(x), prev = keys[keys.indexOf(k) - 1]
  // "Testo 2" non dice niente: il titoletto che lo precede sì
  const label = !/^(testo|text|titolo|title|paragrafo)( \d+)?$/i.test(f.label) ? f.label : !corto(v) && prev && b.fields[prev].gruppo === f.gruppo && corto(val(prev)) ? String(val(prev)).trim() : f.label
  const key = fieldKey(label, c.fields.map(x => x.key)), type: CField['type'] = f.type === 'text' || f.type === 'textarea' ? f.rich ? 'rich' : 'text' : f.type
  return { label, ops: [{ op: 'collection.update', id: c.id, fields: [...c.fields, { key, label, type }] }, ...(v === undefined ? [] : c.items.map((i): Op => ({ op: 'item.update', collection: c.id, id: i.id, values: { [key]: structuredClone(v) } }))), { op: 'node.update', id: n.id, bind: { [k]: key } }] }
}
