/** Tutte le tendine dello studio hanno lo stesso menu. Il <select> resta quello vero: etichetta, tastiera e valore sono del browser,
 *  cambia solo l'elenco che si apre. Col dito resta quello del telefono, più comodo. */
let close: (() => void) | null = null
function check() {
  const at = (n: string, a: Record<string, string>) => { const e = document.createElementNS('http://www.w3.org/2000/svg', n); for (const [k, v] of Object.entries(a)) e.setAttribute(k, v); return e }
  const s = at('svg', { width: '14', height: '14', viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': '2.2', 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' }); s.append(at('path', { d: 'M20 6 9 17l-5-5' })); return s
}

function open(sel: HTMLSelectElement) {
  close?.()
  const menu = document.createElement('div'), all: HTMLButtonElement[] = []; menu.className = 'dd'; menu.setAttribute('role', 'listbox'); menu.setAttribute('aria-label', sel.getAttribute('aria-label') ?? '')
  const add = (o: HTMLOptionElement, to: HTMLElement) => {
    if (o.hidden) return
    const b = document.createElement('button'), i = document.createElement('i'), s = document.createElement('span'); b.type = 'button'; b.setAttribute('role', 'option'); b.setAttribute('aria-selected', String(o.selected)); b.disabled = o.disabled
    // il rientro delle sottopagine è fatto di spazi larghi
    const deep = o.label.match(/^\u2003*/)![0].length; if (deep) s.style.paddingLeft = `${deep * 12}px`
    s.textContent = o.label.trim(); if (o.selected) i.append(check()); b.append(i, s); b.onclick = () => pick(o.value); all.push(b); to.append(b)
  }
  for (const c of sel.children) if (c instanceof HTMLOptGroupElement) { const g = document.createElement('div'), h = document.createElement('h4'); g.setAttribute('role', 'group'); g.setAttribute('aria-label', c.label); h.textContent = c.label; g.append(h); for (const o of c.children) add(o as HTMLOptionElement, g); if (g.children.length > 1) menu.append(g) } else add(c as HTMLOptionElement, menu)
  const pick = (v: string) => { shut(); if (v === sel.value) return; Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value')!.set!.call(sel, v); sel.dispatchEvent(new Event('change', { bubbles: true })) }
  const place = () => {
    const r = sel.getBoundingClientRect(); if (!r.width || r.bottom < 0 || r.top > innerHeight) return shut(false)
    const down = innerHeight - r.bottom - 12, up = r.top - 12, below = down > Math.min(menu.scrollHeight, 240) || down >= up; menu.style.maxHeight = `${Math.min(360, below ? down : up)}px`; menu.style.minWidth = `${Math.max(r.width, 120)}px`
    menu.style.left = `${Math.max(8, Math.min(r.left, innerWidth - menu.offsetWidth - 8))}px`; menu.style.top = below ? `${r.bottom + 5}px` : `${r.top - 5 - menu.offsetHeight}px`
  }
  let word = '', at = 0
  const key = (e: KeyboardEvent) => {
    const l = all.filter(b => !b.disabled), i = l.indexOf(document.activeElement as HTMLButtonElement), go = (n: number) => l[Math.max(0, Math.min(l.length - 1, n))]?.focus()
    if (e.key === 'ArrowDown') go(i + 1); else if (e.key === 'ArrowUp') go(i - 1); else if (e.key === 'Home') go(0); else if (e.key === 'End') go(l.length - 1); else if (e.key === 'Escape' || e.key === 'Tab') shut()
    else if (e.key.length === 1 && e.key !== ' ' && !e.metaKey && !e.ctrlKey) { const t = Date.now(); word = t - at > 700 ? e.key : word + e.key; at = t; const from = word.length === 1 ? i + 1 : Math.max(0, i), hit = [...l.slice(from), ...l.slice(0, from)].find(b => b.textContent!.trim().toLowerCase().startsWith(word.toLowerCase())); hit?.focus() }
    else return
    e.preventDefault(); e.stopPropagation()
  }
  const out = (e: Event) => { if (!menu.contains(e.target as Node) && e.target !== sel) shut(false) }, away = () => shut(false), roll = (e: Event) => { if (!menu.contains(e.target as Node)) place() }
  const shut = (focus = true) => { close = null; menu.remove(); sel.removeAttribute('data-open'); removeEventListener('pointerdown', out, true); removeEventListener('scroll', roll, true); removeEventListener('resize', away); removeEventListener('blur', away); if (focus) sel.focus() }
  // un pannello aperto sotto non deve chiudersi perché si sceglie qui
  menu.addEventListener('pointerdown', e => e.stopPropagation()); menu.addEventListener('keydown', key)
  close = () => shut(false); sel.setAttribute('data-open', ''); document.body.append(menu); place(); (all.find(b => b.getAttribute('aria-selected') === 'true') ?? all[0])?.focus({ preventScroll: true }); document.activeElement?.scrollIntoView({ block: 'nearest' })
  addEventListener('pointerdown', out, true); addEventListener('scroll', roll, true); addEventListener('resize', away); addEventListener('blur', away)
}

export function dropdowns() {
  let touch = false
  const one = (e: Event) => { const t = e.target; return t instanceof HTMLSelectElement && !t.disabled && !t.multiple && t.size < 2 ? t : null }
  document.addEventListener('pointerdown', e => { touch = e.pointerType === 'touch' }, true)
  document.addEventListener('mousedown', e => { const s = one(e); if (!s || touch || e.button) return; e.preventDefault(); s.hasAttribute('data-open') ? close?.() : open(s) }, true)
  document.addEventListener('keydown', e => { const s = one(e); if (s && (e.key === ' ' || e.key === 'Enter' || e.key === 'ArrowDown' || e.key === 'ArrowUp') && !e.metaKey && !e.ctrlKey) { e.preventDefault(); e.stopPropagation(); open(s) } }, true)
}
