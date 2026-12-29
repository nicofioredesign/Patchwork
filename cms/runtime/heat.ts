import { boxOf, elOf } from './spot.ts'

/** Ciò che la mappa disegna sulla pagina: riquadri legati agli elementi, più i punti di chi ha dato il consenso. */
export interface Heat { show: 'clk' | 'sec' | 'dead'; marks: { key: string; label: string; /** da 0 a 1, quanto colorarlo */ hot: number }[]; pts: [key: string, x: number, y: number, dead: number][] }
const TINT = { clk: '47,107,255', sec: '47,107,255', dead: '220,38,38' }
/** Sopra la pagina, a ogni fotogramma in cui qualcosa si è mosso: così i segni restano sui loro elementi anche mentre scorri o cambi larghezza. */
export function startHeat(get: () => { heat?: Heat | null; zoom: number }) {
  const cv = document.createElement('canvas'); cv.className = 'cms-v'; document.body.append(cv)
  const g = cv.getContext('2d')!; let raf = 0, was = '', from: unknown, els: [HTMLElement | null, Heat['marks'][number]][] = [], dots: [HTMLElement | null, number, number][] = [], read = 0
  const draw = () => {
    raf = requestAnimationFrame(draw)
    const { heat: h, zoom } = get(), z = 1 / Math.max(zoom, .1), W = innerWidth, H = innerHeight; if (!h) return
    // la pagina può ridisegnarsi: gli elementi si ricercano ogni tanto
    if (from !== h || performance.now() - read > 1000) { from = h; read = performance.now(); els = h.marks.map(m => [elOf(m.key), m]); const at = new Map<string, HTMLElement | null>(); dots = h.pts.map(([k, x, y]) => { if (!at.has(k)) at.set(k, elOf(k)); return [at.get(k)!, x, y] }) }
    const rect = new Map<Element, DOMRect>(), box = (e: HTMLElement) => { let r = rect.get(e); if (!r) rect.set(e, r = boxOf(e)); return r }, l = els.flatMap(([e, m]) => { const r = e && box(e); return r && r.width && r.height ? [{ r, m }] : [] }), p = dots.flatMap(([e, x, y]) => { const r = e && box(e); return r && r.width ? [[r.left + r.width * x / 100, r.top + r.height * y / 100]] : [] })
    const key = JSON.stringify([h.show, W, H, z, l.map(({ r, m }) => [r.left | 0, r.top | 0, r.width | 0, r.height | 0, m.label]), p.length, p[0], p.at(-1)]); if (key === was) return; was = key
    const d = devicePixelRatio; if (cv.width !== W * d || cv.height !== H * d) { cv.width = W * d; cv.height = H * d }
    g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, W, H); const c = TINT[h.show]
    // un velo chiaro, perché i segni si leggano su qualunque sfondo
    g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(0, 0, W, H)
    for (const { r, m } of l) { g.fillStyle = `rgba(${c},${h.show === 'sec' ? m.hot * .38 : .1 + m.hot * .45})`; g.fillRect(r.left, r.top, r.width, r.height); if (h.show !== 'sec') { g.strokeStyle = `rgb(${c})`; g.lineWidth = 1.5 * z; g.strokeRect(r.left, r.top, r.width, r.height) } else { g.fillStyle = '#fff'; g.fillRect(0, r.bottom - z, W, 2 * z) } }
    for (const [x, y] of p) { if (y < -40 || y > H + 40) continue; const R = 22 * z, q = g.createRadialGradient(x, y, 0, x, y, R); q.addColorStop(0, `rgba(${c},.62)`); q.addColorStop(1, `rgba(${c},0)`); g.fillStyle = q; g.fillRect(x - R, y - R, R * 2, R * 2) }
    g.font = `600 ${12 * z}px system-ui`; g.textBaseline = 'middle'; g.textAlign = 'left'
    const taken: number[][] = []
    for (const { r, m } of l) {
      const w = g.measureText(m.label).width + 14 * z, t = 22 * z, sec = h.show === 'sec'; if (r.bottom < 0 || r.top > H) continue
      const x = Math.max(4 * z, Math.min(W - w - 4 * z, sec ? 12 * z : r.right - w / 2)), y = sec ? Math.max(r.top + 8 * z, Math.min(8 * z, r.bottom - t - 8 * z)) : Math.max(4 * z, r.top - t / 2)
      // un'etichetta che coprirebbe un'altra più importante non si scrive: il numero resta nell'elenco
      if (taken.some(b => x < b[0] + b[2] && x + w > b[0] && y < b[1] + b[3] && y + t > b[1])) continue; taken.push([x, y, w, t])
      g.fillStyle = `rgb(${c})`; g.beginPath(); g.roundRect(x, y, w, t, 4 * z); g.fill(); g.fillStyle = '#fff'; g.fillText(m.label, x + 7 * z, y + t / 2 + .5 * z)
    }
  }
  draw(); return () => { cancelAnimationFrame(raf); cv.remove() }
}
