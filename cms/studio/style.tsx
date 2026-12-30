import { useRef, useState, type ReactNode } from 'react'
import { AlignCenter, AlignCenterHorizontal, AlignCenterVertical, AlignEndHorizontal, AlignEndVertical, AlignHorizontalSpaceBetween, AlignJustify, AlignLeft, AlignRight, AlignStartHorizontal, AlignStartVertical, ArrowDown, ArrowRight, ClipboardCopy, ClipboardPaste, EyeOff, Grid3x3, Italic, Plus, RectangleHorizontal, Square, StretchVertical, Strikethrough, Trash2, Underline, X, Columns3, type LucideIcon } from 'lucide-react'
import { LAYERS, type Breakpoint, type CmsNode, type Device, type StateKey, type Styles } from '../core/types.ts'
import { choiceOf, WEIGHT_NAMES } from '../core/fonts.ts'
import { partsIn } from './parts.tsx'
import { idle } from '../core/view.ts'
import { hexOf } from './color.tsx'
import { FontPicker } from './fonts.tsx'
import { countInstances, roots, uid, walk } from '../core/ops.ts'
import { ColorInput, FilePick, Row, Sel, Txt } from './fields.tsx'
import { Scrubber } from './scrubber.tsx'
import { Pick } from './pick.tsx'
import { studio, useStudio } from './state.ts'

/* ---------- Le proprietà: ogni voce è [proprietà, etichetta, tipo] ---------- */
type Opt = [string, string, LucideIcon?]
type Kind = 'len' | 'num' | 'color' | 'text' | 'pct' | Opt[] | { seg: Opt[] }
type C = [prop: string, label: string, kind: Kind, when?: 'flex' | 'grid' | 'box' | 'pos']
const o = (...v: (string | Opt)[]): Opt[] => v.map(x => typeof x === 'string' ? [x, x] : x)
const seg = (...v: Opt[]) => ({ seg: v })
/** I valori letti nella pagina, scritti come li scriveresti tu. */
const written = (p: string, v: string) => /color$/.test(p) ? /, 0\)$|^transparent$/.test(v) ? '' : hexOf(v) : p === 'text-align' && v === 'start' ? 'left' : p === 'text-align' && v === 'end' ? 'right' : p === 'text-wrap' ? v.replace(/^wrap /, '') : v.replace(/(\d+\.\d{2})\d+/g, '$1')
const CORE: C[] = [['font-family', '', 'text'], ['font-weight', '', 'text'], ['font-size', '', 'text'], ['line-height', '', 'text'], ['letter-spacing', '', 'text']]
const TEXT: C[] = [
  ['color', 'Colore', 'color'],
  ['text-align', 'Allinea', seg(['left', 'Sinistra', AlignLeft], ['center', 'Centro', AlignCenter], ['right', 'Destra', AlignRight], ['justify', 'Giustificato', AlignJustify])],
  ['font-style', 'Corsivo', seg(['normal', 'Tondo', X], ['italic', 'Corsivo', Italic])],
  ['text-decoration', 'Linea', seg(['none', 'Nessuna', X], ['underline', 'Sottolineato', Underline], ['line-through', 'Barrato', Strikethrough])],
]
const TEXT_MORE: C[] = [
  ['text-transform', 'Maiuscole', o(['none', 'Come scritto'], ['uppercase', 'Tutto maiuscolo'], ['lowercase', 'Tutto minuscolo'], ['capitalize', 'Iniziali maiuscole'])],
  ['text-wrap', 'A capo', o(['wrap', 'Normale'], ['balance', 'Bilanciato'], ['pretty', 'Senza vedove'], ['nowrap', 'Mai'])],
  ['white-space', 'Spazi', o(['normal', 'Normale'], ['pre-line', 'Rispetta gli a capo'], ['pre-wrap', 'Rispetta tutto'], ['nowrap', 'Una riga'])],
  ['word-break', 'Parole lunghe', o(['normal', 'Normale'], ['break-word', 'Spezza se serve'], ['break-all', 'Spezza ovunque'])], ['hyphens', 'Sillabazione', o(['none', 'No'], ['auto', 'Automatica'])],
  ['text-overflow', 'Se eccede', o(['clip', 'Taglia'], ['ellipsis', 'Puntini'])], ['text-indent', 'Rientro', 'len'], ['column-count', 'Colonne', 'num'], ['column-gap', 'Tra colonne', 'len'],
  ['text-underline-offset', 'Dist. linea', 'len'], ['text-decoration-thickness', 'Spess. linea', 'len'], ['text-decoration-color', 'Colore linea', 'color'],
  ['-webkit-text-stroke-width', 'Contorno', 'len'], ['-webkit-text-stroke-color', 'Colore cont.', 'color'], ['font-variant-numeric', 'Cifre', o(['normal', 'Normali'], ['tabular-nums', 'Tabellari'], ['oldstyle-nums', 'Minuscole'])], ['font-feature-settings', 'OpenType', 'text'],
]
const TEXT_ALL: C[] = [...CORE, ...TEXT, ...TEXT_MORE, ['text-shadow', '', 'text']]
const LAYOUT: C[] = [
  ['display', 'Tipo', seg(['block', 'Blocco', Square], ['flex', 'Flessibile', Columns3], ['grid', 'Griglia', Grid3x3], ['inline-block', 'In linea', RectangleHorizontal], ['none', 'Nascosto', EyeOff])],
  ['flex-direction', 'Direzione', seg(['row', 'Orizzontale', ArrowRight], ['column', 'Verticale', ArrowDown]), 'flex'],
  ['grid-template-columns', 'Colonne', 'text', 'grid'], ['grid-template-rows', 'Righe', 'text', 'grid'],
  ['align-items', 'Allinea', seg(['flex-start', 'Inizio', AlignStartHorizontal], ['center', 'Centro', AlignCenterHorizontal], ['flex-end', 'Fine', AlignEndHorizontal], ['stretch', 'Riempi', StretchVertical]), 'box'],
  ['justify-content', 'Distribuisci', seg(['flex-start', 'Inizio', AlignStartVertical], ['center', 'Centro', AlignCenterVertical], ['flex-end', 'Fine', AlignEndVertical], ['space-between', 'Agli estremi', AlignHorizontalSpaceBetween]), 'box'],
  ['gap', 'Spazio tra', 'len', 'box'], ['flex-wrap', 'A capo', seg(['nowrap', 'No'], ['wrap', 'Sì']), 'flex'],
]
const LAYOUT_MORE: C[] = [
  ['row-gap', 'Tra righe', 'len', 'box'], ['column-gap', 'Tra colonne', 'len', 'box'], ['justify-items', 'Allinea celle', o(['start', 'Inizio'], ['center', 'Centro'], ['end', 'Fine'], ['stretch', 'Riempi']), 'grid'], ['align-content', 'Righe multiple', o(['flex-start', 'Inizio'], ['center', 'Centro'], ['flex-end', 'Fine'], ['space-between', 'Agli estremi']), 'box'], ['grid-auto-flow', 'Riempimento', o(['row', 'Per righe'], ['column', 'Per colonne'], ['dense', 'Compatto']), 'grid'], ['grid-auto-rows', 'Righe auto', 'text', 'grid'],
  ['flex-grow', 'Si allarga', 'num'], ['flex-shrink', 'Si stringe', 'num'], ['flex-basis', 'Misura base', 'len'], ['align-self', 'Allinea sé', o(['auto', 'Come gli altri'], ['flex-start', 'Inizio'], ['center', 'Centro'], ['flex-end', 'Fine'], ['stretch', 'Riempi'])], ['order', 'Ordine', 'num'], ['grid-column', 'Occupa colonne', 'text'], ['grid-row', 'Occupa righe', 'text'],
]
const SIZE: C[] = [['width', 'Larghezza', 'len'], ['height', 'Altezza', 'len'], ['min-width', 'Largh. min', 'len'], ['min-height', 'Altezza min', 'len'], ['max-width', 'Largh. max', 'len'], ['max-height', 'Altezza max', 'len'], ['overflow', 'Se eccede', seg(['visible', 'Visibile'], ['hidden', 'Taglia'], ['auto', 'Scorre'])]]
const SIZE_MORE: C[] = [['aspect-ratio', 'Proporzione', 'text'], ['object-fit', 'Riempimento', o(['cover', 'Copri'], ['contain', 'Contieni'], ['fill', 'Deforma'], ['none', 'Originale'])], ['object-position', 'Punto focale', 'text'], ['box-sizing', 'Misura', o(['border-box', 'Bordo incluso'], ['content-box', 'Solo contenuto'])]]
const POS: C[] = [['position', 'Tipo', o(['static', 'Normale'], ['relative', 'Relativa'], ['absolute', 'Assoluta'], ['sticky', 'Resta in vista'], ['fixed', 'Fissa'])], ['top', 'Alto', 'len', 'pos'], ['right', 'Destra', 'len', 'pos'], ['bottom', 'Basso', 'len', 'pos'], ['left', 'Sinistra', 'len', 'pos'], ['z-index', 'Livello', 'num', 'pos']]
const POS_MORE: C[] = [['float', 'Affianca', o(['none', 'No'], ['left', 'A sinistra'], ['right', 'A destra'])], ['clear', 'Interrompi', o(['none', 'No'], ['left', 'Sinistra'], ['right', 'Destra'], ['both', 'Entrambi'])]]
const BG: C[] = [['background-color', 'Colore', 'color']]
const BG_MORE: C[] = [['background-size', 'Misura', o(['auto', 'Originale'], ['cover', 'Copri'], ['contain', 'Contieni'])], ['background-position', 'Posizione', 'text'], ['background-repeat', 'Ripeti', o(['repeat', 'Sì'], ['no-repeat', 'No'], ['repeat-x', 'In orizzontale'], ['repeat-y', 'In verticale'])], ['background-attachment', 'Scorre', o(['scroll', 'Con la pagina'], ['fixed', 'Fisso'])], ['background-blend-mode', 'Fusione', o(['normal', 'Normale'], ['multiply', 'Moltiplica'], ['screen', 'Scolora'], ['overlay', 'Sovrapponi'])], ['background-clip', 'Ritaglio', o(['border-box', 'Fino al bordo'], ['padding-box', 'Dentro il bordo'], ['text', 'Dentro il testo'])], ['-webkit-text-fill-color', 'Riemp. testo', 'color']]
const FX: C[] = [['opacity', 'Opacità', 'pct'], ['mix-blend-mode', 'Fusione', o(['normal', 'Normale'], ['multiply', 'Moltiplica'], ['screen', 'Scolora'], ['overlay', 'Sovrapponi'], ['darken', 'Scurisci'], ['lighten', 'Schiarisci'], ['difference', 'Differenza'], ['color', 'Colore'], ['luminosity', 'Luminosità'])], ['cursor', 'Cursore', o(['auto', 'Automatico'], ['pointer', 'Mano'], ['grab', 'Afferra'], ['zoom-in', 'Lente'], ['text', 'Testo'], ['not-allowed', 'Vietato'], ['none', 'Nessuno'])], ['pointer-events', 'Clic', seg(['auto', 'Attivi'], ['none', 'Ignorati'])]]
const FX_MORE: C[] = [['outline-style', 'Contorno', o(['none', 'Nessuno'], ['solid', 'Pieno'], ['dashed', 'Tratteggiato'], ['dotted', 'Puntinato'])], ['outline-width', 'Spessore', 'len'], ['outline-color', 'Colore', 'color'], ['outline-offset', 'Distanza', 'len'], ['transform-origin', 'Punto fermo', 'text'], ['perspective', 'Prospettiva', 'len'], ['backface-visibility', 'Retro', o(['visible', 'Visibile'], ['hidden', 'Nascosto'])], ['visibility', 'Visibilità', o(['visible', 'Visibile'], ['hidden', 'Invisibile'])], ['user-select', 'Selezione', o(['auto', 'Sì'], ['none', 'No'])], ['clip-path', 'Ritaglio', 'text'], ['mask-image', 'Maschera', 'text'], ['scroll-margin-top', 'Margine àncora', 'len'], ['scroll-snap-align', 'Aggancio', o(['none', 'No'], ['start', 'Inizio'], ['center', 'Centro'])]]

interface Api { /** come appare adesso nella pagina, da qualunque parte arrivi */ seen: (p: string) => string; own: (p: string) => string; inh: (p: string) => string; put: (v: Record<string, string>, merge?: string) => void }

export function StyleEditor({ styles, below = [], put, only, textFirst, noText, live, real, k, from }: { /** misure lette nella pagina, per uno stile che non ne ha di sue */ from?: Record<string, string | number>; /** gli stili sono dell'elemento scelto: si può dire come appare davvero */ real?: boolean; /** blocco senza testo suo: la sezione Testo non serve */ noText?: { given?: Styles }; styles: Styles; below?: Styles[]; put: (s: Styles, merge: string) => void; only?: 'text'; textFirst?: boolean; /** i valori letti nella pagina valgono per questi stili */ live?: boolean; k: string }) {
  const { device, state, computed } = useStudio(), bp: Breakpoint = state ?? device
  const api: Api = {
    seen: p => real ? written(p, String(computed?.[`css:${p === 'text-decoration' ? 'text-decoration-line' : p}`] ?? '')) : '',
    own: p => styles[bp]?.[p] ?? '',
    inh: p => { for (const l of LAYERS[bp].slice(1)) if (styles[l]?.[p]) return styles[l]![p]; for (const b of below) for (const l of LAYERS[bp]) if (b[l]?.[p]) return b[l]![p]; return '' },
    put: (v, m) => put({ [bp]: v }, k + bp + (m ?? Object.keys(v).join())),
  }
  // se qualcuno ha già impostato qui un colore o un font, deve poterlo vedere e togliere. Una volta comparsa resta: svuotare un campo non la fa sparire sotto le mani
  const seen = useRef(false); if (Object.entries(styles).some(([b, l]) => l && TEXT_ALL.some(([p]) => l[p] && l[p] !== noText?.given?.[b as Breakpoint]?.[p]))) seen.current = true
  const hide = !!noText && !seen.current
  const text = <><TypeControls api={api} live={live} from={from} /><Controls items={TEXT} api={api} /></>
  if (only) return <>{text}<More api={api} items={TEXT_MORE} /></>
  const typeSec = !hide && <Sec key="testo" name="Testo" items={TEXT_ALL} api={api} open>{text}<Shadows prop="text-shadow" label="Ombra del testo" api={api} /><More items={TEXT_MORE} api={api} label="Altre opzioni di testo" /></Sec>
  return <>
    {textFirst && typeSec}
    <Sec name="Disposizione" items={[...LAYOUT, ...LAYOUT_MORE]} api={api} open={!textFirst}><Controls items={LAYOUT} api={api} /><More items={LAYOUT_MORE} api={api} label="Righe, celle e posto nel contenitore" /></Sec>
    <div className="sec"><h3>Spazi</h3><Box kind="margin" api={api}><Box kind="padding" api={api} /></Box></div>
    <Sec name="Misure" items={[...SIZE, ...SIZE_MORE]} api={api}><Controls items={SIZE} api={api} /><More items={SIZE_MORE} api={api} /></Sec>
    <Sec name="Posizione" items={[...POS, ...POS_MORE]} api={api}><Controls items={POS} api={api} /><More items={POS_MORE} api={api} /></Sec>
    {!textFirst && typeSec}
    <Sec name="Sfondo" items={[...BG, ...BG_MORE, ['background-image', '', 'text']]} api={api}><Controls items={BG} api={api} /><Background api={api} /><More items={BG_MORE} api={api} /></Sec>
    <Sec name="Bordi" items={SIDES.flatMap(([s]) => ['width', 'style', 'color'].map(x => [`border${s}-${x}`, '', 'text'] as C)).concat(CORNERS.map(c => [`border${c}-radius`, '', 'text'] as C), [['border-radius', '', 'text']])} api={api}><Borders api={api} /></Sec>
    <Sec name="Effetti" items={[...FX, ...FX_MORE, ...['box-shadow', 'transform', 'filter', 'backdrop-filter', 'transition'].map(p => [p, '', 'text'] as C)]} api={api}><Controls items={FX} api={api} /><Shadows prop="box-shadow" label="Ombre" api={api} /><Fns prop="transform" label="Trasformazioni 2D e 3D" api={api} /><Transitions api={api} /><Fns prop="filter" label="Filtri" api={api} /><Fns prop="backdrop-filter" label="Filtri sullo sfondo" api={api} /><More items={FX_MORE} api={api} /></Sec>
    <Custom own={styles[bp] ?? {}} api={api} />
  </>
}
function Sec({ name, items, api, open, children }: { name: string; items: C[]; api: Api; open?: boolean; children: ReactNode }) {
  // ciò che è già attivo si vede senza doverlo cercare: qui, da uno stile condiviso o dal codice del sito
  const on = open || items.some(i => api.own(i[0]) || !idle(api.inh(i[0])) || (!ALWAYS.test(i[0]) && !idle(api.seen(i[0]))))
  return <details className="sec" open={on}><summary>{name}</summary>{children}</details>
}
/** Ogni elemento ha una larghezza, un colore e una distanza: averle non vuol dire averle scelte. */
const ALWAYS = /^(width|height|min-width|min-height|top|right|bottom|left|object-position|object-fit|text-|white-space|color|border(-\w+)?-color|row-gap|column-gap|align-items|justify-content|flex-direction)/
function More({ items, api, label = 'Altre opzioni' }: { items: C[]; api: Api; label?: string }) {
  const vis = items.filter(i => shown(i, api)); if (!vis.length) return null
  return <details className="more" open={vis.some(i => api.own(i[0]) || !idle(api.inh(i[0])))}><summary>{label}</summary><Controls items={vis} api={api} /></details>
}
function shown([p, , , when]: C, api: Api) {
  if (!when || api.own(p)) return true
  const now = (x: string) => api.own(x) || api.inh(x) || api.seen(x), d = now('display'), pos = now('position')
  return when === 'pos' ? !!pos && pos !== 'static' : when === 'box' ? /flex|grid/.test(d) : d.includes(when)
}
function Controls({ items, api }: { items: C[]; api: Api }) {
  const { doc } = useStudio(), sizes = doc!.tokens.filter(t => t.kind === 'size').map(t => `var(${t.cssVar})`)
  return <>{items.filter(i => shown(i, api)).map(([p, label, kind]) => {
    const v = api.own(p), ph = api.inh(p) || api.seen(p), put = (x: string) => api.put({ [p]: x })
    return <Row key={p} label={label} set={!!v} onReset={() => put('')}>
      {kind === 'color' ? <ColorInput label={label} value={v} placeholder={ph} onChange={put} />
        : kind === 'pct' ? <div className="range"><input type="range" aria-label={label} min={0} max={100} value={Math.round(Number(v || ph || 1) * 100)} onChange={e => put(e.target.value === '100' && !ph ? '' : String(+e.target.value / 100))} /><output>{Math.round(Number(v || ph || 1) * 100)}%</output></div>
        : Array.isArray(kind) ? <Sel label={label} value={v} onChange={put} options={[{ value: '', label: ph ? `(${kind.find(x => x[0] === ph)?.[1] ?? ph})` : '–' }, ...kind.map(([value, l]) => ({ value, label: l })), ...(v && !kind.some(x => x[0] === v) ? [{ value: v, label: v }] : [])]} />
        : typeof kind === 'object' ? <Seg label={label} value={v} ghost={ph} options={kind.seg} onChange={put} />
        : <Len label={label} raw={kind !== 'len'} value={v} placeholder={ph || '–'} onChange={put} list={kind === 'len' ? sizes : []} />}
    </Row>
  })}</>
}
export function Seg({ value, ghost, options, onChange, label }: { value: string; ghost?: string; options: Opt[]; onChange: (v: string) => void; label: string }) {
  return <div className="seg" role="group" aria-label={label}>{options.map(([v, l, I]) => <button key={v} title={l} aria-label={l} aria-pressed={value === v} data-ghost={(!value && ghost === v) || undefined} onClick={() => onChange(value === v ? '' : v)}>{I ? <I size={14} /> : l}</button>)}</div>
}
/** Font, peso, corpo, interlinea e spaziatura: cambiano nella pagina mentre muovi il cursore. */
function TypeControls({ api, live, from }: { api: Api; live?: boolean; from?: Record<string, string | number> }) {
  const { doc, computed, pickFont } = useStudio(), seen = live ? computed : from ?? null, [first] = useState(pickFont)
  const val = (p: string) => api.own(p), ghost = (p: string) => api.inh(p), put = (p: string, v: string) => api.put({ [p]: v })
  const famNow = val('font-family') || String(seen?.['font-family'] ?? '') || ghost('font-family'), font = choiceOf(doc!, famNow), weights = font?.weights ?? [100, 200, 300, 400, 500, 600, 700, 800, 900], wNow = val('font-weight') || String(seen?.['font-weight'] ?? '') || ghost('font-weight') || '400'
  const row = (p: string, label: string, body: ReactNode) => <Row key={p} label={label} set={!!val(p)} onReset={() => put(p, '')}>{body}</Row>
  const px = typeof seen?.['font-size'] === 'number' ? seen['font-size'] : 16
  /** Valore, unità e cursore di una misura. Cambiando unità la misura a schermo resta la stessa. */
  const measure = (p: 'font-size' | 'line-height' | 'letter-spacing', label: string, first: string, R: Record<string, [number, number, number]>) => {
    const cut = (t: string) => { const m = t.match(/^(-?\d*\.?\d+)(px|rem|em|%|vw)?$/); return m ? { n: +m[1], u: m[2] ?? (p === 'line-height' ? '' : first) } : null }, own = cut(val(p)), up = cut(ghost(p)), free = !own && /\(/.test(val(p)), u = own ? own.u : up && up.u in R ? up.u : first
    // in pagina: il corpo in px, interlinea e spaziatura come rapporto col corpo
    const real = typeof seen?.[p] === 'number' ? (seen[p] as number) * (p === 'font-size' ? 1 : px) : undefined, em = p === 'font-size' ? 16 : px
    const inU = (v: number, to: string) => +(to === 'px' ? v : to === 'rem' ? v / 16 : to === 'vw' ? v / 12.8 : to === '%' ? v / em * 100 : v / em).toFixed(to === 'px' || to === '%' ? 1 : to === '' ? 2 : 3)
    const fresh: Record<string, number> = { px: p === 'font-size' ? 16 : p === 'line-height' ? 24 : 0, rem: p === 'letter-spacing' ? 0 : 1, em: p === 'letter-spacing' ? 0 : 1, '%': 100, vw: 2, '': 1.5 }
    return <Scrubber key={p} label={label} value={own?.n} ghost={real !== undefined ? inU(real, u) : up?.u === u ? up.n : undefined} range={R[u] ?? R[first]} onReset={() => put(p, '')} onChange={v => put(p, `${v}${u}`)}
      after={<select aria-label={`Unità: ${label.toLowerCase()}`} title={free ? val(p) : 'Unità di misura'} value={free ? 'fluido' : u} onChange={e => { const t = e.target.value; put(p, `${real !== undefined ? inU(real, t) : fresh[t] ?? 1}${t}`) }}>{free && <option value="fluido">fluido</option>}{Object.keys(R).map(x => <option key={x} value={x}>{x || '×'}</option>)}</select>} />
  }
  return <>
    {row('font-family', 'Font', <FontPicker key={pickFont} startOpen={live && pickFont > first} value={val('font-family')} ghost={famNow} onPick={v => { const w = choiceOf(studio.s.doc!, v)?.weights; api.put({ 'font-family': v, ...(w && !w.includes(+wNow) ? { 'font-weight': String(w.reduce((a, b) => Math.abs(b - +wNow) < Math.abs(a - +wNow) ? b : a)) } : {}) }, 'font') }} />)}
    {row('font-weight', 'Peso', weights.length > 1 ? <Sel label="Peso" value={weights.includes(+wNow) ? wNow : ''} onChange={v => put('font-weight', v)} options={[...(weights.includes(+wNow) ? [] : [{ value: '', label: `${WEIGHT_NAMES[+wNow] ?? ''} ${wNow}`.trim() }]), ...weights.map(w => ({ value: String(w), label: `${WEIGHT_NAMES[w] ?? ''} ${w}`.trim() }))]} /> : <p className="help">{font?.family} ha solo il peso {weights[0]}.</p>)}
    {measure('font-size', 'Corpo', 'px', { px: [8, 200, 1], rem: [0.5, 12, 0.05], em: [0.5, 6, 0.05], '%': [50, 400, 5], vw: [0.5, 20, 0.1] })}
    {measure('line-height', 'Interlinea', '', { '': [0.7, 2.4, 0.01], px: [8, 240, 1], em: [0.7, 2.4, 0.01], rem: [0.5, 14, 0.05], '%': [70, 240, 1] })}
    {measure('letter-spacing', 'Spaziatura', 'em', { em: [-0.1, 0.5, 0.005], px: [-10, 40, 0.1], rem: [-0.5, 2, 0.01] })}
  </>
}
const unit = (v: string, raw?: boolean) => !raw && /^-?\d*\.?\d+$/.test(v.trim()) && Number(v) !== 0 ? v.trim() + 'px' : v.trim()
export function Len({ value, onChange, placeholder, raw, label, list = [] }: { value: string; onChange: (v: string) => void; placeholder?: string; raw?: boolean; label: string; list?: string[] }) {
  return <div className="len" onKeyDown={e => {
    if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return
    const el = e.target as HTMLInputElement, m = (el.value || placeholder || '').match(/^(-?\d*\.?\d+)(.*)$/); if (!m) return
    e.preventDefault()
    const small = raw ? Math.abs(Number(m[1])) < 10 : /r?em$/.test(m[2]), n = +(Number(m[1]) + (e.key === 'ArrowUp' ? 1 : -1) * (small ? 0.05 : 1) * (e.shiftKey ? 10 : 1)).toFixed(3)
    el.blur(); onChange(unit(`${n}${m[2]}`, raw)); requestAnimationFrame(() => el.focus())
  }}><Txt label={label} commit value={value} placeholder={placeholder} onChange={v => onChange(unit(v, raw))} />
    {list.length > 0 && <select aria-label={`${label}: dalla palette`} value="" onChange={e => onChange(e.target.value)}><option value="" hidden></option>{list.map(v => <option key={v}>{v}</option>)}</select>}</div>
}
const EDGES = [['top', 'sopra'], ['right', 'destra'], ['bottom', 'sotto'], ['left', 'sinistra']] as const
function Box({ kind, api, children }: { kind: 'margin' | 'padding'; api: Api; children?: ReactNode }) {
  const it = { margin: 'Margine', padding: 'Interno' }[kind]
  return <div className={`bx ${kind}`}><b>{it}</b>{EDGES.map(([s, l]) => { const p = `${kind}-${s}`, v = api.own(p); return <span key={s} className={s} data-set={!!v || undefined}><Txt label={`${it} ${l}`} commit value={v.replace(/px$/, '')} placeholder={(api.inh(p) || api.seen(p)).replace(/px$/, '') || '0'} onChange={x => { const all = x.endsWith('!'), n = unit(x.replace(/!$/, '')); api.put(all ? Object.fromEntries(EDGES.map(([e]) => [`${kind}-${e}`, n])) : { [p]: n }) }} /></span> })}<div className="in">{children}</div></div>
}

/* ---------- Editor composti: leggono e scrivono CSS normale ---------- */
const splitTop = (s: string, sep: RegExp) => { const out: string[] = []; let d = 0, b = ''; for (const c of s) { if (c === '(') d++; if (c === ')') d--; if (!d && sep.test(c)) { if (b.trim()) out.push(b.trim()); b = '' } else b += c } if (b.trim()) out.push(b.trim()); return out }
const Head = ({ label, set, onAdd, onReset }: { label: string; set: boolean; onAdd: () => void; onReset: () => void }) => <div className="sub-h">{set ? <button className="lab is-set" title="Clic per togliere tutto" onClick={onReset}>{label}</button> : <span className="lab">{label}</span>}<button className="ic" aria-label={`Aggiungi: ${label}`} onClick={onAdd}><Plus size={14} /></button></div>
/** Un'ombra, una trasformazione o uno sfondo che arrivano dal codice o da uno stile: si vedono e si possono riprendere da qui. */
const From = ({ prop, api }: { prop: string; api: Api }) => { const v = api.inh(prop) || api.seen(prop); return api.own(prop) || idle(v) ? null : <button className="from" title={v} onClick={() => api.put({ [prop]: v })}><span>{v}</span><small>Modifica qui</small></button> }
const Mini = ({ l, v, set, w }: { l: string; v: string; set: (v: string) => void; w?: boolean }) => <label className="mini-f" data-w={w || undefined}><span>{l}</span><Len raw label={l} value={v} onChange={set} /></label>

function Shadows({ prop, label, api }: { prop: 'box-shadow' | 'text-shadow'; label: string; api: Api }) {
  const box = prop === 'box-shadow', raw = api.own(prop)
  const list = raw && raw !== 'none' ? splitTop(raw, /,/).map(x => { const p = splitTop(x, /\s/), n = p.filter(y => /^-?[\d.]/.test(y)); return { inset: p.includes('inset'), n: [n[0] ?? '0', n[1] ?? '0', n[2] ?? '0', n[3] ?? '0'], c: p.find(y => y !== 'inset' && !/^-?[\d.]/.test(y)) ?? '#00000033' } }) : []
  const save = (l: typeof list) => api.put({ [prop]: l.map(s => [s.inset && 'inset', ...s.n.slice(0, box ? 4 : 3).map(x => unit(x)), s.c].filter(Boolean).join(' ')).join(', ') })
  return <div className="sub"><Head label={label} set={!!raw} onReset={() => api.put({ [prop]: '' })} onAdd={() => save([...list, { inset: false, n: ['0px', '8px', '24px', '0px'], c: '#00000033' }])} /><From prop={prop} api={api} />
    {list.map((s, i) => { const up = (p: Partial<typeof s>) => save(list.map((x, j) => j === i ? { ...x, ...p } : x)); return <div className="card" key={i}><div className="quad">{(box ? ['X', 'Y', 'Sfoca', 'Estendi'] : ['X', 'Y', 'Sfoca']).map((l, k) => <Mini key={l} l={l} v={s.n[k]} set={v => up({ n: s.n.map((x, q) => q === k ? v || '0' : x) })} />)}</div><ColorInput label="Colore ombra" value={s.c} onChange={c => up({ c: c || '#00000033' })} /><div className="btns">{box && <button className="mini" aria-pressed={s.inset} onClick={() => up({ inset: !s.inset })}>{s.inset ? 'Interna' : 'Esterna'}</button>}<button className="mini" onClick={() => save(list.filter((_, j) => j !== i))}><Trash2 size={12} />Togli</button></div></div> })}</div>
}
const FNS: Record<string, [string, string, string][]> = {
  transform: [['translateX', 'Sposta X', '0px'], ['translateY', 'Sposta Y', '0px'], ['translateZ', 'Profondità', '0px'], ['scale', 'Scala', '1.05'], ['rotate', 'Ruota', '4deg'], ['rotateX', 'Ruota X', '20deg'], ['rotateY', 'Ruota Y', '20deg'], ['skewX', 'Inclina X', '4deg'], ['skewY', 'Inclina Y', '4deg'], ['perspective', 'Prospettiva', '800px']],
  filter: [['blur', 'Sfocatura', '8px'], ['brightness', 'Luminosità', '1.1'], ['contrast', 'Contrasto', '1.1'], ['saturate', 'Saturazione', '1.2'], ['grayscale', 'Scala di grigi', '1'], ['sepia', 'Seppia', '0.5'], ['invert', 'Inverti', '1'], ['hue-rotate', 'Tonalità', '30deg'], ['opacity', 'Opacità', '0.5']],
}
FNS['backdrop-filter'] = FNS.filter
function Fns({ prop, label, api }: { prop: string; label: string; api: Api }) {
  const raw = api.own(prop), list = [...raw.matchAll(/([\w-]+)\(([^()]*)\)/g)].map(m => [m[1], m[2]]), defs = FNS[prop], [adding, setAdding] = useState(false)
  const save = (l: string[][]) => api.put({ [prop]: l.map(([f, v]) => `${f}(${v})`).join(' ') })
  const fix = (f: string, v: string) => /^-?[\d.]+$/.test(v) && v !== '0' ? v + (/rotate|skew/.test(f) ? 'deg' : /translate|blur|perspective/.test(f) ? 'px' : '') : v || '0'
  return <div className="sub"><Head label={label} set={!!raw} onReset={() => api.put({ [prop]: '' })} onAdd={() => setAdding(!adding)} /><From prop={prop} api={api} />
    {adding && <div className="chips">{defs.filter(d => !list.some(x => x[0] === d[0])).map(([f, l, d]) => <button key={f} onClick={() => { save([...list, [f, d]]); setAdding(false) }}>{l}</button>)}</div>}
    {list.map(([f, v], i) => <div className="fn" key={f + i}><span className="lab">{defs.find(d => d[0] === f)?.[1] ?? f}</span><Len raw label={f} value={v} onChange={n => save(list.map((x, j) => j === i ? [f, fix(f, n)] : x))} /><button className="ic" aria-label={`Togli ${f}`} onClick={() => save(list.filter((_, j) => j !== i))}><X size={13} /></button></div>)}</div>
}
const T_PROPS = o(['all', 'Tutto'], ['color', 'Colore'], ['background-color', 'Sfondo'], ['opacity', 'Opacità'], ['transform', 'Trasformazione'], ['border-color', 'Bordo'], ['box-shadow', 'Ombra'], ['filter', 'Filtro'])
const T_EASE = o(['ease', 'Morbida'], ['linear', 'Costante'], ['ease-in', 'Parte piano'], ['ease-out', 'Arriva piano'], ['ease-in-out', 'Piano piano'], ['cubic-bezier(0.16,1,0.3,1)', 'Decisa'])
function Transitions({ api }: { api: Api }) {
  const raw = api.own('transition'), list = raw ? splitTop(raw, /,/).map(x => { const p = splitTop(x, /\s/), t = p.filter(y => /^[\d.]+m?s$/.test(y)); return { p: p[0], d: t[0] ?? '0.3s', w: t[1] ?? '0s', e: p.slice(1).find(y => !/^[\d.]+m?s$/.test(y)) ?? 'ease' } }) : []
  const save = (l: typeof list) => api.put({ transition: l.map(t => `${t.p} ${t.d} ${t.e} ${t.w}`).join(', ') }), sec = (v: string) => /^[\d.]+$/.test(v) ? v + 's' : v || '0s'
  return <div className="sub"><Head label="Transizioni" set={!!raw} onReset={() => api.put({ transition: '' })} onAdd={() => save([...list, { p: T_PROPS.find(([v]) => !list.some(l => l.p === v))?.[0] ?? 'all', d: '0.3s', e: 'ease', w: '0s' }])} />
    {list.map((t, i) => { const up = (x: Partial<typeof t>) => save(list.map((y, j) => j === i ? { ...y, ...x } : y)); return <div className="card" key={i}><div className="two"><Sel label="Proprietà" value={t.p} options={[...T_PROPS, ...(T_PROPS.some(x => x[0] === t.p) ? [] : [[t.p, t.p] as Opt])].map(([value, label]) => ({ value, label }))} onChange={p => up({ p })} /><Sel label="Curva" value={t.e} options={[...T_EASE, ...(T_EASE.some(x => x[0] === t.e) ? [] : [[t.e, t.e] as Opt])].map(([value, label]) => ({ value, label }))} onChange={e => up({ e })} /></div><div className="two"><Mini l="Durata" v={t.d} set={d => up({ d: sec(d) })} /><Mini l="Ritardo" v={t.w} set={w => up({ w: sec(w) })} /></div><button className="mini" onClick={() => save(list.filter((_, j) => j !== i))}><Trash2 size={12} />Togli</button></div> })}</div>
}
function Background({ api }: { api: Api }) {
  const raw = api.own('background-image'), g = raw.match(/^(linear|radial)-gradient\((.*)\)$/), kind = !raw || raw === 'none' ? 'none' : g ? g[1] : 'image'
  const parts = g ? splitTop(g[2], /,/) : [], first = parts[0] ?? '', head = /deg$|^circle|^ellipse|^to /.test(first), stops = (head ? parts.slice(1) : parts).map(s => { const p = splitTop(s, /\s/); return { c: p[0], at: p[1] ?? '' } })
  const grad = (k: string, h: string, s: typeof stops) => api.put({ 'background-image': `${k}-gradient(${[h, ...s.map(x => `${x.c}${x.at ? ' ' + x.at : ''}`)].filter(Boolean).join(', ')})` })
  const pick = (k: string) => k === kind ? null : k === 'none' ? api.put({ 'background-image': '' }) : k === 'image' ? api.put({ 'background-image': 'url("")' }) : grad(k, k === 'linear' ? '180deg' : 'circle at 50% 50%', stops.length > 1 ? stops : [{ c: '#ffffff', at: '0%' }, { c: '#000000', at: '100%' }])
  return <div className="sub"><Row label="Immagine" set={!!raw} onReset={() => api.put({ 'background-image': '' })}><Seg label="Tipo di sfondo" value={kind === 'none' ? '' : kind} options={[['image', 'Foto'], ['linear', 'Lineare'], ['radial', 'Radiale']]} onChange={v => pick(v || 'none')} /></Row><From prop="background-image" api={api} />
    {kind === 'image' && <FilePick kind="image" value={raw.match(/url\("?(.*?)"?\)/)?.[1] ?? ''} onPick={u => api.put(u ? { 'background-image': `url("${u}")`, 'background-size': api.own('background-size') || 'cover', 'background-position': api.own('background-position') || '50% 50%' } : { 'background-image': '' })} />}
    {g && <div className="card"><i className="grad" style={{ backgroundImage: raw }} /><Mini w l={kind === 'linear' ? 'Angolo' : 'Forma e centro'} v={head ? first : ''} set={h => grad(g[1], kind === 'linear' && /^-?[\d.]+$/.test(h) ? h + 'deg' : h, stops)} />
      {stops.map((s, i) => <div className="stop" key={i}><ColorInput label={`Colore ${i + 1}`} value={s.c} onChange={c => grad(g[1], head ? first : '', stops.map((x, j) => j === i ? { ...x, c: c || '#000000' } : x))} /><Len raw label={`Posizione ${i + 1}`} value={s.at} placeholder="auto" onChange={at => grad(g[1], head ? first : '', stops.map((x, j) => j === i ? { ...x, at: /^[\d.]+$/.test(at) ? at + '%' : at } : x))} /><button className="ic" aria-label="Togli colore" disabled={stops.length < 3} onClick={() => grad(g[1], head ? first : '', stops.filter((_, j) => j !== i))}><X size={13} /></button></div>)}
      <button className="mini" onClick={() => grad(g[1], head ? first : '', [...stops, { c: stops.at(-1)!.c, at: '' }])}><Plus size={12} />Colore</button></div>}</div>
}
const SIDES: [string, string][] = [['', 'Tutti'], ['-top', 'Sopra'], ['-right', 'Destra'], ['-bottom', 'Sotto'], ['-left', 'Sinistra']], CORNERS = ['-top-left', '-top-right', '-bottom-left', '-bottom-right']
function Borders({ api }: { api: Api }) {
  const [side, setSide] = useState(() => (SIDES.find(([s]) => api.own(`border${s}-style`) || api.own(`border${s}-width`)) ?? SIDES.find(([s]) => !idle(api.seen(`border${s}-style`))))?.[0] ?? ''), each = CORNERS.some(c => api.own(`border${c}-radius`)), [four, setFour] = useState(each)
  const st = o(['none', 'Nessuno'], ['solid', 'Pieno'], ['dashed', 'Tratteggiato'], ['dotted', 'Puntinato'], ['double', 'Doppio'])
  return <><Row label="Angoli" set={!!api.own('border-radius') || each} onReset={() => api.put(Object.fromEntries(['border-radius', ...CORNERS.map(c => `border${c}-radius`)].map(p => [p, ''])))}><div className="two">{!four && <Len label="Angoli" value={api.own('border-radius')} placeholder={api.inh('border-radius') || api.seen('border-radius') || '0'} onChange={v => api.put({ 'border-radius': v })} />}<button className="btn" aria-pressed={four} onClick={() => setFour(!four)}>{four ? 'Tutti uguali' : 'Uno a uno'}</button></div></Row>
    {four && <div className="quad two-up">{CORNERS.map((c, i) => <Mini key={c} l={['Alto sx', 'Alto dx', 'Basso sx', 'Basso dx'][i]} v={api.own(`border${c}-radius`)} set={v => api.put({ [`border${c}-radius`]: unit(v) })} />)}</div>}
    <Row label="Lato"><Sel label="Lato del bordo" value={side} onChange={setSide} options={SIDES.map(([value, label]) => ({ value, label: label + (value && api.own(`border${value}-width`) ? ' (impostato)' : '') }))} /></Row>
    <Controls api={api} items={[[`border${side}-style`, 'Stile', st], [`border${side}-width`, 'Spessore', 'len'], [`border${side}-color`, 'Colore', 'color']]} /></>
}
const KNOWN = new Set([...[CORE, LAYOUT, LAYOUT_MORE, SIZE, SIZE_MORE, POS, POS_MORE, TEXT, TEXT_MORE, BG, BG_MORE, FX, FX_MORE].flat().map(c => c[0]), ...['margin', 'padding'].flatMap(k => EDGES.map(e => `${k}-${e[0]}`)), ...SIDES.flatMap(([s]) => ['width', 'style', 'color'].map(x => `border${s}-${x}`)), ...CORNERS.map(c => `border${c}-radius`), 'border-radius', 'box-shadow', 'text-shadow', 'transform', 'filter', 'backdrop-filter', 'transition', 'background-image'])
function Custom({ own, api }: { own: Record<string, string>; api: Api }) {
  const extra = Object.entries(own).filter(([k]) => !KNOWN.has(k)), [t, setT] = useState('')
  return <details className="sec" open={extra.length > 0}><summary>Proprietà libere</summary>
    {extra.map(([k, v]) => <Row key={k} label={k} set onReset={() => api.put({ [k]: '' })}><Txt label={k} commit value={v} onChange={x => api.put({ [k]: x })} /></Row>)}
    <form className="inline" onSubmit={e => { e.preventDefault(); const [k, ...r] = t.replace(/;$/, '').split(':'); if (r.length) { api.put({ [k.trim()]: r.join(':').trim() }); setT('') } }}><input aria-label="Proprietà CSS" placeholder="proprietà: valore" value={t} onChange={e => setT(e.target.value)} /><button className="btn">Aggiungi</button></form></details>
}

/* ---------- La scheda Stile dell'elemento, con gli stili condivisi ---------- */
const STATES: [StateKey | null, string, string][] = [[null, 'Normale', ''], ['hover', 'Hover', 'cursore sopra'], ['active', 'Premuto', 'mentre clicchi'], ['focus', 'Focus', 'da tastiera'], ['visited', 'Visitato', 'link già aperto']]
/** Lo stato che stai modificando. Il canvas lo mostra subito, senza dover passare col mouse. */
function StatePick({ styles, node }: { styles: Styles; node?: CmsNode }) {
  const { state } = useStudio(), link = !node || !['heading', 'text', 'image', 'video', 'section', 'container', 'row', 'stack', 'grid', 'divider'].includes(node.type)
  return <div className="state" data-on={state || undefined}><span className="lab">Stato</span><Pick float label="Stato" value={state ?? ''} onPick={v => studio.set({ state: (v || null) as StateKey | null })} groups={[{ list: STATES.filter(([s]) => s !== 'visited' || link).map(([s, l, hint]) => ({ v: s ?? '', label: l, hint, set: !!s && !!Object.keys(styles[s] ?? {}).length })) }]} /></div>
}
const STATE_HELP: Partial<Record<StateKey, string>> = { visited: 'Per privacy i browser qui accettano solo i colori.' }
const stateHelp = (s: StateKey | null, d: Device) => s ? `Vale su tutti i dispositivi. ${STATE_HELP[s] ?? 'Nella pagina lo vedi già applicato.'}` : DEVICE_HELP[d]
export const DEVICE_HELP = { wide: 'Vale da 1440 px in su.', base: 'Vale ovunque, salvo cambi sugli altri dispositivi.', tablet: 'Vale da 991 px in giù.', landscape: 'Vale da 767 px in giù.', mobile: 'Vale da 599 px in giù.' }
const WORDS = ['heading', 'text', 'button', 'link', 'richtext', 'search', 'faq', 'languages', 'embed']
/** Ha parole sue. Sezioni, righe, immagini, video e linee no: i testi che contengono si modificano uno per uno. */
function hasText(node: CmsNode): boolean {
  if (node.type !== 'component') return WORDS.includes(node.type) || partsIn(node).length > 0
  const root = studio.s.doc!.components.find(c => c.id === node.props.ref)?.root; let yes = false
  if (root) walk(root, n => { if (n.type !== 'component' && hasText(n)) yes = true }); return yes
}
export function StyleTab({ node }: { node: CmsNode }) {
  const { device, state, inner, path } = useStudio(), t = studio.target()!
  return inner || path ? <><StateBar state={state} device={device} styles={t.styles} />
    <StyleEditor key={t.node.id + (t.key ?? '')} k="" live real textFirst styles={t.styles} below={t.key ? [] : typeOf(t.node)} put={(styles, m) => studio.putStyle(styles, m)} /></>
    : <ElementStyle node={node} text={['heading', 'text', 'button', 'link'].includes(node.type)} />
}
const typeOf = (n: CmsNode) => { const id = n.scale || (n.type === 'heading' ? `h${n.props.level ?? 2}` : n.type === 'text' ? 'p' : ''), t = studio.s.doc!.type?.find(x => x.id === id); return t ? [t.styles] : [] }
const StateBar = ({ state, device, styles }: { state: StateKey | null; device: Device; styles: Styles }) => <div className="sec"><StatePick styles={styles} /><p className="help">{stateHelp(state, device)}</p></div>
function ElementStyle({ node, text }: { node: CmsNode; text: boolean }) {
  const { doc, device, state } = useStudio(), [cls, setCls] = useState<string | null>(null), [adding, setAdding] = useState<string | null>(null)
  const shared = (node.classes ?? []).map(id => doc!.classes?.find(c => c.id === id)).filter(x => !!x), cur = shared.find(c => c.id === cls)
  const typeId = node.scale || (node.type === 'heading' ? `h${node.props.level ?? 2}` : node.type === 'text' ? 'p' : ''), type = doc!.type?.find(t => t.id === typeId)
  const count = (id: string) => { let n = 0; roots(doc!).forEach(r => walk(r.root, x => { if (x.classes?.includes(id)) n++ })); return n }
  const attach = (name: string) => {
    const old = doc!.classes?.find(c => c.name.toLowerCase() === name.toLowerCase()), id = old?.id ?? uid('s')
    if (node.classes?.includes(id)) return
    // uno stile nuovo parte da quelli dell'elemento, che così si possono riusare
    if (studio.run([...(old ? [] : [{ op: 'class.set' as const, style: { id, name, styles: structuredClone(node.styles ?? {}) } }]), { op: 'node.update', id: node.id, classes: [...(node.classes ?? []), id], ...(old || !node.styles ? {} : { styles: Object.fromEntries(Object.entries(node.styles).map(([b, s]) => [b, Object.fromEntries(Object.keys(s).map(k => [k, '']))])) }) }])) setCls(id)
  }
  return <>
    <div className="sec">
      <div className="state"><span className="lab">Vale per</span><Pick float label="Vale per" value={adding === null ? cur?.id ?? '' : '+'} onPick={v => { if (v === '+') return setAdding(''); setAdding(null); setCls(v || null) }} groups={[{ list: [{ v: '', label: 'Solo questo' }, ...shared.map(c => ({ v: c.id, label: c.name, hint: `${count(c.id)}` }))] }, { list: [{ v: '+', label: 'Stile condiviso…', icon: <Plus size={13} /> }] }]} /></div>
      {adding !== null && <form className="inline" onSubmit={e => { e.preventDefault(); if (adding.trim()) attach(adding.trim()); setAdding(null) }}><input autoFocus list="cms-classes" aria-label="Nome dello stile condiviso" placeholder="Nome, nuovo o esistente" value={adding} onChange={e => setAdding(e.target.value)} /><datalist id="cms-classes">{doc!.classes?.map(c => <option key={c.id} value={c.name} />)}</datalist><button className="btn">Ok</button></form>}
      {cur && <><Row label="Nome"><Txt label="Nome dello stile" commit value={cur.name} onChange={name => studio.run([{ op: 'class.update', id: cur.id, name }])} /></Row><p className="help">Cambia {count(cur.id) === 1 ? 'solo questo elemento, per ora' : `tutti i ${count(cur.id)} elementi che lo usano`}.</p><button className="mini" onClick={() => { studio.run([{ op: 'node.update', id: node.id, classes: node.classes!.filter(x => x !== cur.id) }]); setCls(null) }}><X size={12} />Stacca da questo elemento</button></>}
      <StatePick styles={(cur ?? node).styles ?? {}} node={node} />
      <p className="help">{stateHelp(state, device)}</p>
      <div className="btns"><button className="mini" onClick={() => { studio.styleClip = structuredClone((cur ?? node).styles ?? {}); studio.toast('Stile copiato.') }}><ClipboardCopy size={12} />Copia stile</button><button className="mini" onClick={() => studio.styleClip ? studio.run([cur ? { op: 'class.update', id: cur.id, styles: studio.styleClip } : { op: 'node.update', id: node.id, styles: studio.styleClip }]) : studio.toast('Prima copia lo stile di un elemento.')}><ClipboardPaste size={12} />Incolla stile</button></div>
    </div>
    {!cur && !!doc!.type?.length && ['heading', 'text', 'button', 'link'].includes(node.type) && <div className="sec"><Row label="Stile di testo"><Sel label="Stile di testo" value={node.scale ?? ''} onChange={scale => studio.run([{ op: 'node.update', id: node.id, scale }])} options={[{ value: '', label: node.type === 'heading' ? `Dal tag (H${node.props.level})` : node.type === 'text' ? 'Dal tag (Paragrafo)' : 'Nessuno' }, ...doc!.type!.map(t => ({ value: t.id, label: t.name }))]} /></Row></div>}
    <StyleEditor key={cur?.id ?? node.id} k={cur?.id ?? node.id} real live={text} textFirst={text} noText={hasText(node) ? undefined : { given: studio.block(node.type)?.styles }} styles={(cur ?? node).styles ?? {}} below={cur ? [] : [...shared].reverse().map(c => c!.styles).concat(type ? [type.styles] : [])} put={(styles, m) => studio.run([cur ? { op: 'class.update', id: cur.id, styles } : { op: 'node.update', id: node.id, styles }], m)} />
  </>
}
