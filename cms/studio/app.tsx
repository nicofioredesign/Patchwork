import { doppioni } from '../core/typography.ts'
import { elenchi } from '../core/elenchi.ts'
import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Fingerprint, ChevronDown, Bot, LayoutDashboard, Contact, Blocks, SquareSplitHorizontal, Languages as LanguagesIcon, Database, Moon, Sun, UsersRound, ArrowLeft, Lock, LockOpen, Minus, Component as ComponentIcon, FileText, Images, FolderOpen, History as HistoryIcon, ListTree, Palette as PaletteIcon, Play, Plus, Puzzle, Redo2, Search, Settings, PanelRightClose, PanelRightOpen, Square, ShieldCheck, Undo2, type LucideIcon , LogOut } from 'lucide-react'
import { BREAKPOINTS } from '../core/types.ts'
import { find } from '../core/ops.ts'
import { openSettings, until } from './common.ts'
import { fontLink, fontsCss } from '../core/fonts.ts'
import { aBlocchi, MODULES, allowed, shown } from '../core/modules.ts'
import { Boundary } from '../runtime/boundary.tsx'
import { CompareBar } from './compare.tsx'
import { CanvasSettings, VisionFilter } from './canvas-settings.tsx'
import { matrix } from '../core/view.ts'
import { presetOf, screenOf } from '../core/devices.ts'
import { langName } from '../core/i18n.ts'
import type { Peer } from './adapter.ts'
import { pageOptions } from '../core/pages.ts'
import { LeftPanel, TITLES } from './left.tsx'
import { Inspector } from './right.tsx'
import { DEVICES, vaiSu } from './common.ts'
import { Percorso } from './percorso.tsx'
import { Lingua } from './lingua.tsx'
import { entra, siPuo } from './passkey.tsx'
import { ACCANTO, apre, disegna, peerColor, scrive, UNITI, unione, studio, useStudio, type S, type Panel } from './state.ts'

const HeatBar = lazy(() => import('./stats.tsx').then(m => ({ default: m.HeatBar })))
const Publish = lazy(() => import('./publish.tsx').then(m => ({ default: m.Publish })))
const RAIL: ([Panel, LucideIcon] | null)[] = [['stats', LayoutDashboard], null, ['add', Plus], ['pages', FileText], ['collections', Database], ['tree', ListTree], ['components', ComponentIcon], null, ['palette', PaletteIcon], ['files', FolderOpen], ['images', Images], null, ['contacts', Contact], ['seo', Search], ['languages', LanguagesIcon], ['check', ShieldCheck], null, ['assistant', Bot], ['plugins', Puzzle]]
/** Riaprendo un'icona con più schede si torna a quella di prima. */
const ultima: Partial<Record<Panel, Panel>> = {}
/** In fondo a sinistra: versioni e impostazioni. */
const BOTTOM: [Panel, LucideIcon][] = [['history', HistoryIcon], ['access', UsersRound], ['settings', Settings]]

export function App() {
  const s = useStudio(), [invite, setInvite] = useState(() => location.hash.match(/^#invito=([\w-]+)$/)?.[1] ?? ''), [mail, setMail] = useState<string | null>(null), [reset, setReset] = useState(() => location.hash.match(/^#nuova-password=([\w-]+\.[\w-]+)$/)?.[1] ?? '')
  useEffect(() => {
    if (innerWidth < 1100) studio.set({ inspector: false, panel: null, device: innerWidth < 700 ? 'mobile' : 'base' })
    studio.load()
    const key = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement
      if (/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) && (t as HTMLInputElement).type !== 'checkbox') return
      const mod = e.metaKey || e.ctrlKey
      if (mod && e.key === 'c' && getSelection()?.toString()) return
      if (studio.s.compare && [' ', 'ArrowLeft', 'ArrowRight'].includes(e.key) && !(t.tagName === 'BUTTON' && e.key === ' ')) { e.preventDefault(); studio.key({ key: e.key, mod, shift: e.shiftKey, alt: e.altKey }); return }
      if ((mod || e.altKey || (e.shiftKey && /^[rg]$/i.test(e.key)) || ['Escape', 'Delete', 'Backspace'].includes(e.key)) && studio.key({ key: e.key, mod, shift: e.shiftKey, alt: e.altKey })) e.preventDefault()
    }
    const stop = (e: DragEvent) => { e.preventDefault() }
    const drop = (e: DragEvent) => { e.preventDefault(); if (e.dataTransfer?.files.length && scrive(studio.s)) { studio.upload([...e.dataTransfer.files]); studio.set({ panel: 'files' }) } }
    addEventListener('keydown', key); addEventListener('dragover', stop); addEventListener('drop', drop)
    return () => { removeEventListener('keydown', key); removeEventListener('dragover', stop); removeEventListener('drop', drop) }
  }, [])
  const door = invite && studio.api.enter ? <Invite code={invite} done={() => setInvite('')} />
    : reset && studio.api.reset ? <NewPassword code={reset} done={m => { setMail(m ?? ''); setReset('') }} />
    : /* con una password appena scelta si entra con quella, anche se nel browser è aperto un link temporaneo */ s.login || mail !== null ? <Login mail={mail ?? ''} fresco={mail !== null} />
    : s.fatal ? <div className="gate"><h1>Lo studio non si apre</h1><p>{s.fatal}</p><button className="btn pri" onClick={() => studio.load()}>Riprova</button></div>
    : !s.doc ? <div className="gate"><p>Apro il sito…</p></div> : null
  if (door || !s.doc) return <main className="door">{door}{!!door && <Lingua door />}</main>
  // i font del sito servono anche qui, per le anteprime nei pannelli
  const fonts = fontsCss(s.doc)
  const doppi = doppioni(s.doc.type).length
  const play = s.mode === 'play' || !!s.compare || !!s.heat, rail = RAIL.filter(r => (!r || apre(s, r[0])) && (!r || shown(s.doc!, r[0]) || ((r[0] === 'add' || r[0] === 'tree') && allowed(s.doc!, r[0]) && !!studio.root() && (s.view.kind === 'component' || aBlocchi(studio.root()!))) || (r[0] === 'collections' && allowed(s.doc!, 'collections') && elenchi(s.doc!, s.schema).length > 0)) && !(r?.[0] === 'stats' && (s.guest || !studio.api.stats))).filter((r, i, l) => r || (i > 0 && l[i - 1] && l.slice(i).some(Boolean)))
  return <div className="app" data-play={play || undefined} data-cmp={s.compare || s.heat ? '' : undefined} data-bar={s.canvas.bar} data-accanto={(!play && s.panel && ACCANTO.includes(s.panel)) || undefined}>
    <style>{fonts}</style>{(s.doc.fonts ?? []).filter(f => !f.faces?.length).map(f => <link key={f.id} rel="stylesheet" href={fontLink(f)} />)}
    <Top />
    {!play && <nav className="rail" aria-label="Pannelli">{rail.map((r, i) => { if (!r) return <hr key={i} />; const [p, I] = r, u = UNITI[p], dentro = u ? unione(s.panel) === u : s.panel === p, nome = u && u.schede.filter(([x]) => shown(s.doc!, x)).length > 1 ? u.nome : TITLES[p], segno = p === 'palette' && doppi; if (u && dentro) ultima[p] = s.panel!; return <button key={p} aria-pressed={dentro} aria-label={nome} data-tip={segno ? `${nome}: ${doppi} stili di testo da unificare` : nome} data-n={segno || undefined} onClick={() => studio.set({ panel: dentro ? null : ultima[p] && shown(s.doc!, ultima[p]!) ? ultima[p]! : p })}><I size={18} strokeWidth={1.6} /></button> })}{!s.lock && s.role === 'full' && MODULES.some(m => !shown(s.doc!, m.id)) && <button aria-label="Aggiungi strumenti" data-tip="Aggiungi strumenti" onClick={() => openSettings('modules')}><Blocks size={18} strokeWidth={1.6} /></button>}<span className="push" /><button aria-label={studio.light ? 'Passa al tema scuro' : 'Passa al tema chiaro'} data-tip={studio.light ? 'Tema scuro' : 'Tema chiaro'} onClick={() => studio.setTheme(studio.light ? 'dark' : 'light')}>{studio.light ? <Moon size={18} strokeWidth={1.6} /> : <Sun size={18} strokeWidth={1.6} />}</button>{BOTTOM.filter(([p]) => apre(s, p) && !(p === 'access' && (s.guest || (s.role === 'view' && !s.me)))).map(([p, I]) => <button key={p} aria-pressed={s.panel === p} aria-label={TITLES[p]} data-tip={TITLES[p]} onClick={() => studio.set({ panel: s.panel === p ? null : p })}><I size={18} strokeWidth={1.6} /></button>)}{s.guest && !studio.api.asGuest && studio.api.logout && <button aria-label="Esci dal link temporaneo" data-tip="Esci dal link temporaneo" onClick={async () => { await studio.flush(); await studio.api.logout!(); location.reload() }}><LogOut size={18} strokeWidth={1.6} /></button>}</nav>}
    {!play && (!s.panel || apre(s, s.panel)) && <Boundary reset={s.panel} fallback={(e, again) => <section className="left"><Oops e={e} again={again} /></section>}><LeftPanel /></Boundary>}
    <Canvas />
    {!play && s.inspector && <Boundary reset={`${s.sel}${s.tab}${s.rev}`} fallback={(e, again) => <aside className="right"><Oops e={e} again={again} /></aside>}><Inspector /></Boundary>}
    {s.jobs.length > 0 && s.panel !== 'files' && apre(s, 'files') && <button className="jobs" onClick={() => studio.set({ panel: 'files' })}>{s.jobs[0].stage} {s.jobs[0].name}{s.jobs[0].pct !== undefined ? ` ${Math.round(s.jobs[0].pct * 100)}%` : '…'}{s.jobs.length > 1 ? ` e altri ${s.jobs.length - 1}` : ''}</button>}
    {/* la zona degli avvisi c'è sempre: uno screen reader legge solo quello che cambia dentro */}
    <div role="status">{s.toast && <div className="toast" key={s.toast.n} data-bad={s.toast.bad || undefined}>{s.toast.text}</div>}</div>
  </div>
}

/** Un pannello che non si apre non deve chiudere tutto lo studio. Dopo un aggiornamento del sito i pannelli mai aperti non si trovano più: basta ricaricare. */
export function Oops({ e, again }: { e: Error; again: () => void }) {
  const old = /import|module|chunk|Failed to fetch/i.test(e.message)
  return <div className="empty oops" role="alert"><p>{old ? 'Lo studio è stato aggiornato, oppure manca la connessione.' : 'Questa parte dello studio ha avuto un problema.'}</p><p className="help">{studio.s.save === 'saved' ? 'Quello che hai fatto è salvato in bozza.' : 'Prima di ricaricare provo a salvare le ultime modifiche.'}</p><div className="btns">{!old && <button className="btn" onClick={again}>Riprova</button>}<button className="btn pri" onClick={async () => { try { await studio.settled() } catch { /* se non riesce a salvare, il browser avvisa prima di chiudere */ } location.reload() }}>Ricarica lo studio</button></div></div>
}

function Top() {
  const s = useStudio(), doc = s.doc!, [ask, setAsk] = useState(false), play = s.mode === 'play'
  const dirty = s.rev !== s.publishedRev || s.save !== 'saved', comp = s.view.kind === 'component' ? doc.components.find(c => c.id === s.view.id) : null
  useEffect(() => { document.title = `${doc.site.name}, Patchwork` }, [doc.site.name])
  return <header className="top">
    <div className="top-l"><h1>Patchwork</h1>
      {comp ? <button className="btn" onClick={() => studio.open({ kind: 'page', id: doc.pages[0].id })}><ArrowLeft size={13} />Esci da {comp.name}</button>
        : null}
      {!!doc.site.locales?.length && <select className="lang" aria-label="Lingua mostrata" data-on={s.locale || undefined} value={s.locale} onChange={e => studio.set({ locale: e.target.value })}>{['', ...doc.site.locales.map(l => l.code)].map(c => <option key={c} value={c}>{langName(c || doc.site.lang)}</option>)}</select>}</div>
    <div className="dev-w"><CanvasSettings shown={frameSize(s, stage)} /><div className="seg dev" role="group" aria-label="Dispositivo">{DEVICES.map(([d, I]) => <button key={d} aria-pressed={s.device === d} data-d={d} aria-label={BREAKPOINTS[d].label} data-tip={BREAKPOINTS[d].label} onClick={() => vaiSu(d)}><I size={16} /></button>)}</div></div>
    <div className="top-r"><Peers />
      {disegna(s) && <button className="ic" aria-pressed={s.lock} aria-label="Blocca il design" data-tip={s.lock ? 'Design bloccato: solo contenuti' : 'Blocca il design'} onClick={() => studio.set({ lock: !s.lock, panel: s.lock ? s.panel : 'pages' })}>{s.lock ? <Lock size={15} /> : <LockOpen size={15} />}</button>}
      {s.guest && <span className="guest">{s.guest.name}, {until(s.guest.exp)}</span>}{s.guest && studio.api.asGuest && <button className="btn" onClick={() => studio.api.asGuest!(null)}>Torna al tuo accesso</button>}
      {s.role !== 'view' && <span className="save" data-s={s.save}>{{ saved: studio.api.demo ? 'Demo' : 'Bozza salvata', saving: 'Salvo…', error: 'Non salvato, riprovo' }[s.save]}</span>}
      {s.role !== 'view' && <><button className="ic" aria-label="Annulla" data-tip="Annulla ⌘Z" disabled={!s.undo.length || !!(s.compare || s.heat)} onClick={studio.undo}><Undo2 size={16} /></button><button className="ic" aria-label="Ripeti" data-tip="Ripeti ⇧⌘Z" disabled={!s.redo.length || !!(s.compare || s.heat)} onClick={studio.redo}><Redo2 size={16} /></button></>}
      <button className="btn sq" disabled={!!(s.compare || s.heat)} aria-pressed={play} aria-label={play ? 'Torna a modificare' : 'Anteprima'} data-tip={play ? 'Torna a modificare' : 'Anteprima'} onClick={() => studio.set({ mode: play ? 'edit' : 'play' })}>{play ? <Square size={12} /> : <Play size={13} />}</button>
      {s.canPublish && <button className="btn pri" disabled={!dirty} aria-expanded={ask} onClick={() => setAsk(!ask)}>{dirty ? 'Pubblica' : 'Pubblicato'}{dirty && <ChevronDown size={12} />}</button>}
      {!play && <button className="btn sq" aria-label="Pannello proprietà" data-tip={s.inspector ? 'Nascondi la colonna di destra' : 'Mostra la colonna di destra'} aria-pressed={s.inspector} onClick={() => studio.set({ inspector: !s.inspector })}>{s.inspector ? <PanelRightClose size={15} /> : <PanelRightOpen size={15} />}</button>}
    </div>
    {ask && <Boundary fallback={(e, again) => <div className="pop" role="dialog" aria-label="Pubblica"><Oops e={e} again={again} /></div>}><Suspense><Publish close={() => setAsk(false)} /></Suspense></Boundary>}
  </header>
}

/** Spazio disponibile per il canvas: serve anche alla barra in alto, che mostra larghezza e scala vere. */
let stage = { w: 0, h: 0 }
function frameSize(s: S, box: { w: number; h: number }) { const f = intera(s, box), k = s.compare || s.heat ? 1 : s.lente; return { ...f, tall: f.tall * k, z: f.z * k } }
/** La pagina a schermo intero, prima dell'ingrandimento. */
function intera(s: S, box: { w: number; h: number }) {
  const v = s.canvas, p = presetOf(v.frame)
  if (p) { const d = screenOf(p, v.turned, v.bars), rim = p.kind === 'desktop' ? 10 : 12, w = d.w, h = d.view, z = v.scale ? v.scale / 100 : Math.min(1, (box.w - 2 * (rim + 16)) / d.w, (box.h - 2 * (rim + 16)) / d.h); return { w, h, full: false, tall: h, z: Math.max(z, .05), dev: { ...d, rim, kind: p.kind } } }
  const full = !v.width && (s.device === 'base' || s.device === 'wide'), pad = full ? 0 : 24, avail = Math.max(box.w - pad * 2, 1), tall = Math.max(box.h - pad * 2, 1)
  const w = v.width ?? (s.device === 'base' ? Math.min(1439, Math.max(avail, s.mode === 'play' ? 1000 : BREAKPOINTS.base.width)) : s.device === 'wide' ? Math.max(avail, BREAKPOINTS.wide.width) : BREAKPOINTS[s.device].width)
  const h = v.width ? 0 : s.device === 'mobile' ? Math.max(tall, 700) : s.device === 'tablet' ? Math.max(tall, 900) : s.device === 'landscape' ? 375 : 0
  return { w: Math.round(w), h, full, tall, z: v.scale ? v.scale / 100 : Math.min(1, avail / w, h ? tall / h : 1) }
}
function Canvas() {
  const s = useStudio(), box = useRef<HTMLDivElement>(null), [size, set] = useState(stage), v = s.canvas
  useLayoutEffect(() => { const el = box.current!, ro = new ResizeObserver(() => { stage = { w: el.offsetWidth, h: el.offsetHeight }; set(stage); studio.set({}) }); ro.observe(el); return () => ro.disconnect() }, [])
  const { w, h, full, tall, z, dev } = frameSize(s, size), hit = studio.selected()
  const grande = s.lente > 1 && !s.compare && !s.heat, dici = () => { const e = box.current!; studio.spazio = grande ? [e.scrollLeft, e.scrollTop, e.scrollWidth - e.clientWidth - e.scrollLeft, e.scrollHeight - e.clientHeight - e.scrollTop].map(x => Math.max(0, Math.floor(x))) : [0, 0, 0, 0]; studio.post({ t: 'zoom', z, spazio: studio.spazio }) }
  const prima = useRef<{ z: number; r: DOMRect } | null>(null)
  // il punto sotto al mouse, o il centro, resta dov'era mentre la pagina cresce
  useLayoutEffect(() => {
    const e = box.current!, f = studio.frame, p = prima.current; studio.zoom = z
    if (f && p && p.z !== z && grande) { const b = e.getBoundingClientRect(), a = studio.punto ?? { x: (b.left + b.width / 2 - p.r.left) / p.z, y: (b.top + b.height / 2 - p.r.top) / p.z }, r = f.getBoundingClientRect(); e.scrollBy({ left: r.left + a.x * z - (p.r.left + a.x * p.z), top: r.top + a.y * z - (p.r.top + a.y * p.z), behavior: 'instant' }) }
    if (f) prima.current = { z, r: f.getBoundingClientRect() }; dici()
  }, [z, w, h, tall, grande, size])
  useEffect(() => { const e = box.current!, on = (x: WheelEvent) => { if (!x.ctrlKey) return; x.preventDefault(); const r = studio.frame?.getBoundingClientRect(); studio.ingrandisci(studio.s.lente * Math.exp(-x.deltaY / 120), r ? { x: (x.clientX - r.left) / studio.zoom, y: (x.clientY - r.top) / studio.zoom } : null) }; e.addEventListener('wheel', on, { passive: false }); return () => e.removeEventListener('wheel', on) }, [])
  const inner = <iframe ref={el => { studio.frame = el }} aria-label="Pagina del sito" src={studio.api.previewUrl} style={{ width: w, height: h || tall / z, transform: `scale(${z})`, filter: v.vision === 'blur' ? 'blur(3px)' : matrix(v.vision) ? 'url(#cms-vision)' : undefined }} />
  const bar = (size: number) => ({ width: w, height: size, transform: `scale(${z})` }), site = s.doc!.site.url.replace(/^https?:\/\/|\/$/g, ''), phone = dev?.kind === 'mobile' && dev.bottom > 40
  return <main className="canvas" onClick={() => { if (s.panel && ACCANTO.includes(s.panel) && s.mode === 'edit') studio.set({ panel: null }) }} title={s.panel && ACCANTO.includes(s.panel) && s.mode === 'edit' ? 'Clicca per tornare alla pagina' : undefined}><div className="stage" ref={box} onScroll={() => { if (studio.frame) prima.current = { z, r: studio.frame.getBoundingClientRect() }; dici() }} data-d={full ? 'base' : dev ? 'vero' : v.width ? 'libero' : s.device} data-free={v.scale !== null || grande || undefined}><VisionFilter v={v.vision} />
    {/* la struttura resta la stessa con o senza cornice: spostare l'iframe lo ricaricherebbe */}
    <div className={dev ? 'dev-f' : undefined} style={dev ? { ['--r' as string]: `${dev.kind === 'desktop' ? 14 : dev.kind === 'tablet' ? 22 : 40}px`, ['--b' as string]: `${dev.rim}px` } : { width: w * z, height: h ? h * z : tall }}><div className={dev ? 'dev-s' : undefined} style={dev ? { width: w * z, height: dev.h * z } : undefined}>
      <div className="dev-t" style={{ height: (dev?.top ?? 0) * z }} aria-hidden="true">{!!dev?.top && <div style={bar(dev.top)}>{!phone && <span>{site}</span>}</div>}</div>
      <div className="dev-v" style={{ width: w * z, height: h ? h * z : tall }}>{inner}</div>
      <div className="dev-u" style={{ height: (dev?.bottom ?? 0) * z }} aria-hidden="true">{!!dev?.bottom && <div style={bar(dev.bottom)}>{phone && <span>{site}</span>}</div>}</div></div></div>
  </div>{s.heat ? <Suspense fallback={<footer className="crumbs cmp" />}><HeatBar /></Suspense> : s.compare ? <CompareBar /> : <footer className="crumbs"><Percorso /><span className="push" />{s.mode === 'edit' && s.view.kind === 'page' && s.rev !== s.publishedRev && studio.api.online && <button className="cmp-b" onClick={() => studio.compare()}><SquareSplitHorizontal size={13} />Confronta con online</button>}<span className="zoom">{w} px</span><div className="lente" role="group" aria-label="Ingrandimento"><button aria-label="Riduci" title={s.mode === 'play' ? 'Riduci ⌘−' : 'Riduci'} disabled={s.lente <= 1} onClick={() => studio.passo(false)}><Minus size={13} /></button><button aria-label={`${Math.round(z * 100)}%, mostra intera`} title={s.mode === 'play' ? 'Mostra intera ⌘0' : 'Mostra intera'} disabled={s.lente <= 1} onClick={() => studio.ingrandisci(1)}>{Math.round(z * 100)}%</button><button aria-label="Ingrandisci" title={s.mode === 'play' ? 'Ingrandisci ⌘+' : 'Ingrandisci'} disabled={s.lente >= 6} onClick={() => studio.passo(true)}><Plus size={13} /></button></div></footer>}</main>
}

/** Chi altro ha lo studio aperto. Un clic porta dove sta lavorando. */
function Peers() {
  const { peers, doc } = useStudio(), where = (p: Peer) => { const [k, id] = p.view.split(':'); return (k === 'page' ? doc!.pages.find(x => x.id === id)?.title : doc!.components.find(x => x.id === id)?.name) ?? '' }
  if (!peers.length) return null
  return <div className="peers" role="group" aria-label="Persone nello studio">{peers.slice(0, 5).map(p => <button key={p.name + p.tab} style={{ background: peerColor(p) }} aria-label={`${p.name}: vai dove sta lavorando`} data-tip={`${p.me ? 'Tu, in un\'altra finestra' : p.name}${where(p) ? `, ${where(p)}` : ''}${p.writing ? ', sta scrivendo' : ''}`} onClick={() => studio.follow(p)}>{p.name.replace(/[^\p{L}\s]/gu, '').trim().split(/\s+/).map(x => x[0]).slice(0, 2).join('').toUpperCase()}{p.writing && <i />}</button>)}{peers.length > 5 && <span>+{peers.length - 5}</span>}</div>
}

function Login({ mail, fresco }: { /** appena scelta la password: l'email c'è già, manca solo quella */ mail: string; /** si riparte da capo: ruolo e blocchi di chi c'era prima non restano */ fresco: boolean }) {
  const [email, setEmail] = useState(mail), [pw, setPw] = useState(''), [ticket, setTicket] = useState(''), [code, setCode] = useState(''), [err, setErr] = useState(''), [busy, setBusy] = useState(false), [lost, setLost] = useState(false), [sent, setSent] = useState(false)
  const inside = async () => { if (fresco) return location.reload(); studio.set({ login: false }); if (studio.s.doc) { await studio.flush(); await studio.load() } else await studio.load() }
  const back = () => { setLost(false); setSent(false); setErr('') }
  if (sent) return <div className="gate"><h1>Controlla la posta</h1><p>Se {email} è di un account, tra poco arriva un'email con il link per scegliere una nuova password. Vale 30 minuti.</p><p className="help">Non la trovi? Guarda nello spam.</p><button className="btn" onClick={back}>Torna all'accesso</button></div>
  return <form className="gate" onSubmit={async e => {
    e.preventDefault(); setBusy(true); setErr('')
    try {
      if (lost) { await studio.api.forgot!(email); setSent(true) }
      else if (ticket) { await studio.api.code!(ticket, code); await inside() }
      else { const r = await studio.api.login!(email, pw); setPw(''); if (r.ticket) setTicket(r.ticket); else await inside() }
    } catch (x: any) { setErr(x.message); if (x.status === 410) setTicket('') }
    setBusy(false)
  }}>
    <h1>{lost ? 'Password dimenticata' : 'Patchwork'}</h1>
    {ticket ? <><label htmlFor="code">Codice dall'app di autenticazione</label><input id="code" key="code" inputMode="numeric" autoComplete="one-time-code" autoFocus required value={code} onChange={e => setCode(e.target.value)} /><p className="help">Senza telefono puoi usare uno dei codici di riserva.</p></>
      : <>{lost && <p>Ti mandiamo un link per sceglierne una nuova.</p>}<label htmlFor="email">Email</label><input id="email" type="email" autoComplete="username" spellCheck={false} autoFocus={!mail || lost} required value={email} onChange={e => setEmail(e.target.value)} />{!lost && <><label htmlFor="pw">Password</label><input id="pw" type="password" autoComplete="current-password" autoFocus={!!mail} required value={pw} onChange={e => setPw(e.target.value)} /></>}</>}
    <button className="btn pri" disabled={busy}>{busy ? 'Un momento…' : lost ? 'Manda il link' : ticket ? 'Conferma' : 'Entra'}</button>{err && <p className="bad" role="alert">{err}</p>}
    {!ticket && !lost && studio.api.passkey && siPuo() && <button type="button" className="btn" disabled={busy} onClick={async () => { setBusy(true); setErr(''); try { if (await entra()) await inside() } catch (x: any) { setErr(x.message) } setBusy(false) }}><Fingerprint size={14} />Entra con una passkey</button>}
    {!ticket && studio.api.forgot && <button type="button" className="link" onClick={() => { lost ? back() : (setLost(true), setErr('')) }}>{lost ? 'Torna all\'accesso' : 'Password dimenticata?'}</button>}</form>
}
/** Chi arriva dal link nell'email. Il codice sta dopo il #: non passa dai log del server. */
function NewPassword({ code, done }: { code: string; done: (email?: string) => void }) {
  const [pw, setPw] = useState(''), [err, setErr] = useState(''), [busy, setBusy] = useState(false), [ok, setOk] = useState<{ email: string; twoFactor: boolean } | null>(null)
  // il codice non deve restare nella cronologia né nella barra degli indirizzi
  useEffect(() => { history.replaceState(null, '', location.pathname) }, [])
  if (ok) return <div className="gate"><h1>Password cambiata</h1><p>Ora entra con {ok.email} e la nuova password{ok.twoFactor ? ', poi con il codice dal telefono' : ''}. Le altre sessioni sono state chiuse.</p><button className="btn pri" onClick={() => done(ok.email)}>Vai all'accesso</button></div>
  return <form className="gate" onSubmit={async e => { e.preventDefault(); setBusy(true); setErr(''); try { setOk(await studio.api.reset!(code, pw)) } catch (x: any) { setErr(x.message) } setBusy(false) }}>
    <h1>Nuova password</h1><label htmlFor="npw">Almeno 12 caratteri</label><input id="npw" type="password" autoComplete="new-password" autoFocus required minLength={12} value={pw} onChange={e => setPw(e.target.value)} />
    <button className="btn pri" disabled={busy}>{busy ? 'Un momento…' : 'Salva'}</button>{err && <><p className="bad" role="alert">{err}</p><button type="button" className="link" onClick={() => done()}>Torna all'accesso</button></>}</form>
}
/** Chi arriva con un link temporaneo. Serve un clic: così le anteprime automatiche delle chat non consumano il link. */
function Invite({ code, done }: { code: string; done: () => void }) {
  const [err, setErr] = useState(''), [busy, setBusy] = useState(false)
  const leave = () => { history.replaceState(null, '', location.pathname); done() }
  return <div className="gate"><h1>Sei stato invitato</h1><p>Entri nello studio per un tempo limitato, senza creare un account.</p>
    <button className="btn pri" disabled={busy} onClick={async () => { setBusy(true); setErr(''); try { await studio.api.enter!(code); leave(); studio.set({ login: false }); await studio.load() } catch (e: any) { setErr(e.message) } setBusy(false) }}>{busy ? 'Un momento…' : 'Entra'}</button>
    {err && <><p className="bad" role="alert">{err}</p><button className="btn" onClick={leave}>Ho un account</button></>}</div>
}
