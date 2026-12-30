import { tr } from '../core/lingua.ts'
import { type CSSProperties, lazy, Suspense, useEffect, useState, type DragEvent } from 'react'
import { Contact as ContactIcon, TriangleAlert, GalleryVertical, Images, ChevronRight, Code2, Component as ComponentIcon, Copy, FileText, Heading, Image as ImageIcon, Link2, Film, SquareDashed, Minus, MousePointerClick, Plus, Square, Trash2, Type, Video, Rows3, Columns3, Grid3x3, Box as BoxIcon, PanelTop, Sparkles, Zap, type LucideIcon, Folder, House, Search, SlidersHorizontal, Construction, Database, FileX, LayoutTemplate, AlignLeft, MessageCircleQuestion, Languages as LanguagesIcon, Signpost, X } from 'lucide-react'
import type { CmsDoc, CmsNode, CmsPage } from '../core/types.ts'
import { auditPage } from '../core/audit.ts'
import { descendants, pageOptions, pageTree, parentOf, parentPath, segment, type PageNode } from '../core/pages.ts'
import { find, cloneNode, uid } from '../core/ops.ts'
import { Check, Row, Sel, Txt } from './fields.tsx'
import { plain } from '../core/rich.ts'
import { askItem, copy } from './common.ts'
import { allowed, shown } from '../core/modules.ts'
import { emptied, entryOf, moveEntry, picsIn, valuesOf, type Entry } from '../core/entries.ts'
import { templateOf } from '../core/collections.ts'
import { UTILITY } from '../core/pages.ts'
import { SCREENS, shell, templatePage, utilityPage } from '../core/starters.ts'
import { contactOf, contactText } from '../core/contacts.ts'
import { Contacts } from './contacts.tsx'
import { panelOf, Tabs, useTree } from './keys.tsx'
import { Destra, Riga } from './destra.tsx'
import { Grip, useDrag, type Spot } from './drag.tsx'
import { moveTo } from '../core/arrange.ts'
import { apre, cura, scrive, studio, unione, useStudio, type Panel } from './state.ts'
import { doppioni } from '../core/typography.ts'

// i pannelli che non servono subito si scaricano alla prima apertura: con un modulo spento non si scaricano mai
const Components = lazy(() => import('./pannelli.tsx').then(m => ({ default: m.Components }))), Palette = lazy(() => import('./pannelli.tsx').then(m => ({ default: m.Palette }))), Links = lazy(() => import('./pannelli.tsx').then(m => ({ default: m.Links }))), CheckPanel = lazy(() => import('./pannelli.tsx').then(m => ({ default: m.CheckPanel }))), Plugins = lazy(() => import('./pannelli.tsx').then(m => ({ default: m.Plugins }))), History = lazy(() => import('./pannelli.tsx').then(m => ({ default: m.History })))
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
export const TITLES: Record<Panel, string> = { add: 'Aggiungi', pages: 'Pagine', tree: 'Navigator', components: 'Componenti', palette: 'Palette globale', type: 'Tipografia', grid: 'Griglia e righelli', files: 'File', images: 'Immagini', contacts: 'Contatti', links: 'Link', seo: 'SEO, AEO e GEO', languages: 'Lingue', collections: 'Collezioni', stats: 'Dashboard', check: 'Controllo', plugins: 'Plugin', history: 'Versioni', access: 'Account e accessi', settings: 'Impostazioni', assistant: 'Assistente' }

export function LeftPanel() {
  const { panel, doc } = useStudio()
  if (!panel || !doc) return null
  const W = { collections: Collections, languages: LanguagesPanel, access: Access, settings: Settings, stats: Stats, images: ImagesPanel }[panel as 'access']
  if (W) return <Suspense key={panel} fallback={<section className="left" aria-label={TITLES[panel]} />}><W /></Suspense>
  const P = { assistant: Assistant, add: Add, pages: Pages, tree: Tree, components: Components, palette: Palette, type: Typography, grid: GridPanel, files: Files, contacts: Contacts, links: Links, seo: SeoPanel, check: CheckPanel, plugins: Plugins, history: History }[panel as 'add']
  // più pannelli sotto la stessa icona: si passa dall'uno all'altro con le schede. Un modulo spento non ha scheda
  const u = unione(panel), schede = u?.schede.filter(([p]) => p === panel || shown(doc, p)) ?? [], n = u && schede.length > 1 ? doppioni(doc.type).length : 0
  if (u && schede.length > 1) return <section className="left" aria-label={u.nome}><h2>{u.nome}</h2><Tabs id="unione" label={u.nome} value={panel} onChange={p => studio.set({ panel: p })} list={schede.map(([p, l]) => [p, p === 'type' && n ? <>{l}<small title={`${n} da unificare`}>{n}</small></> : l] as const)} /><div className="scroll" {...panelOf('unione', panel)}><Suspense key={panel}><P /></Suspense></div></section>
  return <section className="left" aria-label={TITLES[panel]}><h2>{TITLES[panel]}</h2><div className="scroll"><Suspense key={panel}><P /></Suspense></div></section>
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
    {groups.map(g => <div className="sec" key={g}><h3>{tr(g ?? '')}</h3><div className="grid3">{blocks.filter(b => b.group === g).map(b => <Item key={b.type} label={b.label} icon={iconOf(b.type, b.plugin)} make={() => studio.makeNode(b)} />)}</div></div>)}
    {SCREENS.some(x => ok(x.label)) && <div className="sec"><h3>Schermate con segnaposto</h3><div className="grid3">{SCREENS.filter(x => ok(x.label)).map(x => <Item key={x.id} label={x.label} icon={x.id === 'grid' ? Images : GalleryVertical} make={x.make} />)}</div></div>}
    {comps.length > 0 && <div className="sec"><h3>Componenti</h3><div className="grid3">{comps.map(c => <Item key={c.id} label={c.name} icon={ComponentIcon} make={() => studio.makeInstance(c.id)} />)}</div></div>}
    {!groups.length && !comps.length && !SCREENS.some(x => ok(x.label)) && <div className="sec"><p className="help">Nessun elemento con questo nome.</p></div>}
  </>
}

const slugOf = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
/** Menu "Dove sta": le pagine rientrate per livello, senza quella che si sta spostando. */
const placeOptions = (doc: CmsDoc, not?: CmsPage) => [{ value: '', label: 'Primo livello' }, ...pageOptions(doc).filter(({ page: p }) => p.slug !== '/' && p !== not && !(not && descendants(doc, not).includes(p))).map(({ page: p, depth }) => ({ value: p.id, label: `${'\u2003'.repeat(depth)}${p.title}` }))]

/** Ciò che manca davvero a una pagina: lo dice il triangolo accanto al nome e, aperta la pagina, la colonna di destra. */
export const errori = (doc: CmsDoc, p: CmsPage) => auditPage(doc, p).filter(x => x.level === 'errore' && (!x.nodeId || JSON.stringify(p.root).includes(`"${x.nodeId}"`))).map(x => x.text)
/** Apre una pagina: a destra ci sono nome, indirizzo e SEO. */
const vai = (id: string, destra = false) => { studio.open({ kind: 'page', id }); studio.set({ scelta: null, ...(destra ? { inspector: true } : {}) }) }
/** Una copia della pagina, accanto all'originale. empty = con i segnaposto al posto delle foto. */
function copyPage(from: CmsPage, empty = false) {
  const doc = studio.s.doc!, id = uid('p'), base = from.slug === '/' ? '/home-copia' : from.slug + '-copia'; let slug = base
  for (let n = 2; doc.pages.some(p => p.slug === slug); n++) slug = `${base}-${n}`
  if (studio.run([{ op: 'page.create', page: { id, title: from.title + ' copia', slug, seo: { ...from.seo, title: undefined }, root: empty ? emptied(doc, studio.s.schema, from.root) : cloneNode(from.root) }, index: doc.pages.indexOf(from) + 1 }])) vai(id, true)
}
const nuova = (parent = '') => studio.set({ panel: 'pages', scelta: `nuova/${parent}`, sel: null, inspector: true })
/** Il rientro di una riga, livello per livello. */
const pageIn = (depth: number) => 8 + depth * 20
function Pages() {
  const keys = useTree(), { doc: d, view, lock, role, scelta } = useStudio(), doc = d!, [shut, setShut] = useState<Set<string>>(new Set()), via = doc.redirects.length
  const tree = pageTree(doc), origin = doc.site.url.replace(/^https?:\/\/|\/$/g, '')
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
    const bad = p && role !== 'view' ? errori(doc, p) : [], c = n.children.length, sub = !lock && !home && !!p && (c > 0 || (sel && !depth)) && !closed
    return <div key={n.path} role="none">
      <div className="pg" role="treeitem" aria-level={depth + 1} aria-expanded={c ? !closed : undefined} aria-selected={sel} {...drop} style={{ paddingLeft: pageIn(depth), '--in': over === undefined ? undefined : over + 'px' } as CSSProperties}>
        {lines(more, !c)}
        {c ? <button className="tw" aria-label={`${closed ? 'Apri' : 'Chiudi'} le sottopagine di ${name(n)}`} onClick={() => setShut(s => { const x = new Set(s); closed ? x.delete(n.path) : x.add(n.path); return x })}><ChevronRight size={13} className={closed ? '' : 'turn'} /></button> : <i className="tw" />}
        <button className="grow" disabled={!p} title={p ? origin + n.path : 'Nessuna pagina a questo indirizzo: serve solo da cartella'} onClick={() => p && vai(p.id)}><I size={14} /><span>{name(n)}<small>{n.path}{c > 0 && `, ${c} ${c === 1 ? 'sottopagina' : 'sottopagine'}`}</small></span>{bad.length > 0 && <b className="pg-w" title={bad.join('\n')}><TriangleAlert className="warn" size={13} role="img" aria-label={bad.join(' ')} /></b>}</button>
        {!lock && !home && p && !sub && <button className="ic" title="Aggiungi sottopagina" aria-label={`Aggiungi una sottopagina a ${p.title}`} onClick={() => { nuova(p.id); opened(n.path) }}><Plus size={14} /></button>}
        {!lock && p && <button className="ic" title="Impostazioni pagina" aria-label={`Impostazioni di ${p.title}`} onClick={() => vai(p.id, true)}><SlidersHorizontal size={13} /></button>}
        {!lock && !home && p && <Grip />}
      </div>
      {!closed && c > 0 && <div role="group">{n.children.map((k, i) => line(k, depth + 1, [...more, i < c - 1 || sub]))}</div>}
      {sub && <button className="pg pg-new" style={{ paddingLeft: pageIn(depth + 1) }} aria-label={`Aggiungi una sottopagina a ${p!.title}`} aria-current={scelta === `nuova/${p!.id}` || undefined} onClick={() => nuova(p!.id)}>{lines([...more, false], true)}<i className="tw" /><Plus size={13} />Sottopagina</button>}
    </div>
  }
  return <>
    <h3 className="pgs-h">Pagine statiche{!lock && <button className="ic" title="Nuova pagina" aria-label="Nuova pagina" onClick={() => nuova()}><Plus size={14} /></button>}</h3>
    <div className="pgs" {...keys} {...dnd.box} aria-label="Pagine statiche">{tree.map(n => line(n, 0, []))}</div>{dnd.ghost}
    {!lock && <div className="sec"><p className="help">Trascina una pagina sopra un'altra per farne una sottopagina, o tra due per riordinarle. Il vecchio indirizzo porta da solo al nuovo.</p></div>}
    <CollectionPages />{scrive(studio.s) && <Comuni />}<UtilityPages />
    {(cura(studio.s) || via > 0) && <><h3 className="pgs-h">Vecchi indirizzi</h3><div className="rows pgs-r"><Riga id="vecchi" icona={<Signpost size={14} />} nome="Reindirizzamenti" sotto={via ? `${via} ${via === 1 ? 'indirizzo porta' : 'indirizzi portano'} a una pagina` : 'Nessuno, per ora'} /></div></>}
    {scelta?.startsWith('nuova/') && !lock && <Destra id={scelta} titolo={scelta === 'nuova/' ? 'Nuova pagina' : 'Nuova sottopagina'} chiudi={() => studio.scegli(null)}><NewPage parent={scelta.slice(6)} origin={origin} /></Destra>}
    {scelta === 'vecchi' && <Destra id="vecchi" titolo="Vecchi indirizzi" chiudi={() => studio.scegli(null)}><Redirects origin={origin} /></Destra>}
  </>
}
/** Una riga per collezione: il modello è uno solo, le pagine sono tante quante le voci. */
function CollectionPages() {
  const { doc: d, view, lock } = useStudio(), doc = d!, list = doc.collections ?? []
  if (!allowed(doc, 'collections')) return null
  return <><h3 className="pgs-h">Pagine di collezione{!lock && <button className="ic" title="Nuova collezione" aria-label="Nuova collezione" onClick={() => studio.openItem('nuova')}><Plus size={14} /></button>}</h3>
    <div className="pgs">{list.map(c => { const t = templateOf(doc, c.id), live = c.items.filter(i => !i.draft).length; return <div className="pg" key={c.id} data-on={(t && view.kind === 'page' && view.id === t.id) || undefined}><i className="tw" />
      <button className="grow" title={t ? 'Apri la pagina modello' : 'Manca la pagina modello'} onClick={() => { if (t) return vai(t.id); if (lock) return apre(studio.s, 'collections') && studio.openItem(c.id); const p = templatePage(doc, c); if (studio.run([{ op: 'page.create', page: p }])) studio.open({ kind: 'page', id: p.id }) }}><LayoutTemplate size={14} /><span>{c.name}<small>{t ? `${c.slug}/…, ${live} ${live === 1 ? 'pagina online' : 'pagine online'}` : 'Senza pagina modello: clic per crearla'}</small></span></button>
      {scrive(studio.s) && <><button className="ic" title={`Aggiungi ${c.singular.toLowerCase()}`} aria-label={`Aggiungi una voce a ${c.name}`} onClick={() => askItem(c)}><Plus size={14} /></button><button className="ic" title="Voci e campi" aria-label={`Apri ${c.name}`} onClick={() => studio.openItem(c.id)}><Database size={13} /></button></>}</div> })}
      {!list.length && <p className="help pgs-n">Articoli, progetti, prodotti: disegni una pagina sola e ogni voce la riempie.</p>}</div></>
}
/** Menu, contatti e dati comuni: li trova l'import, si vedono in ogni pagina e si cambiano una volta sola. */
function Comuni() {
  const { doc, sel } = useStudio(), l = doc!.components.filter(c => fisso(c.root) && partsOf(c.root).length)
  return !l.length ? null : <><h3 className="pgs-h">In tutte le pagine</h3><div className="pgs">{l.map(c => <div className="pg" key={c.id} data-on={sel === c.root.id || undefined}><i className="tw" /><button className="grow" onClick={() => studio.set({ sel: c.root.id, inner: null, path: null, tab: 'content', scelta: null, inspector: true })}><PanelTop size={14} /><span>{c.name}</span></button></div>)}</div></>
}
function UtilityPages() {
  const { doc: d, view, lock } = useStudio(), doc = d!, all = Object.entries(UTILITY) as [keyof typeof UTILITY, (typeof UTILITY)['notfound']][], icon = { notfound: FileX, search: Search, closed: Construction }
  if (lock && !doc.pages.some(p => p.utility)) return null
  return <><h3 className="pgs-h">Pagine di utilità</h3><div className="pgs">{all.map(([u, x]) => { const p = doc.pages.find(q => q.utility === u), I = icon[u]; if (!p && lock) return null; return <div className="pg" key={u} data-off={!p || undefined} data-on={(p && view.kind === 'page' && view.id === p.id) || undefined}><i className="tw" />
    <button className="grow" title={p ? undefined : 'Clicca per crearla'} onClick={() => { if (p) return vai(p.id); const n = utilityPage(doc, u); if (studio.run([{ op: 'page.create', page: n }])) vai(n.id, true) }}><I size={14} /><span>{p?.title ?? x.title}<small>{u === 'closed' && doc.site.closed ? 'Attiva: copre tutto il sito' : p && u === 'search' ? p.slug : x.hint}</small></span>{u === 'closed' && doc.site.closed && <TriangleAlert className="warn" size={13} aria-label="Attiva" />}</button>
    {!lock && (p ? <button className="ic" title="Impostazioni pagina" aria-label={`Impostazioni di ${p.title}`} onClick={() => vai(p.id, true)}><SlidersHorizontal size={13} /></button> : <span className="pg-add"><Plus size={13} />Crea</span>)}</div> })}</div></>
}
/** Le impostazioni di una pagina di utilità: ognuna ha le sue. */
export function UtilitySettings({ p }: { p: CmsPage }) {
  const doc = useStudio().doc!, u = p.utility, origin = doc.site.url.replace(/^https?:\/\/|\/$/g, '')
  return <><Row label="Nome" stack><Txt label="Nome della pagina" value={p.title} onChange={title => studio.run([{ op: 'page.update', id: p.id, title }], p.id + 't')} /></Row>
    {u === 'search' && <><Row label="Indirizzo" stack><Txt label="Indirizzo" commit value={p.slug.slice(1)} onChange={slug => studio.run([{ op: 'page.update', id: p.id, slug }])} /></Row><p className="url">{origin}<b>{p.slug}</b></p></>}
    {u === 'closed' && <><Check label="Mostra questa pagina al posto di tutto il sito" value={!!doc.site.closed} onChange={v => studio.run([{ op: 'site.update', site: { closed: v || undefined } }])} /><p className="help">Vale dalla prossima pubblicazione. Usala per poche ore: se resta a lungo i motori di ricerca tolgono le altre pagine.</p></>}
    {u === 'notfound' && <p className="help">Chi apre un indirizzo sbagliato vede questa pagina, con la risposta 404 corretta per Google.</p>}
    <button className="btn" onClick={() => { if (studio.run([...(u === 'closed' && doc.site.closed ? [{ op: 'site.update' as const, site: { closed: undefined } }] : []), { op: 'page.delete', id: p.id }])) vai(doc.pages[0].id) }}><Trash2 size={13} />Elimina</button></>
}
function NewPage({ parent, origin }: { parent: string; origin: string }) {
  const doc = useStudio().doc!, [title, setTitle] = useState(''), [up, setUp] = useState(parent), [seg, setSeg] = useState<string | null>(null), base = doc.pages.find(p => p.id === up)?.slug ?? '', s = seg ?? slugOf(title), slug = `${base}/${s}`, taken = !!s && doc.pages.some(p => p.slug === slug)
  const create = () => { const id = uid('p'), page: CmsPage = { id, title: title.trim(), slug, seo: {}, root: shell(doc) }; if (studio.run([{ op: 'page.create', page }])) vai(id) }
  return <form className="sec form" onSubmit={e => { e.preventDefault(); if (title.trim() && s && !taken) create() }}>
    <label><span className="lab">Nome</span><input autoFocus value={title} onChange={e => setTitle(e.target.value)} onKeyDown={e => e.key === 'Escape' && studio.scegli(null)} /></label>
    <div><span className="lab">Dove sta</span><Sel label="Dove sta" value={up} onChange={setUp} options={placeOptions(doc)} /></div>
    <label><span className="lab">Indirizzo</span><input value={s} onChange={e => setSeg(e.target.value.toLowerCase().replace(/[^a-z0-9-]+/g, '-'))} /></label>
    <p className="url">{origin}{base}/<b>{s || '…'}</b></p>{taken && <p className="bad" role="alert">C'è già una pagina a questo indirizzo.</p>}
    <button className="btn pri" disabled={!title.trim() || !s || taken}>Crea la pagina</button><p className="help">Nasce vuota, con menu e piè di pagina del sito. Dopo averla creata qui trovi SEO e impostazioni.</p></form>
}
/** Gli indirizzi che non esistono più e la pagina a cui portano: quelli nati spostando una pagina e quelli del sito di prima. */
function Redirects({ origin, a: to }: { origin: string; /** solo quelli che portano a questa pagina */ a?: CmsPage }) {
  const { doc: d } = useStudio(), lock = !cura(studio.s), doc = d!, [from, setFrom] = useState(''), [dest, setDest] = useState(to?.id ?? doc.pages[0].id), l = doc.redirects.filter(r => !to || r.to === to.slug), name = (s: string) => doc.pages.find(p => p.slug === s)?.title ?? s
  const add = () => { const p = to ?? doc.pages.find(x => x.id === dest); if (p && studio.run([{ op: 'redirect.set', from, to: p.slug }])) setFrom('') }
  return <><div className={to ? 'via' : 'sec'}>{!to && <p className="help">Se cambi l'indirizzo di una pagina, quello vecchio finisce qui da solo: chi lo apre arriva alla pagina giusta. Puoi aggiungere anche gli indirizzi del sito di prima.</p>}
      {l.map(r => <div className="made" key={r.from}><span className="grow1"><span className="mono">{r.from}</span>{!to && <small>porta a {name(r.to)}</small>}</span>{!lock && <button className="ic" title="Togli" aria-label={`Togli ${r.from}`} onClick={() => studio.run([{ op: 'redirect.set', from: r.from, to: null }])}><X size={13} /></button>}</div>)}</div>
    {!lock && <form className={to ? 'inline' : 'sec form'} onSubmit={e => { e.preventDefault(); add() }}>{to ? <input aria-label="Vecchio indirizzo" placeholder="/vecchio-indirizzo" value={from} onChange={e => setFrom(e.target.value)} /> : <><h3>Aggiungine uno</h3><label><span className="lab">Vecchio indirizzo</span><input placeholder="/vecchia-pagina" value={from} onChange={e => setFrom(e.target.value)} /></label>
      <div><span className="lab">Porta a</span><Sel label="Porta a" value={dest} onChange={setDest} options={pageOptions(doc).map(({ page: p, depth }) => ({ value: p.id, label: '\u2003'.repeat(depth) + p.title }))} /></div></>}<button className={to ? 'btn' : 'btn pri'} disabled={!from.trim()}>Aggiungi</button></form>}</>
}
/** I vecchi indirizzi di una sola pagina, chiusi finché non servono. */
export function VecchiQui({ p }: { p: CmsPage }) {
  const doc = useStudio().doc!, n = doc.redirects.filter(r => r.to === p.slug).length
  return <details className="fgroup vq-x"><summary>Vecchi indirizzi{n ? ` (${n})` : ''}</summary><Redirects origin="" a={p} /></details>
}
/** Nome, posizione e indirizzo di una pagina: gli stessi campi nell'elenco delle pagine e nella colonna di destra. */
export function PageAddress({ p }: { p: CmsPage }) {
  const { doc: d, lock } = useStudio(), doc = d!, origin = doc.site.url.replace(/^https?:\/\/|\/$/g, ''), kids = descendants(doc, p), home = p.slug === '/', base = parentPath(p.slug) ?? '', n = `${kids.length} ${kids.length === 1 ? 'sottopagina' : 'sottopagine'}`
  return <>
    {!lock && <Row label="Nome" stack><Txt label="Nome della pagina" value={p.title} onChange={title => studio.run([{ op: 'page.update', id: p.id, title }], p.id + 't')} /></Row>}
    {home ? <p className="help">È la pagina iniziale: il suo indirizzo è {origin}.</p> : <>
      {!lock && <Row label="Dove sta" stack><Sel label="Dove sta" value={parentOf(doc, p)?.id ?? ''} onChange={v => studio.run([{ op: 'page.nest', id: p.id, parentId: v || null }])} options={placeOptions(doc, p)} /></Row>}
      <Row label="Indirizzo" stack><Txt label="Indirizzo" commit value={segment(p.slug)} onChange={v => { const s = slugOf(v); if (s) studio.run([{ op: 'page.update', id: p.id, slug: `${base}/${s}` }]) }} /></Row><p className="url">{origin}{base}/<b>{segment(p.slug)}</b></p>
      {kids.length > 0 && <p className="help">Se cambi indirizzo{!lock && ' o posizione'}, {kids.length === 1 ? 'la sottopagina la segue' : `le ${n} la seguono`}.</p>}</>}
  </>
}
/** Quello che si fa con una pagina intera. */
export function PageActions({ p }: { p: CmsPage }) {
  const doc = useStudio().doc!, kids = descendants(doc, p), [ask, setAsk] = useState(false), home = p.slug === '/', n = `${kids.length} ${kids.length === 1 ? 'sottopagina' : 'sottopagine'}`
  const del = () => { const at = parentOf(doc, p)?.id ?? doc.pages[0].id; if (studio.run([{ op: 'page.delete', id: p.id, deep: true }])) vai(at) }
  return <>
    <div className="btns">{!home && <button className="btn" onClick={() => nuova(p.id)}><Plus size={13} />Sottopagina</button>}<button className="btn" onClick={() => copyPage(p)}><Copy size={13} />Duplica</button>{picsIn(doc, studio.s.schema, p.root).some(x => x.src) && <button className="btn" title="Stesse sezioni e colonne, con i segnaposto al posto delle foto" onClick={() => copyPage(p, true)}><Images size={13} />Duplica senza foto</button>}{!home && <button className="btn" onClick={() => setAsk(true)}><Trash2 size={13} />Elimina</button>}</div>
    {ask && <div className="ask"><p>Eliminare {p.title}?{kids.length > 0 && ` Se ne ${kids.length === 1 ? 'va anche' : 'vanno anche'} ${n}: per tenerle, spostale prima.`} Puoi sempre annullare.</p><div className="btns"><button className="btn" onClick={() => setAsk(false)}>Annulla</button><button className="btn pri" onClick={del}>{kids.length ? 'Elimina tutto' : 'Elimina'}</button></div></div>}
  </>
}
/** Menu, contatti e dati comuni di un sito importato intero: stanno fuori dalle pagine, ma si vedono in tutte. */
export const fisso = (n: CmsNode) => studio.block(n.type)?.area === 'shell'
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
/** Il Navigator. Con piatta, solo i pezzi di una pagina scritta a codice: stanno a destra, sotto le impostazioni della pagina. */
export function Tree({ piatta }: { piatta?: boolean }) {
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
  if (piatta) { const n = root.children![0]; return <div className="tree" {...keys} aria-label="Parti della pagina">{rows(n, -1, partsOf(n), false)}</div> }
  return <><div className="tree" {...keys} {...dnd.box} aria-label="Navigator">{render(root, 0, null)}{fissi.length > 0 && <><h3 className="tree-h">In tutte le pagine</h3>{fissi.map(n => render(n, 0, null))}</>}</div>{dnd.ghost}</>
}

