import { cookies, headers } from 'next/headers'
import { after } from 'next/server'
import { PERSONE, type Persona, type Role } from '../core/guard.ts'
import { accessEmail, accessOn } from './access.ts'
import { checkPassword, checkTotp, hashPassword, mac, newTotp, open, passwordProblem, same, seal, secretReady, sha, sign, token, unsign } from './crypto.ts'
import { hosting } from './hosting.ts'
import { andata, googleOn, ritorno } from './google.ts'
import { mailOn, mailReady, sendMail } from './mail.ts'
import { dominio, firma, registra, sfida, usata } from './passkey.ts'
import { getStore, type GuestLink, type User } from './store.ts'

const prod = () => process.env.NODE_ENV === 'production'
// __Host-: il browser accetta il cookie solo in HTTPS, solo da questo host e non lo passa agli altri sottodomini
const COOKIE = () => prod() ? '__Host-cms' : 'cms', DEVICE = () => `${COOKIE()}-d`, IDLE = 24 * 36e5, MAX = 14 * 864e5
export class AuthError extends Error { constructor(m: string, public status = 401) { super(m) } }
export interface Who { role: Role; id: string; name: string; email: string; /** quando è entrato davvero, con password, Google o link */ iat?: number; /** ospite entrato con un link */ guest?: { exp: number }; publish?: boolean; testi?: boolean; sid?: string; /** AI collegata da una persona: non può fare più di lei */ per?: { role: Persona; publish?: boolean; testi?: boolean } }
const LOCAL: Who = { role: 'full', id: 'local', name: 'In locale', email: '' }

const env = () => ({ email: (process.env.CMS_OWNER_EMAIL || '').trim().toLowerCase(), pw: process.env.CMS_PASSWORD || '' })
export const local = (host: string) => /^(localhost|127\.0\.0\.1|\[::1\]|[\w-]+\.localhost)(:\d+)?$/.test(host)
/** Senza password lo studio è aperto solo in sviluppo e solo da questo computer. */
export const isOpen = (host: string) => !prod() && !env().pw && local(host)
/** Il server di sviluppo risponde anche alla rete locale, e l'intestazione Host si può scrivere a mano: conta da dove arriva davvero la connessione. */
export const here = async () => ((await headers()).get('x-forwarded-for') ?? '').split(',').every(x => /^(::1|(::ffff:)?127\.\d+\.\d+\.\d+)?$/.test(x.trim()))
export const setupProblem = () => accessOn() ? (env().email ? null : 'Imposta CMS_OWNER_EMAIL nelle variabili del progetto.') : !env().email || (!env().pw && !mailOn() && !googleOn()) ? 'Mancano le variabili per entrare: lancia npm run cms:accesso e segui i passaggi.' : prod() && env().pw && passwordProblem(env().pw) ? `CMS_PASSWORD: ${passwordProblem(env().pw)}` : !secretReady() ? 'Imposta CMS_SECRET, lunga almeno 32 caratteri.' : null
/** Con CMS_HOST lo studio esiste solo lì: sul dominio pubblico risponde "non trovato". */
const is = (host: string, want?: string) => !!want && host.toLowerCase() === want.toLowerCase()
export const hostAllowed = (host: string) => !process.env.CMS_HOST || is(host, process.env.CMS_HOST) || is(host, process.env.CMS_GUEST_HOST)
/** Indirizzo riservato ai link, per chi protegge lo studio con Cloudflare Access: lì si entra solo con un link valido. */
export const guestHost = (host: string) => is(host, process.env.CMS_GUEST_HOST) && !is(host, process.env.CMS_HOST)
export const linksReady = () => accessOn() && !process.env.CMS_GUEST_HOST ? 'access' : !secretReady() ? 'secret' : null

const byEmail = async (email: string) => (await getStore().users()).find(u => u.email === email)
/** Il titolare è chi sta in CMS_OWNER_EMAIL adesso: se consegni il sito a un'altra persona, chi c'era prima diventa un utente come gli altri. */
const isOwner = (u: User) => u.email === env().email
export const publicUser = (u: User) => ({ id: u.id, email: u.email, name: u.name, role: u.role, publish: u.role !== 'view' && u.publish !== false, testi: u.role === 'seo' && !!u.testi, owner: isOwner(u), twoFactor: !!u.totp, pw: !!u.hash, google: u.google?.email, lastLogin: u.lastLogin, apps: (u.apps ?? []).filter(a => a.sv === u.sv).map(({ id, name, at, last }) => ({ id, name, at, last })), keys: (u.keys ?? []).map(({ id, name, at, last, rp }) => ({ id, name, at, last, rp })) })

const jar = (maxAge: number) => ({ httpOnly: true, sameSite: 'strict' as const, secure: prod(), path: '/', maxAge })
async function start(u: { id: string; sv: number }, iat = Date.now(), until = Infinity, sid = token(9)) {
  const exp = Math.min(Date.now() + IDLE, iat + MAX, until)
  ;(await cookies()).set(COOKIE(), sign([exp, iat, u.id, u.sv, sid].join(':'), 'session'), jar(Math.floor((exp - Date.now()) / 1000)))
}
export async function session(renew = false): Promise<(Who & { user?: User }) | null> {
  const host = (await headers()).get('host') ?? ''
  if (!hostAllowed(host)) return null
  if (guestHost(host)) return secretReady() ? fromCookie(renew, true) : null
  if (isOpen(host) && !accessOn()) return await here() ? LOCAL : null
  if (setupProblem()) return null
  if (accessOn()) {
    const email = await accessEmail((await headers()).get('cf-access-jwt-assertion')); if (!email) return null
    let user = await byEmail(email)
    // Access decide chi arriva fin qui; cosa può fare lo decide l'elenco utenti. Chi non c'è, non entra
    if (!user && email === env().email) { user = { id: `u${token(6)}`, email, name: email.split('@')[0], role: 'full', owner: true, hash: '', sv: 1 }; try { await getStore().addUser(user) } catch { user = await byEmail(email) } }
    return user ? { role: user.role, publish: user.publish, testi: user.testi, id: user.id, name: user.name, email, user } : null
  }
  return fromCookie(renew, false)
}
async function fromCookie(renew: boolean, onlyGuests: boolean): Promise<(Who & { user?: User }) | null> {
  const data = unsign((await cookies()).get(COOKIE())?.value ?? '', 'session'); if (!data) return null
  const [exp, iat, id, sv, sid] = data.split(':'); if (!sid) return null
  const closed = (x: { out?: [string, number][] }) => !!x.out?.some(o => o[0] === sid)
  if (Number(exp) < Date.now() || Number(iat) + MAX < Date.now()) return null
  if (id[0] === 'L') {
    // anche il link si rilegge ogni volta: revocarlo o farlo scadere butta fuori subito
    const l = (await getStore().links()).find(x => x.id === id); if (!l || String(l.sv) !== sv || l.exp < Date.now() || closed(l) || !(await vouched(l))) return null
    if (renew && Number(exp) < l.exp && Number(exp) - Date.now() < IDLE / 2) await start(l, Number(iat), l.exp, sid)
    return { role: l.role, id: l.id, name: l.name, email: `${l.name} (link)`, guest: { exp: l.exp }, publish: l.publish, testi: l.testi, sid }
  }
  if (onlyGuests) return null
  // l'utente si rilegge ogni volta: se lo elimini o chiudi le sue sessioni, è fuori subito
  const user = (await getStore().users()).find(u => u.id === id)
  if (!user || String(user.sv) !== sv || closed(user)) return null
  if (renew && Number(exp) - Date.now() < IDLE / 2) await start(user, Number(iat), Infinity, sid)
  return { role: user.role, publish: user.publish, testi: user.testi, id: user.id, name: user.name, email: user.email, user, sid, iat: Number(iat) }
}
/** Un link vale finché chi l'ha creato ha ancora accesso completo. */
const vouched = async (l: GuestLink) => (await getStore().users()).some(u => u.id === l.byId && u.role === 'full')
/** Due barriere contro le richieste partite da un altro sito: intestazione dedicata e origine uguale all'host. */
export function sameOrigin(req: Request, host: string) {
  if (req.headers.get('x-cms') !== '1') return false
  const o = req.headers.get('origin'); if (!o) return true
  try { return new URL(o).host === host } catch { return false }
}
/** Chi lavora al sito non è un visitatore. Lo studio sta di solito su cms.nomedominio.it e il suo cookie di accesso, giustamente, non esce da lì:
 *  questo è un segno a parte, senza nessun dato, che il browser mostra anche al sito pubblico. '1' = non contare, '0' = contami lo stesso. */
const MINE = 'cms-mio'
export async function mine(set?: boolean): Promise<boolean> {
  const jarOf = await cookies(), old = jarOf.get(MINE)?.value, off = set ?? old !== '0', up = (process.env.CMS_HOST ?? '').split(':')[0].split('.').slice(1)
  // si rinnova a ogni apertura dello studio, così non scade finché ci lavori
  jarOf.set(MINE, off ? '1' : '0', { httpOnly: true, sameSite: 'lax', secure: prod(), path: '/', maxAge: 400 * 86400, ...(up.length > 1 ? { domain: up.join('.') } : {}) }); return off
}
export const insider = async () => { const c = await cookies(), m = c.get(MINE)?.value; return m ? m === '1' : !!c.get(COOKIE()) }
export async function whoIs(req: Request): Promise<(Who & { user?: User }) | null> {
  const host = req.headers.get('host') ?? '', auth = req.headers.get('authorization'), key = process.env.CMS_TOKEN || ''
  if (!hostAllowed(host)) return null
  if (auth && guestHost(host)) return null // l'AI passa dall'indirizzo principale, dietro Access
  if (auth) return key.length >= 24 && same(auth.replace(/^Bearer /, ''), key) ? { role: 'ai', id: 'ai', name: 'AI', email: '' } : null
  if (req.method !== 'GET' && !sameOrigin(req, host)) return null
  if (isOpen(host) && !accessOn() && await here() && req.headers.get('x-cms-client') === 'mcp') return { role: 'ai', id: 'ai', name: 'AI', email: '' }
  return session(req.method === 'GET')
}

/** L'indirizzo di chi chiama, preso solo dall'intestazione che scrive l'hosting: le altre le può inventare chiunque per aggirare i limiti. */
export const ip = async () => {
  const h = await headers(), via = h.get('x-forwarded-for')?.split(','), own = process.env.CMS_IP_HEADER
  const v = own ? h.get(own) : { cloudflare: h.get('cf-connecting-ip'), vercel: h.get('x-real-ip'), netlify: h.get('x-nf-client-connection-ip'), server: via?.at(-1), locale: via?.at(-1) }[hosting()]
  return sha((v ?? 'sconosciuto').trim()).slice(0, 16)
}
/** Un browser da cui l'utente è già entrato: ha un conteggio suo, così chi tenta a caso da fuori non può chiudere fuori il titolare. */
const device = async (id?: string) => { const c = (await cookies()).get(DEVICE())?.value; return id && c && unsign(c, 'device') === id ? `d:${sha(c).slice(0, 24)}` : null }
async function throttle(email: string, id?: string): Promise<number> {
  const s = getStore(), who = sha(email).slice(0, 16), from = await ip(), known = await device(id), ms = 15 * 6e4, stop = () => new AuthError('Troppi tentativi. Riprova tra 15 minuti.', 429)
  if (known) { const n = await s.attempts(known, ms); if (n > 10) throw stop(); return n }
  // il limite stretto vale per utente e indirizzo insieme; quello generale protegge il calcolo delle password
  const [pair, user, net, all] = await Promise.all([`p:${who}:${from}`, `u:${who}`, `ip:${from}`, 'all'].map(k => s.attempts(k, ms)))
  if (pair > 8 || user > 50 || net > 40 || all > 400) throw stop()
  return pair
}
const forgive = async (email: string, id: string) => { const who = sha(email).slice(0, 16), s = getStore(), d = await device(id); for (const k of [`p:${who}:${await ip()}`, `u:${who}`, ...(d ? [d] : [])]) await s.clearAttempts(k) }

/** Il primo accesso del titolare usa le variabili del progetto. Cambiarle in seguito serve a rientrare se perdi password o telefono. */
async function owner(pw: string): Promise<User | null> {
  // senza CMS_PASSWORD il titolare entra dal link nell'email o con Google: una password vuota non deve valere
  if (!env().pw) return null
  const e = env(), old = await byEmail(e.email), mark = mac(`${e.email}:${e.pw}`, 'env')
  // la seconda forma è quella delle prime versioni del kit: chi aggiorna non deve ritrovarsi valida la password iniziale
  if (old?.envMark === mark || old?.envMark === sha(`${e.email}:${e.pw}`) || !same(pw, e.pw)) return null
  const set = { role: 'full' as const, owner: true, hash: await hashPassword(pw), envMark: mark, totp: undefined, recovery: undefined, lastStep: undefined, reset: undefined, keys: undefined, google: undefined }
  if (old) return getStore().updateUser(old.id, cur => ({ ...cur, ...set, sv: cur.sv + 1 }))
  const u: User = { id: `u${token(6)}`, email: e.email, name: e.email.split('@')[0], sv: 1, ...set }
  await getStore().addUser(u); return u
}
export async function login(email: string, pw: string): Promise<{ ok: true } | { ticket: string }> {
  const bad = setupProblem(); if (bad) throw new AuthError(bad, 503)
  email = email.trim().toLowerCase().slice(0, 200)
  const found = await byEmail(email), n = await throttle(email, found?.id), good = await checkPassword(pw, found?.hash || undefined)
  const u = good ? found! : email === env().email ? await owner(pw) : null
  // nel registro finiscono solo gli account veri e non ogni tentativo: altrimenti basterebbe insistere per cancellare le voci vecchie
  if (!u) { if ((found || email === env().email) && (n === 1 || n === 8)) await getStore().log({ who: email, what: n === 8 ? 'Accesso non riuscito, 8 volte' : 'Accesso non riuscito' }); throw new AuthError('Email o password non corretta.') }
  if (u.totp) return { ticket: ticket(u) }
  await enter(u)
  return { ok: true }
}
const ticket = (u: User) => sign([Date.now() + 5 * 6e4, u.id, u.sv].join(':'), 'ticket')
/** use controlla e consuma il codice usato, nella stessa scrittura: lo stesso codice non può valere due volte. */
async function enter(u: User, use: (cur: User) => Partial<User> | null = () => ({})) {
  const done = await getStore().updateUser(u.id, cur => { const x = cur.sv === u.sv && cur.hash === u.hash ? use(cur) : null; return x && { ...cur, ...x, ...(isOwner(cur) ? { role: 'full' as const, owner: true } : {}), lastLogin: new Date().toISOString() } })
  if (!done) throw new AuthError('Codice già usato, oppure accesso cambiato nel frattempo. Riprova.')
  // al primo accesso l'impronta vecchia passa alla forma nuova, che senza CMS_SECRET non si può provare a indovinare
  const e = env(); if (done.envMark && done.envMark === sha(`${e.email}:${e.pw}`)) await getStore().updateUser(done.id, cur => ({ ...cur, envMark: mac(`${e.email}:${e.pw}`, 'env') }))
  await start(done); await forgive(u.email, u.id)
  ;(await cookies()).set(DEVICE(), sign(u.id, 'device'), jar(180 * 86400))
  await getStore().log({ who: u.email, what: 'Accesso' })
}
export async function second(ticket: string, code: string) {
  const [exp, id, sv] = (unsign(ticket, 'ticket') ?? '').split(':')
  const u = Number(exp) > Date.now() ? (await getStore().users()).find(x => x.id === id && String(x.sv) === sv) : null
  if (!u?.totp) throw new AuthError('Il tempo è scaduto: accedi di nuovo.', 410)
  const n = await throttle(u.email, u.id), step = checkTotp(open(u.totp), code, u.lastStep), plain = code.trim().toLowerCase(), rec = [mac(plain, 'recovery'), sha(plain)], spare = !step && !!u.recovery?.some(x => rec.includes(x))
  if (!step && !spare) { if (n === 1 || n === 8) await getStore().log({ who: u.email, what: 'Codice di verifica errato' }); throw new AuthError('Codice non corretto.') }
  await enter(u, cur => step ? (cur.lastStep ?? 0) < step ? { lastStep: step } : null : cur.recovery?.some(x => rec.includes(x)) ? { recovery: cur.recovery.filter(x => !rec.includes(x)) } : null)
}
// un cookie __Host- si cancella solo ripetendo Secure e Path, altrimenti il browser ignora la richiesta
export async function logout(who?: Who) {
  // la sessione si chiude anche sul server: una copia del cookie non vale più
  const close = <T extends { out?: [string, number][] }>(x: T): T => ({ ...x, out: [...(x.out ?? []).filter(o => o[1] > Date.now()).slice(-60), [who!.sid!, Date.now() + IDLE]] })
  if (who?.sid) await (who.guest ? getStore().updateLink(who.id, close) : getStore().updateUser(who.id, close))
  ;(await cookies()).set(COOKIE(), '', jar(0))
}

/* ---------- Passkey ---------- */
const origine = (host: string) => `${local(host) ? 'http' : 'https'}://${host}`
/** Una sfida vale una volta: chi copia una firma non la può ripetere. */
const nuova = async (s: unknown) => await getStore().attempts(usata(String(s ?? '')), 10 * 6e4) === 1
export async function passkeyStart(host: string) { if (setupProblem()) throw new AuthError(setupProblem()!, 503); return { sfida: sfida('login'), rp: dominio(host) } }
/** Si entra senza scrivere nulla: chi sei lo dice la chiave. Il dispositivo ha già chiesto impronta, volto o PIN, quindi non serve il codice dal telefono. */
export async function passkeyLogin(b: any, host: string) {
  const s = getStore(), no = () => new AuthError('Passkey non riconosciuta. Entra con email e password.', 401)
  if (await s.attempts(`pkl:${await ip()}`, 15 * 6e4) > 40) throw new AuthError('Troppi tentativi. Riprova tra 15 minuti.', 429)
  const u = (await s.users()).find(x => x.keys?.some(k => k.id === b.id)), p = u?.keys?.find(k => k.id === b.id), n = p ? firma(b, p, host, origine(host)) : null
  if (!u || !p || n === null || !(await nuova(b.sfida))) throw no()
  await enter(u, cur => cur.keys?.some(k => k.id === p.id && k.n === p.n) ? { keys: cur.keys.map(k => k.id === p.id ? { ...k, n, last: Date.now() } : k) } : null)
}

/* ---------- Google ---------- */
const GB = () => `${COOKIE()}-g`, tornaA = (host: string) => `${origine(host)}/api/cms/login-google`, studioDi = (host: string) => `${origine(host)}${process.env.CMS_HOST ? '/' : '/studio'}`
// Lax: il ritorno parte dal sito di Google, e un biscotto Strict non arriverebbe
const gjar = (maxAge: number) => ({ ...jar(maxAge), sameSite: 'lax' as const })
/** Il titolare di oggi, creato la prima volta che dimostra di avere la sua casella. */
async function titolare(): Promise<User | undefined> {
  const e = env(), c = await byEmail(e.email); if (c || !e.email) return c
  const u: User = { id: `u${token(6)}`, email: e.email, name: e.email.split('@')[0], role: 'full', owner: true, hash: '', sv: 1 }
  try { await getStore().addUser(u); return u } catch { return byEmail(e.email) }
}
export async function googleStart(host: string, u?: User) {
  if (setupProblem()) throw new AuthError(setupProblem()!, 503); if (!googleOn()) throw new AuthError('L\'accesso con Google non è attivo su questo sito.', 409)
  const a = andata(tornaA(host), u ? `${u.id}|${u.sv}` : ''); (await cookies()).set(GB(), a.biscotto, gjar(a.dura)); return { url: a.url }
}
/** Google rimanda qui. Si torna sempre allo studio: com'è andata sta dopo il #, che non finisce nei log. */
export async function googleBack(req: Request, host: string): Promise<string> {
  const s = getStore(), c = await cookies(), b = c.get(GB())?.value ?? '', fine = (x: string) => `${studioDi(host)}#${x}`; c.set(GB(), '', gjar(0))
  if (setupProblem() || !googleOn() || await s.attempts(`g:${await ip()}`, 15 * 6e4) > 40) return fine('google=no')
  const q = new URL(req.url).searchParams; if (q.get('error')) return fine('google=annullato')
  const r = await ritorno(q, b, tornaA(host)).catch(e => { console.error('[cms] google', e?.message ?? e); return null }); if (!r) return fine('google=no')
  const { chi, uso } = r, users = await s.users(), suo = users.find(x => x.google?.sub === chi.sub), g = { sub: chi.sub, email: chi.email }
  if (uso) {
    const [id, sv] = uso.split('|'); if (suo && suo.id !== id) return fine('google=occupato')
    const done = await s.updateUser(id, cur => String(cur.sv) === sv ? { ...cur, google: g } : null); if (!done) return fine('google=no')
    await s.log({ who: done.email, what: 'Account Google collegato' }); return fine('google=ok')
  }
  let u = suo
  if (!u) {
    // la prima volta conta l'email, ma solo se ne risponde Google: un vecchio indirizzo aziendale può essere passato a un'altra persona
    const x = chi.email === env().email && chi.sicuro ? await titolare() : users.find(x => x.email === chi.email)
    if (!x) return fine('google=sconosciuto'); if (!chi.sicuro || x.google) return fine('google=collega'); u = x
  }
  if (u.totp) return fine(`codice=${ticket(u)}`)
  try { await enter(u, () => ({ google: g })) } catch { return fine('google=no') }
  return fine('google=entrato')
}
/** Che cosa mostrare nella pagina d'accesso. Non dice chi ha un account, solo se il titolare deve ancora crearlo. */
export async function porte(host: string) {
  const no = setupProblem(), mail = !no && !!studioUrl(host) && await mailReady(), t = mail ? await byEmail(env().email) : undefined
  return { google: !no && googleOn(), mail, nuovo: mail && !t?.lastLogin && !env().pw }
}

/** Ingresso con un link temporaneo. Il codice arriva nel corpo della richiesta, mai nell'indirizzo: non resta nei log. */
export async function enterLink(code: string) {
  if (!secretReady()) throw new AuthError('Imposta CMS_SECRET, lunga almeno 32 caratteri.', 503)
  const s = getStore(); if (await s.attempts(`link:${await ip()}`, 15 * 6e4) > 20) throw new AuthError('Troppi tentativi. Riprova tra 15 minuti.', 429)
  const l = (await s.links()).find(x => same(x.hash, sha(code)))
  if (!l || l.exp < Date.now() || !(await vouched(l))) throw new AuthError('Questo link è scaduto o è stato revocato. Chiedine uno nuovo a chi te l\'ha mandato.')
  // si conta e si controlla nella stessa scrittura: se due aprono insieme un link singolo entra uno solo, e un link revocato non torna in vita
  const used = await s.updateLink(l.id, cur => cur.once && cur.uses > 0 ? null : { ...cur, uses: cur.uses + 1, lastUse: new Date().toISOString() })
  if (!used) throw new AuthError(l.once ? 'Questo link valeva per un solo accesso ed è già stato usato.' : 'Questo link è stato revocato.')
  await start(l, Date.now(), l.exp); await s.log({ who: `${l.name} (link)`, what: 'Accesso con link temporaneo' })
}
export const publicLink = ({ hash: _h, sv: _s, out: _o, v: _v, byId: _b, ...l }: GuestLink) => l
export const guestOrigin = (host: string) => { const h = process.env.CMS_GUEST_HOST || process.env.CMS_HOST || host; return `${prod() && !/^(localhost|127\.0\.0\.1|[\w.-]+\.localhost)(:\d+)?$/.test(h) ? 'https' : 'http'}://${h}${process.env.CMS_HOST ? '/' : '/studio'}` }

/* ---------- Password dimenticata ---------- */
const HALF = 30 * 6e4, TRE = 3 * 864e5, sito = () => getStore().draft().then(d => d.site.lang, () => 'it')
/** Il dominio che l'hosting dichiara da sé, nelle sue variabili: non lo può cambiare chi fa la richiesta. */
const suo = () => { const h = hosting() === 'vercel' ? process.env.VERCEL_PROJECT_PRODUCTION_URL : hosting() === 'netlify' ? (process.env.URL ?? '').replace(/^https?:\/\//, '') : ''; return h && /^[a-z\d.-]+$/i.test(h) ? h : '' }
/** L'indirizzo dello studio da mettere nell'email. Mai quello scritto nella richiesta né quello del sito, che si possono cambiare: un link verso un altro dominio regalerebbe il codice. */
const studioUrl = (host: string) => { const h = process.env.CMS_HOST, own = process.env.CMS_STUDIO_URL || ''; return h ? `${local(h) ? 'http' : 'https'}://${h}/` : /^https:\/\/[^\s?#]+$/.test(own) ? own : suo() ? `https://${suo()}/studio` : !prod() && local(host) ? `http://${host}/studio` : '' }
/** Scrive a una persona il link per scegliere la password. Chi non ne ha mai avuta una crea il suo accesso. */
async function scrivi(u: User, base: string, dura: number, da = ''): Promise<void> {
  const code = token(32), done = await getStore().updateUser(u.id, cur => ({ ...cur, reset: { h: mac(code, 'reset'), exp: Date.now() + dura } })); if (!done) throw new Error('Utente non trovato.')
  const vale = dura === HALF ? 'Il link vale 30 minuti e una volta sola.' : 'Il link vale 3 giorni e una volta sola.', url = `${base}#${done.hash ? 'nuova-password' : 'crea-accesso'}=${u.id}.${code}`
  await (done.hash ? sendMail(u.email, 'Reimposta la password dello studio', [`Ciao ${u.name}, qualcuno ha chiesto di reimpostare la password del tuo account nello studio.`, vale, 'Se non sei stato tu, ignora questa email: la password resta quella di prima.'], { text: 'Scegli una nuova password', url }, await sito())
    : sendMail(u.email, 'Crea il tuo accesso allo studio', [da ? `Ciao ${u.name}, ${da} ti ha dato accesso allo studio del sito.` : `Ciao ${u.name}, qui crei il tuo accesso allo studio del sito.`, vale, 'Se non te lo aspettavi, ignora questa email.'], { text: 'Crea il tuo accesso', url }, await sito()))
}
/** Risponde sempre allo stesso modo e nello stesso tempo: da qui non si scopre chi ha un account. */
export async function forgot(email: string, host: string) {
  if (setupProblem()) throw new AuthError(setupProblem()!, 503)
  const base = studioUrl(host); if (!base || !(await mailReady())) throw new AuthError('Il recupero via email non è attivo su questo sito. Chiedi al titolare di reimpostare la password. Se il titolare sei tu, scrivi una CMS_PASSWORD nuova nelle variabili del progetto.', 409)
  const s = getStore(); email = email.trim().toLowerCase().slice(0, 200)
  if (await s.attempts(`rip:${await ip()}`, 36e5) > 10) throw new AuthError('Troppe richieste. Riprova tra un\'ora.', 429)
  const many = await s.attempts(`r:${sha(email).slice(0, 16)}`, 36e5) > 3
  after(async () => {
    const u = many ? undefined : email === env().email ? await titolare() : await byEmail(email); if (!u) return
    try {
      await scrivi(u, base, HALF)
      await s.log({ who: u.email, what: u.hash ? 'Chiesto il recupero della password' : 'Chiesto il link per creare l\'accesso' })
    } catch (e: any) { console.error('[cms] email', e?.message ?? e); await s.log({ who: u.email, what: 'Email di recupero non inviata: controlla le variabili CMS_MAIL' }) }
  })
  return { ok: true }
}
/** Il link cambia solo la password. Se la verifica in due passaggi è attiva, per entrare serve comunque il codice dal telefono. */
export async function resetPassword(link: string, next: string) {
  const s = getStore(); if (await s.attempts(`rset:${await ip()}`, 15 * 6e4) > 20) throw new AuthError('Troppi tentativi. Riprova tra 15 minuti.', 429)
  const i = link.indexOf('.'), id = link.slice(0, i), h = mac(link.slice(i + 1), 'reset'), u = i > 0 ? (await s.users()).find(x => x.id === id) : undefined, valid = (x?: User) => !!x?.reset && x.reset.exp > Date.now() && same(x.reset.h, h), old = () => new AuthError('Questo link è scaduto o è già stato usato. Chiedine uno nuovo.', 410)
  if (!valid(u)) throw old()
  const no = passwordProblem(next, u!.email); if (no) throw new AuthError(no, 422)
  const hash = await hashPassword(next), done = await s.updateUser(id, cur => valid(cur) ? { ...cur, hash, sv: cur.sv + 1, out: [], reset: undefined, /* chi si riprende l'account non sa chi altro ci aveva messo una passkey o un account Google */ keys: undefined, google: undefined } : null); if (!done) throw old()
  await forgive(done.email, done.id); await s.log({ who: done.email, what: u!.hash ? 'Password reimpostata via email' : 'Accesso creato' }); const lang = await sito()
  if (u!.hash) after(() => sendMail(done.email, 'La password dello studio è cambiata', [`Ciao ${done.name}, la password del tuo account è appena stata cambiata e tutte le sessioni aperte sono state chiuse.`, 'Se non sei stato tu, chiedi subito al titolare del sito di bloccare il tuo accesso.'], undefined, lang).catch(e => console.error('[cms] email', e?.message ?? e)))
  // il link dimostra che la casella è sua: chiedere subito la password appena scelta non aggiunge niente
  if (!done.totp) await enter(done)
  return { email: done.email, twoFactor: !!done.totp }
}

/* ---------- Account e utenti ---------- */
/** Un ruolo che non esiste vale il più stretto: mai più permessi di quelli chiesti. */
const asRole = (r: unknown): Persona => PERSONE.find(x => x === r) ?? 'view'
const NOMI: Record<Persona, string> = { full: 'Admin', design: 'Design', content: 'Contenuti', seo: 'SEO', view: 'Sola visione' }
/** Ruolo e i due permessi a parte. L'Admin pubblica sempre, chi guarda mai. */
const permessi = (b: any) => { const role = asRole(b.role); return { role, publish: role === 'full' || (role !== 'view' && b.publish !== false), testi: role === 'seo' && b.testi === true } }
const detto = (p: ReturnType<typeof permessi>) => `${NOMI[p.role]}${p.testi ? ', anche i testi' : ''}${p.role === 'full' || p.role === 'view' ? '' : p.publish ? ', può pubblicare' : ', non pubblica'}`
/** Per le azioni delicate non basta la sessione: si richiede la password. Chi entra solo con Google non ne ha una: deve essere entrato da poco. */
const POCO = 15 * 6e4
async function confirm(u: User, pw: string, iat = 0) { if (accessOn()) return; if (!u.hash) { if (iat + POCO > Date.now()) return; throw new AuthError('Per confermare che sei tu, esci e rientra con Google.', 403) } await throttle(u.email, u.id); if (!(await checkPassword(pw, u.hash))) throw new AuthError('La password attuale non è corretta.', 403); await forgive(u.email, u.id) }
/** Scrive solo se l'utente non è cambiato da quando ha fatto la richiesta: chi viene rimosso o disconnesso intanto non torna dentro. */
const revise = async (u: User, set: (cur: User) => Partial<User>) => await getStore().updateUser(u.id, cur => cur.sv === u.sv ? { ...cur, ...set(cur) } : null) ?? (() => { throw new AuthError('L\'accesso è cambiato nel frattempo. Ricarica la pagina.', 409) })()
/** Se una persona perde l'accesso completo, i link che ha creato si spengono con lei. */
async function dropLinks(id: string) { for (const l of await getStore().links()) if (l.byId === id) await getStore().deleteLink(l.id) }
/** Lo stesso per le pubblicazioni che aveva programmato, se non può più pubblicare. */
async function dropPlans(id: string) { for (const p of await getStore().plans(true)) if (p.byId === id) await getStore().dropPlan(p.id) }
/** L'invito parte per email. Se non parte, resta la password provvisoria: nessuno rimane fuori per colpa della posta. */
async function invita(id: string, base: string, da: string): Promise<{ inviata: true } | { password: string; perche: string }> {
  const s = getStore(), u = (await s.users()).find(x => x.id === id)!
  try { await scrivi(u, base, TRE, da); return { inviata: true } } catch (e: any) {
    console.error('[cms] email', e?.message ?? e); const password = token(12), hash = await hashPassword(password)
    await s.updateUser(id, cur => ({ ...cur, hash, reset: undefined })); return { password, perche: 'L\'email non è partita: controlla il servizio di invio.' }
  }
}
export async function account(u: User | undefined, action: string, b: any, host = '', iat = 0): Promise<unknown> {
  const s = getStore(), conferma = () => confirm(u!, String(b.current ?? ''), iat)
  if (!u) throw new AuthError('In locale, senza password, non ci sono utenti da gestire.', 400)
  if (action === 'app-remove') { const a = u.apps?.find(x => x.id === b.id); await revise(u, cur => ({ apps: cur.apps?.filter(x => x.id !== b.id) })); if (a) await s.log({ who: u.email, what: `Scollegato ${a.name}` }); return { ok: true } }
  if (accessOn() && !/^(user|link)-/.test(action)) throw new AuthError('Password e verifica in due passaggi si gestiscono in Cloudflare Access.', 400)
  if (accessOn() && ['user-reset', 'user-sessions'].includes(action)) throw new AuthError('Password e dispositivi si gestiscono in Cloudflare Access.', 400)
  if (action === 'password') {
    await conferma()
    const no = passwordProblem(String(b.next ?? ''), u.email); if (no) throw new AuthError(no, 422)
    const hash = await hashPassword(b.next); await start(await revise(u, cur => ({ hash, sv: cur.sv + 1, out: [], reset: undefined }))); await s.log({ who: u.email, what: 'Password cambiata' }); return { ok: true }
  }
  if (action === 'google-start') { await conferma(); return googleStart(host, u) }
  if (action === 'google-remove') {
    if (!u.hash && !u.keys?.length) throw new AuthError('Prima scegli una password: senza, resteresti fuori.', 409)
    await revise(u, () => ({ google: undefined })); await s.log({ who: u.email, what: 'Account Google scollegato' }); return { ok: true }
  }
  if (action === 'sessions') { await start(await revise(u, cur => ({ sv: cur.sv + 1, out: [] }))); await s.log({ who: u.email, what: 'Chiuse le altre sessioni' }); return { ok: true } }
  if (action === '2fa-start') {
    // chi trova un computer aperto non deve poter agganciare il proprio telefono
    if (u.totp) throw new AuthError('È già attiva: per cambiare telefono disattivala prima.', 409)
    await conferma()
    const sec = newTotp(); return { secret: sec, pending: seal([u.id, sec, u.sv, Date.now() + 15 * 6e4].join(':')), uri: `otpauth://totp/${encodeURIComponent(`Patchwork:${u.email}`)}?secret=${sec}&issuer=Patchwork` }
  }
  if (action === '2fa-confirm') {
    await throttle(u.email, u.id)
    const [id, sec, sv, exp] = (() => { try { return open(String(b.pending ?? '')).split(':') } catch { return [] } })(), step = id === u.id && Number(sv) === u.sv && Number(exp) > Date.now() && !u.totp ? checkTotp(sec, String(b.code ?? '')) : null
    if (!step) throw new AuthError('Codice non corretto: controlla che l\'ora del telefono sia automatica.', 422)
    const codes = Array.from({ length: 8 }, () => token(6).toLowerCase().replace(/[^a-z0-9]/g, 'x'))
    await revise(u, () => ({ totp: seal(sec), lastStep: step, recovery: codes.map(c => mac(c, 'recovery')) })); await s.log({ who: u.email, what: 'Verifica in due passaggi attivata' })
    return { codes }
  }
  if (action === '2fa-off') { await conferma(); await revise(u, () => ({ totp: undefined, recovery: undefined, lastStep: undefined })); await s.log({ who: u.email, what: 'Verifica in due passaggi disattivata' }); return { ok: true } }

  if (action === 'passkey-start') { await conferma(); if ((u.keys?.length ?? 0) >= 10) throw new AuthError('Hai già 10 passkey: togline una.', 422); return { sfida: sfida(`${u.id}:${u.sv}`), rp: dominio(host), user: Buffer.from(u.id).toString('base64url'), escludi: (u.keys ?? []).filter(k => k.rp === dominio(host)).map(k => k.id) } }
  if (action === 'passkey-add') {
    const p = registra(b, `${u.id}:${u.sv}`, host, origine(host)); if (!p || !(await nuova(b.sfida)) || (await s.users()).some(x => x.keys?.some(k => k.id === p.id))) throw new AuthError('Passkey non salvata. Riprova.', 422)
    await revise(u, cur => ({ keys: [...(cur.keys ?? []).slice(0, 9), p] })); await s.log({ who: u.email, what: `Passkey aggiunta: ${p.name}` }); return { ok: true }
  }
  if (action === 'passkey-remove') { const p = u.keys?.find(k => k.id === b.id); await revise(u, cur => ({ keys: cur.keys?.filter(k => k.id !== b.id) })); if (p) await s.log({ who: u.email, what: `Passkey tolta: ${p.name}` }); return { ok: true } }

  if (u.role !== 'full') throw new AuthError('Le persone le gestisce un Admin.', 403)
  if (action === 'mail-test') {
    if (await s.attempts(`mt:${u.id}`, 36e5) > 8) throw new AuthError('Troppe richieste. Riprova tra un\'ora.', 429)
    if (!studioUrl(host)) throw new AuthError('Manca CMS_STUDIO_URL: è l\'indirizzo dello studio da mettere nell\'email.', 409)
    try { await sendMail(u.email, 'Prova di Patchwork', [`Ciao ${u.name}, se leggi questa email il recupero della password funziona.`], undefined, await sito()) } catch (e: any) { console.error('[cms] email', e?.message ?? e); throw new AuthError(/^(Il server|Il servizio|Nessun|Risposta|Indirizzo)/.test(e?.message) ? e.message : 'Non riesco a collegarmi al server di posta: controlla CMS_MAIL_HOST.', 502) }
    return { ok: true }
  }
  if (action === 'link-add') {
    const why = linksReady(); if (why) throw new AuthError(why === 'access' ? 'Lo studio è dietro Cloudflare Access: per i link serve CMS_GUEST_HOST (vedi CMS.md).' : 'Imposta CMS_SECRET, lunga almeno 32 caratteri.', 400)
    const hours = Number(b.hours), name = String(b.name ?? '').trim().slice(0, 80); if (!name) throw new AuthError('Scrivi per chi è il link.', 422)
    if (!(hours >= 1 && hours <= 24 * 30)) throw new AuthError('La durata va da 1 ora a 30 giorni.', 422)
    const code = token(32), { role, testi } = permessi(b); if (role === 'full') throw new AuthError('Con un link temporaneo non si diventa Admin.', 422)
    const l: GuestLink = { id: `L${token(8)}`, hash: sha(code), name, role, publish: role !== 'view' && b.publish === true, testi, exp: Date.now() + hours * 36e5, once: !!b.once, sv: 1, by: u.name, byId: u.id, at: new Date().toISOString(), uses: 0 }
    for (const old of await s.links()) if (old.exp < Date.now() - 7 * 864e5) await s.deleteLink(old.id)
    await s.addLink(l); await s.log({ who: u.email, what: `Link temporaneo creato per ${name}` })
    return { url: `${guestOrigin(host)}#invito=${code}`, link: publicLink(l) }
  }
  if (action === 'link-remove') { const l = (await s.links()).find(x => x.id === b.id); await s.deleteLink(String(b.id)); if (l) await s.log({ who: u.email, what: `Link revocato: ${l.name}` }); return { ok: true } }
  const users = await s.users()
  if (action === 'user-add') {
    await conferma()
    const email = String(b.email ?? '').trim().toLowerCase()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new AuthError('Controlla l\'indirizzo email.', 422)
    if (users.some(x => x.email === email)) throw new AuthError('Questo utente esiste già.', 422)
    const base = accessOn() || !(await mailReady()) ? '' : studioUrl(host), temp = accessOn() || base ? '' : token(12), id = `u${token(6)}`
    await s.addUser({ id, email, name: String(b.name ?? '').trim().slice(0, 80) || email.split('@')[0], ...permessi(b), hash: temp && await hashPassword(temp), sv: 1 })
    await s.log({ who: u.email, what: `Utente aggiunto: ${email}, ${detto(permessi(b))}` }); return temp ? { password: temp } : base ? invita(id, base, u.name) : { ok: true }
  }
  const t = users.find(x => x.id === b.id)
  // il nome non dà permessi: basta la sessione. Il proprio lo cambia chiunque abbia l'accesso completo, quello del titolare solo lui
  if (action === 'user-name') {
    const name = String(b.name ?? '').replace(/\p{Cc}/gu, ' ').trim().slice(0, 80); if (!name) throw new AuthError('Scrivi un nome.', 422)
    if (!t || (isOwner(t) && t.id !== u.id)) throw new AuthError('Questo utente non si può modificare da qui.', 422)
    await s.updateUser(t.id, cur => ({ ...cur, name })); await s.log({ who: u.email, what: `Nome di ${t.email}: ${name}` }); return { ok: true }
  }
  if (!t || isOwner(t) || t.id === u.id) throw new AuthError('Questo utente non si può modificare da qui.', 422)
  // chiudere i dispositivi di un altro toglie e non dà niente: per un telefono perso conta la fretta
  if (action === 'user-sessions') { await s.updateUser(t.id, cur => ({ ...cur, sv: cur.sv + 1, out: [] })); await s.log({ who: u.email, what: `Dispositivi disconnessi: ${t.email}` }); return { ok: true } }
  await conferma()
  if (action === 'user-role') { const p = permessi(b); await s.updateUser(t.id, cur => ({ ...cur, ...p })); if (p.role !== 'full') await dropLinks(t.id); if (!p.publish) await dropPlans(t.id); await s.log({ who: u.email, what: `Permessi di ${t.email}: ${detto(p)}` }); return { ok: true } }
  if (action === 'user-reset') {
    const base = await mailReady() ? studioUrl(host) : '', temp = base ? '' : token(12), hash = temp && await hashPassword(temp)
    await s.updateUser(t.id, cur => ({ ...cur, hash, sv: cur.sv + 1, totp: undefined, recovery: undefined, lastStep: undefined, out: [], reset: undefined, keys: undefined, google: undefined })); await dropLinks(t.id); await s.log({ who: u.email, what: `Password reimpostata: ${t.email}` }); return temp ? { password: temp } : invita(t.id, base, u.name)
  }
  if (action === 'user-remove') { await s.deleteUser(t.id); await dropLinks(t.id); await dropPlans(t.id); await s.log({ who: u.email, what: `Utente rimosso: ${t.email}` }); return { ok: true } }
  throw new AuthError('Azione sconosciuta.', 404)
}
