'use client'
import { tr } from '../core/lingua.ts'
import { barriers, nameOf, showBarrier } from './access.ts'
import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import type { CmsDoc, CmsNode, StateKey } from '../core/types.ts'
import type { Cms } from './define.ts'
import { forcedCss, pageCss, partKey, reachable } from '../core/css.ts'
import { entryOf, picsOf, type Entry, type Ref } from '../core/entries.ts'
import { repeatable, sideways, type Place } from '../core/arrange.ts'
import { find } from '../core/ops.ts'
import { Boundary } from './boundary.tsx'
import { fontLink } from '../core/fonts.ts'
import { EditingContext } from './editing.tsx'
import { MotionRunner } from './Motion.tsx'
import { startInline } from './inline.ts'
import { motionItems, runMotions } from './motion-engine.ts'
import { cambiaPezzo, pezzoDi, collectionOf, itemUrl, matchItem, sourceOf, type ItemRef } from '../core/collections.ts'
import { localize } from '../core/i18n.ts'
import { SEEN, type View, deviceAt } from '../core/view.ts'
import { creaSalto } from './salto.ts'
import { listGrid, slotsIn } from './measure.ts'
import { startOverlay, VIEW_CSS } from './overlay.ts'
import { startHeat, type Heat } from './heat.ts'
import { BannerView } from './Banner.tsx'
import { RenderNode } from './Render.tsx'
import { rect, segna, smarca, solido, sotto, voci } from './segna.ts'
import { valori } from './valori.ts'
import { mostra } from './sito.tsx'

/** Il canvas dell'editor: il sito vero, con i suoi CSS e i suoi componenti, comandato dallo studio via postMessage. */
interface State { /** mappa di clic e attenzione */ heat?: Heat | null; /** il banner da stilizzare */ banner?: { stats: boolean; marketing: boolean; others: boolean } | null; doc: CmsDoc; /** lingua mostrata; vuoto = la principale */ locale?: string; view: { kind: 'page' | 'component'; id: string }; sel: string | null; /** testo preciso dentro la sezione o il componente selezionato */ inner?: string | null; path?: string | null; mode: 'edit' | 'play'; lock?: boolean; /** la colonna di destra è aperta accanto alla pagina */ destra?: boolean; readonly?: boolean; /** confronto: niente riquadro al passaggio */ quiet?: boolean; /** tema dello studio, per la barra del testo */ light?: boolean; /** voce che riempie la pagina modello */ item?: ItemRef; canvas?: View; /** stato mostrato sull'elemento selezionato */ state?: StateKey | null; peers?: Mate[] }
interface Mate { name: string; color: string; sel: string; inner: string; path: string; writing: boolean }
let to = '*'
const send = (m: Record<string, any>) => window.parent.postMessage({ cms: true, ...m }, to)
const q = (id: string) => document.querySelector<HTMLElement>(`[data-n="${CSS.escape(id)}"]`)
/** L'elemento vero del testo selezionato; durante la scrittura è la sua copia. */
const sub = (id: string, inner?: string | null, path?: string | null) => {
  // un testo importato con il codice intero porta con sé il nome del suo blocco, ovunque si trovi
  if (path && !inner) { const own = document.querySelector<HTMLElement>(`[data-n="${CSS.escape(id)}"][data-field="${CSS.escape(path)}"]`); if (own) return own }
  let el = q(id); if (el && inner) el = el.querySelector<HTMLElement>(`[data-i="${CSS.escape(inner)}"]`) ?? el
  return el && path ? el.querySelector<HTMLElement>(`[data-field="${CSS.escape(path)}"]`) ?? el : el
}
const boxOf = (id: string) => { const e = q(id); return e ? rect(e) : undefined }
const fieldOf = (cms: Cms, type: string, path: string) => { const p = path.split('.'); let f: any = cms.schema.blocks.find(b => b.type === type)?.fields[p[0]]; for (let k = 2; k < p.length; k += 2) f = f?.fields?.[p[k]]; return f }
const getPath = (o: any, p: string) => p.split('.').reduce((v, k) => v?.[k], o)
/** Il riquadro di una voce d'elenco dentro una sezione: il più grande che contiene solo quella voce. */
const hostOf = (id: string, inner?: string | null) => { const h = q(id); return h && inner ? h.querySelector<HTMLElement>(`[data-i="${CSS.escape(inner)}"]`) ?? h : h }
function voiceEl(host: HTMLElement | null, list: string, i: number): HTMLElement | null {
  const all = host ? [...host.querySelectorAll<HTMLElement>(`[data-field^="${CSS.escape(list)}."]`)] : [], at = (e: HTMLElement) => +e.dataset.field!.slice(list.length + 1).split('.')[0], mine = all.filter(e => at(e) === i), other = all.filter(e => at(e) !== i)
  let el: HTMLElement | undefined = mine[0]; if (!el) return null
  for (;;) { const up: HTMLElement | null = el.parentElement; if (!up || up === host || other.some(o => up.contains(o)) || (!other.length && mine.every(m => el!.contains(m)))) return el; el = up }
}
/** Una foto della pagina che si può sostituire: di un elemento, di una sezione scritta a codice, di un componente o di una voce di collezione. */
interface Shot { ref: Ref & { from?: { collection: string; item: string; key: string } }; el: HTMLElement; empty: boolean }
const EDIT_CSS = `
[data-empty]{min-height:72px;outline:1px solid color-mix(in srgb,currentColor 35%,transparent);outline-offset:-1px}
[data-placeholder]{display:grid!important;place-items:center;min-height:140px;background:#8882;border:1px solid #8888;font:13px system-ui;color:#777}
[data-placeholder]::before{content:attr(data-placeholder)}[data-placeholder="Immagine"]::before{content:'Lascia qui una foto'}
[data-field],[data-n].c-text,[data-n].c-heading,[data-i].c-text,[data-i].c-heading{cursor:text}
[data-cms-shot]{cursor:grab}[data-cms-lift]{opacity:.35!important}[data-n] img:not([src]){background:#8882;min-height:80px}
.cms-o[data-l]{border-radius:0;display:grid;place-items:center}.cms-o[data-l]::after{content:attr(data-l);font:500 calc(12px*var(--cms-z,1))/1 system-ui;color:#fff;background:#2f6bff;padding:.5em .7em;border-radius:3px}
[data-blank]:empty::before{content:attr(data-blank);opacity:.35}
[data-cms-clone]{outline:0!important;cursor:text;white-space:pre-wrap!important;user-select:text!important}
.cms-w{position:fixed;pointer-events:none;z-index:2147482900;box-sizing:content-box;margin:calc(-2.5px*var(--cms-z,1)) calc(-5.5px*var(--cms-z,1));padding:calc(1px*var(--cms-z,1)) calc(4px*var(--cms-z,1));border:calc(1.5px*var(--cms-z,1)) solid #f0883e;border-radius:calc(3px*var(--cms-z,1))}
.cms-o{position:fixed;pointer-events:none;z-index:2147483000;display:none;box-sizing:border-box}
.cms-o i{position:absolute;left:calc(-1.5px*var(--cms-z,1));bottom:100%;font:500 calc(11px*var(--cms-z,1))/1 system-ui;font-style:normal;padding:.4em .55em;color:#fff;white-space:nowrap}
.cms-o[data-in] i{bottom:auto;top:0;left:0}
.cms-go{position:fixed;z-index:2147483100;box-sizing:border-box;height:calc(26px*var(--cms-z,1));padding:0 calc(10px*var(--cms-z,1));border:0;border-radius:calc(5px*var(--cms-z,1));background:#1e1e1e;color:#f0f0f0;font:500 calc(12px*var(--cms-z,1))/1 system-ui;letter-spacing:normal;text-transform:none;white-space:nowrap;cursor:pointer;box-shadow:0 2px 10px #0004}.cms-go[hidden]{display:none}.cms-go:hover{background:#383838}
.cms-acts{position:absolute;left:50%;top:100%;transform:translateX(-50%);display:flex;gap:calc(4px*var(--cms-z,1));pointer-events:auto}
.cms-add{pointer-events:auto;cursor:pointer;flex:none;box-sizing:border-box;width:calc(24px*var(--cms-z,1));height:calc(24px*var(--cms-z,1));border:calc(2px*var(--cms-z,1)) solid #fff;border-radius:calc(6px*var(--cms-z,1));background:#2f6bff;padding:0;display:grid;place-items:center;box-shadow:0 1px 4px #0005}
.cms-add::before{content:'';width:42%;height:42%;background:linear-gradient(#fff,#fff) center/100% 18% no-repeat,linear-gradient(#fff,#fff) center/18% 100% no-repeat}.cms-add.cms-grip{cursor:grab;touch-action:none}.cms-add.cms-grip::before{width:46%;height:58%;background:radial-gradient(circle,#fff 45%,#0000 52%) 0 0/50% 33.33%}.cms-o[data-c] .cms-add{background:#12805c}.cms-add:focus-visible{outline:2px solid #2f6bff;outline-offset:2px}`

export function CmsPreview({ cms, anyOrigin = false }: { cms: Cms; anyOrigin?: boolean }) {
  // fuori dalla demo i messaggi vanno solo allo studio dello stesso indirizzo
  if (typeof location !== 'undefined') to = anyOrigin ? '*' : location.origin
  const [st, setSt] = useState<State | null>(null)
  const stRef = useRef<State | null>(null); stRef.current = st
  const salto = useRef<ReturnType<typeof creaSalto> | null>(null), /** il prossimo clic è per il sito, non per l'editor */ libero = useRef(false), andando = useRef(0), /** quanto resta da spostare a sinistra, in alto, a destra, in basso, con la pagina ingrandita */ spazio = useRef([0, 0, 0, 0])
  const editing = useRef(false), zoom = useRef(1), mates = useRef<HTMLDivElement>(null)
  const refAt = useCallback((el: Element | null): ItemRef | undefined => {
    const s = stRef.current, [c, i] = (el?.closest<HTMLElement>('[data-item]')?.dataset.item ?? '').split('/'), collection = s && c ? collectionOf(s.doc, c) : null, item = collection?.items.find(x => x.id === i)
    return collection && item ? { collection, item } : s?.item
  }, [])
  const selBox = useRef<HTMLDivElement>(null), addBox = useRef<HTMLDivElement>(null), hovBox = useRef<HTMLDivElement>(null), dropBox = useRef<HTMLDivElement>(null)
  const hint = useRef<[string, string | null, string | null] | null>(null), hover = useRef<string | null>(null), dropAt = useRef<{ parentId: string; index: number } | null>(null)
  const label = useCallback((n: CmsNode, doc: CmsDoc) => n.name || (n.type === 'component' ? doc.components.find(c => c.id === n.props.ref)?.name : tr(cms.schema.blocks.find(b => b.type === n.type)?.label ?? '')) || n.type, [cms])

  useEffect(() => {
    const on = (e: MessageEvent) => {
      if (e.source !== window.parent || (!anyOrigin && e.origin !== location.origin) || !e.data?.cms) return
      const m = e.data
      // la traduzione si calcola qui: i link e il menu delle lingue devono sapere da quale documento arrivano
      if (m.t === 'state') { const s: State = m.state, doc = localize(s.doc, s.locale ?? ''), c = s.item && doc.collections?.find(x => x.id === s.item!.collection.id), item = c?.items.find(i => i.id === s.item!.item.id); setSt({ ...s, doc, item: c && item ? { collection: c, item } : undefined }) }
      if (m.t === 'scroll') (m.path && sub(m.id, m.inner, m.path) || solido(q(m.id)))?.scrollIntoView({ block: 'center', behavior: 'smooth' })
      // una voce appena aggiunta: il cursore è già dentro
      if (m.t === 'write') requestAnimationFrame(() => { const el = sub(m.id, m.inner, m.path); if (!el?.matches('[data-field]')) return; const r = el.getBoundingClientRect(); if (r.top < 60 || r.bottom > innerHeight - 60) el.scrollIntoView({ block: 'center' }); window.focus(); tap(el) })
      if (m.t === 'commit') dispatchEvent(new Event('cms-commit'))
      if (m.t === 'zoom') { zoom.current = m.z; spazio.current = m.spazio ?? [0, 0, 0, 0]; document.documentElement.style.setProperty('--cms-z', String(1 / m.z)) }
      if (m.t === 'types') send({ t: 'types', id: m.id, list: ['h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'p', 'small', ...(m.ids ?? [])].flatMap((tag: string) => {
        // h2-2 = una variante di H2 trovata nel codice: ha la sua classe
        const own = /^[a-z][\w-]*$/i.test(tag) && !/^(h[1-6]|p|small)$/.test(tag), l = [...document.querySelectorAll<HTMLElement>(own ? `.t-${tag}` : `${tag}:not([class*="t-${tag}-"])`)].filter(e => !e.closest('.cms-o,[data-cms-clone]') && e.getClientRects().length).map(e => { const c = getComputedStyle(e); return Object.fromEntries(['font-family', 'font-size', 'font-weight', 'line-height', 'letter-spacing'].map(p => [p, c.getPropertyValue(p)])) }), n = new Map<string, number>()
        // vale la misura più frequente: quelle diverse hanno una regola loro nel codice, e restano com'erano
        for (const c of l) { const k = JSON.stringify(c); n.set(k, (n.get(k) ?? 0) + 1) }
        const top = [...n].sort((x, y) => y[1] - x[1])[0]; return top ? [{ tag, n: l.length, css: JSON.parse(top[0]) }] : []
      }), h1: titoliH1().map(e => ({ text: (e.getAttribute('aria-label') || e.textContent || '').trim().slice(0, 60), id: e.closest<HTMLElement>('[data-n]')?.dataset.n })) })
      if (m.t === 'audit') send({ t: 'audit', id: m.id, issues: auditDom() })
      if (m.t === 'access') send({ t: 'audit', id: m.id, issues: barriers() })
      if (m.t === 'barrier') send({ t: 'audit', id: m.id, issues: showBarrier(m.key, m.i) ? [1] : [] })
      if (m.t === 'play') playOnce(m.id, m.motion)
      // passando su una voce del menu "Modifichi" la parte si illumina nella pagina
      if (m.t === 'hint') hint.current = m.id ? [m.id, m.inner, m.path] : null
    }
    let stop: (() => void) | undefined, timer: any
    const playOnce = async (id?: string, motion?: string) => {
      const s = stRef.current; if (!s) return
      clearTimeout(timer); stop?.()
      const root = rootOf(s); if (!root) return
      const items = motionItems(reachable(s.doc, root).filter(n => !id || n.id === id)).filter(i => !motion || i.motion.id === motion)
      stop = await runMotions(items, { split: !!s.doc.plugins.split?.on, preview: true })
      if (motion) send({ t: 'playing', id: motion })
      const long = Math.max(0, ...items.map(i => (i.motion.duration + (i.motion.steps ?? []).reduce((n, x) => n + x.duration + Math.max(0, x.gap), 0)) * 2 + i.motion.delay + i.motion.stagger * 30))
      timer = setTimeout(() => { stop?.(); stop = undefined }, Math.min(long, 8) * 1000 + 600)
    }
    // due dita ingrandiscono; con la pagina ingrandita la rotella prima la sposta, poi la scorre
    const rotella = (e: WheelEvent) => {
      const ferma = () => { e.preventDefault(); e.stopImmediatePropagation() }
      if (e.ctrlKey) { ferma(); return send({ t: 'pizzica', d: e.deltaY, x: e.clientX, y: e.clientY }) }
      const [l, t, r, b] = spazio.current; if (!l && !t && !r && !b) return
      const u = e.deltaMode === 1 ? 16 : 1, [dx, dy] = e.shiftKey && !e.deltaX ? [e.deltaY * u, 0] : [e.deltaX * u, e.deltaY * u], x = Math.max(-l, Math.min(r, dx)), y = Math.max(-t, Math.min(b, dy))
      if (Math.abs(dy) >= Math.abs(dx) ? !y : !x) return
      ferma(); spazio.current = [l + x, t + y, r - x, b - y]; send({ t: 'sposta', x, y })
    }
    addEventListener('wheel', rotella, { capture: true, passive: false })
    addEventListener('message', on)
    send({ t: 'ready', schema: cms.schema })
    return () => { removeEventListener('wheel', rotella, true); removeEventListener('message', on); clearTimeout(timer); stop?.() }
  }, [cms, anyOrigin])

  // riquadri di selezione, hover e rilascio: seguono il layout a ogni frame
  const edit = st?.mode === 'edit'
  useEffect(() => {
    if (!edit) return
    let raf = 0
    const place = (box: HTMLDivElement | null, id: string | null | undefined, inner?: string | null, path?: string | null) => {
      if (!box) return
      const el = id ? sub(id, inner, path) : null, r = el ? rect(el) : undefined, s = stRef.current
      if (!r || !s || editing.current || (!r.width && !r.height)) { box.style.display = 'none'; return }
      const n = find(s.doc, id!)?.node
      box.style.cssText = `display:block;left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px`
      box.toggleAttribute('data-in', r.top < 22); box.toggleAttribute('data-c', n?.type === 'component')
      const m = inner ? find(s.doc, inner)?.node : n
      if (n && m) box.firstElementChild!.textContent = path ? fieldOf(cms, m.type, path)?.label ?? label(m, s.doc) : label(m, s.doc)
    }
    // il pulsante sta sul bordo di tutto l'elemento, anche quando ne hai scelto un testo o ci stai scrivendo
    const add = () => { const b = addBox.current, v = voice.current, on = b && stRef.current?.sel ? (v && v.index >= 0 ? voiceEl(hostOf(v.id, v.inner), v.list, v.index) : q(stRef.current.sel)) : null, r = on ? rect(on) : null; if (b) b.style.cssText = r?.width ? `display:block;border:0;left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px` : 'display:none'
      // appena sotto l'elemento, senza coprirne il testo; se il bordo è fuori dallo schermo resta comunque a portata di mano
      const a = b?.querySelector<HTMLElement>('.cms-acts'), z = 1 / Math.max(zoom.current, .1); if (a && r) a.style.top = `${Math.max(4 * z, Math.min(r.height + 5 * z, innerHeight - r.top - 32 * z))}px` }
    const tick = () => { add(); place(selBox.current, stRef.current?.sel, stRef.current?.inner, stRef.current?.path); hint.current ? place(hovBox.current, ...hint.current) : place(hovBox.current, hover.current !== stRef.current?.sel ? hover.current : null); people(); raf = requestAnimationFrame(tick) }
    /** I riquadri delle altre persone: colore e nome loro, senza coprire il tuo. */
    const people = () => {
      const box = mates.current, l = stRef.current?.peers ?? []; if (!box) return
      while (box.children.length > l.length) box.lastChild!.remove()
      l.forEach((p, i) => {
        const b = (box.children[i] ?? box.appendChild(Object.assign(document.createElement('div'), { className: 'cms-o', innerHTML: '<i></i>' }))) as HTMLElement, r = sub(p.sel, p.inner, p.path)?.getBoundingClientRect()
        b.style.cssText = r && (r.width || r.height) ? `display:block;left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px;border-color:${p.color}${p.writing ? ';border-width:3px' : ''}` : 'display:none'
        const t = b.firstElementChild as HTMLElement; t.style.background = p.color; t.textContent = p.name + (p.writing ? ' scrive…' : ''); b.toggleAttribute('data-in', (r?.top ?? 0) < 22)
      })
    }
    tick()
    return () => cancelAnimationFrame(raf)
  }, [edit, label, cms])

  useEffect(() => edit ? startOverlay(() => ({ view: stRef.current?.canvas, zoom: zoom.current, own: stRef.current?.doc.site.grid?.[deviceAt(innerWidth)], el: stRef.current?.sel ? sub(stRef.current.sel, stRef.current.inner, stRef.current.path) : null }), grid => send({ t: 'grid', grid })) : undefined, [edit])

  // nastri e pulsazioni in CSS non finiscono mai: mentre modifichi stanno fermi, altrimenti il testo scappa sotto il cursore
  useEffect(() => {
    if (!edit) return; const held = new Set<Animation>()
    const hold = () => { for (const a of document.getAnimations()) { const el = (a.effect as KeyframeEffect | null)?.target; if (a instanceof CSSAnimation && a.playState === 'running' && a.effect?.getComputedTiming().iterations === Infinity && !el?.closest('.cms-o')) { a.pause(); held.add(a) } } }
    hold(); document.addEventListener('animationstart', hold, true); const t = setInterval(hold, 1500)
    return () => { document.removeEventListener('animationstart', hold, true); clearInterval(t); held.forEach(a => { try { a.play() } catch { /* l'elemento non c'è più */ } }) }
  }, [edit])
  const heat = !!st?.heat; useEffect(() => heat ? startHeat(() => ({ heat: stRef.current?.heat, zoom: zoom.current })) : undefined, [heat])

  // i siti importati interi: menu e parti fisse vedono la bozza, e i testi della pagina si riconoscono dal loro contenuto
  useEffect(() => {
    if (!st) return
    const p = st.view.kind === 'page' ? st.doc.pages.find(x => x.id === st.view.id) : null
    mostra({ v: valori(st.doc, cms.schema, undefined, undefined, true), path: (st.item && itemUrl(st.doc, st.item.collection, st.item.item)) || p?.slug || '/', go: h => { if (stRef.current?.mode !== 'edit' || Date.now() - andando.current < 2500) send({ t: 'navigate', href: h }) } })
  }, [st, cms])
  useEffect(() => () => mostra(null), [])
  useEffect(() => {
    const r = st && rootOf(st); if (!edit || !st || !r) return
    const l = voci(st.doc, cms.schema, r, st.item); if (!l.length) return
    let t: any = 0, was = ''
    const run = () => { t = 0; if (editing.current) return; const o = segna(l), j = o.join(); if (j !== was) { was = j; send({ t: 'ordine', list: o }) } }, soon = () => { t ||= setTimeout(run, 250) }
    soon(); const m = new MutationObserver(soon); m.observe(document.body, { childList: true, characterData: true, subtree: true })
    return () => { m.disconnect(); clearTimeout(t) }
  }, [st, edit, cms])
  useEffect(() => { if (!edit) smarca() }, [edit])
  // passando a un'altra pagina o a un altro progetto, ciò che si stava scrivendo si salva e la barra si chiude
  useEffect(() => () => { if (editing.current) dispatchEvent(new Event('cms-commit')) }, [st?.view.id, st?.item?.item.id])

  // una pagina nuova si apre dall'inizio, non dal punto in cui eri nell'altra
  const shown = st && `${st.view.id}/${st.item?.item.id ?? ''}`
  useEffect(() => { scrollTo(0, 0) }, [shown])

  // valori reali del testo selezionato: lo studio li mostra nei cursori anche quando arrivano dalla scala o dal codice
  useEffect(() => {
    if (!st || !edit) return
    dispatchEvent(new Event('cms-state'))
    const id = requestAnimationFrame(() => {
      const el = document.querySelector<HTMLElement>('[data-cms-clone]') ?? (st.sel ? sub(st.sel, st.inner, st.path) : null); if (!el) return
      // quante colonne hanno adesso gli elenchi di una sezione scritta a codice
      const own = st.sel && hostOf(st.sel, st.inner), twin = own && !own.offsetWidth && document.querySelector<HTMLElement>('[data-cms-clone]'), /* mentre si scrive, al suo posto c'è una copia */ host = twin || own, node = host && (find(st.doc, st.inner ?? st.sel!)?.node ?? null), def = node && cms.schema.blocks.find(b => b.type === node.type)
      send({ t: 'lists', lists: host && def && !def.primitive ? Object.fromEntries(Object.entries(def.fields).flatMap(([k, f]) => { const g = f.type === 'list' && listGrid(host, k); return g ? [[k, g.n]] : [] })) : {}, slots: host ? slotsIn(host, !!node && node.type === 'image', node && def && !def.primitive ? Object.fromEntries(Object.entries(def.fields).flatMap(([k, f]) => f.type === 'image' ? [[k, (node.props[k] ?? def.defaults[k])?.src ?? '']] : f.type === 'list' ? ((node.props[k] ?? def.defaults[k] ?? []) as Record<string, any>[]).flatMap((v, i) => Object.entries(f.fields).flatMap(([q, x]) => x.type === 'image' ? [[`${k}.${i}.${q}`, v[q]?.src ?? '']] : [])) : [])) : {}) : {} })
      const c = getComputedStyle(el), px = parseFloat(c.fontSize)
      send({ t: 'computed', values: { 'font-family': c.fontFamily, 'font-weight': c.fontWeight, 'font-size': px, 'line-height': c.lineHeight === 'normal' ? 1.2 : parseFloat(c.lineHeight) / px, 'letter-spacing': c.letterSpacing === 'normal' ? 0 : parseFloat(c.letterSpacing) / px, ...Object.fromEntries(SEEN.map(p => [`css:${p}`, c.getPropertyValue(p)])) } })
    })
    return () => cancelAnimationFrame(id)
  }, [st, edit])

  const voice = useRef<Entry | null>(null), shotAt = useRef<Shot | null>(null), skip = useRef(false)
  const isPic = (doc: CmsDoc, host: HTMLElement, f: HTMLElement) => { const inn = f.closest<HTMLElement>('[data-i]'), n = find(doc, inn && host.contains(inn) ? inn.dataset.i! : host.dataset.n!)?.node; return !!n && fieldOf(cms, n.type, f.dataset.field!)?.type === 'image' }
  /** Quale foto è questa. Nelle sezioni a codice la riconosce da data-field, o confrontando l'indirizzo. */
  const shotOf = useCallback((el: Element): Shot | null => {
    const s = stRef.current, host = el.closest<HTMLElement>('[data-n]'); if (!s || !host) return null
    const inn = el.closest<HTMLElement>('[data-i]'), hostNode = find(s.doc, host.dataset.n!)?.node, inner = inn && host.contains(inn) && hostNode?.type === 'component' ? inn.dataset.i! : null, box = inner ? inn! : host, node = inner ? find(s.doc, inner)?.node : hostNode; if (!node || (hostNode?.type === 'component' && !inner)) return null
    const id = host.dataset.n!, make = (path: string, el: HTMLElement, src: string): Shot | null => { const f = sourceOf(s.doc, node, path, refAt(host), cms.schema); return node.bind?.[path.split('.')[0]] || node.lists?.[path.split('.')[0]] ? f && f.key !== '$name' ? { ref: { id, inner, path, from: { collection: f.collection.id, item: f.item.id, key: f.key } }, el, empty: el.tagName !== 'IMG' } : null : { ref: { id, inner, path }, el, empty: !src } }
    const pics = picsOf(s.doc, cms.schema, id, inner), srcOf = (p: string) => pics.find(x => x.path === p)?.src ?? ''
    if (node.type === 'image') return make('image', box, srcOf('image'))
    const f = el.closest<HTMLElement>('[data-field]'); if (f && box.contains(f) && fieldOf(cms, node.type, f.dataset.field!)?.type === 'image') return make(f.dataset.field!, f, srcOf(f.dataset.field!))
    if (el.tagName !== 'IMG' || !box.contains(el)) return null
    const key = (i: Element) => { const u = i.getAttribute('src') ?? '', m = u.match(/[?&]url=([^&]+)/); return m ? decodeURIComponent(m[1]) : u }, src = key(el), twins = [...box.querySelectorAll('img:not([data-field])')].filter(i => key(i) === src), p = pics.filter(x => x.src === src)[twins.indexOf(el)]
    return p ? make(p.path, el as HTMLElement, p.src) : null
  }, [cms, refAt])
  const shotUnder = useCallback((x: number, y: number, press = false): Shot | null => { for (const el of document.elementsFromPoint(x, y)) { if (press && el.closest('[data-field],.c-text,.c-heading,.c-btn,[data-cms-add]') && !shotOf(el)) return null; const s = shotOf(el); if (s) return s } return null }, [shotOf])
  const middle = (el: HTMLElement, x: number, y: number) => { const r = el.getBoundingClientRect(), m = (n: number) => Math.min(n * .22, 60); return x > r.left + m(r.width) && x < r.right - m(r.width) && y > r.top + m(r.height) && y < r.bottom - m(r.height) }
  /** Copre una foto con quello che sta per succedere. */
  const cover = (el: HTMLElement | null, l = '') => { const b = dropBox.current; if (!b) return; if (!el) { if (b.hasAttribute('data-l')) { b.removeAttribute('data-l'); b.style.display = 'none' } return } const r = el.getBoundingClientRect(); b.setAttribute('data-l', tr(l)); b.style.cssText = `display:grid;border:0;left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px;background:#2f6bff40;box-shadow:inset 0 0 0 2px #2f6bff` }
  // i campi vuoti dicono cosa manca, e le foto mostrano che si possono prendere
  useEffect(() => {
    if (!edit || !st) return
    const id = requestAnimationFrame(() => {
      document.querySelectorAll<HTMLElement>('[data-n] [data-field]:empty:not([data-cms-auto])').forEach(f => { const h = f.closest<HTMLElement>('[data-n]')!, inn = f.closest<HTMLElement>('[data-i]'), n = find(st.doc, inn && h.contains(inn) ? inn.dataset.i! : h.dataset.n!)?.node, d = n && fieldOf(cms, n.type, f.dataset.field!); if (d && f.tagName !== 'IMG') f.setAttribute('data-blank', d.label) })
      if (!st.readonly && !st.locale) document.querySelectorAll<HTMLElement>('[data-n] img,[data-placeholder="Immagine"]').forEach(i => { if (!i.hasAttribute('data-cms-shot') && shotOf(i)) i.setAttribute('data-cms-shot', '') })
    })
    return () => cancelAnimationFrame(id)
  }, [st, edit, cms, shotOf])

  // cambiando pagina o passando all'anteprima il pulsante sparisce
  const dove = JSON.stringify([st?.view, edit, st?.item?.item.id])
  useEffect(() => { if (!edit) return; const s = salto.current = creaSalto(); return () => { s.togli(); salto.current = null } }, [dove])

  useEffect(() => {
    if (!st) return
    const root = rootOf(st)
    const target = (e: Event) => (e.target as Element).closest?.<HTMLElement>('[data-n]') ?? null

    const click = (e: MouseEvent) => {
      if (skip.current) { skip.current = false; e.preventDefault(); e.stopPropagation(); return }
      if ((e.target as Element).closest?.('[data-cms-clone],[data-cms-bar],[data-cms-add]')) return
      const a = (e.target as Element).closest?.('a')
      if (edit) {
        const va = a?.getAttribute('href') ?? '', apre = va.startsWith('/') ? nomePagina(st.doc, va) : ''
        // con Cmd il clic è quello di chi visita: apre menu, gira pagina
        const vero = e.metaKey || e.ctrlKey || libero.current; libero.current = false
        if (vero && !a) { andando.current = Date.now(); return }
        e.preventDefault(); e.stopPropagation()
        if (vero && apre) return send({ t: 'navigate', href: va })
        const tasto = a ? null : (e.target as Element).closest?.<HTMLElement>('button,[role="button"]') ?? null
        if (tasto) salto.current?.mostra(tasto, `${[...st.doc.pages.map(p => p.title), ...(st.doc.collections ?? []).flatMap(c => c.items.map(i => i.name))].some(t => t.toLowerCase() === nameOf(tasto).toLowerCase()) ? tr('Apri') : tr('Clicca')} ${nameOf(tasto).slice(0, 24)}`.trim(), () => { libero.current = true; tasto.click() }); else salto.current?.mostra(a ?? null, apre && tr(`Apri ${apre}`), () => send({ t: 'navigate', href: va }))
        const t = sotto(e.clientX, e.clientY, e.target as Element) ?? e.target as Element, host = t.closest?.<HTMLElement>('[data-n]') ?? null, inn = t.closest<HTMLElement>('[data-i]'), fld = t.closest<HTMLElement>('[data-field]'), isComp = host && find(st.doc, host.dataset.n!)?.node.type === 'component'
        send({ t: 'select', id: host?.dataset.n ?? null, inner: isComp && inn && host.contains(inn) ? inn.dataset.i : null, path: fld && host?.contains(fld) && !isPic(st.doc, host, fld) ? fld.dataset.field : null })
        if (!e.shiftKey && !st.readonly) write(e, t)
      }
      else if (a) { const h = a.getAttribute('href') ?? ''; if (!h.startsWith('#') || h === '#') { e.preventDefault(); if (h.startsWith('/')) send({ t: 'navigate', href: h }) } }
    }
    const submit = (e: Event) => e.preventDefault()
    const move = (e: MouseEvent) => { hover.current = st.quiet ? null : target(e)?.dataset.n ?? null }
    const leave = () => { hover.current = null }

    /** Un clic su un testo ci mette dentro il cursore. Maiuscole + clic seleziona soltanto. */
    const write = (e: MouseEvent, t: Element) => {
      const host = t.closest<HTMLElement>('[data-n]'); if (!host) return
      const hostNode = find(st.doc, host.dataset.n!)?.node; if (!hostNode) return
      const inner = t.closest<HTMLElement>('[data-i]')
      const node = inner && host.contains(inner) ? find(st.doc, inner.dataset.i!)?.node : hostNode
      if (!node) return
      const fieldEl = t.closest<HTMLElement>('[data-field]')
      const el = fieldEl && host.contains(fieldEl) ? fieldEl : (inner ?? host)
      const path = el === fieldEl ? fieldEl!.dataset.field! : 'text'
      const props = inner && hostNode.type === 'component' ? { ...node.props, ...hostNode.overrides?.[node.id] } : node.props
      const def = cms.schema.blocks.find(b => b.type === node.type)
      // in una sezione a codice si scrive solo sui testi segnati: un clic sulla foto o sullo sfondo sceglie la sezione e basta
      if (el !== fieldEl && !def?.primitive) return
      const from = sourceOf(st.doc, node, path, refAt(host), cms.schema)
      const value = from ? (from.key === '$name' ? from.item.name : from.item.values[from.key] ?? '') : getPath({ ...def?.defaults, ...props }, path)
      // il testo lungo e i campi che non sono testo si modificano nel pannello
      if (typeof value !== 'string' || node.type === 'richtext' || (from && !['text', 'rich'].includes(from.type))) return
      // una riga di un elenco: si scrive solo quella voce, le altre restano dove sono
      const dove = host === el ? document : host, uguali = [...dove.querySelectorAll<HTMLElement>(`[data-field="${CSS.escape(path)}"]`)].filter(x => x.textContent === el.textContent), pezzo = pezzoDi(value, el.textContent ?? '', Math.max(0, uguali.indexOf(el))), scritti = () => { const box = voice.current && voice.current.index >= 0 ? voiceEl(hostOf(voice.current.id, voice.current.inner), voice.current.list, voice.current.index) : host; return [...(box && box !== el ? box : dove).querySelectorAll<HTMLElement>('[data-field]')].filter(x => !isPic(st.doc, host, x)) }, posto = scritti().indexOf(el)
      const busy = st.peers?.find(p => p.writing && p.sel === hostNode.id && p.inner === (inner && hostNode.type === 'component' ? node.id : '') && (!p.path || p.path === path)); if (busy) return send({ t: 'taken', name: busy.name })
      startInline({ next: d => { setTimeout(() => { const n = scritti()[posto + d]; if (path !== 'text' && posto >= 0 && n) tap(n) }, 60) }, el, value: pezzo ? value.slice(...pezzo) : value, at: e, rich: from ? from.type === 'rich' : !!fieldOf(cms, node.type, path)?.rich, design: !st.lock, light: st.light, doc: st.doc, style: props => send({ t: 'style', props }), moreFonts: () => send({ t: 'fonts' }), destra: () => !!stRef.current?.destra, apriStile: () => send({ t: 'stile' }), done: scritto => {
        const v = scritto !== null && pezzo ? cambiaPezzo(value, pezzo, scritto) : scritto
        editing.current = false; send({ t: 'writing', on: false })
        if (v !== null && v !== value && from) send({ t: 'field', collection: from.collection.id, item: from.item.id, key: from.key, value: v })
        else if (v !== null && v !== value) send({ t: 'text', id: hostNode.id, inner: inner && hostNode.type === 'component' ? node.id : undefined, path, value: v })
      } })
      editing.current = true; send({ t: 'writing', on: true })
    }

    const over = (e: DragEvent) => {
      if (!edit || !root || st.readonly || st.locale) return
      e.preventDefault(); shotAt.current = null
      // una foto lasciata su un'altra la sostituisce; verso i bordi si aggiunge accanto
      const photo = e.dataTransfer?.types.includes('Files') || e.dataTransfer?.types.includes('application/x-cms-image'), shot = photo ? shotUnder(e.clientX, e.clientY) : null
      if (shot && (st.lock || shot.empty || middle(shot.el, e.clientX, e.clientY))) { shotAt.current = shot; dropAt.current = null; return cover(shot.el, shot.empty ? 'Metti qui' : 'Sostituisci') }
      cover(null); if (st.lock) return
      const hit = placeFor(e, st.doc, cms, root)
      dropAt.current = hit
      const b = dropBox.current!
      b.style.cssText = hit ? `display:block;left:${hit.line.x}px;top:${hit.line.y}px;width:${hit.line.w}px;height:${hit.line.h}px;background:#2f6bff` : 'display:none'
    }
    const end = () => { cover(null); if (dropBox.current) dropBox.current.style.display = 'none' }
    const drop = (e: DragEvent) => {
      e.preventDefault(); end()
      const at = dropAt.current, shot = shotAt.current; dropAt.current = null; shotAt.current = null
      if (shot) return send({ t: 'pic', ref: shot.ref, files: Array.from(e.dataTransfer?.files ?? []) })
      if (at) send({ t: 'drop', parentId: at.parentId, index: at.index, files: Array.from(e.dataTransfer?.files ?? []) })
    }
    const key = (e: KeyboardEvent) => {
      if (editing.current || /^(INPUT|TEXTAREA|SELECT)$/.test((e.target as Element).tagName)) return
      const mod = e.metaKey || e.ctrlKey
      if (['Escape', 'Delete', 'Backspace'].includes(e.key) || (mod && (e.shiftKey ? 'zemxd' : 'zdcvsyp').includes(e.key.toLowerCase())) || (mod && st.mode !== 'edit' && '=+-_0'.includes(e.key)) || (!mod && e.shiftKey && /^[rg]$/i.test(e.key)) || (e.altKey && e.key.startsWith('Arrow')) || (st.quiet && [' ', 'ArrowLeft', 'ArrowRight'].includes(e.key))) {
        if (!(mod && e.key === 'c' && getSelection()?.toString())) { e.preventDefault(); send({ t: 'key', key: e.key, mod, shift: e.shiftKey, alt: e.altKey }) }
      }
    }
    // doppio clic su una foto: la scegli dal computer
    const pick = (e: MouseEvent) => { const s = edit && !st.readonly && !st.locale && !st.quiet ? shotUnder(e.clientX, e.clientY) : null; if (!s || (e.target as Element).closest?.('[data-cms-clone],[data-cms-add]')) return; e.preventDefault(); const i = Object.assign(document.createElement('input'), { type: 'file', accept: 'image/*' }); i.onchange = () => { if (i.files?.length) send({ t: 'pic', ref: s.ref, files: Array.from(i.files) }) }; i.click() }
    const L: [string, any][] = [['dblclick', pick], ['click', click], ['submit', submit], ['mousemove', move], ['dragover', over], ['dragleave', end], ['drop', drop], ['keydown', key]]
    L.forEach(([n, f]) => document.addEventListener(n, f, true))
    document.documentElement.addEventListener('mouseleave', leave)
    return () => { L.forEach(([n, f]) => document.removeEventListener(n, f, true)); document.documentElement.removeEventListener('mouseleave', leave) }
  }, [st, edit, cms, refAt])

  // trascinare un elemento già nella pagina: si prende dalla maniglia, così un clic sul testo continua a scriverci
  const drag = useRef<{ id: string; x: number; y: number; on: boolean; to: Place | null; raf: number; shot?: Shot | null; onto?: Shot | null; voice?: Entry | null; at?: number | null; free: boolean } | null>(null), veil = useRef<HTMLStyleElement>(null), body = useRef(false)
  const line = (l?: Line | null) => { if (dropBox.current) dropBox.current.style.cssText = l ? `display:block;border:0;left:${l.x}px;top:${l.y}px;width:${l.w}px;height:${l.h}px;background:#2f6bff;border-radius:2px` : 'display:none' }
  const endDrag = useCallback((drop: boolean) => {
    const d = drag.current; if (!d) return; drag.current = null; cancelAnimationFrame(d.raf); cover(null); line(null); document.querySelectorAll('[data-cms-lift]').forEach(e => e.removeAttribute('data-cms-lift')); if (d.on) { skip.current = true; setTimeout(() => { skip.current = false }, 60) } if (veil.current) veil.current.textContent = ''
    if (!drop || !d.on) return
    if (d.onto) send({ t: 'swap', a: d.shot!.ref, b: d.onto.ref })
    else if (d.voice) { if (d.at != null) send({ t: 'voice', id: d.voice.id, inner: d.voice.inner, path: `${d.voice.list}.${d.voice.index}`, to: d.at }) }
    else if (d.to) send({ t: 'move', id: d.id, to: d.to })
  }, [])
  useEffect(() => { const esc = (e: KeyboardEvent) => { if (e.key === 'Escape' && drag.current) { e.preventDefault(); e.stopImmediatePropagation(); endDrag(false) } }; addEventListener('keydown', esc, true); return () => { removeEventListener('keydown', esc, true); endDrag(false) } }, [endDrag])
  const grab = (e: ReactPointerEvent<HTMLElement>) => { if (e.button) return; e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId); dispatchEvent(new Event('cms-commit')); const v = voice.current && voice.current.index >= 0 ? voice.current : null, el = q(st!.sel!), s = !v && el ? shotOf(el) : null; drag.current = { id: st!.sel!, x: e.clientX, y: e.clientY, on: false, to: null, raf: 0, voice: v, shot: s?.ref.from ? null : s, free: true } }
  const pull = (e: { clientX: number; clientY: number }) => {
    const d = drag.current; if (!d || (!d.on && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 5)) return
    d.x = e.clientX; d.y = e.clientY; if (d.on) return
    d.on = true; if (veil.current) veil.current.textContent = `*{cursor:grabbing!important}.cms-acts{pointer-events:none!important}.cms-acts,.cms-acts *{cursor:grabbing!important}`
    ;(d.voice ? voiceEl(hostOf(d.voice.id, d.voice.inner), d.voice.list, d.voice.index) : d.shot?.el ?? q(d.id))?.setAttribute('data-cms-lift', '')
    // vicino ai bordi la pagina scorre da sé: il posto si ricalcola a ogni fotogramma
    const step = () => { const s = stRef.current, r = s && rootOf(s); if (!drag.current || !s || !r) return; const v = d.y < 50 ? -1 : d.y > innerHeight - 50 ? 1 : 0; if (v) scrollBy(0, v * 14); 
      if (d.voice) { const p = placeVoice(d.x, d.y, d.voice); d.at = p?.at ?? null; line(p?.line) }
      else {
        // sopra un'altra foto si scambiano; verso i bordi l'elemento si sposta lì
        const o = d.shot ? shotUnder(d.x, d.y) : null, onto = o && !o.ref.from && o.el !== d.shot!.el && (!d.free || middle(o.el, d.x, d.y)) ? o : null; d.onto = onto
        if (onto) { d.to = null; line(null); cover(onto.el, 'Scambia') } else { cover(null); const p = d.free ? placeMove(d.x, d.y, d.id, s.doc, cms, r) : null; d.to = p?.to ?? null; line(p?.line) }
      }
      d.raf = requestAnimationFrame(step) }
    step()
  }

  // una foto si prende direttamente col mouse; col dito si continua a scorrere la pagina
  useEffect(() => {
    if (!edit) return
    const down = (e: PointerEvent) => {
      const s = stRef.current; if (e.button || e.pointerType === 'touch' || !s || s.readonly || s.quiet || s.locale || editing.current || drag.current || (e.target as Element).closest?.('[data-cms-clone],[data-cms-bar],[data-cms-add]')) return
      const shot = shotUnder(e.clientX, e.clientY, true); if (!shot || shot.ref.from) return
      const own = !shot.ref.inner && shot.ref.path === 'image' && find(s.doc, shot.ref.id)?.node.type === 'image'
      drag.current = { id: shot.ref.id, x: e.clientX, y: e.clientY, on: false, to: null, raf: 0, shot, free: own && !s.lock }; body.current = true
    }
    const go = (e: PointerEvent) => { if (body.current) { if (drag.current?.on) e.preventDefault(); pull(e) } }, up = () => { if (body.current) { body.current = false; endDrag(true) } }, off = () => { if (body.current) { body.current = false; endDrag(false) } }
    // altrimenti il browser trascinerebbe la foto come file
    const no = (e: DragEvent) => { if ((e.target as Element).closest?.('[data-n]')) e.preventDefault() }
    document.addEventListener('pointerdown', down, true); addEventListener('pointermove', go); addEventListener('pointerup', up); addEventListener('pointercancel', off); document.addEventListener('dragstart', no, true)
    return () => { document.removeEventListener('pointerdown', down, true); removeEventListener('pointermove', go); removeEventListener('pointerup', up); removeEventListener('pointercancel', off); document.removeEventListener('dragstart', no, true) }
  })

  const entry = edit && st?.sel && !st.readonly && !st.locale && !st.quiet ? entryOf(st.doc, cms.schema, st.sel, st.inner, st.path) : null; voice.current = entry
  const root = st && rootOf(st), hit = edit && st.sel && !st.lock && !st.readonly && !st.locale ? find(st.doc, st.sel) : null
  const css = useMemo(() => st && root ? pageCss(st.doc, root) : '', [st, root])
  if (!st || !root) return null
  const on = (id: string) => !!st.doc.plugins[id]?.on
  const items = !edit && on('gsap') ? motionItems(reachable(st.doc, root)) : []
  return <EditingContext.Provider value={!!edit}>
    {(st.doc.fonts ?? []).filter(f => !f.faces?.length).map(f => <link key={f.id} rel="stylesheet" href={fontLink(f)} />)}
    <style>{css}</style>
    {edit && st.state && st.sel && <style>{forcedCss(st.doc, find(st.doc, st.inner ?? st.sel)?.node ?? find(st.doc, st.sel)!.node, st.path ? partKey(st.path) : null, st.state)}</style>}
    <Boundary reset={st.doc} fallback={e => <div style={{ padding: 40, font: '15px/1.5 system-ui' }}><strong>{tr('Una sezione di questa pagina va in errore.')}</strong><br />{tr('Annulla l\'ultima modifica, oppure controlla il componente nel codice.')}<br /><small>{e.message.slice(0, 200)}</small></div>}><RenderNode key={st.mode} node={root} ctx={{ doc: st.doc, cms, edit, drafts: true, item: st.item, page: st.view.id }} /></Boundary>
    {items.length > 0 && <MotionRunner items={items} split={on('split')} />}
    {Object.entries(cms.effects).map(([id, E]) => on(id) && (!edit || cms.inEditor.includes(id)) ? <E key={id} {...st.doc.plugins[id].options} /> : null)}
    {st.banner && !st.heat && <BannerView still b={st.doc.site.banner} lang={st.locale || st.doc.site.lang} privacy="#" legacy={st.locale ? '' : st.doc.site.track?.text} {...st.banner} />}
    {edit && <>
      <style>{EDIT_CSS}{VIEW_CSS}{`.cms-o{border:calc(1.5px*var(--cms-z,1)) solid #2f6bff}.cms-o i{background:#2f6bff}.cms-o[data-c]{border-color:#12805c}.cms-o[data-c] i{background:#12805c}`}</style>
      <div ref={mates} />
      <div className="cms-o" ref={hovBox} style={{ opacity: .6 }}><i /></div>
      <div className="cms-o" ref={selBox}><i /></div>
      <div className="cms-o" ref={addBox} data-c={hit?.node.type === 'component' ? '' : undefined} style={{ border: 0 }}><i hidden />{(hit?.parent || entry) && <div className="cms-acts" data-cms-add="">{(hit?.parent || (entry && entry.index >= 0)) && <button type="button" className="cms-add cms-grip" aria-label={tr('Trascina per spostare')} title={tr(entry && entry.index >= 0 ? 'Trascina per spostare la voce' : 'Trascina per spostare')} onPointerDown={grab} onPointerMove={pull} onPointerUp={() => endDrag(true)} onPointerCancel={() => endDrag(false)} />}
        {entry ? <button type="button" className="cms-add" aria-label={tr(entry.index < 0 ? 'Aggiungi una voce in fondo' : 'Aggiungi una voce qui sotto')} title={tr(`${entry.field.label}: aggiungi una voce`)} onPointerDown={e => { e.preventDefault(); dispatchEvent(new Event('cms-commit')) }} onClick={() => send({ t: 'voice', id: entry.id, inner: entry.inner, path: entry.index < 0 ? null : `${entry.list}.${entry.index}` })} />
          : hit && repeatable(st.doc, hit.node.id) && <button type="button" className="cms-add" aria-label={tr('Aggiungi sotto, stesso layout')} title={tr('Aggiungi sotto, stesso layout')} onClick={() => send({ t: 'below' })} />}</div>}</div>
      <style ref={veil} />
      <div className="cms-o" ref={dropBox} style={{ border: 0 }} />
    </>}
  </EditingContext.Provider>
}

const rootOf = (s: State) => (s.view.kind === 'page' ? s.doc.pages : s.doc.components).find(x => x.id === s.view.id)?.root

/** Trova dove cadrebbe l'elemento trascinato, guardando la direzione reale del contenitore. */
interface Line { x: number; y: number; w: number; h: number }
const tap = (el: HTMLElement) => { const r = el.getBoundingClientRect(); el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, clientX: r.right - 1, clientY: r.top + r.height / 2 })) }
/** Tra quali voci dell'elenco cadrebbe quella trascinata. */
function placeVoice(x: number, y: number, v: Entry): { at: number; line: Line } | null {
  const host = hostOf(v.id, v.inner), l = v.items.map((_, i) => ({ i, r: voiceEl(host, v.list, i)?.getBoundingClientRect() })).filter(k => k.r?.height) as { i: number; r: DOMRect }[]; if (l.length < 2) return null
  const side = Math.abs(l[1].r.left - l[0].r.left) > Math.abs(l[1].r.top - l[0].r.top), near = l.reduce((a, b) => dist(b.r, { clientX: x, clientY: y }) < dist(a.r, { clientX: x, clientY: y }) ? b : a), after = side ? x > near.r.left + near.r.width / 2 : y > near.r.top + near.r.height / 2
  const to = near.i + +after, at = to > v.index ? to - 1 : to; if (at === v.index) return null
  return { at, line: side ? { x: after ? near.r.right + 3 : near.r.left - 6, y: near.r.top, w: 3, h: near.r.height } : { x: near.r.left, y: (after ? near.r.bottom : near.r.top) - 1, w: near.r.width, h: 3 } }
}
function placeFor(e: { clientX: number; clientY: number }, doc: CmsDoc, cms: Cms, root: CmsNode) {
  const isBox = (n: CmsNode) => !!cms.schema.blocks.find(b => b.type === n.type)?.container
  let el = (document.elementFromPoint(e.clientX, e.clientY) as HTMLElement | null)?.closest<HTMLElement>('[data-n]') ?? q(root.id)
  if (!el) return null
  let hit = find(doc, el.dataset.n!); if (!hit) return null
  const r = rect(el)
  // vicino ai bordi alto/basso di un contenitore si inserisce prima/dopo, non dentro
  const edge = Math.min(14, r.height / 4)
  if (!isBox(hit.node) || (hit.parent && (e.clientY < r.top + edge || e.clientY > r.bottom - edge))) { if (!hit.parent) return null; hit = find(doc, hit.parent.id)!; el = q(hit.node.id)! }
  if (!el) return null
  const kids = (hit.node.children ?? []).map((n, i) => ({ i, r: boxOf(n.id) })).filter(k => k.r && k.r.height) as { i: number; r: DOMRect }[]
  const box = rect(el), parentId = hit.node.id
  if (!kids.length) return { parentId, index: hit.node.children?.length ?? 0, line: { x: box.left + 8, y: box.top + box.height / 2, w: Math.max(box.width - 16, 20), h: 3 } }
  const horizontal = kids.length > 1 ? Math.abs(kids[1].r.left - kids[0].r.left) > Math.abs(kids[1].r.top - kids[0].r.top) : getComputedStyle(el).flexDirection === 'row' && getComputedStyle(el).display.includes('flex')
  const near = kids.reduce((a, b) => dist(b.r, e) < dist(a.r, e) ? b : a)
  const after = horizontal ? e.clientX > near.r.left + near.r.width / 2 : e.clientY > near.r.top + near.r.height / 2
  return { parentId, index: near.i + (after ? 1 : 0), line: horizontal ? { x: (after ? near.r.right + 3 : near.r.left - 6), y: near.r.top, w: 3, h: near.r.height } : { x: near.r.left, y: (after ? near.r.bottom : near.r.top) - 1, w: near.r.width, h: 3 } }
}
/** Come sopra, per un elemento già nella pagina: riconosce le voci sorelle e permette di lasciarlo sopra o sotto una di loro, non solo di lato. */
function placeMove(x: number, y: number, id: string, doc: CmsDoc, cms: Cms, root: CmsNode): { to: Place; line: Line } | null {
  const me = q(id), mine = find(doc, id)?.node, under = (document.elementFromPoint(x, y) as HTMLElement | null)?.closest<HTMLElement>('[data-n]'); if (!mine || me?.contains(under ?? null)) return null
  const flat = (r: DOMRect, after: boolean): Line => ({ x: r.left, y: (after ? r.bottom + 4 : r.top - 6), w: r.width, h: 3 })
  for (let el: HTMLElement | null | undefined = under; el; el = el.parentElement?.closest<HTMLElement>('[data-n]')) {
    const h = find(doc, el.dataset.n!); if (!h?.parent) break
    const r = rect(el), side = sideways(doc, h.parent), column = h.node.type === 'stack' && side && !!h.node.children?.length
    // una colonna di voci: si entra tra quelle, anche nello spazio vuoto sotto l'ultima
    if (column && h.node.children!.some(c => c.type === mine.type)) { const kids = h.node.children!.map((c, i) => ({ i, r: boxOf(c.id) })).filter(k => k.r?.height) as { i: number; r: DOMRect }[], next = kids.find(k => y < k.r.top + k.r.height / 2), last = kids.at(-1); if (last) return { to: { parentId: h.node.id, index: next ? next.i : last.i + 1 }, line: next ? flat(next.r, false) : flat(last.r, true) } }
    if (h.node.type !== mine.type || (h.node.type === 'component' && h.node.props.ref !== mine.props.ref)) continue
    const up = (y - r.top) / r.height; if (!side) return { to: { by: h.node.id, side: up > .5 ? 'after' : 'before' }, line: flat(r, up > .5) }
    if (up > .6 || up < .2) return { to: { by: h.node.id, side: up > .6 ? 'after' : 'before' }, line: flat(r, up > .6) }
    const after = x > r.left + r.width / 2; return { to: { parentId: h.parent.id, index: h.index + (after ? 1 : 0) }, line: { x: after ? r.right + 3 : r.left - 6, y: r.top, w: 3, h: r.height } }
  }
  // nello spazio vuoto sotto una voce più corta delle vicine
  const box = under && find(doc, under.dataset.n!)?.node
  if (box && sideways(doc, box)) { const c = box.children?.map(n => ({ n, r: boxOf(n.id) })).filter(k => k.r?.height && x >= k.r.left && x <= k.r.right && y > k.r.bottom).at(-1); if (c && c.n.id !== id && c.n.type === mine.type) return { to: { by: c.n.id, side: 'after' }, line: flat(c.r!, true) } }
  const p = placeFor({ clientX: x, clientY: y }, doc, cms, root); if (!p || me?.contains(q(p.parentId))) return null
  return { to: { parentId: p.parentId, index: p.index }, line: p.line }
}
const dist = (r: DOMRect, e: { clientX: number; clientY: number }) => Math.hypot(e.clientX - Math.max(r.left, Math.min(e.clientX, r.right)), e.clientY - Math.max(r.top, Math.min(e.clientY, r.bottom))) + Math.hypot(e.clientX - (r.left + r.width / 2), e.clientY - (r.top + r.height / 2)) / 1000

/** Il nome della pagina a cui porta un link, se è una pagina di questo sito. */
const nomePagina = (doc: CmsDoc, href: string) => { const to = href.split(/[?#]/)[0], hit = matchItem(doc, to); return hit ? hit.item.name : doc.pages.find(p => p.slug === to)?.title ?? '' }
/** Gli H1 che contano davvero: quelli nascosti a tutti, o ripetuti solo per l'occhio, no. */
const titoliH1 = () => [...document.querySelectorAll<HTMLElement>('h1')].filter(e => !e.closest('.cms-o,[data-cms-clone],[aria-hidden="true"]') && e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden')
/** Controllo sul layout reale alla larghezza corrente. */
function auditDom() {
  const w = document.documentElement.clientWidth, out: { text: string; nodeId?: string; level: 'errore' | 'avviso' }[] = []
  const id = (el: Element) => el.closest<HTMLElement>('[data-n]')?.dataset.n
  const clipped = (el: Element) => { for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) if (/(hidden|clip|auto|scroll)/.test(getComputedStyle(p).overflowX)) return true; return false }
  const h1 = titoliH1(); if (h1.length > 1) out.push({ level: 'avviso', text: tr(`Ci sono ${h1.length} titoli H1 nella pagina: ne basta uno.`), nodeId: id(h1[1]) })
  const seen = new Set<string>()
  const push = (key: string, i: (typeof out)[number]) => { const k = key + i.nodeId; if (!seen.has(k)) { seen.add(k); out.push(i) } }
  document.querySelectorAll<HTMLElement>('[data-n], [data-n] *').forEach(el => {
    const r = el.getBoundingClientRect(), cs = getComputedStyle(el)
    if (!r.width || !r.height || cs.visibility === 'hidden') return
    if ((r.right > w + 1 || r.left < -1) && cs.position !== 'fixed' && !clipped(el)) push('x', { level: 'errore', text: tr(`Esce dallo schermo di ${Math.round(Math.max(r.right - w, -r.left))} px.`), nodeId: id(el) })
    const own = Array.from(el.childNodes).some(n => n.nodeType === 3 && n.textContent!.trim())
    if (own && parseFloat(cs.fontSize) < 12) push('f', { level: 'avviso', text: tr(`Testo a ${parseFloat(cs.fontSize)} px: sotto i 12 si legge male.`), nodeId: id(el) })
    if (w < 900 && /^(A|BUTTON)$/.test(el.tagName) && cs.display !== 'inline' && r.height < 40) push('t', { level: 'avviso', text: tr(`Area di tocco alta ${Math.round(r.height)} px: meglio almeno 40.`), nodeId: id(el) })
  })
  return out
}
