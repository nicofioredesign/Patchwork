/** Testo formattato salvato come testo semplice, leggibile anche da un'AI e senza HTML:
 *  **grassetto**  *corsivo*  [link](/pagina)  [testo]{b i u s c=--accento h=--luce f=--font w=600 z=1.2em a=/pagina} */
export interface Marks { b?: 1; i?: 1; u?: 1; s?: 1; /** link */ a?: string; /** colore */ c?: string; /** evidenziatore */ h?: string; /** font */ f?: string; /** peso */ w?: string; /** corpo */ z?: string; /** spaziatura */ l?: string }
export interface Run { t: string; m: Marks }

const FLAGS = ['b', 'i', 'u', 's'] as const, VALUES = ['a', 'c', 'h', 'f', 'w', 'z', 'l'] as const
export const STYLE_MARKS = ['u', 's', 'c', 'h', 'f', 'w', 'z', 'l'] as const
const okValue = (v: string) => /^[^\s{}<>;"\\]+$/.test(v)

const key = (m: Marks) => [...FLAGS, ...VALUES].map(k => m[k] ?? '').join('|')
export function tidy(runs: Run[]): Run[] {
  const out: Run[] = []
  for (const r of runs) { if (!r.t) continue; const p = out.at(-1); if (p && key(p.m) === key(r.m)) p.t += r.t; else out.push({ t: r.t, m: { ...r.m } }) }
  return out
}

/** depth limita l'annidamento: un testo fatto di sole parentesi non deve bloccare la pagina. */
function closing(s: string, from: number, end: string, depth = 0): number {
  if (depth > 12) return -1
  for (let i = from; i < s.length; i++) {
    if (s[i] === '\\') { i++; continue }
    if (end === ']' && s[i] === '[') { const j = closing(s, i + 1, ']', depth + 1); if (j < 0) return -1; i = j; continue }
    if (end === '*' && s.startsWith('**', i)) { const j = closing(s, i + 2, '**', depth + 1); if (j < 0) return -1; i = j + 1; continue }
    if (s.startsWith(end, i)) return i
  }
  return -1
}
export function parseRich(s: string, m: Marks = {}): Run[] {
  const out: Run[] = []; let buf = ''
  const flush = () => { if (buf) out.push({ t: buf, m }); buf = '' }
  for (let i = 0; i < s.length; i++) {
    const c = s[i]
    if (c === '\\' && /[\\*[\]]/.test(s[i + 1] ?? '')) { buf += s[++i]; continue }
    if (c === '*') {
      const two = s[i + 1] === '*', end = closing(s, i + (two ? 2 : 1), two ? '**' : '*'), inner = s.slice(i + (two ? 2 : 1), end)
      if (end > 0 && inner && (two || (!inner.includes('\n') && !/^\s|\s$/.test(inner)))) { flush(); out.push(...parseRich(inner, { ...m, [two ? 'b' : 'i']: 1 })); i = end + (two ? 1 : 0); continue }
    }
    if (c === '[') {
      const end = closing(s, i + 1, ']'), rest = end > 0 ? s.slice(end + 1) : ''
      const link = rest.match(/^\(([^)\s]+)\)/), brace = rest.match(/^\{([^{}\n]*)\}/)
      if (link || brace) {
        const add: Marks = {}
        if (link) add.a = link[1]
        else for (const p of brace![1].split(/\s+/)) { const [k, ...v] = p.split('='); if ((FLAGS as readonly string[]).includes(k) && !v.length) add[k as 'b'] = 1; else if ((VALUES as readonly string[]).includes(k) && okValue(v.join('='))) add[k as 'a'] = v.join('=') }
        flush(); out.push(...parseRich(s.slice(i + 1, end), { ...m, ...add })); i = end + (link ?? brace)![0].length; continue
      }
    }
    buf += c
  }
  flush()
  return tidy(out)
}

const esc = (t: string) => t.replace(/[\\*[\]]/g, '\\$&')
export function serializeRich(input: Run[]): string {
  const runs = tidy(input), want = JSON.stringify(runs.map(r => [r.t, key(r.m)]))
  const write = (level: number) => runs.map(({ t, m }) => {
    const on = [...FLAGS, ...VALUES].filter(k => m[k]), x = level === 0 ? t : esc(t)
    if (!on.length) return x
    if (level < 2 && on.length === 1 && on[0] === 'b') return `**${x}**`
    if (level < 2 && on.length === 1 && on[0] === 'i' && !t.includes('\n')) return `*${x}*`
    if (on.length === 1 && on[0] === 'a' && !/[)\s]/.test(m.a!)) return `[${x}](${m.a})`
    return `[${x}]{${on.map(k => m[k] === 1 ? k : `${k}=${m[k]}`).join(' ')}}`
  }).join('')
  // la forma più pulita che, riletta, dà esattamente lo stesso testo
  for (const l of [0, 1, 2]) { const s = write(l); if (JSON.stringify(parseRich(s).map(r => [r.t, key(r.m)])) === want) return s }
  return write(2)
}

export function mark(runs: Run[], from: number, to: number, set: Partial<Record<keyof Marks, string | 1 | null>>): Run[] {
  const out: Run[] = []; let at = 0
  for (const r of runs) {
    const a = Math.max(from - at, 0), b = Math.min(to - at, r.t.length); at += r.t.length
    if (b <= a) { out.push(r); continue }
    const m: Marks = { ...r.m }
    for (const [k, v] of Object.entries(set)) if (v === null || v === '') delete m[k as 'b']; else (m as any)[k] = v
    out.push({ t: r.t.slice(0, a), m: r.m }, { t: r.t.slice(a, b), m }, { t: r.t.slice(b), m: r.m })
  }
  return tidy(out)
}
/** Le formattazioni comuni a tutta la selezione. */
export function marksIn(runs: Run[], from: number, to: number): Marks {
  let at = 0, r: Marks | null = null
  for (const x of runs) { const s = at, e = at += x.t.length; if (e <= from || s >= to) continue; if (!r) r = { ...x.m }; else for (const k of Object.keys(r) as (keyof Marks)[]) if (r[k] !== x.m[k]) delete r[k] }
  return r ?? {}
}
export const plain = (s: string) => parseRich(s).map(r => r.t).join('')
export const hasMarkup = (s: string) => /[*\\]|\]\(|\]\{/.test(s)
export const markValue = (v: string) => v.startsWith('--') ? `var(${v})` : v
