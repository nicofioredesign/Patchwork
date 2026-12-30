import { tr } from '../core/lingua.ts'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Check, ChevronDown, Maximize2, RotateCw } from 'lucide-react'
import { BREAKPOINTS, type Device } from '../core/types.ts'
import { PRESETS, presetOf } from '../core/devices.ts'
import { Pick } from './pick.tsx'
import { Txt } from './fields.tsx'
import { Seg } from './style.tsx'
import { matrix, VISIONS, type Dot, type View, type Vision } from '../core/view.ts'
import { disegna, studio, useStudio } from './state.ts'

const mac = /Mac|iP(hone|ad)/.test(navigator.platform), K = (k: string) => mac ? `⌘⇧${k}` : `Ctrl ⇧ ${k}`
const COLORS = ['#ef4b4b', '#4fbf67', '#3f83f8'], POS = [[8, 4.6], [4.6, 10.6], [11.4, 10.6]]
/** Tre coni: pieno, tratteggiato se debole, vuoto se manca. */
function Cones({ dots }: { dots: [Dot, Dot, Dot] }) {
  return <svg className="cones" viewBox="0 0 16 16" width="18" height="18" aria-hidden="true">{dots.map((d, i) => { const [x, y] = POS[i], c = COLORS[i]; return d === 'none' ? <circle key={i} cx={x} cy={y} r="3.1" fill="none" stroke={c} strokeWidth="1.3" /> : d === 'weak' ? <g key={i}><clipPath id={`cn${i}`}><circle cx={x} cy={y} r="3.7" /></clipPath><g clipPath={`url(#cn${i})`} stroke={c} strokeWidth="1.1">{[-4, -2, 0, 2, 4].map(o => <path key={o} d={i ? `M${x + o - 4} ${y + 4}L${x + o + 4} ${y - 4}` : `M${x - 4} ${y + o}H${x + 4}`} />)}</g></g> : <circle key={i} cx={x} cy={y} r="3.7" fill={d === 'grey' ? ['#6b6b6b', '#8a8a8a', '#a3a3a3'][i] : c} opacity={d === 'blur' ? .4 : 1} style={d === 'blur' ? { filter: 'blur(.6px)' } : undefined} /> })}</svg>
}
const labelOf = (v: Vision) => VISIONS.flatMap(g => g.list).find(x => x.v === v)?.label ?? 'Nessuna'
function VisionPick({ value }: { value: Vision }) {
  const [open, setOpen] = useState(false), box = useRef<HTMLDivElement>(null), pick = (v: Vision) => { studio.setCanvas({ vision: v }); setOpen(false) }
  useEffect(() => { if (open) box.current?.querySelector<HTMLElement>('[aria-selected=true]')?.focus() }, [open])
  const move = (e: React.KeyboardEvent) => { const l = [...box.current!.querySelectorAll<HTMLElement>('[role=option]')], i = l.indexOf(document.activeElement as HTMLElement); if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); l[(i + (e.key === 'ArrowDown' ? 1 : -1) + l.length) % l.length].focus() } if (e.key === 'Escape') { e.stopPropagation(); setOpen(false) } }
  const cur = VISIONS.flatMap(g => g.list).find(x => x.v === value)
  return <div className="vp">
    <button className="vp-b" aria-haspopup="listbox" aria-expanded={open} aria-label="Simula la vista" onClick={() => setOpen(!open)}>{cur && <Cones dots={cur.dots} />}<span>{labelOf(value)}</span><ChevronDown size={14} /></button>
    {open && <div className="vp-l" role="listbox" aria-label="Simula la vista" ref={box} onKeyDown={move}>
      <button role="option" aria-selected={!value} onClick={() => pick('')}><i>{!value && <Check size={14} />}</i>Nessuna</button>
      {VISIONS.map(g => <div key={g.group} role="group" aria-label={tr(g.group)}><h4>{tr(g.group)}</h4>{g.list.map(x => <button key={x.v} role="option" aria-selected={value === x.v} onClick={() => pick(x.v)}><i>{value === x.v && <Check size={14} />}</i><Cones dots={x.dots} />{x.label}<small>{x.name}</small></button>)}</div>)}
    </div>}
  </div>
}
export function CanvasSettings({ shown }: { shown: { w: number; z: number } }) {
  const { canvas: v, device, lock, role } = useStudio(), frame = presetOf(v.frame), [open, setOpen] = useState(false), box = useRef<HTMLDivElement>(null), put = (p: Partial<View>) => studio.setCanvas(p)
  useEffect(() => {
    if (!open) return
    const out = (e: Event) => { if (!box.current?.contains(e.target as Node)) setOpen(false) }, esc = (e: KeyboardEvent) => { if (e.key === 'Escape') { setOpen(false); box.current?.querySelector('button')?.focus() } }
    addEventListener('pointerdown', out); addEventListener('blur', out); addEventListener('keydown', esc)
    return () => { removeEventListener('pointerdown', out); removeEventListener('blur', out); removeEventListener('keydown', esc) }
  }, [open])
  const num = (s: string, a: number, b: number) => { const n = Math.round(parseFloat(s)); return Number.isFinite(n) ? Math.min(b, Math.max(a, n)) : null }
  const tick = (k: 'edges' | 'empty' | 'xray' | 'spacing', l: string, key: string) => <label className="check cs-c"><input type="checkbox" checked={v[k]} onChange={e => put({ [k]: e.target.checked })} />{l}<kbd>{K(key)}</kbd></label>
  const unit = (n: ReactNode, u: string) => <span className="cs-n">{n}<small>{u}</small></span>
  return <div className="cs" ref={box}>
    <button className="cs-b" aria-haspopup="dialog" aria-expanded={open} aria-label={`Impostazioni canvas: ${frame ? `${frame.name} ` : ''}${shown.w} px`} data-on={v.vision || v.text !== 16 || v.xray || undefined} onClick={() => setOpen(!open)}>{frame ? <><span className="cs-dn">{frame.name}</span><small>{shown.w} px</small></> : `${shown.w} px`}<ChevronDown size={13} /></button>
    {open && <div className="cs-p" role="dialog" aria-label="Impostazioni canvas"><strong>Impostazioni canvas</strong>
      <div className="cs-s"><h4>Dispositivo</h4><div className="cs-f"><Pick label="Dispositivo" value={frame ? v.frame : `@${device}`} onPick={x => { if (x[0] === '@') { studio.set({ device: x.slice(1) as Device }); put({ width: null, frame: '' }) } else studio.setFrame(x, false) }} groups={[...PRESETS.map(g => ({ group: g.group, list: g.list.map(p => ({ v: p.id, label: p.name, hint: `${p.w} × ${p.h}` })) })), { group: 'Fasce del sito', list: (Object.keys(BREAKPOINTS) as Device[]).map(d => ({ v: `@${d}`, label: BREAKPOINTS[d].label, hint: `${BREAKPOINTS[d].width} px` })) }]} /><button className="ic" aria-label="Ruota" title="Ruota" aria-pressed={v.turned} disabled={!frame || frame.kind === 'desktop'} onClick={() => studio.setFrame(v.frame, !v.turned)}><RotateCw size={15} /></button></div>
        {frame && <><label className="check"><input type="checkbox" checked={v.bars} onChange={e => put({ bars: e.target.checked })} />Barre del browser</label><p className="help">{v.bars ? 'Vedi la pagina come appena aperta, con lo spazio tolto dalle barre. ' : 'Schermo intero, senza barre. '}Simula le misure: per Safari vero prova anche sul dispositivo.</p></>}</div>
      <div className="cs-r"><label>Larghezza{unit(<Txt label="Larghezza del canvas" commit inputMode="numeric" value={String(shown.w)} onChange={x => { const n = num(x, 280, 3840); if (n) studio.setWidth(n) }} />, 'px')}</label><label>Scala{unit(<Txt label="Scala del canvas" commit inputMode="numeric" value={String(Math.round(shown.z * 100))} onChange={x => { const n = num(x, 10, 200); if (n) put({ scale: n }) }} />, '%')}</label>
        <button className="ic" aria-label="Adatta allo spazio" title="Adatta allo spazio" aria-pressed={v.scale === null && v.width === null && !v.frame} onClick={() => put({ scale: null, width: null, frame: '' })}><Maximize2 size={15} /></button></div>
      <div className="cs-s"><h4>Simula la vista</h4><VisionPick value={v.vision} />{v.vision && <p className="help">Simulazione approssimata: serve a trovare contrasti deboli e informazioni date solo col colore.</p>}</div>
      <div className="cs-s"><h4>Zoom del testo</h4><div className="cs-z">{unit(<Txt label="Corpo di partenza del browser" commit inputMode="numeric" value={String(v.text)} onChange={x => { const n = num(x, 6, 64); if (n) put({ text: n }) }} />, 'px')}{[9, 24, 32].map(n => <button key={n} className="btn" aria-pressed={v.text === n} onClick={() => put({ text: n })}>{n}px</button>)}<button className="btn" disabled={v.text === 16} onClick={() => put({ text: 16 })}>Ripristina</button></div>{v.text !== 16 && <p className="help">Come se chi visita avesse cambiato la dimensione del testo nel browser. Cresce solo ciò che è in rem o em.</p>}</div>
      <div className="cs-s">{tick('edges', 'Bordi degli elementi', 'E')}{tick('empty', 'Elementi vuoti', 'M')}{tick('xray', 'Raggi X', 'X')}{tick('spacing', 'Spazi sul canvas', 'D')}</div>
      <div className="cs-s">{!lock && disegna({ role }) && <button className="mini cs-go" onClick={() => { setOpen(false); studio.set({ panel: 'grid' }) }}>Colonne, griglia e righelli</button>}
        <div className="cs-k"><span>Barra</span><Seg label="Posizione della barra" value={v.bar} options={[['top', 'In alto'], ['bottom', 'In basso']]} onChange={x => x && put({ bar: x as 'top' })} /></div></div>
    </div>}
  </div>
}
/** I filtri per la simulazione, richiamati dall'iframe. */
export const VisionFilter = ({ v }: { v: Vision }) => matrix(v) ? <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true"><filter id="cms-vision" colorInterpolationFilters="linearRGB"><feColorMatrix type="matrix" values={matrix(v)} /></filter></svg> : null
