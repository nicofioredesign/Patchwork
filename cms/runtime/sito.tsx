'use client'
import { createContext, Fragment, useContext, useEffect, useMemo, useSyncExternalStore, type ReactNode } from 'react'
import { usePathname as nextPathname, useRouter as nextRouter } from 'next/navigation'
import { dato, fotoIn } from '../core/forma.ts'

/** Per i siti importati interi: i testi, le foto e gli elenchi dello studio arrivano a tutti i componenti, a qualunque profondità. */
type V = Record<string, any>
const Contesto = createContext<V>({})
export const useValori = () => useContext(Contesto)

/** Un dato che non è cambiato resta lo stesso oggetto: gli effetti e le scene 3D non ripartono a ogni modifica. */
const last = new WeakMap<object, Map<string, { j: string; r: any }>>()
export function cmsDato(v: V, key: string, o: any): any {
  if (!o || typeof o !== 'object') return dato(v, key, o)
  const mem = last.get(o) ?? new Map(); last.set(o, mem)
  const j = JSON.stringify(fotoIn(o) || Array.isArray(o) || v[key] !== undefined ? v[key] : Object.entries(v).filter(([k]) => k.startsWith(key + '_'))) ?? '', hit = mem.get(key); if (hit?.j === j) return hit.r
  const r = dato(v, key, o); mem.set(key, { j, r }); return r
}
export const cmsAlt = (v: V, key: string, o: string) => v[key]?.alt ?? o
/** Una foto che nel codice è solo un indirizzo: vale il testo scritto nello studio, altrimenti quello del codice. */
export const cmsFoto = (v: V, src: any, o?: any) => { const u = typeof src === 'string' ? src : src?.src; return typeof u === 'string' && v.$alt && Object.hasOwn(v.$alt, u) ? v.$alt[u] : o }
/** Tutto ciò che un file calcola dai suoi dati, rifatto solo quando i dati cambiano. */
export function cmsInsieme<T>(f: (v: V) => T): (v: V) => T { const mem = new WeakMap<V, T>(); return v => { let r = mem.get(v); if (!r) { r = f(v); mem.set(v, r) } return r } }

/** Quante voci e quali foto: se cambiano, la sezione riparte da capo, perché di solito il codice le legge una volta sola. */
const ossa = (v: any): any => Array.isArray(v) ? v.map(ossa) : v && typeof v === 'object' ? v.src ?? Object.values(v).map(ossa).filter(x => x !== 0) : 0
/** Le foto che nascono da file troppo grandi per essere riscritti, o da codice che le crea da solo: se restano senza testo, lo prendono dallo studio. */
function useAlt(m?: Record<string, string>) {
  useEffect(() => {
    if (!m) return
    const messi = new WeakMap<HTMLImageElement, string>(), di = (im: HTMLImageElement) => { const s = im.getAttribute('src') ?? '', u = s.match(/[?&]url=([^&]+)/); if (u) try { return decodeURIComponent(u[1]) } catch { return s } return s.startsWith(location.origin + '/') ? s.slice(location.origin.length) : s }
    const fai = (im: HTMLImageElement) => { const ora = im.getAttribute('alt'); if (ora && messi.get(im) !== ora) return; const t = m[di(im)] ?? ''; if (t !== (ora ?? '')) { im.alt = t; messi.set(im, t) } }
    const cerca = (n: Node) => { if (n instanceof HTMLImageElement) fai(n); else if (n instanceof Element) n.querySelectorAll('img').forEach(fai) }
    cerca(document.body); const o = new MutationObserver(l => { for (const x of l) if (x.type === 'attributes') cerca(x.target); else x.addedNodes.forEach(cerca) }); o.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['src'] })
    return () => o.disconnect()
  }, [m])
}
function Porta({ v, children }: { v: V; children: ReactNode }) {
  const j = JSON.stringify(v), same = useMemo(() => v, [j]) // eslint-disable-line react-hooks/exhaustive-deps
  useAlt(same.$alt)
  return <Contesto.Provider value={same}>{children}</Contesto.Provider>
}
/** Una pagina, o un suo pezzo, che usa ancora tutto il codice del sito. */
export function Blocco({ v, edit, children }: { v: V; edit?: boolean; children: ReactNode }) { return <Porta v={v}><Fragment key={edit ? JSON.stringify(ossa(v)) : 'sito'}>{children}</Fragment></Porta> }

/* ---------- dentro lo studio ---------- */
interface Canvas { v: V; path: string; go: (href: string) => void }
let canvas: Canvas | null = null; const ears = new Set<() => void>(), sub = (f: () => void) => { ears.add(f); return () => { ears.delete(f) } }
/** Lo chiama il canvas: menu e piè di pagina, che stanno nel layout, vedono la bozza e la pagina aperta. */
export function mostra(c: Canvas | null) { canvas = c; ears.forEach(f => f()) }
const useCanvas = () => useSyncExternalStore(sub, () => canvas, () => null)
export function Guscio({ v, children }: { v: V; children: ReactNode }) { return <Porta v={useCanvas()?.v ?? v}>{children}</Porta> }
export function usePathname(): string { const real = nextPathname(); return useCanvas()?.path ?? real }
export function useRouter() {
  const r = nextRouter(), c = useCanvas(), on = !!c
  return useMemo(() => on ? { ...r, push: (h: string) => canvas?.go(h), replace: (h: string) => canvas?.go(h), prefetch: () => {} } : r, [r, on])
}
