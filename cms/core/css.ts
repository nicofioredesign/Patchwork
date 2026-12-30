import type { CmsDoc, CmsNode, StateKey, Styles } from './types.ts'
import { listTail, partKey, partTail } from './part.ts'
import { BREAKPOINTS } from './types.ts'
import { risolti, typeSelector } from './typography.ts'
import { fontsCss } from './fonts.ts'
import { walk } from './ops.ts'

/** I valori arrivano da un editor: via tutto ciò che può uscire dalla dichiarazione CSS. */
export const cssValue = (v: string) => String(v).replace(/[;{}<>\\]|\/\*|\*\//g, '').trim()
/** Un id finisce in un selettore: solo lettere, numeri e trattini, chiunque l'abbia scritto. */
export const cssId = (v: string) => String(v).replace(/[^\w-]/g, '')
const decl = (s: Record<string, string> = {}) =>
  Object.entries(s).filter(([k, v]) => /^-{0,2}[a-z][a-z0-9-]*$/i.test(k) && cssValue(v)).map(([k, v]) => `${k}:${cssValue(v)}`).join(';')

/** Stili di base degli elementi, a specificità zero: qualunque classe del sito vince. */
const BASE = `:where([class^="n-"],[class*=" n-"]){min-width:0}:where(.c-img){display:block;max-width:100%;height:auto}:where(.c-video){display:block;width:100%}:where(.c-skip){position:absolute;left:12px;top:12px;z-index:100;padding:12px 18px;border-radius:8px;background:#fff;color:#1a1a1a}.c-skip:not(:focus){clip-path:inset(50%);width:1px;height:1px;padding:0;overflow:hidden;white-space:nowrap}.c-here{position:absolute;outline:0}:where(.c-btn){display:inline-block;text-decoration:none;cursor:pointer}:where(.c-text,.c-heading){margin:0;white-space:pre-line}:where(.c-heading,.c-text) a{color:inherit}:where(.c-body) :where(p,ul,ol,h2,h3,h4,blockquote,figure){margin:0 0 1em}:where(.c-body) :where(h2,h3,h4){margin-top:1.6em}:where(.c-body)>:first-child{margin-top:0}:where(.c-body) img{max-width:100%;height:auto;display:block}:where(.c-body) blockquote{border-left:3px solid currentColor;padding-left:1em}:where(.c-contacts){list-style:none;margin:0;padding:0;display:grid;gap:.4em}:where(.c-contacts) a{color:inherit}:where(.c-search) input{font:inherit;color:inherit;width:100%;padding:.8em 1em;border:1px solid currentColor;border-radius:8px;background:transparent}:where(.c-search) ul{list-style:none;margin:1.5em 0 0;padding:0;display:grid;gap:1.2em}:where(.c-search) li a{font-weight:600}:where(.c-search) li p{margin:.2em 0 0;opacity:.75}:where(.c-faq) details{border-top:1px solid;border-color:color-mix(in srgb,currentColor 25%,transparent);padding:1em 0}:where(.c-faq) details:last-child{border-bottom:1px solid;border-color:color-mix(in srgb,currentColor 25%,transparent)}:where(.c-faq) summary{cursor:pointer;font-weight:600;list-style:none;display:flex;justify-content:space-between;gap:1em}:where(.c-faq) summary::after{content:"+";font-weight:400}:where(.c-faq) details[open] summary::after{content:"–"}:where(.c-faq) details>div{margin-top:.6em;max-width:68ch;white-space:pre-line}:where(.c-faq) div a{color:inherit}:where(.c-lang){display:flex;flex-wrap:wrap;gap:.8em;list-style:none;margin:0;padding:0}:where(.c-lang) a{color:inherit;text-decoration:none}:where(.c-lang) [aria-current]{text-decoration:underline}:where(.c-hr){border:0;border-top:1px solid currentColor;width:100%;margin:0}`

export function tokensCss(doc: CmsDoc) {
  const vars = doc.tokens.map(t => `--${cssId(t.cssVar.slice(2))}:${cssValue(t.value)}`).join(';')
  return `${fontsCss(doc)}:root{${vars}}`
}
export const fontName = (file: string) => file.replace(/\.[a-z0-9]+$/i, '').replace(/[^\w -]/g, ' ').trim()

/** Nodi visibili in una radice, componenti inclusi. */
export function reachable(doc: CmsDoc, root: CmsNode, seen = new Set<string>()): CmsNode[] {
  const out: CmsNode[] = []
  walk(root, n => {
    out.push(n)
    if (n.type === 'component' && !seen.has(n.props.ref)) {
      seen.add(n.props.ref)
      const c = doc.components.find(x => x.id === n.props.ref)
      if (c) out.push(...reachable(doc, c.root, seen))
    }
  })
  return out
}

/** Prima tutte le regole normali, poi i dispositivi dal più largo al più stretto, infine gli stati. */
function sheet(list: { sel: string; styles: Styles }[]) {
  const block = (bp: keyof Styles, wrap: string, pseudo = '') => {
    const css = list.filter(x => x.styles[bp]).map(x => `${x.sel.split(',').map(s => s + pseudo).join(',')}{${decl(x.styles[bp])}}`).join('')
    return css && wrap ? `@media ${wrap}{${css}}` : css
  }
  return block('base', '') + (['wide', 'tablet', 'landscape', 'mobile'] as const).map(b => block(b, BREAKPOINTS[b].media)).join('') + block('visited', '', ':visited') + block('hover', '(hover:hover)', ':hover') + block('focus', '', ':focus-visible') + block('active', '', ':active')
}
/** Mostra uno stato (hover, premuto…) senza doverlo provare: serve solo nell'editor, sull'elemento selezionato. */
export function forcedCss(doc: CmsDoc, node: CmsNode, key: string | null, state: StateKey) {
  const l = [...(key ? [] : (node.classes ?? []).map(c => doc.classes?.find(x => x.id === c)?.styles)), key ? node.parts?.[key] : node.styles], sel = key ? partSelector(node.id, key, fissi(doc).some(n => n.id === node.id)) : `.n-${cssId(node.id)}`
  const css = l.flatMap(s => (state === 'active' ? ['hover', 'active'] as const : [state]).map(k => decl(s?.[k]))).filter(Boolean).join(';').split(';').filter(Boolean).map(d => `${d}!important`).join(';')
  return css && `${sel}{${css}}`
}
/** La scala tipografica vale per i tag, quindi anche per le sezioni scritte a codice, ed è disponibile come variabili (--h1-size…). */
export function typeCss(doc: CmsDoc) {
  if (!doc.type?.length) return ''
  const all = risolti(doc.type), v = all.flatMap(t => ([['size', 'font-size'], ['line', 'line-height'], ['weight', 'font-weight'], ['space', 'letter-spacing']] as const).filter(([, p]) => t.styles.base?.[p]).map(([k, p]) => `--${cssId(t.id)}-${k}:${cssValue(t.styles.base![p])}`))
  return `:root{${v.join(';')}}` + sheet(all.map(t => ({ sel: typeSelector(t.id, all.map(x => x.id)), styles: t.styles })))
}
export { partKey }
/** Menu e dati comuni di un sito importato intero: non hanno un riquadro nella pagina, i loro testi si riconoscono dal nome del campo, che è unico. */
export const fissi = (doc: CmsDoc) => doc.components.filter(c => c.id === 'c-guscio' || c.id === 'c-dati').map(c => c.root)
export const partSelector = (id: string, key: string, comune = false) => `${comune ? ':root' : `.n-${cssId(id)}`} ${/^[\w-]+\.#$/.test(key) ? listTail(key.slice(0, -2)) : partTail(key)}`
/** Il punto focale vale ovunque compaia l'immagine, anche nelle sezioni scritte a codice. :where non pesa: una posizione scelta nello stile vince. */
const focusCss = (doc: CmsDoc) => doc.assets.filter(a => a.focus && a.type === 'image').map(a => { const u = a.url.replace(/[^\w\-./:%~@+=,;]/g, c => `\\${c.codePointAt(0)!.toString(16)} `), long = u.length > 400; return `:where(img[src${long ? '$' : ''}="${long ? u.slice(-120) : u}"]){object-position:${Number(a.focus![0])}% ${Number(a.focus![1])}%}` }).join('')
export function pageCss(doc: CmsDoc, root: CmsNode) {
  const nodes = reachable(doc, root), used = new Set(nodes.flatMap(n => n.classes ?? []))
  const hidden = nodes.flatMap(n => (Object.keys(BREAKPOINTS) as (keyof typeof BREAKPOINTS)[]).filter(b => n.hidden?.[b]).map(b => `@media ${BREAKPOINTS[b].range}{.n-${cssId(n.id)}{display:none!important}}`)).join('')
  return tokensCss(doc) + BASE + focusCss(doc) + typeCss(doc) + sheet((doc.classes ?? []).filter(c => used.has(c.id)).map(c => ({ sel: `.k-${cssId(c.id)}`, styles: c.styles }))) + sheet(nodes.flatMap(n => [...(n.styles ? [{ sel: `.n-${cssId(n.id)}`, styles: n.styles }] : []), ...Object.entries(n.parts ?? {}).map(([k, styles]) => ({ sel: partSelector(n.id, k), styles }))])) + sheet(fissi(doc).flatMap(n => Object.entries(n.parts ?? {}).map(([k, styles]) => ({ sel: partSelector(n.id, k, true), styles })))) + hidden
}
