import type { CmsNode, Motion, Vars } from '../core/types.ts'
import { modeOf } from '../core/motion.ts'
import { partTail } from '../core/part.ts'

export interface MotionItem { sel: string; motion: Motion }
export const HIDE_ID = 'cms-hide'
export const motionItems = (nodes: CmsNode[]): MotionItem[] => nodes.flatMap(n => (n.motion ?? []).map(motion => ({ sel: `.n-${n.id}`, motion })))
/** Da tenere nascosti finché GSAP non è pronto, altrimenti si vedrebbero comparire e sparire. */
export const hiddenBefore = (items: MotionItem[]) => items.filter(({ motion: m }) => ['load', 'scroll'].includes(m.trigger) && modeOf(m) !== 'to' && !m.devices).map(({ sel, motion: m }) => m.on ? `.n-${m.on}` : m.part ? `${sel} ${partTail(m.part).replace(/"/g, "'")}` : sel).filter(s => /^\.[\w-]+( (\[data-field[$^]?='[\w.-]*'\]){1,2})?$/.test(s))

/** Avvia le interazioni e restituisce la funzione che rimette tutto com'era. */
export async function runMotions(items: MotionItem[], o: { split: boolean; preview?: boolean; alive?: () => boolean }): Promise<() => void> {
  const wide = matchMedia('(min-width: 992px)').matches
  items = items.filter(({ motion: m }) => !m.devices || (m.devices === 'desktop') === wide)
  if (!items.length) return () => {}
  if (!o.preview && matchMedia('(prefers-reduced-motion: reduce)').matches) return () => {}
  const splits = ['words', 'lines', 'chars'], custom = items.some(i => [i.motion, ...(i.motion.steps ?? [])].some(x => isCurve(x.ease)))
  const [{ gsap }, { ScrollTrigger }, S, C] = await Promise.all([
    import('gsap'), import('gsap/ScrollTrigger'),
    o.split && items.some(i => splits.includes(i.motion.target)) ? import('gsap/SplitText') : null,
    custom ? import('gsap/CustomEase') : null,
  ])
  gsap.registerPlugin(ScrollTrigger)
  if (S) { gsap.registerPlugin(S.SplitText); await document.fonts?.ready }
  if (C) gsap.registerPlugin(C.CustomEase)
  // se nel frattempo la pagina è cambiata non si parte: due avvii insieme leggerebbero valori già animati
  if (o.alive && !o.alive()) return () => {}
  const ease = (e: string) => C && isCurve(e) ? C.CustomEase.create('', e) : e
  const off: (() => void)[] = []
  const listen = (t: EventTarget, e: string, f: (e: any) => void) => { t.addEventListener(e, f); off.push(() => t.removeEventListener(e, f)) }

  const ctx = gsap.context(() => {
    for (const { sel, motion: m } of items) document.querySelectorAll<HTMLElement>(sel).forEach(host => units(host, m).forEach(({ el, box }) => {
      let targets: any = box
      if (m.target === 'children') targets = box.flatMap(b => Array.from(b.children).flatMap(c => b.children.length === 1 && c.children.length > 1 ? Array.from(c.children) : [c]))
      if (S && splits.includes(m.target)) {
        const st = S.SplitText.create(box, m.target === 'lines' ? { type: 'lines', mask: 'lines' } : m.target === 'chars' ? { type: 'words,chars' } : { type: 'words' })
        targets = m.target === 'lines' ? st.lines : m.target === 'chars' ? st.chars : st.words
        off.push(() => st.revert())
      }
      if (m.trigger === 'mouse') {
        if (o.preview) { gsap.timeline().to(targets, { ...m.vars, duration: 0.5 }).to(targets, { ...neutral(m.vars), duration: 0.5 }); return }
        if (!matchMedia('(hover:hover)').matches) return
        const { transformPerspective, ...v } = m.vars
        if (transformPerspective) gsap.set(targets, { transformPerspective })
        const go = Object.entries(v).filter(([, n]) => typeof n === 'number').map(([k, n]) => ({ k, n: n as number, to: gsap.quickTo(targets, k, { duration: m.duration, ease: 'power3.out' }) }))
        listen(el, 'mousemove', (e: MouseEvent) => {
          const r = el.getBoundingClientRect(), nx = ((e.clientX - r.left) / r.width - 0.5) * 2, ny = ((e.clientY - r.top) / r.height - 0.5) * 2
          go.forEach(g => g.to((g.k === 'rotateX' ? -ny : ['x', 'xPercent', 'rotateY', 'rotate', 'skewX'].includes(g.k) ? nx : ny) * g.n))
        })
        listen(el, 'mouseleave', () => go.forEach(g => g.to(0)))
        return
      }
      const byEvent = ['hover', 'click', 'event'].includes(m.trigger), mode = modeOf(m)
      const scroll = !o.preview && (m.trigger === 'scroll' || m.trigger === 'scrub') ? {
        trigger: el, pin: m.pin || undefined,
        // ricalcolare le misure a ogni ridimensionamento riporterebbe in vista chi in una cascata parte dopo
        invalidateOnRefresh: m.trigger === 'scrub' && m.target === 'self' && box.length < 2,
        ...(m.trigger === 'scrub' ? { start: m.start || 'top bottom', end: m.end || 'center center', scrub: m.scrub || true }
          : { start: m.start || 'top 88%', ...(m.end ? { end: m.end } : {}), ...(m.replay ? { toggleActions: 'restart none none reset' } : { once: true }) }),
      } : undefined
      // se il codice del sito anima già questo elemento vince lo studio: due entrate insieme si falsano i valori e può restare invisibile
      const own: Element[] = [...new Set<Element>([...box, ...(Array.isArray(targets) ? targets : [])])]
      const clear = (mine: gsap.core.Animation[]) => own.forEach(e => gsap.getTweensOf(e).filter(x => !mine.includes(x)).forEach(x => { const p = Object.keys(x.vars).filter(k => k in MOVES); x.kill(e); if (!mine.length && p.length) gsap.set(e, { clearProps: p.map(k => MOVES[k]).join(',') }) }))
      const alone = !o.preview && !byEvent && mode !== 'to'
      if (alone) clear([])
      const tl = gsap.timeline({ paused: byEvent && !o.preview, delay: m.delay, repeat: o.preview && m.repeat === -1 ? 1 : m.repeat || 0, yoyo: m.yoyo, repeatDelay: m.repeatDelay || 0, scrollTrigger: scroll as any })
      const t: gsap.TweenVars = { duration: m.duration, ease: ease(m.ease), stagger: m.target === 'self' && box.length < 2 ? 0 : { each: m.stagger, from: m.staggerFrom || 'start' } }
      const all = [m.vars, m.to ?? {}, ...(m.steps ?? []).map(s => s.vars)]
      // punto d'arrivo esplicito per le proprietà che partono da "none"
      if (all.some(v => 'clipPath' in v)) gsap.set(targets, { clipPath: 'inset(0% 0% 0% 0%)' })
      if (all.some(v => 'filter' in v)) gsap.set(targets, { filter: 'blur(0px)' })
      // anche chi parte dopo, in una cascata, deve stare già al punto di partenza: altrimenti si vede, sparisce e poi entra
      if (mode === 'from') tl.from(targets, { immediateRender: true, lazy: false, ...m.vars, ...t, ...(m.trigger === 'scrub' || m.steps?.length || m.replay ? {} : { clearProps: 'clipPath,filter,willChange' }) })
      else if (mode === 'fromTo') tl.fromTo(targets, { ...m.vars }, { ...m.to, ...t, immediateRender: true, lazy: false })
      else tl.to(targets, { ...m.vars, ...t })
      for (const s of m.steps ?? []) tl.to(targets, { ...s.vars, duration: s.duration, ease: ease(s.ease), stagger: t.stagger }, s.gap ? `>${s.gap}` : '>')
      // il codice può partire anche dopo: si guarda per i primi secondi
      if (alone) { const mine = tl.getChildren(true, true, false), until = gsap.ticker.time + 5, look = () => { if (gsap.ticker.time > until) return gsap.ticker.remove(look); clear(mine) }; gsap.ticker.add(look); off.push(() => gsap.ticker.remove(look)) }
      if (o.preview) { if (byEvent) tl.yoyo(true).repeat(1).repeatDelay(0.35); return }
      if (m.trigger === 'hover') { listen(el, 'mouseenter', () => tl.play()); listen(el, 'mouseleave', () => tl.reverse()); listen(el, 'focusin', () => tl.play()); listen(el, 'focusout', () => tl.reverse()) }
      if (m.trigger === 'click') { let open = false; listen(el, 'click', () => { if (m.action === 'restart') tl.restart(); else { open = !open; open ? tl.play() : tl.reverse() } }) }
      if (m.trigger === 'event' && m.event) listen(window, m.event, () => tl.restart(true))
    }))
  })
  return () => { off.forEach(f => f()); ctx.revert() }
}
const MOVES: Record<string, string> = { opacity: 'opacity', autoAlpha: 'opacity,visibility', filter: 'filter', clipPath: 'clipPath', ...Object.fromEntries(['x', 'y', 'z', 'xPercent', 'yPercent', 'scale', 'scaleX', 'scaleY', 'rotate', 'rotation', 'rotateX', 'rotateY', 'rotationX', 'rotationY', 'skewX', 'skewY'].map(k => [k, 'transform'])) }
/** Chi fa partire l'animazione e cosa si muove. Una parte ripetuta (i nomi di un elenco) col mouse reagisce una voce alla volta, altrimenti tutta insieme. */
function units(host: HTMLElement, m: Motion): { el: HTMLElement; box: HTMLElement[] }[] {
  if (m.on) { const b = document.querySelector<HTMLElement>(`.n-${CSS.escape(m.on)}`); return b ? [{ el: host, box: [b] }] : [] }
  if (!m.part) return [{ el: host, box: [host] }]
  const l = [...host.querySelectorAll<HTMLElement>(partTail(m.part))]
  return ['hover', 'click', 'mouse'].includes(m.trigger) ? l.map(e => ({ el: e, box: [e] })) : l.length ? [{ el: l[0], box: l }] : []
}
/** "0.16,1,0.3,1": una curva di Bézier come nei CSS. */
const isCurve = (e: string) => /^-?[\d.]+(\s*,\s*-?[\d.]+){3}$/.test(e)
const neutral = (v: Vars): Vars => Object.fromEntries(Object.keys(v).map(k => [k, k === 'opacity' || k.startsWith('scale') ? 1 : k === 'transformPerspective' ? v[k] : 0]))
