import { tr } from '../core/lingua.ts'
import { lazy, Suspense, useEffect, useState, type ReactNode } from 'react'
import { Images, BetweenHorizontalStart, BetweenVerticalStart, ClipboardList, Database, ArrowDown, ArrowUp, Component as ComponentIcon, Copy, Eye, EyeOff, Pencil, Trash2, Unlink, Split } from 'lucide-react'
import { BREAKPOINTS, type CmsNode, type Collection, type Field, type ListSource, type Device } from '../core/types.ts'
import { canFill, fieldsOf } from '../core/collections.ts'
import { separa } from '../core/elenchi.ts'
import { picsIn } from '../core/entries.ts'
import { columnsOf, columnStyles, gridOf, repeatable } from '../core/arrange.ts'
import { pasteList, slots } from '../core/paste.ts'
import { PasteBox } from './paste.tsx'
import { allowed } from '../core/modules.ts'
import { listCard } from '../core/starters.ts'
import { reachable } from '../core/css.ts'
import { listKey } from '../core/part.ts'
import { find, okAttr, walk } from '../core/ops.ts'
import { At, Check, Fields, Row, Sel, Txt } from './fields.tsx'
import { Seg, StyleTab } from './style.tsx'
import { langName, rows } from '../core/i18n.ts'
import { Unit } from './languages.tsx'
import { MotionTab } from './motion.tsx'
import { PartPick } from './parts.tsx'
import { panelOf, Tabs } from './keys.tsx'
import { postoDestra } from './destra.tsx'
import { scrive, LARGHI, studio, useStudio } from './state.ts'
import { fonti, scelta } from './vicine.ts'

const Qui = lazy(() => import('./qui.tsx').then(m => ({ default: m.QuiVoci })))
const Collezione = lazy(() => import('./qui.tsx').then(m => ({ default: m.Collezione })))
const PaginaQui = lazy(() => import('./pagina.tsx').then(m => ({ default: m.PaginaQui })))
const NOMI = { content: 'Contenuto', style: 'Stile', motion: 'Interazioni' }
const Schede = ({ list, tab }: { list: (keyof typeof NOMI)[]; tab: keyof typeof NOMI }) => <Tabs id="prop" label="Proprietà" value={tab} onChange={tab => studio.set({ tab })} list={list.map(t => [t, NOMI[t]] as const)} />
export function Inspector() {
  const s = useStudio(), hit = studio.selected(), [lato, setLato] = useState<{ view: unknown; sel: string | null; v: 'content' | 'page' } | null>(null)
  // in Contenuto si va dritti al campo della parte scelta
  useEffect(() => { if (s.tab === 'content') document.querySelector('.right [data-cur]')?.scrollIntoView({ block: 'nearest' }) }, [s.sel, s.inner, s.path, s.tab])
  // la voce scelta a sinistra ha qui il suo dettaglio: lo riempie il pannello stesso
  if (studio.aDestra && s.panel !== 'collections') return <aside key="det" className="right det" aria-label="Dettaglio" data-largo={(s.panel && LARGHI.includes(s.panel)) || undefined} ref={postoDestra} />
  // la tabella delle immagini prende tutto lo spazio, finché non ne apri una
  if (s.panel === 'images') return null
  if (s.role === 'view') return <aside className="right"><div className="empty"><p>Stai guardando la bozza.</p><p>Con questo accesso non puoi cambiare nulla.</p></div></aside>
  // chi cura solo la SEO lavora sulla pagina, qualunque cosa clicchi
  if (!scrive(s)) return studio.page ? <Suspense fallback={<aside className="right" />}><PaginaQui p={studio.page} /></Suspense> : <aside className="right" />
  // la pagina mostra dei progetti: senza niente di scelto si vede l'elenco, con un loro testo o una loro foto scelta quel progetto
  const pagina = studio.page, ref = studio.itemRef(), presa = scelta(s.doc!, s.schema, s.sel, s.path, ref), l = pagina && !s.locale && s.mode === 'edit' ? fonti(s.doc!, s.schema, pagina, s.ordine, ref) : [], libera = !hit || (!s.path && !!studio.block(hit.node.type)?.intero)
  // con Collezioni aperto a destra c'è quella scelta, finché non clicchi qualcosa nella pagina
  if (s.panel === 'collections' && libera) return <Suspense fallback={<aside className="right" />}><Collezione /></Suspense>
  // il menu e i dati comuni non sono della pagina: scelti da Pagine, a destra ci sono solo i loro campi
  const comune = !!hit && !s.path && studio.block(hit.node.type)?.area === 'shell', nudo = libera && !comune ? hit?.node : undefined, elenco = l.length > 0 && libera && !comune, suLato = (v: 'content' | 'page', sel = s.sel) => setLato({ view: s.view, sel, v }), /* la pagina di una collezione apre le sue voci, le altre indirizzo e SEO; un clic nella pagina porta al contenuto */ suPagina = (lato && lato.view === s.view && lato.sel === s.sel ? lato.v : hit || pagina?.kind === 'collection' ? 'content' : 'page') === 'page'
  let tutta: CmsNode | undefined = nudo; if (!tutta && pagina) walk(pagina.root, n => { if (!tutta && studio.block(n.type)?.intero) tutta = n })
  const campi = tutta && studio.block(tutta.type)?.fields, resto = campi && Object.keys(s.lock ? content(campi) : campi).some(k => k !== 'cmsSlug') ? <Content node={tutta!} canComponent={false} /> : undefined
  // la pagina ha un posto suo, accanto al suo contenuto
  const conPagina = !!pagina && !s.locale && s.mode === 'edit', testa = conPagina && (elenco || nudo) ? <Tabs id="lato" label="Che cosa vedi" value={suPagina ? 'page' : 'content'} onChange={t => suLato(t)} list={[['content', elenco && l.length === 1 ? l[0].c?.name ?? l[0].e!.label : 'Contenuto'], ['page', 'Pagina']] as const} /> : undefined
  if (conPagina && (testa ? suPagina && !s.dentro : !hit)) return <Suspense fallback={<aside className="right" />}><PaginaQui p={pagina!} testa={testa} resto={testa ? undefined : resto} /></Suspense>
  if (elenco || (l.length && presa && s.tab === 'content' && l.some(x => x.id === presa.fonte))) return <Suspense fallback={<aside className="right" />}><Qui l={l} presa={presa} testa={testa} indietro={() => suLato('content', null)} tabs={!libera && !s.lock ? <Schede list={['content', 'style', ...(allowed(s.doc!, 'motion') && studio.block(hit!.node.type)?.area !== 'shell' ? ['motion' as const] : [])]} tab="content" /> : undefined} resto={resto} /></Suspense>
  if (!hit) return <aside className="right"><div className="empty"><p>Clicca un elemento nella pagina per modificarlo.</p><p>Su un testo il cursore entra subito: scrivi e premi Invio.</p></div></aside>
  const { node, parent } = hit, comp = node.type === 'component', count = (studio.target()?.node.motion ?? node.motion)?.length
  // una pagina importata intera non ha un riquadro da vestire: lo stile si dà ai suoi testi. Quelli del layout non hanno interazioni
  const def = studio.block(node.type), nude = !!def?.intero && !s.path, tab = nude || (def?.area === 'shell' && s.tab === 'motion') ? 'content' : s.tab
  if (s.locale) return <Translation node={node} />
  if (s.lock) return <aside className="right">{testa}<header className="sel-h"><strong>{studio.label(node)}</strong></header><div className="scroll" key={node.id}>{comp ? <InstanceFields node={node} /> : <Content node={node} canComponent={false} />}</div></aside>
  return <aside className="right">{testa}
    <header className="sel-h">
      <Txt label="Nome dell'elemento" commit value={studio.label(node)} onChange={name => studio.run([{ op: 'node.update', id: node.id, name }])} />
      <button className="ic" title="Sposta prima (Alt ↑)" aria-label="Sposta prima" disabled={!parent || !hit.index} onClick={() => studio.shift(-1)}><ArrowUp size={14} /></button>
      <button className="ic" title="Sposta dopo (Alt ↓)" aria-label="Sposta dopo" disabled={!parent || hit.index === parent.children!.length - 1} onClick={() => studio.shift(1)}><ArrowDown size={14} /></button>
      <button className="ic" title="Duplica (⌘D)" aria-label="Duplica" disabled={!parent} onClick={() => studio.duplicate()}><Copy size={14} /></button>
      <button className="ic" title="Elimina (Canc)" aria-label="Elimina" disabled={!parent} onClick={() => studio.remove()}><Trash2 size={14} /></button>
    </header>
    <PartPick node={node} />
    {!nude && <Tabs id="prop" label="Proprietà" value={tab} onChange={tab => studio.set({ tab })} list={([['content', 'Contenuto'], ['style', 'Stile'], ['motion', `Interazioni${count ? ` ${count}` : ''}`]] as const).filter(([t]) => t === 'content' || (!nude && (t !== 'motion' || (allowed(s.doc!, 'motion') && def?.area !== 'shell'))))} />}
    <div className="scroll" key={node.id} {...panelOf('prop', tab)}>{nude && <p className="help" style={{ padding: '10px 14px 0' }}>Per cambiare lo stile, clicca un testo nella pagina.</p>}
      {tab === 'content' && <><Arrange key={'a' + node.id} node={node} />{comp ? <InstanceFields node={node} /> : <Content node={node} canComponent={!!parent && allowed(s.doc!, 'components')} />}<ElementSettings node={node} /></>}
      {(tab === 'style' || (tab === 'motion' && !allowed(s.doc!, 'motion'))) && <><Columns node={node} /><StyleTab node={node} /></>}
      {tab === 'motion' && allowed(s.doc!, 'motion') && <MotionTab key={node.id + s.inner + s.path} />}
    </div>
  </aside>
}

/** Quante voci stanno affiancate, sul dispositivo che stai guardando. */
function Columns({ node }: { node: CmsNode }) {
  const { doc, device, state, inner, path, lists } = useStudio(), t = studio.target()?.node, mine = Object.entries(lists ?? {}).filter(([k]) => t && (!path || path.split('.')[0] === k) && studio.block(t.type)?.fields[k]), grid = gridOf(doc!, node.id), at = inner ? studio.target()?.node : null
  // in una sezione scritta a codice: si vede quante colonne ha, e si cambiano senza toccare il codice
  if (!state && t && mine.length) return <div className="arr">{mine.map(([k, now]) => { const own = t.parts?.[listKey(k)], set = own ? columnsOf({ ...t, styles: own }, device) : 0, here = !!own?.[device]?.['grid-template-columns']; return <div className="arr-r" key={k}><span className="lab">Colonne di {studio.block(t.type)!.fields[k].label}<small>{own ? <button className="mini" onClick={() => studio.run([{ op: 'node.update', id: t.id, parts: { [listKey(k)]: null } }])}>Come nel codice</button> : 'dal codice'}</small></span><div className="seg" role="group" aria-label={`Colonne di ${studio.block(t.type)!.fields[k].label}`}>{[1, 2, 3, 4, 5, 6].map(n => <button key={n} aria-pressed={here && set === n} data-ghost={(!here && now === n) || undefined} aria-label={n === 1 ? '1 colonna' : `${n} colonne`} onClick={() => studio.run([{ op: 'node.update', id: t.id, parts: { [listKey(k)]: Object.fromEntries(Object.entries(columnStyles(n, device)).map(([d, s]) => [d, s!['grid-template-columns'] ? { ...s, display: 'grid' } : s])) } }])}>{n}</button>)}</div></div> })}</div>
  if (!grid || state || path || (at && !studio.block(at.type)?.container)) return null
  const cols = columnsOf(grid, device)
  return <div className="arr">
    <div className="arr-r"><span className="lab">{grid === node ? 'Colonne' : `Colonne di ${studio.label(grid)}`}{device !== 'base' && <small>{BREAKPOINTS[device].label}</small>}</span><div className="seg" role="group" aria-label="Numero di colonne">{[1, 2, 3, 4, 5, 6].map(n => <button key={n} aria-pressed={cols === n} aria-label={n === 1 ? '1 colonna' : `${n} colonne`} onClick={() => studio.run([{ op: 'node.update', id: grid.id, styles: columnStyles(n, device) }])}>{n}</button>)}</div></div></div>
}
/** Solo per le voci di una griglia, di una riga o di una colonna: aggiungerne altre con lo stesso layout. */
function Arrange({ node }: { node: CmsNode }) {
  const { doc, schema } = useStudio(), [open, setOpen] = useState(false), many = repeatable(doc!, node.id), whole = !['image', 'heading', 'text'].includes(node.type) && !!find(doc!, node.id)?.parent && picsIn(doc!, schema, node).length > 0, s = many ? slots(doc!, schema, node) : []
  if (!many && !whole) return null
  return <div className="arr">
    {whole && <div className="arr-r"><span className="lab">Stesso layout</span><div className="btns"><button className="btn" title="Una copia sotto questa, con i segnaposto al posto delle foto" onClick={() => studio.copyEmpty()}><Images size={14} />Copia senza foto</button></div></div>}
    {many && <div className="arr-r"><span className="lab">Altra voce</span><div className="btns"><button className="btn" aria-label="Aggiungi sotto" title="Stesso layout, sotto (⇧Alt ↓)" onClick={() => studio.addBelow()}><BetweenHorizontalStart size={14} />Sotto</button><button className="btn" aria-label="Aggiungi accanto" title="Stesso layout, accanto" onClick={() => studio.addBeside()}><BetweenVerticalStart size={14} />Accanto</button>{s.length > 0 && <button className="btn" aria-label="Incolla un elenco" title="Incolla un elenco: ogni riga diventa una voce" aria-expanded={open} onClick={() => setOpen(!open)}><ClipboardList size={14} />Elenco</button>}</div></div>}
    {open && <PasteBox places labels={s.map(x => x.label)} close={() => setOpen(false)} onAdd={(rows, where, first) => { const p = pasteList(studio.s.doc!, schema, node.id, rows, where, first); if (p && studio.run(p.ops)) { studio.set({ sel: p.id }); const n = rows.length - +first; studio.toast(!n ? 'Voce riempita.' : n === 1 ? 'Aggiunta una voce.' : `Aggiunte ${n} voci.`); setTimeout(() => studio.post({ t: 'scroll', id: p.id }), 80) } }} />}
  </div>
}

/** Con un'altra lingua aperta si scrivono solo le parole: il resto è comune a tutte. */
function Translation({ node }: { node: CmsNode }) {
  const { doc, schema, locale, inner, path } = useStudio(), c = node.type === 'component' ? doc!.components.find(x => x.id === node.props.ref) : null, ids = new Set([node.id, ...(c ? reachable(doc!, c.root).map(n => n.id) : [])]), ref = studio.itemRef()
  const all = rows(doc!, schema, locale).flatMap(g => g.units), mine = all.filter(u => { const [k, a] = u.key.split('.'); return (k === 'n' && ids.has(a)) || (k === 'o' && a === node.id) }), bound = ref && [node, ...(node.children ?? [])].flatMap(n => Object.values(n.bind ?? {})), item = ref && bound?.length ? all.filter(u => bound.some(b => u.key.startsWith(`i.${ref.collection.id}.${ref.item.id}.${b}`))) : [], l = [...mine, ...item]
  const key = `${inner ?? node.id}.${path ?? ''}`, name = langName(locale)
  return <aside className="right"><header className="sel-h"><strong>{studio.label(node)}</strong></header><div className="scroll" key={node.id}>
    <div className="sec"><p className="help">Stai scrivendo in {name.toLowerCase()}. Stile, immagini e link sono gli stessi in tutte le lingue.</p><button className="btn" onClick={() => studio.set({ locale: '' })}>Torna a {langName(doc!.site.lang).toLowerCase()}</button></div>
    <div className="tr-l">{l.length ? [...l].sort((a, b) => +b.key.includes(key) - +a.key.includes(key)).map(u => <Unit key={u.key} u={u} code={locale} />) : <p className="help">Qui non c'è testo da tradurre.</p>}</div></div></aside>
}

const DESIGN = ['tag', 'anchor', 'css', 'level', 'priority', 'embed', 'sizes']
const content = <T,>(f: Record<string, T>) => Object.fromEntries(Object.entries(f).filter(([k]) => !DESIGN.includes(k)))

function Content({ node, canComponent }: { node: CmsNode; canComponent: boolean }) {
  const b = studio.block(node.type), { lock, path, ordine } = useStudio()
  const [name, setName] = useState<string | null>(null)
  if (!b) return <div className="sec"><p className="help bad">Questo blocco non è più nel codice del sito.</p></div>
  // una pagina importata intera ha molti campi: divisi per pezzo, aperto quello scelto
  const shown = Object.entries(lock ? content(b.fields) : b.fields).filter(([k]) => k !== 'cmsSlug' || !node.bind?.cmsSlug), seen = (g: string) => Math.min(1e6, ...Object.entries(ordine).filter(([k]) => { const [id, at] = k.split('|'); return id === node.id && (b.fields[at.split('.')[0]]?.gruppo ?? 'Altro') === g }).map(([, i]) => i)), groups = b.intero ? [...new Set(shown.map(([, f]) => f.gruppo ?? 'Altro'))].map(g => ({ g, i: seen(g) })).sort((x, y) => x.i - y.i).map(x => x.g) : [], cur = path ? b.fields[path.split('.')[0]]?.gruppo : undefined
  const one = ([k, f]: [string, Field]) => <Bindable key={k} node={node} k={k} f={f}><Fields cur={path?.split('.')[0]} fields={{ [k]: f }} values={{ ...b.defaults, ...node.props }} onChange={(k, v) => studio.run([{ op: 'node.update', id: node.id, props: { [k]: v } }], node.id + k)} /></Bindable>
  return <>
    {node.type === 'collection-list' && <ListSettings node={node} />}
    {node.type !== 'collection-list' && <div className="sec">{shown.length ? groups.length > 1 ? groups.map(g => <details key={g} className="fgroup" open={g === cur || undefined}><summary>{tr(g)}</summary>{shown.filter(([, f]) => (f.gruppo ?? 'Altro') === g).map(one)}</details>) : shown.map(one) : <p className="help">Qui non ci sono testi, link o immagini.</p>}</div>}
    {canComponent && <div className="sec">{name === null ? <button className="btn" onClick={() => setName(studio.label(node))}><ComponentIcon size={14} />Crea componente</button>
      : <form className="inline" onSubmit={e => { e.preventDefault(); if (name.trim()) studio.toComponent(name.trim()) }}><input autoFocus aria-label="Nome del componente" value={name} onChange={e => setName(e.target.value)} /><button className="btn pri">Crea</button></form>}</div>}
  </>
}

/** Accanto a ogni campo: scritto a mano, oppure preso da una collezione. */
function Bindable({ node, k, f, children }: { node: CmsNode; k: string; f: Field; children: ReactNode }) {
  const { doc, lock } = useStudio(), src = studio.source(node.id), [open, setOpen] = useState(false), key = node.bind?.[k], list = node.lists?.[k]
  if (DESIGN.includes(k)) return <>{children}</>
  if (f.type === 'list') {
    const cs = doc!.collections ?? []; if (!cs.length || (lock && !list)) return <>{children}</>
    const c = cs.find(x => x.id === list?.collection), set = (l: ListSource | null) => studio.run([{ op: 'node.update', id: node.id, lists: { [k]: l } }], node.id + 'l' + k)
    // si propone solo ciò che è evidente: stesso nome, immagine, link, nome come primo testo e un testo come secondo. Il resto lo scegli tu
    const guess = (c: Collection): Record<string, string> => { const free = [...fieldsOf(c)]; let n = 0; return Object.fromEntries(Object.entries(f.fields).map(([sub, x]) => { const fit = free.filter(y => canFill(y, x.type)), text = x.type === 'text' || x.type === 'textarea', hit = fit.find(y => y.label.toLowerCase() === x.label.toLowerCase() || y.key === sub) ?? (text ? [fit.find(y => y.key === '$name'), fit.find(y => ['text', 'rich'].includes(y.type) && y.key !== '$name')][n] : fit[0]); if (text) n++; if (hit) free.splice(free.indexOf(hit), 1); return [sub, hit?.key ?? ''] })) }
    if (!list) return <>{children}<div className="bind-l"><Sel label={`Riempi ${f.label} da una collezione`} value="" onChange={v => { const c = cs.find(x => x.id === v); if (c) set({ collection: c.id, map: guess(c), sort: '', order: 'asc', limit: 0 }) }} options={[{ value: '', label: 'Riempi da una collezione…' }, ...cs.map(c => ({ value: c.id, label: c.name }))]} /></div></>
    return <div className="bound"><div className="bound-h"><Database size={13} /><strong>{f.label}</strong><span>da {c?.name ?? 'collezione mancante'}</span>{!lock && <button className="mini" onClick={() => set(null)}>Scollega</button>}</div>
      {c && !lock && <>{Object.entries(f.fields).map(([sub, x]) => <Row key={sub} label={x.label}><Sel label={x.label} value={list.map[sub] ?? ''} onChange={v => set({ ...list, map: { ...list.map, [sub]: v } })} options={[{ value: '', label: 'Vuoto' }, ...fieldsOf(c).filter(y => canFill(y, x.type)).map(y => ({ value: y.key, label: y.label }))]} /></Row>)}<Order c={c} v={list} on={o => set({ ...list, ...o })} /></>}
      {c && <button className="btn" onClick={() => studio.openItem(c.id)}>Apri le voci</button>}</div>
  }
  if (!src) return <>{children}</>
  const fit = fieldsOf(src).filter(x => canFill(x, f.type)), cur = fieldsOf(src).find(x => x.key === key), set = (v: string | null) => { studio.run([{ op: 'node.update', id: node.id, bind: { [k]: v } }]); setOpen(false) }
  if (key) return <div className="bound"><div className="bound-h"><Database size={13} /><strong>{f.label}</strong><span>da {cur?.label ?? key}</span>{!lock && <button className="mini" onClick={() => set(null)}>Scollega</button>}</div>{!key.startsWith('$url') && <p className="help">{f.type === 'text' || f.type === 'textarea' ? 'Se lo cambi nella pagina, cambia la voce della collezione.' : 'Si cambia nella voce della collezione.'}</p>}</div>
  const uno = src.singular.toLowerCase(), divide = lock ? null : separa(doc!, studio.s.schema, src, node, k)
  if (lock || (!fit.length && !divide)) return <>{children}<p className="help">Uguale in ogni {uno}.</p></>
  return <div className="bindable">{children}{divide && <button className="mini" title={`Ora è uguale in ogni ${uno}. Ogni voce avrà il suo, partendo da questo.`} onClick={() => { if (studio.run(divide.ops)) studio.toast(`Ora ogni ${uno} ha il suo campo "${divide.label}".`) }}><Split size={12} />Uguale in ogni {uno}: rendilo diverso</button>}{fit.length > 0 && <button className="mini" aria-expanded={open} onClick={() => setOpen(!open)}><Database size={12} />Collega a un campo</button>}{open && <div className="chips">{fit.map(x => <button key={x.key} onClick={() => set(x.key)}>{x.label}</button>)}</div>}</div>
}
function Order({ c, v, on }: { c: Collection; v: { sort?: string; order?: string; limit?: number; offset?: number }; on: (o: Partial<ListSource>) => void }) {
  return <><Row label="Ordina per"><Sel label="Ordina per" value={v.sort ?? ''} onChange={sort => on({ sort })} options={[{ value: '', label: 'Ordine manuale' }, { value: '$name', label: 'Nome' }, ...c.fields.filter(f => ['date', 'number', 'text'].includes(f.type)).map(f => ({ value: f.key, label: f.label }))]} /></Row>
    <Row label="Verso"><Seg label="Verso" value={v.order ?? 'asc'} options={[['asc', 'A–Z'], ['desc', 'Z–A']]} onChange={o => o && on({ order: o as 'asc' })} /></Row>
    <Row label="Quante"><input type="number" min={0} aria-label="Quante voci" placeholder="tutte" value={v.limit || ''} onChange={e => on({ limit: Math.max(0, Math.floor(+e.target.value)) })} /></Row><Row label="Salta le prime"><input type="number" min={0} aria-label="Salta le prime" placeholder="0" value={v.offset || ''} onChange={e => on({ offset: Math.max(0, Math.floor(+e.target.value)) })} /></Row></>
}
function ListSettings({ node }: { node: CmsNode }) {
  const { doc, lock } = useStudio(), cs = doc!.collections ?? [], c = cs.find(x => x.id === node.props.collection), put = (props: Record<string, any>) => studio.run([{ op: 'node.update', id: node.id, props }], node.id + 'cl')
  if (!cs.length) return <div className="sec"><p className="help">Prima crea una collezione, poi scegli qui quali voci mostrare.</p>{!lock && <button className="btn pri" onClick={() => studio.openItem('nuova')}>Crea collezione</button>}</div>
  return <div className="sec">{!lock && <><Row label="Collezione"><Sel label="Collezione" value={c?.id ?? ''} onChange={id => { const n = cs.find(x => x.id === id); if (n) studio.run([{ op: 'node.update', id: node.id, props: { collection: id, sort: '' } }, ...(node.children?.length ? [] : [{ op: 'node.insert' as const, parentId: node.id, node: listCard(n) }])]) }} options={[...(c ? [] : [{ value: '', label: 'Scegli' }]), ...cs.map(x => ({ value: x.id, label: x.name }))]} /></Row>{c && <Order c={c} v={node.props} on={put} />}</>}
    {c && <><p className="help">Disegni la prima voce, le altre la seguono.</p><button className="btn" onClick={() => studio.openItem(c.id)}>Apri le voci</button></>}</div>
}
function InstanceFields({ node }: { node: CmsNode }) {
  const { doc, lock, inner: at, path } = useStudio(), c = doc!.components.find(x => x.id === node.props.ref)
  if (!c) return <div className="sec"><p className="help bad">Componente mancante.</p></div>
  const inner = reachable(doc!, c.root).filter(n => n.type !== 'component' && find(doc!, n.id)?.owner.id === c.id)
    .map(n => ({ n, b: studio.block(n.type) })).filter(x => x.b && Object.keys(content(x.b.fields)).length > 0)
  return <>
    <div className="sec">
      <p className="help">Qui cambi solo questa istanza. Per cambiare tutte, modifica il componente.</p>
      {!lock && <div className="btns"><button className="btn pri" onClick={() => studio.open({ kind: 'component', id: c.id }, c.root.id)}><Pencil size={13} />Modifica componente</button><button className="btn" title="Trasforma questa istanza in elementi normali" onClick={() => studio.run([{ op: 'component.detach', id: node.id }])}><Unlink size={13} />Scollega</button></div>}
    </div>
    {inner.map(({ n, b }) => {
      const o = node.overrides?.[n.id] ?? {}, fields = content(b!.fields)
      return <div className="sec" key={n.id}><h3>{studio.label(n)}{Object.keys(o).length > 0 && <button className="mini" onClick={() => studio.run([{ op: 'override.set', id: node.id, inner: n.id, props: Object.fromEntries(Object.keys(o).map(k => [k, null])) }])}>Ripristina</button>}</h3>
        <At.Provider value={at === n.id ? '' : `#${n.id}`}><Fields cur={at === n.id ? path?.split('.')[0] ?? 'text' : undefined} fields={fields} values={{ ...b!.defaults, ...n.props, ...o }} onChange={(k, v) => studio.run([{ op: 'override.set', id: node.id, inner: n.id, props: { [k]: v } }], node.id + n.id + k)} /></At.Provider></div>
    })}
  </>
}

/* ---------- Impostazioni dell'elemento ---------- */
function ElementSettings({ node }: { node: CmsNode }) {
  const a = node.attrs ?? {}, put = (x: Record<string, string>) => studio.run([{ op: 'node.update', id: node.id, attrs: x }], node.id + 'attrs'), set = (k: string, v: string) => { const n = { ...a }; if (v) n[k] = v; else delete n[k]; put(n) }
  const [k, setK] = useState(''), box = 'anchor' in (studio.block(node.type)?.fields ?? {}), MAIN = ['id', 'aria-label', 'role', 'title', 'aria-hidden']
  return <>
    <div className="sec"><h3>Visibilità</h3><div className="vis">{(Object.keys(BREAKPOINTS) as Device[]).map(b => { const h = !!node.hidden?.[b]; return <button key={b} aria-pressed={h} title={`${BREAKPOINTS[b].label}: ${h ? 'nascosto' : 'visibile'}`} onClick={() => studio.run([{ op: 'node.update', id: node.id, hidden: { [b]: !h } }])}>{h ? <EyeOff size={13} /> : <Eye size={13} />}{{ wide: 'Grande', base: 'Desktop', tablet: 'Tablet', landscape: 'Orizz.', mobile: 'Mobile' }[b]}</button> })}</div></div>
    <details className="sec" open={MAIN.some(x => a[x])}><summary>ID e accessibilità</summary>
      {!box && <Row label="ID"><Txt label="ID" commit value={a.id ?? ''} placeholder="per i link interni" onChange={v => set('id', v.trim().replace(/^#/, '').replace(/\s+/g, '-'))} /></Row>}
      <Row label="Etichetta" help="La leggono gli screen reader al posto del contenuto."><Txt label="Etichetta accessibile" commit value={a['aria-label'] ?? ''} onChange={v => set('aria-label', v)} /></Row>
      <Row label="Ruolo"><Txt label="Ruolo" commit value={a.role ?? ''} placeholder="automatico" onChange={v => set('role', v)} /></Row>
      <Row label="Suggerimento"><Txt label="Suggerimento" commit value={a.title ?? ''} onChange={v => set('title', v)} /></Row>
      <Check label="Decorativo: ignorato dagli screen reader" value={a['aria-hidden'] === 'true'} onChange={v => set('aria-hidden', v ? 'true' : '')} /></details>
    <details className="sec" open={Object.keys(a).some(x => !MAIN.includes(x))}><summary>Attributi personalizzati</summary>
      {Object.entries(a).filter(([x]) => !MAIN.includes(x)).map(([x, v]) => <Row key={x} label={x} set onReset={() => set(x, '')}><Txt label={x} commit value={v} onChange={n => put({ ...a, [x]: n })} /></Row>)}
      <form className="inline" onSubmit={e => { e.preventDefault(); const n = k.trim().toLowerCase(); if (!okAttr(n)) return studio.toast('Vanno bene lang, dir, tabindex, data-… e aria-…', true); put({ ...a, [n]: a[n] ?? 'true' }); setK('') }}><input aria-label="Nome dell'attributo" placeholder="data-nome" value={k} onChange={e => setK(e.target.value)} /><button className="btn">Aggiungi</button></form></details>
  </>
}
