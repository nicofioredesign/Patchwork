import { useState } from 'react'
import { ArrowDown, ArrowUp, ChevronDown, Trash2 } from 'lucide-react'
import type { Contact } from '../core/types.ts'
import { contactHref, KINDS, SOCIAL, strayContacts, type Kind } from '../core/contacts.ts'
import { collectLinks, uid } from '../core/ops.ts'
import { Row, Sel, Txt } from './fields.tsx'
import { studio, useStudio } from './state.ts'

const social = (k: Kind) => SOCIAL.includes(k) || k === 'link'
/** Telefono, email e social: un'etichetta e il suo campo, solo per quelli che il sito ha. Ogni link che li usa segue questo elenco. */
export function Contacts() {
  const { doc } = useStudio(), list = doc!.contacts ?? [], links = collectLinks(doc!), stray = strayContacts(doc!, links), [open, setOpen] = useState('')
  const put = (c: Contact, p: Partial<Contact>) => studio.run([{ op: 'contact.set', contact: { ...c, ...p } }])
  // già scritti nei link del sito ma non ancora collegati: compaiono come gli altri, e si collegano al primo cambio o tutti insieme
  const link = (s: (typeof stray)[number]) => ({ op: 'contact.set' as const, contact: { ...s.contact, id: list.find(c => c.kind === s.contact.kind && contactHref(c) === contactHref({ id: '', ...s.contact }))?.id ?? uid('k') }, hrefs: s.hrefs })
  const bring = () => { if (studio.run(stray.map(link))) studio.toast(stray.length === 1 ? 'Un contatto importato, con i suoi link.' : `${stray.length} contatti importati, con i loro link.`) }
  const help = (c: Contact) => c.value && !contactHref(c) ? <p className="help">Non sembra completo. Esempio: {KINDS[c.kind].hint}</p> : null
  const group = (title: string, mine: (k: Kind) => boolean) => {
    const own = list.filter(c => mine(c.kind)), found = stray.filter(s => mine(s.contact.kind)), kinds = (Object.keys(KINDS) as Kind[]).filter(k => mine(k) && (!SOCIAL.includes(k) || ![...own, ...found.map(s => s.contact)].some(c => c.kind === k)))
    return <div className="sec con"><h3>{title}</h3>
      {own.map((c, i) => { const name = c.label || KINDS[c.kind].label, uses = links.filter(l => l.href === `contact:${c.id}`), on = open === c.id, go = (to: number) => studio.run([{ op: 'contact.move', id: c.id, index: list.indexOf(own[to]) }]); return <div className="con-f" key={c.id}>
        <div className="con-l"><span className="lab">{name}</span><button className="mini" aria-expanded={on} aria-label={`Dettagli di ${name}`} onClick={() => setOpen(on ? '' : c.id)}>{uses.length ? uses.length === 1 ? '1 link' : `${uses.length} link` : 'non usato'}<ChevronDown size={12} /></button></div>
        <Txt label={name} commit value={c.value} placeholder={KINDS[c.kind].hint} onChange={v => put(c, { value: v.trim() })} />{help(c)}
        {on && <div className="con-d">
          <Row label="Tipo"><Sel label="Tipo di contatto" value={c.kind} onChange={v => put(c, { kind: v as Kind })} options={Object.entries(KINDS).map(([value, k]) => ({ value, label: k.label }))} /></Row>
          <Row label="Nome"><Txt label="Nome del contatto" commit value={c.label ?? ''} placeholder={KINDS[c.kind].label} onChange={label => put(c, { label: label.trim() || undefined })} /></Row>
          {uses.map((u, j) => <button className="use" key={j} onClick={() => { studio.reveal(u.nodeId); studio.set({ tab: 'content', inspector: true }) }}>{u.label}<small>{u.owner.kind === 'page' ? doc!.pages.find(p => p.id === u.owner.id)?.title : `Componente ${doc!.components.find(x => x.id === u.owner.id)?.name}`}</small></button>)}
          <div className="btns"><button className="ic" aria-label="Sposta su" disabled={!i} onClick={() => go(i - 1)}><ArrowUp size={13} /></button><button className="ic" aria-label="Sposta giù" disabled={i === own.length - 1} onClick={() => go(i + 1)}><ArrowDown size={13} /></button><button className="mini" title={uses.length ? "I link che lo usano conservano l'indirizzo" : undefined} onClick={() => { studio.run([{ op: 'contact.delete', id: c.id }]); setOpen('') }}><Trash2 size={12} />Elimina</button></div></div>}
      </div> })}
      {found.map(s => { const name = KINDS[s.contact.kind].label; return <div className="con-f" key={s.hrefs[0]}><div className="con-l"><span className="lab">{name}</span><em className="tag">dal sito</em></div><Txt label={name} commit value={s.contact.value} onChange={v => { const o = link(s); studio.run([o, { op: 'contact.set', contact: { ...o.contact, value: v.trim() } }]) }} /></div> })}
      {kinds.length > 0 && <><p className="help">Aggiungi un campo</p><div className="chips">{kinds.map(k => <button key={k} onClick={() => studio.run([{ op: 'contact.set', contact: { id: uid('k'), kind: k, value: '' } }])}>{KINDS[k].label}</button>)}</div></>}
    </div>
  }
  return <>
    <div className="sec"><p className="help">Li scrivi una volta sola: cambiano in tutti i link e nei testi delle pagine.</p>
      {stray.length > 0 && <button className="btn pri" onClick={bring}>Importa dal sito</button>}</div>
    {group('Recapiti', k => !social(k))}{group('Social', social)}
  </>
}
