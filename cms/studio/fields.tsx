import { AltQui } from './alt.tsx'
import { folderList } from '../core/folders.ts'
import { createContext, useContext, useEffect, useId, useRef, useState, type ReactNode, type KeyboardEvent, type PointerEvent } from 'react'
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Image as ImageIcon, Plus, Trash2, ClipboardList, Crosshair, Upload, X } from 'lucide-react'
import { BREAKPOINTS, MEDIA_DEFAULT, type Asset, type Field, type LinkValue } from '../core/types.ts'
import { advise, type Slot } from '../core/fitting.ts'
import { PasteBox } from './paste.tsx'
import { Grip, useDrag } from './drag.tsx'
import { linkState } from '../core/ops.ts'
import { hasMarkup } from '../core/rich.ts'
import { rich } from '../runtime/rich.tsx'
import { pezzi, templateOf, FOTO_VUOTA } from '../core/collections.ts'
import { pageOptions } from '../core/pages.ts'
import { ColorPicker, hexOf } from './color.tsx'
import { KINDS } from '../core/contacts.ts'
import { studio, useStudio } from './state.ts'

export function Row({ label, help, children, stack, set, onReset, cur }: { /** è la parte scelta in testa al pannello */ cur?: boolean; label: string; help?: string; children: ReactNode; stack?: boolean; set?: boolean; onReset?: () => void }) {
  return <div className={`row${stack ? ' stack' : ''}`} data-cur={cur || undefined}>
    {onReset && set ? <button className="lab is-set" title="Impostato qui. Clic per togliere." onClick={onReset}>{label}</button> : <span className="lab">{label}</span>}
    <div className="ctl">{children}{help && <p className="help">{help}</p>}</div>
  </div>
}
/** Campo che scrive mentre digiti ma non perde il cursore se il valore torna indietro uguale. */
export function Txt({ value, onChange, area, commit, label, hints, ...p }: { /** valori già usati altrove, proposti mentre scrivi */ hints?: string[]; value: string; onChange: (v: string) => void; area?: boolean; commit?: boolean; label?: string; placeholder?: string; type?: string; inputMode?: 'text' | 'numeric' }) {
  const [v, setV] = useState(value), focus = useRef(false), id = useId()
  useEffect(() => { if (!focus.current) setV(value) }, [value])
  const c = {
    value: v, 'aria-label': label, ...p,
    onFocus: () => { focus.current = true },
    onBlur: () => { focus.current = false; if (commit && v !== value) onChange(v); else setV(value) },
    onChange: (e: any) => { setV(e.target.value); if (!commit) onChange(e.target.value) },
  }
  if (area) return <textarea rows={Math.min(8, Math.max(2, Math.ceil(v.length / 34) + (v.match(/\n/g)?.length ?? 0)))} {...c} />
  return <><input {...c} list={hints?.length ? id : undefined} onKeyDown={e => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) e.currentTarget.blur() }} />{!!hints?.length && <datalist id={id}>{hints.map(h => <option key={h} value={h} />)}</datalist>}</>
}
export const Sel = ({ value, onChange, options, label }: { value: string; onChange: (v: string) => void; options: { value: string; label: string }[]; label?: string }) =>
  <select aria-label={label} value={value} onChange={e => onChange(e.target.value)}>{options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}</select>
export function Check({ value, onChange, label }: { value: boolean; onChange: (v: boolean) => void; label: string }) {
  return <label className="check"><input type="checkbox" checked={!!value} onChange={e => onChange(e.target.checked)} />{label}</label>
}
/** Avanzamento con la sua spiegazione. */
export const Pct = ({ v, label }: { v: number; label: string }) => <div className="pct"><div role="progressbar" aria-label={label} aria-valuenow={Math.round(v * 100)} aria-valuemin={0} aria-valuemax={100}><i style={{ width: `${Math.max(0, Math.min(1, v)) * 100}%` }} /></div><p aria-live="polite">{label}</p></div>
export function Switch({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return <button className="switch" role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)}><i /></button>
}

export function ColorInput({ value, placeholder, onChange, label }: { value: string; placeholder?: string; onChange: (v: string) => void; label: string }) {
  const { doc } = useStudio(), colors = doc!.tokens.filter(t => t.kind === 'color'), [open, setOpen] = useState(false), [free, setFree] = useState(false)
  const of = (v?: string) => { const t = v ? colors.find(t => v === `var(${t.cssVar})`) : undefined; return { t, css: t?.value ?? v ?? '' } }, own = of(value), up = of(placeholder), same = !own.t && !up.t && up.css ? colors.find(t => hexOf(t.value) === hexOf(up.css)) : up.t
  // vuoto non vuol dire senza colore: si vede quello che c'è adesso nella pagina
  const css = own.css || up.css, edit = free || (!!value && !own.t)
  return <div className="color">
    <div className="color-top">
      <button className="sw" data-from={(!value && !!up.css) || undefined} style={{ background: css || 'none' }} data-none={!css || undefined} aria-label={`${label}: scegli il colore`} aria-expanded={open} onClick={() => setOpen(!open)} />
      {own.t ? <button className="tok" onClick={() => setOpen(!open)}>{own.t.name}</button> : !value && same ? <button className="tok" data-from="" title="Il colore che ha adesso" onClick={() => setOpen(!open)}>{same.name}</button> : <Txt label={label} commit value={value} placeholder={placeholder || 'nessuno'} onChange={onChange} />}
    </div>
    {open && <div className="color-p">
      {colors.length > 0 && <div className="swatches" role="group" aria-label="Colori della palette">{colors.filter(t => !t.come || own.t === t).map(t => <button key={t.id} className="sw" title={t.name} aria-label={t.name} style={{ background: t.value }} aria-pressed={own.t === t} onClick={() => { onChange(`var(${t.cssVar})`); setFree(false); setOpen(false) }} />)}</div>}
      {edit ? <ColorPicker label={label} value={own.t ? own.css : value || up.css || '#888888'} onChange={onChange} /> : null}
      <div className="btns">{!edit && <button className="mini" onClick={() => setFree(true)}><Plus size={12} />Un altro colore</button>}{value && <button className="mini" onClick={() => { onChange(''); setFree(false); setOpen(false) }}>Togli</button>}</div>
    </div>}
  </div>
}

export function LinkInput({ value, onChange, solo }: { /** solo la destinazione, senza le opzioni del singolo link */ solo?: boolean; value: LinkValue; onChange: (v: LinkValue) => void }) {
  const { doc } = useStudio(), href = value?.href ?? ''
  const kind = href.startsWith('contact:') ? 'contact' : href.startsWith('item:') ? 'item' : href.startsWith('page:') ? 'page' : href.startsWith('#') && href !== '#' ? 'anchor' : href.startsWith('mailto:') ? 'mail' : href.startsWith('tel:') ? 'tel' : 'url'
  const [k, setK] = useState(kind)
  useEffect(() => { if (href && href !== '#') setK(kind) }, [kind, href])
  const items = (doc!.collections ?? []).filter(c => templateOf(doc!, c.id)).flatMap(c => c.items.map(i => ({ value: `item:${c.id}/${i.id}`, label: `${c.name}: ${i.name}${i.draft ? ' (bozza)' : ''}` })))
  const book = doc!.contacts ?? []
  const put = (h: string) => onChange({ ...value, href: h })
  const [pid, hash] = href.slice(5).split('#'), bad = linkState(doc!, href)
  return <div className="stackf">
    <Sel label="Tipo di link" value={k} onChange={v => { setK(v); if (v === 'page') put(`page:${doc!.pages[0].id}`); if (v === 'item' && items[0]) put(items[0].value); if (v === 'contact') book[0] ? put(`contact:${book[0].id}`) : studio.set({ panel: 'contacts' }) }} options={[{ value: 'page', label: 'Pagina del sito' }, { value: 'contact', label: 'Contatto del sito' }, ...(items.length || k === 'item' ? [{ value: 'item', label: 'Voce di una collezione' }] : []), { value: 'url', label: 'Indirizzo web' }, { value: 'anchor', label: 'Punto della pagina' }, { value: 'mail', label: 'Email' }, { value: 'tel', label: 'Telefono' }]} />
    {k === 'page' && <><Sel label="Pagina" value={pid} onChange={v => put(`page:${v}`)} options={pageOptions(doc!).map(({ page: p, depth }) => ({ value: p.id, label: '\u2003'.repeat(depth) + p.title }))} /><Txt label="Ancora nella pagina" commit placeholder="punto della pagina (facoltativo)" value={hash ?? ''} onChange={v => put(`page:${pid}${v ? '#' + v.replace(/^#/, '') : ''}`)} /></>}
    {k === 'contact' && <><Sel label="Contatto" value={href} onChange={put} options={book.map(c => ({ value: `contact:${c.id}`, label: `${c.label || KINDS[c.kind].label}: ${c.value.replace(/^https?:\/\/(www\.)?/, '')}` }))} /><button className="mini" onClick={() => studio.set({ panel: 'contacts' })}>{book.length ? 'Cambia i contatti' : 'Aggiungi il primo contatto'}</button></>}
    {k === 'item' && <Sel label="Voce" value={href} onChange={put} options={items} />}
    {k === 'url' && <Txt label="Indirizzo" commit placeholder="https://" value={href === '#' ? '' : href} onChange={v => put(!v ? '#' : /^(https?:|\/|#)/.test(v) ? v : 'https://' + v)} />}
    {k === 'anchor' && <Txt label="ID" commit placeholder="es. contatti" value={href.replace(/^#/, '')} onChange={v => put('#' + v.replace(/^#/, ''))} />}
    {k === 'mail' && <Txt label="Email" commit placeholder="nome@dominio.it" value={href.replace(/^mailto:|^#$/, '')} onChange={v => put(v ? 'mailto:' + v : '#')} />}
    {k === 'tel' && <Txt label="Telefono" commit placeholder="+39…" value={href.replace(/^tel:|^#$/, '')} onChange={v => put(v ? 'tel:' + v.replace(/\s/g, '') : '#')} />}
    {bad === 'rotto' && <p className="help bad">{k === 'contact' ? 'Il contatto manca o non è completo.' : k === 'item' ? 'La voce è in bozza o non esiste.' : 'Questa pagina non esiste.'}</p>}
    {!solo && <><Check label="Apri in una nuova scheda" value={!!value?.newTab} onChange={v => onChange({ ...value, newTab: v || undefined })} />
    <details className="more" open={value?.nofollow || value?.download}><summary>Altre opzioni</summary><Check label="Nofollow: non passare autorevolezza SEO" value={!!value?.nofollow} onChange={v => onChange({ ...value, nofollow: v || undefined })} /><Check label="Scarica il file invece di aprirlo" value={!!value?.download} onChange={v => onChange({ ...value, download: v || undefined })} /></details></>}
  </div>
}

/** Nei pannelli basta la versione più piccola. */
export const thumb = (a: Asset) => a.type === 'video' ? a.poster ?? '' : a.variants?.[0]?.url ?? a.url
/** L'area dove si trascinano i file, sempre 3:2. Un clic li sceglie dal computer; se c'è già un'immagine la mostra. */
export function Area({ accept, multiple, src, intera, label = 'Carica', dove, sopra, onFiles }: { accept?: string; multiple?: boolean; src?: string; /** loghi e icone: si vedono interi */ intera?: boolean; label?: string; /** dopo "o trascina qui" */ dove?: string; /** i file sono già sopra il pannello che la contiene */ sopra?: boolean; onFiles: (f: File[]) => unknown }) {
  const box = useRef<HTMLInputElement>(null), [hot, setHot] = useState(false), [wait, setWait] = useState(false), ok = (f: File) => !accept || accept.split(',').some(a => f.type.startsWith(a.replace('*', '')))
  const take = async (l: File[]) => { const f = l.filter(ok).slice(0, multiple ? undefined : 1); if (!f.length) { if (l.length) studio.toast(accept?.startsWith('video') ? 'Qui va un video.' : "Qui va un'immagine.", true); return } setWait(true); try { await onFiles(f) } finally { setWait(false) } }
  return <><button type="button" className="dropz" data-hot={hot || sopra || undefined} data-src={src ? '' : undefined} data-fit={intera || undefined} aria-busy={wait} aria-label={src ? 'Carica un altro file' : undefined} onClick={() => box.current?.click()} onDragOver={e => { if (!e.dataTransfer.types.includes('Files')) return; e.preventDefault(); e.stopPropagation(); setHot(true) }} onDragLeave={() => setHot(false)} onDrop={e => { if (!e.dataTransfer.files.length) return; e.preventDefault(); e.stopPropagation(); setHot(false); void take([...e.dataTransfer.files]) }}>
    {src && <img src={src} alt="" draggable={false} />}{(!src || wait) && <span><Upload size={18} strokeWidth={1.6} /><strong>{wait ? 'Carico…' : label}</strong>{!wait && <small>o trascina qui{dove}</small>}</span>}</button>
    <input ref={box} hidden type="file" multiple={multiple} accept={accept} onChange={e => { const f = [...e.target.files!]; e.target.value = ''; void take(f) }} /></>
}
export function FilePick({ value, kind, foto, intera, onPick }: { intera?: boolean; value: string; kind: 'image' | 'video'; /** va bene anche una foto */ foto?: boolean; onPick: (url: string, alt?: string) => void }) {
  const { doc } = useStudio(), [open, setOpen] = useState(false), id = useId(), [dir, setDir] = useState(''), accept = foto ? 'image/*,video/*' : `${kind}/*`, porta = async (f: File[]) => { const [a] = await studio.upload(f); if (a) onPick(a.url, a.alt) }
  const list = doc!.assets.filter(a => a.type === kind || (foto && a.type === 'image')), dirs = open ? folderList(doc!) : [], shown = dir ? list.filter(a => a.folder === dir) : list
  return <div className="stackf">
    <Area accept={accept} intera={intera} label={value ? 'Video scelto' : 'Carica'} src={value && (kind === 'image' || list.find(a => a.url === value && (a.type === 'image' || a.poster))) ? (x => x ? thumb(x) : value)(list.find(a => a.url === value)) : undefined} onFiles={porta} />
    <div className="pick"><button className="mini" aria-expanded={open} onClick={() => setOpen(!open)}>{value ? 'Cambia' : 'Scegli dai file'}</button>
      {value && <><label className="mini" htmlFor={id}><Upload size={12} />Carica</label><input id={id} hidden type="file" accept={accept} onChange={e => { const f = [...e.target.files!]; e.target.value = ''; void porta(f) }} /><button className="mini" onClick={() => onPick('')}>Togli</button></>}</div>
    {open && dirs.length > 0 && <Sel label="Cartella" value={dir} onChange={setDir} options={[{ value: '', label: 'Tutte le cartelle' }, ...dirs.map(n => ({ value: n.folder.id, label: `${'\u2003'.repeat(n.depth)}${n.folder.name}` }))]} />}
    {open && <div className="grid3">{shown.map(a => <button key={a.id} className="thumb" title={a.name} onClick={() => { onPick(a.url, a.alt); setOpen(false) }}>{a.type === 'image' || a.poster ? <img src={thumb(a)} alt={a.name} /> : a.name}</button>)}{!shown.length && <p className="help">Ancora nessun file.</p>}</div>}
  </div>
}

/** Il soggetto dell'immagine: resta visibile con qualunque ritaglio. Vale ovunque compaia questo file. */
export function Focus({ url, open: start = false }: { url: string; open?: boolean }) {
  const { doc } = useStudio(), a = doc!.assets.find(x => x.url === url && x.type === 'image'), [open, setOpen] = useState(start); if (!a) return null
  const [x, y] = a.focus ?? [50, 50], lim = (n: number) => Math.round(Math.max(0, Math.min(100, n))), put = (x: number, y: number) => studio.run([{ op: 'asset.update', id: a.id, focus: [lim(x), lim(y)] }], 'focus' + a.id), src = a.variants?.[0]?.url ?? a.url
  if (!open) return <button className="mini foc-o" aria-expanded={false} onClick={() => setOpen(true)}><Crosshair size={13} />{a.focus ? 'Punto focale impostato' : 'Punto focale'}</button>
  const at = (e: PointerEvent<HTMLElement>) => { const r = e.currentTarget.getBoundingClientRect(); put((e.clientX - r.left) / r.width * 100, (e.clientY - r.top) / r.height * 100) }
  const key = (e: KeyboardEvent) => { const d = ({ ArrowLeft: [-2, 0], ArrowRight: [2, 0], ArrowUp: [0, -2], ArrowDown: [0, 2] } as Record<string, number[]>)[e.key]; if (d) { e.preventDefault(); e.stopPropagation(); put(x + d[0], y + d[1]) } }
  return <div className="foc"><div className="foc-h"><span className="lab">Punto focale</span>{a.focus && <button className="mini" onClick={() => studio.run([{ op: 'asset.update', id: a.id, focus: null }])}>Rimetti al centro</button>}</div>
    <div className="foc-i"><button aria-label={`Punto focale: ${x}% da sinistra, ${y}% dall'alto. Frecce per spostarlo`} onKeyDown={key} onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); at(e) }} onPointerMove={e => { if (e.currentTarget.hasPointerCapture(e.pointerId)) at(e) }}><img src={src} alt="" draggable={false} /><i style={{ left: `${x}%`, top: `${y}%` }} /></button></div>
    <div className="foc-p" aria-hidden="true">{(['21/9', '1/1', '9/16'] as const).map(r => <img key={r} src={src} alt="" style={{ aspectRatio: r, objectPosition: `${x}% ${y}%` }} />)}</div>
    <p className="help">Clicca sul soggetto. Resta visibile quando l'immagine viene ritagliata, in tutte le pagine che la usano.</p></div>
}
/** Il campo in cui si è, con tutto il percorso: items.2.foto */
export const At = createContext(''), under = (at: string, k: string | number) => at ? `${at}.${k}` : String(k)
function ImageInput({ value, onChange }: { value: any; onChange: (v: any) => void }) {
  const at = useContext(At), { slots, sel, device, doc } = useStudio(), src: string = value?.src ?? '', slot = at && sel ? slots?.[at] ?? (at === 'image' ? slots?.[''] : undefined) : undefined
  return <><FilePick kind="image" value={src} onPick={src => onChange({ src, alt: '' })} />
    {slot && <Guide slot={slot} device={BREAKPOINTS[device].label} a={doc!.assets.find(x => x.url === src)} max={doc!.site.media?.maxWidth ?? MEDIA_DEFAULT.maxWidth} />}
    {src && <AltQui src={src} value={value.alt ?? ''} onChange={alt => onChange({ ...value, alt })} />}{src && <Focus url={src} />}</>
}
/** Che foto ci vuole qui. È un consiglio: si può caricare qualsiasi cosa. */
function Guide({ slot, device, a, max }: { slot: Slot; device: string; a?: Asset; max: number }) {
  const g = advise(slot, a, max), r = slot.free ? (a?.width && a.height ? a.width / a.height : 1.5) : slot.w / slot.h
  return <div className="fit" data-s={g.state}><i style={{ width: Math.max(8, r >= 1 ? 30 : 30 * r), height: Math.max(8, r >= 1 ? 30 / r : 30) }} aria-hidden="true" />
    <p><b>{g.free ? `Larga almeno ${g.w} px` : `${g.ratio ? `Formato ${g.ratio}, ` : ''}${g.w} × ${g.h} px`}</b>{g.free ? 'Il formato lo decidi tu: l\'altezza segue la foto.' : `Il posto è ${Math.round(slot.w)} × ${Math.round(slot.h)} su ${device}.`}
      {g.note && a && <span>La tua è {a.width} × {a.height}. {g.note}</span>}</p></div>
}
export function FieldInput({ f, value, onChange }: { f: Field; value: any; onChange: (v: any) => void }) {
  switch (f.type) {
    case 'text': case 'textarea': if (f.rich && hasMarkup(String(value ?? ''))) return <><div className="rich-view" onClick={e => e.preventDefault()}>{rich(value)}</div><p className="help">Ha parole formattate: modificalo nella pagina.</p></>; if (f.type === 'textarea') return <><Txt label={f.label} area value={value ?? ''} onChange={onChange} />{f.rich && <p className="help">Per grassetto, colori e link seleziona le parole nella pagina.</p>}</>; return <Txt label={f.label} value={value ?? ''} onChange={onChange} />
    case 'number': return <input type="number" aria-label={f.label} value={value ?? ''} min={f.min} max={f.max} step={f.step} onChange={e => e.target.value !== '' && onChange(Number(e.target.value))} />
    case 'boolean': return <Check label={f.label} value={value} onChange={onChange} />
    case 'select': return <Sel label={f.label} value={value ?? ''} options={f.options} onChange={onChange} />
    case 'color': return <ColorInput label={f.label} value={value ?? ''} onChange={onChange} />
    case 'link': return <LinkInput value={value ?? { href: '#' }} onChange={onChange} />
    case 'video': return <FilePick kind="video" foto={f.foto} value={value ?? ''} onPick={onChange} />
    case 'image': return <ImageInput value={value} onChange={onChange} />
    case 'list': return <ListInput f={f} value={value ?? []} onChange={onChange} />
  }
}
/** Un elenco fatto solo di foto si gestisce come una galleria. */
function ListInput(p: { f: Extract<Field, { type: 'list' }>; value: any[]; onChange: (v: any[]) => void }) {
  const k = Object.keys(p.f.fields), pic = k.length === 1 && p.f.fields[k[0]].type === 'image' ? k[0] : ''
  return pic ? <Gallery label={p.f.label} value={p.value.map(x => x[pic] ?? { src: '', alt: '' })} onChange={(l, from) => p.onChange(l.map((v, i) => ({ ...(from[i] >= 0 ? p.value[from[i]] : {}), [pic]: v })))} /> : <Voices {...p} />
}
type Pic = { src: string; alt?: string }
/** Più foto in un campo solo: si caricano insieme, si trascinano per riordinarle. from = dov'era ogni foto, -1 se è nuova. */
export function Gallery({ label, value, onChange }: { label: string; value: Pic[]; onChange: (v: Pic[], from: number[]) => void }) {
  const { doc } = useStudio(), [sel, setSel] = useState(-1), [open, setOpen] = useState(false), [hot, setHot] = useState(false), now = useRef(value); now.current = value
  const at = (n: number) => value.map((_, i) => i).filter(i => i !== n), mini = (src: string) => { const a = doc!.assets.find(x => x.url === src); return a ? thumb(a) || src : src }
  const move = (a: number, b: number) => { if (a === b || b < 0 || b >= value.length) return; const o = at(a); o.splice(b, 0, a); onChange(o.map(i => value[i]), o); setSel(o.indexOf(sel)) }
  const drag = useDrag({ grid: true, name: k => value[+k] ? `Foto ${+k + 1}` : null, spot: (from, over, x) => { const a = +from, dopo = x > .5; let to = +over + (dopo ? 1 : 0); if (a < to) to--; return a === to ? null : { row: over, pos: dopo ? 'after' : 'before', text: `Posizione ${to + 1}`, run: () => move(a, to) } } })
  // la chiave segue la foto e non il posto: spostandola da tastiera resta scelta
  const chiave = (p: Pic, i: number) => `${p.src} ${value.slice(0, i).filter(x => x.src === p.src).length}`
  // il caricamento dura: si aggiunge a ciò che c'è alla fine, non a com'era all'inizio
  const add = async (l: File[] | Pic[]) => { const p: Pic[] = l[0] instanceof File ? (await studio.upload((l as File[]).filter(f => f.type.startsWith('image/')))).map(a => ({ src: a.url, alt: '' })) : l as Pic[], v = now.current; if (!p.length) return
    // le foto vere prendono prima il posto dei segnaposto
    const o = v.map((_, i) => i), n = [...v]; for (const x of p) { const i = n.findIndex(y => y.src === FOTO_VUOTA); if (i < 0) { n.push(x); o.push(-1) } else { n[i] = x; o[i] = -1 } }
    onChange(n, o) }
  const cur = value[sel]
  return <div className="stackf gal" onDragOver={e => { e.preventDefault(); setHot(true) }} onDragLeave={() => setHot(false)} onDrop={e => { e.preventDefault(); e.stopPropagation(); setHot(false); if (e.dataTransfer.files.length) void add([...e.dataTransfer.files]) }}>
    {value.length > 0 && <div className="grid3" role="group" aria-label={label} {...drag.box}>{value.map((p, i) => <button key={chiave(p, i)} className="thumb" {...drag.row(String(i))} aria-pressed={sel === i} aria-label={`Foto ${i + 1} di ${value.length}${p.alt ? `: ${p.alt}` : ''}`} title="Trascina per cambiare l'ordine, oppure Alt e frecce" onClick={() => setSel(sel === i ? -1 : i)} onKeyDown={e => { const d = e.altKey ? ({ ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 } as Record<string, number>)[e.key] : 0; if (d) { e.preventDefault(); const el = e.currentTarget; move(i, i + d); requestAnimationFrame(() => el.focus()) } }}>{p.src ? <img src={mini(p.src)} alt="" draggable={false} /> : <ImageIcon size={16} />}<i>{i + 1}</i>{value.length > 1 && <Grip />}</button>)}</div>}{drag.ghost}
    {value.length > 1 && <p className="help">Sul sito appaiono in quest'ordine. Trascina una foto per spostarla.</p>}
    {cur && <div className="card"><div className="btns"><button className="mini" disabled={!sel} onClick={() => move(sel, sel - 1)}><ArrowLeft size={12} />Prima</button><button className="mini" disabled={sel === value.length - 1} onClick={() => move(sel, sel + 1)}><ArrowRight size={12} />Dopo</button><button className="mini" onClick={() => { const o = at(sel); onChange(o.map(i => value[i]), o); setSel(-1) }}><Trash2 size={12} />Togli</button></div>{cur.src && <AltQui key={cur.src} src={cur.src} value={cur.alt ?? ''} onChange={alt => onChange(value.map((p, i) => i === sel ? { ...p, alt } : p), value.map((_, i) => i))} />}</div>}
    <Area accept="image/*" multiple label={value.length ? 'Aggiungi foto' : 'Carica foto'} sopra={hot} onFiles={add} />
    <div className="btns"><button className="btn" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? 'Chiudi' : 'Scegli dai file'}</button></div>
    {open && <div className="grid3">{doc!.assets.filter(a => a.type === 'image').map(a => <button key={a.id} className="thumb" title={a.name} aria-label={`Aggiungi ${a.name}`} onClick={() => void add([{ src: a.url, alt: '' }])}><img src={thumb(a)} alt="" loading="lazy" /></button>)}</div>}
  </div>
}
/** Un testo che è un elenco: un pezzo alla volta, senza pensare alle virgole. */
export function Words({ label, value, hints, onChange }: { label: string; value: string; hints?: string[]; onChange: (v: string) => void }) {
  const l = pezzi(value), [t, setT] = useState(''), id = useId(), add = (s: string) => { const n = pezzi(s).filter(x => !l.includes(x)); if (n.length) onChange([...l, ...n].join(', ')); setT('') }
  return <div className="words">{l.map((x, i) => <span key={x + i}>{x}<button aria-label={`Togli ${x}`} onClick={() => onChange(l.filter((_, j) => j !== i).join(', '))}><X size={11} /></button></span>)}<input aria-label={`Aggiungi a ${label}`} list={hints?.length ? id : undefined} placeholder={l.length ? 'Aggiungi' : 'Scrivi e premi Invio'} value={t} onChange={e => /,/.test(e.target.value) ? add(e.target.value) : setT(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) { e.preventDefault(); add(t) } else if (e.key === 'Backspace' && !t && l.length) onChange(l.slice(0, -1).join(', ')) }} onBlur={() => add(t)} />{!!hints?.length && <datalist id={id}>{hints.filter(h => !l.includes(h)).map(h => <option key={h} value={h} />)}</datalist>}</div>
}
export function Colors({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  const l = pezzi(value), put = (a: string[]) => onChange(a.join(', '))
  return <div className="stackf colors">{l.map((c, i) => <ColorInput key={i} label={`${label} ${i + 1}`} value={c} onChange={v => put(v ? l.map((x, j) => j === i ? v : x) : l.filter((_, j) => j !== i))} />)}<div className="btns"><button className="mini" onClick={() => put([...l, l.at(-1) ?? '#888888'])}><Plus size={12} />Colore</button></div></div>
}
function Voices({ f, value, onChange }: { f: Extract<Field, { type: 'list' }>; value: any[]; onChange: (v: any[]) => void }) {
  const at = useContext(At), [open, setOpen] = useState(-1), [paste, setPaste] = useState(false), words = Object.entries(f.fields).filter(([, x]) => x.type === 'text' || x.type === 'textarea')
  const move = (i: number, d: number) => { const a = [...value]; [a[i], a[i + d]] = [a[i + d], a[i]]; onChange(a); setOpen(-1) }
  const blank = () => Object.fromEntries(Object.entries(f.fields).map(([k, x]) => [k, x.type === 'link' ? { href: '#' } : x.type === 'image' ? { src: '', alt: '' } : x.type === 'list' ? [] : x.type === 'boolean' ? false : x.type === 'number' ? 0 : x.type === 'select' ? x.options[0]?.value : '']))
  return <div className="list">
    {value.map((it, i) => <div key={i} className="item">
      <div className="item-h"><button className="grow" aria-expanded={open === i} onClick={() => setOpen(open === i ? -1 : i)}>{(f.itemLabel && it[f.itemLabel]) || `Voce ${i + 1}`}</button>
        <button className="ic" aria-label="Sposta su" disabled={!i} onClick={() => move(i, -1)}><ArrowUp size={13} /></button><button className="ic" aria-label="Sposta giù" disabled={i === value.length - 1} onClick={() => move(i, 1)}><ArrowDown size={13} /></button><button className="ic" aria-label="Elimina voce" onClick={() => onChange(value.filter((_, j) => j !== i))}><Trash2 size={13} /></button></div>
      {open === i && <div className="item-b"><At.Provider value={under(at, i)}><Fields fields={f.fields} values={it} onChange={(k, v) => onChange(value.map((x, j) => j === i ? { ...x, [k]: v } : x))} /></At.Provider></div>}
    </div>)}
    <button className="btn" onClick={() => { onChange([...value, value.length ? structuredClone(value.at(-1)) : blank()]); setOpen(value.length) }}><Plus size={13} />Aggiungi voce</button>{words.length > 0 && !paste && <button className="btn" onClick={() => setPaste(true)}><ClipboardList size={13} />Incolla un elenco</button>}
    {paste && <PasteBox labels={words.map(([, x]) => x.label)} close={() => setPaste(false)} onAdd={rows => onChange([...value, ...rows.map(r => ({ ...(value.length ? structuredClone(value.at(-1)) : blank()), ...Object.fromEntries(words.map(([k], i) => [k, r[i] ?? ''])) }))])} />}
  </div>
}
export function Fields({ fields, values, onChange, cur }: { cur?: string; fields: Record<string, Field>; values: Record<string, any>; onChange: (k: string, v: any) => void }) {
  const at = useContext(At)
  return <>{Object.entries(fields).map(([k, f]) => f.type === 'boolean' ? <Row key={k} label="" stack help={f.help}><FieldInput f={f} value={values[k]} onChange={v => onChange(k, v)} /></Row>
    : <Row key={k} label={f.label} help={f.help} stack cur={cur === k}><At.Provider value={under(at, k)}><FieldInput f={f} value={values[k]} onChange={v => onChange(k, v)} /></At.Provider></Row>)}</>
}
