import type { Field } from './types.ts'
import { pezzi } from './collections.ts'

/** I dati di un sito già fatto, così come sono scritti nel codice, letti come campi dello studio.
 *  Usato da cms:importa per creare i campi, e dal sito per rimettere le modifiche nella forma che il codice si aspetta. */
export const PIXEL = 'data:image/gif;base64,R0lGODlhAQABAAAAACw='
type Obj = Record<string, any>
export const semplice = (v: any): v is Obj => !!v && typeof v === 'object' && !Array.isArray(v) && [Object.prototype, null].includes(Object.getPrototypeOf(v)) && !v.$$typeof
const FOTO = /^(\/|https?:\/\/|\.\.?\/)[^\s"'<>]*\.(png|jpe?g|webp|avif|gif|svg)([?#].*)?$/i, FILM = /^(\/|https?:\/\/)[^\s"'<>]*\.(mp4|webm|mov|m4v)([?#].*)?$/i
/** { src: '/foto.jpg', alt, width… }: è una foto sola, non quattro campi. */
export const fotoIn = (o: any) => semplice(o) && typeof o.src === 'string' && FOTO.test(o.src)
/** { 'progetto-uno': {…}, 'progetto-due': {…} }: è un elenco, con il nome al posto del numero. */
export const schedario = (o: any) => { if (!semplice(o) || fotoIn(o)) return false; const l = Object.values(o); if (l.length < 3 || !l.every(semplice)) return false; const k = Object.keys(l[0] as Obj); return k.length > 0 && l.every(x => k.filter(y => y in (x as Obj)).length >= k.length * .6) }

/* ---------- dal sito allo studio ---------- */
const CODICE = /^(id|_?key|slug|type|kind|variant|className|class|style|ease|easing|viewBox|d|path|points|transform|tag|mode|theme|align|position|placement|unit|lang|locale|format|target|rel|time_?zone|token|code_?name|ref|children|constructor|prototype|__proto__|dangerouslySetInnerHTML|innerHTML|srcDoc|srcSet|sizes)$/i
const TESTO = /(title|text|label|description|desc|subtitle|heading|headline|eyebrow|caption|quote|author|cta|copy|body|content|price|name|role|note|intro|lead|question|answer|city|brand|category|tag|titolo|testo|etichetta|descrizione|sottotitolo|prezzo|autore|citazione|nome|ruolo|citta|categoria)s?$/i
const CIFRA = /(price|prezzo|year|anno|amount|count|value|stat|number|numero|quantity)s?$/i, COLORE = /^(#([\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})|(rgba?|hsla?|oklch|oklab)\([^()]+\))$/i
const MAIL = /^[^\s@/<>"]+@[^\s@/<>"]+\.[a-z]{2,}$/i, CHIAVE = /^[\w-]{1,40}$/, EVENTO = /^on[A-Z]/
/** Una parola del codice (un'opzione, una classe, uno shader) non è un testo da cambiare. */
export function umano(s: string, k = ''): boolean {
  const t = s.trim(); if (!/[\p{L}\p{N}]/u.test(t) || t.length > 19000) return false
  if (/[;{}]|=>|\(\)|\$\{|<\/?[a-z][\w-]*[\s>/]|^(M|m)\s*-?[\d.]+[\s,-]|^(var|calc|url|cubic-bezier|translate\w*|scale\w*|rotate\w*|clamp|linear-gradient|matrix\w*|blur)\(|^-?[\d.]+(px|r?em|%|vw|vh|s?vh|deg|m?s|fr)( |$)|^data:|^\((min|max|prefers|orientation|hover|pointer|any)-?[\w-]*\s*[:)]|,\s*(sans-serif|serif|monospace|cursive|system-ui)\b|^(\.{0,2}\/)[\w./[\]-]*$/.test(t)) return false
  if (TESTO.test(k)) return true
  if (/^[\d\s.,:/+-]+$/.test(t)) return CIFRA.test(k) || /date|data|time|ora|launch/i.test(k)
  if (/\s/.test(t)) return !/^[a-z-]+(\s[a-z\d-]+)*$/.test(t) || t.split(' ').length > 3 && !/-/.test(t)
  return /^[\p{Lu}\p{N}]/u.test(t) && !/^[A-Z][A-Z\d]*_[A-Z\d_]*$/.test(t)
}
/** no = parole che il codice confronta (=== "Tutti"): cambiarle romperebbe il sito, restano nel codice. */
export interface Lettura { no?: Set<string>; label?: (k: string) => string; tolte?: Set<string> }
type Letto = { field: Field; value: any }
export function leggi(v: any, k: string, o: Lettura = {}, deep = 0): Letto | null {
  const label = o.label?.(k) ?? k
  if (typeof v === 'string') {
    if (FILM.test(v)) return { field: { type: 'video', label }, value: v }
    if (FOTO.test(v)) return { field: { type: 'image', label }, value: { src: v, alt: '' } }
    if (MAIL.test(v)) return { field: { type: 'link', label }, value: { href: `mailto:${v}` } }
    if (/phone|tel(efono)?$|mobile_?number|whatsapp/i.test(k) && v.replace(/\D/g, '').length > 5 && !/[a-z]/i.test(v)) return { field: { type: 'link', label }, value: { href: `tel:${v}` } }
    if (/^(https?:\/\/|mailto:|tel:)\S+$/i.test(v) || (/(href|url|link|to|path)$/i.test(k) && /^[/#][^\s]*$/.test(v))) return { field: { type: 'link', label }, value: { href: v } }
    if (COLORE.test(v.trim())) return { field: { type: 'color', label }, value: v }
    if (CODICE.test(k) || !umano(v, k)) return null
    if (o.no?.has(v)) { o.tolte?.add(v); return null }
    return { field: { type: v.length > 60 || v.includes('\n') ? 'textarea' : 'text', label }, value: v }
  }
  if (typeof v === 'number') return CIFRA.test(k) && Number.isFinite(v) ? { field: { type: 'number', label }, value: v } : null
  if (fotoIn(v)) return { field: { type: 'image', label }, value: { src: v.src, alt: typeof v.alt === 'string' ? v.alt : '' } }
  if (deep > 3) return null
  if (Array.isArray(v)) {
    if (!v.length || v.length > 500) return null
    if (v.every(semplice) && !v.every(fotoIn)) return elenco(v.map((x, i) => [{ _i: i }, x]), label, o, deep)
    // ["Designed ", "already ", "it "]: una frase spezzata ha anche parole minuscole
    const parole = v.every(x => typeof x === 'string' && umano(x, 'testo')) && (v.filter(x => umano(x, k)).length * 2 >= v.length || v.some(x => /\S\s$|^\s\S/.test(x)))
    const sub = v.map(x => leggi(x, parole ? 'testo' : k, o, deep + 1)); if (sub.some(x => !x)) return null
    const kinds = new Set(sub.map(x => x!.field.type === 'textarea' ? 'text' : x!.field.type)); if (kinds.size > 1) return null
    const nome = Array.isArray(v[0]) ? 'voci' : 'testo', f = sub.find(x => x!.field.type === 'textarea') ?? sub[0]!
    return { field: { type: 'list', label, ...(f.field.type === 'text' || f.field.type === 'textarea' ? { itemLabel: nome } : {}), fields: { [nome]: { ...f.field, label: nome === 'voci' ? 'Voci' : ({ image: 'Immagine', link: 'Link', color: 'Colore', video: 'Video', number: 'Numero' } as Obj)[f.field.type] ?? 'Testo' } } }, value: sub.map((x, i) => ({ _i: i, [nome]: x!.value })) }
  }
  if (schedario(v)) return Object.keys(v).length > 500 ? null : elenco(Object.entries(v).map(([n, x]) => [{ _k: n }, x as Obj]), label, o, deep)
  return null
}
function elenco(l: [Obj, Obj][], label: string, o: Lettura, deep: number): Letto | null {
  const fields: Record<string, Field> = {}, out = new Set<string>(), rows = l.map(([id, x]) => { const r = distendi(x, '', o, deep + 1); for (const [k, f] of Object.entries(r.fields)) { const had = fields[k]; if (!had || (had.type === 'text' && f.type === 'textarea')) fields[k] = f; else if ([had.type, f.type].sort().join() === 'image,video') fields[k] = { type: 'video', label: had.label, foto: true }; else if (had.type !== f.type && !(had.type === 'textarea' && f.type === 'text')) out.add(k); else if (had.type === 'list' && f.type === 'list') fields[k] = { ...had, fields: { ...f.fields, ...had.fields } } } return { ...id, ...r.values } })
  for (const k of out) { delete fields[k]; for (const r of rows) delete (r as Obj)[k] }
  for (const [k, f] of Object.entries(fields)) if (f.type === 'video' && f.foto) for (const r of rows as Obj[]) if (r[k]?.src !== undefined) r[k] = r[k].src
  if (!Object.keys(fields).length) return null
  const main = ['title', 'titolo', 'name', 'nome', 'label', 'question'].find(k => fields[k]) ?? Object.keys(fields).find(k => /^text/.test(fields[k].type))
  return { field: { type: 'list', label, ...(main ? { itemLabel: main } : {}), fields }, value: rows }
}
/** Un oggetto diventa più campi: SITO.contatti.email → contatti_email. */
export function distendi(o: Obj, pre = '', opt: Lettura = {}, deep = 0): { fields: Record<string, Field>; values: Obj } {
  const fields: Record<string, Field> = {}, values: Obj = {}
  for (const [k, v] of Object.entries(o)) {
    const key = pre + k; if (!CHIAVE.test(key) || EVENTO.test(k) || /^(ref|children|constructor|prototype|__proto__)$/.test(key)) continue
    // l'anteprima sfocata segue la foto o il video vero: non è un campo a sé
    if (/blur|placeholder/i.test(k) && typeof v === 'string' && typeof o.src === 'string' && (FOTO.test(v) || /^data:/.test(v)) && (FOTO.test(o.src) || FILM.test(o.src))) continue
    if (semplice(v) && !fotoIn(v) && !schedario(v)) { if (deep < 5) { const r = distendi(v, key + '_', opt, deep + 1); Object.assign(fields, r.fields); Object.assign(values, r.values) } continue }
    const r = leggi(v, k, opt, deep); if (r) { fields[key] = r.field; values[key] = r.value }
  }
  return { fields, values }
}

/* ---------- dallo studio al sito ---------- */
const nudo = (v: any): any => v && typeof v === 'object' && !Array.isArray(v) ? v.src ?? v.href ?? v : v
/** Il valore scritto nel codice, con sopra quello dello studio. Ciò che lo studio non conosce (misure, funzioni, icone) resta com'è. */
export function fondi(o: any, v: any): any {
  if (v === undefined || v === null) return o
  if (typeof o === 'string') {
    // gli spazi ai bordi tengono staccate le parole accanto: chi scrive nello studio non li vede
    if (typeof v === 'string') return v === o || v.trim() !== v || !/^\s|\s$/.test(o) ? v : o.match(/^\s*/)![0] + v + o.match(/\s*$/)![0]
    if (typeof v.src === 'string') return v.src || PIXEL
    if (typeof v.href === 'string') return /^(https?:|mailto:|tel:|\/|#)/i.test(o) ? v.href : v.testo ?? v.href.replace(/^(mailto|tel):/i, '')
    return o
  }
  if (typeof o === 'number') return v === '' || !Number.isFinite(Number(v)) ? o : Number(v)
  if (Array.isArray(o)) {
    // da una collezione gli elenchi di parole arrivano in un testo solo
    if (typeof v === 'string') { const l = pezzi(v); return l.length === o.length && l.every((x, i) => x === o[i]) ? o : l }
    if (!Array.isArray(v)) return o
    const used = new Set<number>(), out = v.map((x, i) => {
      const own = Number.isInteger(x?._i) && x._i < o.length ? x._i : -1, base = o[own < 0 ? i % Math.max(o.length, 1) : own], again = own < 0 || used.has(own); used.add(own)
      const r = base === undefined ? nudo(x?.testo ?? x) : !semplice(base) || (fotoIn(base) && x?.testo) ? fondi(base, Array.isArray(base) ? x?.voci : x?.testo) : fondi(base, x)
      // una voce aggiunta nasce dal codice di un'altra: il suo nome interno deve restare unico
      if (again && semplice(r)) { const c: Obj = { ...r }; for (const k of ['id', 'slug', 'key']) if (typeof c[k] === 'string' && x?.[k] === undefined) c[k] = `${c[k]}-${i + 1}`; return c }
      return r
    })
    return out.length === o.length && out.every((x, i) => x === o[i]) ? o : out
  }
  if (!semplice(o)) return o
  if (fotoIn(o)) {
    if (typeof v?.src !== 'string') return o; const same = v.src === o.src, alt = v.alt ?? o.alt
    if (same && (alt === o.alt || (!alt && o.alt === undefined))) return o
    const c: Obj = { ...o, src: v.src || PIXEL, ...(alt || 'alt' in o ? { alt } : {}) }
    if (!same) { delete c.srcSet; for (const k of Object.keys(c)) if (/blur|placeholder|thumb/i.test(k) && typeof c[k] === 'string') c[k] = c.src; for (const k of ['width', 'height']) if (typeof o[k] === 'number' && v[k]) c[k] = v[k] }
    return c
  }
  if (Array.isArray(v) && schedario(o)) { let c = o; for (const x of v) if (typeof x?._k === 'string' && o[x._k]) { const r = fondi(o[x._k], x); if (r !== o[x._k]) c = c === o ? { ...o, [x._k]: r } : Object.assign(c, { [x._k]: r }) } return c }
  return sopra(o, v)
}
/** Un oggetto e i suoi campi distesi (contatti_email). */
export function sopra(o: Obj, v: Obj, pre = ''): Obj {
  let c = o; const put = (k: string, x: any) => { if (x !== o[k]) { if (c === o) c = { ...o }; c[k] = x } }
  for (const k of Object.keys(o)) put(k, semplice(o[k]) && !fotoIn(o[k]) && !schedario(o[k]) ? sopra(o[k], v, pre + k + '_') : fondi(o[k], v[pre + k]))
  // cambiato il file: l'anteprima sfocata e il segno "è un video" devono seguirlo
  if (typeof o.src === 'string' && c.src !== o.src && (FOTO.test(o.src) || FILM.test(o.src))) for (const k of Object.keys(o)) if (/blur|placeholder/i.test(k) && typeof o[k] === 'string') put(k, FILM.test(c.src) ? PIXEL : c.src); else if (/^(is)?video$/i.test(k) && typeof o[k] === 'boolean') put(k, FILM.test(c.src))
  // un campo che in questa voce del codice mancava, e che ora è stato riempito
  if (!pre) for (const [k, x] of Object.entries(v)) if (!(k in o) && !k.includes('_')) { const y = nudo(x); if (y !== '' && y !== '#' && y !== undefined && y !== null && !(Array.isArray(y) && !y.length)) put(k, Array.isArray(y) ? y.map(z => nudo(z?.testo ?? z)) : y) }
  return c
}
/** Un dato del codice con le modifiche dello studio. Un oggetto occupa più campi: nome_titolo, nome_testo… */
export const dato = (v: Obj, key: string, o: any) => semplice(o) && !fotoIn(o) && !schedario(o) ? sopra(o, v, key + '_') : fondi(o, v[key])
