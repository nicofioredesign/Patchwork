import { hosting } from './hosting.ts'

/** Invio email, usato solo per il recupero della password. Su Cloudflare il collegamento EMAIL, altrove Resend; con CMS_MAIL_URL un servizio tuo. */
interface Sender { send(m: { from: string | { email: string; name: string }; to: string; subject: string; text: string; html: string }): Promise<unknown> }
async function binding(): Promise<Sender | null> {
  if (hosting() !== 'cloudflare') return null
  const open = (globalThis as any)[Symbol.for('__cloudflare-context__')]?.env?.EMAIL; if (open) return open
  try { return (await import(/* webpackIgnore: true */ /* turbopackIgnore: true */ 'cloudflare:workers' as string)).env?.EMAIL ?? null } catch { return null }
}
const from = () => (process.env.CMS_MAIL_FROM || '').trim(), key = () => process.env.CMS_MAIL_KEY || '', own = () => process.env.CMS_MAIL_URL || ''
const okUrl = (u: string) => /^https:\/\/|^http:\/\/(localhost|127\.0\.0\.1)[:/]/.test(u)
export const mailReady = async () => !!from() && (!!key() || (!!own() && okUrl(own())) || !!(await binding()))
/** Il servizio che le invia, per nome. */
export const mailer = async () => !(await mailReady()) ? '' : own() && okUrl(own()) ? 'Servizio email tuo' : key() ? 'Resend' : 'Cloudflare Email'

const esc = (s: string) => s.replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`)
/** Testo semplice con, al massimo, un pulsante. Niente immagini né tracciamento. */
export async function sendMail(to: string, subject: string, lines: string[], link?: { text: string; url: string }) {
  const text = [...lines, ...(link ? [`${link.text}:\n${link.url}`] : [])].join('\n\n')
  const html = `<div style="font:16px/1.5 system-ui,sans-serif;color:#1a1a1a;max-width:480px;margin:0 auto;padding:24px">${lines.map(l => `<p>${esc(l)}</p>`).join('')}${link ? `<p style="margin:28px 0"><a href="${esc(link.url)}" style="background:#1a1a1a;color:#fff;text-decoration:none;padding:12px 20px;border-radius:8px;display:inline-block">${esc(link.text)}</a></p><p style="font-size:13px;color:#666">Se il pulsante non funziona copia questo indirizzo:<br>${esc(link.url)}</p>` : ''}</div>`
  const cf = !key() && !own() ? await binding() : null
  if (cf) { const m = from().match(/^(.*)<([^>]+)>$/), name = m?.[1].trim(); await cf.send({ from: m ? name ? { email: m[2].trim(), name } : m[2].trim() : from(), to, subject, text, html }); return }
  const r = await fetch(own() || 'https://api.resend.com/emails', { method: 'POST', redirect: 'error', signal: AbortSignal.timeout(15_000), headers: { 'Content-Type': 'application/json', ...(key() ? { Authorization: `Bearer ${key()}` } : {}) }, body: JSON.stringify({ from: from(), to: [to], subject, text, html }) })
  // il corpo della risposta può contenere l'indirizzo: nel log va solo lo stato
  if (!r.ok) throw new Error(`Il servizio email ha risposto ${r.status}.`)
}
