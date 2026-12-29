import type { View } from '../core/view.ts'
import { measureGrid, type Grid } from './measure.ts'

/** Aiuti disegnati sopra la pagina nel canvas: righelli, guide, spazi. Non toccano mai la pagina vera. */
export const VIEW_CSS = `
html[data-v~=edges] :is([data-n],[data-i]){outline:1px dashed color-mix(in srgb,#2f6bff 60%,transparent);outline-offset:-1px}
html:not([data-v~=empty]) [data-empty]{min-height:0;outline:0}
html[data-v~=xray] body,html[data-v~=xray] body :not([data-cms-bar],.cms-o,.cms-o *,.cms-v){background:none!important;color:#1f2937!important;border-color:#94a3b8!important;box-shadow:none!important;text-shadow:none!important;filter:none!important}
html[data-v~=xray]{background:#fff!important}
html[data-v~=xray] body :is(img,video,svg,iframe,canvas):not(.cms-v){opacity:.18!important;filter:grayscale(1)!important}
html[data-v~=xray] :is([data-n],[data-i]){outline:1px solid #94a3b8;outline-offset:-1px;background:#3b82f60d!important}
.cms-v{position:fixed;inset:0;z-index:2147482000;pointer-events:none;width:100%;height:100%}`

export interface Guide { cols?: number; gap?: number; side?: number }
export function startOverlay(get: () => { view?: View; el: HTMLElement | null; zoom: number; /** scelte a mano per questa larghezza */ own?: Guide }, tell?: (g: Grid) => void) {
  const cv = document.createElement('canvas'); cv.className = 'cms-v'; document.body.append(cv)
  const g = cv.getContext('2d')!; let raf = 0, was = '', mouse = [-1, -1], grid: Grid | null = null, read = 0, told = ''
  const move = (e: MouseEvent) => { mouse = [e.clientX, e.clientY] }
  document.addEventListener('mousemove', move)
  const draw = () => {
    raf = requestAnimationFrame(draw)
    const { view: v, el, zoom, own = {} } = get(), z = 1 / Math.max(zoom, .1), W = innerWidth, H = innerHeight, root = document.documentElement
    const flags = v ? [v.edges && 'edges', v.empty && 'empty', v.xray && 'xray'].filter(Boolean).join(' ') : 'empty'
    if (root.dataset.v !== flags) root.dataset.v = flags
    const size = v && v.text !== 16 ? `${v.text / 16 * 100}%` : ''; if (root.style.fontSize !== size) root.style.fontSize = size
    // le colonne si rileggono ogni tanto: la pagina cambia mentre ci lavori
    if (v?.cols && performance.now() - read > 700) { read = performance.now(); grid = measureGrid(document.body); const k = JSON.stringify([grid, W]); if (k !== told) { told = k; tell?.(grid) } }
    const r = v?.spacing && el ? el.getBoundingClientRect() : null, key = JSON.stringify([v?.ruler, v?.cols, v?.grid, v?.step, v?.center, v?.ruler && mouse, r, W, H, z, scrollY, v?.text, v?.cols && [grid, own]]); if (key === was) return; was = key
    const d = devicePixelRatio; if (cv.width !== W * d || cv.height !== H * d) { cv.width = W * d; cv.height = H * d }
    g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, W, H); if (!v) return
    const line = (x1: number, y1: number, x2: number, y2: number) => { g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke() }
    if (v.cols && grid) {
      const n = Math.max(1, Math.min(24, own.cols ?? grid.cols)), gap = own.gap ?? grid.gap, x = own.side ?? grid.left, w = own.side !== undefined ? W - own.side * 2 : grid.width, c = (w - gap * (n - 1)) / n
      g.fillStyle = '#ff3d7f1c'; if (c > 0) for (let i = 0; i < n; i++) g.fillRect(x + i * (c + gap), 0, c, H)
      g.strokeStyle = '#ff3d7f80'; g.lineWidth = z; line(x, 0, x, H); line(x + w, 0, x + w, H)
    }
    if (v.grid) { const s = Math.max(2, v.step || 8); g.strokeStyle = '#2f6bff2e'; g.lineWidth = 1; for (let x = 0; x <= W; x += s) line(x + .5, 0, x + .5, H); for (let y = -(scrollY % s); y <= H; y += s) line(0, y + .5, W, y + .5) }
    if (v.center) { g.strokeStyle = '#ff3d7f'; g.lineWidth = z; line(W / 2, 0, W / 2, H); line(0, H / 2, W, H / 2) }
    if (r && el) {
      const c = getComputedStyle(el), n = (p: string) => parseFloat(c.getPropertyValue(p)) || 0, S = ['top', 'right', 'bottom', 'left'], m = S.map(s => Math.max(0, n(`margin-${s}`))), p = S.map(s => n(`padding-${s}`)), b = S.map(s => n(`border-${s}-width`))
      const ring = (x: number, y: number, w: number, h: number, t: number[], fill: string, ink: string) => {
        g.fillStyle = fill; g.fillRect(x, y, w, t[0]); g.fillRect(x, y + h - t[2], w, t[2]); g.fillRect(x, y + t[0], t[3], h - t[0] - t[2]); g.fillRect(x + w - t[1], y + t[0], t[1], h - t[0] - t[2])
        g.fillStyle = ink; g.font = `600 ${11 * z}px system-ui`; g.textAlign = 'center'; g.textBaseline = 'middle'
        const at = [[x + w / 2, y + t[0] / 2], [x + w - t[1] / 2, y + h / 2], [x + w / 2, y + h - t[2] / 2], [x + t[3] / 2, y + h / 2]]; t.forEach((v, i) => { if (v >= 10 * z) g.fillText(String(Math.round(v)), at[i][0], at[i][1]) })
      }
      ring(r.left - m[3], r.top - m[0], r.width + m[1] + m[3], r.height + m[0] + m[2], m, '#f59e0b4d', '#92400e')
      ring(r.left + b[3], r.top + b[0], r.width - b[1] - b[3], r.height - b[0] - b[2], p, '#22c55e4d', '#14532d')
    }
    if (v.ruler) {
      const s = 20 * z, u = v.ruler === 'rem' ? v.text : 1, big = v.ruler === 'rem' ? (z > 1.6 ? 10 : 5) : z > 1.6 ? 200 : 100, small = big / 10
      g.fillStyle = '#1c1c1cf2'; g.fillRect(0, 0, W, s); g.fillRect(0, s, s, H - s); g.fillStyle = g.strokeStyle = '#c8c8c8'; g.lineWidth = z; g.font = `${10 * z}px system-ui`; g.textBaseline = 'top'; g.textAlign = 'left'
      for (let i = 0; i * small * u <= W; i++) { const x = i * small * u, k = i % 10 === 0; line(x, s, x, s - (k ? 11 : i % 5 ? 4 : 7) * z); if (k && i) g.fillText(String(+(i * small).toFixed(2)), x + 3 * z, 2 * z) }
      const from = Math.floor(scrollY / (small * u)); for (let i = from; i * small * u - scrollY <= H; i++) { const y = i * small * u - scrollY, k = i % 10 === 0; if (y < s) continue; line(s, y, s - (k ? 11 : i % 5 ? 4 : 7) * z, y); if (k) { g.save(); g.translate(2 * z, y + 3 * z); g.rotate(Math.PI / 2); g.textBaseline = 'bottom'; g.fillText(String(+(i * small).toFixed(2)), 0, 0); g.restore() } }
      if (mouse[0] >= 0) { g.strokeStyle = '#ff5a5a'; line(mouse[0], 0, mouse[0], s); line(0, mouse[1], s, mouse[1]) }
      g.fillStyle = '#1c1c1c'; g.fillRect(0, 0, s, s)
    }
  }
  draw()
  return () => { cancelAnimationFrame(raf); cv.remove(); document.removeEventListener('mousemove', move); delete document.documentElement.dataset.v; document.documentElement.style.fontSize = '' }
}
