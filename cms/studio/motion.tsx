import { useEffect, useRef, useState } from 'react'
import { Copy, MousePointer2, MousePointerClick, Move, Play, Plus, Radio, ScrollText, Trash2, Upload, type LucideIcon } from 'lucide-react'
import type { CmsNode, Motion, MotionStep, Vars } from '../core/types.ts'
import { ANIMATABLE, modeOf, TRIGGERS } from '../core/motion.ts'
import { barsOf, bezOf, bezText, CURVES, easeFn, nearBez, type Bar, type Bez } from '../core/ease.ts'
import { reachable } from '../core/css.ts'
import { find, uid } from '../core/ops.ts'
import { Check, ColorInput, Row, Sel, Txt } from './fields.tsx'
import { Len, Seg } from './style.tsx'
import { partName } from './parts.tsx'
import { studio, useStudio } from './state.ts'

const play = (id: string, motion?: string, wait = 120) => setTimeout(() => studio.post({ t: 'play', id, motion }), wait)
const ICONS: Record<Motion['trigger'], LucideIcon> = { click: MousePointerClick, hover: MousePointer2, mouse: Move, load: Upload, scroll: ScrollText, scrub: ScrollText, event: Radio }
const START: Record<Motion['trigger'], Partial<Motion>> = { click: { vars: { scale: 1.05 }, duration: 0.4 }, hover: { vars: { y: -8 }, duration: 0.35 }, mouse: { vars: { x: 20, y: 20 }, duration: 0.6 }, load: { vars: { opacity: 0, y: 40 } }, scroll: { vars: { opacity: 0, y: 40 } }, scrub: { vars: { y: 100 }, ease: 'none' }, event: { vars: { opacity: 1 }, event: 'mio-evento' } }
const nameOf = (vars: Vars) => Object.keys(vars).map(k => ANIMATABLE[k]?.label ?? k).join(', ')
const secs = (n: number) => `${+n.toFixed(2)} s`

/** Le interazioni di ciò che stai modificando: la sezione intera, oppure la parte scelta in testa al pannello. */
export function MotionTab() {
  const { doc } = useStudio(), t = studio.target()!, node = t.node, all = node.motion ?? [], part = t.key ?? undefined, list = all.filter(m => m.part === part), rest = all.filter(m => m.part !== part)
  const [adding, setAdding] = useState(false), [open, setOpen] = useState<string | null>(list[0]?.id ?? null)
  if (!doc!.plugins.gsap?.on) return <div className="sec"><p className="help">Per animare serve il plugin GSAP.</p><button className="btn pri" onClick={() => studio.run([{ op: 'plugin.set', id: 'gsap', on: true }])}>Attiva GSAP</button></div>
  const save = (l: Motion[], m = '') => studio.run([{ op: 'node.motion', id: node.id, motion: l }], m)
  const add = (trigger: Motion['trigger']) => { const id = uid('m'); if (save([...all, { id, trigger, target: 'self', vars: {}, duration: 0.9, delay: 0, stagger: 0.08, ease: 'power3.out', ...START[trigger], ...(part ? { part } : {}) }])) { setOpen(id); setAdding(false); play(node.id, id) } }
  return <>
    {list.map(m => { const I = ICONS[m.trigger], on = open === m.id; return <div key={m.id} className="motion"><div className="motion-h"><button className="grow" aria-expanded={on} onClick={() => setOpen(on ? null : m.id)}><I size={15} /><span>{TRIGGERS[m.trigger]}<small>{nameOf(m.vars) || 'Nessun movimento'}</small></span></button>
      <button className="ic" title="Prova nella pagina" aria-label="Prova" onClick={() => play(node.id, m.id, 0)}><Play size={13} /></button><button className="ic" title="Duplica" aria-label="Duplica interazione" onClick={() => { const id = uid('m'); if (save([...all, { ...structuredClone(m), id }])) setOpen(id) }}><Copy size={13} /></button><button className="ic" title="Elimina" aria-label="Togli interazione" onClick={() => save(all.filter(x => x !== m))}><Trash2 size={13} /></button></div>
      {on && <Editor node={node} m={m} put={(p, once) => save(all.map(x => x.id === m.id ? { ...x, ...p } : x), once ? '' : node.id + m.id + Object.keys(p))} />}</div> })}
    {adding || !list.length ? <div className="sec"><h3>Quando si muove?</h3><div className="trig">{(['load', 'scroll', 'scrub', 'hover', 'click', 'mouse', 'event'] as const).map(x => { const I = ICONS[x]; return <button key={x} onClick={() => add(x)}><I size={15} />{TRIGGERS[x]}</button> })}</div>{adding && <button className="mini" onClick={() => setAdding(false)}>Annulla</button>}</div>
      : <div className="sec"><button className="btn" onClick={() => setAdding(true)}><Plus size={13} />Aggiungi interazione</button></div>}
    {rest.length > 0 && <div className="sec"><h3>Altre in questa sezione</h3><div className="trig">{rest.map(m => { const I = ICONS[m.trigger]; return <button key={m.id} onClick={() => goTo(node, m)}><I size={15} />{m.part ? partName(node, m.part) : 'Tutta la sezione'}<small>{TRIGGERS[m.trigger].toLowerCase()}</small></button> })}</div></div>}
  </>
}
/** Dalle altre interazioni della sezione alla parte giusta: la prima voce, se è un elenco. */
function goTo(node: CmsNode, m: Motion) {
  const s = studio.s, inside = s.sel && studio.selected()?.node !== node && s.inner === node.id
  if (!inside && s.sel !== node.id) studio.reveal(node.id)
  studio.set({ inner: inside ? node.id : null, path: m.part?.replaceAll('*', '0') ?? null, tab: 'motion', inspector: true, computed: null })
}

function Range({ l, v, max, step = 0.05, min = 0, unit = 's', on }: { l: string; v: number; max: number; step?: number; min?: number; unit?: string; on: (n: number) => void }) {
  return <Row label={l}><div className="range"><input type="range" aria-label={l} min={min} max={max} step={step} value={v} onChange={e => on(+e.target.value)} /><output>{+v.toFixed(2)} {unit}</output></div></Row>
}
/** Un tempo in secondi: si scrive, o si cambia con le frecce (Maiusc per passi più grandi). */
function Sec({ label, value, min = 0, off, on }: { label: string; value: number; min?: number; off?: boolean; on: (n: number) => void }) {
  const [t, setT] = useState<string | null>(null), put = (n: number) => on(Math.max(min, Math.min(60, +n.toFixed(2))))
  return <label className="tm"><span className="lab">{label}</span><span className="cs-n"><input type="text" inputMode="decimal" aria-label={label} disabled={off} value={t ?? String(+value.toFixed(2))} onFocus={e => e.currentTarget.select()} onBlur={() => setT(null)}
    onChange={e => { const x = e.target.value.replace(',', '.'); setT(x); if (/^\d*\.?\d+$/.test(x)) put(+x) }}
    onKeyDown={e => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) return e.currentTarget.blur(); const k = e.key === 'ArrowUp' ? 1 : e.key === 'ArrowDown' ? -1 : 0; if (k) { e.preventDefault(); setT(null); put(value + k * (e.shiftKey ? .5 : .05)) } }} /><small>s</small></span></label>
}

/** La linea del tempo. Trascini una barra per dire quando parte, il bordo destro per dire quanto dura. Con lo scroll conta la proporzione, non i secondi. */
function Timeline({ bars, names, sel, onSel, onMove, onSize, still, scroll, id }: { bars: Bar[]; names: string[]; sel: number; onSel: (i: number) => void; onMove: (i: number, from: number) => void; onSize: (i: number, len: number) => void; /** la prima barra resta all'inizio */ still: boolean; scroll: boolean; id: string }) {
  const box = useRef<HTMLDivElement>(null), head = useRef<HTMLElement>(null), end = Math.max(...bars.map(b => b.to)), [hold, setHold] = useState<{ i: number; size: boolean; x: number; at: number; max: number } | null>(null)
  // mentre trascini la scala resta ferma, altrimenti la barra scapperebbe dal cursore
  const max = hold?.max ?? (scroll ? end : Math.max(1, Math.ceil(end * 4 + 1) / 4)), pc = (n: number) => `${n / max * 100}%`, gap = [.1, .25, .5, 1, 2, 5, 10].find(g => max / g <= 6) ?? 20, { playing } = useStudio()
  useEffect(() => {
    if (playing?.id !== id || !head.current) return
    const a = head.current.animate([{ left: '0%', opacity: 1 }, { left: pc(end), opacity: 1 }], { duration: end * 1000 }); return () => a.cancel()
  }, [playing])
  const at = (e: React.PointerEvent) => { const w = box.current!.getBoundingClientRect().width, h = hold!; return Math.round((h.at + (e.clientX - h.x) / w * h.max) / .05) * .05 }
  const grab = (e: React.PointerEvent, i: number, size: boolean) => { if (e.button) return; e.stopPropagation(); e.currentTarget.setPointerCapture(e.pointerId); onSel(i); if (!size && !i && still) return; setHold({ i, size, x: e.clientX, at: size ? bars[i].to - bars[i].from : bars[i].from, max }) }
  const move = (e: React.PointerEvent) => { if (!hold) return; hold.size ? onSize(hold.i, Math.max(.05, Math.min(60, at(e)))) : onMove(hold.i, Math.max(0, Math.min(60, at(e)))) }, drop = () => setHold(null)
  const key = (e: React.KeyboardEvent, i: number) => { const k = e.key === 'ArrowRight' ? .05 : e.key === 'ArrowLeft' ? -.05 : 0; if (!k) return; e.preventDefault(); e.stopPropagation(); e.shiftKey ? onSize(i, Math.max(.05, bars[i].to - bars[i].from + k)) : (i || !still) && onMove(i, Math.max(0, bars[i].from + k)) }
  return <div className="tml"><div className="tml-r" aria-hidden="true">{scroll ? ['inizio', 'metà', 'fine'].map((x, i) => <span key={x} style={{ left: `${i * 50}%` }} data-end={i === 2 || undefined}>{x}</span>) : Array.from({ length: Math.floor(max / gap + .001) + 1 }, (_, i) => <span key={i} style={{ left: pc(i * gap) }} data-end={i * gap > max * .92 || undefined}>{+(i * gap).toFixed(2)}</span>)}</div>
    <div className="tml-b" ref={box}>{bars.map((b, i) => <div className="tml-l" key={i}><button type="button" className="tml-i" aria-pressed={sel === i} aria-label={`Passo ${i + 1}, ${names[i] || 'vuoto'}: ${scroll ? '' : `parte a ${secs(b.from)}, `}dura ${secs(b.to - b.from)}`} title={i || !still ? 'Trascina per spostare. Dal bordo destro cambi la durata.' : 'Dal bordo destro cambi la durata.'} style={{ left: pc(b.from), width: pc(b.to - b.from) }} onClick={() => onSel(i)} onPointerDown={e => grab(e, i, false)} onPointerMove={move} onPointerUp={drop} onPointerCancel={drop} onKeyDown={e => key(e, i)}><span>{names[i] || `Passo ${i + 1}`}</span><i onPointerDown={e => grab(e, i, true)} onPointerMove={move} onPointerUp={drop} onPointerCancel={drop} /></button></div>)}<b className="tml-h" ref={head} /></div></div>
}

const line = (f: (t: number) => number, w: number, h: number, y: (v: number) => number) => Array.from({ length: 61 }, (_, i) => `${i ? 'L' : 'M'}${(i / 60 * w).toFixed(1)} ${y(f(i / 60)).toFixed(1)}`).join('')
/** La curva di GSAP: si sceglie, si ritocca con le due maniglie o si scrive. Sotto è il tempo, in altezza quanto manca all'arrivo. */
function Curve({ v, on, done }: { v: string; on: (s: string) => void; done: () => void }) {
  const svg = useRef<SVGSVGElement>(null), [drag, setDrag] = useState<0 | 1 | null>(null), W = 240, H = 130, P = 34, f = easeFn(v) ?? (t => t), b = nearBez(v), Y = (n: number) => P + (1 - n) * (H - 2 * P)
  const put = (i: 0 | 1, x: number, y: number) => { const n = [...b!] as Bez; n[i * 2] = Math.max(0, Math.min(1, x)); n[i * 2 + 1] = Math.max(-.5, Math.min(1.5, y)); on(bezText(n)) }
  const move = (e: React.PointerEvent) => { if (drag === null) return; const r = svg.current!.getBoundingClientRect(); put(drag, (e.clientX - r.left) / r.width, 1 - ((e.clientY - r.top) / r.height * H - P) / (H - 2 * P)) }
  const free = !CURVES.some(([e]) => e === v)
  return <div className="cur"><div className="cur-b"><svg ref={svg} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Curva: ${CURVES.find(([e]) => e === v)?.[1] ?? v}`}><path className="cur-g" d={`M0 ${Y(0)}H${W}M0 ${Y(1)}H${W}`} />{b && <path className="cur-t" d={`M0 ${Y(0)}L${b[0] * W} ${Y(b[1])}M${W} ${Y(1)}L${b[2] * W} ${Y(b[3])}`} />}<path className="cur-l" d={line(f, W, H, Y)} /></svg>
    {b && ([0, 1] as const).map(i => <button key={i} type="button" className="cur-m" aria-label={`Maniglia ${i ? "dell'arrivo" : 'della partenza'}: ${b[i * 2]}, ${b[i * 2 + 1]}. Frecce per spostarla`} style={{ left: `${b[i * 2] * 100}%`, top: `${Y(b[i * 2 + 1]) / H * 100}%` }} onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); setDrag(i) }} onPointerMove={move} onPointerUp={() => { if (drag !== null) done(); setDrag(null) }} onPointerCancel={() => setDrag(null)}
      onKeyDown={e => { const d = ({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] } as Record<string, number[]>)[e.key]; if (d) { e.preventDefault(); e.stopPropagation(); const k = e.shiftKey ? .1 : .02; put(i, b[i * 2] + d[0] * k, b[i * 2 + 1] + d[1] * k) } }} />)}</div>
    <div className="cur-p" role="group" aria-label="Curve pronte">{CURVES.map(([e, l]) => <button key={e} type="button" aria-pressed={v === e} title={e} onClick={() => { on(e); done() }}><svg viewBox="0 0 48 30" aria-hidden="true"><path d={line(easeFn(e)!, 44, 30, n => 24 - n * 18)} transform="translate(2 0)" /></svg>{l}</button>)}</div>
    <Row label={free ? 'Su misura' : 'Valore'}><Txt label="Valore della curva" commit value={v} placeholder="0.16,1,0.3,1" onChange={x => { const z = bezOf(x), s = z ? bezText(z) : x.trim(); if (!easeFn(s)) return studio.toast('Curva non riconosciuta. Es. power3.out, back.out(1.7) o 0.16,1,0.3,1', true); on(s); done() }} /></Row></div>
}
function VarsEditor({ vars, on }: { vars: Vars; on: (v: Vars) => void }) {
  const [add, setAdd] = useState(!Object.keys(vars).length), num = (v: string) => /^-?\d*\.?\d+$/.test(v) ? Number(v) : v
  return <>{Object.entries(vars).map(([k, v]) => <Row key={k} label={ANIMATABLE[k]?.label ?? k} set onReset={() => { const { [k]: _, ...r } = vars; on(r) }}>{/olor$/i.test(k) ? <ColorInput label={ANIMATABLE[k]?.label ?? k} value={String(v)} onChange={x => on({ ...vars, [k]: x || 'transparent' })} /> : <Len raw label={ANIMATABLE[k]?.label ?? k} value={String(v)} placeholder={ANIMATABLE[k]?.rest} onChange={x => x !== '' && on({ ...vars, [k]: num(x) })} />}</Row>)}
    {add ? <div className="chips">{Object.entries(ANIMATABLE).filter(([k]) => !(k in vars)).map(([k, a]) => <button key={k} onClick={() => { on({ ...vars, [k]: num(a.rest) }); setAdd(false) }}>{a.label}</button>)}</div> : <button className="mini" onClick={() => setAdd(true)}><Plus size={12} />Proprietà</button>}</>
}
const rested = (v: Vars): Vars => Object.fromEntries(Object.keys(v).map(k => { const r = ANIMATABLE[k]?.rest ?? '0'; return [k, /^-?[\d.]+$/.test(r) ? Number(r) : r] }))

function Editor({ node, m, put }: { node: CmsNode; m: Motion; put: (p: Partial<Motion>, /** una mossa a sé per l'annulla */ once?: boolean) => void }) {
  const { doc } = useStudio(), [at, setAt] = useState(0), mode = modeOf(m), scrub = m.trigger === 'scrub', mouse = m.trigger === 'mouse', split = doc!.plugins.split?.on, root = studio.root()
  const others = root ? reachable(doc!, root).filter(n => n.id !== node.id && find(doc!, n.id)?.owner.id === studio.s.view.id) : [], steps = m.steps ?? [], bars = barsOf(m, scrub), i = Math.min(at, steps.length), step = steps[i - 1], bar = bars[i]
  const up = (k: number, p: Partial<MotionStep>) => put({ steps: steps.map((s, j) => j === k - 1 ? { ...s, ...p } : s) }), r2 = (n: number) => +n.toFixed(2)
  const rows = !!m.part?.includes('*') && !['hover', 'click'].includes(m.trigger), many = m.target !== 'self' || rows
  const from = (k: number, t: number) => k ? up(k, { gap: r2(Math.max(scrub ? 0 : m.delay, t) - bars[k - 1].to) }) : put({ delay: r2(t) }), len = (k: number, d: number) => k ? up(k, { duration: r2(d) }) : put({ duration: r2(d) }), again = () => play(node.id, m.id)
  const top = m.start === undefined ? 88 : Number(m.start.match(/^top (\d+)%$/)?.[1] ?? NaN)
  return <div className="sec nest">
    <Row label="Quando"><Sel label="Quando" value={m.trigger} options={Object.entries(TRIGGERS).map(([value, label]) => ({ value, label }))} onChange={v => put({ trigger: v as Motion['trigger'], ...(v === 'event' && !m.event ? { event: 'mio-evento' } : {}) })} /></Row>
    {m.trigger === 'event' && <Row label="Evento" help="Dal codice: window.dispatchEvent(new Event('nome'))"><Txt label="Nome dell'evento" commit value={m.event ?? ''} onChange={event => put({ event })} /></Row>}
    {m.trigger === 'click' && <Row label="Al clic"><Sel label="Al clic" value={m.action ?? 'toggle'} options={[{ value: 'toggle', label: 'Avanti, poi indietro' }, { value: 'restart', label: 'Ricomincia ogni volta' }]} onChange={v => put({ action: v as 'toggle' })} /></Row>}
    {m.trigger === 'scroll' && !Number.isNaN(top) && <><Range l="Soglia" v={100 - top} max={90} step={1} unit="%" on={n => put({ start: n === 12 ? undefined : `top ${100 - n}%` })} /><p className="help">Parte quando è entrato nello schermo del {100 - top}%, dal basso.</p></>}
    {m.trigger === 'scroll' && <Check label="Ripeti ogni volta che rientra in vista" value={!!m.replay} onChange={replay => put({ replay: replay || undefined })} />}
    {scrub && <Check label="Blocca l'elemento a schermo mentre dura" value={!!m.pin} onChange={pin => put({ pin: pin || undefined })} />}
    <Row label="Cosa"><Sel label="Su cosa" value={m.target} options={[{ value: 'self', label: rows ? 'Una voce alla volta' : 'Tutto insieme' }, ...(m.part && m.target !== 'children' ? [] : [{ value: 'children', label: 'Un pezzo alla volta' }]), ...(split || ['words', 'lines', 'chars'].includes(m.target) ? [{ value: 'words', label: 'Parola per parola' }, { value: 'lines', label: 'Riga per riga' }, { value: 'chars', label: 'Lettera per lettera' }] : [])]} onChange={v => { put({ target: v as Motion['target'] }); again() }} /></Row>
    {many && !mouse && <Range l="Distanza" v={m.stagger} max={0.5} step={0.01} on={stagger => put({ stagger })} />}
    {many && !mouse && <Row label="Ordine"><Sel label="Ordine" value={m.staggerFrom ?? 'start'} options={[['start', 'Dal primo'], ['end', "Dall'ultimo"], ['center', 'Dal centro'], ['edges', 'Dai bordi'], ['random', 'A caso']].map(([value, label]) => ({ value, label }))} onChange={v => put({ staggerFrom: v as Motion['staggerFrom'] })} /></Row>}
    {mouse ? <><h4>Quanto si muove</h4><VarsEditor vars={m.vars} on={vars => put({ vars })} /><Range l="Morbidezza" v={m.duration} max={3} on={duration => put({ duration })} /></> : <>
      <h4>Tempi<button className="mini" onClick={() => { put({ steps: [...steps, { id: uid('p'), vars: rested(steps.at(-1)?.vars ?? m.vars), duration: 0.6, ease: 'power2.inOut', gap: 0 }] }, true); setAt(steps.length + 1) }}><Plus size={12} />Passo</button></h4>
      <Timeline id={m.id} bars={bars} names={[nameOf(m.vars), ...steps.map(s => nameOf(s.vars))]} sel={i} onSel={setAt} onMove={from} onSize={len} still={scrub} scroll={scrub} />
      {!scrub && <div className="tms"><Sec label="Parte a" value={bar.from} on={t => from(i, t)} /><Sec label="Dura" min={.01} value={bar.to - bar.from} on={d => len(i, d)} /></div>}
      {scrub && <p className="help">La durata la decide chi scorre: qui conta quanto spazio prende ogni passo.</p>}
      <div className="stp"><h4>{steps.length ? `Passo ${i + 1}` : 'Movimento'}{step && <button className="mini" aria-label={`Togli passo ${i + 1}`} onClick={() => { put({ steps: steps.filter(s => s !== step) }, true); setAt(i - 1) }}><Trash2 size={12} />Togli</button>}</h4>
        {step ? <><p className="help">Poi arriva a:</p><VarsEditor key={step.id} vars={step.vars} on={vars => up(i, { vars })} /></> : <>
          <Seg label="Direzione" value={mode} options={[['from', 'Parte da'], ['to', 'Arriva a'], ['fromTo', 'Da, a']]} onChange={v => v && put({ mode: v as Motion['mode'], ...(v === 'fromTo' && !m.to ? { to: rested(m.vars) } : {}) })} />
          <VarsEditor key={m.id} vars={m.vars} on={vars => put({ vars })} />{mode === 'fromTo' && <><p className="help">Arriva a:</p><VarsEditor vars={m.to ?? {}} on={to => put({ to })} /></>}</>}</div>
      <h4>Curva</h4><Curve key={step?.id ?? m.id} v={(step ?? m).ease} on={ease => step ? up(i, { ease }) : put({ ease })} done={again} /></>}
    <details className="more" open={!!(m.devices || m.on || m.repeat || (scrub && (m.start || m.end)) || Number.isNaN(top))}><summary>Altre opzioni</summary><div className="stackf">
      {!mouse && !scrub && m.trigger !== 'scroll' && <><Row label="Ripeti"><Sel label="Ripetizioni" value={String(m.repeat ?? 0)} options={[['0', 'Una volta'], ['1', '2 volte'], ['2', '3 volte'], ['4', '5 volte'], ['-1', 'Senza fine']].map(([value, label]) => ({ value, label }))} onChange={v => put({ repeat: +v || undefined })} /></Row>{!!m.repeat && <><Check label="Avanti e indietro" value={!!m.yoyo} onChange={yoyo => put({ yoyo: yoyo || undefined })} /><Range l="Pausa" v={m.repeatDelay ?? 0} max={5} on={repeatDelay => put({ repeatDelay: repeatDelay || undefined })} /></>}</>}
      {(scrub || Number.isNaN(top)) && <Row label="Inizia"><Txt label="Inizio" commit value={m.start ?? ''} placeholder={scrub ? 'top bottom' : 'top 88%'} onChange={start => put({ start: start || undefined })} /></Row>}
      {scrub && <><Row label="Finisce"><Txt label="Fine" commit value={m.end ?? ''} placeholder="center center" onChange={end => put({ end: end || undefined })} /></Row><Range l="Ritardo" v={m.scrub ?? 0} max={3} on={n => put({ scrub: n || undefined })} /></>}
      <Row label="Dispositivi"><Sel label="Dispositivi" value={m.devices ?? ''} options={[{ value: '', label: 'Tutti' }, { value: 'desktop', label: 'Solo desktop' }, { value: 'mobile', label: 'Solo tablet e mobile' }]} onChange={v => put({ devices: (v || undefined) as Motion['devices'] })} /></Row>
      {!m.part && <Row label="Si muove"><Sel label="Elemento animato" value={m.on ?? ''} options={[{ value: '', label: 'Questo elemento' }, ...others.map(n => ({ value: n.id, label: studio.label(n) }))]} onChange={on => put({ on: on || undefined })} /></Row>}</div></details>
  </div>
}
