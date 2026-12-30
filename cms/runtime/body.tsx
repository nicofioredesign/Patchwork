import type { ReactNode } from 'react'
import { plain } from '../core/rich.ts'
import { rich } from './rich.tsx'

const src = (u: string) => /^(https?:\/\/|\/(?!\/)|data:image\/|uploads\/)/i.test(u) ? u : ''
/** Testo lungo: una scrittura semplice, leggibile anche da un'AI. Diventa elementi React, mai HTML. */
export function body(text: unknown, resolve: (h: string) => string, img?: (u: string) => Record<string, any>): ReactNode {
  const out: ReactNode[] = [], r = (t: string) => rich(t, resolve)
  for (const [i, raw] of String(text ?? '').replace(/\r/g, '').split(/\n{2,}/).entries()) {
    const b = raw.replace(/^\n+|\n+$/g, ''); if (!b.trim()) continue
    const lines = b.split('\n'), pic = b.match(/^!\[([^\]]*)\]\(([^)\s]+)\)$/), h = b.match(/^(#{2,4}) ([^\n]+)\n?([\s\S]*)$/)
    if (pic) out.push(src(pic[2]) ? <figure key={i}><img src={src(pic[2])} loading="lazy" {...img?.(pic[2])} alt={pic[1] || img?.(pic[2])?.alt || ''} /></figure> : null)
    else if (h) { const H = `h${h[1].length}` as 'h2'; out.push(<H key={i}>{r(h[2])}</H>); if (h[3].trim()) out.push(<p key={`${i}p`}>{r(h[3])}</p>) }
    else if (/^---+$/.test(b)) out.push(<hr key={i} />)
    else if (lines.every(l => /^[-•] /.test(l))) out.push(<ul key={i}>{lines.map((l, n) => <li key={n}>{r(l.slice(2))}</li>)}</ul>)
    else if (lines.every(l => /^\d+[.)] /.test(l))) out.push(<ol key={i}>{lines.map((l, n) => <li key={n}>{r(l.replace(/^\d+[.)] /, ''))}</li>)}</ol>)
    else if (lines.every(l => l.startsWith('>'))) out.push(<blockquote key={i}>{r(lines.map(l => l.replace(/^> ?/, '')).join('\n'))}</blockquote>)
    else out.push(<p key={i} style={lines.length > 1 ? { whiteSpace: 'pre-line' } : undefined}>{r(b)}</p>)
  }
  return out
}
export const bodyText = (t: string) => plain(t.replace(/^#{2,4} |^> ?|^[-•] |^\d+[.)] /gm, '').replace(/!\[[^\]]*\]\([^)]*\)/g, ''))
