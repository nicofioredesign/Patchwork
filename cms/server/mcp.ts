import { accessOn } from './access.ts'
import { AuthError, guestHost, here, hostAllowed, isOpen, local, setupProblem, type Who } from './auth.ts'
import { mac, same, token } from './crypto.ts'
import { getStore, type User } from './store.ts'

/** ChatGPT, Claude e gli altri assistenti: un indirizzo personale da incollare, senza schermate di accesso. La chiave è l'ultimo pezzo dell'indirizzo.
 *  Sta nell'utente, e se ne salva solo l'impronta: scollegare, togliere l'accesso o cambiare password la spegne subito. */
const ORA = 36e5, FERMO = 90 * 864e5, TANTI = 20, usata = (a: { at: number; last: number }) => Math.max(a.at, a.last)

export async function nuovoIndirizzo(u: User, nome: unknown, host: string) {
  const name = String(nome ?? '').replace(/[^\p{L}\p{N} .()_-]/gu, '').trim().slice(0, 40) || 'Assistente AI', id = token(9), segreto = token(32), s = getStore()
  const io = await s.updateUser(u.id, cur => { const apps = (cur.apps ?? []).filter(a => a.sv === cur.sv && usata(a) > Date.now() - FERMO); return cur.sv !== u.sv || apps.length >= TANTI ? null : { ...cur, apps: [...apps, { id, name, at: Date.now(), last: 0, sv: cur.sv, h: mac(segreto, 'mcp') }] } })
  if (!io) throw new AuthError(`Puoi avere al massimo ${TANTI} assistenti: scollegane uno.`, 400)
  await s.log({ who: u.email, what: `Collegato ${name}` })
  return { id, url: `${local(host) ? 'http' : 'https'}://${host}/api/cms/mcp/${u.id}.${id}.${segreto}` }
}

/** Chi parla con /api/cms/mcp: il token del sito, un assistente collegato, oppure questo computer in sviluppo. */
export async function chiMcp(req: Request, host: string, chiave = ''): Promise<Who | null> {
  if (!hostAllowed(host) || guestHost(host)) return null
  const auth = chiave || req.headers.get('authorization')?.replace(/^Bearer /i, ''), key = process.env.CMS_TOKEN || '', ai = { role: 'ai' as const, id: 'ai', name: 'AI', email: '' }
  // una pagina web qualunque non può parlare con lo studio aperto su questo computer: il browser dichiara sempre da dove viene
  if (!auth) return isOpen(host) && !accessOn() && !req.headers.get('origin') && await here() ? ai : null
  // la chiave del sito vale solo nell'intestazione: in un indirizzo finirebbe nei registri del server
  if (!chiave && key.length >= 24 && same(auth, key)) return ai
  if (accessOn() || setupProblem()) return null
  const [uid, aid, segreto, ...altro] = auth.split('.'); if (!uid || !aid || !segreto || altro.length || auth.length > 200) return null
  // l'utente si rilegge ogni volta: togliergli l'accesso o cambiargli ruolo vale subito anche per le sue AI
  const u = (await getStore().users()).find(x => x.id === uid), a = u?.apps?.find(x => x.id === aid); if (!u || !a || a.sv !== u.sv || !same(a.h, mac(segreto, 'mcp')) || usata(a) < Date.now() - FERMO) return null
  if (Date.now() - a.last > ORA) await getStore().updateUser(u.id, cur => ({ ...cur, apps: cur.apps?.map(x => x.id === a.id ? { ...x, last: Date.now() } : x) }))
  return { ...ai, name: `${a.name}, per ${u.name}`, per: { role: u.role, publish: u.publish, testi: u.testi } }
}
