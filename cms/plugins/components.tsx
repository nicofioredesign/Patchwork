'use client'
import { useEffect, useRef } from 'react'
import { useEditing } from '../runtime/editing.tsx'

const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches

export function SmoothScroll({ lerp = 0.1 }: { lerp?: number }) {
  useEffect(() => {
    if (calm()) return
    let off = () => {}, dead = false
    Promise.all([import('lenis'), import('gsap'), import('gsap/ScrollTrigger')]).then(([{ default: Lenis }, { gsap }, { ScrollTrigger }]) => {
      if (dead) return
      gsap.registerPlugin(ScrollTrigger)
      const l = new Lenis({ lerp: Number(lerp) || 0.1, anchors: true })
      const tick = (t: number) => l.raf(t * 1000)
      l.on('scroll', ScrollTrigger.update); gsap.ticker.add(tick); gsap.ticker.lagSmoothing(0)
      off = () => { gsap.ticker.remove(tick); l.destroy() }
    })
    return () => { dead = true; off() }
  }, [lerp])
  return null
}

export function GoogleFonts({ families = '' }: { families?: string }) {
  const list = families.split(',').map(f => f.trim()).filter(Boolean).map(f => { const [n, w] = f.split(':'); return `family=${encodeURIComponent(n).replace(/%20/g, '+')}${/^[\d;]+$/.test(w ?? '') ? `:wght@${w}` : ''}` })
  return list.length ? <link rel="stylesheet" href={`https://fonts.googleapis.com/css2?${list.join('&')}&display=swap`} /> : null
}

export function Marquee({ text, speed = 80 }: { text: string; speed?: number }) {
  const ref = useRef<HTMLDivElement>(null), editing = useEditing()
  useEffect(() => {
    if (editing || calm()) return
    let off = () => {}, dead = false
    import('gsap').then(({ gsap }) => {
      const track = ref.current; if (dead || !track) return
      const w = (track.firstElementChild as HTMLElement).offsetWidth
      const t = gsap.to(track, { x: -w, duration: w / Math.max(10, Number(speed) || 80), ease: 'none', repeat: -1 })
      off = () => { t.kill(); gsap.set(track, { clearProps: 'all' }) }
    })
    return () => { dead = true; off() }
  }, [text, speed, editing])
  const n = Math.min(20, Math.max(3, Math.ceil(140 / Math.max(4, text.length))))
  return <div style={{ overflow: 'hidden' }}><div ref={ref} style={{ display: 'flex', width: 'max-content' }}>
    {Array.from({ length: n + 1 }, (_, i) => <span key={i} aria-hidden={i > 0} data-field="text" style={{ paddingRight: '0.6em', whiteSpace: 'nowrap' }}>{text}</span>)}
  </div></div>
}

export function Counter({ value, suffix }: { value: number; suffix: string }) {
  const ref = useRef<HTMLSpanElement>(null), editing = useEditing()
  const fmt = (v: number) => Math.round(v).toLocaleString('it-IT')
  useEffect(() => {
    if (editing || calm()) return
    let off = () => {}, dead = false
    Promise.all([import('gsap'), import('gsap/ScrollTrigger')]).then(([{ gsap }, { ScrollTrigger }]) => {
      const el = ref.current; if (dead || !el) return
      gsap.registerPlugin(ScrollTrigger)
      const o = { v: 0 }
      const t = gsap.to(o, { v: Number(value), duration: 1.6, ease: 'power3.out', scrollTrigger: { trigger: el, start: 'top 90%', once: true }, onUpdate: () => { el.textContent = fmt(o.v) } })
      off = () => { t.scrollTrigger?.kill(); t.kill() }
    })
    return () => { dead = true; off() }
  }, [value, editing])
  return <span style={{ fontVariantNumeric: 'tabular-nums' }}><span ref={ref}>{fmt(Number(value))}</span>{suffix}</span>
}
