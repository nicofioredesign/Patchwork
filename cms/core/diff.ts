import type { CmsDoc, CmsNode } from './types.ts'
import { walk } from './ops.ts'
import { reachable } from './css.ts'

/** Cosa cambia in una pagina tra il sito online e la bozza, elemento per elemento, nell'ordine in cui lo si vede. */
export interface Diff { id: string; what: 'nuovo' | 'modificato' | 'spostato' | 'eliminato'; in: ('contenuto' | 'stile' | 'animazione')[]; /** il campo preciso, se ne è cambiato uno solo, es. items.0.name */ at?: string }
type Row = { n: CmsNode; parent: string; i: number }
const J = JSON.stringify
const paths = (a: any, b: any, p = ''): string[] => J(a) === J(b) ? [] : a && b && typeof a === 'object' && typeof b === 'object' ? [...new Set([...Object.keys(a), ...Object.keys(b)])].flatMap(k => paths(a[k], b[k], p ? `${p}.${k}` : k)) : [p]
const index = (root?: CmsNode) => { const m = new Map<string, Row>(); if (root) { m.set(root.id, { n: root, parent: '', i: 0 }); walk(root, n => n.children?.forEach((c, i) => m.set(c.id, { n: c, parent: n.id, i }))) } return m }
/** I posti fermi: la fila più lunga che ha mantenuto l'ordine. Chi resta fuori è stato spostato. */
function still(l: number[]): Set<number> { const best = l.map(() => 1), prev = l.map(() => -1); let end = l.length ? 0 : -1; l.forEach((v, i) => { for (let j = 0; j < i; j++) if (l[j] < v && best[j] + 1 > best[i]) { best[i] = best[j] + 1; prev[i] = j } if (best[i] > best[end]) end = i }); const s = new Set<number>(); for (; end >= 0; end = prev[end]) s.add(end); return s }

export function differences(online: CmsDoc, draft: CmsDoc, page: string, item?: string): Diff[] {
  const ra = online.pages.find(p => p.id === page)?.root, rb = draft.pages.find(p => p.id === page)?.root, A = index(ra), B = index(rb), out: Diff[] = []
  // ciò che un elemento mostra senza averlo scritto dentro: il componente, le voci di una collezione, i campi collegati
  const from = (d: CmsDoc, n: CmsNode) => [
    n.type === 'component' ? (r => r && reachable(d, r).map(({ children: _, ...x }) => x))(d.components.find(c => c.id === n.props.ref)?.root) : 0,
    [n.type === 'collection-list' ? n.props.collection : '', ...Object.values(n.lists ?? {}).map(l => l.collection)].filter(Boolean).map(id => d.collections?.find(c => c.id === id)?.items.filter(i => !i.draft)),
    item && n.bind ? (i => i && Object.values(n.bind!).map(k => k === '$name' ? i.name : i.values[k]))(d.collections?.flatMap(c => c.items).find(i => i.id === item)) : 0,
  ]
  const moved = new Set<string>()
  for (const [id, { n }] of B) { const was = A.get(id)?.n; if (!was) continue; const kids = (n.children ?? []).filter(c => A.get(c.id)?.parent === id), keep = still(kids.map(c => A.get(c.id)!.i)); kids.forEach((c, i) => { if (!keep.has(i)) moved.add(c.id) }) }
  if (rb) walk(rb, n => {
    const b = B.get(n.id)!, a = A.get(n.id); if (!a) { if (!b.parent || A.has(b.parent)) out.push({ id: n.id, what: 'nuovo', in: [] }); return }
    const o = a.n, w: Diff['in'] = []
    if (J([o.type, o.props, o.overrides, o.bind, o.lists, from(online, o)]) !== J([n.type, n.props, n.overrides, n.bind, n.lists, from(draft, n)])) w.push('contenuto')
    if (J([o.styles, o.parts, o.classes, o.hidden]) !== J([n.styles, n.parts, n.classes, n.hidden])) w.push('stile')
    if (J(o.motion ?? []) !== J(n.motion ?? [])) w.push('animazione')
    const at = paths(o.props, n.props)
    if (w.length) out.push({ id: n.id, what: 'modificato', in: w, ...(at.length === 1 ? { at: at[0] } : {}) }); else if (a.parent !== b.parent || moved.has(n.id)) out.push({ id: n.id, what: 'spostato', in: [] })
  })
  if (ra) walk(ra, n => { if (!B.has(n.id) && (n === ra || B.has(A.get(n.id)!.parent))) out.push({ id: n.id, what: 'eliminato', in: [] }) })
  return out
}
