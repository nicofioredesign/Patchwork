/** Le curve di GSAP disegnate nello studio. Le formule sono le stesse di GSAP: il test le confronta punto per punto. */
export type Bez = [number, number, number, number]
type F = (t: number) => number
export const bezOf = (e: string): Bez | null => { const m = e.trim().replace(/^cubic-bezier\((.*)\)$/, '$1').split(',').map(x => x.trim()); return m.length === 4 && m.every(x => /^-?(\d+\.?\d*|\.\d+)$/.test(x)) ? m.map(Number) as Bez : null }
export const bezText = (b: Bez) => b.map(n => String(+n.toFixed(2))).join(',')

function bezier([x1, y1, x2, y2]: Bez): F {
  const at = (a: number, b: number, s: number) => ((1 - 3 * b + 3 * a) * s + (3 * b - 6 * a)) * s * s + 3 * a * s
  return t => { if (t <= 0) return 0; if (t >= 1) return 1; let a = 0, b = 1, s = t; for (let i = 0; i < 40; i++) { const x = at(x1, x2, s); if (Math.abs(x - t) < 1e-6) break; x < t ? a = s : b = s; s = (a + b) / 2 } return at(y1, y2, s) }
}
const power = (p: number): F => t => t ** p
const IN: Record<string, (a: number, b: number) => F> = {
  power1: () => power(2), power2: () => power(3), power3: () => power(4), power4: () => power(5),
  sine: () => t => t === 1 ? 1 : 1 - Math.cos(t * Math.PI / 2), expo: () => t => 2 ** (10 * (t - 1)) * t + t ** 6 * (1 - t), circ: () => t => -(Math.sqrt(1 - t * t) - 1),
  back: a => { const s = Number.isNaN(a) ? 1.70158 : a; return t => t ? t * t * ((s + 1) * t - s) : 0 },
  elastic: (a, b) => { const k = Number.isNaN(a) ? 1 : a, p1 = Math.max(1, k), p2 = (b || .3) / Math.min(1, k), p3 = p2 / (2 * Math.PI) * (Math.asin(1 / p1) || 0), w = 2 * Math.PI / p2; return t => 1 - (t === 0 ? 1 : t === 1 ? 0 : p1 * 2 ** (-10 * (1 - t)) * Math.sin((1 - t - p3) * w) + 1) },
  bounce: () => t => { const n = 7.5625, o = (x: number): number => x < 1 / 2.75 ? n * x * x : x < 2 / 2.75 ? n * (x - 1.5 / 2.75) ** 2 + .75 : x < 2.5 / 2.75 ? n * (x - 2.25 / 2.75) ** 2 + .9375 : n * (x - 2.625 / 2.75) ** 2 + .984375; return 1 - o(1 - t) },
}
/** Da "power3.out", "back.out(1.7)" o "0.16,1,0.3,1" alla funzione. null se GSAP non la conosce. */
export function easeFn(e: string): F | null {
  const b = bezOf(e); if (b) return bezier(b)
  if (/^(none|linear)$/.test(e)) return t => t
  const m = e.match(/^([a-z]+\d?)(?:\.(in|out|inOut))?(?:\(([^)]*)\))?$/); if (!m || !Object.hasOwn(IN, m[1])) return null
  const [a, c] = (m[3] ?? '').split(',').map(x => x.trim() ? Number(x) : NaN), f = IN[m[1]](a ?? NaN, c ?? NaN)
  // l'elastica avanti e indietro in GSAP ha un periodo diverso: qui basta che non sia proposta
  return m[2] === 'in' ? f : m[2] === 'inOut' ? t => t < .5 ? f(t * 2) / 2 : 1 - f((1 - t) * 2) / 2 : t => 1 - f(1 - t)
}
const NEAR: Record<string, [Bez, Bez, Bez]> = {
  power1: [[.11, 0, .5, 0], [.5, 1, .89, 1], [.45, 0, .55, 1]], power2: [[.32, 0, .67, 0], [.33, 1, .68, 1], [.65, 0, .35, 1]], power3: [[.5, 0, .75, 0], [.25, 1, .5, 1], [.76, 0, .24, 1]], power4: [[.64, 0, .78, 0], [.22, 1, .36, 1], [.83, 0, .17, 1]],
  sine: [[.12, 0, .39, 0], [.61, 1, .88, 1], [.37, 0, .63, 1]], expo: [[.7, 0, .84, 0], [.16, 1, .3, 1], [.87, 0, .13, 1]], circ: [[.55, 0, 1, .45], [0, .55, .45, 1], [.85, 0, .15, 1]], back: [[.36, 0, .66, -.56], [.34, 1.56, .64, 1], [.68, -.6, .32, 1.6]],
}
/** La Bézier più vicina a una curva di GSAP, per poterla ritoccare con le maniglie. Elastica e rimbalzo non ne hanno una. */
export function nearBez(e: string): Bez | null {
  const b = bezOf(e); if (b) return b
  if (/^(none|linear)$/.test(e)) return [.33, .33, .67, .67]
  const m = e.match(/^([a-z]+\d?)(?:\.(inOut|in|out))?/), n = m && Object.hasOwn(NEAR, m[1]) ? NEAR[m[1]] : null
  return n ? [...n[m![2] === 'in' ? 0 : m![2] === 'inOut' ? 2 : 1]] : null
}
/** Quelle proposte con un clic. Le altre di GSAP si scrivono a mano. */
export const CURVES: [ease: string, label: string][] = [['none', 'Costante'], ['power3.out', 'Morbida'], ['expo.out', 'Decisa'], ['power2.in', 'Accelera'], ['power2.inOut', 'Graduale'], ['back.out(1.7)', 'Supera'], ['elastic.out(1, 0.5)', 'Elastica'], ['bounce.out', 'Rimbalzo']]

/** Una barra della linea del tempo, in secondi dall'inizio. */
export interface Bar { from: number; to: number }
export function barsOf(m: { delay: number; duration: number; steps?: { gap: number; duration: number }[] }, still = false): Bar[] {
  let t = still ? 0 : m.delay; const out = [{ from: t, to: t += m.duration }]
  for (const s of m.steps ?? []) { const from = Math.max(0, t + s.gap); out.push({ from, to: t = from + s.duration }) }
  return out
}
