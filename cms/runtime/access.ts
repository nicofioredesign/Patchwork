import { contrast, hex, needed, over, readable, type RGBA } from '../core/contrast.ts'

/** Un problema di accessibilità, con tutti i punti della pagina in cui compare. */
export interface Barrier { kind: 'contrasto' | 'nome' | 'campo' | 'alt' | 'tastiera' | 'livelli' | 'ordine' | 'riquadro' | 'lingua' | 'zoom' | 'foto'; level: 'errore' | 'avviso' | 'nota'; /** cosa distingue due problemi dello stesso tipo */ key: string; colors?: { fg: string; bg: string; ratio: number; need: number; fix: string }; at: { text: string; /** il pezzo di codice da cercare */ html: string; id?: string; inner?: string; path?: string }[] }

const FUORI = '.cms-o,.cms-v,[data-cms-bar],[data-cms-clone],[aria-hidden="true"],script,style,noscript,template'
let posti: Record<string, Element[]> = {}
/** Porta al punto trovato e lo fa lampeggiare. Falso = la pagina nel frattempo è cambiata. */
export function showBarrier(key: string, i: number) {
  const el = posti[key]?.[i]; if (!el?.isConnected) return false
  el.scrollIntoView({ block: 'center', behavior: 'smooth' })
  el.animate([{ outline: '3px solid #2f7bff', outlineOffset: '4px' }, { outline: '3px solid #2f7bff', outlineOffset: '4px', offset: .7 }, { outline: '3px solid transparent', outlineOffset: '4px' }], 2600)
  return true
}

/** Il browser scrive i colori in molti modi (oklch, lab, rgb): una tela da un punto li porta tutti a rgb. */
const colors = () => { const seen = new Map<string, RGBA>(), c = document.createElement('canvas'); c.width = c.height = 1; const x = c.getContext('2d', { willReadFrequently: true })!; return (v: string): RGBA => { let r = seen.get(v); if (!r) { x.clearRect(0, 0, 1, 1); x.fillStyle = 'transparent'; x.fillStyle = v; x.fillRect(0, 0, 1, 1); const d = x.getImageData(0, 0, 1, 1).data; r = [d[0], d[1], d[2], d[3] / 255]; seen.set(v, r) } return r } }
/** Il nome che legge uno screen reader. */
export function nameOf(el: Element): string {
  const by = el.getAttribute('aria-labelledby'); if (by) { const t = by.split(/\s+/).map(i => document.getElementById(i)?.textContent ?? '').join(' ').trim(); if (t) return t }
  const own = el.getAttribute('aria-label')?.trim(); if (own) return own
  const read = (n: Node): string => { if (n.nodeType === 3) return n.textContent ?? ''; if (!(n instanceof Element) || n.getAttribute('aria-hidden') === 'true') return ''; const l = n.getAttribute('aria-label') || (n.tagName === 'IMG' ? n.getAttribute('alt') : ''); return l || [...n.childNodes].map(read).join(' ') }
  return [...el.childNodes].map(read).join(' ').replace(/\s+/g, ' ').trim() || el.getAttribute('title')?.trim() || ''
}

export function barriers(): Barrier[] {
  const out = new Map<string, Barrier>(), rgb = colors(), doc = document.documentElement; posti = {}
  const add = (kind: Barrier['kind'], level: Barrier['level'], el: Element, key = '', c?: Barrier['colors']) => {
    const k = kind + key; let b = out.get(k); if (!b) { out.set(k, b = { kind, level, key: k, at: [], ...(c ? { colors: c } : {}) }); posti[k] = [] }
    if (b.at.length >= 200) return
    const f = el.closest<HTMLElement>('[data-field]'), n = el.closest<HTMLElement>('[data-n]'), i = el.closest<HTMLElement>('[data-i]')
    posti[k].push(el); b.at.push({ text: (nameOf(el) || el.getAttribute('placeholder') || el.getAttribute('src')?.split(/[/?]/).filter(Boolean).pop() || el.tagName.toLowerCase()).slice(0, 80), html: (el.cloneNode(false) as Element).outerHTML.slice(0, 220), ...(n ? { id: n.dataset.n } : {}), ...(i && n?.contains(i) ? { inner: i.dataset.i } : {}), ...(f && n?.contains(f) ? { path: f.dataset.field } : {}) })
  }
  const all = [...document.body.querySelectorAll<HTMLElement>('*')].filter(e => !e.closest(FUORI)), css = new Map<Element, CSSStyleDeclaration>(), of = (e: Element) => { let c = css.get(e); if (!c) css.set(e, c = getComputedStyle(e)); return c }
  // l'opacità messa a mano sull'elemento è di solito un'animazione a metà: conta il colore che avrà alla fine
  const veil = (e: Element) => { let o = 1; for (let p: Element | null = e; p; p = p.parentElement) if (!(p as HTMLElement).style?.opacity && !p.getAnimations().length) o *= +of(p).opacity; return o }
  const seen = (e: HTMLElement) => { const r = e.getBoundingClientRect(); return r.width > 1 && r.height > 1 && of(e).visibility !== 'hidden' && veil(e) > .05 }
  const live = all.filter(seen)

  // cosa può stare dietro un testo senza contenerlo: foto, video, riquadri colorati messi in posizione
  const behind = live.filter(e => /^(IMG|VIDEO|CANVAS|IFRAME)$/.test(e.tagName) || of(e).backgroundImage !== 'none' || (/absolute|fixed|sticky/.test(of(e).position) && rgb(of(e).backgroundColor)[3] > 0)).map(e => ({ e, r: e.getBoundingClientRect() }))
  /** Il colore sotto un testo. null = c'è una foto, un video o una sfumatura: lo può dire solo l'occhio. */
  const under = (el: Element): RGBA | null => {
    const coats: RGBA[] = [], r = el.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2; let base: Element | null = null
    for (let p: Element | null = el; p; p = p.parentElement) { const s = of(p); if (s.backgroundImage !== 'none' || s.mixBlendMode !== 'normal') return null; const c = rgb(s.backgroundColor); if (c[3] > 0) coats.push(c); if (c[3] >= .999) { base = p; break } }
    if (behind.some(b => b.e !== base && !b.e.contains(el) && !el.contains(b.e) && (!base || base.contains(b.e)) && x >= b.r.left && x <= b.r.right && y >= b.r.top && y <= b.r.bottom)) return null
    return coats.reverse().reduce<RGBA>((u, c) => over(c, u), [255, 255, 255, 1])
  }
  for (const e of live) {
    if (![...e.childNodes].some(n => n.nodeType === 3 && n.textContent!.trim())) continue
    // i controlli spenti non hanno obblighi, e un testo riempito con una foto non ha un colore solo
    const s = of(e); if (e.closest('[disabled],[aria-disabled="true"]') || /text/.test(s.backgroundClip) || /text/.test(s.webkitBackgroundClip)) continue
    const raw = rgb(s.color); if (raw[3] < .05) continue
    const bg = under(e); if (!bg) { add('foto', 'nota', e); continue }
    const o = veil(e), fg = over([raw[0], raw[1], raw[2], raw[3] * o], bg), need = needed(parseFloat(s.fontSize), +s.fontWeight), ratio = contrast(fg, bg)
    if (ratio < need) add('contrasto', ratio < 3 ? 'errore' : 'avviso', e, `${hex(fg)}${hex(bg)}${need}`, { fg: hex(fg), bg: hex(bg), ratio: Math.floor(ratio * 10) / 10, need, fix: hex(readable(fg, bg, need)) })
  }

  const DA_TASTIERA = 'a[href],button,input,select,textarea,summary,[tabindex],[contenteditable="true"],label'
  for (const e of live) {
    const role = e.getAttribute('role') ?? ''
    if ((e.matches('a[href],button') || /^(button|link|tab|menuitem|switch|checkbox)$/.test(role)) && !nameOf(e)) add('nome', 'errore', e)
    if (e.matches('input:not([type=hidden],[type=submit],[type=button],[type=reset],[type=image]),select,textarea') && !(e as HTMLInputElement).labels?.length && !e.getAttribute('aria-label')?.trim() && !e.getAttribute('aria-labelledby') && !e.title) add('campo', 'errore', e)
    if (e.tagName === 'IMG' && !e.hasAttribute('alt') && !/^(presentation|none)$/.test(role)) add('alt', 'errore', e)
    if (e.tagName === 'IFRAME' && !(e as HTMLIFrameElement).title && !e.getAttribute('aria-label')) add('riquadro', 'avviso', e)
    if (e.tabIndex > 0) add('ordine', 'avviso', e)
    // React tiene i gestori sull'elemento: un clic su un div che la tastiera non raggiunge
    const k = Object.keys(e).find(k => k.startsWith('__reactProps')), p = k ? (e as any)[k] : null
    if (p && (p.onClick || p.onMouseDown || p.onPointerDown) && !e.matches(DA_TASTIERA) && !e.parentElement?.closest('a[href],button,label') && !e.querySelector(DA_TASTIERA)) add('tastiera', 'avviso', e)
  }
  let prev = 0; for (const h of live.filter(e => /^H[1-6]$/.test(e.tagName))) { const l = +h.tagName[1]; if (prev && l > prev + 1) add('livelli', 'avviso', h, `${prev}${l}`); prev = l }
  if (!doc.lang.trim()) add('lingua', 'errore', doc)
  const vp = document.querySelector('meta[name=viewport]')?.getAttribute('content') ?? '', max = +(vp.match(/maximum-scale\s*=\s*([\d.]+)/)?.[1] ?? 9); if (/user-scalable\s*=\s*(no|0)/.test(vp) || max < 2) add('zoom', 'errore', doc)
  const peso = { errore: 0, avviso: 1, nota: 2 }
  return [...out.values()].sort((a, b) => peso[a.level] - peso[b.level] || b.at.length - a.at.length)
}
