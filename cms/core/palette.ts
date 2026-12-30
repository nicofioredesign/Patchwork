import type { Token } from './types.ts'

/** Legge #hex e rgb(): gli altri formati non si confrontano. */
function canali(v: string): number[] | null {
  const m = v.trim().match(/^#([\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})$/i)
  if (m) { const x = m[1].length < 6 ? [...m[1]].map(c => c + c).join('') : m[1]; return [0, 2, 4].map(i => parseInt(x.slice(i, i + 2), 16)).concat(x.length === 8 ? parseInt(x.slice(6), 16) / 255 : 1) }
  const r = v.match(/^\s*rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)(?:\s*[,/]\s*([\d.]+)(%)?)?\s*\)\s*$/i); return r ? [+r[1], +r[2], +r[3], r[4] ? +r[4] / (r[5] ? 100 : 1) : 1] : null
}
/** OKLab: due colori alla stessa distanza sembrano diversi uguale, che siano grigi o rossi. */
function lab([r, g, b]: number[]) {
  const [R, G, B] = [r, g, b].map(v => { const x = v / 255; return x <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4 })
  const l = Math.cbrt(.4122214708 * R + .5363325363 * G + .0514459929 * B), m = Math.cbrt(.2119034982 * R + .6806995451 * G + .1073969566 * B), s = Math.cbrt(.0883024619 * R + .2817188376 * G + .6299787005 * B)
  return [.2104542553 * l + .793617785 * m - .0040720468 * s, 1.9779984951 * l - 2.428592205 * m + .4505937099 * s, .0259040371 * l + .7827717662 * m - .808675766 * s]
}
/** I colori della palette che a occhio quasi non si distinguono, in gruppi. Il primo è quello che c'era prima nella palette. */
export function simili(tokens: Token[], soglia = .022): Token[][] {
  const l = tokens.filter(t => t.kind === 'color' && !t.come && !t.ok).map(t => ({ t, c: canali(t.value) })).filter(x => x.c).map(x => ({ t: x.t, a: x.c![3], p: lab(x.c!) })), out: { t: Token; a: number; p: number[] }[][] = []
  // ci si confronta sempre col primo del gruppo: una scala di grigi non diventa tutta un colore solo
  for (const x of l) { const g = out.find(g => Math.abs(g[0].a - x.a) < .06 && Math.hypot(...g[0].p.map((v, i) => v - x.p[i])) < soglia); if (g) g.push(x); else out.push([x]) }
  return out.filter(g => g.length > 1).map(g => g.map(x => x.t))
}
