import { type CSSProperties, lazy, Suspense, useEffect, useMemo, useState, type DragEvent } from 'react'
import { Contact as ContactIcon, ALargeSmall, TriangleAlert, GalleryVertical, Images, ChevronRight, Code2, Component as ComponentIcon, Copy, FileText, Heading, Image as ImageIcon, Link2, Film, SquareDashed, Minus, MousePointerClick, Pencil, Play, Plus, Square, Trash2, Type, Upload, Video, Rows3, Columns3, Grid3x3, Box as BoxIcon, PanelTop, Sparkles, Zap, type LucideIcon, Folder, House, Search, SlidersHorizontal, Construction, Database, FileX, LayoutTemplate, AlignLeft, MessageCircleQuestion, Languages as LanguagesIcon } from 'lucide-react'
import type { Asset, BlockSchema, CmsDoc, CmsNode, CmsPage, Token } from '../core/types.ts'
import { auditPage, auditSite } from '../core/audit.ts'
import { descendants, pageOptions, pageTree, parentOf, parentPath, segment, type PageNode } from '../core/pages.ts'
import { find, cloneNode, collectLinks, countInstances, linkState, uid } from '../core/ops.ts'
import { Check, FieldInput, Focus, Row, Sel, Switch, thumb, Txt } from './fields.tsx'
import { FontPicker } from './fonts.tsx'
import { plain } from '../core/rich.ts'
import { askItem, copy, openSettings } from './common.ts'
import { ColorPicker, hexOf } from './color.tsx'
import { allowed, shown } from '../core/modules.ts'
import { emptied, entryOf, moveEntry, picsIn, valuesOf, type Entry } from '../core/entries.ts'
import { templateOf } from '../core/collections.ts'
import { UTILITY } from '../core/pages.ts'
import { SCREENS, shell, templatePage, utilityPage } from '../core/starters.ts'
import { DEVICE_HELP, StyleEditor } from './style.tsx'
import { generateScale, RATIOS, SCALE_DEFAULT } from '../core/typography.ts'
import type { Version } from './adapter.ts'
import { contactOf, contactText } from '../core/contacts.ts'
import { Contacts } from './contacts.tsx'
import { useTree } from './keys.tsx'
import { Grip, useDrag, type Spot } from './drag.tsx'
import { moveTo } from '../core/arrange.ts'
import { studio, useStudio, type Panel } from './state.ts'

// i pannelli che non servono subito si scaricano alla prima apertura: con un modulo spento non si scaricano mai
const Stats = lazy(() => import('./stats.tsx').then(m => ({ default: m.Stats })))
const Typography = lazy(() => import('./typography.tsx').then(m => ({ default: m.Typography })))
const Files = lazy(() => import('./files.tsx').then(m => ({ default: m.Files })))
const ImagesPanel = lazy(() => import('./images.tsx').then(m => ({ default: m.ImagesPanel })))
const GridPanel = lazy(() => import('./grid.tsx').then(m => ({ default: m.GridPanel })))
const Assistant = lazy(() => import('./assistant.tsx').then(m => ({ default: m.Assistant })))
const Collections = lazy(() => import('./collections.tsx').then(m => ({ default: m.Collections }))), LanguagesPanel = lazy(() => import('./languages.tsx').then(m => ({ default: m.LanguagesPanel }))), Access = lazy(() => import('./access.tsx').then(m => ({ default: m.Access }))), Settings = lazy(() => import('./settings.tsx').then(m => ({ default: m.Settings }))), SeoPanel = lazy(() => import('./seo.tsx').then(m => ({ default: m.SeoPanel }))), Plans = lazy(() => import('./publish.tsx').then(m => ({ default: m.Plans })))
const ICONS: Record<string, LucideIcon> = { section: PanelTop, container: Square, row: Columns3, stack: Rows3, grid: Grid3x3, heading: Heading, text: Type, button: MousePointerClick, link: Link2, linkbox: BoxIcon, image: ImageIcon, video: Video, divider: Minus, embed: Code2, component: ComponentIcon, 'collection-list': Database, richtext: AlignLeft, search: Search, faq: MessageCircleQuestion, contacts: ContactIcon, languages: LanguagesIcon }
const iconOf = (t: string, plugin?: string) => ICONS[t] ?? (plugin ? Sparkles : Code2)
export const dragProps = (label: string, node: () => CmsNode, pic = false) => ({
  draggable: true,
  // il canvas sa che è una foto: può sostituirne una senza toccare il layout
  onDragStart: (e: DragEvent) => { studio.drag = { node, label }; if (pic) e.dataTransfer.setData('application/x-cms-image', '1'); e.dataTransfer.setData('text/plain', label); e.dataTransfer.effectAllowed = 'copy' },
  // il messaggio di rilascio dal canvas può arrivare dopo la fine del trascinamento
  onDragEnd: () => { const d = studio.drag; setTimeout(() => { if (studio.drag === d) studio.drag = null }, 400) },
})
export const TITLES: Record<Panel, string> = { add: 'Aggiungi', pages: 'Pagine', tree: 'Navigator', components: 'Componenti', palette: 'Palette globale', type: 'Tipografia', grid: 'Griglia e righelli', files: 'File', images: 'Immagini', contacts: 'Contatti', links: 'Link', seo: 'SEO, AEO e GEO', languages: 'Lingue', collections: 'Collezioni', stats: 'Statistiche', check: 'Controllo', plugins: 'Plugin', history: 'Versioni', access: 'Account e accessi', settings: 'Impostazioni', assistant: 'Assistente' }

export function LeftPanel() {
  const { panel, doc } = useStudio()
  if (!panel || !doc) return null
  const W = { collections: Collections, languages: LanguagesPanel, access: Access, settings: Settings, stats: Stats, images: ImagesPanel }[panel as 'access']
  if (W) return <Suspense fallback={<section className="settings" aria-label={TITLES[panel]} />}><W /></Suspense>
  const P = { assistant: Assistant, add: Add, pages: Pages, tree: Tree, components: Components, palette: Palette, type: Typography, grid: GridPanel, files: Files, contacts: Contacts, links: Links, seo: SeoPanel, check: CheckPanel, plugins: Plugins, history: History }[panel as 'add']
  return <section className="left" aria-label={TITLES[panel]}><h2>{TITLES[panel]}</h2><div className="scroll"><Suspense><P /></Suspense></div></section>
}

function Add() {
  const { schema, doc } = useStudio(), [q, setQ] = useState('')
  const ok = (l: string) => l.toLowerCase().includes(q.trim().toLowerCase())
  const blocks = schema.blocks.filter(b => ok(b.label) && !b.intero && b.area !== 'shell' && (b.group !== 'Collezioni' || shown(doc!, 'collections')) && (b.type !== 'languages' || shown(doc!, 'languages')) && (!b.plugin || doc!.plugins[b.plugin]?.on))
  // prima le sezioni scritte per questo sito, poi gli elementi base
  const groups = [...new Set([...blocks.filter(b => !b.primitive), ...blocks].map(b => b.group))]
  const comps = doc!.components.filter(c => ok(c.name) && !fisso(c.root))
  const Item = ({ label, icon: I, make }: { label: string; icon: LucideIcon; make: () => CmsNode }) => <button className="tile" {...dragProps(label, make)} onClick={() => studio.insert(make())}><I size={20} strokeWidth={1.5} /><span>{label}</span></button>
  return <>
    <div className="sec"><input type="search" placeholder="Cerca un elemento" aria-label="Cerca un elemento" value={q} onChange={e => setQ(e.target.value)} /><p className="help">Clicca per aggiungere, o trascina sulla pagina.</p></div>
    {groups.map(g => <div className="sec" key={g}><h3>{g}</h3><div className="grid3">{blocks.filter(b => b.group === g).map(b => <Item key={b.type} label={b.label} icon={iconOf(b.type, b.plugin)} make={() => studio.makeNode(b)} />)}</div></div>)}
    {SCREENS.some(x => ok(x.label)) && <div className="sec"><h3>Schermate con segnaposto</h3><div className="grid3">{SCREENS.filter(x => ok(x.label)).map(x => <Item key={x.id} label={x.label} icon={x.id === 'grid' ? Images : GalleryVertical} make={x.make} />)}</div></div>}
    {comps.length > 0 && <div className="sec"><h3>Componenti</h3><div className="grid3">{comps.map(c => <Item key={c.id} label={c.name} icon={ComponentIcon} make={() => studio.makeInstance(c.id)} />)}</div></div>}
    {!groups.length && !comps.length && !SCREENS.some(x => ok(x.label)) && <div className="sec"><p className="help">Nessun elemento con questo nome.</p></div>}
  </>
}

const slugOf = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
/** Menu "Dove sta": le pagine rientrate per livello, senza quella che si sta spostando. */
const placeOptions = (doc: CmsDoc, not?: CmsPage) => [{ value: '', label: 'Primo livello' }, ...pageOptions(doc).filter(({ page: p }) => p.slug !== '/' && p !== not && !(not && descendants(doc, not).includes(p))).map(({ page: p, depth }) => ({ value: p.id, label: `${'\u2003'.repeat(depth)}${p.title}` }))]

/** Il rientro di una riga, livello per livello. */
const pageIn = (depth: number) => 8 + depth * 20
function Pages() {
  const keys = useTree(), { doc: d, view, lock, role } = useStudio(), doc = d!, [open, setOpen] = useState(''), [shut, setShut] = useState<Set<string>>(new Set()), [add, setAdd] = useState<{ parent: string } | null>(null)
  const tree = pageTree(doc), origin = doc.site.url.replace(/^https?:\/\/|\/$/g, '')
  const copyPage = (from: CmsPage, empty = false) => {
    const id = uid('p'), base = from.slug === '/' ? '/home-copia' : from.slug + '-copia'; let slug = base
    for (let n = 2; doc.pages.some(p => p.slug === slug); n++) slug = `${base}-${n}`
    if (studio.run([{ op: 'page.create', page: { id, title: from.title + ' copia', slug, seo: { ...from.seo, title: undefined }, root: empty ? emptied(doc, studio.s.schema, from.root) : cloneNode(from.root) }, index: doc.pages.indexOf(from) + 1 }])) { studio.open({ kind: 'page', id }); setOpen(id) }
  }
  const first = (n: PageNode): string | undefined => n.page?.id ?? n.children.map(first).find(Boolean)
  // ogni riga con i suoi vicini, per sapere dove cade
  const at = new Map<string, { n: PageNode; sibs: PageNode[]; up: PageNode | null; depth: number }>(), index = (l: PageNode[], up: PageNode | null, depth: number) => l.forEach(n => { at.set(n.path, { n, sibs: l, up, depth }); index(n.children, n, depth + 1) }); index(tree, null, 0)
  const name = (n: PageNode) => n.page?.title ?? n.segment, opened = (path: string) => setShut(s => { const x = new Set(s); x.delete(path); return x })
  const dnd = useDrag({
    name: k => { const p = at.get(k)?.n.page; return lock || role === 'view' || !p || k === '/' ? null : p.title },
    open: opened,
    spot: (from, over, y, x) => {
      const me = at.get(from), t = at.get(over); if (!me || !t || over === from || over.startsWith(from + '/')) return null
      const go = (up: PageNode | null, before: PageNode | undefined, row: string, pos: Spot['pos'], text: string, depth: number): Spot | null => {
        const l = (up ? up.children : tree).filter(c => c !== me.n), i = before ? l.indexOf(before) : l.length; if (up === me.up && i === me.sibs.indexOf(me.n)) return null
        return { row, pos, indent: pageIn(depth), text, note: `${up?.path ?? ''}/${me.n.segment}`, run: () => { if (up) opened(up.path); studio.run([{ op: 'page.nest', id: me.n.page!.id, parentId: up?.page?.id ?? null, before: before && first(before) }]) } }
      }
      const next = (e: typeof t) => { const l = e.sibs.filter(c => c !== me.n); return l[l.indexOf(e.n) + 1] }, where = (up: PageNode | null, rest: string) => up ? `In ${name(up)}, ${rest}` : rest[0].toUpperCase() + rest.slice(1)
      if (over !== '/' && t.n.page && y > .28 && y < .72) return go(t.n, undefined, over, 'in', `Sottopagina di ${name(t.n)}`, t.depth + 1)
      if (over !== '/' && y < .5) return t.up && !t.up.page ? null : go(t.up, t.n, over, 'before', where(t.up, `prima di ${name(t.n)}`), t.depth)
      // sotto una pagina aperta comincia il suo elenco: la linea dice quello che succede
      const kids = t.n.children.filter(c => c !== me.n); if (kids.length && !shut.has(over)) return t.n.page ? go(t.n, kids[0], over, 'after', `Sottopagina di ${name(t.n)}, la prima`, t.depth + 1) : null
      let e = t; while (e.up && !next(e) && x < pageIn(e.depth)) e = at.get(e.up.path)!
      return e.up && !e.up.page ? null : go(e.up, next(e), over, 'after', where(e.up, `dopo ${name(e.n)}`), e.depth)
    },
  })
  /** Le linee che legano una sottopagina alla sua pagina. */
  const lines = (more: boolean[], leaf: boolean) => more.map((m, k) => <i key={k} className="ln" style={{ left: pageIn(k) + 9 }} data-m={k === more.length - 1 ? m ? 'tee' : 'end' : m ? 'on' : 'no'} data-leaf={leaf || undefined} />)
  const line = (n: PageNode, depth: number, more: boolean[]) => {
    const p = n.page, home = n.path === '/', closed = shut.has(n.path), I = home ? House : p ? FileText : Folder, sel = !!p && view.kind === 'page' && view.id === p.id, { over, ...drop } = dnd.row(n.path) as ReturnType<typeof dnd.row> & { over?: number }
    const bad = p && role !== 'view' && auditPage(doc, p).some(x => x.level === 'errore' && (!x.nodeId || JSON.stringify(p.root).includes(`"${x.nodeId}"`))), c = n.children.length, sub = !lock && !home && !!p && (c > 0 || (sel && !depth)) && !closed
    return <div key={n.path} role="none">
      <div className="pg" role="treeitem" aria-level={depth + 1} aria-expanded={c ? !closed : undefined} aria-selected={sel} {...drop} style={{ paddingLeft: pageIn(depth), '--in': over === undefined ? undefined : over + 'px' } as CSSProperties}>
        {lines(more, !c)}
        {c ? <button className="tw" aria-label={`${closed ? 'Apri' : 'Chiudi'} le sottopagine di ${name(n)}`} onClick={() => setShut(s => { const x = new Set(s); closed ? x.delete(n.path) : x.add(n.path); return x })}><ChevronRight size={13} className={closed ? '' : 'turn'} /></button> : <i className="tw" />}
        <button className="grow" disabled={!p} title={p ? origin + n.path : 'Nessuna pagina a questo indirizzo: serve solo da cartella'} onClick={() => p && studio.open({ kind: 'page', id: p.id })}><I size={14} /><span>{name(n)}<small>{n.path}{c > 0 && `, ${c} ${c === 1 ? 'sottopagina' : 'sottopagine'}`}</small></span>{bad && <TriangleAlert className="warn" size={13} aria-label="Ci sono problemi: vedi Controllo" />}</button>
        {!lock && !home && p && !sub && <button className="ic" title="Aggiungi sottopagina" aria-label={`Aggiungi una sottopagina a ${p.title}`} onClick={() => { setAdd({ parent: p.id }); setOpen(''); opened(n.path) }}><Plus size={14} /></button>}
        {!lock && p && <button className="ic" title="Impostazioni pagina" aria-label={`Impostazioni di ${p.title}`} aria-expanded={open === p.id} onClick={() => { setOpen(open === p.id ? '' : p.id); setAdd(null) }}><SlidersHorizontal size={13} /></button>}
        {!lock && !home && p && <Grip />}
      </div>
      {!lock && p && open === p.id && <PageSettings key={p.id + p.slug} p={p} copy={e => copyPage(p, e)} sub={home ? undefined : () => { setAdd({ parent: p.id }); setOpen(''); opened(n.path) }} />}
      {!closed && c > 0 && <div role="group">{n.children.map((k, i) => line(k, depth + 1, [...more, i < c - 1 || sub]))}</div>}
      {add?.parent === p?.id && add && p ? <NewPage parent={p.id} origin={origin} close={() => setAdd(null)} />
        : sub && <button className="pg pg-new" style={{ paddingLeft: pageIn(depth + 1) }} aria-label={`Aggiungi una sottopagina a ${p!.title}`} onClick={() => { setAdd({ parent: p!.id }); setOpen('') }}>{lines([...more, false], true)}<i className="tw" /><Plus size={13} />Sottopagina</button>}
    </div>
  }
  return <>
    {!lock && (add?.parent === '' ? <NewPage parent="" origin={origin} close={() => setAdd(null)} /> : <div className="sec"><button className="btn pri" onClick={() => { setAdd({ parent: '' }); setOpen('') }}><Plus size={13} />Nuova pagina</button></div>)}
    <h3 className="pgs-h">Pagine statiche<small>{doc.pages.filter(p => !p.kind).length}</small></h3>
    <div className="pgs" {...keys} {...dnd.box} aria-label="Pagine statiche">{tree.map(n => line(n, 0, []))}</div>{dnd.ghost}
    {!lock && <div className="sec"><p className="help">Trascina una pagina sopra un'altra per farne una sottopagina, o tra due per riordinarle. Il vecchio indirizzo porta da solo al nuovo.</p></div>}
    <CollectionPages /><UtilityPages open={open} setOpen={id => { setOpen(id); setAdd(null) }} origin={origin} />
    {doc.redirects.length > 0 && <details className="sec"><summary>Reindirizzamenti ({doc.redirects.length})</summary>{doc.redirects.map(r => <p className="help mono" key={r.from}>{r.from} → {r.to}</p>)}</details>}
  </>
}
/** Una riga per collezione: il modello è uno solo, le pagine sono tante quante le voci. */
function CollectionPages() {
  const { doc: d, view, lock } = useStudio(), doc = d!, list = doc.collections ?? []
  if (!allowed(doc, 'collections')) return null
  return <><h3 className="pgs-h">Pagine di collezione{!lock && <button className="mini" onClick={() => studio.set({ panel: 'collections', coll: { id: 'nuova' } })}><Plus size={12} />Collezione</button>}</h3>
    <div className="pgs">{list.map(c => { const t = templateOf(doc, c.id), live = c.items.filter(i => !i.draft).length; return <div className="pg" key={c.id} data-on={(t && view.kind === 'page' && view.id === t.id) || undefined}><i className="tw" />
      <button className="grow" title={t ? 'Apri la pagina modello' : 'Manca la pagina modello'} onClick={() => { if (t) return studio.open({ kind: 'page', id: t.id }); if (lock) return studio.openItem(c.id); const p = templatePage(doc, c); if (studio.run([{ op: 'page.create', page: p }])) studio.open({ kind: 'page', id: p.id }) }}><LayoutTemplate size={14} /><span>{c.name}<small>{t ? `${c.slug}/…, ${live} ${live === 1 ? 'pagina online' : 'pagine online'}` : 'Senza pagina modello: clic per crearla'}</small></span></button>
      <button className="ic" title={`Aggiungi ${c.singular.toLowerCase()}`} aria-label={`Aggiungi una voce a ${c.name}`} onClick={() => askItem(c)}><Plus size={14} /></button><button className="ic" title="Voci e campi" aria-label={`Apri ${c.name}`} onClick={() => studio.openItem(c.id)}><Database size={13} /></button></div> })}
      {!list.length && <p className="help pgs-n">Articoli, progetti, prodotti: disegni una pagina sola e ogni voce la riempie.</p>}</div></>
}
function UtilityPages({ open, setOpen, origin }: { open: string; setOpen: (id: string) => void; origin: string }) {
  const { doc: d, view, lock } = useStudio(), doc = d!, all = Object.entries(UTILITY) as [keyof typeof UTILITY, (typeof UTILITY)['notfound']][], icon = { notfound: FileX, search: Search, closed: Construction }
  return <><h3 className="pgs-h">Pagine di utilità</h3><div className="pgs">{all.map(([u, x]) => { const p = doc.pages.find(q => q.utility === u), I = icon[u]; if (!p && lock) return null; return <div key={u}><div className="pg" data-off={!p || undefined} data-on={(p && view.kind === 'page' && view.id === p.id) || undefined}><i className="tw" />
    <button className="grow" title={p ? undefined : 'Clicca per crearla'} onClick={() => { if (p) return studio.open({ kind: 'page', id: p.id }); const n = utilityPage(doc, u); if (studio.run([{ op: 'page.create', page: n }])) studio.open({ kind: 'page', id: n.id }) }}><I size={14} /><span>{p?.title ?? x.title}<small>{u === 'closed' && doc.site.closed ? 'Attiva: copre tutto il sito' : p && u === 'search' ? p.slug : x.hint}</small></span>{u === 'closed' && doc.site.closed && <TriangleAlert className="warn" size={13} aria-label="Attiva" />}</button>
    {!lock && (p ? <button className="ic" title="Impostazioni pagina" aria-label={`Impostazioni di ${p.title}`} aria-expanded={open === p.id} onClick={() => setOpen(open === p.id ? '' : p.id)}><SlidersHorizontal size={13} /></button> : <span className="pg-add"><Plus size={13} />Crea</span>)}</div>
    {!lock && p && open === p.id && <div className="newpg"><Row label="Nome" stack><Txt label="Nome della pagina" value={p.title} onChange={title => studio.run([{ op: 'page.update', id: p.id, title }], p.id + 't')} /></Row>
      {u === 'search' && <><Row label="Indirizzo" stack><Txt label="Indirizzo" commit value={p.slug.slice(1)} onChange={slug => studio.run([{ op: 'page.update', id: p.id, slug }])} /></Row><p className="url">{origin}<b>{p.slug}</b></p></>}
      {u === 'closed' && <><Check label="Mostra questa pagina al posto di tutto il sito" value={!!doc.site.closed} onChange={v => studio.run([{ op: 'site.update', site: { closed: v || undefined } }])} /><p className="help">Vale dalla prossima pubblicazione. Usala per poche ore: se resta a lungo i motori di ricerca tolgono le altre pagine.</p></>}
      {u === 'notfound' && <p className="help">Chi apre un indirizzo sbagliato vede questa pagina, con la risposta 404 corretta per Google.</p>}
      <div className="btns"><button className="btn" onClick={() => { if (studio.run([...(u === 'closed' && doc.site.closed ? [{ op: 'site.update' as const, site: { closed: undefined } }] : []), { op: 'page.delete', id: p.id }]) && view.id === p.id) studio.open({ kind: 'page', id: doc.pages[0].id }) }}><Trash2 size={13} />Elimina</button></div></div>}</div> })}</div></>
}
function NewPage({ parent, origin, close }: { parent: string; origin: string; close: () => void }) {
  const doc = useStudio().doc!, [title, setTitle] = useState(''), [up, setUp] = useState(parent), [seg, setSeg] = useState<string | null>(null), base = doc.pages.find(p => p.id === up)?.slug ?? '', s = seg ?? slugOf(title), slug = `${base}/${s}`, taken = !!s && doc.pages.some(p => p.slug === slug)
  const create = () => {
    const id = uid('p')
    const page: CmsPage = { id, title: title.trim(), slug, seo: {}, root: shell(doc) }
    if (studio.run([{ op: 'page.create', page }])) { studio.open({ kind: 'page', id }); close() }
  }
  return <form className="newpg" onSubmit={e => { e.preventDefault(); if (title.trim() && s && !taken) create() }}><h3>{parent ? `Nuova sottopagina di ${doc.pages.find(p => p.id === parent)?.title}` : 'Nuova pagina'}</h3>
    <label><span className="lab">Nome</span><input autoFocus value={title} onChange={e => setTitle(e.target.value)} onKeyDown={e => e.key === 'Escape' && close()} /></label>
    <div><span className="lab">Dove sta</span><Sel label="Dove sta" value={up} onChange={setUp} options={placeOptions(doc)} /></div>
    <label><span className="lab">Indirizzo</span><input value={s} onChange={e => setSeg(e.target.value.toLowerCase().replace(/[^a-z0-9-]+/g, '-'))} /></label>
    <p className="url">{origin}{base}/<b>{s || '…'}</b></p>{taken && <p className="bad" role="alert">C'è già una pagina a questo indirizzo.</p>}
    <div className="btns"><button type="button" className="btn" onClick={close}>Annulla</button><button className="btn pri" disabled={!title.trim() || !s || taken}>Crea</button></div></form>
}
/** Nome, posizione e indirizzo di una pagina: gli stessi campi nell'elenco delle pagine e nella colonna di destra. */
export function PageAddress({ p }: { p: CmsPage }) {
  const doc = useStudio().doc!, origin = doc.site.url.replace(/^https?:\/\/|\/$/g, ''), kids = descendants(doc, p), home = p.slug === '/', base = parentPath(p.slug) ?? '', n = `${kids.length} ${kids.length === 1 ? 'sottopagina' : 'sottopagine'}`
  return <>
    <Row label="Nome" stack><Txt label="Nome della pagina" value={p.title} onChange={title => studio.run([{ op: 'page.update', id: p.id, title }], p.id + 't')} /></Row>
    {home ? <p className="help">È la pagina iniziale: il suo indirizzo è {origin}.</p> : <>
      <Row label="Dove sta" stack><Sel label="Dove sta" value={parentOf(doc, p)?.id ?? ''} onChange={v => studio.run([{ op: 'page.nest', id: p.id, parentId: v || null }])} options={placeOptions(doc, p)} /></Row>
      <Row label="Indirizzo" stack><Txt label="Indirizzo" commit value={segment(p.slug)} onChange={v => { const s = slugOf(v); if (s) studio.run([{ op: 'page.update', id: p.id, slug: `${base}/${s}` }]) }} /></Row><p className="url">{origin}{base}/<b>{segment(p.slug)}</b></p>
      {kids.length > 0 && <p className="help">Se cambi indirizzo o posizione, {kids.length === 1 ? 'la sottopagina la segue' : `le ${n} la seguono`}.</p>}</>}
  </>
}
function PageSettings({ p, copy, sub }: { p: CmsPage; sub?: () => void; copy: (empty?: boolean) => void }) {
  const doc = useStudio().doc!, kids = descendants(doc, p), [ask, setAsk] = useState(false), home = p.slug === '/', n = `${kids.length} ${kids.length === 1 ? 'sottopagina' : 'sottopagine'}`
  const del = () => { const at = parentOf(doc, p)?.id ?? doc.pages[0].id; if (studio.run([{ op: 'page.delete', id: p.id, deep: true }])) studio.open({ kind: 'page', id: at }) }
  return <div className="newpg">
    <PageAddress p={p} />
    <div className="btns">{sub && <button className="btn" onClick={sub}><Plus size={13} />Sottopagina</button>}<button className="btn" onClick={() => { studio.open({ kind: 'page', id: p.id }); studio.set({ panel: 'seo' }) }}><Search size={13} />SEO</button><button className="btn" onClick={() => copy()}><Copy size={13} />Duplica</button>{picsIn(studio.s.doc!, studio.s.schema, p.root).some(x => x.src) && <button className="btn" title="Stesse sezioni e colonne, con i segnaposto al posto delle foto" onClick={() => copy(true)}><Images size={13} />Duplica senza foto</button>}{!home && <button className="btn" onClick={() => setAsk(true)}><Trash2 size={13} />Elimina</button>}</div>
    {ask && <div className="ask"><p>Eliminare {p.title}?{kids.length > 0 && ` Se ne ${kids.length === 1 ? 'va anche' : 'vanno anche'} ${n}: per tenerle, spostale prima.`} Puoi sempre annullare.</p><div className="btns"><button className="btn" onClick={() => setAsk(false)}>Annulla</button><button className="btn pri" onClick={del}>{kids.length ? 'Elimina tutto' : 'Elimina'}</button></div></div>}
  </div>
}
/** Menu, contatti e dati comuni di un sito importato intero: stanno fuori dalle pagine, ma si vedono in tutte. */
const fisso = (n: CmsNode) => studio.block(n.type)?.area === 'shell'
interface Part { /** nodo a cui appartiene, se non è quello in cui si vede */ of?: string; path: string; label: string; pic: boolean; deep: number; /** pezzo della pagina a cui appartiene */ g?: string; /** collezione da cui arriva */ coll?: string; icon?: 'link' | 'film' }
/** Una sezione scritta a codice è un blocco solo, ma dentro ha titoli, testi, foto e voci: qui si vedono tutti. */
function partsOf(n: CmsNode): Part[] {
  const b = studio.block(n.type); if (!b || b.container || n.type === 'component' || (b.primitive && n.type !== 'faq')) return []
  const vals = valuesOf(studio.s.doc!, studio.s.schema, { id: n.id }), text = (v: unknown, l: string) => typeof v === 'string' && v.trim() ? plain(v).slice(0, 40) : l
  const l: Part[] = Object.entries(b.fields).flatMap(([k, f]): Part[] => { const p = (x: Omit<Part, 'path' | 'g'> & { path?: string }): Part => ({ path: k, g: f.gruppo, ...x })
    if (k === 'cmsSlug') return []
    if (f.type === 'text' || f.type === 'textarea') return [p({ label: text(vals[k], f.label), pic: false, deep: 0 })]
    if (f.type === 'image') return [p({ label: vals[k]?.alt || f.label, pic: true, deep: 0 })]
    if (b.intero && f.type === 'video') return [p({ label: f.label, pic: false, deep: 0, icon: 'film' })]
    if (b.intero && f.type === 'link') return [p({ label: linkName(vals[k]?.href, f.label), pic: false, deep: 0, icon: 'link' })]
    if (f.type !== 'list') return []
    if (n.lists?.[k]) return b.intero ? [p({ label: f.label, pic: false, deep: 0, coll: n.lists[k].collection })] : []
    return (vals[k] ?? []).slice(0, b.intero ? 80 : 40).flatMap((v: any, i: number) => { const main = f.itemLabel ?? Object.entries(f.fields).find(([, x]) => x.type === 'text' || x.type === 'textarea')?.[0], shot = !main && b.intero ? Object.entries(f.fields).find(([, x]) => x.type === 'image')?.[0] : null; return main || shot ? [p({ path: `${k}.${i}.${main ?? shot}`, label: text(main && v[main], `${f.label} ${i + 1}`), pic: !!shot, deep: 1 })] : [] }) })
  if (!b.intero) return l
  // i pezzi seguono la pagina: prima quello che si incontra prima
  const at = (g?: string) => Math.min(...l.filter(x => x.g === g).map(x => studio.s.ordine[`${n.id}|${x.path}`] ?? 1e6)), gs = [...new Set(l.map(x => x.g))].map(g => ({ g, a: at(g) })).sort((x, y) => x.a - y.a)
  const mine = gs.flatMap(({ g }) => l.filter(x => x.g === g)); if (fisso(n)) return mine
  // ciò che la pagina mostra ma sta nei dati comuni: i progetti, i contatti
  const out: Part[] = [], had = new Set<string>()
  for (const k of studio.s.visti[n.id] ?? []) { const [id, path] = k.split('|'), o = find(studio.s.doc!, id)?.node; if (!o) continue; const head = path.split('.').slice(0, 2).join('.'), p = partsOf(o).find(x => x.path === path || x.path === path.split('.')[0] || (x.deep > 0 && x.path.startsWith(head + '.'))); if (p && !had.has(id + p.path)) { had.add(id + p.path); out.push({ ...p, of: id }) } }
  return [...mine, ...out]
}
const linkName = (h: string | undefined, l: string) => { const c = h && contactOf(studio.s.doc!, h); return c ? c.label || contactText(c) : l }
function Tree() {
  const keys = useTree(), s = useStudio(), root = studio.root(), [shut, setShut] = useState<Set<string>>(new Set()), [wide, setWide] = useState<Set<string>>(new Set())
  useEffect(() => { document.querySelector('.tree [aria-selected=true]')?.scrollIntoView({ block: 'nearest' }) }, [s.sel])
  const at = new Map<string, { n: CmsNode; up: CmsNode | null; i: number; d: number }>(), index = (n: CmsNode, up: CmsNode | null, i: number, d: number) => { at.set(n.id, { n, up, i, d }); n.children?.forEach((k, j) => index(k, n, j, d + 1)) }; if (root) index(root, null, 0, 0)
  const fissi = s.view.kind === 'page' ? s.doc!.components.map(c => c.root).filter(fisso) : []; fissi.forEach(n => index(n, null, 0, 0))
  const opened = (id: string) => setShut(s => { const x = new Set(s); x.delete(id); return x }), pad = (d: number) => 8 + d * 14
  const voice = (key: string) => { const [id, path] = key.split('|'); return path ? entryOf(s.doc!, s.schema, id, null, path) : null }, vname = (e: Entry, i: number, id: string) => partsOf(at.get(id)!.n).find(p => p.path.startsWith(`${e.list}.${i}.`))?.label ?? `voce ${i + 1}`
  const dnd = useDrag({
    name: k => { if (s.lock || s.role === 'view') return null; const [id, path] = k.split('|'), e = path && !s.locale ? voice(k) : null; return path ? e && e.items.length > 1 ? vname(e, e.index, id) : null : at.get(id)?.up ? studio.label(at.get(id)!.n) : null },
    open: opened,
    spot: (from, over, y, x) => {
      const [id, path] = over.split('|'), t = at.get(id); if (!t || (fisso(t.n) && !from.includes('|'))) return null
      if (from.includes('|')) { // una voce si sposta solo nel suo elenco
        const e = voice(from), o = path && id === from.split('|')[0] ? voice(over) : null; if (!e || !o || o.list !== e.list) return null
        const slot = o.index + (y < .5 ? 0 : 1), to = slot > e.index ? slot - 1 : slot; if (to === e.index) return null
        return { row: over, pos: y < .5 ? 'before' : 'after', indent: pad(t.d + 2), text: `${y < .5 ? 'Prima di' : 'Dopo'} ${vname(o, o.index, id)}`, run: () => { const ops = moveEntry(s.doc!, s.schema, e, to); if (ops && studio.run(ops)) studio.set({ sel: id, inner: null, path: [e.list, to, ...from.split('|')[1].slice(e.list.length + 1).split('.').slice(1)].join('.') }) } }
      }
      const go = (to: { parentId: string; index: number }, row: string, pos: Spot['pos'], text: string, d: number): Spot | null => { const ops = moveTo(s.doc!, from, to); return ops && { row, pos, indent: pad(d), text, run: () => { opened(to.parentId); if (studio.run(ops)) studio.select(from, true) } } }
      const box = !!studio.block(t.n.type)?.container, kids = t.n.children ?? [], l = studio.label
      if (!path) {
        if (!t.up) return go({ parentId: id, index: 0 }, over, 'after', 'In cima alla pagina', 1)
        if (box && y > .28 && y < .72) return go({ parentId: id, index: kids.length }, over, 'in', `Dentro ${l(t.n)}`, t.d + 1)
        if (y < .5) return go({ parentId: t.up.id, index: t.i }, over, 'before', `Prima di ${l(t.n)}`, t.d)
        // sotto un contenitore aperto cominciano i suoi elementi
        if (kids.length && !shut.has(id)) return go({ parentId: id, index: 0 }, over, 'after', `Dentro ${l(t.n)}, per primo`, t.d + 1)
      }
      if (!t.up) return null
      // le parti di una sezione non si dividono: si cade dopo la sezione. Più a sinistra, si esce dal contenitore
      const parts = shut.has(id) ? [] : partsOf(t.n), row = parts.length ? `${id}|${parts.at(-1)!.path}` : over; let e = t; while (e.up && at.get(e.up.id)?.up && e.i === e.up.children!.length - 1 && x < pad(e.d)) e = at.get(e.up.id)!
      return go({ parentId: e.up!.id, index: e.i + 1 }, row, 'after', `Dopo ${l(e.n)}`, e.d)
    },
  })
  if (!root) return null
  const line = (key: string) => { const { over, ...r } = dnd.row(key) as ReturnType<typeof dnd.row> & { over?: number }; return { r, v: { '--in': over === undefined ? undefined : over + 'px' } as CSSProperties } }
  const part = (n: CmsNode, d: number, x: Part, free: boolean) => { const id = x.of ?? n.id, k = `${id}|${x.path}`, { r, v } = line(k), I = x.coll ? Database : x.pic ? ImageIcon : x.icon === 'link' ? Link2 : x.icon === 'film' ? Film : Type
    return <div key={x.path} className="node part" role="treeitem" aria-level={d + 2 + x.deep} {...r} aria-selected={s.sel === id && s.path === x.path} style={{ paddingLeft: pad(d + 1 + x.deep), ...v }}><span className="tw" /><button className="grow" onClick={() => { if (x.coll) return studio.openItem(x.coll); studio.set({ sel: id, inner: null, path: x.pic && !studio.block(n.type)?.intero ? null : x.path, tab: 'content' }); studio.post({ t: 'scroll', id, path: x.path }) }}><I size={12} /><span>{x.label}</span></button>{free && x.deep > 0 && !s.locale && <Grip />}</div> }
  /** I pezzi di una pagina importata intera: Testata, Prezzi, Domande… ognuno con i suoi testi dentro. */
  const rows = (n: CmsNode, d: number, parts: Part[], free: boolean) => { const gs = [...new Set(parts.map(x => x.g))]; if (gs.length < 2) return parts.map(x => part(n, d, x, free))
    return gs.map(g => { const l = parts.filter(x => x.g === g), k = `${n.id}#${g}`, mine = !!s.path && l.some(x => (x.of ?? n.id) === s.sel && (x.path === s.path || (x.deep > 0 && s.path!.startsWith(x.path.split('.').slice(0, 2).join('.') + '.')))), on = wide.has(k) !== mine, flip = () => { const x = new Set(wide); x.has(k) ? x.delete(k) : x.add(k); setWide(x) }
      return <div key={k}><div className="node" role="treeitem" aria-level={d + 2} aria-expanded={on} aria-selected={false} style={{ paddingLeft: pad(d + 1) }}><button className="tw" aria-label={on ? 'Chiudi' : 'Apri'} onClick={flip}><ChevronRight size={12} className={on ? 'turn' : ''} /></button><button className="grow" onClick={() => { if (!on) flip(); studio.post({ t: 'scroll', id: l[0].of ?? n.id, path: l[0].path }) }}><SquareDashed size={13} /><span>{g ?? 'Altro'}</span></button><small>{l.length}</small></div>{on && l.map(x => part(n, d + 1, x, free))}</div> }) }
  const render = (n: CmsNode, d: number, parent: CmsNode | null): React.ReactNode => {
    const I = iconOf(n.type), kids = n.children ?? [], parts = partsOf(n), more = kids.length > 0 || parts.length > 0, { r, v } = line(n.id), free = !s.lock && s.role !== 'view'
    return <div key={n.id}><div className="node" role="treeitem" aria-level={d + 1} aria-expanded={more ? !shut.has(n.id) : undefined} aria-selected={s.sel === n.id && !s.path} data-comp={n.type === 'component' || undefined} {...r} style={{ paddingLeft: pad(d), ...v }}>
      {more ? <button className="tw" aria-label={shut.has(n.id) ? 'Apri' : 'Chiudi'} onClick={() => { const x = new Set(shut); x.has(n.id) ? x.delete(n.id) : x.add(n.id); setShut(x) }}><ChevronRight size={12} className={shut.has(n.id) ? '' : 'turn'} /></button> : <span className="tw" />}
      <button className="grow" onClick={() => studio.select(n.id, true)}><I size={13} /><span>{studio.label(n)}</span></button>
      {n.motion?.length ? <Zap size={11} aria-label="Ha interazioni" /> : null}{n.hidden?.[s.device] ? <small>nascosto</small> : null}{free && parent && <Grip />}
    </div>{!shut.has(n.id) && kids.map(k => render(k, d + 1, n))}{!shut.has(n.id) && rows(n, d, parts, free)}</div>
  }
  return <><div className="tree" {...keys} {...dnd.box} aria-label="Navigator">{render(root, 0, null)}{fissi.length > 0 && <><h3 className="tree-h">In tutte le pagine</h3>{fissi.map(n => render(n, 0, null))}</>}</div>{dnd.ghost}</>
}

function Components() {
  const { doc, view } = useStudio(), hit = studio.selected(), [name, setName] = useState<string | null>(null)
  const can = hit?.parent && hit.node.type !== 'component'
  return <>
    <div className="sec">{name === null ? <button className="btn pri" disabled={!can} onClick={() => setName(studio.label(hit!.node))}><Plus size={13} />Crea dalla selezione</button> : <form className="inline" onSubmit={e => { e.preventDefault(); if (name.trim()) studio.toComponent(name.trim()); setName(null) }}><input autoFocus aria-label="Nome del componente" value={name} onChange={e => setName(e.target.value)} /><button className="btn pri">Crea</button></form>}
      {!can && <p className="help">Seleziona un elemento della pagina per trasformarlo in componente.</p>}</div>
    <div className="rows">{doc!.components.filter(c => !fisso(c.root)).map(c => { const n = countInstances(doc!, c.id); return <div className="line" key={c.id} aria-current={view.kind === 'component' && view.id === c.id || undefined}>
      <button className="grow" {...dragProps(c.name, () => studio.makeInstance(c.id))} title="Clicca per inserirlo, o trascinalo" onClick={() => studio.insert(studio.makeInstance(c.id))}><ComponentIcon size={14} /><span>{c.name}<small>{n === 1 ? '1 istanza' : `${n} istanze`}</small></span></button>
      <button className="ic" title="Modifica" aria-label={`Modifica ${c.name}`} onClick={() => studio.open({ kind: 'component', id: c.id }, c.root.id)}><Pencil size={13} /></button>
      <button className="ic" title={n ? 'Ancora in uso' : 'Elimina'} aria-label={`Elimina ${c.name}`} disabled={!!n} onClick={() => { if (view.id === c.id) studio.open({ kind: 'page', id: doc!.pages[0].id }); studio.run([{ op: 'component.delete', id: c.id }]) }}><Trash2 size={13} /></button></div> })}</div>
  </>
}

function Palette() {
  const { doc } = useStudio(), [open, setOpen] = useState('')
  const uses = useMemo(() => { const j = JSON.stringify([doc!.pages, doc!.components, doc!.type, doc!.classes]); return (t: Token) => j.split(`var(${t.cssVar})`).length - 1 + (j.match(new RegExp(`[ch]=${t.cssVar}(?![\\w-])`, 'g'))?.length ?? 0) }, [doc])
  const put = (t: Token, k: string) => studio.run([{ op: 'token.set', token: t }], t.id + k)
  const add = (kind: Token['kind'], value: string, stem: string) => { let n = 1; while (doc!.tokens.some(t => t.cssVar === `--${stem}-${n}`)) n++; const id = uid('t'); put({ id, kind, name: `${stem[0].toUpperCase()}${stem.slice(1)} ${n}`, cssVar: `--${stem}-${n}`, value }, 'new'); setOpen(id) }
  const foot = (t: Token) => { const n = uses(t); return <><div className="tk-f"><button className="mini mono" title="Copia la variabile da usare nel codice" onClick={() => copy(`var(${t.cssVar})`)}><Copy size={12} />{t.cssVar}</button><button className="ic" title={n ? 'Prima toglilo da dove è usato' : 'Elimina'} aria-label={`Elimina ${t.name}`} disabled={n > 0} onClick={() => { studio.run([{ op: 'token.delete', id: t.id }]); setOpen('') }}><Trash2 size={13} /></button></div><p className="help">{n ? `Usato ${n} ${n === 1 ? 'volta' : 'volte'} negli stili dello studio.` : 'Non è negli stili dello studio. Il codice del sito però potrebbe usarlo: prima di eliminarlo controlla.'}</p></> }
  const group = (kind: Token['kind'], title: string, help: string, onAdd: () => void) => { const l = doc!.tokens.filter(t => t.kind === kind); return <div className="sec tks"><h3>{title}<button className="ic" aria-label={`Aggiungi: ${title}`} onClick={onAdd}><Plus size={14} /></button></h3>
    {l.map(t => <div className="tk" key={t.id} data-open={open === t.id || undefined}><button className="tk-h" aria-expanded={open === t.id} onClick={() => setOpen(open === t.id ? '' : t.id)}>{kind === 'color' && <i className="tk-c" style={{ '--c': t.value } as CSSProperties} />}<span>{t.name}</span><small>{kind === 'color' ? hexOf(t.value) : t.value}</small></button>
      {open === t.id && <div className="tk-b"><Row label="Nome"><Txt label={`Nome: ${t.name}`} value={t.name} onChange={name => put({ ...t, name }, 'n')} /></Row>{kind === 'color' ? <ColorPicker label={t.name} value={t.value} onChange={value => put({ ...t, value }, 'v')} /> : <Row label="Valore"><Txt label={`Valore: ${t.name}`} commit value={t.value} onChange={value => put({ ...t, value }, 'v')} /></Row>}{foot(t)}</div>}</div>)}<p className="help">{help}</p></div> }
  return <>
    {group('color', 'Colori', 'Cambiano ovunque, anche nelle sezioni scritte a codice che usano la variabile.', () => add('color', '#888888', 'colore'))}
    {group('size', 'Misure', 'Spazi e dimensioni da riusare, es. clamp(48px, 8vw, 120px).', () => add('size', '24px', 'misura'))}
    <div className="sec"><button className="btn" onClick={() => studio.set({ panel: 'type' })}><ALargeSmall size={14} />Font e stili di testo</button></div>
  </>
}

function Links() {
  const { doc } = useStudio(), [open, setOpen] = useState(''), [to, setTo] = useState('')
  const links = collectLinks(doc!), by = new Map<string, typeof links>()
  links.forEach(l => by.set(l.href, [...(by.get(l.href) ?? []), l]))
  const order = { rotto: 0, vuoto: 1, interno: 2, ancora: 3, esterno: 4, contatto: 5 }
  const rows = [...by].map(([href, uses]) => ({ href, uses, st: linkState(doc!, href) })).sort((a, b) => order[a.st] - order[b.st])
  const name = (h: string) => contactOf(doc!, h) ? contactOf(doc!, h)!.label || contactText(contactOf(doc!, h)!) : h.startsWith('page:') ? `${doc!.pages.find(p => p.id === h.slice(5).split('#')[0])?.title ?? 'Pagina eliminata'}${h.includes('#') ? ' #' + h.split('#')[1] : ''}` : h === '#' || !h ? 'Senza destinazione' : h
  return <>
    <div className="sec"><p className="help">{links.length} link in tutto il sito. Da qui li cambi in un colpo solo, ovunque compaiano.</p></div>
    <div className="rows">{rows.map(r => <div key={r.href}><div className="line"><button className="grow" aria-expanded={open === r.href} onClick={() => { setOpen(open === r.href ? '' : r.href); setTo('') }}><Link2 size={14} /><span>{name(r.href)}<small>{r.uses.length === 1 ? '1 punto' : `${r.uses.length} punti`}</small></span></button><em className={`tag ${r.st}`}>{r.st}</em></div>
      {open === r.href && <div className="sec nest">{r.uses.map((u, i) => <button className="use" key={i} onClick={() => { studio.reveal(u.nodeId); studio.set({ tab: 'content', inspector: true }) }}>{u.label}<small>{u.owner.kind === 'page' ? doc!.pages.find(p => p.id === u.owner.id)?.title : `Componente ${doc!.components.find(c => c.id === u.owner.id)?.name}`}</small></button>)}
        <form className="inline" onSubmit={e => { e.preventDefault(); if (to && studio.run([{ op: 'link.replace', from: r.href, to }])) setOpen('') }}><input list="cms-pages" aria-label="Nuova destinazione" placeholder="Nuova destinazione" value={to} onChange={e => setTo(e.target.value)} /><datalist id="cms-pages">{doc!.pages.map(p => <option key={p.id} value={`page:${p.id}`}>{p.title}</option>)}</datalist><button className="btn pri" disabled={!to}>Cambia tutti</button></form></div>}</div>)}</div>
  </>
}

function CheckPanel() {
  const { doc, domIssues, checking, view } = useStudio(), issues = auditSite(doc!)
  const Item = ({ i, dev }: { i: (typeof issues)[number]; dev?: string }) => <button className="issue" data-l={i.level} onClick={() => { if (dev) studio.set({ device: dev as any }); if (i.nodeId) { studio.reveal(i.nodeId); studio.set({ tab: dev ? 'style' : 'content', inspector: true }) } else { studio.open({ kind: 'page', id: i.pageId! }); studio.set({ panel: 'seo' }) } }}>{i.text}</button>
  return <>
    <div className="sec"><h3>Mobile e tablet</h3><p className="help">Apre la pagina a 834, 667 e 390 px e misura il layout vero: cosa esce dallo schermo, testi troppo piccoli, bottoni difficili da toccare.</p><button className="btn pri" disabled={checking || view.kind !== 'page'} onClick={() => studio.checkDevices()}>{checking ? 'Controllo…' : 'Controlla questa pagina'}</button>
      {domIssues && !domIssues.length && <p className="ok">Nessun problema su tablet e mobile.</p>}
      {domIssues && (['tablet', 'landscape', 'mobile'] as const).map(d => { const l = domIssues.filter(i => i.device === d); return l.length > 0 && <div key={d}><h4>{{ tablet: 'Tablet', landscape: 'Mobile orizzontale', mobile: 'Mobile' }[d]}</h4>{l.map((i, k) => <Item key={k} i={i} dev={d} />)}</div> })}</div>
    {doc!.pages.map(p => { const l = issues.filter(i => i.pageId === p.id); return <div className="sec" key={p.id}><h3>{p.title}</h3>{l.length ? l.map((i, k) => <Item key={k} i={i} />) : <p className="ok">Tutto a posto.</p>}</div> })}
  </>
}

function Plugins() {
  const { doc, schema } = useStudio()
  const code = schema.blocks.filter(b => !b.primitive && !b.plugin)
  return <>
    {schema.plugins.map(p => { const st = doc!.plugins[p.id] ?? { on: false, options: {} }; return <div className="sec" key={p.id}><h3>{p.name}<Switch label={p.name} on={st.on} onChange={on => studio.run([{ op: 'plugin.set', id: p.id, on }])} /></h3><p className="help">{p.description}{p.npm.length > 0 && <span className="mono"> npm: {p.npm.join(', ')}</span>}</p>
      {st.on && p.options && Object.entries(p.options).map(([k, f]) => <Row key={k} label={f.label} help={f.help} stack><FieldInput f={f} value={st.options[k] ?? p.defaults?.[k]} onChange={v => studio.run([{ op: 'plugin.set', id: p.id, options: { [k]: v } }], p.id + k)} /></Row>)}</div> })}
    <div className="sec"><h3>Componenti React</h3><p className="help">{code.length} sezioni arrivano dal codice di questo sito: {code.map(b => b.label).join(', ')}.</p><p className="help">Un plugin nuovo (Three.js, Lottie, Swiper) si aggiunge nel progetto, in <span className="mono">cms.config.ts</span>, a mano o chiedendolo all'AI. Poi compare qui.</p></div>
  </>
}

function History() {
  const { publishedRev, doc, lock } = useStudio(), [list, setList] = useState<Version[] | null>(null)
  useEffect(() => { studio.api.history().then(setList, () => setList([])) }, [publishedRev])
  return <>
    <div className="sec"><p className="help">Ogni pubblicazione salva una copia. Il ripristino torna in bozza: online non cambia nulla finché non pubblichi.</p>{!lock && <button className="btn" onClick={() => openSettings('backup')}>Backup sul computer</button>}</div>
    {shown(doc!, 'plans') && <div className="sec"><Suspense><Plans empty /></Suspense></div>}
    {list && !list.length && <div className="sec"><p className="help">Ancora nessuna pubblicazione.</p></div>}
    <div className="rows">{list?.map((v, i) => <div className="line" key={v.id}><span className="grow static"><span>{new Date(v.at).toLocaleString('it-IT', { dateStyle: 'medium', timeStyle: 'short' })}<small>{i === 0 ? 'Online adesso' : `Revisione ${v.rev}`}</small></span></span><button className="mini" onClick={async () => { await studio.flush(); const before = doc!; try { await studio.api.restore(v.id); await studio.load(); studio.set({ undo: [...studio.s.undo, { before, after: studio.s.doc! }] }); studio.toast('Versione ripristinata in bozza.') } catch (e: any) { studio.toast(e.message, true) } }}>Ripristina</button></div>)}</div>
  </>
}
