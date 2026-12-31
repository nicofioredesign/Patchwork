import { minuscolo } from '../core/lingua.ts'
import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react'
import { Activity, Bot, ChevronRight, Copy, Eye, KeyRound, Link2, LogOut, Palette, PenLine, Plus, Search, ShieldCheck, Trash2, UserRound, Users, type LucideIcon } from 'lucide-react'
import { renderSVG } from 'uqr'
import { PERSONE, type Persona } from '../core/guard.ts'
import type { GuestLink, Me } from './adapter.ts'
import { Check, Row, Txt } from './fields.tsx'
import { copy, until } from './common.ts'
import { Assistenti } from './assistenti.tsx'
import { Destra } from './destra.tsx'
import { Lingua } from './lingua.tsx'
import { Email, Google, Passkey, usePorte } from './passkey.tsx'
import { studio, useStudio } from './state.ts'

type Tab = 'people' | 'links' | 'me' | 'ai' | 'log'
const TABS: [Tab, string, LucideIcon, boolean][] = [['people', 'Persone', Users, true], ['links', 'Link temporanei', Link2, true], ['me', 'Il mio accesso', ShieldCheck, false], ['ai', 'Assistenti AI', Bot, false], ['log', 'Attività', Activity, true]]
const ROLES: Record<Persona, [string, string, LucideIcon]> = {
  full: ['Admin', 'Tutto: anche persone, dominio e codici di tracciamento', ShieldCheck], design: ['Design', 'Aspetto, pagine, componenti e contenuti', Palette], content: ['Contenuti', 'Testi, voci, immagini e contatti', PenLine],
  seo: ['SEO', 'Titoli, indirizzi, testi alternativi, Google e AI, statistiche', Search], view: ['Sola visione', 'Guarda la bozza, non cambia nulla', Eye] }
/** Il ruolo e i due permessi che si danno a parte. */
interface Permesso { role: Persona; publish: boolean; testi: boolean }
const detto = (p: { role: Persona; publish?: boolean; testi?: boolean }) => `${ROLES[p.role][0]}${p.testi ? ', anche i testi' : ''}${p.role === 'full' || p.role === 'view' ? '' : p.publish ? ', può pubblicare' : ', non pubblica'}`
const when = (t: string | number) => new Date(t).toLocaleString('it-IT', { dateStyle: 'medium', timeStyle: 'short' })

export function Access() {
  const { role, scelta, sel } = useStudio(), tabs = TABS.filter(t => role === 'full' || !t[3]), tab = tabs.find(t => t[0] === scelta)?.[0] ?? tabs[0][0], [chi, setChi] = useState<Chi>(null)
  const P = { links: Links, me: Account, ai: Assistenti, log: Log }[tab as 'links'], qui = tab === 'people' ? chi : null
  return <section className="settings coll" aria-label="Account e accessi"><nav><h2>Account e accessi</h2>{tabs.map(([t, l, I]) => <button key={t} aria-current={(t === tab && !sel) || undefined} onClick={() => { setChi(null); studio.scegli(t) }}><I size={15} /><span>{l}</span></button>)}</nav><Destra id={tab} titolo={qui?.name ?? tabs.find(t => t[0] === tab)![1]} indietro={qui ? ['Persone', () => setChi(null)] : undefined}>
    {studio.api.demo && <div className="sec"><p className="help">Dati di esempio: nella demo puoi provare tutto, ma nessuno riceve davvero un accesso.</p></div>}{tab === 'people' ? <People chi={chi} vai={setChi} /> : <P />}</Destra></section>
}
const Local = ({ what }: { what: string }) => <div className="sec form"><p>Stai lavorando in locale, senza password: {what}</p><p className="help">Per provarlo qui scrivi in <code>.env.local</code>:</p><pre>{'CMS_OWNER_EMAIL=nome@example.com\nCMS_PASSWORD=************'}</pre></div>
const Face = ({ name }: { name: string }) => <i className="face" aria-hidden="true">{name.split(/\s+/).map(w => w[0]).slice(0, 2).join('').toUpperCase()}</i>

/* ---------- Persone ---------- */
type Chi = { id: string; name: string } | null
const NUOVA: Chi = { id: '+', name: 'Nuova persona' }
type Atto = { what: 'user-reset' | 'user-remove' | 'user-role'; p?: Permesso; pw: string }
const NESSUNO = { email: '', name: '', role: 'content' as Persona, publish: true, testi: false, current: '' }
/** L'elenco degli account; cliccandone uno, la sua scheda. */
function People({ chi, vai }: { chi: Chi; vai: (c: Chi) => void }) {
  const { me, access: ext, tecnica } = useStudio(), access = ext || !!studio.api.demo, posta = !access && !!tecnica?.email, [list, setList] = useState<Me[] | null>(null), [n, setN] = useState(NESSUNO), [busy, go] = useBusy(), [q, setQ] = useState('')
  const [temp, setTemp] = useState<{ email: string; password: string } | null>(null), [act, setAct] = useState<Atto | null>(null), [log, setLog] = useState<{ at: string; who: string; what: string }[]>([])
  const load = async () => { const l = await studio.api.users?.().catch(() => null); if (l) setList(l); return l ?? [] }
  useEffect(() => { if (me) load() }, [me])
  useEffect(() => { setAct(null); if (chi && chi !== NUOVA) studio.api.log?.().then(setLog, () => {}) }, [chi?.id])
  if (!me) return <Local what="non ci sono ancora persone da gestire." />
  if (chi === NUOVA) return <Form on={() => go(async () => { const email = n.email.trim().toLowerCase(), r = await studio.api.account!('user-add', n); if (r.password) setTemp({ email, password: r.password }); if (r.inviata) studio.toast(`Invito inviato a ${email}.`); if (r.perche) studio.toast(r.perche, true); setN(NESSUNO); const u = (await load()).find(x => x.email === email); vai(u ?? null) })}>
    <label><span className="lab">Nome</span><input autoFocus value={n.name} onChange={e => setN({ ...n, name: e.target.value })} /></label><label><span className="lab">Email</span><input type="email" required value={n.email} onChange={e => setN({ ...n, email: e.target.value })} /></label>
    <div><span className="lab">Cosa può fare</span><Permessi v={n} on={p => setN({ ...n, ...p })} from={PERSONE} /></div>
    {access ? !studio.api.demo && <p className="help">Aggiungi la stessa email anche nella regola di Cloudflare Access: lì si decide chi arriva alla porta, qui cosa può fare.</p> : <Pw label="La tua password, per conferma" v={n.current} set={current => setN({ ...n, current })} />}<div className="btns"><button type="button" className="btn" onClick={() => vai(null)}>Annulla</button><button className="btn pri" disabled={busy}>{posta ? 'Manda l\'invito' : 'Aggiungi'}</button></div>{posta && <p className="help">Riceve un&apos;email con il link per scegliere la password. Vale 3 giorni.</p>}<p className="help">Per qualcuno che entra una volta sola, o per poco, usa un link temporaneo.</p></Form>
  const u = chi && list?.find(x => x.id === chi.id)
  if (u) {
    const io = u.id === me.id, fixed = u.owner || io, suoi = log.filter(e => e.who === u.email).slice(0, 6)
    const run = (a: Atto) => go(async () => { const r = await studio.api.account!(a.what, { id: u.id, current: a.pw, ...a.p }); setAct(null); if (a.what === 'user-remove') { studio.toast(`${u.name} non può più entrare.`); vai(null) } else if (r.password) { setTemp({ email: u.email, password: r.password }); if (r.perche) studio.toast(r.perche, true) } else studio.toast(r.inviata ? `Link inviato a ${u.email}.` : 'Permessi cambiati.'); await load() })
    const conferma = (what: Atto['what'], testo: string, si: string) => act?.what === what && <form className="ask" onSubmit={e => { e.preventDefault(); run(act) }}><p>{testo}</p>{!access && <Pw label="La tua password, per conferma" v={act.pw} set={pw => setAct({ ...act, pw })} />}<div className="btns"><button type="button" className="btn" onClick={() => setAct(null)}>Annulla</button><button className="btn pri" disabled={busy}>{si}</button></div></form>
    return <>
      {temp?.email === u.email && <div className="sec form"><p className="ok">Password provvisoria</p><div className="made"><input readOnly aria-label="Password provvisoria" value={temp.password} onFocus={e => e.currentTarget.select()} /><button className="btn pri" onClick={() => copy(temp.password)}><Copy size={13} />Copia</button></div><p className="help">Mandagliela su un canale diverso dall&apos;email e chiedigli di cambiarla al primo accesso. Non la vedrai più.</p><div className="btns"><button className="btn" onClick={() => setTemp(null)}>Fatto</button></div></div>}
      <div className="sec form"><div className="pers-h"><Face name={u.name} /><div><strong>{u.email}</strong><small>{u.lastLogin ? `Ultimo accesso ${when(u.lastLogin)}` : 'Non è ancora entrato'}</small></div></div>
        {(!u.owner || io) && <Row label="Nome" stack><Txt label="Nome della persona" commit value={u.name} onChange={v => { const name = v.trim(); if (name && name !== u.name) go(async () => { await studio.api.account!('user-name', { id: u.id, name }); if (io) studio.set({ me: { ...me, name } }); vai({ id: u.id, name }); await load() }) }} /></Row>}</div>
      <div className="sec form"><h3>Cosa può fare</h3>{fixed ? <p className="help">{u.owner ? 'È il titolare: è sempre Admin.' : `${detto(u)}. I tuoi permessi li cambia un altro Admin.`}</p> : <><Permessi v={act?.p ?? u} on={p => detto(p) === detto(u) ? setAct(null) : setAct({ what: 'user-role', p, pw: act?.pw ?? '' })} from={PERSONE} />{act?.p && conferma('user-role', `Nuovi permessi per ${u.name}: ${detto(act.p)}.`, 'Cambia')}</>}</div>
      {io ? <div className="sec"><div className="btns"><button className="btn" onClick={() => { vai(null); studio.scegli('me') }}><ShieldCheck size={13} />Password e verifica in due passaggi</button></div></div>
        : !access && <div className="sec form"><h3>Sicurezza<em className={`tag ${u.twoFactor ? '' : 'vuoto'}`}>{u.twoFactor ? '2 passaggi attivi' : 'senza 2 passaggi'}</em></h3>{fixed ? <p className="help">Password e dispositivi li gestisce il titolare.</p> : <>
          <div className="btns"><button className="btn" disabled={busy} onClick={() => go(async () => { await studio.api.account!('user-sessions', { id: u.id }); studio.toast(`${u.name} è fuori da tutti i dispositivi. Può rientrare con la sua password.`) })}><LogOut size={13} />Disconnetti i dispositivi</button><button className="btn" onClick={() => setAct({ what: 'user-reset', pw: '' })}><KeyRound size={13} />{posta ? 'Manda link di accesso' : 'Nuova password'}</button></div>
          {conferma('user-reset', posta ? `Mandare a ${u.name} un link per scegliere una nuova password? Verrà disconnesso, e la verifica in due passaggi riparte da capo.` : `Nuova password per ${u.name}? Verrà disconnesso, e la verifica in due passaggi riparte da capo.`, posta ? 'Manda il link' : 'Crea password')}</>}</div>}
      {suoi.length > 0 && <div className="sec"><h3>Ultime attività</h3><ul className="atti">{suoi.map((e, i) => <li key={i}>{e.what}<small>{when(e.at)}</small></li>)}</ul></div>}
      {!fixed && <div className="sec form">{act?.what === 'user-remove' ? conferma('user-remove', `Togliere l'accesso a ${u.name}? Esce subito da tutti i dispositivi, e i suoi link temporanei si spengono.`, 'Togli l\'accesso') : <div className="btns"><button className="btn" onClick={() => setAct({ what: 'user-remove', pw: '' })}><Trash2 size={13} />Togli l&apos;accesso</button></div>}</div>}
    </>
  }
  const w = q.trim().toLowerCase(), l = list?.filter(x => !w || `${x.name} ${x.email}`.toLowerCase().includes(w)) ?? []
  return <>
    <h3 className="pgs-h">{!list ? 'Leggo gli account…' : list.length === 1 ? '1 account' : `${list.length} account`}<button className="ic" title="Aggiungi persona" aria-label="Aggiungi persona" onClick={() => vai(NUOVA)}><Plus size={14} /></button></h3>
    {list && list.length > 6 && <div className="sec"><input type="search" placeholder="Nome o email" aria-label="Cerca una persona" value={q} onChange={e => setQ(e.target.value)} /></div>}
    <div className="pers">{l.map(x => <button key={x.id} onClick={() => vai(x)}><Face name={x.name} /><span><strong>{x.name}{x.id === me.id && <small> tu</small>}</strong><small>{x.email}</small><small>{x.lastLogin ? `Ultimo accesso ${when(x.lastLogin)}` : 'Non è ancora entrato'}</small></span><em className="tag">{x.owner ? 'Titolare' : ROLES[x.role][0]}</em><ChevronRight size={14} /></button>)}</div>
    {list && !l.length && <div className="sec"><p className="help">Nessuno con questo nome.</p></div>}
  </>
}
const Roles = ({ value, on, from }: { value: Persona; on: (r: Persona) => void; from: Persona[] }) => <div className="roles" role="radiogroup" aria-label="Cosa può fare">{from.map(r => { const [l, h, I] = ROLES[r]; return <button type="button" key={r} role="radio" aria-checked={value === r} onClick={() => on(r)}><I size={16} /><span><strong>{l}</strong><small>{h}</small></span></button> })}</div>
const Permessi = ({ v, on, from }: { v: Permesso; on: (p: Permesso) => void; from: Persona[] }) => { const { role, publish, testi } = v; return <><Roles value={role} on={r => on({ role: r, publish: r === 'full' || (r !== 'view' && (role === 'view' || role === 'full' ? from.includes('full') : publish)), testi: false })} from={from} />
  {role === 'seo' && <Check label="Può modificare i testi" value={testi} onChange={testi => on({ role, publish, testi })} />}
  {role !== 'full' && role !== 'view' && <Check label="Può pubblicare" value={publish} onChange={publish => on({ role, publish, testi })} />}</> }

/* ---------- Link temporanei ---------- */
const TIMES: [number, string][] = [[1, '1 ora'], [24, '24 ore'], [72, '3 giorni'], [168, '7 giorni'], [720, '30 giorni']]
function Links() {
  const { me, linksWhy } = useStudio(), [list, setList] = useState<GuestLink[]>([]), [n, setN] = useState({ name: '', role: 'view' as Persona, hours: 24, once: false, publish: false, testi: false }), [made, setMade] = useState<{ url: string; link: GuestLink } | null>(null), [busy, go] = useBusy()
  const load = () => studio.api.links?.().then(setList, () => {})
  useEffect(() => { if (me) load() }, [me])
  if (!me) return <Local what="chiunque usi questo computer è già dentro, quindi i link servono solo online." />
  if (linksWhy) return <div className="sec form"><p>{linksWhy === 'access' ? 'Lo studio è protetto da Cloudflare Access, che fermerebbe chi arriva con un link.' : 'Per creare link serve la variabile CMS_SECRET, lunga almeno 32 caratteri.'}</p>{linksWhy === 'access' && <p className="help">Aggiungi al progetto un secondo indirizzo, ad esempio <code>ospiti.tuodominio.it</code>, senza Access, e scrivilo in <code>CMS_GUEST_HOST</code>. Lì si entra solo con un link valido. I passaggi sono in CMS.md.</p>}</div>
  const live = list.filter(l => l.exp > Date.now()), old = list.filter(l => l.exp <= Date.now())
  return <>
    {made ? <div className="sec form"><h3>Link pronto per {made.link.name}</h3><div className="made"><input readOnly aria-label="Link temporaneo" value={made.url} onFocus={e => e.currentTarget.select()} /><button className="btn pri" onClick={() => copy(made.url)}><Copy size={13} />Copia</button></div><p className="help">{detto(made.link)}, {until(made.link.exp)}. Copialo adesso: per sicurezza non lo rivedrai. Chi ha il link entra, quindi mandalo solo alla persona giusta.</p><div className="btns">{studio.api.asGuest && <button className="btn" onClick={() => studio.api.asGuest!(made.link.id)}><Eye size={13} />Guarda come {made.link.name}</button>}<button className="btn" onClick={() => setMade(null)}>Fatto</button></div></div>
      : <Form on={() => go(async () => { const r = await studio.api.account!('link-add', n); setMade(r); setN({ ...n, name: '' }); await load() })}><h3>Fai entrare qualcuno per poco</h3>
        <label><span className="lab">Per chi è</span><input required maxLength={80} placeholder="es. Marta, cliente" value={n.name} onChange={e => setN({ ...n, name: e.target.value })} /></label>
        <Permessi v={n} on={p => setN({ ...n, ...p })} from={['view', 'content', 'seo', 'design']} />
        <div><span className="lab">Quanto dura</span><div className="chips" role="group" aria-label="Durata">{TIMES.map(([h, l]) => <button type="button" key={h} aria-pressed={n.hours === h} onClick={() => setN({ ...n, hours: h })}>{l}</button>)}</div></div>
        <Check label="Vale per un solo accesso, poi il link non funziona più" value={n.once} onChange={once => setN({ ...n, once })} />
        <button className="btn pri" disabled={busy}><Link2 size={13} />Crea link</button></Form>}
    {live.length > 0 && <div className="people"><h4>Attivi</h4>{live.map(l => <div className="person" key={l.id}><Face name={l.name} /><div className="grow2"><strong>{l.name}</strong><small>{detto(l)}, {until(l.exp)}</small><small>{l.uses ? `Aperto ${l.uses === 1 ? 'una volta' : `${l.uses} volte`}, l'ultima ${when(l.lastUse!)}` : 'Non ancora aperto'}{l.once ? '. Vale una volta sola' : ''}</small></div><button className="btn" disabled={busy} onClick={() => go(async () => { await studio.api.account!('link-remove', { id: l.id }); studio.toast(`${l.name} non può più entrare.`); await load() })}>Revoca</button></div>)}</div>}
    {old.length > 0 && <div className="people off"><h4>Scaduti</h4>{old.map(l => <div className="person" key={l.id}><Face name={l.name} /><div className="grow2"><strong>{l.name}</strong><small>Scaduto il {when(l.exp)}</small></div></div>)}</div>}
  </>
}

function useBusy() { const [busy, set] = useState(false); return [busy, async (f: () => Promise<void>) => { set(true); try { await f() } catch (e: any) { studio.toast(e.message, true) } set(false) }] as const }
/** Chi entra solo con Google non ha una password da ripetere: il server guarda da quanto è entrato. */
const Pw = ({ v, set, label, auto = 'current-password' }: { v: string; set: (s: string) => void; label: string; auto?: string }) => auto === 'current-password' && studio.s.me?.pw === false ? null : <label className="pw"><span className="lab">{label}</span><input type="password" autoComplete={auto} value={v} onChange={e => set(e.target.value)} required /></label>
const Form = ({ children, on }: { children: ReactNode; on: () => void }) => <form className="sec form" onSubmit={(e: FormEvent) => { e.preventDefault(); on() }}>{children}</form>

function Account() { return <><Lingua /><Mio /></> }
function Mio() {
  const { me, access } = useStudio(), porte = usePorte(), [cur, setCur] = useState(''), [next, setNext] = useState(''), [busy, go] = useBusy()
  const [fa, setFa] = useState<{ secret: string; pending: string; uri: string } | null>(null), [code, setCode] = useState(''), [codes, setCodes] = useState<string[]>([]), [off, setOff] = useState('')
  const qr = useMemo(() => fa ? `data:image/svg+xml;utf8,${encodeURIComponent(renderSVG(fa.uri, { border: 2 }))}` : '', [fa])
  if (!me) return <div className="sec"><p className="help">In locale, senza password, non c'è un account. Per attivarlo imposta <code>CMS_OWNER_EMAIL</code> e <code>CMS_PASSWORD</code> nel file .env.local.</p></div>
  if (studio.api.demo) return <div className="sec"><p>Nel sito vero qui trovi la tua password, la verifica in due passaggi con il telefono e il pulsante per uscire da tutti i dispositivi.</p><p className="help">Con Cloudflare Access si entra con Google o con un codice via email, e queste impostazioni stanno in Cloudflare.</p></div>
  if (access) return <div className="sec form"><div className="who"><UserRound size={18} /><div><strong>{me.name}</strong><small>{me.email}, {minuscolo(ROLES[me.role][0])}</small></div></div><p className="help">Sei entrato con Cloudflare Access. Metodi di accesso, verifica in due passaggi e durata della sessione si regolano lì.</p><a className="btn" href="/cdn-cgi/access/logout"><LogOut size={13} />Esci</a></div>
  const acc = studio.api.account!
  return <>
    <div className="sec form"><div className="who"><UserRound size={18} /><div><strong>{me.name}</strong><small>{me.email}, {minuscolo(ROLES[me.role][0])}</small></div></div>
      <div className="btns"><button className="btn" onClick={() => go(async () => { await studio.flush(); await studio.api.logout!(); location.reload() })}><LogOut size={13} />Esci</button><button className="btn" disabled={busy} onClick={() => go(async () => { await acc('sessions'); studio.toast('Le altre sessioni sono chiuse.') })}>Esci dagli altri dispositivi</button></div></div>
    <Google /><Passkey />
    <div className="sec form"><h3>Verifica in due passaggi<em className={`tag ${me.twoFactor ? '' : 'vuoto'}`}>{me.twoFactor ? 'attiva' : 'non attiva'}</em></h3>
      {codes.length > 0 ? <><p className="ok">Attivata.</p><p className="help">Salva questi codici in un posto sicuro. Ognuno vale una volta, se perdi il telefono. Non li vedrai più.</p><pre>{codes.join('\n')}</pre><div className="btns"><button className="btn" onClick={() => copy(codes.join('\n'))}><Copy size={13} />Copia</button><button className="btn pri" onClick={() => { setCodes([]); studio.load() }}>Li ho salvati</button></div></>
        : me.twoFactor ? <form className="form" onSubmit={e => { e.preventDefault(); go(async () => { await acc('2fa-off', { current: off }); setOff(''); await studio.load() }) }}><Pw label="Password, per disattivarla" v={off} set={setOff} /><button className="btn" disabled={busy}>Disattiva</button></form>
        : fa ? <form className="form" onSubmit={e => { e.preventDefault(); go(async () => { const r = await acc('2fa-confirm', { pending: fa.pending, code }); setCodes(r.codes); setFa(null) }) }}><p className="help">Inquadra il codice con la tua app di autenticazione, poi scrivi le 6 cifre.</p><img className="qr" src={qr} alt="Codice QR per l'app di autenticazione" /><p className="help mono">{fa.secret.match(/.{4}/g)!.join(' ')}</p><input aria-label="Codice a 6 cifre" inputMode="numeric" autoComplete="one-time-code" placeholder="000000" value={code} onChange={e => setCode(e.target.value)} /><button className="btn pri" disabled={busy}>Conferma</button></form>
        : <><p className="help">Oltre alla password serve un codice dal telefono. È la protezione che conta di più.</p><Pw label="La tua password" v={off} set={setOff} /><button className="btn pri" disabled={busy} onClick={() => go(async () => { setFa(await acc('2fa-start', { current: off })); setOff('') })}>Attiva</button></>}</div>
    <Form on={() => go(async () => { await acc('password', { current: cur, next }); setCur(''); setNext(''); studio.toast('Password cambiata. Le altre sessioni sono chiuse.') })}><h3>{me.pw === false ? 'Scegli una password' : 'Cambia password'}</h3><Pw label="Password attuale" v={cur} set={setCur} /><Pw label="Nuova password, almeno 12 caratteri" v={next} set={setNext} auto="new-password" /><div className="btns"><button className="btn pri" disabled={busy}>{me.pw === false ? 'Salva' : 'Cambia'}</button>{me.pw !== false && porte?.mail && <button type="button" className="btn" disabled={busy} onClick={() => go(async () => { await studio.api.forgot!(me.email); studio.toast(`Link inviato a ${me.email}.`) })}>Non la ricordo</button>}</div></Form>
    {me.role === 'full' && <Email />}
  </>
}
function Log() {
  const [l, set] = useState<{ at: string; who: string; what: string }[]>([])
  useEffect(() => { studio.api.log?.().then(set, () => {}) }, [])
  return <div className="rows">{l.map((e, i) => <div className="line" key={i}><span className="grow static"><span>{e.what}<small>{e.who}, {new Date(e.at).toLocaleString('it-IT', { dateStyle: 'medium', timeStyle: 'short' })}</small></span></span></div>)}{!l.length && <div className="sec"><p className="help">Qui compaiono accessi, pubblicazioni e modifiche agli utenti.</p></div>}</div>
}
