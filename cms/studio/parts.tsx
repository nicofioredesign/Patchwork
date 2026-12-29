import { Layers, Square, Type } from 'lucide-react'
import type { CmsNode } from '../core/types.ts'
import { partKey } from '../core/part.ts'
import { countInstances, find, walk } from '../core/ops.ts'
import { plain } from '../core/rich.ts'
import { Pick } from './pick.tsx'
import { studio, useStudio } from './state.ts'

export interface Part { inner: string | null; path: string | null; label: string; /** titolo del gruppo nel menu */ group: string; /** cosa c'è scritto adesso */ text: string }
const say = (v: unknown) => typeof v === 'string' ? plain(v).replace(/\s+/g, ' ').trim() : ''
/** I testi che si possono regolare da soli dentro una sezione a codice o un componente. */
export function partsIn(node: CmsNode): Part[] {
  const doc = studio.s.doc!, out: Part[] = []
  const fields = (n: CmsNode, inner: string | null) => {
    const b = studio.block(n.type); if (!b || (b.primitive && b.type !== 'faq')) return
    const val = { ...b.defaults, ...n.props, ...(inner ? node.overrides?.[inner] : {}) } as Record<string, any>
    for (const [k, f] of Object.entries(b.fields)) {
      if (f.type === 'text' || f.type === 'textarea') out.push({ inner, path: k, label: f.label, group: 'Testi', text: say(val[k]) })
      if (f.type === 'list') for (const [q, g] of Object.entries(f.fields)) if (g.type === 'text' || g.type === 'textarea') out.push({ inner, path: `${k}.0.${q}`, label: g.label, group: `In ogni voce di ${f.label}`, text: say(val[k]?.[0]?.[q]) })
    }
  }
  if (node.type !== 'component') { fields(node, null); return out }
  const root = doc.components.find(c => c.id === node.props.ref)?.root
  if (root) walk(root, n => { if (['heading', 'text', 'button', 'link'].includes(n.type)) out.push({ inner: n.id, path: null, label: studio.label(n), group: 'Testi', text: say(node.overrides?.[n.id]?.text ?? n.props.text) }); else fields(n, n.id) })
  return out
}
/** Il nome di una parte, per gli elenchi: "Titolo", "Nome in ogni voce di Prodotti". */
export function partName(node: CmsNode, key: string) { const p = partsIn(node).find(x => x.path && partKey(x.path) === key); return p ? p.group === 'Testi' ? p.label : `${p.label}, ogni voce` : key }

/** In testa al pannello: su cosa agiscono contenuto, stile e interazioni. Passando su una voce si illumina nella pagina. */
export function PartPick({ node }: { node: CmsNode }) {
  const { doc, inner, path, tab } = useStudio(), list = partsIn(node); if (!list.length) return null
  const key = path && partKey(path), comp = node.type === 'component', cur = list.findIndex(x => x.inner === inner && (x.path ? partKey(x.path) : null) === key), other = cur < 0 && !!(inner || path), groups = [...new Set(list.map(x => x.group))]
  const same = inner && countInstances(doc!, node.props.ref) > 1, hint = (i: number) => { const x = list[i]; studio.post({ t: 'hint', id: x ? node.id : null, inner: x?.inner, path: x?.path }) }
  const whole = comp ? 'Tutto il componente' : 'Tutta la sezione', at = other && inner ? find(doc!, inner)?.node : null, name = at ? studio.block(at.type)?.container ? 'Riquadro interno' : studio.label(at) : path ?? ''
  return <div className="tgt" onPointerLeave={() => hint(-1)}><span className="lab">Modifichi</span>
    <Pick float label="Modifichi" value={String(other ? 'altro' : cur)} onHint={v => hint(Number(v))} onPick={v => { const x = list[+v]; if (v !== 'altro') studio.set({ sel: node.id, inner: x?.inner ?? null, path: x?.path ?? null, computed: null }) }}
      groups={[{ list: [{ v: '-1', label: whole, icon: <Layers size={14} /> }, ...(other ? [{ v: 'altro', label: name, icon: <Square size={14} /> }] : [])] }, ...groups.map(g => ({ group: g, list: list.flatMap((x, i) => x.group === g ? [{ v: String(i), label: x.label, hint: x.text, icon: <Type size={14} /> }] : []) }))]} />
    {tab !== 'content' && (key?.includes('*') ? <p className="help">Vale per tutte le voci dell'elenco.</p> : same ? <p className="help">Vale ovunque compare questo componente.</p> : null)}
  </div>
}
