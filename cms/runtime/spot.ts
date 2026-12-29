/** Dà un nome stabile a un elemento della pagina, e lo ritrova: "id dell'elemento|campo". Lo usano la raccolta e la mappa, così parlano della stessa cosa. */
const idOf = (e: Element) => { for (const c of e.classList) if (c.startsWith('n-') && c.length > 2) return c.slice(2); return '' }
export const hostOf = (e: Element | null): Element | null => { while (e && !idOf(e)) e = e.parentElement; return e }
const clean = (s: string) => s.replace(/[^\w.-]+/g, '-').slice(0, 60)
export function keyOf(e: Element): string {
  const host = hostOf(e); if (!host) return ''
  const id = idOf(host); if (e === host) return id
  if (e.tagName === 'FORM' || e.tagName === 'IFRAME') return `${id}|${e.tagName === 'IFRAME' ? 'embed' : `form:${clean(e.getAttribute('data-cms-form') || '') || [...host.querySelectorAll('form')].indexOf(e as HTMLFormElement) + 1}`}`
  const f = e.closest('[data-field]'), own = f && host.contains(f) ? f : e.querySelector('[data-field]'); if (own?.getAttribute('data-field')) return `${id}|${own.getAttribute('data-field')!.slice(0, 80)}`
  const t = e.tagName.toLowerCase(); return `${id}|${t}:${[...host.querySelectorAll(t)].indexOf(e) + 1}`
}
export function elOf(key: string): HTMLElement | null {
  const [id, sub] = key.split('|'), host = document.querySelector<HTMLElement>(`.n-${CSS.escape(id)}`); if (!host || !sub) return host
  if (sub === 'embed') return host.querySelector('iframe')
  const [t, i] = sub.split(':'); if (!i) return host.querySelector<HTMLElement>(`[data-field="${CSS.escape(sub)}"]`)
  return t === 'form' && !/^\d+$/.test(i) ? [...host.querySelectorAll<HTMLElement>('form')].find(f => clean(f.dataset.cmsForm ?? '') === i) ?? null : host.querySelectorAll<HTMLElement>(t)[+i - 1] ?? null
}
/** Un contenitore può non avere un riquadro suo: allora vale quello che contiene. */
export function boxOf(e: Element): DOMRect { const r = e.getBoundingClientRect(); return r.width || r.height || !e.firstElementChild ? r : e.firstElementChild.getBoundingClientRect() }
