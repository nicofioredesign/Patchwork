'use client'
import { useEffect } from 'react'
import { HIDE_ID, runMotions, type MotionItem } from './motion-engine.ts'

export function MotionRunner({ items, split }: { items: MotionItem[]; split: boolean }) {
  const key = JSON.stringify(items) + split
  useEffect(() => {
    let stop: (() => void) | undefined, dead = false
    const show = () => document.getElementById(HIDE_ID)?.remove()
    runMotions(items, { split, alive: () => !dead }).then(s => { if (dead) return s(); stop = s; show() }, show)
    return () => { dead = true; stop?.() }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])
  return null
}
