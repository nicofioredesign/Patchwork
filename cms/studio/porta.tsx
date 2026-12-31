import { ArrowLeft, Fingerprint, Mail } from 'lucide-react'
import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { Lingua } from './lingua.tsx'
import { entra, siPuo } from './passkey.tsx'
import { studio } from './state.ts'

/** Tutto ciò che si vede prima di entrare: la barra dello studio in alto e un riquadro al centro. */
export const Porta = ({ children }: { children: ReactNode }) => <main className="door"><header className="top"><div className="top-l"><h1>Patchwork</h1></div><span /><div className="top-r"><Lingua door /></div></header>{children}</main>
export function Riquadro({ titolo, sotto, indietro, children, on }: { titolo?: string; sotto?: ReactNode; indietro?: () => void; children?: ReactNode; on?: () => void }) {
  const dentro = <>{titolo && <div className="gate-h">{indietro && <button type="button" className="ic" aria-label="Torna all'accesso" title="Torna all'accesso" onClick={indietro}><ArrowLeft size={14} /></button>}<h2>{titolo}</h2></div>}<div className="gate-c">{sotto && <p className="help">{sotto}</p>}{children}</div></>
  return on ? <form className="gate" onSubmit={(e: FormEvent) => { e.preventDefault(); on() }}>{dentro}</form> : <div className="gate">{dentro}</div>
}
const Campo = ({ id, label, accanto, ...p }: { id: string; label: string; accanto?: ReactNode; [k: string]: any }) => <div className="gate-f"><div><label className="lab" htmlFor={id}>{label}</label>{accanto}</div><input id={id} required {...p} /></div>
const G = () => <svg width="14" height="14" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.7 1.2 9.2 3.6l6.9-6.9C35.9 2.4 30.5 0 24 0 14.6 0 6.5 5.4 2.6 13.2l8 6.2C12.4 13.7 17.7 9.5 24 9.5z" /><path fill="#4285F4" d="M47 24.6c0-1.6-.2-3.1-.4-4.6H24v9h12.9c-.6 3-2.3 5.5-4.8 7.2l7.7 6C44.4 38 47 31.8 47 24.6z" /><path fill="#FBBC05" d="M10.5 28.6a14.5 14.5 0 0 1 0-9.2l-8-6.2a24 24 0 0 0 0 21.6z" /><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.7-6c-2.2 1.5-4.9 2.3-8.2 2.3-6.3 0-11.6-4.2-13.5-9.9l-8 6.2C6.5 42.6 14.6 48 24 48z" /></svg>

/** Com'è andata con Google: il server lo scrive dopo il #. */
export const GOOGLE: Record<string, string> = {
  no: 'L\'accesso con Google non è riuscito. Riprova.', annullato: '', sconosciuto: 'Questo indirizzo Google non è tra gli utenti dello studio. Chiedi a un Admin di aggiungerti.',
  collega: 'Per la prima volta entra con la password o con il link via email, poi collega Google in Il mio accesso.', occupato: 'Questo account Google è già collegato a un\'altra persona.' }
export const conGoogle = async () => { location.href = (await studio.api.google!()).url }

type Porte = { google: boolean; mail: boolean; nuovo: boolean }
export function Login({ fresco, avviso, codice }: { /** si riparte da capo: ruolo e blocchi di chi c'era prima non restano */ fresco: boolean; avviso: string; /** Google ha detto chi è, manca il codice dal telefono */ codice: string }) {
  const [email, setEmail] = useState(''), [pw, setPw] = useState(''), [ticket, setTicket] = useState(codice), [code, setCode] = useState(''), [err, setErr] = useState(avviso), [busy, setBusy] = useState(false), [lost, setLost] = useState(false), [sent, setSent] = useState(false), [porte, setPorte] = useState<Porte | null>(null), [conPw, setConPw] = useState(false)
  useEffect(() => { (studio.api.porte?.() ?? Promise.reject()).then(setPorte, () => setPorte({ google: false, mail: false, nuovo: false })) }, [])
  const inside = async () => { if (fresco) return location.reload(); studio.set({ login: false }); if (studio.s.doc) { await studio.flush(); await studio.load() } else await studio.load() }
  const fai = async (f: () => Promise<unknown>) => { setBusy(true); setErr(''); try { await f() } catch (x: any) { setErr(x.message); if (x.status === 410) setTicket('') } setBusy(false) }
  const back = () => { setLost(false); setSent(false); setErr(''); setTicket('') }, male = err && <p className="bad" role="alert">{err}</p>
  if (sent) return <Riquadro titolo="Controlla la posta" indietro={back} sotto={`Se ${email} è di un account, tra poco arriva un'email con il link. Vale 30 minuti.`}><p className="help">Non la trovi? Guarda nello spam.</p></Riquadro>
  if (ticket) return <Riquadro titolo="Verifica in due passaggi" indietro={back} on={() => fai(async () => { await studio.api.code!(ticket, code); await inside() })}><Campo id="code" label="Codice dall'app di autenticazione" inputMode="numeric" autoComplete="one-time-code" autoFocus value={code} onChange={(e: any) => setCode(e.target.value)} /><button className="btn pri" disabled={busy}>{busy ? 'Un momento…' : 'Conferma'}</button>{male}<p className="help">Senza telefono puoi usare uno dei codici di riserva.</p></Riquadro>
  if (!porte) return null
  const primo = porte.nuovo && !conPw && !lost, soloLink = lost || primo, mail = <Campo id="email" label={primo ? 'Email dell\'Admin' : 'Email'} type="email" autoComplete="username" spellCheck={false} autoFocus value={email} onChange={(e: any) => setEmail(e.target.value)} />
  return <Riquadro titolo={lost ? 'Password dimenticata' : primo ? 'Crea il primo accesso' : 'Entra nello studio'} indietro={lost ? back : undefined} sotto={lost ? 'Ti mandiamo un link per sceglierne una nuova.' : undefined}
    on={() => fai(async () => { if (soloLink) { await studio.api.forgot!(email); setSent(true) } else { const r = await studio.api.login!(email, pw); setPw(''); if (r.ticket) setTicket(r.ticket); else await inside() } })}>
    {!lost && porte.google && <button type="button" className="btn" disabled={busy} onClick={() => fai(conGoogle)}><G />Entra con Google</button>}
    {!soloLink && studio.api.passkey && siPuo() && <button type="button" className="btn" disabled={busy} onClick={() => fai(async () => { if (await entra()) await inside() })}><Fingerprint size={14} />Entra con impronta o volto</button>}
    {!lost && (porte.google || !primo) && <div className="gate-o">oppure</div>}
    {primo && <p className="help">Ti mandiamo un link: lo apri e scegli la password.</p>}{mail}{!soloLink && <Campo id="pw" label="Password" type="password" autoComplete="current-password" value={pw} onChange={(e: any) => setPw(e.target.value)} accanto={studio.api.forgot && <button type="button" onClick={() => { setLost(true); setErr('') }}>Password dimenticata?</button>} />}
    <button className="btn pri" disabled={busy}>{soloLink && <Mail size={14} />}{busy ? 'Un momento…' : soloLink ? 'Manda il link' : 'Entra'}</button>{male}
    {primo && <button type="button" className="link" onClick={() => setConPw(true)}>Ho già un accesso</button>}</Riquadro>
}
/** Chi arriva dal link nell'email: per scegliere la prima password o una nuova. Il codice sta dopo il #: non passa dai log del server. */
export function NuovaPassword({ code, primo, done }: { code: string; primo: boolean; done: () => void }) {
  const [pw, setPw] = useState(''), [err, setErr] = useState(''), [busy, setBusy] = useState(false), [ok, setOk] = useState(false)
  // il codice non deve restare nella cronologia né nella barra degli indirizzi
  useEffect(() => { history.replaceState(null, '', location.pathname) }, [])
  if (ok) return <Riquadro titolo="Password cambiata" sotto="Ora entra con la nuova password, poi con il codice dal telefono. Le altre sessioni sono state chiuse."><button className="btn pri" onClick={done}>Vai all&apos;accesso</button></Riquadro>
  return <Riquadro titolo={primo ? 'Crea il tuo accesso' : 'Nuova password'} sotto={primo ? 'Scegli la password. Dopo puoi aggiungere impronta o volto in Il mio accesso.' : 'Le altre sessioni verranno chiuse.'} on={async () => {
    setBusy(true); setErr('')
    // senza verifica in due passaggi si è già dentro. Si ricarica: ruolo e blocchi di chi c'era prima non restano
    try { const r = await studio.api.reset!(code, pw); if (r.twoFactor) setOk(true); else return location.reload() } catch (x: any) { setErr(x.message) } setBusy(false)
  }}><Campo id="npw" label="Password, almeno 12 caratteri" type="password" autoComplete="new-password" autoFocus minLength={12} value={pw} onChange={(e: any) => setPw(e.target.value)} />
    <button className="btn pri" disabled={busy}>{busy ? 'Un momento…' : 'Salva ed entra'}</button>{err && <><p className="bad" role="alert">{err}</p><button type="button" className="link" onClick={done}>Torna all&apos;accesso</button></>}</Riquadro>
}
/** Chi arriva con un link temporaneo. Serve un clic: così le anteprime automatiche delle chat non consumano il link. */
export function Invito({ code, done }: { code: string; done: () => void }) {
  const [err, setErr] = useState(''), [busy, setBusy] = useState(false)
  const leave = () => { history.replaceState(null, '', location.pathname); done() }
  return <Riquadro titolo="Sei stato invitato" sotto="Entri nello studio per un tempo limitato, senza creare un account.">
    <button className="btn pri" disabled={busy} onClick={async () => { setBusy(true); setErr(''); try { await studio.api.enter!(code); leave(); studio.set({ login: false }); await studio.load() } catch (e: any) { setErr(e.message) } setBusy(false) }}>{busy ? 'Un momento…' : 'Entra'}</button>
    {err && <><p className="bad" role="alert">{err}</p><button className="btn" onClick={leave}>Ho un account</button></>}</Riquadro>
}
