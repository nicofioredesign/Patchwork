import { ArrowDown, ArrowUp, AtSign, Mail, MapPin, Phone, Plus, Trash2 } from 'lucide-react'
import type { Contact } from '../core/types.ts'
import { contactHref, KINDS, SOCIAL, strayContacts, type Kind } from '../core/contacts.ts'
import { collectLinks, uid } from '../core/ops.ts'
import { Destra, Riga } from './destra.tsx'
import { Row, Sel, Txt } from './fields.tsx'
import { studio, useStudio } from './state.ts'

const social = (k: Kind) => SOCIAL.includes(k) || k === 'link', breve = (v: string) => v.replace(/^https?:\/\/(www\.)?/, '').replace(/\n/g, ', '), chiudi = () => studio.scegli(null)
const icona = (k: Kind) => /mail/.test(k) ? <Mail size={14} /> : /phone|tel|whats/.test(k) ? <Phone size={14} /> : /addr|maps/.test(k) ? <MapPin size={14} /> : <AtSign size={14} />
/** A sinistra i contatti del sito, a destra quello scelto: valore, nome e i link che lo usano. Ogni link segue questo elenco. */
export function Contacts() {
  const { doc: d, scelta } = useStudio(), doc = d!, list = doc.contacts ?? [], links = collectLinks(doc), stray = strayContacts(doc, links)
  const put = (c: Contact, p: Partial<Contact>) => studio.run([{ op: 'contact.set', contact: { ...c, ...p } }])
  // già scritti nei link del sito ma non ancora collegati: compaiono come gli altri, e si collegano al primo cambio o tutti insieme
  const link = (s: (typeof stray)[number]) => ({ op: 'contact.set' as const, contact: { ...s.contact, id: list.find(c => c.kind === s.contact.kind && contactHref(c) === contactHref({ id: '', ...s.contact }))?.id ?? uid('k') }, hrefs: s.hrefs })
  const bring = () => { if (studio.run(stray.map(link))) studio.toast(stray.length === 1 ? 'Un contatto importato, con i suoi link.' : `${stray.length} contatti importati, con i loro link.`) }
  const usi = (c: Contact) => links.filter(l => l.href === `contact:${c.id}`), c = list.find(x => x.id === scelta), s = stray.find(x => 'sito:' + x.hrefs[0] === scelta), u = c ? usi(c) : [], pari = c ? list.filter(x => social(x.kind) === social(c.kind)) : [], i = c ? pari.indexOf(c) : -1, sposta = (to: number) => studio.run([{ op: 'contact.move', id: c!.id, index: list.indexOf(pari[to]) }])
  const group = (title: string, id: string, mine: (k: Kind) => boolean) => <><h3 className="pgs-h">{title}<button className="ic" title={`Aggiungi: ${title}`} aria-label={`Aggiungi: ${title}`} onClick={() => studio.scegli(id)}><Plus size={14} /></button></h3><div className="rows">
    {list.filter(x => mine(x.kind)).map(x => { const n = usi(x).length; return <Riga key={x.id} id={x.id} icona={icona(x.kind)} nome={x.label || KINDS[x.kind].label} sotto={breve(x.value) || 'Da scrivere'} fine={n ? <em className="tag">{n === 1 ? '1 link' : `${n} link`}</em> : undefined} /> })}
    {stray.filter(x => mine(x.contact.kind)).map(x => <Riga key={x.hrefs[0]} id={'sito:' + x.hrefs[0]} icona={icona(x.contact.kind)} nome={KINDS[x.contact.kind].label} sotto={breve(x.contact.value)} fine={<em className="tag">dal sito</em>} />)}
    {!list.some(x => mine(x.kind)) && !stray.some(x => mine(x.contact.kind)) && <p className="help pgs-n">Ancora nessuno.</p>}</div></>
  const nuovi = (mine: (k: Kind) => boolean) => (Object.keys(KINDS) as Kind[]).filter(k => mine(k) && (!SOCIAL.includes(k) || ![...list, ...stray.map(x => x.contact)].some(x => x.kind === k)))
  return <>
    <div className="sec"><p className="help">Li scrivi una volta sola: cambiano in tutti i link e nei testi delle pagine.</p>
      {stray.length > 0 && <button className="btn pri" onClick={bring}>Importa dal sito</button>}</div>
    {group('Recapiti', 'nuovo', k => !social(k))}{group('Social', 'nuovo-social', social)}
    {(scelta === 'nuovo' || scelta === 'nuovo-social') && <Destra id={scelta} titolo={scelta === 'nuovo' ? 'Nuovo recapito' : 'Nuovo social'} chiudi={chiudi}><div className="sec"><p className="help">Che cosa vuoi aggiungere?</p><div className="chips">{nuovi(scelta === 'nuovo' ? k => !social(k) : social).map(k => <button key={k} onClick={() => { const id = uid('k'); if (studio.run([{ op: 'contact.set', contact: { id, kind: k, value: '' } }])) studio.scegli(id) }}>{KINDS[k].label}</button>)}</div></div></Destra>}
    {s && <Destra id={scelta!} titolo={KINDS[s.contact.kind].label} sotto="Dal sito" chiudi={chiudi}><div className="sec"><Row label="Valore" stack><Txt label={KINDS[s.contact.kind].label} commit value={s.contact.value} onChange={v => { const o = link(s); if (studio.run([o, { op: 'contact.set', contact: { ...o.contact, value: v.trim() } }])) studio.scegli(o.contact.id) }} /></Row><p className="help">È scritto nei link del sito. Collegandolo lo cambi da qui, in tutti i punti insieme.</p><button className="btn pri" onClick={() => { const o = link(s); if (studio.run([o])) studio.scegli(o.contact.id) }}>Collega</button></div></Destra>}
    {c && <Destra id={c.id} titolo={c.label || KINDS[c.kind].label} sotto={social(c.kind) ? 'Social' : 'Recapito'} chiudi={chiudi}>
      <div className="sec"><Row label="Valore" stack><Txt label={c.label || KINDS[c.kind].label} commit value={c.value} placeholder={KINDS[c.kind].hint} onChange={v => put(c, { value: v.trim() })} /></Row>{c.value && !contactHref(c) ? <p className="help">Non sembra completo. Esempio: {KINDS[c.kind].hint}</p> : null}
        <Row label="Nome" stack><Txt label="Nome del contatto" commit value={c.label ?? ''} placeholder={KINDS[c.kind].label} onChange={label => put(c, { label: label.trim() || undefined })} /></Row>
        <Row label="Tipo" stack><Sel label="Tipo di contatto" value={c.kind} onChange={v => put(c, { kind: v as Kind })} options={Object.entries(KINDS).map(([value, k]) => ({ value, label: k.label }))} /></Row></div>
      <div className="sec"><h3>Dove si usa</h3>{u.length ? u.map((x, j) => <button className="use" key={j} onClick={() => { studio.reveal(x.nodeId); studio.set({ tab: 'content', inspector: true }) }}>{x.label}<small>{x.owner.kind === 'page' ? doc.pages.find(p => p.id === x.owner.id)?.title : `Componente ${doc.components.find(y => y.id === x.owner.id)?.name}`}</small></button>) : <p className="help">Nessun link lo usa. In un link scegli Contatto del sito.</p>}</div>
      <div className="sec"><div className="btns"><button className="btn sq" title="Sposta su" aria-label="Sposta su" disabled={i <= 0} onClick={() => sposta(i - 1)}><ArrowUp size={13} /></button><button className="btn sq" title="Sposta giù" aria-label="Sposta giù" disabled={i === pari.length - 1} onClick={() => sposta(i + 1)}><ArrowDown size={13} /></button><button className="btn" onClick={() => { studio.run([{ op: 'contact.delete', id: c.id }]); chiudi() }}><Trash2 size={13} />Elimina</button></div>{u.length > 0 && <p className="help">Eliminandolo, i link che lo usano conservano l&apos;indirizzo.</p>}</div></Destra>}
  </>
}
