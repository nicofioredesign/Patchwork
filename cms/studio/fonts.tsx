import { tr } from '../core/lingua.ts'
import { useEffect, useMemo, useRef, useState } from 'react'
import { ChevronDown, Search, Trash2, Upload } from 'lucide-react'
import type { FontFamily } from '../core/types.ts'
import { choiceOf, fontChoices, fontId, fontLink, familyOf, type FontChoice } from '../core/fonts.ts'
import { studio, useStudio } from './state.ts'

/** [famiglia, categoria, pesi ("100..900" se variabile, altrimenti "47" = 400 e 700), corsivo] */
type G = [string, 's' | 'r' | 'd' | 'h' | 'm', string, 0 | 1]
let catalog: Promise<G[]> | undefined
const load = () => catalog ??= import('./google-fonts.json').then(m => m.default as unknown as G[])
const CATS = { s: 'Senza grazie', r: 'Con grazie', d: 'Da titolo', h: 'A mano', m: 'Monospazio' } as const
const PICKS = ['Inter Tight', 'Instrument Sans', 'Instrument Serif', 'Bricolage Grotesque', 'Schibsted Grotesk', 'Hanken Grotesk', 'Familjen Grotesk', 'Funnel Display', 'Geist', 'Manrope', 'Onest', 'Figtree', 'DM Sans', 'Archivo', 'Syne', 'Unbounded', 'Anton', 'Fraunces', 'Newsreader', 'Playfair Display', 'Cormorant', 'EB Garamond', 'DM Serif Display', 'Gloock', 'JetBrains Mono', 'Space Mono']
const weightsOf = (w: string) => { if (!w.includes('..')) return [...w].map(n => +n * 100); const [a, b] = w.split('..').map(Number); return [100, 200, 300, 400, 500, 600, 700, 800, 900].filter(x => x >= a && x <= b) }

/** Misura il font vero e dice di quanto allargare Arial o Times finché non arriva: così, quando arriva, il testo non salta. */
export async function fitOf(category: FontFamily['category'], faces: NonNullable<FontFamily['faces']>): Promise<Pick<FontFamily, 'fit'>> {
  if (category === 'mono') return {}
  const l = faces.filter(x => x.style !== 'italic' && (!x.range || /U\+0000/i.test(x.range))), x = l.find(y => y.weight.includes(' ')) ?? l.find(y => y.weight === '400') ?? l[0]; if (!x) return {}
  const name = `misura-${Math.random().toString(36).slice(2)}`, face = new FontFace(name, `url("${x.url}")`)
  try {
    await face.load(); document.fonts.add(face)
    const c = document.createElement('canvas').getContext('2d')!, of = (n: string) => { c.font = `100px ${n}`; return c.measureText('La stanza cambia quando abbassi la luce, e ogni cosa trova il suo posto. ABCDEFGHILMNOPQRSTUVZ 0123456789') }
    const a = of(`"${name}"`), b = of(category === 'serif' ? '"Times New Roman"' : 'Arial'), s = a.width / b.width, r = (n: number) => Math.round(n * 10) / 10, fit: [number, number, number] = [r(s * 100), r(a.fontBoundingBoxAscent / s), r(a.fontBoundingBoxDescent / s)]
    return fit.every(n => n > 0 && n <= 400) ? { fit } : {}
  } catch { return {} } finally { document.fonts.delete(face) }
}

/** Copia i file del font nel sito: più veloce, e i visitatori non fanno richieste a Google (GDPR). */
async function install([family, cat, w, it]: G): Promise<FontFamily> {
  const f: FontFamily = { id: fontId(family), family, category: cat === 'r' ? 'serif' : cat === 'm' ? 'mono' : 'sans', weights: weightsOf(w), variable: w.includes('..'), italic: !!it }
  if (studio.api.demo) return f
  try {
    const css = await (await fetch(fontLink(f))).text(), want = [...css.matchAll(/\/\* (latin(?:-ext)?) \*\/\s*@font-face\s*\{([^}]+)\}/g)].map(m => { const g = (p: string) => m[2].match(new RegExp(`${p}:\\s*([^;]+)`))?.[1].trim() ?? ''; return { set: m[1], url: g('src').match(/url\(([^)]+)\)/)?.[1] ?? '', weight: g('font-weight'), style: g('font-style'), range: g('unicode-range') } }).filter(x => /^https:\/\/fonts\.gstatic\.com\//.test(x.url))
    if (!want.length) throw new Error('vuoto')
    const saved = new Map<string, Promise<string>>()
    const get = (x: (typeof want)[number]) => { if (!saved.has(x.url)) saved.set(x.url, (async () => { const b = await (await fetch(x.url)).blob(); return (await studio.api.upload(new File([b], `${f.id}-${x.weight.replace(/\s+/g, '-')}${x.style === 'italic' ? '-corsivo' : ''}-${x.set}.woff2`, { type: 'font/woff2' }))).url })()); return saved.get(x.url)! }
    const faces: NonNullable<FontFamily['faces']> = []
    for (let i = 0; i < want.length; i += 6) faces.push(...await Promise.all(want.slice(i, i + 6).map(async x => ({ url: await get(x), weight: x.weight, style: x.style, range: x.range }))))
    return { ...f, faces, ...await fitOf(f.category, faces) }
  } catch { studio.toast(`${family} si carica da Google: non sono riuscito a copiarlo nel sito.`); return f }
}

/** Il nome scritto nel suo carattere, scaricando solo le lettere che servono e solo quando si vede. */
function Sample({ family }: { family: string }) {
  const ref = useRef<HTMLSpanElement>(null), [on, setOn] = useState(false)
  useEffect(() => { const io = new IntersectionObserver(e => { if (e.some(x => x.isIntersecting)) { setOn(true); io.disconnect() } }, { rootMargin: '80px' }); io.observe(ref.current!); return () => io.disconnect() }, [])
  return <span ref={ref} style={on ? { fontFamily: `"${family}", system-ui` } : {}}>{on && <link rel="stylesheet" href={`https://fonts.googleapis.com/css2?family=${encodeURIComponent(family).replace(/%20/g, '+')}&text=${encodeURIComponent([...new Set(family)].join(''))}&display=swap`} />}{family}</span>
}

/** onPick riceve il valore CSS; raw = nome della famiglia per esteso, per le voci della palette. */
export function FontPicker({ value, ghost, onPick, raw, real, startOpen }: { /** solo font veri, niente ruoli */ real?: boolean; value: string; ghost?: string; onPick: (v: string) => void; raw?: boolean; startOpen?: boolean }) {
  const { doc } = useStudio(), [open, setOpen] = useState(!!startOpen), [q, setQ] = useState(''), [cat, setCat] = useState<G[1] | ''>(''), [all, setAll] = useState<G[]>([]), [busy, setBusy] = useState(''), [n, setN] = useState(40)
  const mine = fontChoices(doc!).filter(f => !(raw || real) || f.group !== 'Del sito'), cur = choiceOf(doc!, value || ghost || ''), family = cur?.family ?? familyOf(value || ghost || '')
  useEffect(() => { if (startOpen) setOpen(true) }, [startOpen])
  useEffect(() => { if (open && !all.length) load().then(setAll) }, [open])
  const term = q.trim().toLowerCase(), list = useMemo(() => {
    if (!term && !cat) return PICKS.map(p => all.find(a => a[0] === p)).filter(x => !!x)
    return all.filter(a => (!cat || a[1] === cat) && a[0].toLowerCase().includes(term)).sort((a, b) => Number(b[0].toLowerCase().startsWith(term)) - Number(a[0].toLowerCase().startsWith(term)))
  }, [all, term, cat])
  const take = (f: FontChoice) => { onPick(raw ? `"${f.family}", sans-serif` : f.value); setOpen(false) }
  const google = async (g: G) => {
    const id = fontId(g[0]); setBusy(g[0])
    if (!doc!.fonts?.some(f => f.id === id)) { const f = await install(g); if (!studio.run([{ op: 'font.add', font: f }])) return setBusy('') }
    setBusy(''); setOpen(false); onPick(raw ? `"${g[0]}", ${g[1] === 'r' ? 'serif' : g[1] === 'm' ? 'monospace' : 'sans-serif'}` : `var(--f-${id})`)
  }
  return <div className="fp"><button className="fp-b" aria-expanded={open} aria-label={`Font: ${family || 'Predefinito'}${!raw && cur?.group === 'Del sito' ? `, ${cur.label}` : ''}`} onClick={() => setOpen(!open)}><span style={{ fontFamily: `"${family}", system-ui` }}>{family || 'Predefinito'}</span>{!raw && cur?.group === 'Del sito' && <small>{cur.label}</small>}<ChevronDown size={13} /></button>
    {open && <div className="fp-l">
      <label className="fp-s"><Search size={13} /><input type="search" autoFocus aria-label="Cerca un font" placeholder={`Cerca tra ${all.length || 1900} font`} value={q} onChange={e => { setQ(e.target.value); setN(40) }} /></label>
      <div className="chips">{(Object.keys(CATS) as G[1][]).map(c => <button key={c} aria-pressed={cat === c} onClick={() => { setCat(cat === c ? '' : c); setN(40) }}>{CATS[c]}</button>)}</div>
      <div className="fp-r" onScroll={e => { const t = e.currentTarget; if (t.scrollTop + t.clientHeight > t.scrollHeight - 120 && n < list.length) setN(n + 40) }}>
        {!term && !cat && (['Del sito', 'Google', 'Caricati'] as const).map(g => { const l = mine.filter(f => f.group === g); return l.length > 0 && <div key={g}><h4>{g === 'Google' ? 'Già nel sito' : tr(g)}</h4>{l.map(f => <div className="fp-i" key={f.value}><button aria-current={value === f.value || undefined} onClick={() => take(f)} style={{ fontFamily: `"${f.family}", system-ui` }}>{f.family}{f.group === 'Del sito' && <small>{f.label}</small>}</button>{g === 'Google' && <button className="ic" aria-label={`Togli ${f.family} dal sito`} title="Togli dal sito" onClick={() => studio.run([{ op: 'font.delete', id: f.value.slice(8, -1) }])}><Trash2 size={12} /></button>}</div>)}</div> })}
        <h4>{term || cat ? `${list.length} da Google Fonts` : 'Scelti da Google Fonts'}</h4>
        {list.slice(0, n).map(g => <div className="fp-i" key={g[0]}><button disabled={!!busy} onClick={() => google(g)}><Sample family={g[0]} /><small>{busy === g[0] ? 'Lo copio nel sito…' : g[2].includes('..') ? 'variabile' : g[2].length === 1 ? '1 peso' : `${g[2].length} pesi`}</small></button></div>)}
        {!list.length && all.length > 0 && <p className="help">Nessun font con questo nome.</p>}
      </div>
      <label className="mini"><Upload size={12} />Carica un font, WOFF2 o WOFF<input type="file" hidden multiple accept=".woff2,.woff,.ttf,.otf" onChange={async e => { const f = [...e.target.files!]; e.target.value = ''; const [id] = await (await import('./typography.tsx')).uploadFonts(f), c = id && fontChoices(studio.s.doc!).find(x => x.value === `var(--f-${id})`); if (c) take(c) }} /></label>
    </div>}</div>
}
