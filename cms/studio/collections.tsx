import { minuscolo } from '../core/lingua.ts'
import { Fragment, useEffect, useRef, useState, type ReactNode } from 'react'
import { ArrowLeft, ArrowUp, ChevronLeft, ChevronRight, ClipboardList, Copy, Database, Eye, FileText, Heading2, Heading3, Image as ImageIcon, Link2, List as ListIcon, ListOrdered, Plus, Quote, Trash2, Upload, type LucideIcon } from 'lucide-react'
import type { CField, CItem, Collection, Field } from '../core/types.ts'
import { eSegnaposto, FIELD_TYPES, fieldKey, itemUrl, mancano, nomeDaFile, PRESETS, suggeriti, templateOf } from '../core/collections.ts'
import { templatePage } from '../core/starters.ts'
import { cleanSlug, uid, type Op } from '../core/ops.ts'
import { blankLike, moveEntry, removeEntry, writeOps } from '../core/entries.ts'
import { conFoto, copertina, elenchi, titolo, voce, type Elenco } from '../core/elenchi.ts'
import { Colors, FieldInput, FilePick, Focus, Gallery, Row, Sel, Switch, thumb, Txt, Words } from './fields.tsx'
import { AltQui } from './alt.tsx'
import { PasteBox } from './paste.tsx'
import { Grip, useDrag } from './drag.tsx'
import { copyItem } from './common.ts'
import { cura, studio, useStudio } from './state.ts'
import { aperta, chiaveDi } from './vicine.ts'

const asField = (f: CField): Field => f.type === 'body' || f.type === 'rich' ? { type: 'textarea', label: f.label } : f.type === 'date' ? { type: 'text', label: f.label } : { type: f.type, label: f.label } as Field
export function createCollection(name: string, singular: string, slug: string, fields: CField[]) {
  const doc = studio.s.doc!, c: Collection = { id: uid('k'), name, singular, slug: cleanSlug(slug), fields: structuredClone(fields), items: [] }
  if (!studio.run([{ op: 'collection.create', collection: c, page: templatePage(doc, c) }])) return false
  studio.openItem(c.id); return true
}
/** A sinistra solo le collezioni. Quella scelta, con le sue voci e i suoi campi, è nella colonna di destra. */
export function Collections() {
  const { doc, coll, lock, schema } = useStudio(), { c, e, sparsi } = aperta(doc!, schema, coll?.id), list = doc!.collections ?? [], doppio = (x: Elenco) => sparsi.some(y => y !== x && y.label === x.label)
  return <section className="settings coll" aria-label="Collezioni"><nav><h2>Collezioni</h2>{list.map(x => <button key={x.id} aria-current={x === c || undefined} onClick={() => studio.openItem(x.id)}><Database size={15} /><span>{x.name}</span><small>{x.items.length}</small></button>)}{!lock && <button aria-current={(!c && !e) || undefined} onClick={() => studio.openItem('nuova')}><Plus size={15} />Nuova</button>}
    {sparsi.length > 0 && <><h2>Nelle pagine</h2>{sparsi.map(x => <button key={chiaveDi(x)} aria-current={x === e || undefined} title={`${x.label}, in ${x.dove}`} onClick={() => studio.openItem(chiaveDi(x))}><ListIcon size={15} /><span>{x.label}{doppio(x) && `, ${x.dove}`}</span><small>{x.items.length}</small></button>)}</>}</nav></section>
}
export function NewCollection() {
  const [n, setN] = useState<{ name: string; singular: string; slug: string; fields: CField[] } | null>(null)
  if (!n) return <><h3 className="big">Nuova collezione</h3><div className="sec"><p className="help">Una collezione è un elenco di voci con gli stessi campi. Ogni voce ha la sua pagina, disegnata una volta sola.</p><div className="roles">{PRESETS.map(p => <button key={p.slug} onClick={() => setN(structuredClone(p))}><Database size={16} /><span><strong>{p.name}</strong><small>{p.hint}: {p.fields.map(f => minuscolo(f.label)).join(', ')}</small></span></button>)}</div></div></>
  return <><h3 className="big">Nuova collezione</h3><form className="sec form" onSubmit={e => { e.preventDefault(); createCollection(n.name.trim(), n.singular.trim() || n.name.trim(), n.slug, n.fields) }}>
    <label><span className="lab">Nome</span><input autoFocus required maxLength={80} value={n.name} onChange={e => setN({ ...n, name: e.target.value })} /></label><label><span className="lab">Una voce si chiama</span><input required maxLength={80} value={n.singular} onChange={e => setN({ ...n, singular: e.target.value })} /></label>
    <label><span className="lab">Indirizzo</span><input required value={n.slug} onChange={e => setN({ ...n, slug: e.target.value })} /></label><p className="url">{studio.s.doc!.site.url.replace(/^https?:\/\/|\/$/g, '')}{cleanSlug(n.slug)}/<b>nome-della-voce</b></p>
    <div className="btns"><button type="button" className="btn" onClick={() => setN(null)}>Indietro</button><button className="btn pri" disabled={!n.name.trim() || cleanSlug(n.slug) === '/'}>Crea</button></div></form></>
}
export const mini = (src: string) => { const a = studio.s.doc!.assets.find(x => x.url === src); return a ? thumb(a) || src : src }
const Vicini = ({ n, at, go }: { n: number; at: number; go: (i: number) => void }) => n > 1 ? <div className="btns"><button className="ic" aria-label="Voce precedente" title="Precedente" disabled={!at} onClick={() => go(at - 1)}><ChevronLeft size={15} /></button><span className="help">{at + 1} di {n}</span><button className="ic" aria-label="Voce successiva" title="Successiva" disabled={at === n - 1} onClick={() => go(at + 1)}><ChevronRight size={15} /></button></div> : null
/** Una riga della scheda: a sinistra il nome, a destra il valore, che si scrive sul posto. Chi gestisce il sito cambia anche il campo, dal nome. */
export function Riga({ label, help, wide, manca, open, onOpen, setup, cur, children }: { /** è ciò che hai cliccato nella pagina */ cur?: boolean; label: string; help?: string; wide?: boolean; manca?: boolean; open?: boolean; onOpen?: () => void; setup?: ReactNode; children: ReactNode }) {
  const nome = <>{label}{manca && <span className="sr">, da completare</span>}</>
  return <><div className="prop" data-wide={wide || undefined} data-manca={manca || undefined} data-cur={cur || undefined}>{onOpen ? <button className="lab" title="Cambia nome o tipo di questo campo" aria-expanded={!!open} onClick={onOpen}>{nome}</button> : <span className="lab">{nome}</span>}<div className="ctl">{children}{help && <p className="help">{help}</p>}</div></div>{open && <div className="prop-s">{setup}</div>}</>
}
export const vuotoDi = (manca: boolean) => manca ? 'Da completare' : 'Vuoto'
/** Dell'immagine si vede la foto; testo alternativo e ritaglio stanno sotto, a richiesta. */
function Foto({ value, onChange }: { value: any; onChange: (v: any) => void }) {
  const src: string = value?.src ?? '', a = useStudio().doc!.assets.find(x => x.url === src), senza = !!src && !value?.alt && !a?.alt && !a?.deco
  return <><FilePick kind="image" value={src} onPick={src => onChange({ src, alt: '' })} />{src && <details className="more"><summary>{senza ? 'Testo alternativo: manca' : a ? 'Testo alternativo e ritaglio' : 'Testo alternativo'}</summary><div className="stackf"><AltQui src={src} value={value.alt ?? ''} onChange={alt => onChange({ ...value, alt })} /><Focus url={src} /></div></details>}</>
}
/** Dalla scheda si torna all'elenco e si passa da una voce all'altra. */
export interface Qui { su: () => void; go: (voce: string) => void; cur?: string; visti?: string[]; /** Contenuto, Stile, Interazioni */ tabs?: ReactNode }
export function VoceEditor({ e, at, qui }: { e: Elenco; at: number; qui: Qui }) {
  const { doc, schema } = useStudio(), v = e.items[at], altre = e.items.filter((_, i) => i !== at), campi = Object.entries(e.field.fields)
  const manca = mancano(campi.map(([key]) => ({ key, label: key })), v, altre)
  return <><div className="coll-h"><button className="mini" onClick={qui.su}><ArrowLeft size={13} />{e.label}</button><Vicini n={e.items.length} at={at} go={i => qui.go(String(i))} /></div>{qui.tabs}
    <div className="coll-e"><h3 className="nome">{titolo(e.field, v, at)}</h3>
      {campi.map(([k, f]) => <Riga key={k} cur={qui.cur === k} label={f.label} help={f.help} manca={manca.includes(k)} wide={f.type === 'list'}><Campo f={f} vuoto={vuotoDi(manca.includes(k))} hints={f.type === 'text' ? suggeriti(altre.map(x => x[k])) : []} value={v[k]} onChange={x => studio.run(writeOps(doc!, schema, [{ id: e.id, path: `${e.path}.${at}.${k}`, value: x }]), `${e.id}${at}${k}`)} /></Riga>)}</div></>
}
/** lungo = nelle altre voci qui c'è un testo di più righe */
export const Campo = ({ f, hints, value, lungo, vuoto, onChange }: { f: Field; hints: string[]; value: any; lungo?: boolean; vuoto: string; onChange: (v: any) => void }) => f.type === 'image' ? <Foto value={value} onChange={onChange} /> : f.type === 'text' && !f.rich ? <Txt label={f.label} placeholder={vuoto} area={lungo || String(value ?? '').length > 60} hints={hints} value={value ?? ''} onChange={onChange} /> : <FieldInput f={f} value={value} onChange={onChange} />
export function ItemEditor({ c, item, qui }: { c: Collection; item: CItem; qui: Qui }) {
  const put = (key: string, v: any) => studio.run([{ op: 'item.update', collection: c.id, id: item.id, values: { [key]: v } }], item.id + key), set = (o: object, k = '') => studio.run([{ op: 'item.update', collection: c.id, id: item.id, ...o }], k && item.id + k), altre = c.items.filter(i => i !== item && !i.draft).map(i => i.values), at = c.items.indexOf(item)
  const via = () => { if (studio.run([{ op: 'item.delete', collection: c.id, id: item.id }])) { qui.su(); studio.toast(`${item.name} eliminato. Per riaverlo premi Annulla in alto.`) } }
  const lock = useStudio().lock, [aperto, setAperto] = useState(''), finti = c.fields.filter(f => eSegnaposto(f, item.values[f.key])), manca = [...mancano(c.fields.map(f => ({ key: f.key, label: f.key })), item.values, altre), ...finti.map(f => f.key)]
  const nuovoCampo = () => { const key = fieldKey('Nuovo campo', c.fields.map(f => f.key)); if (studio.run([{ op: 'collection.update', id: c.id, fields: [...c.fields, { key, label: 'Nuovo campo', type: 'text' }] }])) setAperto(key) }
  const valore = (f: CField) => { const v = item.values[f.key], su = (v: any) => put(f.key, v), vuoto = vuotoDi(manca.includes(f.key))
    if (f.type === 'date') return <input type="date" aria-label={f.label} value={String(v ?? '').slice(0, 10)} onChange={e => su(e.target.value)} />
    if (f.type === 'body') return <BodyInput label={f.label} value={v ?? ''} onChange={su} />
    if (f.type === 'gallery') return <Gallery label={f.label} value={v ?? []} onChange={su} />
    if (f.list === 'words') return <Words label={f.label} value={v ?? ''} hints={suggeriti(altre.map(x => x[f.key]), true)} onChange={su} />
    if (f.list === 'colors') return <Colors label={f.label} value={v ?? ''} onChange={su} />
    return <><Campo f={asField(f)} vuoto={vuoto} lungo={/^(about|descri|testo|intro|bio)/i.test(f.key) || altre.some(x => String(x[f.key] ?? '').length > 60)} hints={f.type === 'text' ? suggeriti(altre.map(x => x[f.key])) : []} value={v} onChange={su} />{f.type === 'rich' && <p className="help">**grassetto**, *corsivo*, [link](https://…). Puoi formattarlo anche nella pagina.</p>}</> }
  const riga = (f: CField) => <Riga key={f.key} cur={qui.cur === f.key} label={f.label} help={f.list || (f.type === 'gallery' && item.values[f.key]?.length) ? undefined : f.help} wide={f.type === 'body' || f.type === 'gallery'} manca={manca.includes(f.key)} open={aperto === f.key} onOpen={lock ? undefined : () => setAperto(aperto === f.key ? '' : f.key)} setup={<CampoSetup c={c} f={f} />}>{valore(f)}</Riga>
  // accanto alla pagina i campi seguono la pagina: le foto, poi i testi nell'ordine in cui si leggono, poi ciò che si vede altrove
  const foto = c.fields.filter(f => f.type === 'image' || f.type === 'gallery' || f.type === 'video'), pagina = (qui.visti ?? []).flatMap(k => c.fields.find(f => f.key === k && !foto.includes(f)) ?? []), gruppi: [string, CField[]][] = [['Immagini', foto], ['Testi della pagina', pagina], [pagina.length ? 'Altri dati' : 'Dati', c.fields.filter(f => !foto.includes(f) && !pagina.includes(f))]]
  const accendi = () => { if (set({ draft: !item.draft })) studio.toast(item.draft ? `Va sul sito quando pubblichi.${finti.length ? ` Restano segnaposto: ${finti.map(f => f.label).join(', ')}.` : ''}` : 'In bozza: sparisce dal sito quando pubblichi.') }
  return <>
    <div className="coll-h"><button className="mini" onClick={qui.su}><ArrowLeft size={13} />{c.name}</button><Vicini n={c.items.length} at={at} go={i => qui.go(c.items[i].id)} /><div className="btns"><button className="ic" title="Duplica" aria-label="Duplica voce" onClick={() => copyItem(c, item)}><Copy size={13} /></button><button className="ic" title="Elimina" aria-label="Elimina voce" onClick={via}><Trash2 size={13} /></button></div></div>{qui.tabs}
    <div className="coll-e"><div className="nome"><Txt label="Nome della voce" placeholder="Senza nome" value={item.name} onChange={name => set({ name, ...(item.draft && item.slug.startsWith(cleanSlug(item.name).slice(1) || 'voce') ? { slug: name } : {}) }, 'n')} /><div className="stato"><span>{item.draft ? 'Bozza' : 'Sul sito'}</span><Switch on={!item.draft} label="Sul sito" onChange={accendi} /></div></div>
      {gruppi.map(([t, l]) => l.length > 0 && <Fragment key={t}><h4 className="prop-h">{t}</h4>{l.map(riga)}</Fragment>)}
      {(item.draft || !lock || cura(studio.s)) && <Riga label="Indirizzo" help={item.draft ? undefined : 'Se lo cambi, quello vecchio reindirizza al nuovo.'}><div className="inline"><Txt label="Indirizzo della voce" commit value={item.slug} onChange={slug => set({ slug })} /><button className="mini" title="Ricava dal nome" onClick={() => set({ slug: item.name })}>Dal nome</button></div></Riga>}
      {!lock && <button className="mini prop-a" title={`Compare in tutte le voci di ${c.name}`} onClick={nuovoCampo}><Plus size={13} />Aggiungi campo</button>}</div>
  </>
}
/** Testo lungo: si scrive in modo semplice, i pulsanti mettono i segni al posto tuo. */
export function BodyInput({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  const ref = useRef<HTMLTextAreaElement>(null), [pic, setPic] = useState(false), [v, setV] = useState<string | null>(null), now = v ?? value
  const write = (t: string, a: number, b: number) => { setV(t); onChange(t); requestAnimationFrame(() => { ref.current?.focus(); ref.current?.setSelectionRange(a, b) }) }
  const line = (mark: string) => { const el = ref.current!, a = now.lastIndexOf('\n', el.selectionStart - 1) + 1, e = now.indexOf('\n', el.selectionEnd), end = e < 0 ? now.length : e, clean = now.slice(a, end).split('\n').map(l => l.replace(/^(#{2,4} |[-•] |\d+[.)] |> )/, '')), old = now.slice(a, end), out = clean.map((l, i) => (mark === '1. ' ? `${i + 1}. ` : mark) + l).join('\n'), t = old === out ? clean.join('\n') : out; write(now.slice(0, a) + t + now.slice(end), a, a + t.length) }
  const wrap = (l: string, r: string) => { const el = ref.current!, a = el.selectionStart, b = el.selectionEnd, t = now.slice(a, b) || 'testo'; write(now.slice(0, a) + l + t + r + now.slice(b), a + l.length, a + l.length + t.length) }
  const T: [string, LucideIcon | string, () => void][] = [['Titolo', Heading2, () => line('## ')], ['Titolo piccolo', Heading3, () => line('### ')], ['Grassetto', 'G', () => wrap('**', '**')], ['Corsivo', 'C', () => wrap('*', '*')], ['Link', Link2, () => wrap('[', '](https://)')], ['Elenco', ListIcon, () => line('- ')], ['Elenco numerato', ListOrdered, () => line('1. ')], ['Citazione', Quote, () => line('> ')], ['Immagine', ImageIcon, () => setPic(!pic)]]
  return <div className="bodyin"><div className="bodyin-t" role="toolbar" aria-label={`Formatta: ${label}`}>{T.map(([l, I, f]) => <button key={l} className="ic" title={l} aria-label={l} onMouseDown={e => e.preventDefault()} onClick={f}>{typeof I === 'string' ? <b style={{ fontStyle: I === 'C' ? 'italic' : undefined }}>{I}</b> : <I size={14} />}</button>)}</div>
    {pic && <div className="card"><FilePick kind="image" value="" onPick={(src, alt) => { if (!src) return; const at = ref.current!.selectionStart, a = now.slice(0, at).replace(/\n*$/, ''), m = `![${(alt || 'Descrivi l\'immagine').replace(/[[\]]/g, '')}](${src})`; setPic(false); write(`${a}${a ? '\n\n' : ''}${m}\n\n${now.slice(at).replace(/^\n+/, '')}`, a.length + 2, a.length + 2 + m.length) }} /></div>}
    <textarea ref={ref} aria-label={label} rows={14} value={now} onFocus={() => setV(value)} onBlur={() => setV(null)} onChange={e => { setV(e.target.value); onChange(e.target.value) }} /></div>
}
function CampoSetup({ c, f }: { c: Collection; f: CField }) {
  const [gone, setGone] = useState(false), i = c.fields.indexOf(f), put = (fields: CField[]) => studio.run([{ op: 'collection.update', id: c.id, fields }])
  return <div><div className="fld"><Txt label="Nome del campo" commit value={f.label} onChange={label => put(c.fields.map(x => x === f ? { ...f, label } : x))} />
    <Sel label={`Tipo di ${f.label}`} value={f.type} onChange={type => { const used = c.items.some(x => x.values[f.key] !== undefined); if (used) return studio.toast('Il campo contiene già valori: creane uno nuovo del tipo che ti serve.', true); put(c.fields.map(x => x === f ? { ...f, type: type as CField['type'] } : x)) }} options={Object.entries(FIELD_TYPES).map(([value, label]) => ({ value, label }))} />
    <button className="ic" title="Sposta su" aria-label={`Sposta su ${f.label}`} disabled={!i} onClick={() => { const a = [...c.fields]; [a[i], a[i - 1]] = [a[i - 1], a[i]]; put(a) }}><ArrowUp size={13} /></button><button className="ic" title="Elimina il campo" aria-label={`Elimina ${f.label}`} onClick={() => setGone(true)}><Trash2 size={13} /></button></div>
    {gone && <div className="ask"><p>Eliminare {f.label}? Si perde il valore in {c.items.filter(x => x.values[f.key] !== undefined).length} voci. Puoi annullare.</p><div className="btns"><button className="btn" onClick={() => setGone(false)}>Annulla</button><button className="btn pri" onClick={() => put(c.fields.filter(x => x !== f))}>Elimina</button></div></div>}</div>
}
export function Setup({ c }: { c: Collection }) {
  const doc = useStudio().doc!, [ask, setAsk] = useState(false), t = templateOf(doc, c.id), put = (fields: CField[]) => studio.run([{ op: 'collection.update', id: c.id, fields }])
  return <>
    <div className="sec"><h3>Campi</h3><p className="help">Nome e indirizzo ci sono sempre.</p>
      {c.fields.map(f => <CampoSetup key={f.key} c={c} f={f} />)}
      <button className="btn" onClick={() => put([...c.fields, { key: fieldKey('Nuovo campo', c.fields.map(f => f.key)), label: 'Nuovo campo', type: 'text' }])}><Plus size={13} />Aggiungi campo</button></div>
    <div className="sec form"><h3>Impostazioni</h3><Row label="Nome" stack><Txt label="Nome della collezione" commit value={c.name} onChange={name => studio.run([{ op: 'collection.update', id: c.id, name }])} /></Row><Row label="Una voce si chiama" stack><Txt label="Nome di una voce" commit value={c.singular} onChange={singular => studio.run([{ op: 'collection.update', id: c.id, singular }])} /></Row>
      <Row label="Indirizzo" stack help="Se lo cambi, i vecchi indirizzi delle voci reindirizzano ai nuovi."><Txt label="Indirizzo della collezione" commit value={c.slug} onChange={slug => studio.run([{ op: 'collection.update', id: c.id, slug }])} /></Row>
      {t ? <button className="btn" onClick={() => studio.open({ kind: 'page', id: t.id })}><FileText size={13} />Apri la pagina modello</button> : <button className="btn" onClick={() => { const p = templatePage(doc, c); if (studio.run([{ op: 'page.create', page: p }])) studio.open({ kind: 'page', id: p.id }) }}><Plus size={13} />Crea la pagina modello</button>}
      <button className="btn" onClick={() => setAsk(true)}><Trash2 size={13} />Elimina collezione</button>{ask && <div className="ask"><p>Eliminare {c.name}, {c.items.length} voci e la pagina modello? Puoi annullare.</p><div className="btns"><button className="btn" onClick={() => setAsk(false)}>Annulla</button><button className="btn pri" onClick={() => { if (studio.run([{ op: 'collection.delete', id: c.id }])) { studio.set({ coll: null }); if (!studio.page) studio.open({ kind: 'page', id: studio.s.doc!.pages[0].id }) } }}>Elimina tutto</button></div></div>}</div>
  </>
}
