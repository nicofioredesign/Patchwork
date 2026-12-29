/** Cloudflare Access: l'accesso lo fa Cloudflare (Google, codice via email…), qui si controlla solo che la firma sia autentica. */
const team = () => (process.env.CMS_ACCESS_TEAM || '').replace(/^https?:\/\//, '').replace(/\/$/, ''), aud = () => process.env.CMS_ACCESS_AUD || ''
export const accessOn = () => !!team() && !!aud()

let keys: { at: number; map: Map<string, CryptoKey> } = { at: 0, map: new Map() }
async function keyFor(kid: string) {
  if (!keys.map.has(kid) && Date.now() - keys.at > 30_000 || Date.now() - keys.at > 36e5) {
    const r = await fetch(`https://${team()}/cdn-cgi/access/certs`, { cache: 'no-store' }); if (!r.ok) throw new Error(`Access certs ${r.status}`)
    const list = (await r.json()).keys as (JsonWebKey & { kid: string })[]
    keys = { at: Date.now(), map: new Map(await Promise.all(list.map(async k => [k.kid, await crypto.subtle.importKey('jwk', { kty: k.kty, n: k.n, e: k.e }, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify'])] as const))) }
  }
  return keys.map.get(kid)
}
/** Restituisce l'email verificata, oppure null. */
export async function accessEmail(jwt: string | null): Promise<string | null> {
  const p = (jwt ?? '').split('.'); if (p.length !== 3) return null
  try {
    const part = (s: string) => JSON.parse(Buffer.from(s, 'base64url').toString('utf8')), h = part(p[0]), c = part(p[1])
    if (h.alg !== 'RS256') return null
    const key = await keyFor(String(h.kid)); if (!key) return null
    if (!(await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, Buffer.from(p[2], 'base64url'), new TextEncoder().encode(`${p[0]}.${p[1]}`)))) return null
    const t = Date.now() / 1000, auds = Array.isArray(c.aud) ? c.aud : [c.aud]
    if (!auds.includes(aud()) || c.iss !== `https://${team()}` || !(c.exp > t) || (c.nbf ?? 0) > t + 60) return null
    return typeof c.email === 'string' && c.email ? c.email.toLowerCase() : null
  } catch (e) { console.error('[cms] Access', e); return null }
}
