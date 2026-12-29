'use client'
import { useEffect, useRef, useState, type ComponentProps } from 'react'

/** Video muto in loop. Chi ha "riduci movimento" nel sistema lo trova fermo, con i comandi per farlo partire. Per tutti gli altri non cambia nulla. */
export function Loop({ children, ...p }: ComponentProps<'video'>) {
  const ref = useRef<HTMLVideoElement>(null), [calm, set] = useState(false)
  useEffect(() => { if (matchMedia('(prefers-reduced-motion: reduce)').matches) { const v = ref.current!; v.autoplay = false; v.pause(); set(true) } }, [])
  return <video ref={ref} {...p} {...({ loading: 'lazy' } as object)} autoPlay={!calm} controls={calm} muted loop playsInline preload="metadata">{children}</video>
}
