import { useEffect, useRef, type ReactNode } from 'react'

/** Schede: un solo punto di sosta col Tab, poi frecce, Home e Fine. Il pannello è di chi le usa, con {...panelOf(…)}. */
export function Tabs<T extends string>({ id, label, value, onChange, list }: { id: string; label: string; value: T; onChange: (v: T) => void; list: readonly (readonly [T, ReactNode])[] }) {
  const box = useRef<HTMLDivElement>(null)
  return <div className="tabs" role="tablist" aria-label={label} ref={box} onKeyDown={e => {
    const i = list.findIndex(([v]) => v === value), n = list.length, to = { ArrowRight: (i + 1) % n, ArrowLeft: (i + n - 1) % n, Home: 0, End: n - 1 }[e.key]
    if (to === undefined || e.metaKey || e.ctrlKey || e.altKey) return
    e.preventDefault(); onChange(list[to][0]); (box.current!.children[to] as HTMLElement).focus()
  }}>{list.map(([v, l]) => <button key={v} type="button" role="tab" id={`${id}-${v}`} aria-selected={v === value} tabIndex={v === value ? 0 : -1} onClick={() => onChange(v)}>{l}</button>)}</div>
}
export const panelOf = (id: string, value: string) => ({ role: 'tabpanel', 'aria-labelledby': `${id}-${value}` }) as const

/** Alberi: col Tab si entra una volta sola, sulla riga scelta. Su e giù cambiano riga, destra e sinistra aprono, chiudono e salgono di livello. */
export function useTree() {
  const box = useRef<HTMLDivElement>(null), at = useRef<HTMLElement | null>(null)
  const rows = () => [...box.current?.querySelectorAll<HTMLElement>('[role=treeitem]') ?? []], main = (r?: HTMLElement) => r?.querySelector<HTMLButtonElement>('.grow')
  const mark = () => {
    const l = rows(), now = (at.current && l.includes(at.current) && at.current) || l.find(r => r.getAttribute('aria-selected') === 'true') || l[0]
    for (const r of l) for (const b of r.querySelectorAll<HTMLElement>('button')) b.tabIndex = r === now && !b.matches('.tw') ? 0 : -1
  }
  useEffect(() => { if (!box.current?.contains(document.activeElement)) at.current = null; mark() })
  return {
    ref: box, role: 'tree' as const,
    onFocus: (e: React.FocusEvent) => { const r = (e.target as HTMLElement).closest<HTMLElement>('[role=treeitem]'); if (r) { at.current = r; mark() } },
    onKeyDown: (e: React.KeyboardEvent) => {
      const row = (e.target as HTMLElement).closest<HTMLElement>('[role=treeitem]'); if (!row || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return
      const l = rows().filter(r => !main(r)?.disabled || r === row), i = l.indexOf(row), level = (r: HTMLElement) => Number(r.getAttribute('aria-level')), open = row.getAttribute('aria-expanded'), twist = () => row.querySelector<HTMLButtonElement>('button.tw')?.click()
      const go = (r?: HTMLElement) => main(r)?.focus()
      if (e.key === 'ArrowDown') go(l[i + 1]); else if (e.key === 'ArrowUp') go(l[i - 1]); else if (e.key === 'Home') go(l[0]); else if (e.key === 'End') go(l.at(-1))
      else if (e.key === 'ArrowRight') open === 'false' ? twist() : open === 'true' && go(l[i + 1])
      else if (e.key === 'ArrowLeft') open === 'true' ? twist() : go(l.slice(0, i).reverse().find(r => level(r) < level(row)))
      else return
      e.preventDefault(); e.stopPropagation()
    },
  }
}

/** Finestra piccola: prende il focus quando si apre, si chiude con Esc e lo restituisce a chi l'ha aperta. */
export function useDialog(close: () => void) {
  const box = useRef<HTMLDivElement>(null), end = useRef(close); end.current = close
  useEffect(() => {
    const from = document.activeElement as HTMLElement | null, el = box.current; el?.focus()
    return () => { if (!document.activeElement || document.activeElement === document.body || el?.contains(document.activeElement)) from?.focus() }
  }, [])
  return { ref: box, role: 'dialog' as const, tabIndex: -1, style: { outline: 'none' }, onKeyDown: (e: React.KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); end.current() } } }
}
