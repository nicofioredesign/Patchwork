import { type CSSProperties, useEffect, useMemo, useRef, useState } from 'react'
import { ArrowRight, Check as Tick, Code2, Component as ComponentIcon, Copy, History as Orologio, Link2, Pencil, Plug, Plus, Trash2 } from 'lucide-react'
import { auditSite, type Fix } from '../core/audit.ts'
import { contactOf, contactText } from '../core/contacts.ts'
import { shown } from '../core/modules.ts'
import { collectLinks, countInstances, linkState, uid } from '../core/ops.ts'
import { simili } from '../core/palette.ts'
import { changes } from '../core/publish.ts'
import type { CmsDoc, Token } from '../core/types.ts'
import type { Version } from './adapter.ts'
import { AltEdit } from './alt.tsx'
import { ColorPicker, hexOf } from './color.tsx'
import { copy, openSettings } from './common.ts'
import { Destra, Riga } from './destra.tsx'
import { FieldInput, LinkInput, Row, Switch, thumb, Txt } from './fields.tsx'
import { dragProps, fisso, PageAddress } from './left.tsx'
import { Plans } from './publish.tsx'
import { Page as Seo } from './seo.tsx'
import { Accessibile } from './accessibile.tsx'
import { cura, studio, useStudio } from './state.ts'

const chiudi = () => studio.scegli(null), punti = (n: number) => n === 1 ? '1 punto' : `${n} punti`
/** I punti del sito che usano qualcosa: un clic apre quello giusto. */
function Usi({ l }: { l: ReturnType<typeof collectLinks> }) {
  const doc = useStudio().doc!
  return <>{l.map((u, i) => <button className="use" key={i} onClick={() => { studio.reveal(u.nodeId); studio.set({ tab: 'content', inspector: true }) }}>{u.label}<small>{u.owner.kind === 'page' ? doc.pages.find(p => p.id === u.owner.id)?.title : `Componente ${doc.components.find(c => c.id === u.owner.id)?.name}`}</small></button>)}</>
}

/* ---------- Componenti: a sinistra quali ci sono, a destra che cosa farne ---------- */
export function Components() {
  const { doc: d, view, scelta } = useStudio(), doc = d!, hit = studio.selected(), [name, setName] = useState<string | null>(null), can = hit?.parent && hit.node.type !== 'component', list = doc.components.filter(c => !fisso(c.root)), c = list.find(x => x.id === scelta), n = c ? countInstances(doc, c.id) : 0
  const dove = c ? [...doc.pages.map(p => ({ id: p.id, name: p.title, kind: 'page' as const, root: p.root })), ...list.filter(x => x !== c).map(x => ({ id: x.id, name: `Componente ${x.name}`, kind: 'component' as const, root: x.root }))].filter(x => JSON.stringify(x.root).includes(`"ref":"${c.id}"`)) : []
  return <>
    <div className="sec">{name === null ? <button className="btn pri" disabled={!can} onClick={() => setName(studio.label(hit!.node))}><Plus size={13} />Crea dalla selezione</button> : <form className="inline" onSubmit={e => { e.preventDefault(); if (name.trim()) studio.toComponent(name.trim()); setName(null) }}><input autoFocus aria-label="Nome del componente" value={name} onChange={e => setName(e.target.value)} /><button className="btn pri">Crea</button></form>}
      {!can && <p className="help">Seleziona un elemento della pagina per trasformarlo in componente.</p>}</div>
    <div className="rows">{list.map(x => { const k = countInstances(doc, x.id); return <Riga key={x.id} id={x.id} icona={<ComponentIcon size={14} />} nome={x.name} sotto={k === 1 ? '1 istanza' : `${k} istanze`} {...dragProps(x.name, () => studio.makeInstance(x.id))} title="Trascinalo nella pagina per inserirlo" /> })}</div>
    {c && <Destra id={c.id} titolo={c.name} sotto="Componente" chiudi={chiudi}>
      <div className="sec"><Row label="Nome" stack><Txt label="Nome del componente" commit value={c.name} onChange={v => v.trim() && studio.run([{ op: 'component.rename', id: c.id, name: v.trim() }])} /></Row>
        <div className="btns"><button className="btn pri" disabled={view.kind === 'component' && view.id === c.id} onClick={() => studio.insert(studio.makeInstance(c.id))}><Plus size={13} />Inserisci</button><button className="btn" onClick={() => studio.open({ kind: 'component', id: c.id }, c.root.id)}><Pencil size={13} />Modifica</button></div><p className="help">Modificandolo cambia in tutti i posti in cui compare.</p></div>
      <div className="sec"><h3>Dove compare</h3>{dove.length ? dove.map(x => <button className="use" key={x.id} onClick={() => studio.open({ kind: x.kind, id: x.id })}>{x.name}</button>) : <p className="help">Da nessuna parte, per ora.</p>}</div>
      <div className="sec"><button className="btn" disabled={!!n} title={n ? 'Ancora in uso' : undefined} onClick={() => { if (view.id === c.id) studio.open({ kind: 'page', id: doc.pages[0].id }); studio.run([{ op: 'component.delete', id: c.id }]); chiudi() }}><Trash2 size={13} />Elimina</button>{n > 0 && <p className="help">Per eliminarlo, prima toglilo dalle pagine.</p>}</div></Destra>}
  </>
}

/* ---------- Palette: a sinistra colori e misure, a destra il valore ---------- */
/** Colori quasi uguali: si vedono appena arrivi. A sinistra quali, a destra si sceglie quale vale. */
function Simili() {
  const { doc, scelta } = useStudio(), l = simili(doc!.tokens), cur = l.find(g => 's:' + g[0].id === scelta), [tiene, setTiene] = useState(''), [no, setNo] = useState<string[]>([])
  useEffect(() => { setTiene(''); setNo([]) }, [scelta])
  if (!l.length) return null
  const vale = cur?.find(t => t.id === tiene) ?? cur?.[0], altri = cur?.filter(t => t !== vale && !no.includes(t.id)) ?? [], pallino = (t: Token) => <i className="tk-c" style={{ '--c': t.value } as CSSProperties} />
  return <><h3 className="pgs-h">Da unificare</h3>
    <div className="rows">{l.map(g => <Riga key={g[0].id} id={'s:' + g[0].id} icona={pallino(g[0])} nome={g[0].name} sotto={`${g.length} colori quasi uguali`} fine={<span className="tag">{g.length}</span>} />)}</div>
    {cur && vale && <Destra id={'s:' + cur[0].id} titolo={cur[0].name} sotto={`${cur.length} colori`} chiudi={chiudi}>
      <div className="sec"><p className="help">A occhio quasi non si distinguono. Scegli quello giusto: gli altri lo prendono in tutto il sito.</p></div>
      <div className="uni" role="radiogroup" aria-label="Colore giusto">{cur.map(t => <div key={t.id} className="uni-r" data-on={t === vale || undefined}><label><input type="radio" name="simili" checked={t === vale} onChange={() => { setTiene(t.id); setNo(no.filter(x => x !== t.id)) }} />{pallino(t)}<span>{t.name}<small>{hexOf(t.value)}</small></span></label>
        {t === vale ? <span className="tag">Vale</span> : <button className="btn" aria-pressed={!no.includes(t.id)} onClick={() => setNo(no.includes(t.id) ? no.filter(x => x !== t.id) : [...no, t.id])}>{no.includes(t.id) ? 'Resta' : 'Unisci'}</button>}</div>)}</div>
      <div className="sec"><button className="btn pri" disabled={!altri.length} onClick={() => { if (studio.run([{ op: 'token.unify', ids: altri.map(t => t.id), to: vale.id }])) { studio.toast('Colori unificati in tutto il sito.'); chiudi() } }}>{altri.length === cur.length - 1 ? 'Unifica tutti' : `Unifica ${altri.length + 1}`}</button><button className="btn" onClick={() => { if (studio.run([{ op: 'token.keep', ids: cur.filter(t => t !== vale).map(t => t.id), ok: true }])) chiudi() }}>Lascia diversi</button><p className="help">Si può sempre separare, dal colore che vale.</p></div></Destra>}
  </>
}
export function Palette() {
  const { doc, scelta } = useStudio()
  const uses = useMemo(() => { const j = JSON.stringify([doc!.pages, doc!.components, doc!.type, doc!.classes]); return (t: Token) => j.split(`var(${t.cssVar})`).length - 1 + (j.match(new RegExp(`[ch]=${t.cssVar}(?![\\w-])`, 'g'))?.length ?? 0) }, [doc])
  const put = (t: Token, k: string) => studio.run([{ op: 'token.set', token: t }], t.id + k), t = doc!.tokens.find(x => x.id === scelta && x.kind !== 'font'), n = t ? uses(t) : 0
  const add = (kind: Token['kind'], value: string, stem: string) => { let n = 1; while (doc!.tokens.some(t => t.cssVar === `--${stem}-${n}`)) n++; const id = uid('t'); put({ id, kind, name: `${stem[0].toUpperCase()}${stem.slice(1)} ${n}`, cssVar: `--${stem}-${n}`, value }, 'new'); studio.scegli(id) }
  const group = (kind: Token['kind'], title: string, nuovo: string, help: string, onAdd: () => void) => <><h3 className="pgs-h">{title}<button className="ic" title={nuovo} aria-label={nuovo} onClick={onAdd}><Plus size={14} /></button></h3>
    <div className="rows">{doc!.tokens.filter(x => x.kind === kind && !x.come).map(x => <Riga key={x.id} id={x.id} icona={kind === 'color' ? <i className="tk-c" style={{ '--c': x.value } as CSSProperties} /> : undefined} nome={x.name} sotto={kind === 'color' ? hexOf(x.value) : x.value} />)}<p className="help pgs-n">{help}</p></div></>
  const uniti = t ? doc!.tokens.filter(x => x.come === t.id) : []
  return <>
    <Simili />
    {group('color', 'Colori', 'Nuovo colore', 'Cambiano ovunque, anche nelle sezioni scritte a codice che usano la variabile.', () => add('color', '#888888', 'colore'))}
    {group('size', 'Misure', 'Nuova misura', 'Spazi e dimensioni da riusare, es. clamp(48px, 8vw, 120px).', () => add('size', '24px', 'misura'))}
    {t && <Destra id={t.id} titolo={t.name} sotto={t.kind === 'color' ? 'Colore' : 'Misura'} chiudi={chiudi}>
      <div className="sec"><Row label="Nome" stack><Txt label={`Nome: ${t.name}`} value={t.name} onChange={name => put({ ...t, name }, 'n')} /></Row>{t.kind === 'color' ? <ColorPicker label={t.name} value={t.value} onChange={value => put({ ...t, value }, 'v')} /> : <Row label="Valore" stack><Txt label={`Valore: ${t.name}`} commit value={t.value} onChange={value => put({ ...t, value }, 'v')} /></Row>}</div>
      {uniti.length > 0 && <div className="sec"><h3>Unificati</h3><p className="help">Prendono questo colore: {uniti.map(x => x.name).join(', ')}.</p><button className="btn" onClick={() => studio.run([{ op: 'token.unify', ids: uniti.map(x => x.id), to: null }])}>Separa</button></div>}
      <div className="sec"><h3>Dove si usa</h3><p className="help">{n ? `${n} ${n === 1 ? 'volta' : 'volte'} negli stili dello studio.` : 'Non è negli stili dello studio. Il codice del sito però potrebbe usarlo: prima di eliminarlo controlla.'}</p><button className="mini mono" title="Copia la variabile da usare nel codice" onClick={() => copy(`var(${t.cssVar})`)}><Copy size={12} />{t.cssVar}</button></div>
      <div className="sec"><button className="btn" title={n ? 'Prima toglilo da dove è usato' : undefined} aria-label={`Elimina ${t.name}`} disabled={n > 0 || uniti.length > 0} onClick={() => { studio.run([{ op: 'token.delete', id: t.id }]); chiudi() }}><Trash2 size={13} />Elimina</button></div></Destra>}
  </>
}

/* ---------- Link: a sinistra le destinazioni, a destra chi le usa e dove mandarle ---------- */
const STATO = { rotto: 'Non funziona', vuoto: 'Senza destinazione', interno: 'Pagina del sito', ancora: 'Punto della pagina', esterno: 'Altro sito', contatto: 'Contatto' }
const nomeLink = (doc: CmsDoc, h: string) => { const c = contactOf(doc, h); return c ? c.label || contactText(c) : h.startsWith('page:') ? `${doc.pages.find(p => p.id === h.slice(5).split('#')[0])?.title ?? 'Pagina eliminata'}${h.includes('#') ? ' #' + h.split('#')[1] : ''}` : h.startsWith('item:') ? doc.collections?.find(x => x.id === h.slice(5).split('/')[0])?.items.find(i => i.id === h.split('/')[1])?.name ?? 'Voce eliminata' : h === '#' || !h ? 'Senza destinazione' : h.replace(/^(https?:\/\/(www\.)?|mailto:|tel:)/, '') }
/** Cambia destinazione a tutti i link uguali, in una volta. */
function Destinazione({ da, n, fatto }: { da: string; n: number; fatto: (a: string) => void }) {
  const [v, setV] = useState({ href: da })
  return <div className="sec"><h3>{n === 1 ? 'Dove porta' : 'Dove portano'}</h3><LinkInput solo value={v} onChange={x => setV({ href: x.href })} /><button className="btn pri" disabled={v.href === da || !v.href || v.href === '#'} onClick={() => { if (studio.run([{ op: 'link.replace', from: da, to: v.href }])) { studio.toast(`${n === 1 ? 'Link cambiato' : `${n} link cambiati`}. ⌘Z per annullare.`); fatto(v.href) } }}>{n === 1 ? 'Cambia destinazione' : `Cambia in ${punti(n)}`}</button></div>
}
export function Links() {
  const { doc, scelta } = useStudio(), links = collectLinks(doc!), by = new Map<string, typeof links>()
  links.forEach(l => by.set(l.href, [...(by.get(l.href) ?? []), l]))
  const order = { rotto: 0, vuoto: 1, interno: 2, ancora: 3, esterno: 4, contatto: 5 }, rows = [...by].map(([href, uses]) => ({ href, uses, st: linkState(doc!, href) })).sort((a, b) => order[a.st] - order[b.st]), r = scelta?.startsWith('l:') ? rows.find(x => 'l:' + x.href === scelta) : undefined
  return <>
    <div className="sec"><p className="help">{links.length} link in tutto il sito, raccolti per destinazione.</p></div>
    <div className="rows">{rows.map(x => <Riga key={x.href} id={'l:' + x.href} icona={<Link2 size={14} />} nome={nomeLink(doc!, x.href)} sotto={punti(x.uses.length)} fine={<em className={`tag ${x.st}`}>{STATO[x.st]}</em>} />)}</div>
    {r && <Destra id={r.href} titolo={nomeLink(doc!, r.href)} sotto={STATO[r.st]} chiudi={chiudi}>
      {r.st === 'vuoto' && r.uses.length > 1 ? <div className="sec"><p className="help">Ognuno ha bisogno della sua destinazione: aprili uno per uno.</p></div> : r.href.startsWith('contact:') ? <div className="sec"><p className="help">Segue i Contatti: cambialo lì e cambia ovunque.</p><button className="btn" onClick={() => studio.set({ panel: 'contacts', scelta: r.href.slice(8), inspector: true })}>Apri il contatto</button></div> : null}
      {!(r.st === 'vuoto' && r.uses.length > 1) && <Destinazione da={r.href} n={r.uses.length} fatto={a => studio.scegli('l:' + a)} />}
      <div className="sec"><h3>Dove si trova</h3><Usi l={r.uses} /></div></Destra>}
  </>
}

/* ---------- Controllo: a sinistra le correzioni, a destra il campo che le sistema ---------- */
type Voce = ReturnType<typeof auditSite>[number]
/** Di un'immagine basta il nome del file. */
const testo = (i: Voce) => i.fix === 'alt' && i.di && !i.di.startsWith('data:') ? `Immagine senza testo alternativo: ${decodeURIComponent(i.di.split('/').pop()!)}` : i.text
const chiave = (i: Voce) => [i.pageId, i.fix, i.di, i.nodeId].join('|')
const CORREGGI: Record<Fix, [string, string]> = {
  title: ['Titolo per Google', 'Tienilo sotto i 60 caratteri e metti prima le parole che contano.'],
  description: ['Descrizione', 'Una o due frasi, fino a 160 caratteri: cosa trova chi apre questa pagina.'],
  image: ['Immagine di condivisione', 'È quella che si vede quando qualcuno manda il link in chat o sui social.'],
  slug: ['Indirizzo della pagina', 'Poche parole, minuscole, separate da trattini. Il vecchio indirizzo porta da solo al nuovo.'],
  alt: ['Testo alternativo', 'Descrivi la foto a chi non la vede. Vale in tutte le pagine in cui compare.'],
  link: ['Link che non funziona', 'Scegli dove deve portare: cambia in tutti i punti in cui compare.'],
}
export function CheckPanel() {
  const { doc: d, domIssues, checking, view, scelta, sel } = useStudio(), doc = d!, issues = useMemo(() => auditSite(doc), [doc]), [aperta, setAperta] = useState<Voce | null>(null), posto = useRef(0), qui = scelta && aperta && chiave(aperta) === scelta ? aperta : null, at = qui ? issues.findIndex(i => chiave(i) === scelta) : -1
  if (at >= 0) posto.current = at
  // a mano si sistema dove sta: a destra arriva il campo, oppure l'elemento della pagina
  const apri = (i: Voce, dev?: string) => {
    setAperta(i); if (dev) studio.set({ device: dev as never })
    const foto = i.fix === 'alt' && !doc.assets.some(a => a.url === i.di)
    if (!i.fix || foto || dev) { if (i.nodeId) { studio.reveal(i.nodeId); studio.set({ tab: dev ? 'style' : 'content', inspector: true }) } return }
    if (view.kind !== 'page' || view.id !== i.pageId) studio.open({ kind: 'page', id: i.pageId! })
    studio.scegli(chiave(i)); if (i.nodeId) setTimeout(() => studio.post({ t: 'scroll', id: i.nodeId! }), 160)
  }
  const Item = ({ i, dev }: { i: Voce; dev?: string }) => <button className="issue" data-l={i.level} aria-current={(aperta && chiave(aperta) === chiave(i) && (scelta === chiave(i) || (!!sel && sel === i.nodeId))) || undefined} onClick={() => apri(i, dev)}>{testo(i)}</button>
  const p = qui && doc.pages.find(x => x.id === qui.pageId), a = qui?.fix === 'alt' ? doc.assets.find(x => x.url === qui.di) : undefined, usi = qui?.fix === 'link' ? collectLinks(doc).filter(l => l.href === qui.di) : [], dopo = issues.length ? issues[at >= 0 ? (at + 1) % issues.length : Math.min(posto.current, issues.length - 1)] : null
  return <>
    <div className="sec"><h3>Pagina aperta</h3><p className="help">Accessibilità: contrasto, nomi, etichette, tastiera, titoli. E a 834, 667 e 390 px: cosa esce dallo schermo, testi piccoli, bottoni difficili da toccare.</p><button className="btn pri" disabled={checking || view.kind !== 'page'} onClick={() => studio.checkDevices()}>{checking ? 'Controllo…' : 'Controlla questa pagina'}</button></div>
    <Accessibile />
    {domIssues && <div className="sec"><h3>Mobile e tablet</h3>
      {domIssues && !domIssues.length && <p className="ok">Nessun problema su tablet e mobile.</p>}
      {domIssues && (['tablet', 'landscape', 'mobile'] as const).map(d => { const l = domIssues.filter(i => i.device === d); return l.length > 0 && <div key={d}><h4>{{ tablet: 'Tablet', landscape: 'Mobile orizzontale', mobile: 'Mobile' }[d]}</h4>{l.map((i, k) => <Item key={k} i={i} dev={d} />)}</div> })}</div>}
    {doc.pages.map(p => { const l = issues.filter(i => i.pageId === p.id); return <div className="sec" key={p.id}><h3>{p.title}{l.length > 0 && <small>{l.length}</small>}</h3>{l.length ? l.map((i, k) => <Item key={k} i={i} />) : <p className="ok">Tutto a posto.</p>}</div> })}
    {qui?.fix && p && <Destra id={scelta!} titolo={CORREGGI[qui.fix][0]} sotto={p.title} chiudi={chiudi}>
      {at < 0 ? <div className="sec"><p className="ok fatto"><Tick size={14} />Sistemato</p></div> : <div className="sec"><p className="issue-t" data-l={qui.level}>{testo(qui)}</p><p className="help">{CORREGGI[qui.fix][1]}</p></div>}
      {qui.fix === 'alt' ? a && <div className="sec"><img className="fi-big" src={thumb(a)} alt="" /><AltEdit a={a} /></div>
        : qui.fix === 'link' ? usi.length > 0 && <><Destinazione da={qui.di!} n={usi.length} fatto={() => {}} /><div className="sec"><h3>Dove si trova</h3><Usi l={usi} /></div></>
          : qui.fix === 'slug' ? !cura(studio.s) ? <div className="sec"><p className="help">Gli indirizzi li cambia chi ha il ruolo SEO, Design o Admin.</p></div> : <div className="sec" key={p.slug}><PageAddress p={p} /></div>
            : view.id === p.id && <Seo breve solo={qui.fix} />}
      <div className="sec">{dopo ? <button className={`btn ${at < 0 ? 'pri' : ''}`} disabled={dopo === qui} onClick={() => apri(dopo)}>{at < 0 ? 'Prossima correzione' : 'Passa alla prossima'}<ArrowRight size={13} /></button> : <p className="ok">Non resta niente da correggere.</p>}{issues.length > 0 && <p className="help">{issues.length === 1 ? 'Ne resta una' : `Ne restano ${issues.length}`} in tutto il sito.</p>}</div></Destra>}
  </>
}

/* ---------- Plugin: a sinistra acceso o spento, a destra le sue opzioni ---------- */
export function Plugins() {
  const { doc, schema, scelta } = useStudio(), code = schema.blocks.filter(b => !b.primitive && !b.plugin), p = schema.plugins.find(x => x.id === scelta), st = (id: string) => doc!.plugins[id] ?? { on: false, options: {} }, acceso = (x: { id: string; name: string }) => <Switch label={x.name} on={st(x.id).on} onChange={on => studio.run([{ op: 'plugin.set', id: x.id, on }])} />
  return <>
    <div className="rows">{schema.plugins.map(x => <Riga key={x.id} id={x.id} icona={<Plug size={14} />} nome={x.name} sotto={st(x.id).on ? 'Acceso' : 'Spento'} fine={acceso(x)} />)}<Riga id="codice" icona={<Code2 size={14} />} nome="Componenti React" sotto={`${code.length} sezioni dal codice`} /></div>
    {p && <Destra id={p.id} titolo={p.name} sotto="Plugin" chiudi={chiudi}><div className="sec"><h3>Acceso{acceso(p)}</h3><p className="help">{p.description}{p.npm.length > 0 && <span className="mono"> npm: {p.npm.join(', ')}</span>}</p></div>
      {p.options && (st(p.id).on ? <div className="sec">{Object.entries(p.options).map(([k, f]) => <Row key={k} label={f.label} help={f.help} stack><FieldInput f={f} value={st(p.id).options[k] ?? p.defaults?.[k]} onChange={v => studio.run([{ op: 'plugin.set', id: p.id, options: { [k]: v } }], p.id + k)} /></Row>)}</div> : <div className="sec"><p className="help">Accendilo per vedere le sue opzioni.</p></div>)}</Destra>}
    {scelta === 'codice' && <Destra id="codice" titolo="Componenti React" chiudi={chiudi}><div className="sec"><p className="help">Arrivano dal codice di questo sito: {code.map(b => b.label).join(', ') || 'nessuno'}.</p><p className="help">Un plugin nuovo (Three.js, Lottie, Swiper) si aggiunge nel progetto, in <span className="mono">cms.config.ts</span>, a mano o chiedendolo all&apos;AI. Poi compare qui.</p></div></Destra>}
  </>
}

/* ---------- Versioni: a sinistra le pubblicazioni, a destra che cosa cambia tornando a una ---------- */
const quando = (at: string) => new Date(at).toLocaleString('it-IT', { dateStyle: 'medium', timeStyle: 'short' })
export function History() {
  const { publishedRev, doc, lock, role, scelta } = useStudio(), [list, setList] = useState<Version[] | null>(null), v = list?.find(x => x.id === scelta)
  useEffect(() => { studio.api.history().then(setList, () => setList([])) }, [publishedRev])
  return <>
    <div className="sec"><p className="help">Ogni pubblicazione salva una copia del sito.</p>{!lock && role === 'full' && <button className="btn" onClick={() => openSettings('backup')}>Backup sul computer</button>}</div>
    {shown(doc!, 'plans') && <div className="sec"><Plans empty /></div>}
    {list && !list.length && <div className="sec"><p className="help">Ancora nessuna pubblicazione.</p></div>}
    <div className="rows">{list?.map((x, i) => <Riga key={x.id} id={x.id} icona={<Orologio size={14} />} nome={quando(x.at)} sotto={i === 0 ? 'Online adesso' : `Revisione ${x.rev}`} />)}</div>
    {v && <Destra id={v.id} titolo={quando(v.at)} sotto={v === list![0] ? 'Online adesso' : `Revisione ${v.rev}`} chiudi={chiudi}><Versione v={v} online={v === list![0]} /></Destra>}
  </>
}
function Versione({ v, online }: { v: Version; online: boolean }) {
  const { doc, lock } = useStudio(), [era, setEra] = useState<CmsDoc | null | undefined>(), [busy, setBusy] = useState(false), l = useMemo(() => era ? changes(doc!, era) : [], [era, doc])
  useEffect(() => { let on = true; (studio.api.version?.(v.id) ?? Promise.reject()).then(d => { if (on) setEra(d) }, () => { if (on) setEra(null) }); return () => { on = false } }, [v.id])
  const torna = async () => { setBusy(true); await studio.flush(); const before = studio.s.doc!; try { await studio.api.restore(v.id); await studio.load(); studio.set({ undo: [...studio.s.undo, { before, after: studio.s.doc! }] }); studio.toast('Versione ripristinata in bozza.') } catch (e: any) { studio.toast(e.message, true) } setBusy(false) }
  return <>
    <div className="sec"><h3>Se torni a questa</h3>{era === undefined ? <p className="help" role="status">Confronto con la bozza…</p> : era === null ? <p className="help">Il confronto con la bozza lo vede chi ha il ruolo Admin o Design.</p> : !l.length ? <p className="ok">È uguale alla bozza di adesso.</p> : <ul className="ver">{l.map(c => <li key={c.id}><span>{c.name}<small>{c.kind}</small></span><em>{{ nuova: 'ritorna', modificata: 'cambia', eliminata: 'sparisce' }[c.what]}</em></li>)}</ul>}</div>
    <div className="sec">{!lock && <button className="btn pri" disabled={busy || (!!era && !l.length)} onClick={torna}>Ripristina in bozza</button>}{online && <button className="btn" onClick={() => studio.compare()}>Confronta nella pagina</button>}<p className="help">Online non cambia nulla finché non pubblichi, e puoi sempre annullare.</p></div>
  </>
}
