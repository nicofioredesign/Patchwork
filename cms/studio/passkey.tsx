import { Fingerprint, Plus, Trash2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { studio, useStudio } from './state.ts'

const da = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)), b64 = (b: ArrayBuffer) => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
/** Servono un browser recente e un indirizzo con un nome: su un numero IP le passkey non esistono. */
export const siPuo = () => typeof PublicKeyCredential !== 'undefined' && isSecureContext && !/^[\d.]+$|^\[/.test(location.hostname)
/** Chiudere la finestra del dispositivo non è un errore da mostrare. */
const annullata = (e: any) => e?.name === 'NotAllowedError' || e?.name === 'AbortError'

/** true = entrato, false = la persona ha annullato */
export async function entra(): Promise<boolean> {
  const { sfida, rp } = await studio.api.passkey!()
  try {
    const c = await navigator.credentials.get({ publicKey: { challenge: new TextEncoder().encode(sfida), rpId: rp, userVerification: 'required' } }) as PublicKeyCredential, r = c.response as AuthenticatorAssertionResponse
    await studio.api.passkey!({ sfida, id: c.id, client: b64(r.clientDataJSON), auth: b64(r.authenticatorData), sig: b64(r.signature) }); return true
  } catch (e) { if (annullata(e)) return false; throw e }
}
/** Come si chiamerà nell'elenco: il dispositivo da cui la crei. */
const qui = () => { const u = navigator.userAgent; return /iPhone/.test(u) ? 'iPhone' : /iPad/.test(u) ? 'iPad' : /Android/.test(u) ? 'Android' : /Mac/.test(u) ? 'Mac' : /Windows/.test(u) ? 'Windows' : 'Passkey' }
const when = (t: number) => new Date(t).toLocaleDateString('it-IT', { dateStyle: 'medium' })

export function Passkey() {
  const { me } = useStudio(), [pw, setPw] = useState(''), [busy, setBusy] = useState(false), acc = studio.api.account!, keys = me?.keys ?? []
  const go = async (f: () => Promise<void>) => { setBusy(true); try { await f() } catch (e: any) { if (!annullata(e)) studio.toast(e.name === 'InvalidStateError' ? 'Questo dispositivo ha già una passkey.' : e.message, true) } setBusy(false) }
  const crea = () => go(async () => {
    const o = await acc('passkey-start', { current: pw })
    const c = await navigator.credentials.create({ publicKey: { challenge: new TextEncoder().encode(o.sfida), rp: { id: o.rp, name: 'Patchwork' }, user: { id: da(o.user), name: me!.email, displayName: me!.name }, pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }], authenticatorSelection: { residentKey: 'required', userVerification: 'required' }, excludeCredentials: o.escludi.map((id: string) => ({ type: 'public-key', id: da(id) })), attestation: 'none' } }) as PublicKeyCredential, r = c.response as AuthenticatorAttestationResponse, k = r.getPublicKey()
    if (!k) throw new Error('Questo dispositivo usa un tipo di chiave che non conosco.')
    await acc('passkey-add', { sfida: o.sfida, id: c.id, client: b64(r.clientDataJSON), auth: b64(r.getAuthenticatorData()), key: b64(k), name: qui() }); setPw(''); await studio.load(); studio.toast('Passkey salvata. Da ora puoi entrare senza password.')
  })
  return <div className="sec form"><h3>Passkey<em className={`tag ${keys.length ? '' : 'vuoto'}`}>{keys.length ? 'attiva' : 'non attiva'}</em></h3>
    <p className="help">Entri con impronta, volto o PIN del dispositivo, senza password e senza codice.</p>
    {keys.length > 0 && <div className="people">{keys.map(k => <div className="person" key={k.id}><i className="face" aria-hidden="true"><Fingerprint size={14} /></i><div className="grow2"><strong>{k.name}</strong><small>{k.last ? `Ultimo accesso ${when(k.last)}` : `Creata ${when(k.at)}`}{k.rp !== location.hostname ? `, vale su ${k.rp}` : ''}</small></div><button className="btn" disabled={busy} aria-label={`Togli la passkey ${k.name}`} onClick={() => go(async () => { await acc('passkey-remove', { id: k.id }); await studio.load(); studio.toast('Passkey tolta. Eliminala anche dal dispositivo.') })}><Trash2 size={13} />Togli</button></div>)}</div>}
    {siPuo() ? <form className="form" onSubmit={e => { e.preventDefault(); crea() }}>{me?.pw !== false && <label className="pw"><span className="lab">La tua password, per conferma</span><input type="password" autoComplete="current-password" required value={pw} onChange={e => setPw(e.target.value)} /></label>}<button className="btn pri" disabled={busy}><Plus size={13} />Aggiungi una passkey</button></form>
      : <p className="help">Questo browser, o questo indirizzo, non le permette.</p>}</div>
}

/** Che cosa è acceso su questo sito: email e Google. Vale per tutti i ruoli. */
export function usePorte() { const [p, set] = useState<{ google: boolean; mail: boolean } | null>(null); useEffect(() => { studio.api.porte?.().then(set, () => {}) }, []); return p }
/** Google al posto della password. Si collega da solo la prima volta, se l'email è la stessa; da qui anche con un indirizzo diverso. */
export function Google() {
  const { me } = useStudio(), porte = usePorte(), [pw, setPw] = useState(''), [busy, setBusy] = useState(false), acc = studio.api.account!, con = me?.google
  const go = async (f: () => Promise<void>) => { setBusy(true); try { await f() } catch (e: any) { studio.toast(e.message, true) } setBusy(false) }
  if (!porte?.google && !con) return null
  return <div className="sec form"><h3>Google<em className={`tag ${con ? '' : 'vuoto'}`}>{con ? 'collegato' : 'non collegato'}</em></h3>
    {con ? <><p className="help">Entri con {con}.</p><button className="btn" disabled={busy} onClick={() => go(async () => { await acc('google-remove'); await studio.load(); studio.toast('Account Google scollegato.') })}>Scollega</button></>
      : <form className="form" onSubmit={e => { e.preventDefault(); go(async () => { await studio.flush(); location.href = (await acc('google-start', { current: pw })).url }) }}><p className="help">Entri con un clic, senza password.</p>{me?.pw !== false && <label className="pw"><span className="lab">La tua password, per conferma</span><input type="password" autoComplete="current-password" required value={pw} onChange={e => setPw(e.target.value)} /></label>}<button className="btn pri" disabled={busy}>Collega Google</button></form>}</div>
}

/** Il recupero della password via email: chi le invia, e una prova verso te stesso. */
export function Email() {
  const { tecnica } = useStudio(), [busy, setBusy] = useState(false), chi = tecnica?.email
  return <div className="sec form"><h3>Email<em className={`tag ${chi ? '' : 'vuoto'}`}>{chi ? 'attiva' : 'non attiva'}</em></h3>
    {chi ? <><p className="help">Inviti e link per la password partono da qui. Le invia {chi}.</p><button className="btn" disabled={busy} onClick={async () => { setBusy(true); try { await studio.api.account!('mail-test'); studio.toast('Inviata. Controlla la tua posta, anche lo spam.') } catch (e: any) { studio.toast(e.message, true) } setBusy(false) }}>{busy ? 'Un momento…' : 'Mandami una prova'}</button></>
      : <><p className="help">Servono per invitare persone e per chi dimentica la password. Dalla cartella del sito lancia questo comando: ti guida a collegare Resend una volta sola, per tutti i tuoi siti.</p><pre>npm run cms:accesso</pre><p className="help">Vanno bene anche una casella che hai già, Brevo o SendGrid: i passaggi sono in CMS.md.</p></>}</div>
}
