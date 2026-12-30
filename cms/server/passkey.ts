import { createHash, createPublicKey, verify } from 'node:crypto'
import { same, sha, sign, token, unsign } from './crypto.ts'

/** Passkey (WebAuthn): impronta, volto o PIN del dispositivo al posto della password. Serve solo la crittografia di Node.
 *  Non si chiede l'attestazione: conta che la chiave sia di chi è già entrato, non la marca del telefono. */
export interface Passkey { id: string; name: string; /** chiave pubblica SPKI, in base64url */ k: string; /** contatore del dispositivo, 0 se non lo usa */ n: number; /** dominio per cui vale */ rp: string; at: number; last: number }
const VITA = 5 * 6e4, buf = (s: unknown) => Buffer.from(typeof s === 'string' && s.length < 8000 ? s : '', 'base64url')
export const dominio = (host: string) => host.replace(/:\d+$/, '').toLowerCase()
/** Il codice da firmare: scade, e vale per uno scopo e una persona soli. */
export const sfida = (uso: string) => sign([Date.now() + VITA, token(24)].join(':'), `passkey:${uso}`)
/** Da contare una volta sola: chi riceve l'impronta la segna come usata. */
export const usata = (s: string) => `pk:${sha(s).slice(0, 32)}`

function controlla(b: any, uso: string, tipo: string, host: string, origine: string): { dati: Buffer; firmati: Buffer } | null {
  const [exp] = (unsign(String(b.sfida ?? ''), `passkey:${uso}`) ?? '').split(':'); if (!(Number(exp) > Date.now())) return null
  let c: any; const grezzo = buf(b.client); try { c = JSON.parse(grezzo.toString('utf8')) } catch { return null }
  // il browser scrive da sé chi chiede e da dove: un sito che imita questo ha un'altra origine
  if (c?.type !== tipo || c.origin !== origine || c.crossOrigin === true || !same(String(c.challenge), Buffer.from(String(b.sfida)).toString('base64url'))) return null
  const dati = buf(b.auth); if (dati.length < 37 || !dati.subarray(0, 32).equals(createHash('sha256').update(dominio(host)).digest())) return null
  // presente (1) e riconosciuta con impronta, volto o PIN (4): vale come due passaggi, qualcosa che hai e qualcosa che sei
  if ((dati[32] & 5) !== 5) return null
  return { dati, firmati: Buffer.concat([dati, createHash('sha256').update(grezzo).digest()]) }
}
const chiave = (k: string) => { const c = createPublicKey({ key: buf(k), format: 'der', type: 'spki' }); if (!(c.asymmetricKeyType === 'ec' && c.asymmetricKeyDetails?.namedCurve === 'prime256v1') && !(c.asymmetricKeyType === 'rsa' && (c.asymmetricKeyDetails?.modulusLength ?? 0) >= 2048)) throw new Error('chiave'); return c }

/** Una passkey nuova, o null se qualcosa non torna. */
export function registra(b: any, uso: string, host: string, origine: string): Passkey | null {
  const x = controlla(b, uso, 'webauthn.create', host, origine); if (!x || !(x.dati[32] & 64) || x.dati.length < 56) return null
  const l = x.dati.readUInt16BE(53), id = x.dati.subarray(55, 55 + l).toString('base64url'); if (l < 16 || l > 1023 || id !== b.id) return null
  try { chiave(String(b.key)) } catch { return null }
  return { id, name: String(b.name ?? '').replace(/[^\p{L}\p{N} .()_-]/gu, '').trim().slice(0, 40) || 'Passkey', k: String(b.key), n: x.dati.readUInt32BE(33), rp: dominio(host), at: Date.now(), last: 0 }
}
/** Il nuovo contatore, o null se la firma non è buona. */
export function firma(b: any, p: Passkey, host: string, origine: string): number | null {
  const x = controlla(b, 'login', 'webauthn.get', host, origine); if (!x || p.rp !== dominio(host)) return null
  try { if (!verify('sha256', x.firmati, chiave(p.k), buf(b.sig))) return null } catch { return null }
  const n = x.dati.readUInt32BE(33); return p.n && n <= p.n ? null : n
}
