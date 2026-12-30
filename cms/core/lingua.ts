/** La lingua di Patchwork: menu, pulsanti e messaggi, non i contenuti del sito.
 *  I testi nel codice sono in italiano e fanno da chiave. Le altre lingue sono file in cms/lingue: la build dello studio
 *  avvolge da sola i testi che ci trova (vedi scripts/testi.mjs), qui si leggono. Senza dizionario resta l'italiano. */
export type Dizionario = Record<string, string>
/** le lingue che ci sono: per aggiungerne una basta un file in cms/lingue e una riga qui */
export const LINGUE: Record<string, string> = { it: 'Italiano', en: 'English', fr: 'Français', es: 'Español', de: 'Deutsch' }
export const BISCOTTO = 'cms-lingua'

/** nella pagina del canvas il dizionario è quello dello studio che la contiene */
const qui = (): { __L?: Dizionario; __l?: string } => { const g = globalThis as any; if (g.__l) return g; try { return g.parent?.__l ? g.parent : g } catch { return g } }
export const lingua = () => qui().__l ?? 'it'
const fill = (s: string, v: unknown[]) => v.length ? s.replace(/\{(\d)\}/g, (_, i) => String(v[+i])) : s
/** Un testo scritto nel codice dello studio. */
export const __t = (k: string, ...v: unknown[]) => fill(qui().__L?.[k] ?? k, v)

const modelli = new WeakMap<Dizionario, [RegExp, string][]>()
const listOf = (d: Dizionario) => {
  let l = modelli.get(d)
  // vince il modello con più parole sue: "{0}: {1}" non deve rubare il posto a uno più preciso
  if (!l) modelli.set(d, l = Object.keys(d).filter(k => /\{\d\}/.test(k) && k.replace(/\{\d\}/g, '').replace(/[^\p{L}]/gu, '').length > 5).sort((a, b) => b.replace(/\{\d\}/g, '').length - a.replace(/\{\d\}/g, '').length)
    .map(k => [new RegExp(`^${k.replace(/[.*+?^$()|[\]\\]/g, '\\$&').replace(/\{\d\}/g, '([^]*?)')}$`), k]))
  return l
}
/** Un testo che arriva già composto: errori del server, attività, etichette delle sezioni. Quello che non conosce resta com'è. */
export function tr(s: string, d: Dizionario | undefined = qui().__L): string {
  if (!d || !s) return s
  if (d[s] !== undefined) return d[s]
  const n = s.match(/^(\D+) (\d+)$/); if (n && d[n[1]] !== undefined) return `${d[n[1]]} ${n[2]}`
  for (const [re, k] of listOf(d)) { const m = s.match(re); if (m) { const v: string[] = []; [...k.matchAll(/\{(\d)\}/g)].forEach((x, i) => { v[+x[1]] = tr(m[i + 1], d) }); return fill(d[k], v) } }
  return s
}
/** Le etichette di sezioni e plugin sono nel codice del sito: si traducono quando arrivano. */
export function trSchema<T>(x: T, testi = false): T {
  if (!qui().__L || !x || typeof x !== 'object') return x
  if (Array.isArray(x)) return x.map(y => testi && typeof y === 'string' ? tr(y) : trSchema(y, testi)) as T
  const o: any = {}
  for (const [k, v] of Object.entries(x)) o[k] = k === 'defaults' ? ((x as any).primitive ? trSchema(v, true) : v) : typeof v === 'string' && (testi || /^(label|help|hint|description|placeholder|title)$/.test(k)) ? tr(v) : typeof v === 'function' ? v : trSchema(v, testi)
  return o
}

/* ---------- in che lingua è il sito ---------- */
const PAROLE: Record<string, string> = {
  it: 'il lo gli della dello delle degli nel nella che per con non una sono più anche come dal questo questa ogni di è e',
  en: 'the and of to for with from your our you we are is this that by on at an have all more',
  es: 'el los las del una con para por que más como nuestro nuestra su sus está son y en desde también',
  fr: 'le les des du une avec pour dans nous vous votre notre est sont plus sur aux et que ce cette',
  de: 'der die das und mit für von ist sind ein eine den dem nicht auf wir sie ihr unser auch im zu',
  pt: 'os as uma com para por não mais como nosso nossa seu sua está são em dos das também você',
  nl: 'de het een en van met voor zijn wij ons onze niet ook op naar bij wordt deze uw',
}
const INSIEMI = Object.entries(PAROLE).map(([l, p]) => [l, new Set(p.split(' '))] as const)
const votiDi = (t: string) => { const w = t.toLowerCase().match(/\p{L}+/gu) ?? []; return INSIEMI.map(([l, s]) => [l, w.filter(x => s.has(x)).length] as const).sort((a, b) => b[1] - a[1]) }
/** La lingua di questi testi, o '' se non è chiara. */
export function linguaDi(testi: string[]) {
  const voti = votiDi(testi.join(' '))
  return voti[0][1] >= 5 && voti[0][1] >= voti[1][1] * 1.5 ? voti[0][0] : ''
}
/** Le lingue di questi testi, dalla più usata. Conta le frasi, una per una: due parole in comune non fanno una seconda lingua. */
export function lingueDi(testi: string[]) {
  const n: Record<string, number> = {}
  for (const t of new Set(testi)) { const v = votiDi(t); if (v[0][1] >= 2 && v[0][1] >= v[1][1] * 2) n[v[0][0]] = (n[v[0][0]] ?? 0) + 1 }
  const l = Object.entries(n).sort((a, b) => b[1] - a[1]), tot = l.reduce((s, x) => s + x[1], 0)
  return l.filter(([, x], i) => !i || (x >= 4 && x >= tot * .2)).map(([x]) => x)
}
/** In tedesco i nomi tengono la maiuscola anche a metà frase. */
export const minuscolo = (s: string) => lingua() === 'de' ? s : s.toLowerCase()
/** La lingua di Patchwork: quella scelta da chi lo usa, poi quella del sito. Se non c'è ancora, inglese. */
export const linguaStudio = (scelta: string | undefined, sito: string | undefined) => { const b = (sito || 'it').toLowerCase().split('-')[0]; return scelta && LINGUE[scelta] ? scelta : LINGUE[b] ? b : 'en' }
