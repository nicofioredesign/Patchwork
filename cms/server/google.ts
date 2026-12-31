import { createHash } from 'node:crypto'
import { same, sign, token, unsign } from './crypto.ts'

/** Entra con Google: OpenID Connect col codice, dal server. Nessuno script di Google nella pagina, nessuna libreria. */
const env = (k: string) => (process.env[k] || '').trim(), id = () => env('CMS_GOOGLE_ID'), segreto = () => env('CMS_GOOGLE_SECRET')
export const googleOn = () => !!id() && !!segreto()
/** Solo per le prove: un Google finto, e solo su questo computer. */
const finto = () => /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(env('CMS_GOOGLE_URL')) ? env('CMS_GOOGLE_URL') : ''
const VITA = 10 * 6e4
export interface Google { /** il codice dell'account: resta lo stesso anche se cambia email */ sub: string; email: string; /** di questo indirizzo risponde Google: Gmail, o un dominio gestito con Google */ sicuro: boolean }

/** uso: vuoto per entrare, "utente|versione" per collegare. Il biscotto lega l'andata e il ritorno allo stesso browser. */
export function andata(ritorno: string, uso = '') {
  const stato = token(24), prova = token(32), nonce = token(16)
  const q = new URLSearchParams({ client_id: id(), redirect_uri: ritorno, response_type: 'code', scope: 'openid email profile', state: stato, nonce, code_challenge: createHash('sha256').update(prova).digest('base64url'), code_challenge_method: 'S256', prompt: 'select_account' })
  return { url: `${finto() || 'https://accounts.google.com'}/o/oauth2/v2/auth?${q}`, biscotto: sign([Date.now() + VITA, stato, prova, nonce, uso].join('~'), 'google'), dura: VITA / 1000 }
}
/** Chi è, detto da Google. null se il ritorno non è quello di una richiesta partita da qui. */
export async function ritorno(q: URLSearchParams, biscotto: string, dove: string): Promise<{ chi: Google; uso: string } | null> {
  const [exp, stato, prova, nonce, uso] = (unsign(biscotto, 'google') ?? '').split('~'), code = q.get('code')
  if (!(Number(exp) > Date.now()) || !code || !same(q.get('state') ?? '', stato)) return null
  const r = await fetch(finto() ? `${finto()}/token` : 'https://oauth2.googleapis.com/token', { method: 'POST', redirect: 'error', signal: AbortSignal.timeout(15_000), headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ code, client_id: id(), client_secret: segreto(), redirect_uri: dove, grant_type: 'authorization_code', code_verifier: prova }) })
  if (!r.ok) { console.error('[cms] google', r.status); return null }
  // il gettone arriva da Google su una connessione cifrata diretta: basta controllare che sia per questo sito e per questa richiesta
  let t: any; try { t = JSON.parse(Buffer.from(String((await r.json()).id_token).split('.')[1], 'base64url').toString('utf8')) } catch { return null }
  if (!['https://accounts.google.com', 'accounts.google.com'].includes(t?.iss) || t.aud !== id() || !(t.exp * 1000 > Date.now()) || !same(String(t.nonce), nonce) || t.email_verified !== true || !t.sub || !t.email) return null
  const email = String(t.email).trim().toLowerCase()
  return { chi: { sub: String(t.sub), email, sicuro: /@(gmail|googlemail)\.com$/.test(email) || !!t.hd }, uso }
}
