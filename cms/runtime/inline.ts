import { tr } from '../core/lingua.ts'
import { KINDS } from '../core/contacts.ts'
import type { CmsDoc } from '../core/types.ts'
import { cssValue } from '../core/css.ts'
import { choiceOf, fontChoices, WEIGHT_NAMES } from '../core/fonts.ts'
import { mark, markValue, marksIn, parseRich, serializeRich, tidy, type Marks, type Run } from '../core/rich.ts'

/** Scrittura direttamente nella pagina. Si lavora su una copia dell'elemento: React non si accorge di nulla finché non arriva il nuovo valore. */
export interface InlineOptions { el: HTMLElement; value: string; at: { clientX: number; clientY: number }; rich: boolean; /** colori, font e misure: solo per chi può toccare il design */ design: boolean; light?: boolean; doc: CmsDoc; /** stile dell'intero testo, non solo della selezione */ style: (s: Record<string, string>) => void; moreFonts: () => void; /** la colonna di destra è aperta accanto alla pagina: lo stile del testo intero sta lì */ destra: () => boolean; apriStile: () => void; done: (v: string | null) => void; /** Tab: passa al testo dopo, o a quello prima */ next?: (d: 1 | -1) => void }

const css = (m: Marks) => [m.b && 'font-weight:700', m.w && `font-weight:${cssValue(m.w)}`, m.i && 'font-style:italic', (m.u || m.s) && `text-decoration:${m.u ? 'underline ' : ''}${m.s ? 'line-through' : ''}`, m.a && !m.u && 'text-decoration:underline', m.c && `color:${cssValue(markValue(m.c))}`, m.h && `background-image:linear-gradient(${cssValue(markValue(m.h))},${cssValue(markValue(m.h))});background-size:100% 1lh;background-position:0 100%;background-repeat:no-repeat;-webkit-box-decoration-break:clone;box-decoration-break:clone`, m.f && `font-family:${cssValue(markValue(m.f))}`, m.z && `font-size:${cssValue(m.z)}`, m.l && `letter-spacing:${cssValue(m.l)}`].filter(Boolean).join(';')

function readRuns(root: Node): Run[] {
  const out: Run[] = []
  const visit = (n: Node, m: Marks) => {
    if (n.nodeType === 3) return void out.push({ t: n.textContent!, m })
    if (n.nodeName === 'BR') return void out.push({ t: '\n', m })
    const d = (n as HTMLElement).dataset?.m, mm = d ? JSON.parse(d) : m
    // il browser può aprire un <div> andando a capo
    if (n !== root && /^(DIV|P)$/.test(n.nodeName) && out.length && !out.at(-1)!.t.endsWith('\n')) out.push({ t: '\n', m })
    n.childNodes.forEach(c => visit(c, mm))
  }
  visit(root, {})
  return tidy(out)
}
const length = (r: Run[]) => r.reduce((n, x) => n + x.t.length, 0)

export function startInline({ el, value, at, rich, design, light, doc, style, moreFonts, destra, apriStile, done, next }: InlineOptions) {
  const c = el.cloneNode(false) as HTMLElement
  ;['data-n', 'data-i', 'id', 'href'].forEach(a => c.removeAttribute(a))
  c.dataset.cmsClone = ''; c.contentEditable = 'true'; c.spellcheck = false
  let runs: Run[] = rich ? parseRich(value) : [{ t: value, m: {} }]
  const past: { runs: Run[]; sel: [number, number] }[] = [], future: typeof past = []
  let last = 0

  const draw = () => {
    c.replaceChildren(...runs.map(r => { if (!Object.keys(r.m).length) return document.createTextNode(r.t); const s = document.createElement('span'); s.dataset.m = JSON.stringify(r.m); s.style.cssText = css(r.m); s.textContent = r.t; return s }))
    // senza questo l'ultimo "a capo" non si vedrebbe
    if (!runs.length || runs.at(-1)!.t.endsWith('\n')) c.append(document.createElement('br'))
  }
  const offset = (node: Node, o: number) => { const r = document.createRange(); r.selectNodeContents(c); r.setEnd(node, o); return length(readRuns(r.cloneContents())) }
  const getSel = (): [number, number] => { const s = getSelection(); if (!s?.rangeCount || !c.contains(s.anchorNode)) return saved; const r = s.getRangeAt(0); return [offset(r.startContainer, r.startOffset), offset(r.endContainer, r.endOffset)] }
  const point = (i: number): [Node, number] => { const w = document.createTreeWalker(c, NodeFilter.SHOW_TEXT); let n: Node | null, at = i; let lastN: Node = c; while ((n = w.nextNode())) { const l = n.textContent!.length; if (at <= l) return [n, at]; at -= l; lastN = n } return lastN === c ? [c, 0] : [lastN, lastN.textContent!.length] }
  const setSel = ([a, b]: [number, number]) => { const r = document.createRange(); r.setStart(...point(a)); r.setEnd(...point(b)); const s = getSelection()!; s.removeAllRanges(); s.addRange(r); saved = [a, b] }
  let saved: [number, number] = [0, 0]
  const snap = (merge = false) => { const now = Date.now(); if (!merge || now - last > 700) past.push({ runs, sel: saved }); last = merge ? now : 0; future.length = 0 }
  const change = (next: Run[], sel: [number, number]) => { snap(); runs = next; draw(); setSel(sel); bar.sync() }
  const step = (from: typeof past, to: typeof past) => { const p = from.pop(); if (!p) return; to.push({ runs, sel: saved }); runs = p.runs; draw(); setSel(p.sel); bar.sync() }
  const insert = (t: string) => {
    let placed = false
    const [a, b] = getSel(), m = marksIn(runs, Math.max(a - 1, 0), Math.max(a, 1)), out: Run[] = []
    let pos = 0
    for (const r of runs) { const s = pos, e = pos += r.t.length; if (s < a) out.push({ t: r.t.slice(0, a - s), m: r.m }); if (e > b) { if (!placed) { out.push({ t, m }); placed = true } out.push({ t: r.t.slice(Math.max(b - s, 0)), m: r.m }) } }
    if (!placed) out.push({ t, m })
    change(tidy(out), [a + t.length, a + t.length])
  }

  // senza selezione, grassetto e colore valgono per tutto il testo
  const span = (): [number, number] => saved[1] > saved[0] ? saved : [0, length(runs)]
  const apply = (set: Parameters<typeof mark>[3]) => { const [a, b] = span(); if (b > a) change(mark(runs, a, b, set), saved) }
  const toggle = (k: 'b' | 'i' | 'u' | 's') => apply({ [k]: marksIn(runs, ...span())[k] ? null : 1 })
  const look = () => { const [n] = point(saved[1] > saved[0] ? Math.min(saved[0] + 1, saved[1]) : saved[0]), el2 = n.nodeType === 3 ? n.parentElement! : c; return { all: getComputedStyle(c), at: getComputedStyle(saved[1] > saved[0] ? el2 : c) } }

  const prev = el.style.display
  el.after(c); el.style.display = 'none'; draw(); c.focus()
  const pos = document.caretPositionFromPoint?.(at.clientX, at.clientY)
  const start = pos && c.contains(pos.offsetNode) ? offset(pos.offsetNode, pos.offset) : length(runs)
  setSel([start, start])
  // il riquadro sta sopra la pagina, non sul testo: dove il sito inverte i colori resterebbe di un altro colore
  const giro = document.createElement('div'); giro.className = 'cms-w'; giro.setAttribute('aria-hidden', 'true'); document.body.append(giro)
  let raf = 0; const segui = () => { raf = requestAnimationFrame(segui); const r = c.getBoundingClientRect(), g = document.createRange(); g.selectNodeContents(c); const q = g.getBoundingClientRect(), /* largo quanto le parole, non quanto la colonna */ x = q.width ? q : r, t = `left:${x.left}px;top:${r.top}px;width:${x.width}px;height:${r.height}px`; if (giro.dataset.p !== t) { giro.dataset.p = t; giro.style.cssText = t } }; segui()

  // mentre si trascina per scegliere le parole la barra aspetta: comparirebbe sotto al mouse
  let ended = false, preso = false
  const giu = () => { preso = true }, su = () => { if (preso) { preso = false; bar.sync() } }
  c.addEventListener('mousedown', giu); addEventListener('mouseup', su)
  const end = (v: string | null) => { if (ended) return; ended = true; cancelAnimationFrame(raf); giro.remove(); bar.remove(); document.removeEventListener('selectionchange', onSel); document.removeEventListener('mousedown', outside, true); removeEventListener('blur', away); removeEventListener('mouseup', su); removeEventListener('cms-commit', commit); removeEventListener('cms-state', refresh); (CSS as any).highlights?.delete('cms-sel'); c.remove(); el.style.display = prev; done(v) }
  const commit = () => { runs = readRuns(c); if (runs.at(-1)?.t.endsWith('\n')) runs = tidy([...runs.slice(0, -1), { ...runs.at(-1)!, t: runs.at(-1)!.t.replace(/\n+$/, '') }]); end(rich ? serializeRich(runs) : runs.map(r => r.t).join('')) }
  const bar = toolbar(doc, design, light, { rich, get: () => ({ m: marksIn(runs, ...span()), on: saved[1] > saved[0] }), look, posto: () => { const s = getSelection(); return saved[1] > saved[0] && s?.rangeCount && c.contains(s.anchorNode) ? s.getRangeAt(0).getBoundingClientRect() : c.getBoundingClientRect() }, tenendo: () => preso, destra, apriStile, style, moreFonts, apply, toggle, focus: () => { c.focus(); setSel(saved) }, hold: () => { const H = (globalThis as any).Highlight, g = document.createRange(); g.setStart(...point(saved[0])); g.setEnd(...point(saved[1])); if (H && saved[1] > saved[0]) (CSS as any).highlights.set('cms-sel', new H(g)) } })
  const refresh = () => bar.sync()
  addEventListener('cms-state', refresh)
  const onSel = () => { const s = getSelection(); if (s?.rangeCount && c.contains(s.anchorNode)) { saved = getSel(); bar.sync() } }
  const outside = (e: MouseEvent) => { if (!c.contains(e.target as Node) && !bar.has(e)) commit() }
  document.addEventListener('selectionchange', onSel)
  document.addEventListener('mousedown', outside, true)
  // uscendo dal canvas si conferma; il selettore di colore del sistema invece non deve chiudere
  const away = () => setTimeout(() => { if (!document.hasFocus() && !bar.focused()) commit() })
  addEventListener('blur', away)
  addEventListener('cms-commit', commit)

  c.addEventListener('beforeinput', e => {
    // ogni formattazione passa dalla barra: dal browser si accettano solo i caratteri
    if (e.inputType.startsWith('format')) e.preventDefault()
    else if (e.inputType === 'insertParagraph' || e.inputType === 'insertLineBreak') { e.preventDefault(); insert('\n') }
    else if (e.inputType === 'historyUndo' || e.inputType === 'historyRedo') e.preventDefault()
    else snap(true)
  })
  c.addEventListener('input', () => { runs = readRuns(c); if (runs.at(-1)?.t === '\n' && !c.textContent) runs = []; saved = getSel(); bar.sync() })
  // incollare porta solo testo, mai formattazione o codice
  c.addEventListener('paste', e => { e.preventDefault(); insert((e.clipboardData?.getData('text/plain') ?? '').replace(/\r/g, '')) })
  c.addEventListener('drop', e => { e.preventDefault(); e.stopPropagation() })
  c.addEventListener('dragover', e => e.stopPropagation())
  c.addEventListener('keydown', e => {
    e.stopPropagation()
    // selectionchange arriva in ritardo: con le scorciatoie veloci la selezione va riletta subito
    saved = getSel()
    const mod = e.metaKey || e.ctrlKey, k = e.key.toLowerCase()
    if (e.key === 'Escape') return end(null)
    if (e.key === 'Tab' && next) { e.preventDefault(); commit(); return next(e.shiftKey ? -1 : 1) }
    if (e.isComposing) return
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); return commit() }
    if (!mod) return
    if (k === 'z' || k === 'y') { e.preventDefault(); k === 'y' || e.shiftKey ? step(future, past) : step(past, future) }
    if (rich && (k === 'b' || k === 'i' || k === 'u') && (k !== 'u' || design)) { e.preventDefault(); toggle(k) }
    if (rich && k === 'k') { e.preventDefault(); bar.link() }
    if (k === 's') { e.preventDefault(); commit() }
  })
}

/* ---------- La barra sul testo, isolata dai CSS del sito ---------- */
interface BarApi {
  rich: boolean; get: () => { m: Marks; on: boolean }; apply: (s: Parameters<typeof mark>[3]) => void; toggle: (k: 'b' | 'i' | 'u' | 's') => void
  look: () => { all: CSSStyleDeclaration; at: CSSStyleDeclaration }; style: (s: Record<string, string>) => void; moreFonts: () => void; /** dove sono le parole scelte */ posto: () => DOMRect; tenendo: () => boolean; destra: () => boolean; apriStile: () => void
  focus: () => void; /** tiene visibile la selezione mentre si scrive nella barra */ hold: () => void
}
const BAR_CSS = `:host{--k1:#1e1e1e;--k2:#f0f0f0;--k3:#363636;--k4:#171717;--k5:#383838;--k6:#a6a6a6;--k7:#0007;--k8:#fff4;--k9:#434343;--on:#2f6bff40;all:initial;position:fixed;z-index:2147483646;font:12px/1.3 system-ui;color-scheme:dark}
:host([data-light]){--k1:#fff;--k2:#1a1a1a;--k3:#e5e5e5;--k4:#fff;--k5:#ececec;--k6:#5c5c5c;--k7:#0002;--k8:#0003;--k9:#dbdbdb;--on:#1f5eff1f;color-scheme:light}
.w,.p{background:var(--k1);color:var(--k2);border:1px solid var(--k3);border-radius:6px;box-shadow:0 6px 20px var(--k7)}
.w{padding:3px;display:flex;flex-wrap:wrap;box-sizing:border-box;gap:2px;align-items:center;width:max-content}
button{all:unset;box-sizing:border-box;min-width:28px;height:28px;padding:0 6px;border-radius:4px;display:inline-flex;gap:6px;align-items:center;justify-content:center;cursor:pointer}
button:hover{background:var(--k5)}button[aria-pressed=true],button[aria-expanded=true]{background:var(--on)}button:focus-visible,input:focus-visible,select:focus-visible{outline:2px solid #2f6bff}
[hidden]{display:none!important}
hr{width:1px;height:16px;border:0;background:var(--k3);margin:0 3px}
select,input{font:inherit;color:var(--k2);background:var(--k4);border:1px solid var(--k9);border-radius:4px;height:28px;padding:0 8px;box-sizing:border-box;width:100%;min-width:0}
.r{display:grid;grid-template-columns:72px 1fr;gap:8px;align-items:center;width:100%}.gr{color:var(--k6);cursor:ew-resize;touch-action:none;user-select:none}.r>span:not(.gr){color:var(--k6)}
.p{position:absolute;top:calc(100% + 6px);left:0;padding:10px;display:none;gap:8px;flex-wrap:wrap;width:248px;box-sizing:border-box}.p[data-su]{top:auto;bottom:calc(100% + 6px)}
.p[data-open]{display:flex}.p>input{flex:1}.p .x{background:var(--k5)}.sw{width:28px;border:1px solid var(--k8);padding:0}.i{display:grid;justify-items:center;gap:2px;line-height:1}.i i{width:14px;height:3px;border-radius:2px}
@media (pointer:coarse){button{min-width:34px;height:34px}select,input{height:34px;font-size:16px}}`
const ICON = {
  link: '<path d="M6.7 9.3a2.6 2.6 0 0 0 3.7 0l2.4-2.4a2.6 2.6 0 0 0-3.7-3.7l-.9.9M9.3 6.7a2.6 2.6 0 0 0-3.7 0L3.2 9.1a2.6 2.6 0 0 0 3.7 3.7l.9-.9"/>',
  via: '<path d="M3 5V3.5h8V5M7 3.5 5.8 12.5M4 12.5h3.5M10 10l3.5 3.5M13.5 10 10 13.5"/>',
  stile: '<path d="M2 5h6M12 5h2M2 11h2M8 11h6"/><circle cx="10" cy="5" r="1.8"/><circle cx="6" cy="11" r="1.8"/>',
}
const num = (v: string) => { const n = parseFloat(v); return Number.isFinite(n) ? n : NaN }
const tidyNum = (n: number, d: number) => String(+n.toFixed(d))

function toolbar(doc: CmsDoc, design: boolean, light: boolean | undefined, api: BarApi) {
  const host = document.createElement('div'), root = host.attachShadow({ mode: 'open' })
  host.dataset.cmsBar = ''; host.toggleAttribute('data-light', !!light); host.style.display = 'none'
  const h = (tag: string, attrs: Record<string, any> = {}, ...kids: (Node | string)[]) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(attrs)) if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (v !== undefined) e.setAttribute(k, /^(aria-label|title|placeholder)$/.test(k) ? tr(v) : v); e.append(...kids); return e }
  const svg = (k: keyof typeof ICON) => { const t = document.createElement('template'); t.innerHTML = `<svg viewBox="0 0 16 16" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[k]}</svg>`; return t.content.firstChild! }
  const flag = (k: 'b' | 'i' | 'u' | 's', label: string, style: string, tip: string) => h('button', { 'data-k': k, 'aria-label': label, title: tip, onclick: () => api.toggle(k) }, h('span', { style }, { b: 'B', i: 'I', u: 'U', s: 'S' }[k]))
  const colors = doc.tokens.filter(t => t.kind === 'color' && !t.come), fonts = fontChoices(doc), isOn = () => api.rich && api.get().on
  const pop = h('div', { class: 'p' }) as HTMLElement; let open = ''
  const show = (id: string, ...kids: Node[]) => { if (open === id) return hide(); open = id; pop.replaceChildren(...kids); pop.setAttribute('data-open', ''); segna(); sync() }
  const hide = () => { open = ''; pop.removeAttribute('data-open'); segna(); sync() }, segna = () => root.querySelectorAll<HTMLElement>('[data-p]').forEach(b => b.setAttribute('aria-expanded', String(b.dataset.p === open)))
  /** Sulla selezione se c'è, altrimenti su tutto il testo. */
  const put = (set: Marks, css: Record<string, string>) => { isOn() ? api.apply(set as any) : api.style(css) }
  const palette = (k: 'c' | 'h', label: string) => {
    const set = (v: string | null) => { if (k === 'c' && !isOn()) api.style({ color: v ? markValue(v) : '' }); else api.apply({ [k]: v }); hide() }
    const free = h('input', { type: 'color', 'aria-label': tr(`${label}: colore libero`), style: 'width:28px;max-width:28px;flex:none;padding:1px', onchange: (e: any) => set(e.target.value) })
    show(k, ...colors.map(t => h('button', { class: 'sw', title: t.name, 'aria-label': t.name, style: `background:${cssValue(t.value)}`, onclick: () => set(t.cssVar) })), free, h('button', { class: 'x', onclick: () => set(null) }, tr('Togli')))
  }
  const link = () => {
    const cur = api.get().m.a ?? '', names = (doc.contacts ?? []).map(c => ({ id: `contact:${c.id}`, name: c.label || `${KINDS[c.kind].label} ${c.value.replace(/^https?:\/\/(www\.)?/, '')}` }))
    const inp = h('input', { 'aria-label': 'Indirizzo del link', placeholder: 'https:// o scegli una pagina', list: 'pp', value: cur.startsWith('contact:') ? names.find(n => n.id === cur)?.name ?? '' : cur.startsWith('page:') ? doc.pages.find(p => `page:${p.id}` === cur)?.slug ?? '' : cur }) as HTMLInputElement
    const save = () => { let v = inp.value.trim(); const p = doc.pages.find(p => p.slug === v), k = names.find(n => n.name === v); if (k) v = k.id; else if (p) v = `page:${p.id}`; else if (/^[^\s@/]+@[^\s@]+\.\w+$/.test(v)) v = `mailto:${v}`; else if (v && !/^(https?:\/\/|\/|#|mailto:|tel:)/.test(v)) v = `https://${v}`; hide(); api.focus(); api.apply({ a: v || null }) }
    inp.addEventListener('keydown', (e: any) => { e.stopPropagation(); if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); save() } if (e.key === 'Escape') { hide(); api.focus() } })
    const list = h('datalist', { id: 'pp' }, ...names.map(n => h('option', { value: n.name }, tr('Contatto'))), ...doc.pages.map(p => h('option', { value: p.slug }, p.title)))
    show('a', inp, list, h('button', { class: 'x', onclick: save }, tr('Applica')), ...(cur ? [h('button', { class: 'x', onclick: () => { hide(); api.apply({ a: null }) } }, tr('Togli'))] : []))
    if (open) { api.hold(); inp.focus() }
  }
  const group = (g: string) => { const l = fonts.filter(f => f.group === g); return l.length ? [h('optgroup', { label: tr(g) }, ...l.map(f => h('option', { value: f.value }, f.group === 'Del sito' ? `${f.label}: ${f.family}` : f.label)))] : [] }
  const font = h('select', { class: 'f', 'aria-label': 'Font', title: 'Font', onchange: (e: any) => { const v = e.target.value; if (v === '+') return api.moreFonts(); put({ f: v.slice(4, -1) }, { 'font-family': v }) } }, h('option', { value: '', disabled: '' }, tr('Font')), ...group('Del sito'), ...group('Google'), ...group('Caricati'), h('option', { value: '+' }, tr('Altri font…'))) as HTMLSelectElement
  const weight = h('select', { class: 'g', 'aria-label': 'Peso', title: 'Peso', onchange: (e: any) => put({ w: e.target.value }, { 'font-weight': e.target.value }) }) as HTMLSelectElement
  const number = (nome: string, label: string, step: number, min: number, max: number, on: (n: number) => void) => {
    const inp = h('input', { type: 'number', step, min, max, 'aria-label': label, onfocus: () => api.hold(), oninput: (e: any) => { const n = num(e.target.value); if (Number.isFinite(n) && n >= min && n <= max) on(n) }, onkeydown: (e: any) => { e.stopPropagation(); if (e.key === 'Enter' || e.key === 'Escape') { e.preventDefault(); api.focus() } } }) as HTMLInputElement
    // il nome è una manopola: trascinandolo il valore scorre, come nel pannello
    const grip = h('span', { class: 'gr', title: tr(`${label}: trascina`) }, tr(nome)); let from: [number, number] | null = null
    grip.addEventListener('pointerdown', (e: any) => { e.preventDefault(); api.hold(); from = [e.clientX, num(inp.value || inp.placeholder) || 0]; grip.setPointerCapture(e.pointerId) })
    grip.addEventListener('pointermove', (e: any) => { if (!from) return; const n = Math.min(max, Math.max(min, +(from[1] + Math.round((e.clientX - from[0]) / 3) * step).toFixed(3))); if (String(n) !== inp.value) { inp.value = String(n); on(n) } })
    for (const t of ['pointerup', 'pointercancel']) grip.addEventListener(t, () => { if (from) { from = null; api.focus() } })
    return { inp, el: h('div', { class: 'r' }, grip, inp) }
  }
  const size = number('Corpo', 'Corpo in px', 1, 6, 400, n => put({ z: `${tidyNum(n / num(api.look().all.fontSize), 3)}em` }, { 'font-size': `${n}px` }))
  const space = number('Spaziatura', 'Spaziatura in em', 0.005, -0.3, 2, n => put({ l: `${n}em` }, { 'letter-spacing': `${n}em` }))
  const riga = (nome: string, el: HTMLElement) => h('div', { class: 'r' }, h('span', {}, tr(nome)), el)
  // qui c'è solo ciò che vale per le parole scelte: lo stile di tutto il testo sta nella colonna di destra
  const parole = h('div', { style: 'display:contents' }, flag('b', 'Grassetto', 'font-weight:700', 'Grassetto ⌘B'), flag('i', 'Corsivo', 'font-style:italic', 'Corsivo ⌘I'),
    ...(design ? [flag('u', 'Sottolineato', 'text-decoration:underline', 'Sottolineato ⌘U'), flag('s', 'Barrato', 'text-decoration:line-through', 'Barrato')] : []), h('hr'),
    h('button', { 'data-k': 'a', 'data-p': 'a', title: 'Link ⌘K', 'aria-label': 'Link', onclick: link }, svg('link')),
    ...(design ? [h('button', { 'data-p': 'c', 'aria-label': 'Colore delle parole', title: 'Colore', onclick: () => palette('c', 'Testo') }, h('span', { class: 'i' }, 'A', h('i', { 'data-c': 'c' }))),
      h('button', { 'data-p': 'h', 'aria-label': 'Evidenziatore', title: 'Evidenziatore', onclick: () => palette('h', 'Evidenziatore') }, h('span', { class: 'i' }, '▮', h('i', { 'data-c': 'h' }))),
      h('button', { 'data-p': 'f', 'aria-label': 'Font e misura delle parole', title: 'Font e misura', onclick: () => { show('f', riga('Font', font), riga('Peso', weight), size.el, space.el); if (open) api.hold() } }, 'Aa')] : []), h('hr'),
    h('button', { title: 'Togli la formattazione', 'aria-label': 'Togli la formattazione', onclick: () => { hide(); api.apply({ b: null, i: null, a: null, ...(design ? { u: null, s: null, c: null, h: null, f: null, w: null, z: null, l: null } : {}) }) } }, svg('via')))
  const stile = h('button', { 'aria-label': 'Stile del testo', title: 'Font, misura, colore e allineamento di tutto il testo', onclick: () => api.apriStile() }, svg('stile'), h('span', {}, tr('Stile')))
  const wrap = h('div', { class: 'w', role: 'toolbar', 'aria-label': 'Formatta le parole scelte' }, parole, stile)
  root.append(h('style', {}, BAR_CSS), wrap, pop)
  const paint = document.createElement('style'); paint.textContent = '::highlight(cms-sel){background:#2f6bff66}'; document.head.append(paint)
  // la selezione non deve perdersi cliccando sulla barra
  root.addEventListener('mousedown', e => { if (!/^(INPUT|SELECT|OPTION|OPTGROUP)$/.test((e.target as Element).tagName)) e.preventDefault() })
  document.body.append(host)
  const sync = () => {
    const { m, on } = api.get(), sel = api.rich && (on || open === 'a'), apri = design && !api.destra()
    if (!sel && open) { open = ''; pop.removeAttribute('data-open'); segna() }
    if (api.tenendo() || (!sel && !apri)) { host.style.display = 'none'; return }
    parole.hidden = !sel; stile.hidden = !apri; (stile.lastChild as HTMLElement).hidden = sel
    const { all, at } = api.look(), px = num(at.fontSize)
    root.querySelectorAll<HTMLElement>('[data-k]').forEach(b => b.setAttribute('aria-pressed', String(!!m[b.dataset.k as 'b'])))
    root.querySelectorAll<HTMLElement>('[data-c]').forEach(i => { const v = m[i.dataset.c as 'c']; i.style.background = v ? cssValue(markValue(v)) : i.dataset.c === 'c' ? at.color : '#888' })
    if (design && sel) {
      const ch = (m.f && fonts.find(f => f.value === markValue(m.f!))) || choiceOf(doc, at.fontFamily), ws = ch?.weights ?? [100, 200, 300, 400, 500, 600, 700, 800, 900], w = at.fontWeight
      font.value = ch?.value ?? ''
      if (weight.dataset.f !== ws.join()) { weight.dataset.f = ws.join(); weight.replaceChildren(...ws.map(x => h('option', { value: x }, `${WEIGHT_NAMES[x] ?? ''} ${x}`))) }
      weight.value = ws.includes(+w) ? w : String(ws.reduce((a, b) => Math.abs(b - +w) < Math.abs(a - +w) ? b : a))
      const set = (i: HTMLInputElement, v: string) => { if (root.activeElement !== i) i.value = v }
      set(size.inp, tidyNum(px, 1)); set(space.inp, at.letterSpacing === 'normal' ? '0' : tidyNum(num(at.letterSpacing) / px, 3))
    }
    host.style.display = 'block'
    const r = api.posto(), z = Number(getComputedStyle(document.documentElement).getPropertyValue('--cms-z')) || 1; if (!r.width && !r.height) return
    host.style.transform = `scale(${z})`; host.style.transformOrigin = '0 0'
    // sul telefono, se una riga non basta, va a capo invece di uscire
    wrap.style.maxWidth = `${(document.documentElement.clientWidth - 12) / z}px`
    const W = Math.max(wrap.offsetWidth, open ? 248 : 0) * z, H = wrap.offsetHeight * z, vw = document.documentElement.clientWidth, vh = innerHeight, gap = 8 * z, sopra = r.top - H - gap > 4
    host.style.left = `${Math.max(6, Math.min(r.left, vw - W - 6))}px`
    // sopra alle parole, altrimenti sotto, altrimenti in fondo allo schermo: mai sopra ciò che si scrive
    const top = sopra ? r.top - H - gap : r.bottom + gap + H < vh ? r.bottom + gap : vh - H - 6
    host.style.top = `${top}px`; pop.toggleAttribute('data-su', open !== '' && (sopra || top + H + pop.offsetHeight * z + gap > vh) && top - pop.offsetHeight * z - gap > 4)
    // se sopra non ci sta, si apre sotto alle parole invece di coprirle
    pop.style.top = !pop.hasAttribute('data-su') && sopra ? `${(r.bottom - top) / z + 8}px` : ''
  }
  const move = () => sync()
  addEventListener('scroll', move, true); addEventListener('resize', move)
  return { sync, link, focused: () => document.activeElement === host, has: (e: Event) => e.composedPath().includes(host), remove: () => { removeEventListener('scroll', move, true); removeEventListener('resize', move); paint.remove(); host.remove() } }
}
