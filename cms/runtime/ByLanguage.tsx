'use client'
import { usePathname } from 'next/navigation'
import { useEffect, type ReactNode } from 'react'

/** La pagina 404 non sa da che indirizzo arrivi: la lingua si sceglie nel browser. */
export function ByLanguage({ main, others }: { main: ReactNode; others: Record<string, ReactNode> }) {
  const code = usePathname().split('/')[1] ?? '', hit = Object.hasOwn(others, code)
  useEffect(() => { if (hit) document.documentElement.lang = code }, [hit, code])
  return hit ? others[code] : main
}
