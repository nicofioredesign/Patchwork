import type { CmsDoc, CmsNode, Schema } from '../core/types.ts'
import { partKey, reachable } from '../core/css.ts'
import type { ItemRef } from '../core/collections.ts'
import { listItems, pezzi } from '../core/collections.ts'
import { comuni, propri } from './valori.ts'

/** Le sezioni importate intere non hanno segni nel codice: qui si riconosce quale testo o foto della pagina viene da quale campo,
 *  confrontando ciò che si vede con ciò che c'è nello studio. Così anche lì si clicca e si scrive. */
export interface Voce { id: string; path: string; foto?: boolean; testo: string; /** com'è scritto davvero */ vero: string; /** pezzo della pagina */ g: string; /** è della voce aperta */ sua?: boolean }
const liscio = (s: string) => s.replace(/<[^>]+>/g, '').replace(/[\s\u200b\u00ad]+/g, '').toLowerCase()
const nomeFoto = (s: string) => { const m = s.match(/[?&]url=([^&]+)/); let u = m ? decodeURIComponent(m[1]) : s; try { u = new URL(u, location.origin).pathname } catch { /* resta com'è */ } return u }
/** Tutti i testi e le foto modificabili della pagina aperta: i suoi blocchi interi, il guscio e i dati comuni. */
export function voci(doc: CmsDoc, schema: Schema, root: CmsNode, item?: ItemRef): Voce[] {
  const out: Voce[] = [], nodi = [...reachable(doc, root), ...comuni(doc, schema)].filter(n => schema.blocks.find(b => b.type === n.type)?.intero)
  const go = (id: string, v: any, path: string, g: string) => {
    if (typeof v === 'string' && /^(\/|https?:)\S+\.(mp4|webm|mov|m4v|avif|png|jpe?g|webp|gif|svg)([?#]|$)/i.test(v)) out.push({ id, path, g, foto: true, testo: nomeFoto(v), vero: v })
    else if (typeof v === 'string') { const t = liscio(v); if (t) out.push({ id, path, g, testo: t, vero: v }) }
    else if (typeof v === 'number') out.push({ id, path, g, testo: String(v), vero: String(v) })
    else if (Array.isArray(v)) v.forEach((x, i) => { if (x && typeof x === 'object') for (const [k, y] of Object.entries(x)) if (k[0] !== '_') go(id, y, `${path}.${i}.${k}`, g) })
    else if (v && typeof v.src === 'string') { if (v.src) out.push({ id, path, g, foto: true, testo: nomeFoto(v.src), vero: v.src }) }
    else if (v && typeof v.testo === 'string') out.push({ id, path, g, testo: liscio(v.testo), vero: v.testo })
  }
  if (item) { const sue = (n: CmsNode, k: string) => { const s = n.lists?.[k]; return s && s.collection === item.collection.id ? listItems(item.collection, s, undefined, true).findIndex(x => x.id === item.item.id) : -1 }
    for (const n of nodi) for (const [k, v] of Object.entries(propri(doc, schema, n, item, true))) if (k !== 'cmsSlug') { const da = out.length, i = sue(n, k); go(n.id, v, k, `${n.id}#${schema.blocks.find(b => b.type === n.type)?.fields[k]?.gruppo ?? k}`); for (const x of out.slice(da)) if (i >= 0 ? x.path.startsWith(`${k}.${i}.`) : !!n.bind?.[k]) x.sua = true }
    return out }
  for (const n of nodi) for (const [k, v] of Object.entries(propri(doc, schema, n, item, true))) if (k !== 'cmsSlug') go(n.id, v, k, `${n.id}#${schema.blocks.find(b => b.type === n.type)?.fields[k]?.gruppo ?? k}`)
  return out
}
/** Solo i campi con uno stile o un'interazione propria: gli unici che servono anche fuori dallo studio. */
export function vociVestite(doc: CmsDoc, schema: Schema, root: CmsNode, item?: ItemRef): Voce[] {
  const chiavi = new Map([...reachable(doc, root), ...comuni(doc, schema)].map(n => [n.id, [...Object.keys(n.parts ?? {}), ...(n.motion ?? []).flatMap(m => m.part ? [m.part] : [])]]).filter((x): x is [string, string[]] => x[1].length > 0)); if (!chiavi.size) return []
  // un elenco con uno stile suo ha bisogno di tutte le sue voci
  return voci(doc, schema, root, item).filter(v => chiavi.get(v.id)?.some(k => k === partKey(v.path) || k === v.path || (k.endsWith('.#') && v.path.startsWith(k.slice(0, -1)))))
}
const FUORI = '.cms-o,[data-cms-clone],[data-cms-bar],script,style,noscript,template'
let vecchi = new Map<HTMLElement, Voce>()
const togli = (e: HTMLElement) => { e.removeAttribute('data-field'); e.removeAttribute('data-cms-auto'); e.removeAttribute('data-blank'); if (e.hasAttribute('data-cms-suo')) { e.removeAttribute('data-n'); e.removeAttribute('data-cms-suo') } }
export function smarca() { vecchi.forEach((_, e) => togli(e)); vecchi = new Map() }
/** Le animazioni che spezzano un titolo in righe e lettere lo staccano da React: il testo nuovo non arriverebbe. Lì si scrive a mano, intero. */
function riscrivi(l: Voce[]) {
  const ora = new Map(l.map(v => [`${v.id}|${v.path}`, v])), fatti = new Set<string>()
  for (const [e, v] of vecchi) { const k = `${v.id}|${v.path}`, n = ora.get(k); if (!n || v.foto || n.testo === v.testo || !e.isConnected || !e.children.length) continue; const t = liscio(e.textContent ?? ''); if (!t || t === n.testo || (v.vero.includes(',') && pezzi(v.vero).some(x => liscio(x) === t)) || !v.testo.includes(t)) continue; e.textContent = fatti.has(k) ? '' : n.vero; fatti.add(k) }
}
/** Segna la pagina e restituisce i campi nell'ordine in cui si vedono, ognuno con la sezione che lo mostra. */
export function segna(l: Voce[]): [campo: string, sezione: string][] {
  riscrivi(l)
  const testi = new Map<string, Voce[]>(), foto = new Map<string, Voce[]>(), lungo = Math.max(0, ...l.map(v => v.testo.length)), nuovi = new Map<HTMLElement, Voce>(), giri = new Map<string, number>()
  for (const v of l) { const m = v.foto ? foto : testi; (m.get(v.testo) ?? m.set(v.testo, []).get(v.testo)!).push(v) }
  /* un elenco scritto con le virgole, che la pagina mostra una voce per riga */
  const righe = new Map<string, Voce[]>(); for (const v of l) if (!v.foto && v.vero.includes(',')) { const p = pezzi(v.vero); if (p.length > 1 && p.every(x => x.length <= 40 && !/[.!?;:]$/.test(x))) for (const k of new Set(p.map(liscio))) if (k.length > 1) (righe.get(k) ?? righe.set(k, []).get(k)!).push(v) }
  const casa = (e: Element) => { for (let p: Element | null = e; p; p = p.parentElement) { const d = (p as HTMLElement).dataset; if (d?.i) return d.i; if (d?.n && !p.hasAttribute('data-cms-suo')) return d.n } return '' }
  /* lo stesso testo in più campi: vince la voce, o il pezzo, che ha altri testi suoi lì vicino. Se non basta, si va in ordine di comparsa */
  const riga = (v: Voce) => { const p = v.path.split('.'); return p.length > 2 ? `${v.id}|${p[0]}.${p[1]}` : '' }, vicini = new Map<Element, Set<string>>(), dubbi: [HTMLElement, Voce[]][] = []
  const mette = (e: HTMLElement, v: Voce) => { nuovi.set(e, v); for (let p: Element | null = e.parentElement; p && p !== document.body; p = p.parentElement) { const x = vicini.get(p) ?? new Set(); x.add(riga(v)); x.add(v.g); vicini.set(p, x) } }
  const trova = (e: HTMLElement, c: Voce[]) => c.length === 1 ? mette(e, c[0]) : void dubbi.push([e, c])
  const giro = (e: HTMLElement, c: Voce[]) => { /* a parità di testo, nella pagina di un progetto vale il suo */ const s = c.filter(v => v.sua); if (s.length) c = s; const k = `${casa(e)} ${c.map(v => v.id + v.path).join()}`, n = giri.get(k) ?? 0; giri.set(k, n + 1); return c[n % c.length] }
  const scegli = (e: HTMLElement, c: Voce[]) => { for (let p: Element | null = e.parentElement; p && p !== document.body; p = p.parentElement) { const x = vicini.get(p); if (!x) continue; const a = c.filter(v => riga(v) && x.has(riga(v))); if (a.length === 1) return a[0]; const b = c.filter(v => x.has(v.g)); if (b.length) return b.length === 1 ? b[0] : giro(e, b) } const h = casa(e), m = c.filter(v => v.id === h); return giro(e, m.length ? m : c) }
  const suo = (e: Element) => { const f = e.closest<HTMLElement>('[data-field]'); return !!f && !f.hasAttribute('data-cms-auto') }
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, n => n.nodeType === 1 && (n as Element).matches(FUORI) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT), fatti = new Set<Element>(), lunghi = l.filter(v => !v.foto && v.testo.length > 5), resto: [HTMLElement, Voce[]][] = []
  for (let n = w.nextNode(); n; n = w.nextNode()) {
    if (n.nodeType === 1) { const e = n as HTMLElement, src = e.getAttribute('src') ?? (e.tagName === 'VIDEO' ? e.getAttribute('poster') : null); if (src && /^(IMG|VIDEO)$/.test(e.tagName) && !suo(e)) { const c = foto.get(nomeFoto(src)); if (c) trova(e, c) } continue }
    const t = liscio(n.nodeValue ?? ''); if (!t || !n.parentElement || suo(n.parentElement)) continue
    let hit = false, parte: HTMLElement | null = null
    for (let e: HTMLElement | null = n.parentElement, i = 0; e && e !== document.body && i < 7; e = e.parentElement, i++) {
      if (fatti.has(e)) { hit = true; break } const s = liscio(e.textContent ?? ''); if (s.length > lungo) break
      if (s.length > 2 && lunghi.some(v => v.testo.includes(s))) parte = e
      const c = testi.get(s); if (c) { fatti.add(e); trova(e, c); hit = true; break }
    }
    if (!hit && righe.has(t) && !testi.has(t) && liscio(n.parentElement.textContent ?? '') === t) { fatti.add(n.parentElement); trova(n.parentElement, righe.get(t)!); continue }
    // una riga di un titolo spezzato dall'animazione
    if (!hit && parte && !testi.has(t)) { fatti.add(parte); const s = liscio(parte.textContent ?? ''); dubbi.push([parte, lunghi.filter(v => v.testo.includes(s))]); continue }
    // un pezzo di frase accanto ad altro: si segna chi lo contiene
    if (!hit && testi.has(t)) resto.push([n.parentElement, testi.get(t)!])
  }
  for (const [e, c] of dubbi) mette(e, scegli(e, c))
  for (const [e, c] of resto) if (!nuovi.has(e) && !e.querySelector('[data-field]') && ![...nuovi.keys()].some(x => x !== e && (x.contains(e) || e.contains(x)))) mette(e, scegli(e, c))
  // anche le copie che un'animazione ha fatto di un elemento già segnato
  document.querySelectorAll<HTMLElement>('[data-cms-auto]').forEach(e => { if (!nuovi.has(e) && !e.closest('[data-cms-clone]')) togli(e) })
  nuovi.forEach((v, e) => { if (e.dataset.field !== v.path) e.dataset.field = v.path; if (!e.hasAttribute('data-cms-auto')) e.setAttribute('data-cms-auto', ''); if (casa(e.parentElement ?? e) !== v.id) { if (e.dataset.n !== v.id) { e.dataset.n = v.id; e.setAttribute('data-cms-suo', '') } } else if (e.hasAttribute('data-cms-suo')) { e.removeAttribute('data-n'); e.removeAttribute('data-cms-suo') } })
  vecchi = nuovi
  return [...nuovi].sort(([a], [b]) => a.compareDocumentPosition(b) & 4 ? -1 : 1).map(([e, v]) => [`${v.id}|${v.path}`, casa(e)])
}
/** Il testo segnato sotto il puntatore, anche se il sito ci ha steso sopra una scena 3D o gli ha tolto i clic. */
export function sotto(x: number, y: number, su: Element | null): HTMLElement | null {
  if (su?.closest('[data-field]')) return null
  let best: HTMLElement | null = null, area = Infinity
  for (const e of vecchi.keys()) { const r = e.getBoundingClientRect(); if (x < r.left || x > r.right || y < r.top || y > r.bottom || r.width * r.height >= area || !e.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue; if (/^(IMG|VIDEO)$/.test(e.tagName) && getComputedStyle(e).pointerEvents === 'none') continue; best = e; area = r.width * r.height }
  return best
}
/** Un blocco intero non ha un riquadro suo (display: contents): vale lo spazio di ciò che contiene. */
export function rect(e: Element): DOMRect {
  const r = e.getBoundingClientRect(); if (r.width || r.height || getComputedStyle(e).display !== 'contents') return r
  let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity; for (const k of e.children) { const x = rect(k); if (!x.width || !x.height) continue; a = Math.min(a, x.left); b = Math.min(b, x.top); c = Math.max(c, x.right); d = Math.max(d, x.bottom) }
  return a === Infinity ? r : new DOMRect(a, b, c - a, d - b)
}
export const solido = (e: Element | null | undefined): Element | null => { while (e && getComputedStyle(e).display === 'contents') { const k: Element | undefined = [...e.children].find(x => { const r = rect(x); return r.width && r.height }); if (!k) return null; e = k } return e ?? null }
