import { boxOf, hostOf, keyOf } from './spot.ts'

export interface Who { v: string; s: string; p: string }
/** Osserva una pagina e, quando si esce, manda un solo messaggio con le somme. Non scrive nulla sul dispositivo e non legge mai cosa c'è nei campi.
 *  who = i codici di chi ha dato il consenso; null per tutti gli altri. Restituisce come smettere. */
export function collect(page: string, secs: string[], first: { ref: string }, who: () => Who | null): () => void {
  const W = innerWidth, dev = W < 768 ? 'm' : W < 992 ? 't' : 'd', url = '/api/cms/stats', T = 500
  let n = 1, time = 0, seen = new Map<string, [s: number, n: number]>(), was = new Set<string>(), count = new Map<string, number>(), order: string[] = [], pts: [string, number, number, number][] = [], stop = new Map<string, string>()
  let awake = Date.now(), leaving = false, burst: { t: number; x: number; y: number }[] = [], last = '', fresh = true, told = false
  const add = (k: string, e: string) => { if (e) count.set(`${k} ${e}`, (count.get(`${k} ${e}`) ?? 0) + 1) }, on = <K extends keyof DocumentEventMap>(t: K, f: (e: DocumentEventMap[K]) => void) => { document.addEventListener(t, f, { capture: true, passive: true }); off.push(() => document.removeEventListener(t, f, true)) }, off: (() => void)[] = []
  const mine = (e: EventTarget | null): e is Element => e instanceof Element && !e.closest('.c-consent'), wake = () => { awake = Date.now() }
  for (const t of ['pointermove', 'keydown', 'scroll', 'touchstart'] as const) on(t, wake)

  const done = new Set<string>(), forms = () => { for (const f of document.querySelectorAll('form,iframe[src*="typeform"],iframe[src*="tally.so"],iframe[src*="jotform"],iframe[src*="docs.google.com/forms"]')) { if (f.closest('[role=search],.c-search')) continue; const k = keyOf(f), r = f.getBoundingClientRect(); if (k && !done.has(`fs${k}`) && r.height && r.top < innerHeight * .8 && r.bottom > 0) { done.add(`fs${k}`); add('fs', k) } } }
  const tick = () => {
    if (document.hidden || Date.now() - awake > 30_000) return
    time += T; const mid = innerHeight / 2
    for (const id of secs) { const e = document.querySelector(`.n-${CSS.escape(id)}`); if (!e) continue; const r = boxOf(e), show = Math.min(r.bottom, innerHeight) - Math.max(r.top, 0); if (show <= 0) continue
      const o = seen.get(id) ?? [0, 0]; if (r.top <= mid && r.bottom >= mid) { o[0] += T; if (who() && order.at(-1) !== id && order.length < 40) order.push(id) }
      if (!was.has(id) && (show >= r.height * .4 || show >= innerHeight * .4)) { was.add(id); o[1] = 1 } seen.set(id, o) }
    forms(); for (const f of document.querySelectorAll('[data-cms-done]')) if (sent && (f as HTMLElement).getClientRects().length) { add('fk', sent); stop.delete(sent); sent = '' }
  }
  // se il codice del sito ferma il clic o l'invio, dalla pagina non si esce
  const go = (e: Event) => { leaving = true; setTimeout(() => { if (e.defaultPrevented) leaving = false }) }
  const timer = setInterval(tick, T); let sent = ''
  // ciò che si stava già muovendo quando il dito tocca non è una risposta al clic: un testo che scorre non deve nascondere un clic a vuoto
  let busy = new Set<Node>(), look: MutationObserver | null = null; const ALL = { subtree: true, childList: true, attributes: true, characterData: true }
  on('pointerdown', () => { look?.disconnect(); busy = new Set(); look = new MutationObserver(l => l.forEach(m => busy.add(m.target))); look.observe(document.body, ALL) })

  on('click', e => {
    const t = e.target; if (!e.isTrusted || !mine(t)) return; wake()
    const hot = t.closest('a,button,summary,label,input,select,textarea,[role=button]'), a = t.closest('a'), at = hot ?? t, k = keyOf(at), href = a?.href ?? ''
    if (hot && !hot.matches('label,input:not([type=submit],[type=button]),select,textarea')) add('clk', k)
    let u = ''; if (a) { u = /^tel:/.test(href) ? 'tel' : /^mailto:/.test(href) ? 'mail' : /^(whatsapp:|https?:\/\/(wa\.me|api\.whatsapp\.com)\/)/.test(href) ? 'wa' : /^https?:/.test(href) && new URL(href).host !== location.host ? new URL(href).hostname.replace(/^www\./, '') : ''; if (u) add('out', u); if (!u && /^https?:/.test(href) && !a.target && !(a.hash && a.pathname === location.pathname)) go(e) }
    burst = [...burst.filter(b => Date.now() - b.t < 1000 && Math.hypot(b.x - e.clientX, b.y - e.clientY) < 30), { t: Date.now(), x: e.clientX, y: e.clientY }]; if (burst.length === 3) add('rage', k)
    // un clic a vuoto: sembra cliccabile, ma non succede niente
    const looks = hot ? !hot.matches('label,input,select,textarea') : t.closest('img,svg,picture,figure,h1,h2,h3,h4') || getComputedStyle(t).cursor === 'pointer', i = pts.length, base = hot ?? hostOf(t), b = base && boxOf(base), key = base ? keyOf(base) : ''
    if (key && b && who() && pts.length < 60) pts.push([key, Math.round((e.clientX - b.left) / (b.width || 1) * 100), Math.round((e.clientY - b.top) / (b.height || 1) * 100), 0])
    if (looks && k) { let alive = false; look?.disconnect(); const still = busy, m = new MutationObserver(l => { if (l.some(x => !still.has(x.target))) alive = true }), y = scrollY, p = location.href; m.observe(document.body, ALL); const live = () => { alive = true }; addEventListener('pagehide', live, { once: true })
      setTimeout(() => { m.disconnect(); removeEventListener('pagehide', live); if (alive || u || scrollY !== y || location.href !== p || getSelection()?.toString() || a?.target === '_blank' || a?.hasAttribute('download')) return; add('dead', k); if (pts[i]) pts[i][3] = 1 }, 700) }
  })
  on('focusin', e => { const t = e.target, f = mine(t) && t.closest('form'); if (!f || f.closest('[role=search]')) return; const k = keyOf(f), name = ((t as HTMLInputElement).name || t.id || t.getAttribute('type') || t.tagName.toLowerCase()).replace(/[^\w.[\]-]+/g, '-').slice(0, 60); if (k && name && !(t as HTMLInputElement).matches('button,[type=submit],[type=hidden],[type=password]')) stop.set(k, name) })
  on('input', e => { const f = mine(e.target) && e.target.closest('form'), k = f && !f.closest('[role=search],.c-search') ? keyOf(f) : ''; if (k && !done.has(`fi${k}`)) { done.add(`fi${k}`); add('fi', k) } })
  on('submit', e => { const f = e.target; if (!mine(f) || f.closest('[role=search],.c-search')) return; const k = keyOf(f); if (k && !done.has(`fo${k}`)) { done.add(`fo${k}`); add('fo', k); sent = k; last = k } go(e) })

  const send = (end: boolean, x = false) => {
    const w = who(), extra = w && { n: told ? 0 : 1, v: w.v, s: w.s, p: w.p, o: order, k: pts, f: end ? [...stop].filter(([k]) => k !== last && done.has(`fi${k}`)) : [] }
    if (!n && !time && !count.size && !x && !(end && stop.size)) return
    const m = JSON.stringify({ p: page, d: dev, n, t: Math.round(time / 1000), x: x ? 1 : 0, ...(fresh && first.ref ? { r: first.ref } : {}), s: [...seen].map(([k, [s, r]]) => [k, Math.round(s / 1000), r]), c: [...count].map(([k, v]) => [...k.split(' '), v]), v: extra || undefined })
    n = 0; time = 0; seen = new Map(); count = new Map(); order = []; pts = []; fresh = false; if (w) told = true; if (end) stop.clear()
    if (!navigator.sendBeacon?.(url, new Blob([m], { type: 'text/plain' }))) void fetch(url, { method: 'POST', body: m, keepalive: true, headers: { 'Content-Type': 'text/plain' } }).catch(() => {})
  }
  const hide = () => { if (document.hidden) send(false) }, bye = () => send(true, !leaving), back = (e: PageTransitionEvent) => { if (e.persisted) { n = 1; told = false; was = new Set(); done.clear(); leaving = false } }
  document.addEventListener('visibilitychange', hide); addEventListener('pagehide', bye); addEventListener('pageshow', back)
  return () => { send(true); clearInterval(timer); off.forEach(f => f()); document.removeEventListener('visibilitychange', hide); removeEventListener('pagehide', bye); removeEventListener('pageshow', back) }
}
