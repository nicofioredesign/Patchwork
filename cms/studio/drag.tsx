import { useEffect, useRef, useState } from 'react'
import { GripVertical } from 'lucide-react'

/** Dove cade: su quale riga si vede la linea, a che rientro, e come dirlo a parole. */
export interface Spot { row: string; pos: 'before' | 'in' | 'after'; indent?: number; text: string; note?: string; run: () => void }
interface Rules { /** nome di ciò che si sposta; null = resta dov'è */ name: (key: string) => string | null; /** y da 0 a 1 dentro la riga, x dal bordo sinistro */ spot: (from: string, over: string, y: number, x: number) => Spot | null; /** foto affiancate: conta la più vicina, e y diventa da sinistra a destra */ grid?: boolean; /** apre una riga chiusa se ci si ferma sopra */ open?: (key: string) => void }

/** Riordinare un elenco ad albero. Con il mouse si prende tutta la riga, con il dito la maniglia: così l'elenco scorre ancora. Esc annulla. */
export function useDrag(rules: Rules) {
  const now = useRef(rules), stop = useRef<(() => void) | null>(null), ghost = useRef<HTMLDivElement>(null), [drag, setDrag] = useState<{ from: string; name: string; spot: Spot | null } | null>(null)
  now.current = rules
  useEffect(() => () => stop.current?.(), [])
  const onPointerDown = (e: React.PointerEvent<HTMLElement>) => {
    const box = e.currentTarget, el = e.target as HTMLElement, from = el.closest<HTMLElement>('[data-row]')?.dataset.row
    if (e.button || !from || el.closest('.tw, .ic, input, select, textarea') || (e.pointerType !== 'mouse' && !el.closest('.grip'))) return
    const name = now.current.name(from); if (name === null) return
    const id = e.pointerId, x0 = e.clientX, y0 = e.clientY, pane = box.closest<HTMLElement>('.scroll'); let at = { x: x0, y: y0 }, on = false, spot: Spot | null = null, key = '', frame = 0, wait = 0, held = ''
    const look = () => {
      const r = pane?.getBoundingClientRect(), out = r && (at.x < r.left - 40 || at.x > r.right + 60), rows = [...box.querySelectorAll<HTMLElement>('[data-row]')]
      let row: HTMLElement | undefined, y = 0
      if (!out && now.current.grid) { let d = Infinity; for (const l of rows) { const b = l.getBoundingClientRect(), n = Math.hypot(at.x - b.left - b.width / 2, at.y - b.top - b.height / 2); if (n < d) { d = n; row = l; y = Math.max(0, Math.min(1, (at.x - b.left) / b.width)) } } }
      else if (!out) for (const l of rows) { const b = l.getBoundingClientRect(); if (at.y >= b.top || !row) { row = l; y = Math.max(0, Math.min(1, (at.y - b.top) / b.height)) } }
      const over = row?.dataset.row; spot = over ? now.current.spot(from, over, y, at.x - row!.getBoundingClientRect().left) : null
      const k = spot ? `${spot.row} ${spot.pos} ${spot.indent} ${spot.text}` : ''; if (k !== key || !on) { key = k; setDrag({ from, name, spot }) }
      const h = over && row!.getAttribute('aria-expanded') === 'false' && y > .28 && y < .72 ? over : ''; if (h !== held) { held = h; clearTimeout(wait); if (h) wait = window.setTimeout(() => now.current.open?.(h), 500) }
    }
    const place = () => ghost.current?.style.setProperty('translate', `${at.x + 12}px ${at.y + 10}px`)
    const roll = () => { if (pane) { const r = pane.getBoundingClientRect(), d = at.y < r.top + 36 ? -8 : at.y > r.bottom - 36 ? 8 : 0; if (d) { pane.scrollTop += d; look() } } place(); frame = requestAnimationFrame(roll) }
    const move = (m: PointerEvent) => {
      if (m.pointerId !== id) return; at = { x: m.clientX, y: m.clientY }
      if (!on) { if (Math.hypot(at.x - x0, at.y - y0) < 5) return; look(); on = true; try { box.setPointerCapture(id) } catch { /* il dito si è già alzato */ } frame = requestAnimationFrame(roll) } else look()
      m.preventDefault(); place()
    }
    const end = (ok: boolean) => {
      removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', no); removeEventListener('keydown', esc, true); cancelAnimationFrame(frame); clearTimeout(wait); stop.current = null
      if (!on) return; setDrag(null)
      // il clic che segue il rilascio non deve aprire la riga
      const mute = (c: Event) => { c.stopPropagation(); c.preventDefault() }; addEventListener('click', mute, true); setTimeout(() => removeEventListener('click', mute, true))
      if (ok) spot?.run()
    }
    const up = (m: PointerEvent) => { if (m.pointerId === id) end(true) }, no = (m: PointerEvent) => { if (m.pointerId === id) end(false) }, esc = (k: KeyboardEvent) => { if (on && k.key === 'Escape') { k.preventDefault(); k.stopImmediatePropagation(); end(false) } }
    stop.current?.(); stop.current = () => end(false)
    addEventListener('pointermove', move, { passive: false }); addEventListener('pointerup', up); addEventListener('pointercancel', no); addEventListener('keydown', esc, true)
  }
  /** Da mettere sulla riga: la linea blu, il riquadro "dentro", la riga che si sta spostando. */
  const row = (key: string) => { const s = drag?.spot?.row === key ? drag.spot : null; return { 'data-row': key, 'data-over': s?.pos, 'data-moving': drag?.from === key || undefined, ...(s?.indent !== undefined ? { over: s.indent } : {}) } }
  return {
    active: !!drag, box: { onPointerDown, 'data-drag': drag ? '' : undefined }, row,
    ghost: drag && <div className="gho" ref={ghost} aria-hidden><b>{drag.name}</b><span>{drag.spot ? drag.spot.text : 'Qui resta dov\'è'}</span>{drag.spot?.note && <span className="mono">{drag.spot.note}</span>}</div>,
  }
}
export const Grip = () => <span className="grip" title="Trascina per spostare" aria-hidden><GripVertical size={13} /></span>
