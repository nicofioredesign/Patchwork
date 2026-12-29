import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, scrypt, timingSafeEqual } from 'node:crypto'

const key = (use: string) => createHmac('sha256', secret()).update(use).digest()
/** Chiave da cui derivano firme e cifratura. Online è obbligatoria; in locale basta un valore fisso. */
export const secret = () => {
  const s = process.env.CMS_SECRET || ''
  if (s.length >= 32) return s
  if (process.env.NODE_ENV !== 'production') return s || 'solo-per-lo-sviluppo-in-locale-non-usare-online'
  throw new Error('CMS_SECRET mancante o troppo corta.')
}
export const secretReady = () => process.env.NODE_ENV !== 'production' || (process.env.CMS_SECRET || '').length >= 32
export const token = (bytes = 18) => randomBytes(bytes).toString('base64url')
export const sha = (s: string) => createHash('sha256').update(s).digest('hex')
/** Impronta legata a CMS_SECRET: chi copia solo l'archivio non può provare a indovinare il valore di partenza. */
export const mac = (s: string, use: string) => createHmac('sha256', key(use)).update(s).digest('hex')
export const same = (a: string, b: string) => timingSafeEqual(createHash('sha256').update(a).digest(), createHash('sha256').update(b).digest())

// parametri scrypt indicati da OWASP per chi ha poca memoria: N=2^15, r=8, p=3 (32 MB)
const N = 2 ** 15, R = 8, P = 3
const derive = (pw: string, salt: Buffer, n: number, r: number, p: number) => new Promise<Buffer>((ok, no) => scrypt(pw.normalize('NFKC'), salt, 32, { N: n, r, p, maxmem: 256 * n * r }, (e, k) => e ? no(e) : ok(k)))
export async function hashPassword(pw: string) { const salt = randomBytes(16); return `s1$${N}$${R}$${P}$${salt.toString('base64')}$${(await derive(pw, salt, N, R, P)).toString('base64')}` }
const DUMMY = `s1$${N}$${R}$${P}$${Buffer.alloc(16).toString('base64')}$${Buffer.alloc(32).toString('base64')}`
/** Senza hash fa comunque lo stesso lavoro: dal tempo di risposta non si capisce se l'utente esiste. */
export async function checkPassword(pw: string, hash?: string) {
  const [, n, r, p, salt, want] = (hash ?? DUMMY).split('$'), got = await derive(pw.slice(0, 200), Buffer.from(salt, 'base64'), +n, +r, +p)
  return timingSafeEqual(got, Buffer.from(want, 'base64')) && !!hash
}
export function passwordProblem(pw: string, email = ''): string | null {
  if (pw.length < 12) return 'Usa almeno 12 caratteri.'
  if (pw.length > 200) return 'La password è troppo lunga.'
  if (new Set(pw).size < 6 || (email && pw.toLowerCase().includes(email.split('@')[0].toLowerCase()) && pw.length < 20)) return 'Questa password è troppo facile da indovinare.'
  return null
}

export const sign = (data: string, use: string) => `${data}.${createHmac('sha256', key(use)).update(data).digest('base64url')}`
export function unsign(s: string, use: string): string | null { const i = s.lastIndexOf('.'); if (i < 0) return null; return same(sign(s.slice(0, i), use), s) ? s.slice(0, i) : null }
export function seal(text: string) { const iv = randomBytes(12), c = createCipheriv('aes-256-gcm', key('seal'), iv), d = Buffer.concat([c.update(text, 'utf8'), c.final()]); return [iv, c.getAuthTag(), d].map(b => b.toString('base64url')).join('.') }
export function open(s: string) { const [iv, tag, d] = s.split('.').map(x => Buffer.from(x, 'base64url')), c = createDecipheriv('aes-256-gcm', key('seal'), iv); c.setAuthTag(tag); return Buffer.concat([c.update(d), c.final()]).toString('utf8') }

/* ---------- Codici a tempo (RFC 6238), compatibili con qualsiasi app di autenticazione ---------- */
const A32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'
export const newTotp = () => Array.from(randomBytes(32), b => A32[b & 31]).join('')
const decode32 = (s: string) => { let bits = ''; for (const c of s) bits += A32.indexOf(c).toString(2).padStart(5, '0'); return Buffer.from(bits.match(/.{8}/g)!.map(b => parseInt(b, 2))) }
export function totpAt(sec: string, step: number) {
  const msg = Buffer.alloc(8); msg.writeBigUInt64BE(BigInt(step))
  const h = createHmac('sha1', decode32(sec)).update(msg).digest(), o = h[19] & 15
  return String((h.readUInt32BE(o) & 0x7fffffff) % 1e6).padStart(6, '0')
}
/** Restituisce il passo usato, così lo stesso codice non vale due volte. */
export function checkTotp(sec: string, code: string, after = 0): number | null {
  const now = Math.floor(Date.now() / 30000)
  for (const s of [now, now - 1, now + 1]) if (s > after && same(totpAt(sec, s), code.replace(/\s/g, ''))) return s
  return null
}
