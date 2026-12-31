import { tr, linguaStudio, type Dizionario } from '../core/lingua.ts'
import { hosting } from './hosting.ts'
import testi from './mail.json' with { type: 'json' }
import { casella, spedisci } from './smtp.ts'

/** Invio email, usato solo per il recupero della password: da una casella qualunque, con la chiave di Resend, Brevo o SendGrid, con Cloudflare Email o con un servizio tuo (CMS_MAIL_URL). */
interface Sender { send(m: { from: string | { email: string; name: string }; to: string; subject: string; text: string; html: string }): Promise<unknown> }
async function binding(): Promise<Sender | null> {
  if (hosting() !== 'cloudflare') return null
  const open = (globalThis as any)[Symbol.for('__cloudflare-context__')]?.env?.EMAIL; if (open) return open
  try { return (await import(/* webpackIgnore: true */ /* turbopackIgnore: true */ 'cloudflare:workers' as string)).env?.EMAIL ?? null } catch { return null }
}
const env = (k: string) => (process.env[k] || '').trim(), key = () => env('CMS_MAIL_KEY'), own = () => env('CMS_MAIL_URL')
const okUrl = (u: string) => /^https:\/\/|^http:\/\/(localhost|127\.0\.0\.1)[:/]/.test(u)
const posta = () => casella(env('CMS_MAIL_USER'), process.env.CMS_MAIL_PASSWORD || '', env('CMS_MAIL_HOST'))
/** Con una casella il mittente è la casella, se non ne scegli un altro. */
const from = () => env('CMS_MAIL_FROM') || (posta() && env('CMS_MAIL_USER').includes('@') ? `Patchwork <${env('CMS_MAIL_USER')}>` : '')
const mittente = () => { const m = from().match(/^(.*)<([^>]+)>$/); return m ? { email: m[2].trim(), name: m[1].trim().replace(/^"|"$/g, '') } : { email: from(), name: '' } }
/** Il servizio si riconosce dalla chiave: basta incollarla. */
const servizio = () => key().startsWith('xkeysib-') ? 'Brevo' : key().startsWith('SG.') ? 'SendGrid' : 'Resend'
/** Chi le invia, per nome. Vuoto se non c'è ancora nessuno. */
export const mailer = async () => !from() ? '' : own() ? okUrl(own()) ? 'Servizio email tuo' : '' : key() ? servizio() : posta() ? posta()!.host : await binding() ? 'Cloudflare Email' : ''
/** Senza aspettare il collegamento di Cloudflare: basta a sapere se la posta è prevista. */
export const mailOn = () => !!from() && (!!own() || !!key() || !!posta() || hosting() === 'cloudflare')
export const mailReady = async () => !!(await mailer())

const esc = (s: string) => s.replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`)
/** Testo semplice con, al massimo, un pulsante. Niente immagini né tracciamento. */
export async function sendMail(to: string, subject: string, lines: string[], link?: { text: string; url: string }, sito = 'it') {
  const d = (testi as Record<string, Dizionario>)[linguaStudio(undefined, sito)], t = (s: string) => tr(s, d)
  subject = t(subject); lines = lines.map(t); if (link) link = { ...link, text: t(link.text) }
  const text = [...lines, ...(link ? [`${link.text}:\n${link.url}`] : [])].join('\n\n')
  const html = `<div style="font:16px/1.5 system-ui,sans-serif;color:#1a1a1a;max-width:480px;margin:0 auto;padding:24px">${lines.map(l => `<p>${esc(l)}</p>`).join('')}${link ? `<p style="margin:28px 0"><a href="${esc(link.url)}" style="background:#1a1a1a;color:#fff;text-decoration:none;padding:12px 20px;border-radius:8px;display:inline-block">${esc(link.text)}</a></p><p style="font-size:13px;color:#666">${t('Se il pulsante non funziona copia questo indirizzo:')}<br>${esc(link.url)}</p>` : ''}</div>`
  const da = mittente(), json = (url: string, h: Record<string, string>, b: object) => fetch(url, { method: 'POST', redirect: 'error', signal: AbortSignal.timeout(15_000), headers: { 'Content-Type': 'application/json', ...h }, body: JSON.stringify(b) })
  if (!own() && !key()) {
    const c = posta(); if (c) return void await spedisci(c, { from: da, to, subject, text, html })
    const cf = await binding(); if (!cf) throw new Error('Nessun servizio email impostato.')
    await cf.send({ from: da.name ? da : da.email, to, subject, text, html }); return
  }
  const tu = { ...(da.name ? { name: da.name } : {}), email: da.email }, chi = own() ? '' : servizio()
  const r = chi === 'Brevo' ? await json('https://api.brevo.com/v3/smtp/email', { 'api-key': key() }, { sender: tu, to: [{ email: to }], subject, textContent: text, htmlContent: html })
    : chi === 'SendGrid' ? await json('https://api.sendgrid.com/v3/mail/send', { Authorization: `Bearer ${key()}` }, { personalizations: [{ to: [{ email: to }] }], from: tu, subject, content: [{ type: 'text/plain', value: text }, { type: 'text/html', value: html }] })
    : await json(own() || 'https://api.resend.com/emails', key() ? { Authorization: `Bearer ${key()}` } : {}, { from: from(), to: [to], subject, text, html })
  // il corpo della risposta può contenere l'indirizzo: nel log va solo lo stato
  if (!r.ok) throw new Error(`Il servizio email ha risposto ${r.status}.`)
}
