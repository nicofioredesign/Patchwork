export interface Choice { stats: boolean; ads: boolean }
const KEY = 'cms-consenso', WHO = 'cms-visita', HALF_YEAR = 180 * 864e5
const load = (k: string) => { try { return JSON.parse(localStorage.getItem(k) ?? 'null') } catch { return null } }
const store = (k: string, v: unknown) => { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)) } catch { /* vale solo per questa pagina */ } }
let said: Choice | null = null
/** La scelta di chi visita; null = non ha ancora risposto. Le risposte del vecchio banner, che chiedeva una cosa sola, non valgono più. */
export function choice(): Choice | null {
  if (said) return said
  const v = load(KEY); if (v?.v === 2 && Date.now() - v.at < HALF_YEAR) return { stats: !!v.stats, ads: !!v.ads }
  // il browser ha già detto di no per conto suo: non si insiste. Dal link Cookie si può comunque cambiare idea
  return (navigator as { globalPrivacyControl?: boolean }).globalPrivacyControl ? { stats: false, ads: false } : null
}
export function choose(c: Choice, keep = true) {
  said = c; if (keep) store(KEY, { v: 2, ...c, at: Date.now() })
  if (!c.stats) { const v = load(WHO)?.v; store(WHO, null); if (v) navigator.sendBeacon?.('/api/cms/stats', new Blob([JSON.stringify({ forget: v })], { type: 'text/plain' })) }
  dispatchEvent(new Event('cms-consenso'))
}
const code = () => [...crypto.getRandomValues(new Uint8Array(8))].map(b => b.toString(16).padStart(2, '0')).join('')
/** Codici casuali per riconoscere la stessa visita e lo stesso browser. Nascono solo dopo il sì alle statistiche. Dopo mezz'ora di pausa la visita è nuova. */
export function visitor(page: string): { v: string; s: string; p: string } | null {
  if (!choice()?.stats) return null
  const o = load(WHO), now = Date.now(), old = o && now - o.t < 18e5, w = { v: o?.v ?? code(), s: old ? o.s : code(), p: old && o.p !== page ? o.p : '' }
  store(WHO, { v: w.v, s: w.s, t: now, p: page }); return w
}
