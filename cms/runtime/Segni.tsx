'use client'
import { useLayoutEffect } from 'react'
import { segna, type Voce } from './segna.ts'
/** Nella pagina pubblica: segna i testi delle sezioni importate intere a cui nello studio è stato dato uno stile o un'interazione. Senza, non c'è. */
export function Segni({ voci }: { voci: Voce[] }) {
  useLayoutEffect(() => { let t = 0; segna(voci); const m = new MutationObserver(() => { t ||= requestAnimationFrame(() => { t = 0; segna(voci) }) }); m.observe(document.body, { childList: true, characterData: true, subtree: true }); return () => { m.disconnect(); cancelAnimationFrame(t) } }, [voci])
  return null
}
