import { LAYERS, type CmsDoc, type CmsNode, type Device, type Styles } from './types.ts'
import { cloneNode, find, uid, type Op } from './ops.ts'

/** Il contenitore mette i figli uno accanto all'altro? Allora una copia finirebbe di lato, o nella riga dopo, e non sotto. */
export function sideways(doc: CmsDoc, n: CmsNode): boolean {
  const s: Record<string, string> = Object.assign({}, ...(n.classes ?? []).map(id => doc.classes?.find(c => c.id === id)?.styles.base ?? {}), n.styles?.base ?? {}), d = s.display ?? { grid: 'grid', row: 'flex', 'collection-list': 'grid', stack: 'flex' }[n.type] ?? 'block'
  if (/grid/.test(d)) { const c = (s['grid-template-columns'] ?? '').trim(), r = c.match(/^repeat\(\s*([\w-]+)\s*,[^]*\)$/); return r ? r[1] !== '1' : c.replace(/\([^]*?\)+/g, '').split(/\s+/).length > 1 }
  return /flex/.test(d) && !/^column/.test(s['flex-direction'] ?? (n.type === 'stack' ? 'column' : 'row'))
}
/** Ciò che dice quanto spazio prende un elemento nella griglia o nella riga: passa alla colonna che lo avvolge. */
const PLACE = ['grid-column', 'grid-row', 'grid-area', 'flex', 'flex-grow', 'flex-shrink', 'flex-basis', 'align-self', 'justify-self', 'order', 'width', 'max-width', 'min-width']

/** Dove ha senso proporre il + nella pagina: voci affiancate, voci di una colonna che sta in una griglia o in una riga, e componenti. */
export function repeatable(doc: CmsDoc, id: string): boolean {
  const h = find(doc, id); if (!h?.parent) return false
  if (h.node.type === 'component' && h.owner.kind === 'page' && !(h.parent.id === doc.pages.find(p => p.id === h.owner.id)?.root.id)) return true
  const up = find(doc, h.parent.id)?.parent
  return sideways(doc, h.parent) || (h.parent.type === 'stack' && !!up && sideways(doc, up) && (h.parent.children?.length ?? 0) > 1 && h.parent.children!.every(c => c.type === h.node.type))
}

type Hit = NonNullable<ReturnType<typeof find>>
/** Avvolge un elemento in una colonna, con la stessa distanza che c'è già tra le voci. Le vicine non si muovono. */
function wrap(h: Hit): { ops: Op[]; col: string } {
  const styles: Record<string, Record<string, string>> = { base: { display: 'flex', 'flex-direction': 'column', gap: '24px', 'min-width': '0' } }, clear: Record<string, Record<string, string>> = {}
  for (const [bp, s] of Object.entries(h.parent!.styles ?? {})) { const g = s?.['row-gap'] || s?.gap; if (g) (styles[bp] ??= {}).gap = g }
  for (const [bp, s] of Object.entries(h.node.styles ?? {})) for (const p of PLACE) if (s?.[p]) { (styles[bp] ??= {})[p] = s[p]; (clear[bp] ??= {})[p] = '' }
  const col: CmsNode = { id: uid(), type: 'stack', props: { tag: 'div', anchor: '' }, styles: styles as Styles, children: [] }
  return { col: col.id, ops: [
    { op: 'node.insert', parentId: h.parent!.id, index: h.index, node: col }, { op: 'node.move', id: h.node.id, parentId: col.id, index: 0 },
    ...(Object.keys(clear).length ? [{ op: 'node.update' as const, id: h.node.id, styles: clear as Styles }] : []),
  ] }
}
const bare = (n: CmsNode) => { const c = cloneNode(n); for (const s of Object.values(c.styles ?? {})) for (const p of PLACE) delete s?.[p]; return c }

export interface Added { ops: Op[]; id: string }
/** Un'altra voce sotto questa, uguale nel layout. Se serve crea la colonna che le tiene insieme. */
export function below(doc: CmsDoc, id: string, copy?: CmsNode): Added | null {
  const h = find(doc, id); if (!h?.parent) return null
  if (!sideways(doc, h.parent)) { const n = copy ?? cloneNode(h.node); return { ops: [{ op: 'node.insert', parentId: h.parent.id, index: h.index + 1, node: n }], id: n.id } }
  const n = copy ?? bare(h.node), w = wrap(h); return { ops: [...w.ops, { op: 'node.insert', parentId: w.col, index: 1, node: n }], id: n.id }
}
/** Un'altra voce accanto. Da una voce in colonna si esce dalla colonna: la nuova va nella cella dopo. */
export function beside(doc: CmsDoc, id: string, copy?: CmsNode): Added | null {
  const h = find(doc, id); if (!h?.parent) return null
  const n = copy ?? cloneNode(h.node), up = sideways(doc, h.parent) ? null : find(doc, h.parent.id), out = up?.parent && sideways(doc, up.parent) ? up : h
  return { ops: [{ op: 'node.insert', parentId: out.parent!.id, index: out.index + 1, node: n }], id: n.id }
}

/** Dove lasciare un elemento trascinato: a un posto preciso, oppure sopra o sotto una voce affiancata alle altre. */
export type Place = { parentId: string; index: number } | { by: string; side: 'before' | 'after' }
const inside = (n: CmsNode, id: string): boolean => n.id === id || !!n.children?.some(c => inside(c, id))
/** null = resta dov'è. */
export function moveTo(doc: CmsDoc, id: string, to: Place): Op[] | null {
  const h = find(doc, id); if (!h?.parent) return null
  const ops: Op[] = []
  if ('by' in to) {
    const t = find(doc, to.by); if (!t?.parent || inside(h.node, to.by)) return null
    if (sideways(doc, t.parent)) { const w = wrap(t); ops.push(...w.ops, { op: 'node.move', id, parentId: w.col, index: to.side === 'after' ? 1 : 0 }) }
    else return moveTo(doc, id, { parentId: t.parent.id, index: t.index + (to.side === 'after' ? 1 : 0) })
  } else {
    if (inside(h.node, to.parentId) || (h.parent.id === to.parentId && (to.index === h.index || to.index === h.index + 1))) return null
    ops.push({ op: 'node.move', id, parentId: to.parentId, index: to.index })
  }
  // una colonna rimasta vuota, e senza un aspetto suo, lascerebbe un buco nella griglia
  const p = h.parent, up = find(doc, p.id)?.parent, look = Object.values(p.styles ?? {}).some(s => Object.keys(s ?? {}).some(k => /^(background|border|box-shadow|(min-)?height)/.test(k)))
  if (p.type === 'stack' && p.children!.length === 1 && up && sideways(doc, up) && !look && !p.motion?.length && !p.props.anchor && !('parentId' in to && to.parentId === p.id)) ops.push({ op: 'node.delete', id: p.id })
  return ops
}

/* ---------- Colonne ---------- */
const isGrid = (n?: CmsNode | null) => !!n && /grid/.test(n.styles?.base?.display ?? (n.type === 'grid' ? 'grid' : ''))
/** La griglia da regolare: quella scelta, oppure quella che contiene la voce scelta. */
export function gridOf(doc: CmsDoc, id: string): CmsNode | null { const h = find(doc, id), up = h?.parent && find(doc, h.parent.id)?.parent; return !h ? null : isGrid(h.node) ? h.node : isGrid(h.parent) ? h.parent! : h.parent?.type === 'stack' && isGrid(up) ? up! : null }
export const track = (n: number) => n === 1 ? 'minmax(0, 1fr)' : `repeat(${n}, minmax(0, 1fr))`
/** Quante colonne uguali ha a questa larghezza. 0 = misure scritte a mano. */
export function columnsOf(n: CmsNode, device: Device): number { for (const l of LAYERS[device]) { const v = n.styles?.[l]?.['grid-template-columns']; if (v) { const r = v.match(/^repeat\(\s*(\d+)\s*,\s*(minmax\(0(px)?,\s*1fr\)|1fr)\s*\)$/); return r ? +r[1] : /^(minmax\(0(px)?,\s*1fr\)|1fr)$/.test(v.trim()) ? 1 : 0 } } return 1 }
const FIT: Record<number, [number, number]> = { 1: [1, 1], 2: [2, 1], 3: [2, 1], 4: [2, 1], 5: [3, 1], 6: [3, 2] }
/** Da computer si imposta tutto, con tablet e telefono già adattati. Su un altro dispositivo cambia solo quello. */
export function columnStyles(n: number, device: Device): Styles { const c = (k: number) => ({ 'grid-template-columns': k ? track(k) : '' }); return device === 'base' ? { base: c(n), wide: c(0), tablet: c(FIT[n][0]), landscape: c(0), mobile: c(FIT[n][1]) } : { [device]: c(n) } }
