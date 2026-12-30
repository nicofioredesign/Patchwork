import { BREAKPOINTS, type Breakpoint, type Styles, type TypeStyle } from './types.ts'

export interface ScaleInput { mobile: number; desktop: number; ratioMobile: number; ratioDesktop: number }
export const RATIOS = [[1.125, 'Seconda maggiore'], [1.2, 'Terza minore'], [1.25, 'Terza maggiore'], [1.333, 'Quarta giusta'], [1.414, 'Quarta aumentata'], [1.5, 'Quinta giusta'], [1.618, 'Sezione aurea']] as const
export const SCALE_DEFAULT: ScaleInput = { mobile: 16, desktop: 18, ratioMobile: 1.2, ratioDesktop: 1.333 }
const NAMES: [string, string, number][] = [['h1', 'H1', 5], ['h2', 'H2', 4], ['h3', 'H3', 3], ['h4', 'H4', 2], ['h5', 'H5', 1], ['h6', 'H6', 0], ['lead', 'Introduzione', 1], ['p', 'Paragrafo', 0], ['small', 'Piccolo', -1]]
const r = (n: number, d = 3) => String(+n.toFixed(d))

/** Corpo fluido tra 390 e 1440 px. La parte in rem lascia funzionare lo zoom del testo del browser. */
export function fluid(min: number, max: number) {
  if (Math.abs(max - min) < 0.5) return `${r(max / 16)}rem`
  const slope = (max - min) / (1440 - 390), at0 = min - slope * 390
  return `clamp(${r(Math.min(min, max) / 16)}rem, ${r(at0 / 16)}rem + ${r(slope * 100)}vw, ${r(Math.max(min, max) / 16)}rem)`
}
export function generateScale(s: ScaleInput, current: TypeStyle[] = []): TypeStyle[] {
  const made = NAMES.map(([id, name, step]): TypeStyle => {
    const max = s.desktop * s.ratioDesktop ** step, min = Math.max(12, s.mobile * s.ratioMobile ** step), title = /^h\d$/.test(id), old = current.find(t => t.id === id)
    const size = { 'font-size': fluid(min, max), 'line-height': r(max > 80 ? 0.98 : max > 56 ? 1.02 : max > 36 ? 1.1 : max > 24 ? 1.25 : id === 'lead' ? 1.45 : 1.55, 2), 'letter-spacing': max > 56 ? '-0.03em' : max > 32 ? '-0.02em' : max > 24 ? '-0.01em' : '0em' }
    // si rifanno solo le misure: font, peso e colore scelti a mano restano
    return old ? { ...old, styles: { base: { ...old.styles.base, ...size } } } : { id, name, styles: { base: { ...size, ...(title ? { 'font-weight': '600' } : {}) } } }
  })
  return [...made, ...current.filter(t => !NAMES.some(n => n[0] === t.id))]
}
/** Nelle sezioni scritte a codice il titolo ha già una classe sua: lo stile deve pesare di più. Sugli elementi dello studio no, lì vince lo stile del singolo elemento. */
const nelCodice = (id: string) => `,.t-${id}.t-${id}:where(:not([class^="n-"]):not([class*=" n-"]))`
const DAL: Breakpoint[] = ['base', 'tablet', 'landscape', 'mobile']
/** Ciò che il codice dice per ogni dispositivo. Una misura che si adatta allo schermo (clamp, vw) vale come misura propria di tablet e telefono. */
function codice(t: TypeStyle): Styles {
  const da = { ...t.da }, fs = da.base?.['font-size']; if (fs && !da.tablet?.['font-size'] && DAL.slice(1).some(d => t.px?.[d] !== undefined && !da[d]?.['font-size'])) da.tablet = { 'font-size': fs, ...da.tablet }
  // cambiando il desktop cambia anche lo schermo grande
  if (da.wide) da.wide = Object.fromEntries(Object.entries(da.wide).filter(([k]) => t.styles.base?.[k] === undefined))
  return da
}
const pieni = (s: Styles) => Object.fromEntries(Object.entries(s).filter(([, v]) => v && Object.keys(v).length)) as Styles
/** L'aspetto intero di uno stile: quello letto dal codice, con sopra ciò che è stato cambiato. */
export function aspetto(t: TypeStyle): Styles {
  const da = codice(t), out: Styles = {}
  for (const d of new Set([...Object.keys(da), ...Object.keys(t.styles)]) as Set<Breakpoint>) out[d] = { ...da[d], ...t.styles[d] }
  return pieni(out)
}
/** Solo ciò che è stato cambiato. Se cambia il desktop, tablet e telefono tengono le misure che il codice dà a loro. */
function scritti(t: TypeStyle): Styles {
  if (!t.da) return t.styles
  const da = codice(t), out: Styles = { ...t.styles }, prima = new Set(Object.keys(t.styles.base ?? {}))
  for (const d of DAL.slice(1)) { const tiene = Object.entries(da[d] ?? {}).filter(([k]) => prima.has(k)); out[d] = { ...Object.fromEntries(tiene), ...t.styles[d] }; for (const k of Object.keys(t.styles[d] ?? {})) prima.add(k) }
  return pieni(out)
}
/** Una misura in pixel su uno schermo largo w; NaN se dipende da altro. */
function inPx(v: string, w: number): number {
  const m = v.trim().match(/^(-?\d*\.?\d+)(px|rem|vw)$/); if (m) return +m[1] * ({ px: 1, rem: 16, vw: w / 100 } as Record<string, number>)[m[2]]
  const c = v.match(/^clamp\(([^,()]+),([^,()]+),([^,()]+)\)$/); if (c) { const [a, b, z] = c.slice(1).map(x => inPx(x, w)); return Math.max(a, Math.min(b, z)) }
  return / \+ /.test(v) && !/[()*/]/.test(v) ? v.split(' + ').reduce((n, x) => n + inPx(x, w), 0) : NaN
}
/** Come si vede uno stile su un dispositivo. px: null = non si sa dal codice; via = su quel dispositivo non si usa. */
export function sulDispositivo(t: TypeStyle, d: 'wide' | 'base' | 'tablet' | 'landscape' | 'mobile') {
  const a = aspetto(t), da = codice(t), giu: Breakpoint[] = d === 'wide' ? ['base', 'wide'] : DAL.slice(0, DAL.indexOf(d) + 1), of = (k: string) => giu.map(x => a[x]?.[k]).filter(x => x !== undefined).at(-1)
  let own: string | undefined; for (const x of giu) { if (da[x]?.['font-size']) own = undefined; own = t.styles[x]?.['font-size'] || own }
  const n = own ? inPx(own, BREAKPOINTS[d].width) : giu.map(x => t.px?.[x]).filter(x => x !== undefined).at(-1) ?? NaN
  return { px: Number.isFinite(n) && n > 0 ? Math.round(n * 10) / 10 : null, valore: own, font: of('font-family'), peso: of('font-weight'), via: !own && !giu.some(x => t.px?.[x] !== undefined) && Object.keys(t.px ?? {}).length > 0 }
}
/** Gli stili come vanno scritti nella pagina: chi è unificato prende l'aspetto dell'altro. */
export const risolti = (all: TypeStyle[]) => all.map(t => { const m = t.come && all.find(x => x.id === t.come); return { ...t, styles: m ? aspetto(m) : scritti(t) } })
/** Livelli di titolo con più aspetti diversi, ancora da decidere: H1 grande, H1 piccolo… */
export const doppioni = (all: TypeStyle[] = []) => ['h1', 'h2', 'h3', 'h4', 'h5', 'h6'].map(id => ({ id, altri: all.filter(t => new RegExp(`^${id}-\\d+$`).test(t.id) && !t.come && !t.ok) })).filter(x => x.altri.length && all.some(t => t.id === x.id))
/** Dove si applica da solo ogni stile, senza doverlo scegliere. Se il sito ha più varianti di un titolo (h2-2), H2 non tocca le altre. */
export const typeSelector = (id: string, all: string[] = []) => /^h[1-6]$/.test(id) || id === 'small' ? `${id}${all.some(x => x.startsWith(id + '-')) ? `:where(:not([class*="t-${id}-"]))` : ''},.t-${id}${nelCodice(id)}` : id === 'p' ? `body,.t-p${nelCodice(id)}` : `.t-${id}${nelCodice(id)}`
