import type { CSSProperties, ReactNode } from 'react'
import { cssValue } from '../core/css.ts'
import { hasMarkup, markValue, parseRich, type Marks } from '../core/rich.ts'

const safe = (h: string) => /^(https?:\/\/|mailto:|tel:|\/|#)/i.test(h) ? h : '#'
/** L'evidenziatore è alto quanto la riga e poggia sotto le lettere: con un'interlinea stretta lo sfondo pieno coprirebbe le lettere della riga sopra. */
export const glow = (h: string) => { const c = cssValue(markValue(h)); return { backgroundImage: `linear-gradient(${c},${c})`, backgroundSize: '100% 1lh', backgroundPosition: '0 100%', backgroundRepeat: 'no-repeat' } }
export const markStyle = (m: Marks): CSSProperties => ({
  ...(m.b ? { fontWeight: 700 } : {}), ...(m.w ? { fontWeight: cssValue(m.w) } : {}), ...(m.i ? { fontStyle: 'italic' } : {}),
  ...(m.u || m.s ? { textDecoration: [m.u && 'underline', m.s && 'line-through'].filter(Boolean).join(' ') } : {}),
  ...(m.c ? { color: cssValue(markValue(m.c)) } : {}), ...(m.h ? { ...glow(m.h), boxDecorationBreak: 'clone', WebkitBoxDecorationBreak: 'clone' } : {}),
  ...(m.f ? { fontFamily: cssValue(markValue(m.f)) } : {}), ...(m.z ? { fontSize: cssValue(m.z) } : {}), ...(m.l ? { letterSpacing: cssValue(m.l) } : {}),
})
/** Da testo formattato a elementi React. Non passa mai da HTML: non può iniettare codice. */
export function rich(t: unknown = '', resolve: (h: string) => string = safe): ReactNode {
  const s = String(t ?? '')
  if (!hasMarkup(s)) return s
  const out: ReactNode[] = [], runs = parseRich(s)
  for (let i = 0; i < runs.length; i++) {
    const href = runs[i].m.a, group: ReactNode[] = []
    let j = i
    for (; j < runs.length && runs[j].m.a === href; j++) {
      const { t, m } = runs[j], { b, i: it, w, ...rest } = m
      let el: ReactNode = t
      if (it) el = <em>{el}</em>
      if (b) el = <strong>{el}</strong>
      const st = markStyle({ ...rest, ...(w ? { w } : {}) })
      group.push(<span key={j} style={Object.keys(st).length ? st : undefined}>{el}</span>)
    }
    out.push(href ? <a key={i} href={safe(resolve(href))}>{group}</a> : <span key={i}>{group}</span>)
    i = j - 1
  }
  return out
}
