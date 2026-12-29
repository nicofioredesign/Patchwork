'use client'
import { useEffect } from 'react'
import { usePathname } from 'next/navigation'
import { collect } from './collect.ts'
import { choice, choose, visitor } from './consent.ts'

/** Statistiche del sito. always = somme senza riconoscere nessuno; detail = anche le visite, solo per chi ha detto sì. */
export function Stats({ page, secs, always, detail }: { page: string; secs: string[]; always: boolean; detail: boolean }) {
  const path = usePathname()
  useEffect(() => {
    let stop: (() => void) | null = null
    const nav = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined, host = (() => { try { return new URL(document.referrer).hostname } catch { return '' } })()
    // arrivo da fuori: la prima pagina, non una ricarica e non un passaggio interno
    const w = window as { __cmsSeen?: boolean }, ref = w.__cmsSeen || nav?.type === 'reload' || nav?.type === 'back_forward' || host === location.hostname ? '' : host || 'diretto'; w.__cmsSeen = true
    let who: ReturnType<typeof visitor> = null
    const go = () => { const yes = !!choice()?.stats; if (yes && detail && !who) who = visitor(page); if (!yes) who = null; if (!stop && (always || yes)) stop = collect(page, secs, { ref }, () => who) }
    // chi usa un altro servizio per il consenso: dispatchEvent(new CustomEvent('cms-consent', { detail: { stats: true, ads: false } }))
    const other = (e: Event) => { const d = (e as CustomEvent).detail; if (d) choose({ stats: d.stats === true, ads: d.ads === true }, false) }
    go(); addEventListener('cms-consenso', go); addEventListener('cms-consent', other)
    return () => { removeEventListener('cms-consenso', go); removeEventListener('cms-consent', other); stop?.() }
  }, [path, page])
  return null
}
