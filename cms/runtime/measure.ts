
/** Le colonne vere della pagina, lette da come è impaginata adesso: quante, quanto distano e dove stanno i margini. */
export interface Grid { cols: number; gap: number; left: number; width: number; /** false = la pagina non ha colonne riconoscibili: si propongono quelle abituali */ found: boolean }
const lcm = (a: number, b: number): number => { let x = a, y = b; while (y) [x, y] = [y, x % y]; return a * b / x }
const most = (l: number[], w: (i: number) => number = () => 1, near = 2) => { let best = NaN, top = 0; for (const v of new Set(l)) { const n = l.reduce((s, x, i) => s + (Math.abs(x - v) <= near ? w(i) : 0), 0); if (n > top) { top = n; best = v } } return best }

/** Le colonne di un contenitore: tracce uguali di una griglia, o figli della stessa larghezza in una riga. */
export function columnsIn(el: Element): { n: number; gap: number } | null {
  const s = getComputedStyle(el); if (s.display.includes('grid')) {
    const t = s.gridTemplateColumns.split(' ').map(parseFloat).filter(Number.isFinite); if (t.length < 2 || Math.max(...t) - Math.min(...t) > 2) return null
    return { n: t.length, gap: parseFloat(s.columnGap) || 0 }
  }
  if (!s.display.includes('flex') || s.flexDirection.startsWith('column')) return null
  const box = el.getBoundingClientRect(), r = [...el.children].map(c => c.getBoundingClientRect()).filter(r => r.width > 0)
  // un testo che scorre ripete la stessa parola oltre il bordo: non sono colonne
  const W = document.documentElement.clientWidth; if (r.some(x => x.left < Math.max(0, box.left) - 2 || x.right > Math.min(W, box.right) + 2)) return null
  const row = r.filter(x => Math.abs(x.top - r[0].top) < 4); if (row.length < 2 || Math.max(...row.map(x => x.width)) - Math.min(...row.map(x => x.width)) > 2 || row[0].width < 80) return null
  return { n: row.length, gap: Math.max(0, Math.round(row[1].left - row[0].right)) }
}
export function measureGrid(root: Element): Grid {
  const W = document.documentElement.clientWidth, left: number[] = [], right: number[] = [], area: number[] = [], cols: number[] = [], gaps: number[] = []
  const mine = (e: Element) => !e.closest('.cms-o,.cms-v,[data-cms-bar],[data-cms-clone]')
  for (const e of root.querySelectorAll<HTMLElement>('h1,h2,h3,h4,p,a,img,video,li,ul,ol,button,[data-field]')) {
    if (!mine(e)) continue; const r = e.getBoundingClientRect(); if (r.width < 24 || r.height < 8 || r.left < 1 || r.right > W - 1) continue
    const p = getComputedStyle(e).position; if (p === 'fixed' || p === 'absolute') continue
    left.push(Math.round(r.left)); right.push(Math.round(r.right)); area.push(Math.sqrt(r.width))
  }
  for (const e of root.querySelectorAll('*')) { if (!mine(e)) continue; const c = columnsIn(e); if (c && c.n <= 12 && (e as HTMLElement).offsetWidth > W * .4) { cols.push(c.n); if (c.gap) gaps.push(Math.round(c.gap)) } }
  // il margine è il bordo sinistro più a sinistra tra quelli che si ripetono, non il più frequente: una griglia ne ha uno per colonna
  const often = [...new Set(left)].filter(v => left.filter(x => Math.abs(x - v) <= 2).length >= Math.max(2, left.length * .04)), l = often.length ? Math.min(...often) : NaN
  const often2 = [...new Set(right)].filter(v => right.filter(x => Math.abs(x - v) <= 2).length >= 2 && Number.isFinite(l) && Math.abs(W - v - l) <= Math.max(6, W * .01)), side = Number.isFinite(l) && l < W * .35 ? l : W >= 992 ? 40 : 20
  const end = often2.length ? most(right.filter(v => often2.includes(v))) : W - side, uniq = [...new Set(cols)], n = uniq.reduce((a, b) => lcm(a, b), 1), found = cols.length > 0 && Number.isFinite(l)
  const base = W >= 992 ? 12 : W >= 600 ? 8 : 4
  // tre e quattro colonne nella stessa pagina stanno in una griglia da dodici
  return { cols: !uniq.length ? base : n <= 12 && n > 1 ? (W >= 992 && 12 % n === 0 && uniq.length > 1 ? 12 : n) : Math.max(...uniq), gap: gaps.length ? most(gaps) : W >= 600 ? 24 : 16, left: side, width: Math.max(100, end - side), found }
}

/** Quanto è grande il posto di ogni foto, come la pagina la mostra adesso. La chiave è il campo; '' = l'elemento stesso. */
export function slotsIn(host: HTMLElement, own: boolean, /** campo → indirizzo, per le sezioni che non segnano le foto con data-field */ srcs: Record<string, string> = {}): Record<string, { w: number; h: number; free?: boolean; whole?: boolean }> {
  const out: Record<string, { w: number; h: number; free?: boolean; whole?: boolean }> = {}
  const read = (k: string, e: HTMLElement) => {
    const el = e.matches('img,[data-placeholder]') ? e : e.querySelector<HTMLElement>('img') ?? e, w = el.offsetWidth, h = el.offsetHeight; if (w < 8 || h < 8 || k in out) return
    const c = getComputedStyle(el), img = el instanceof HTMLImageElement && el.naturalWidth ? el : null
    // se il riquadro ha le proporzioni della foto, e nessuno ne ha dichiarate altre, è la foto a decidere l'altezza
    const free = !!img && c.aspectRatio.startsWith('auto') && Math.abs(w / h - img.naturalWidth / img.naturalHeight) < .01 * (w / h)
    out[k] = { w, h, ...(free ? { free: true } : {}), ...(/contain|scale-down|none/.test(c.objectFit) ? { whole: true } : {}) }
  }
  if (own) read('', host)
  for (const e of host.querySelectorAll<HTMLElement>('[data-field]')) if (e.matches('img,[data-placeholder],picture') || (e.querySelector('img') && !e.textContent?.trim())) read(e.dataset.field!, e)
  for (const [k, src] of Object.entries(srcs)) if (src && !(k in out)) { const hit = [...host.querySelectorAll('img')].filter(e => { const s = e.getAttribute('src') ?? ''; return s === src || s.includes(encodeURIComponent(src)) }); if (hit.length === 1) read(k, hit[0]) }
  return out
}

/** Il contenitore delle voci di un elenco dentro una sezione scritta a codice: serve a sceglierne le colonne. */
export function listGrid(host: Element, list: string): { n: number } | null {
  const at = (i: number) => host.querySelector(`[data-field^="${CSS.escape(list)}.${i}."]`), a = at(0), b = at(1); if (!a || !b) return null
  let el: Element | null = a.parentElement; while (el && host.contains(el) && !el.contains(b)) el = el.parentElement
  if (!el || !host.contains(el) || !el.children[0]?.contains(a) || !el.children[1]?.contains(b)) return null
  const s = getComputedStyle(el); if (s.display.includes('grid')) return { n: s.gridTemplateColumns.split(' ').length }
  return s.display.includes('flex') ? null : { n: 1 }
}
