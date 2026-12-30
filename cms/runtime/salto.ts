/** Sotto un link o un pulsante scelto nell'editor: un tasto che lo fa funzionare. In modifica il clic sceglie, quindi serve un modo per muoversi nel sito. */
export function creaSalto() {
  const b = document.createElement('button'); b.type = 'button'; b.className = 'cms-go'; b.setAttribute('data-cms-bar', ''); b.hidden = true; document.body.append(b)
  let el: Element | null = null, fai = () => {}
  const nascondi = () => { el = null; b.hidden = true }
  b.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); const f = fai; nascondi(); f() })
  const segui = () => { if (!el) return; const r = el.getBoundingClientRect(); if (!el.isConnected || r.bottom < 0 || r.top > innerHeight) return nascondi(); const w = b.offsetWidth, h = b.offsetHeight, z = h / 26, giu = r.bottom + 8 * z; b.style.left = `${Math.max(8 * z, Math.min(r.left, innerWidth - w - 8 * z))}px`; b.style.top = `${giu + h > innerHeight ? Math.max(8 * z, r.top - h - 8 * z) : giu}px` }
  addEventListener('scroll', segui, true); addEventListener('resize', segui)
  return { mostra(a: Element | null, testo = '', azione = () => {}) { if (!a || !testo) return nascondi(); el = a; fai = azione; b.textContent = testo; b.hidden = false; segui() }, togli() { removeEventListener('scroll', segui, true); removeEventListener('resize', segui); b.remove() } }
}
