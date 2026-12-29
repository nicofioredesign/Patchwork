import { useState } from 'react'
import { ExternalLink, Plus, X } from 'lucide-react'
import { EVENTS, type CmsDoc, type CmsPage, type Track } from '../core/types.ts'
import { canChange, IDS, readId, tracks } from '../core/track.ts'
import { addEntry, entryOf } from '../core/entries.ts'
import { find, uid } from '../core/ops.ts'
import { itemUrl } from '../core/collections.ts'
import { pageOptions } from '../core/pages.ts'
import { Check, Row, Sel, Txt } from './fields.tsx'
import { studio, useStudio } from './state.ts'

const put = (p: Partial<Track>) => { const t = { ...studio.s.doc!.site.track, ...p }; for (const k of Object.keys(t) as (keyof Track)[]) if (t[k] === '' || t[k] === undefined) delete t[k]; return studio.run([{ op: 'site.update', site: { track: t } }], 'track' + Object.keys(p)) }
const out = (href: string, label: string) => <a className="btn" href={href} target="_blank" rel="noopener noreferrer">{label}<ExternalLink size={12} /></a>
const origin = (doc: CmsDoc) => /^https:\/\//.test(doc.site.url) && !/\/\/(www\.)?example\.com/.test(doc.site.url) ? doc.site.url.replace(/\/$/, '') : ''

/** Un link per cambiare idea, in fondo a ogni pagina: nel piè di pagina se riesce a trovarlo. */
function addCookieLink() {
  const { doc: d, schema } = studio.s, doc = d!, last = doc.pages.find(p => p.slug === '/')!.root.children?.at(-1), root = last?.type === 'component' ? doc.components.find(c => c.id === last.props.ref)?.root : last; if (!root) return
  const b = schema.blocks.find(x => x.type === root.type)
  if (b?.container) return void studio.run([{ op: 'node.insert', parentId: root.id, node: { id: uid(), type: 'link', props: { text: 'Cookie', link: { href: '#cookie' } } } }])
  for (const [k, f] of Object.entries(b?.fields ?? {})) if (f.type === 'list') { const link = Object.entries(f.fields).find(([, x]) => x.type === 'link')?.[0], text = Object.entries(f.fields).find(([, x]) => x.type === 'text')?.[0], e = entryOf(doc, schema, root.id, null, `${k}.0`); if (link && text && e && find(doc, root.id)) return void studio.run(addEntry(doc, schema, { ...e, index: -1 }, { [text]: 'Cookie', [link]: { href: '#cookie' } }).ops) }
  studio.toast('Non trovo un piè di pagina modificabile: aggiungi un link con destinazione #cookie dove preferisci.', true)
}

export function TrackSettings() {
  const { doc: d } = useStudio(), doc = d!, t = doc.site.track ?? {}, [err, setErr] = useState<Record<string, string>>({}), base = origin(doc), on = tracks(t)
  const set = (k: (typeof IDS)[number]['key'], v: string) => { const id = readId(k, v); setErr({ ...err, [k]: id === null ? 'Non trovo il codice in quello che hai incollato.' : '' }); if (id !== null) put({ [k]: id }) }
  const row = (k: (typeof IDS)[number]['key'], help?: React.ReactNode) => { const x = IDS.find(i => i.key === k)!, v = t[k] ?? ''; return <Row key={k} label={x.name} stack><div className="inline"><Txt key={v} label={x.name} commit value={v} placeholder={x.hint} onChange={s => set(k, s)} />{v ? <button className="ic" aria-label={`Togli ${x.name}`} onClick={() => put({ [k]: '' })}><X size={14} /></button> : <a className="btn" href={x.where} target="_blank" rel="noopener noreferrer">Dove lo trovo</a>}</div>{err[k] ? <p className="help bad" role="alert">{err[k]}</p> : help && <p className="help">{help}</p>}</Row> }
  return <>
    <div className="sec form"><h3>Farsi trovare su Google</h3>
      {row('google', t.google ? 'Il tag è in ogni pagina. Pubblica, poi premi Verifica in Search Console.' : 'In Search Console scegli "Prefisso URL", poi "Tag HTML", e incollalo qui.')}
      {t.google && (base ? <div className="btns">{out(`https://search.google.com/search-console?resource_id=${encodeURIComponent(base + '/')}`, 'Apri Search Console')}{out(`https://search.google.com/search-console/sitemaps?resource_id=${encodeURIComponent(base + '/')}`, 'Invia la sitemap')}</div> : <p className="help">Scrivi il dominio in Sito per avere i collegamenti diretti.</p>)}</div>
    <div className="sec form"><h3>Statistiche e Pixel</h3><p className="help">Incolla il codice o tutto lo script: resta solo l'identificativo.</p>{row('ga')}{row('pixel')}{row('gtm', t.gtm && (t.ga || t.pixel) ? 'Se Analytics o il Pixel sono già dentro Tag Manager, toglili da qui: conterebbero due volte.' : undefined)}
      <details className="more" open={!!(t.ads || t.tiktok || t.meta)}><summary>Altri servizi</summary>{row('ads')}{row('meta', 'Serve a Meta per sapere che il dominio è tuo.')}{row('tiktok')}</details></div>
    {on && <div className="sec form"><h3>Consenso</h3><Check label="Chiedi il consenso prima di caricarli" value={t.consent !== false} onChange={v => put({ consent: v ? undefined : false })} />
      {t.consent === false ? <p className="help bad">Google e i Pixel partono subito per tutti. Va bene solo se il consenso lo chiede già un altro servizio, come iubenda: in Italia e nell'Unione Europea serve prima di caricarli.</p> : <>
        <p className="help">Finché chi visita non accetta non parte nessuna richiesta. La scelta vale sei mesi.</p>
        <Row label="Testo dell'avviso" stack help="Vuoto = testo pronto, nella lingua della pagina."><Txt label="Testo dell'avviso" area value={t.text ?? ''} onChange={text => put({ text })} /></Row>
        <Row label="Informativa" stack><Sel label="Pagina dell'informativa" value={t.privacy ?? ''} onChange={privacy => put({ privacy })} options={[{ value: '', label: 'Nessuna' }, ...pageOptions(doc).map(({ page: p, depth }) => ({ value: `page:${p.id}`, label: '\u2003'.repeat(depth) + p.title })), ...(t.privacy && !t.privacy.startsWith('page:') ? [{ value: t.privacy, label: t.privacy }] : [])]} /></Row>
        {!t.privacy && <p className="help bad">Collega l'informativa: chi accetta deve poterla leggere.</p>}
        {canChange(doc) ? <p className="help ok">Nel sito c'è il link per cambiare idea.</p> : <><p className="help bad">Manca un link per cambiare idea.</p><button className="btn" onClick={addCookieLink}><Plus size={13} />Aggiungilo al piè di pagina</button></>}</>}
      <p className="help">È uno strumento, non un parere legale: informativa e testi falli controllare a chi segue la privacy.</p></div>}
  </>
}

/** Nel pannello SEO: cosa sa Google di questa pagina, e quale evento segna quando si apre. */
export function PageOnGoogle({ p }: { p: CmsPage }) {
  const { doc: d, rev, publishedRev, lock } = useStudio(), doc = d!, base = origin(doc), ref = studio.itemRef(), path = ref ? itemUrl(doc, ref.collection, ref.item) : p.slug, url = base + (path === '/' ? '/' : path), e = encodeURIComponent(url)
  if (p.utility) return null
  return <div className="sec"><h3>Controlla su Google</h3>
    {!base ? <p className="help">Serve il dominio vero, in Impostazioni, Sito.</p> : p.seo.noindex ? <p className="help">La pagina è nascosta ai motori di ricerca.</p> : <>
      <div className="btns">{out(`https://search.google.com/search-console/inspect?resource_id=${encodeURIComponent(base + '/')}&id=${e}`, 'È indicizzata?')}{out(`https://search.google.com/test/rich-results?url=${e}`, 'Dati strutturati')}{out(`https://pagespeed.web.dev/analysis?url=${e}`, 'Velocità')}{out(`https://www.google.com/search?q=${encodeURIComponent('site:' + url.replace(/^https:\/\//, ''))}`, 'Nei risultati')}</div>
      <p className="help">{rev !== publishedRev ? 'Google vede la versione online, senza le modifiche in bozza. ' : ''}{doc.site.track?.google ? 'Da "È indicizzata?" puoi anche chiedere di aggiornarla.' : 'Per "È indicizzata?" collega prima Search Console, in Impostazioni.'}</p></>}
    {!lock && tracks(doc.site.track) && <Row label="Evento all'apertura" stack help="Lo ricevono Pixel e Analytics. Es. la pagina di ringraziamento dopo un preventivo."><Sel label="Evento all'apertura" value={p.seo.event ?? ''} onChange={v => studio.run([{ op: 'page.update', id: p.id, seo: { event: v as keyof typeof EVENTS } }])} options={[{ value: '', label: 'Solo visita' }, ...Object.entries(EVENTS).map(([value, label]) => ({ value, label }))]} /></Row>}
  </div>
}
