import { useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react'
import { Pipette } from 'lucide-react'
import { Txt } from './fields.tsx'

export interface Hsva { h: number; s: number; v: number; a: number }
const cl = (n: number, a = 0, b = 1) => Math.min(b, Math.max(a, n))
/** Legge un colore scritto in qualunque modo valido in CSS. null = non è un colore fisso (es. una variabile). */
export function parseColor(t: string): Hsva | null {
  let m = t.trim().match(/^#([0-9a-f]{3,8})$/i), c: number[] | null = null
  if (m) { const x = m[1].length < 6 ? [...m[1]].map(d => d + d).join('') : m[1]; if (x.length === 6 || x.length === 8) c = [0, 2, 4, 6].map(i => x.slice(i, i + 2)).filter(Boolean).map(h => parseInt(h, 16) / 255) }
  else if (/^[a-z]+(\(|$)/i.test(t.trim()) && !/^var|^currentcolor|^inherit|^url/i.test(t.trim()) && CSS.supports('color', t)) {
    const x = document.createElement('canvas').getContext('2d', { willReadFrequently: true }); if (x) { x.canvas.width = x.canvas.height = 1; x.fillStyle = t; x.fillRect(0, 0, 1, 1); const d = x.getImageData(0, 0, 1, 1).data; c = [d[0] / 255, d[1] / 255, d[2] / 255, d[3] / 255] }
  }
  if (!c) return null
  const [r, g, b, a = 1] = c, M = Math.max(r, g, b), d = M - Math.min(r, g, b), h = !d ? 0 : M === r ? ((g - b) / d + 6) % 6 : M === g ? (b - r) / d + 2 : (r - g) / d + 4
  return { h: h * 60, s: M ? d / M : 0, v: M, a: Math.round(a * 100) / 100 }
}
export function toHex({ h, s, v, a }: Hsva): string {
  const f = (n: number) => { const k = (n + h / 60) % 6; return v - v * s * Math.max(0, Math.min(k, 4 - k, 1)) }, x = (n: number) => Math.round(cl(n) * 255).toString(16).padStart(2, '0')
  return `#${x(f(5))}${x(f(3))}${x(f(1))}${a < 1 ? x(a) : ''}`
}
/** Lo stesso colore scritto corto e uguale per tutti: #1d1730 */
export const hexOf = (t: string) => { const c = parseColor(t); return c ? toHex(c) : t }

function Slide({ label, value, max, onChange, bg }: { label: string; value: number; max: number; onChange: (v: number) => void; bg: string }) {
  const ref = useRef<HTMLDivElement>(null), at = (e: PointerEvent) => { const r = ref.current!.getBoundingClientRect(); onChange(cl((e.clientX - r.left) / r.width) * max) }
  return <div className="cp-s" ref={ref} role="slider" tabIndex={0} aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(value / max * 100)} style={{ '--bg': bg, '--x': `${value / max * 100}%` } as CSSProperties}
    onPointerDown={e => { if (e.button) return; e.currentTarget.setPointerCapture(e.pointerId); at(e) }} onPointerMove={e => { if (e.currentTarget.hasPointerCapture(e.pointerId)) at(e) }}
    onKeyDown={e => { const k = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key]; if (!k) return; e.preventDefault(); e.stopPropagation(); onChange(cl(value / max + k * (e.shiftKey ? .1 : .01)) * max) }}><i /></div>
}
/** Tavolozza dello studio: uguale in ogni browser, con trasparenza e valore scrivibile. */
export function ColorPicker({ value, onChange, label }: { value: string; onChange: (v: string) => void; label: string }) {
  const [c, setC] = useState<Hsva>(() => parseColor(value) ?? { h: 0, s: 0, v: .5, a: 1 }), last = useRef(value), sq = useRef<HTMLDivElement>(null)
  // il valore è cambiato da fuori (annulla, campo di testo): si riparte da quello, ma senza perdere la tinta sui grigi
  if (value !== last.current) { last.current = value; const n = parseColor(value); if (n && toHex(n) !== toHex(c)) setC(n.s && n.v ? n : { ...n, h: c.h }) }
  const put = (p: Partial<Hsva>) => { const n = { ...c, ...p }; setC(n); last.current = toHex(n); onChange(last.current) }
  const at = (e: PointerEvent) => { const r = sq.current!.getBoundingClientRect(); put({ s: cl((e.clientX - r.left) / r.width), v: 1 - cl((e.clientY - r.top) / r.height) }) }
  const key = (e: KeyboardEvent) => { const d = e.shiftKey ? .1 : .01, m = ({ ArrowRight: { s: cl(c.s + d) }, ArrowLeft: { s: cl(c.s - d) }, ArrowUp: { v: cl(c.v + d) }, ArrowDown: { v: cl(c.v - d) } } as Record<string, Partial<Hsva>>)[e.key]; if (!m) return; e.preventDefault(); e.stopPropagation(); put(m) }
  const full = toHex({ ...c, a: 1 }), Drop = (globalThis as any).EyeDropper
  return <div className="cp">
    <div className="cp-q" ref={sq} role="slider" tabIndex={0} aria-label={`${label}: intensità e luce`} aria-valuetext={toHex(c)} aria-valuenow={Math.round(c.s * 100)} style={{ background: `linear-gradient(to top, #000, #0000), linear-gradient(to right, #fff, hsl(${c.h} 100% 50%))` }} onKeyDown={key}
      onPointerDown={e => { if (e.button) return; e.currentTarget.setPointerCapture(e.pointerId); at(e) }} onPointerMove={e => { if (e.currentTarget.hasPointerCapture(e.pointerId)) at(e) }}><i style={{ left: `${c.s * 100}%`, top: `${(1 - c.v) * 100}%`, background: full }} /></div>
    <div className="cp-r">{Drop && <button className="ic" title="Prendi un colore dallo schermo" aria-label="Prendi un colore dallo schermo" onClick={() => new Drop().open().then((r: any) => { const n = parseColor(r.sRGBHex); if (n) put({ ...n, a: c.a }) }, () => {})}><Pipette size={14} /></button>}
      <div><Slide label="Tinta" value={c.h} max={360} onChange={h => put({ h: Math.min(h, 359.9) })} bg="linear-gradient(to right, #f00, #ff0, #0f0, #0ff, #00f, #f0f, #f00)" /><Slide label="Opacità" value={c.a} max={1} onChange={a => put({ a: Math.round(a * 100) / 100 })} bg={`linear-gradient(to right, transparent, ${full}), repeating-conic-gradient(#999 0 25%, #fff 0 50%) 0 0 / 8px 8px`} /></div></div>
    <div className="cp-v"><Txt label={`${label}: codice`} commit value={value} onChange={v => { const n = parseColor(v); if (n) { setC(n); last.current = v.trim(); onChange(v.trim()) } }} /><Txt label={`${label}: opacità in percentuale`} commit value={`${Math.round(c.a * 100)}%`} onChange={v => { const n = parseFloat(v); if (Number.isFinite(n)) put({ a: cl(n / 100) }) }} /></div>
  </div>
}
