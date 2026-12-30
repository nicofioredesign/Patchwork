import { useMemo, useState } from 'react'
import { TriangleAlert, Bot, Check as Tick, Copy, ExternalLink, FileText, LayoutTemplate, Map as MapIcon, Plus, Search, X } from 'lucide-react'
import type { Bots, CmsPage, Entity, PageSchema } from '../core/types.ts'
import { auditPage, seoTitle } from '../core/audit.ts'
import { fillText, itemUrl } from '../core/collections.ts'
import { langName, publicLangs } from '../core/i18n.ts'
import { minuscolo } from '../core/lingua.ts'
import { answers, BOTS, jsonLd, llmsTxt, robotsTxt, siteChecks, sitemapEntries, type Check as C } from '../core/visibility.ts'
import { uid } from '../core/ops.ts'
import { pageOptions } from '../core/pages.ts'
import { Destra, Riga } from './destra.tsx'
import { Check, FilePick, Row, Sel, Switch, Txt } from './fields.tsx'
import { openSettings } from './common.ts'
import { PageOnGoogle } from './track.tsx'
import { Tabs } from './keys.tsx'
import { apre, cura, scrive, studio, useStudio } from './state.ts'

type Tab = 'page' | 'answers' | 'ai' | 'files'
let last: 'page' | 'answers' = 'page'
const copy = (t: string) => navigator.clipboard?.writeText(t).then(() => studio.toast('Copiato.'), () => studio.toast('Copia non riuscita: seleziona il testo a mano.', true))

/** A sinistra le pagine, con quello che manca, e ciò che vale per tutto il sito. A destra i campi. */
export function SeoPanel() {
  const { doc: d, locale, view, scelta, sel } = useStudio(), lock = !cura(studio.s), doc = d!, [tab, set] = useState<'page' | 'answers'>(last), sito = scelta === 'ai' || scelta === 'files', p = studio.page
  const go = (t: Tab) => { if (t === 'page' || t === 'answers') { last = t; set(t); if (sito) studio.scegli('page') } else studio.scegli(t) }
  const riga = (p: CmsPage, depth: number) => { const l = auditPage(doc, p).filter(i => i.area === 'SEO'), qui = !sito && !sel && view.kind === 'page' && view.id === p.id, c = p.kind === 'collection' ? doc.collections?.find(x => x.id === p.collection) : undefined
    return <div className="line" key={p.id} aria-current={qui || undefined} style={{ paddingLeft: 8 + depth * 16 }}><button className="grow" onClick={() => { studio.open({ kind: 'page', id: p.id }); studio.scegli('page') }}>{p.kind === 'collection' ? <LayoutTemplate size={14} /> : p.utility ? <Search size={14} /> : <FileText size={14} />}<span>{c?.name ?? p.title}<small>{p.seo.noindex ? 'Nascosta ai motori di ricerca' : l.length ? `Da fare: ${l.map(i => i.fix ? MANCA[i.fix] : 'titoli').filter((x, k, a) => a.indexOf(x) === k).join(', ')}` : 'A posto'}</small></span></button>{!p.seo.noindex && (l.length ? <TriangleAlert className="warn" size={13} aria-label="Da sistemare" /> : <Tick className="ok-i" size={13} aria-label="A posto" />)}</div> }
  return <>
    <h3 className="pgs-h">Pagine</h3><div className="rows">{pageOptions(doc).map(({ page, depth }) => riga(page, depth))}{doc.pages.filter(p => p.kind === 'collection' || p.utility === 'search').map(p => riga(p, 0))}</div>
    <h3 className="pgs-h">Tutto il sito</h3><div className="rows"><Riga id="ai" icona={<Bot size={14} />} nome="Per le AI" sotto="Chi siete, chi può leggere, llms.txt" /><Riga id="files" icona={<MapIcon size={14} />} nome="Sitemap e robots" sotto="Cosa trovano i motori di ricerca" /></div>
    {!sito ? <Destra id={`${tab}${p?.id}`} titolo={p?.title ?? 'SEO'} sotto={p && !p.kind ? p.slug : undefined} chiudi={innerWidth < 1100 ? () => studio.scegli(null) : undefined}><Tabs id="seo" label="SEO della pagina" value={tab} onChange={go} list={[['page', 'Google'], ['answers', 'Risposte']] as const} />
      {locale && tab === 'page' && <div className="sec"><p className="help">Qui scrivi in {minuscolo(langName(doc.site.lang))}. Titoli e descrizioni in {minuscolo(langName(locale))} stanno nel pannello Lingue.</p></div>}{tab === 'page' ? <Page /> : <Answers go={go} />}</Destra>
      : <Destra id={scelta!} titolo={scelta === 'ai' ? 'Per le AI' : 'Sitemap e robots'} sotto="Tutto il sito" chiudi={() => studio.scegli(null)}>{scelta === 'ai' ? <Ai lock={lock} go={go} /> : <Files lock={lock} />}</Destra>}
  </>
}
const MANCA = { title: 'titolo lungo', description: 'descrizione', image: 'immagine', slug: 'indirizzo', alt: 'foto', link: 'link' }

const KINDS: { value: PageSchema | ''; label: string }[] = [{ value: '', label: 'Automatico' }, { value: 'page', label: 'Pagina normale' }, { value: 'about', label: 'Chi siamo' }, { value: 'contact', label: 'Contatti' }, { value: 'article', label: 'Articolo' }, { value: 'service', label: 'Servizio' }, { value: 'product', label: 'Prodotto' }]
/** breve = nella colonna di destra: anteprima, titolo, descrizione, immagine e se si trova su Google. Il resto sta nel pannello SEO. */
export function Page({ breve, solo }: { breve?: boolean; /** un campo solo: la correzione aperta da Controllo */ solo?: 'title' | 'description' | 'image' }) {
  const { doc, schema, role } = useStudio(), lock = !cura(studio.s), p = studio.page, site = doc!.site
  if (!p) return <div className="sec"><p className="help">Apri una pagina per vederne la SEO.</p></div>
  const put = (seo: CmsPage['seo'], k: string) => studio.run([{ op: 'page.update', id: p.id, seo }], p.id + k)
  const c = p.kind === 'collection' ? doc!.collections?.find(x => x.id === p.collection) : undefined, ref = studio.itemRef(), show = (t: string) => ref ? fillText(t, doc!, ref) : t, name = c ? show(p.seo.title || '') || (ref ? site.titleTemplate.replace('%s', ref.item.name) : c.singular) : seoTitle(doc!, p), path = ref ? itemUrl(doc!, ref.collection, ref.item) : p.slug
  const count = (n: number, max: number) => <small className={n > max ? 'bad' : ''}>{n} di {max}</small>, hold = (l: string[]) => l.map(k => <code key={k}>{`{${k}}`}</code>), ld = jsonLd(doc!, schema, p, ref)
  return <>
    <div className="sec"><div className="serp"><small>{site.url.replace(/^https?:\/\//, '').replace(/\/$/, '')}{path === '/' ? '' : ' › ' + path.slice(1).replaceAll('/', ' › ')}</small><strong>{name}</strong><p>{show(p.seo.description ?? '') || site.description || 'Senza descrizione Google sceglie da sola un pezzo di pagina.'}</p></div></div>
    <div className="sec">
      {(!solo || solo === 'title') && <Row label="Titolo" stack><Txt label="Titolo SEO" value={p.seo.title ?? ''} placeholder={c ? '{$name}' : seoTitle(doc!, { ...p, seo: {} })} onChange={title => put({ title }, 'st')} />{count(name.length, 60)}</Row>}
      {(!solo || solo === 'description') && <Row label="Descrizione" stack><Txt label="Descrizione SEO" area value={p.seo.description ?? ''} onChange={description => put({ description }, 'sd')} />{count(show(p.seo.description ?? '').length, 160)}</Row>}
      {c && <p className="help">Vale per tutte le voci. Metti un campo tra graffe: {hold(['$name', ...c.fields.filter(f => !['image', 'video', 'body', 'link', 'gallery'].includes(f.type)).map(f => f.key)])}</p>}
      {c && (!solo || solo === 'image') && c.fields.some(f => f.type === 'image') && <Row label="Immagine della voce" stack><Sel label="Immagine della voce" value={p.seo.imageField ?? ''} onChange={v => put({ imageField: v }, 'sf')} options={[{ value: '', label: 'Nessuna' }, ...c.fields.filter(f => f.type === 'image').map(f => ({ value: f.key, label: f.label }))]} /></Row>}
      {(!solo || solo === 'image') && <Row label="Immagine di condivisione" stack help="1200 × 630 px, JPG o PNG."><FilePick kind="image" value={p.seo.image ?? ''} onPick={image => put({ image }, 'si')} /></Row>}
      {!c && !breve && <Row label="URL canonico" stack><Txt label="URL canonico" commit placeholder="Vuoto = questa pagina" value={p.seo.canonical ?? ''} onChange={canonical => put({ canonical }, 'sc')} /></Row>}
      {!solo && <Check label="Nascondi ai motori di ricerca" value={!!p.seo.noindex} onChange={v => put({ noindex: v || (null as any) }, 'sn')} />}
      {!p.seo.noindex && !breve && <Check label="Lascia fuori dalla sitemap" value={!!p.seo.nositemap} onChange={v => put({ nositemap: v || (null as any) }, 'sx')} />}
      {breve && !solo && apre(studio.s, 'seo') && <button className="btn" onClick={() => studio.set({ panel: 'seo' })}>Altre impostazioni SEO</button>}</div>
    {!breve && <>
    <PageOnGoogle p={p} />
    {!lock && role === 'full' && <div className="sec"><button className="btn" onClick={() => openSettings('track')}>{site.track?.google || site.track?.ga || site.track?.pixel ? 'Google e Pixel del sito' : 'Collega Google e Pixel'}</button></div>}
    {!p.utility && <div className="sec"><h3>Dati strutturati</h3>
      <Row label="Di cosa parla" stack help={p.seo.schema ? undefined : c?.fields.some(f => f.type === 'date') ? 'Ha una data e un testo: è un articolo.' : 'Pagina normale, con percorso, domande e autore del sito.'}><Sel label="Di cosa parla la pagina" value={p.seo.schema ?? ''} onChange={schema => put({ schema: schema as PageSchema }, 'sk')} options={KINDS} /></Row>
      {(p.seo.schema === 'service' || p.seo.schema === 'product') && <Row label="Prezzo" stack help={c ? 'Un numero, oppure un campo tra graffe.' : 'Solo se è scritto anche nella pagina.'}><div className="inline"><Txt label="Prezzo" value={p.seo.price ?? ''} onChange={price => put({ price }, 'sp')} /><Sel label="Valuta" value={p.seo.currency || 'EUR'} onChange={currency => put({ currency }, 'sv')} options={['EUR', 'USD', 'GBP', 'CHF'].map(v => ({ value: v, label: v }))} /></div></Row>}
      {ld ? <details><summary>Vedi il codice</summary><pre>{JSON.stringify(ld, null, 1)}</pre><button className="btn" onClick={() => copy(JSON.stringify(ld, null, 1))}><Copy size={13} />Copia</button></details> : <p className="help">Compaiono quando in Impostazioni c'è un dominio che inizia con https://.</p>}</div>}
    {!lock && <div className="sec"><p className="help">{role === 'full' ? 'Nome, dominio e valori' : 'Modello dei titoli e valori'} di riserva per tutto il sito stanno in Impostazioni.</p></div>}</>}
  </>
}

function List({ l, run }: { l: C[]; run: (c: C) => void }) {
  return <ul className="chk">{l.map((c, i) => <li key={i} data-ok={c.ok || undefined}>{c.ok ? <Tick size={14} /> : <TriangleAlert className="warn" size={14} />}<span>{c.do && !c.ok || c.nodeId ? <button onClick={() => run(c)}>{c.text}</button> : c.text}{!c.ok && <small>{c.why}</small>}</span></li>)}</ul>
}
function addFaq() {
  const root = studio.root(); if (!root) return
  const kids = root.children ?? [], at = kids.length > 1 && kids.at(-1)!.type === 'component' ? kids.length - 1 : kids.length, faq = studio.makeNode(studio.block('faq')!), box = studio.makeNode(studio.block('container')!), sec = studio.makeNode(studio.block('section')!)
  const node = { ...sec, name: 'Domande', children: [{ ...box, children: [{ id: uid(), type: 'heading', props: { text: 'Domande frequenti', level: '2' }, styles: { base: { 'margin-bottom': '24px' } } }, faq] }] }
  if (studio.run([{ op: 'node.insert', parentId: root.id, index: at, node }])) { studio.set({ sel: faq.id, tab: 'content', inspector: true }); setTimeout(() => studio.post({ t: 'scroll', id: faq.id }), 80) }
}
function Answers({ go }: { go: (t: Tab) => void }) {
  const { doc, schema, lock } = useStudio(), p = studio.page
  if (!p || p.kind === 'utility') return <div className="sec"><p className="help">Apri una pagina del sito per controllarla.</p></div>
  const l = answers(doc!, schema, p, studio.itemRef()), done = l.filter(c => c.ok).length
  return <>
    <div className="sec"><p className="help">Cosa rende {p.kind === 'collection' ? 'questa voce' : 'questa pagina'} facile da capire e da citare in una risposta (AEO).</p><h3>{done === l.length ? 'Tutto a posto' : `${done} punti su ${l.length}`}</h3><List l={l} run={c => c.nodeId && scrive(studio.s) ? (studio.reveal(c.nodeId), studio.set({ tab: 'content', inspector: true })) : c.do === 'seo' ? go('page') : c.do === 'faq' && !lock && addFaq()} /></div>
    {!lock && <div className="sec"><h3>Domande e risposte</h3><p className="help">Un blocco che le persone leggono e i motori riconoscono. Scrivi le domande vere dei clienti e rispondi nella prima frase.</p><button className="btn" onClick={addFaq}><Plus size={13} />Aggiungi alla pagina</button></div>}
  </>
}

const TYPES: { value: string; label: string }[] = [{ value: '', label: 'Scegli…' }, { value: 'Organization', label: 'Azienda o associazione' }, { value: 'LocalBusiness', label: 'Attività con una sede' }, { value: 'ProfessionalService', label: 'Studio o servizio professionale' }, { value: 'Restaurant', label: 'Ristorante' }, { value: 'Store', label: 'Negozio' }, { value: 'Person', label: 'Persona, libero professionista' }]
function Ai({ lock, go }: { lock: boolean; go: (t: Tab) => void }) {
  const { doc, hosting } = useStudio(), site = doc!.site, e = site.entity ?? {}, l = siteChecks(doc!)
  const put = (x: Partial<Entity>, k: string) => { const n = { ...e, ...x }; for (const [q, v] of Object.entries(n)) if (!v || (Array.isArray(v) && !v.length)) delete (n as any)[q]; studio.run([{ op: 'site.update', site: { entity: Object.keys(n).length ? n : undefined } }], 'ent' + k) }
  const T = (k: keyof Entity, label: string, ph = '', area = false) => <Row label={label} stack><Txt label={label} area={area} placeholder={ph} value={(e[k] as string) ?? ''} onChange={v => put({ [k]: v }, k)} /></Row>, person = e.type === 'Person'
  return <>
    <div className="sec"><p className="help">Come il sito si presenta a ChatGPT, Claude, Gemini e Perplexity (GEO).</p><List l={l} run={c => c.do === 'domain' ? !lock && studio.s.role === 'full' && openSettings('site') : document.getElementById(`geo-${c.do}`)?.scrollIntoView({ behavior: 'smooth' })} /></div>
    {!lock && <>
      <div className="sec" id="geo-entity"><h3>Chi c'è dietro al sito</h3>
        <Row label="Che cosa siete" stack><Sel label="Che cosa siete" value={e.type ?? ''} onChange={type => put({ type: (type || undefined) as Entity['type'] }, 't')} options={TYPES} /></Row>
        {e.type && <>{T('name', person ? 'Nome e cognome' : 'Nome', site.name)}{T('description', 'In due frasi', 'Cosa fate, per chi, dove', true)}
          <Row label={person ? 'Foto' : 'Logo'} stack><FilePick intera={!person} kind="image" value={e.logo ?? ''} onPick={logo => put({ logo }, 'l')} /></Row>
          {T('email', 'Email')}{T('phone', 'Telefono', '+39 …')}
          {!person && <>{T('street', 'Via e numero')}<div className="two">{T('zip', 'CAP')}{T('city', 'Città')}</div><div className="two">{T('region', 'Provincia')}{T('country', 'Paese', 'IT')}</div>{T('founded', 'Anno di nascita', '2019')}</>}
          <Row label="Profili ufficiali" stack help="Uno per riga: Instagram, LinkedIn, Google Maps, Behance."><Profiles v={e.sameAs ?? []} on={sameAs => put({ sameAs }, 's')} /></Row>
          <p className="help">Compila solo ciò che è vero e visibile nel sito.</p></>}</div>
      <div className="sec" id="geo-bots"><h3>Chi può leggere il sito</h3>{BOTS.map(b => { const on = site.bots?.[b.key] !== false; return <div className="bot" key={b.key}><div><strong>{b.name}</strong><Switch label={b.name} on={on} onChange={v => { const n: Bots = { ...site.bots }; if (v) delete n[b.key]; else n[b.key] = false; studio.run([{ op: 'site.update', site: { bots: Object.keys(n).length ? n : undefined } }]) }} /></div><p className="help">{b.hint}</p><p className="mono">{b.list.join(', ')}</p></div> })}
        <p className="help">robots.txt è una richiesta: i robot seri la rispettano, gli altri no.{hosting === 'cloudflare' && ' Cloudflare ha regole sue per i robot AI, che valgono prima di queste: controllale in Security, Settings.'}</p>
        <p className="help">Le risposte AI di Google (AI Overviews, AI Mode) si comandano a parte, da Search Console.</p></div></>}
    <Llms go={go} />
  </>
}
function Profiles({ v, on }: { v: string[]; on: (v: string[]) => void }) {
  const [add, setAdd] = useState(''), ok = /^https?:\/\/\S+\.\S+/.test(add.trim())
  return <div className="list">{v.map((u, i) => <div className="made" key={u}><span className="mono grow1">{u.replace(/^https?:\/\/(www\.)?/, '')}</span><button className="ic" aria-label={`Togli ${u}`} onClick={() => on(v.filter((_, k) => k !== i))}><X size={13} /></button></div>)}
    <form className="inline" onSubmit={e => { e.preventDefault(); if (ok && !v.includes(add.trim())) { on([...v, add.trim()]); setAdd('') } }}><input aria-label="Nuovo profilo" placeholder="https://…" value={add} onChange={e => setAdd(e.target.value)} /><button className="btn" disabled={!ok}>Aggiungi</button></form></div>
}
function Llms({ go }: { go: (t: Tab) => void }) {
  const { doc, schema } = useStudio(), t = useMemo(() => llmsTxt(doc!, schema), [doc, schema])
  return <div className="sec"><h3>llms.txt</h3><p className="help">Una guida al sito in testo semplice, sempre aggiornata, su /llms.txt. La versione con tutti i testi è su /llms-full.txt. Google dice di non usarla; può servire ad altri strumenti e agli agenti.</p><details><summary>Vedi il file</summary><pre className="wrap">{t}</pre></details><Out t={t} name="llms.txt" /><button className="mini" onClick={() => go('files')}>Vedi sitemap e robots.txt</button></div>
}
function Out({ t, name }: { t: string; name: string }) {
  const site = useStudio().doc!.site.url.replace(/\/+$/, '')
  return <div className="btns"><button className="btn" onClick={() => copy(t)}><Copy size={13} />Copia</button>{!studio.api.demo && <a className="btn" href={`${site}/${name}`} target="_blank" rel="noreferrer"><ExternalLink size={13} />Apri online</a>}</div>
}

function Files({ lock }: { lock: boolean }) {
  const { doc, schema } = useStudio(), l = useMemo(() => sitemapEntries(doc!, schema), [doc, schema]), many = publicLangs(doc!).length > 1, groups = [...new Set(l.map(e => e.lang))], [path, setPath] = useState(''), dis = doc!.site.disallow ?? [], out = doc!.pages.filter(p => !p.kind && (p.seo.noindex || p.seo.nositemap)), robots = robotsTxt(doc!)
  const set = (d: string[]) => studio.run([{ op: 'site.update', site: { disallow: d.length ? d : undefined } }])
  return <>
    <div className="sec"><h3>sitemap.xml</h3><p className="help">{doc!.site.closed ? 'Il sito è in manutenzione: la sitemap è vuota.' : `${l.length} indirizzi. Si aggiorna da sola a ogni pubblicazione, con la data dell'ultima modifica${many ? ' e le altre lingue' : ''}.`}</p>
      {groups.map(g => <details key={g} open={groups.length === 1}><summary>{many ? langName(g) : 'Indirizzi'} <small>{l.filter(e => e.lang === g).length}</small></summary><ul className="urls">{l.filter(e => e.lang === g).map(e => <li key={e.url}><button onClick={() => { studio.set({ locale: e.lang === doc!.site.lang ? '' : e.lang }); e.item ? studio.showItem(e.item.collection.id, e.item.item.id) : studio.open({ kind: 'page', id: e.id }) }}>{e.path}</button></li>)}</ul></details>)}
      {out.length > 0 && <p className="help">Fuori: {out.map(p => p.title).join(', ')}.</p>}
      {!studio.api.demo && <div className="btns"><a className="btn" href={`${doc!.site.url.replace(/\/+$/, '')}/sitemap.xml`} target="_blank" rel="noreferrer"><ExternalLink size={13} />Apri online</a></div>}
      <p className="help">Dopo la prima pubblicazione inseriscila in Google Search Console e Bing Webmaster Tools.</p></div>
    <div className="sec"><h3>robots.txt</h3><pre>{robots}</pre>
      {!lock && <><Row label="Percorsi vietati a tutti" stack help="Per togliere una pagina da Google usa invece Nascondi ai motori di ricerca."><div className="list">{dis.map(d => <div className="made" key={d}><span className="mono grow1">{d}</span><button className="ic" aria-label={`Togli ${d}`} onClick={() => set(dis.filter(x => x !== d))}><X size={13} /></button></div>)}
        <form className="inline" onSubmit={e => { e.preventDefault(); const p = path.trim().replace(/^(?!\/)/, '/'); if (/^\/\S+$/.test(p) && !dis.includes(p) && set([...dis, p])) setPath('') }}><input aria-label="Nuovo percorso" placeholder="/area-riservata" value={path} onChange={e => setPath(e.target.value)} /><button className="btn" disabled={!path.trim() || /\s/.test(path.trim())}>Aggiungi</button></form></div></Row></>}
      <Out t={robots} name="robots.txt" /></div>
  </>
}
