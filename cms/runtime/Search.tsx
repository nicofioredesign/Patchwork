'use client'
import { useEffect, useId, useState } from 'react'

export interface Entry { title: string; url: string; text: string }
const flat = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
/** L'indice arriva già con la pagina: niente servizi esterni e niente richieste mentre si scrive. */
export function SearchBox({ index, placeholder, empty }: { index: Entry[]; placeholder: string; empty: string }) {
  const [q, setQ] = useState(''), id = useId(), words = flat(q).split(/\s+/).filter(w => w.length > 1)
  useEffect(() => { setQ(new URLSearchParams(location.search).get('q') ?? '') }, [])
  const hits = words.length ? index.map(e => { const t = flat(e.title), x = flat(e.text); return { e, n: words.every(w => t.includes(w) || x.includes(w)) ? words.filter(w => t.includes(w)).length * 3 + 1 : 0 } }).filter(h => h.n).sort((a, b) => b.n - a.n).slice(0, 30) : []
  const around = (t: string) => { const i = Math.max(0, flat(t).indexOf(words[0]) - 50); return (i ? '…' : '') + t.slice(i, i + 160).trim() + (t.length > i + 160 ? '…' : '') }
  return <form role="search" onSubmit={e => e.preventDefault()}>
    <input type="search" aria-label={placeholder} aria-controls={id} placeholder={placeholder} value={q} onChange={e => setQ(e.target.value)} />
    <div id={id} aria-live="polite">{words.length > 0 && !hits.length && <p>{empty}</p>}{hits.length > 0 && <ul>{hits.map(({ e }) => <li key={e.url}><a href={e.url}>{e.title}</a>{e.text && <p>{around(e.text)}</p>}</li>)}</ul>}</div>
  </form>
}
