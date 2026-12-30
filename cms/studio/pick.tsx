import { tr } from '../core/lingua.ts'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Check, ChevronDown } from 'lucide-react'

export interface Choice { v: string; label: string; hint?: string; /** ha già qualcosa di impostato */ set?: boolean; icon?: ReactNode }
/** Menu a tendina con gruppi e note: frecce, Invio ed Esc funzionano. */
export function Pick({ label, value, groups, onPick, onHint, show, float }: { label: string; value: string; groups: { group?: string; list: Choice[] }[]; onPick: (v: string) => void; /** passando su una voce, prima di sceglierla */ onHint?: (v: string) => void; /** testo del pulsante, se diverso dalla scelta */ show?: ReactNode; /** copre ciò che sta sotto invece di spingerlo */ float?: boolean }) {
  const [open, setOpen] = useState(false), box = useRef<HTMLDivElement>(null), all = groups.flatMap(g => g.list), cur = all.find(x => x.v === value)
  useEffect(() => {
    if (!open) return
    const l = box.current!; (l.querySelector<HTMLElement>('[aria-selected=true]') ?? l.querySelector<HTMLElement>('[role=option]'))?.focus()
    const out = (e: Event) => { if (!l.contains(e.target as Node)) setOpen(false) }; addEventListener('pointerdown', out); addEventListener('blur', out)
    return () => { removeEventListener('pointerdown', out); removeEventListener('blur', out) }
  }, [open])
  const shut = () => { setOpen(false); box.current?.querySelector('button')?.focus() }
  const move = (e: React.KeyboardEvent) => {
    if (!open) return
    const l = [...box.current!.querySelectorAll<HTMLElement>('[role=option]')], i = l.indexOf(document.activeElement as HTMLElement)
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); l[(i + (e.key === 'ArrowDown' ? 1 : -1) + l.length) % l.length].focus() }
    if (e.key === 'Escape') { e.preventDefault(); e.nativeEvent.stopImmediatePropagation(); shut() }
    if (e.key === 'Tab') setOpen(false)
  }
  return <div className="vp" data-float={float || undefined} ref={box} onKeyDown={move}>
    <button className="vp-b" aria-haspopup="listbox" aria-expanded={open} aria-label={`${label}: ${cur?.label ?? ''}`} onClick={() => setOpen(!open)}>{cur?.icon}<span>{show ?? cur?.label ?? label}</span><ChevronDown size={14} /></button>
    {open && <div className="vp-l dd-in" role="listbox" aria-label={label}>{groups.map((g, i) => <div key={i} role="group" aria-label={g.group && tr(g.group)}>{g.group && <h4>{tr(g.group)}</h4>}{g.list.map(x => <button key={x.v} role="option" aria-selected={x.v === value} onPointerEnter={onHint && (() => onHint(x.v))} onFocus={onHint && (() => onHint(x.v))} onClick={() => { onPick(x.v); shut() }}><i>{x.v === value && <Check size={14} />}</i>{x.icon}<span>{x.label}</span>{x.set ? <small>già impostato</small> : x.hint && <small>{x.hint}</small>}</button>)}</div>)}</div>}
  </div>
}
