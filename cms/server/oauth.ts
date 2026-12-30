import { accessOn } from './access.ts'
import { AuthError, guestHost, hostAllowed, ip, isOpen, local, here, setupProblem, type Who } from './auth.ts'
import { mac, same, sha, sign, token, unsign } from './crypto.ts'
import { createHash } from 'node:crypto'
import { getStore, type App, type User } from './store.ts'

/** Collega ChatGPT, Claude e gli altri assistenti all'indirizzo /api/cms/mcp, con l'account di chi li collega (OAuth 2.1, PKCE, registrazione automatica).
 *  Nessuna tabella nuova: i collegamenti stanno nell'utente, quindi scollegare, togliere l'accesso o cambiare password li spegne subito. */
const ORA = 36e5, FERMO = 90 * 864e5, pack = (v: object, use: string) => sign(Buffer.from(JSON.stringify(v)).toString('base64url'), use)
function unpack(s: unknown, use: string): any { const d = typeof s === 'string' && s.length < 6000 ? unsign(s, use) : null; if (!d) return null; try { const v = JSON.parse(Buffer.from(d, 'base64url').toString()); return v.e && v.e < Date.now() ? null : v } catch { return null } }
const base = (host: string) => `${local(host) ? 'http' : 'https'}://${host}`, risorsa = (host: string) => `${base(host)}/api/cms/mcp`
const reply = (data: unknown, status = 200, more = {}) => Response.json(data, { status, headers: { 'Cache-Control': 'no-store', ...more } }), bad = (error: string, error_description: string, status = 400) => reply({ error, error_description }, status)

/** Dove può tornare il codice: https, questo computer, o gli editor che si aprono con un indirizzo loro. */
const APP = /^(cursor|vscode|vscode-insiders|windsurf):$/
function via(u: unknown): URL | null { try { const x = new URL(String(u)); return String(u).length <= 400 && !x.hash && !x.username && (x.protocol === 'https:' || (x.protocol === 'http:' && /^(localhost|127\.0\.0\.1|\[::1\])$/.test(x.hostname)) || APP.test(x.protocol)) ? x : null } catch { return null } }
/** Su questo computer la porta cambia a ogni avvio (RFC 8252): conta il resto. */
const uguale = (a: string, b: string) => { const x = via(a), y = via(b); if (!x || !y) return false; if (x.protocol === 'http:') { x.port = ''; y.port = '' } return x.href === y.href }
const dove = (u: string) => { const x = via(u)!; return x.protocol === 'http:' ? 'questo computer' : x.protocol === 'https:' ? x.host : `l'app ${x.protocol.slice(0, -1)}` }

export function manca(host: string) { return reply({ error: 'Accesso richiesto.' }, 401, { 'WWW-Authenticate': `Bearer resource_metadata="${base(host)}/.well-known/oauth-protected-resource/api/cms/mcp", scope="cms"` }) }

/** Le richieste che arrivano dal servizio AI, senza sessione. null = non è roba sua. */
export async function oauth(key: string, req: Request, host: string, testo: () => Promise<string>): Promise<Response | null> {
  if (!/^(GET|POST) oauth\/(risorsa|server|authorize|register|token)$/.test(key)) return null
  // con Access la porta la tiene Cloudflare, sull'indirizzo degli ospiti si entra solo con un link
  if (!hostAllowed(host) || guestHost(host) || accessOn() || isOpen(host) || setupProblem()) return reply({ error: 'Non trovato.' }, 404)
  const me = base(host)
  if (key === 'GET oauth/risorsa') return reply({ resource: risorsa(host), authorization_servers: [me], scopes_supported: ['cms'], bearer_methods_supported: ['header'], resource_name: 'Patchwork' })
  if (key === 'GET oauth/server') return reply({ issuer: me, authorization_endpoint: `${me}/api/cms/oauth/authorize`, token_endpoint: `${me}/api/cms/oauth/token`, registration_endpoint: `${me}/api/cms/oauth/register`, response_types_supported: ['code'], grant_types_supported: ['authorization_code', 'refresh_token'], code_challenge_methods_supported: ['S256'], token_endpoint_auth_methods_supported: ['none'], scopes_supported: ['cms'], authorization_response_iss_parameter_supported: true })
  if (key === 'POST oauth/register') {
    if (await getStore().attempts(`oreg:${await ip()}`, 15 * 6e4) > 60) return bad('temporarily_unavailable', 'Troppe richieste.', 429)
    let b: any; try { b = JSON.parse(await testo()) } catch { return bad('invalid_client_metadata', 'JSON non valido.') }
    const r = b?.redirect_uris; if (!Array.isArray(r) || !r.length || r.length > 6 || !r.every(via)) return bad('invalid_redirect_uri', 'Indirizzo di ritorno non ammesso.')
    // il nome lo sceglie chi si registra: vale solo come etichetta, a chi dà il consenso si mostra anche dove torna il codice
    const n = String(b.client_name ?? '').replace(/[^\p{L}\p{N} .()_-]/gu, '').trim().slice(0, 40) || 'Assistente AI'
    return reply({ client_id: pack({ r, n }, 'oclient'), client_name: n, redirect_uris: r, token_endpoint_auth_method: 'none', grant_types: ['authorization_code', 'refresh_token'], response_types: ['code'] }, 201)
  }
  if (key === 'GET oauth/authorize') {
    const q = new URL(req.url).searchParams, c = unpack(q.get('client_id'), 'oclient'), to = q.get('redirect_uri') ?? c?.r[0]
    // con un ritorno che non torna non si rimanda nessuno da nessuna parte
    if (!c || !c.r.some((x: string) => uguale(x, to))) return new Response('Richiesta di collegamento non valida. Riparti dal tuo assistente AI.', { status: 400, headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' } })
    const s = q.get('state')?.slice(0, 1000) ?? '', no = (error: string) => vai(to, { error, state: s, iss: me }), r = q.get('resource')
    if (q.get('response_type') !== 'code') return Response.redirect(no('unsupported_response_type'), 302)
    if (q.get('code_challenge_method') !== 'S256' || !/^[\w-]{43}$/.test(q.get('code_challenge') ?? '')) return Response.redirect(no('invalid_request'), 302)
    if (r && ![risorsa(host), me].includes(r.replace(/\/$/, ''))) return Response.redirect(no('invalid_target'), 302)
    return new Response(null, { status: 302, headers: { Location: `${process.env.CMS_HOST ? '/' : '/studio'}#collega=${pack({ e: Date.now() + 15 * 6e4, to, s, c: q.get('code_challenge'), n: c.n, k: sha(q.get('client_id')!), h: host }, 'oreq')}`, 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' } })
  }
  if (key === 'POST oauth/token') {
    if (await getStore().attempts(`otok:${await ip()}`, 15 * 6e4) > 300) return bad('temporarily_unavailable', 'Troppe richieste.', 429)
    const b = new URLSearchParams(await testo()), s = getStore(), r = b.get('resource'), no = () => bad('invalid_grant', 'Collegamento scaduto o revocato: collegalo di nuovo.')
    if (r && ![risorsa(host), me].includes(r.replace(/\/$/, ''))) return bad('invalid_target', 'Questo accesso vale solo per questo sito.')
    const segreto = token(32), h = mac(segreto, 'orefresh')
    if (b.get('grant_type') === 'authorization_code') {
      const c = unpack(b.get('code'), 'ocode'), v = b.get('code_verifier') ?? ''
      if (!c || c.h !== host || c.k !== sha(b.get('client_id') ?? '') || (b.get('redirect_uri') && b.get('redirect_uri') !== c.to) || !/^[\w.~-]{43,128}$/.test(v) || !same(createHash('sha256').update(v).digest('base64url'), c.c)) return no()
      // il codice vale una volta: l'impronta resta scritta nell'utente finché può ancora servire a qualcuno
      const u = await s.updateUser(c.u, cur => cur.sv !== c.sv || cur.codes?.some(x => x[0] === c.a) ? null : { ...cur, codes: [...(cur.codes ?? []).filter(x => x[1] > Date.now()).slice(-20), [c.a, c.e]], apps: [...(cur.apps ?? []).filter(a => a.last > Date.now() - FERMO).slice(-19), { id: c.a, name: c.n, to: c.d, at: Date.now(), last: Date.now(), sv: cur.sv, k: c.k, h }] })
      if (!u) return no(); await s.log({ who: u.email, what: `Collegato ${c.n}` }); return consegna(u, c.a, segreto, host)
    }
    if (b.get('grant_type') === 'refresh_token') {
      const [uid, aid, vecchio] = (b.get('refresh_token') ?? '').split('.'), hv = mac(vecchio ?? '', 'orefresh'); let rubato = false
      const buona = (a: App) => same(a.h, hv) || (!!a.p && a.p[1] > Date.now() && same(a.p[0], hv))
      const u = uid && aid && vecchio ? await s.updateUser(uid, cur => {
        const a = cur.apps?.find(a => a.id === aid); if (!a || a.sv !== cur.sv || a.last < Date.now() - FERMO || a.k !== sha(b.get('client_id') ?? '')) return null
        // un codice già sostituito che ricompare vuol dire che ce l'ha qualcun altro: si chiude tutto. Per un minuto vale ancora, se la risposta si è persa
        if (!buona(a)) { rubato = true; return { ...cur, apps: cur.apps!.filter(x => x !== a) } }
        return { ...cur, apps: cur.apps!.map(x => x === a ? { ...a, p: [a.h, Date.now() + 6e4], h, last: Date.now() } : x) }
      }) : null
      if (rubato && u) await s.log({ who: u.email, what: 'Assistente AI scollegato: codice di accesso già usato' })
      return u && !rubato ? consegna(u, aid, segreto, host) : no()
    }
    return bad('unsupported_grant_type', 'Tipo di richiesta non previsto.')
  }
  return reply({ error: 'Non trovato.' }, 404)
}
const vai = (to: string, p: Record<string, string>) => { const u = new URL(to); for (const [k, v] of Object.entries(p)) if (v) u.searchParams.set(k, v); return u.href }
const consegna = (u: User, a: string, segreto: string, host: string) => reply({ access_token: pack({ e: Date.now() + ORA, u: u.id, a, h: host }, 'omcp'), token_type: 'Bearer', expires_in: ORA / 1000, refresh_token: `${u.id}.${a}.${segreto}`, scope: 'cms' }, 200, { Pragma: 'no-cache' })

/** La schermata di consenso nello studio: prima chiede chi è, poi, se la persona accetta, dà l'indirizzo a cui tornare. */
export async function consenso(who: Who & { user?: User }, b: any, host: string) {
  const r = unpack(b.req, 'oreq'); if (!r || r.h !== host) throw new AuthError('Questa richiesta di collegamento è scaduta. Riparti dal tuo assistente AI.', 410)
  if (!who.user) throw new AuthError('Per collegare un assistente serve un account: con un link temporaneo non si può.', 403)
  if (b.ok === undefined) return { name: r.n, dove: dove(r.to), publish: process.env.CMS_AI_PUBLISH === '1' }
  if (b.ok !== true) return { to: vai(r.to, { error: 'access_denied', state: r.s, iss: base(host) }) }
  return { to: vai(r.to, { code: pack({ e: Date.now() + 2 * 6e4, u: who.user.id, sv: who.user.sv, a: `a${token(9)}`.replace(/[^\w]/g, 'x'), to: r.to, c: r.c, n: r.n, k: r.k, h: host, d: dove(r.to) }, 'ocode'), state: r.s, iss: base(host) }) }
}

/** Chi parla con /api/cms/mcp: il token del sito, un assistente collegato, oppure questo computer in sviluppo. */
export async function chiMcp(req: Request, host: string): Promise<Who | null> {
  if (!hostAllowed(host) || guestHost(host)) return null
  const auth = req.headers.get('authorization')?.replace(/^Bearer /i, ''), key = process.env.CMS_TOKEN || '', ai = { role: 'ai' as const, id: 'ai', name: 'AI', email: '' }
  // una pagina web qualunque non può parlare con lo studio aperto su questo computer: il browser dichiara sempre da dove viene
  if (!auth) return isOpen(host) && !accessOn() && !req.headers.get('origin') && await here() ? ai : null
  if (key.length >= 24 && same(auth, key)) return ai
  if (accessOn() || setupProblem()) return null
  const t = unpack(auth, 'omcp'); if (!t || t.h !== host) return null
  // l'utente si rilegge ogni volta: togliergli l'accesso o cambiargli ruolo vale subito anche per le sue AI
  const u = (await getStore().users()).find(x => x.id === t.u), a = u?.apps?.find(x => x.id === t.a); if (!u || !a || a.sv !== u.sv) return null
  if (Date.now() - a.last > ORA) await getStore().updateUser(u.id, cur => ({ ...cur, apps: cur.apps?.map(x => x.id === a.id ? { ...x, last: Date.now() } : x) }))
  return { ...ai, name: `${a.name}, per ${u.name}`, per: { role: u.role, publish: u.publish, testi: u.testi } }
}
