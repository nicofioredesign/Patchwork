import { useRef, useState, type CSSProperties, type ReactNode } from 'react'

/** Adattato da Scrubber di SmoothUI (https://smoothui.dev, licenza MIT, © 2024 Eduardo Calvo).
 *  Qui: stili dello studio al posto di Tailwind, molla in CSS al posto di Motion, valore scrivibile, Maiusc per i passi grandi e Alt per quelli fini. */
const clamp = (v: number, a: number, b: number) => Math.min(Math.max(v, a), b)

export function Scrubber({ label, value, ghost, range: [min, max, step], decimals, onChange, onReset, after }: { label: string; value?: number; /** valore ereditato, quando qui non è impostato */ ghost?: number; range: [number, number, number]; decimals?: number; onChange: (v: number) => void; onReset: () => void; after?: ReactNode }) {
  const track = useRef<HTMLDivElement>(null), drag = useRef<{ id: number; x: number; from: number; start?: number; moved: boolean } | null>(null), [on, setOn] = useState(false), [t, setT] = useState<string | null>(null)
  const now = value ?? ghost, d = decimals ?? (String(step).split('.')[1]?.length ?? 0), pos = now === undefined ? 0 : clamp((now - min) / (max - min), 0, 1) * 100
  const round = (v: number) => +(Math.round(v / step) * step).toFixed(Math.max(d, 3)), put = (v: number) => onChange(clamp(round(v), min, max))
  const at = (x: number) => { const r = track.current!.getBoundingClientRect(); return min + clamp((x - r.left) / r.width, 0, 1) * (max - min) }
  const end = (e: React.PointerEvent) => { const s = drag.current; if (s?.id !== e.pointerId) return; drag.current = null; setOn(false); if (e.type === 'pointercancel') { if (s.start === undefined) onReset(); else onChange(s.start) } }
  return <div className="scr" data-set={value !== undefined || undefined} data-on={on || undefined} style={{ '--p': `${pos}%` } as CSSProperties}>
    <div className="scr-t" ref={track} role="slider" tabIndex={0} aria-label={`${label}: cursore`} aria-valuemin={min} aria-valuemax={max} aria-valuenow={now ?? min} title={value !== undefined ? 'Trascina per cambiare. Doppio clic per togliere.' : 'Trascina per cambiare'}
      onPointerDown={e => { if (e.button || !e.isPrimary || drag.current) return; track.current!.setPointerCapture(e.pointerId); drag.current = { id: e.pointerId, x: e.clientX, from: now ?? min, start: value, moved: false }; setOn(true) }}
      onPointerMove={e => { const s = drag.current; if (s?.id !== e.pointerId) return; if (!s.moved && Math.abs(e.clientX - s.x) < 3) return; s.moved = true; put(e.altKey ? s.from + (e.clientX - s.x) * step / 4 : at(e.clientX)) }}
      onPointerUp={e => { const s = drag.current; if (s && !s.moved && e.detail < 2) put(at(e.clientX)); end(e) }} onPointerCancel={end} onLostPointerCapture={end} onDoubleClick={onReset}
      onKeyDown={e => { const k = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key], big = e.shiftKey ? 10 : 1; if (k) put((now ?? min) + k * step * big); else if (e.key === 'Home') put(min); else if (e.key === 'End') put(max); else if (e.key === 'Delete' || e.key === 'Backspace') onReset(); else return; e.preventDefault(); e.stopPropagation() }}>
      <i className="scr-f" /><i className="scr-h" /><span className="scr-l">{label}</span>
    </div>
    <span className="scr-v"><input type="text" inputMode="decimal" aria-label={label} value={t ?? (value !== undefined ? String(+value.toFixed(3)) : '')} placeholder={ghost !== undefined ? String(ghost) : '–'} onFocus={e => { setT(value !== undefined ? String(value) : ''); e.currentTarget.select() }} onBlur={() => setT(null)}
      onChange={e => { const x = e.target.value.replace(',', '.'); setT(x); if (/^-?\d*\.?\d+$/.test(x)) onChange(+x); else if (!x) onReset() }}
      onKeyDown={e => { if (e.key === 'Enter' || e.key === 'Escape') return e.currentTarget.blur(); const k = e.key === 'ArrowUp' ? 1 : e.key === 'ArrowDown' ? -1 : 0; if (!k) return; e.preventDefault(); const v = round((now ?? 0) + k * step * (e.shiftKey ? 10 : 1)); setT(String(v)); onChange(v) }} />{after}</span>
  </div>
}
