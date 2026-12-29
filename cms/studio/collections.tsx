import { useRef, useState } from 'react'
import { ArrowDown, ArrowLeft, ArrowUp, Copy, Database, Eye, FileText, Heading2, Heading3, Image as ImageIcon, Link2, List, ListOrdered, Plus, Quote, Trash2, type LucideIcon } from 'lucide-react'
import type { CField, CItem, Collection, Field } from '../core/types.ts'
import { FIELD_TYPES, fieldKey, itemUrl, PRESETS, templateOf } from '../core/collections.ts'
import { templatePage } from '../core/starters.ts'
import { cleanSlug, uid } from '../core/ops.ts'
import { Check, FieldInput, FilePick, Row, Sel, Txt } from './fields.tsx'
import { addItem } from './common.ts'
import { studio, useStudio } from './state.ts'

const asField = (f: CField): Field => f.type === 'body' || f.type === 'rich' ? { type: 'textarea', label: f.label } : f.type === 'date' ? { type: 'text', label: f.label } : { type: f.type, label: f.label } as Field
export function createCollection(name: string, singular: string, slug: string, fields: CField[]) {
  const doc = studio.s.doc!, c: Collection = { id: uid('k'), name, singular, slug: cleanSlug(slug), fields: structuredClone(fields), items: [] }
  if (!studio.run([{ op: 'collection.create', collection: c, page: templatePage(doc, c) }])) return false
  studio.set({ panel: 'collections', coll: { id: c.id } }); return true
}
export function Collections() {
  const { doc, coll, lock } = useStudio(), list = doc!.collections ?? [], c = list.find(x => x.id === coll?.id) ?? (coll?.id === 'nuova' ? undefined : list[0]), item = c?.items.find(i => i.id === coll?.item), [tab, setTab] = useState<'items' | 'fields'>('items')
  return <section className="settings coll" aria-label="Collezioni"><nav><h2>Collezioni</h2>{list.map(x => <button key={x.id} aria-current={x === c || undefined} onClick={() => { studio.set({ coll: { id: x.id } }); setTab('items') }}><Database size={15} /><span>{x.name}</span><small>{x.items.length}</small></button>)}{!lock && <button aria-current={!c || undefined} onClick={() => studio.set({ coll: { id: 'nuova' } })}><Plus size={15} />Nuova</button>}</nav>
    <div className="scroll">{!c ? lock ? <div className="sec"><p>Non ci sono ancora collezioni.</p></div> : <NewCollection /> : item ? <ItemEditor key={item.id} c={c} item={item} /> : <>
      <div className="coll-h"><h3 className="big">{c.name}</h3>{!lock && <div className="seg" role="group" aria-label="Sezione">{([['items', 'Voci'], ['fields', 'Campi e impostazioni']] as const).map(([t, l]) => <button key={t} aria-pressed={tab === t} onClick={() => setTab(t)}>{l}</button>)}</div>}</div>
      {tab === 'items' || lock ? <Items c={c} /> : <Setup key={c.id} c={c} />}</>}</div></section>
}
function NewCollection() {
  const [n, setN] = useState<{ name: string; singular: string; slug: string; fields: CField[] } | null>(null)
  if (!n) return <><h3 className="big">Nuova collezione</h3><div className="sec"><p className="help">Una collezione è un elenco di voci con gli stessi campi. Ogni voce ha la sua pagina, disegnata una volta sola.</p><div className="roles">{PRESETS.map(p => <button key={p.slug} onClick={() => setN(structuredClone(p))}><Database size={16} /><span><strong>{p.name}</strong><small>{p.hint}: {p.fields.map(f => f.label.toLowerCase()).join(', ')}</small></span></button>)}</div></div></>
  return <><h3 className="big">Nuova collezione</h3><form className="sec form" onSubmit={e => { e.preventDefault(); createCollection(n.name.trim(), n.singular.trim() || n.name.trim(), n.slug, n.fields) }}>
    <label><span className="lab">Nome</span><input autoFocus required maxLength={80} value={n.name} onChange={e => setN({ ...n, name: e.target.value })} /></label><label><span className="lab">Una voce si chiama</span><input required maxLength={80} value={n.singular} onChange={e => setN({ ...n, singular: e.target.value })} /></label>
    <label><span className="lab">Indirizzo</span><input required value={n.slug} onChange={e => setN({ ...n, slug: e.target.value })} /></label><p className="url">{studio.s.doc!.site.url.replace(/^https?:\/\/|\/$/g, '')}{cleanSlug(n.slug)}/<b>nome-della-voce</b></p>
    <div className="btns"><button type="button" className="btn" onClick={() => setN(null)}>Indietro</button><button className="btn pri" disabled={!n.name.trim() || cleanSlug(n.slug) === '/'}>Crea</button></div></form></>
}
function Items({ c }: { c: Collection }) {
  const [q, setQ] = useState(''), l = c.items.filter(i => i.name.toLowerCase().includes(q.trim().toLowerCase())), cover = c.fields.find(f => f.type === 'image'), more = c.fields.filter(f => ['date', 'text', 'number'].includes(f.type)).slice(0, 2), all = !q
  return <>
    <div className="coll-t"><input type="search" placeholder={`Cerca in ${c.items.length} voci`} aria-label="Cerca una voce" value={q} onChange={e => setQ(e.target.value)} /><button className="btn pri" onClick={() => addItem(c)}><Plus size={13} />{c.singular}</button></div>
    {l.map(i => { const at = c.items.indexOf(i); return <div className="coll-i" key={i.id}><button className="grow" onClick={() => studio.openItem(c.id, i.id)}>{cover && <span className="coll-c">{i.values[cover.key]?.src ? <img src={i.values[cover.key].src} alt="" /> : <ImageIcon size={14} />}</span>}<span><strong>{i.name}</strong><small>{[more.map(f => { const v = i.values[f.key]; return v && f.type === 'date' ? new Date(`${String(v).slice(0, 10)}T12:00`).toLocaleDateString('it-IT', { day: 'numeric', month: 'short', year: 'numeric' }) : v }).filter(Boolean).join(', ').slice(0, 70) || `/${i.slug}`]}</small></span></button>{i.draft && <span className="tag vuoto">Bozza</span>}
      {all && <><button className="ic" aria-label={`Sposta su ${i.name}`} disabled={!at} onClick={() => studio.run([{ op: 'item.move', collection: c.id, id: i.id, index: at - 1 }])}><ArrowUp size={13} /></button><button className="ic" aria-label={`Sposta giù ${i.name}`} disabled={at === c.items.length - 1} onClick={() => studio.run([{ op: 'item.move', collection: c.id, id: i.id, index: at + 1 }])}><ArrowDown size={13} /></button></>}</div> })}
    {!l.length && <div className="empty"><p>{q ? 'Nessuna voce con questo nome.' : `Ancora nessuna voce. Aggiungi il primo contenuto con "${c.singular}".`}</p></div>}
  </>
}
function ItemEditor({ c, item }: { c: Collection; item: CItem }) {
  const doc = useStudio().doc!, [ask, setAsk] = useState(false), put = (key: string, v: any) => studio.run([{ op: 'item.update', collection: c.id, id: item.id, values: { [key]: v } }], item.id + key), url = itemUrl(doc, c, item), set = (o: object, k = '') => studio.run([{ op: 'item.update', collection: c.id, id: item.id, ...o }], k && item.id + k)
  return <>
    <div className="coll-h"><button className="btn" onClick={() => studio.set({ coll: { id: c.id } })}><ArrowLeft size={13} />{c.name}</button><div className="btns">{url && <button className="btn" onClick={() => studio.showItem(c.id, item.id)}><Eye size={13} />Vedi pagina</button>}<button className="ic" title="Duplica" aria-label="Duplica voce" onClick={() => addItem(c, item)}><Copy size={14} /></button><button className="ic" title="Elimina" aria-label="Elimina voce" onClick={() => setAsk(true)}><Trash2 size={14} /></button></div></div>
    {ask && <div className="sec"><div className="ask"><p>Eliminare {item.name}? Puoi sempre annullare.</p><div className="btns"><button className="btn" onClick={() => setAsk(false)}>Annulla</button><button className="btn pri" onClick={() => { if (studio.run([{ op: 'item.delete', collection: c.id, id: item.id }])) studio.set({ coll: { id: c.id } }) }}>Elimina</button></div></div></div>}
    <div className="sec coll-e"><Row label="Nome" stack><Txt label="Nome della voce" value={item.name} onChange={name => set({ name, ...(item.draft && item.slug.startsWith(cleanSlug(item.name).slice(1) || 'voce') ? { slug: name } : {}) }, 'n')} /></Row>
      <Row label="Indirizzo" stack help={item.draft ? undefined : 'Se lo cambi, quello vecchio reindirizza al nuovo.'}><div className="inline"><Txt label="Indirizzo della voce" commit value={item.slug} onChange={slug => set({ slug })} /><button className="btn" title="Ricava dal nome" onClick={() => set({ slug: item.name })}>Dal nome</button></div></Row>
      <Check label="Bozza: non compare nel sito" value={!!item.draft} onChange={draft => set({ draft })} /></div>
    <div className="sec coll-e">{c.fields.map(f => <Row key={f.key} label={f.label} help={f.help} stack>{f.type === 'date' ? <input type="date" aria-label={f.label} value={String(item.values[f.key] ?? '').slice(0, 10)} onChange={e => put(f.key, e.target.value)} /> : f.type === 'body' ? <BodyInput label={f.label} value={item.values[f.key] ?? ''} onChange={v => put(f.key, v)} /> : <FieldInput f={asField(f)} value={item.values[f.key]} onChange={v => put(f.key, v)} />}{f.type === 'rich' && <p className="help">**grassetto**, *corsivo*, [link](https://…). Puoi formattarlo anche nella pagina.</p>}</Row>)}</div>
  </>
}
/** Testo lungo: si scrive in modo semplice, i pulsanti mettono i segni al posto tuo. */
export function BodyInput({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  const ref = useRef<HTMLTextAreaElement>(null), [pic, setPic] = useState(false), [v, setV] = useState<string | null>(null), now = v ?? value
  const write = (t: string, a: number, b: number) => { setV(t); onChange(t); requestAnimationFrame(() => { ref.current?.focus(); ref.current?.setSelectionRange(a, b) }) }
  const line = (mark: string) => { const el = ref.current!, a = now.lastIndexOf('\n', el.selectionStart - 1) + 1, e = now.indexOf('\n', el.selectionEnd), end = e < 0 ? now.length : e, clean = now.slice(a, end).split('\n').map(l => l.replace(/^(#{2,4} |[-•] |\d+[.)] |> )/, '')), old = now.slice(a, end), out = clean.map((l, i) => (mark === '1. ' ? `${i + 1}. ` : mark) + l).join('\n'), t = old === out ? clean.join('\n') : out; write(now.slice(0, a) + t + now.slice(end), a, a + t.length) }
  const wrap = (l: string, r: string) => { const el = ref.current!, a = el.selectionStart, b = el.selectionEnd, t = now.slice(a, b) || 'testo'; write(now.slice(0, a) + l + t + r + now.slice(b), a + l.length, a + l.length + t.length) }
  const T: [string, LucideIcon | string, () => void][] = [['Titolo', Heading2, () => line('## ')], ['Titolo piccolo', Heading3, () => line('### ')], ['Grassetto', 'G', () => wrap('**', '**')], ['Corsivo', 'C', () => wrap('*', '*')], ['Link', Link2, () => wrap('[', '](https://)')], ['Elenco', List, () => line('- ')], ['Elenco numerato', ListOrdered, () => line('1. ')], ['Citazione', Quote, () => line('> ')], ['Immagine', ImageIcon, () => setPic(!pic)]]
  return <div className="bodyin"><div className="bodyin-t" role="toolbar" aria-label={`Formatta: ${label}`}>{T.map(([l, I, f]) => <button key={l} className="ic" title={l} aria-label={l} onMouseDown={e => e.preventDefault()} onClick={f}>{typeof I === 'string' ? <b style={{ fontStyle: I === 'C' ? 'italic' : undefined }}>{I}</b> : <I size={14} />}</button>)}</div>
    {pic && <div className="card"><FilePick kind="image" value="" onPick={(src, alt) => { if (!src) return; const at = ref.current!.selectionStart, a = now.slice(0, at).replace(/\n*$/, ''), m = `![${(alt || 'Descrivi l\'immagine').replace(/[[\]]/g, '')}](${src})`; setPic(false); write(`${a}${a ? '\n\n' : ''}${m}\n\n${now.slice(at).replace(/^\n+/, '')}`, a.length + 2, a.length + 2 + m.length) }} /></div>}
    <textarea ref={ref} aria-label={label} rows={14} value={now} onFocus={() => setV(value)} onBlur={() => setV(null)} onChange={e => { setV(e.target.value); onChange(e.target.value) }} /></div>
}
function Setup({ c }: { c: Collection }) {
  const doc = useStudio().doc!, [ask, setAsk] = useState(false), t = templateOf(doc, c.id), put = (fields: CField[], k = '') => studio.run([{ op: 'collection.update', id: c.id, fields }], k && c.id + k), [gone, setGone] = useState('')
  return <>
    <div className="sec"><h3>Campi</h3><p className="help">Nome e indirizzo ci sono sempre.</p>
      {c.fields.map((f, i) => <div key={f.key}><div className="fld"><Txt label="Nome del campo" commit value={f.label} onChange={label => put(c.fields.map(x => x === f ? { ...f, label } : x))} />
        <Sel label={`Tipo di ${f.label}`} value={f.type} onChange={type => { const used = c.items.some(x => x.values[f.key] !== undefined); if (used) return studio.toast('Il campo contiene già valori: creane uno nuovo del tipo che ti serve.', true); put(c.fields.map(x => x === f ? { ...f, type: type as CField['type'] } : x)) }} options={Object.entries(FIELD_TYPES).map(([value, label]) => ({ value, label }))} />
        <button className="ic" aria-label={`Sposta su ${f.label}`} disabled={!i} onClick={() => { const a = [...c.fields]; [a[i], a[i - 1]] = [a[i - 1], a[i]]; put(a) }}><ArrowUp size={13} /></button><button className="ic" aria-label={`Elimina ${f.label}`} onClick={() => setGone(f.key)}><Trash2 size={13} /></button></div>
        {gone === f.key && <div className="ask"><p>Eliminare {f.label}? Si perde il valore in {c.items.filter(x => x.values[f.key] !== undefined).length} voci. Puoi annullare.</p><div className="btns"><button className="btn" onClick={() => setGone('')}>Annulla</button><button className="btn pri" onClick={() => { put(c.fields.filter(x => x !== f)); setGone('') }}>Elimina</button></div></div>}</div>)}
      <button className="btn" onClick={() => put([...c.fields, { key: fieldKey('Nuovo campo', c.fields.map(f => f.key)), label: 'Nuovo campo', type: 'text' }])}><Plus size={13} />Aggiungi campo</button></div>
    <div className="sec form"><h3>Impostazioni</h3><Row label="Nome" stack><Txt label="Nome della collezione" commit value={c.name} onChange={name => studio.run([{ op: 'collection.update', id: c.id, name }])} /></Row><Row label="Una voce si chiama" stack><Txt label="Nome di una voce" commit value={c.singular} onChange={singular => studio.run([{ op: 'collection.update', id: c.id, singular }])} /></Row>
      <Row label="Indirizzo" stack help="Se lo cambi, i vecchi indirizzi delle voci reindirizzano ai nuovi."><Txt label="Indirizzo della collezione" commit value={c.slug} onChange={slug => studio.run([{ op: 'collection.update', id: c.id, slug }])} /></Row>
      {t ? <button className="btn" onClick={() => studio.open({ kind: 'page', id: t.id })}><FileText size={13} />Apri la pagina modello</button> : <button className="btn" onClick={() => { const p = templatePage(doc, c); if (studio.run([{ op: 'page.create', page: p }])) studio.open({ kind: 'page', id: p.id }) }}><Plus size={13} />Crea la pagina modello</button>}
      <button className="btn" onClick={() => setAsk(true)}><Trash2 size={13} />Elimina collezione</button>{ask && <div className="ask"><p>Eliminare {c.name}, {c.items.length} voci e la pagina modello? Puoi annullare.</p><div className="btns"><button className="btn" onClick={() => setAsk(false)}>Annulla</button><button className="btn pri" onClick={() => { if (studio.run([{ op: 'collection.delete', id: c.id }])) { studio.set({ coll: null }); if (!studio.page) studio.open({ kind: 'page', id: studio.s.doc!.pages[0].id }) } }}>Elimina tutto</button></div></div>}</div>
  </>
}
