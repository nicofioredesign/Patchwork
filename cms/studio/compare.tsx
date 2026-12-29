import { useEffect, useMemo } from 'react'
import { ChevronLeft, ChevronRight, X } from 'lucide-react'
import { find } from '../core/ops.ts'
import { studio, useStudio } from './state.ts'

/** La stessa pagina com'è online e com'è in bozza, nello stesso punto. Spazio passa da una all'altra. */
export function CompareBar() {
  const s = useStudio(), c = s.compare!, list = useMemo(() => studio.diffs(), [s.doc, s.view, c.online, s.item, s.locale]), at = Math.min(c.at, list.length - 1), d = list[at]
  useEffect(() => { if (d) studio.seeDiff(at) }, [])
  const has = c.online.pages.some(p => p.id === s.view.id), node = d && (find(s.doc!, d.id) ?? find(c.online, d.id))?.node, off = d && ((d.what === 'nuovo' && c.show === 'online') || (d.what === 'eliminato' && c.show === 'draft'))
  return <footer className="crumbs cmp">
    <div className="seg" role="group" aria-label="Versione mostrata"><button aria-pressed={c.show === 'online'} disabled={!has} onClick={() => studio.flip('online')}>Online</button><button aria-pressed={c.show === 'draft'} onClick={() => studio.flip('draft')}>Bozza</button></div>
    {!has ? <span>Questa pagina non è ancora online.</span> : !d ? <span className="cmp-t">Nessuna differenza negli elementi di questa pagina.</span> : <>
      <button className="ic" aria-label="Differenza precedente" disabled={list.length < 2} onClick={() => studio.seeDiff((at + list.length - 1) % list.length)}><ChevronLeft size={16} /></button><span className="cmp-n">{at + 1} di {list.length}</span><button className="ic" aria-label="Differenza successiva" disabled={list.length < 2} onClick={() => studio.seeDiff((at + 1) % list.length)}><ChevronRight size={16} /></button>
      <span className="cmp-t"><strong>{node && studio.label(node)}</strong> {off ? d.what === 'nuovo' ? 'c\'è solo nella bozza' : 'c\'è solo online' : `${d.what}${d.in.length ? `: ${d.in.join(', ')}` : ''}`}</span></>}
    <span className="push" /><button className="btn" onClick={() => studio.set({ compare: null })}><X size={13} />Chiudi</button>
  </footer>
}
