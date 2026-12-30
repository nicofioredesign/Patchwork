import type { Breakpoint, Styles, TypeStyle } from './types.ts'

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
/** L'aspetto intero di uno stile: quello letto dal codice, con sopra ciò che è stato cambiato. */
export function aspetto(t: TypeStyle): Styles {
  const out: Styles = {}, base = Object.keys(t.styles.base ?? {})
  for (const d of new Set([...Object.keys(t.da ?? {}), ...Object.keys(t.styles)]) as Set<Breakpoint>) {
    // una misura cambiata per tutti i dispositivi copre anche quelle che il codice dà ai singoli
    const da = Object.fromEntries(Object.entries(t.da?.[d] ?? {}).filter(([k]) => d === 'base' || !base.includes(k))), v = { ...da, ...t.styles[d] }; if (Object.keys(v).length) out[d] = v
  }
  return out
}
/** Gli stili come vanno scritti nella pagina: chi è unificato prende l'aspetto dell'altro. */
export const risolti = (all: TypeStyle[]) => all.map(t => { const m = t.come && all.find(x => x.id === t.come); return m ? { ...t, styles: aspetto(m) } : t })
/** Livelli di titolo con più aspetti diversi, ancora da decidere: H1 grande, H1 piccolo… */
export const doppioni = (all: TypeStyle[] = []) => ['h1', 'h2', 'h3', 'h4', 'h5', 'h6'].map(id => ({ id, altri: all.filter(t => new RegExp(`^${id}-\\d+$`).test(t.id) && !t.come && !t.ok) })).filter(x => x.altri.length && all.some(t => t.id === x.id))
/** Dove si applica da solo ogni stile, senza doverlo scegliere. Se il sito ha più varianti di un titolo (h2-2), H2 non tocca le altre. */
export const typeSelector = (id: string, all: string[] = []) => /^h[1-6]$/.test(id) || id === 'small' ? `${id}${all.some(x => x.startsWith(id + '-')) ? `:where(:not([class*="t-${id}-"]))` : ''},.t-${id}${nelCodice(id)}` : id === 'p' ? `body,.t-p${nelCodice(id)}` : `.t-${id}${nelCodice(id)}`
