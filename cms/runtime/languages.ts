'use client'
import { useEffect, useState } from 'react'

export interface Lang { code: string; name: string; href: string; current: boolean }
/** Per un menu delle lingue scritto a codice: legge quelle dichiarate nella pagina. Vuoto finché la pagina non è tradotta. */
export function useLanguages(): Lang[] {
  const [l, set] = useState<Lang[]>([])
  useEffect(() => { set([...document.querySelectorAll<HTMLLinkElement>('link[rel=alternate][hreflang]')].filter(x => x.hreflang !== 'x-default').map(x => { const u = new URL(x.href); return { code: x.hreflang, name: new Intl.DisplayNames([x.hreflang], { type: 'language' }).of(x.hreflang) ?? x.hreflang, href: u.pathname, current: u.pathname === location.pathname } })) }, [])
  return l
}
