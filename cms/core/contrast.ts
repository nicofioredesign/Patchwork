/** Il contrasto tra due colori come lo misura la norma WCAG 2.2, livello AA: 4,5 a 1 per i testi, 3 a 1 per quelli grandi. */
export type RGBA = [r: number, g: number, b: number, a: number]
const lin = (v: number) => { const x = v / 255; return x <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4 }
const lum = ([r, g, b]: ArrayLike<number> & Iterable<number>) => .2126 * lin(r) + .7152 * lin(g) + .0722 * lin(b)
/** Un colore trasparente visto sopra quello che ha sotto. */
export const over = (top: RGBA, under: RGBA): RGBA => { const a = top[3]; return [0, 1, 2].map(i => Math.round(top[i] * a + under[i] * (1 - a))).concat(1) as RGBA }
export const contrast = (a: RGBA, b: RGBA) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05) }
export const hex = (c: RGBA) => '#' + c.slice(0, 3).map(v => Math.round(v).toString(16).padStart(2, '0')).join('')
/** 24 px, o 18,66 px in grassetto: da lì in su basta un contrasto di 3. */
export const needed = (px: number, weight: number) => px >= 24 || (px >= 18.66 && weight >= 700) ? 3 : 4.5
/** Il colore più vicino che si legge: si scurisce o si schiarisce il minimo che serve. */
export function readable(fg: RGBA, bg: RGBA, need: number): RGBA {
  let best: RGBA | null = null, far = Infinity
  for (const end of [0, 255]) for (let t = 0; t <= 100; t++) {
    const c = [0, 1, 2].map(i => Math.round(fg[i] + (end - fg[i]) * t / 100)).concat(1) as RGBA
    if (contrast(c, bg) >= need) { if (t < far) { far = t; best = c } break }
  }
  return best ?? (contrast([0, 0, 0, 1], bg) > contrast([255, 255, 255, 1], bg) ? [0, 0, 0, 1] : [255, 255, 255, 1])
}
