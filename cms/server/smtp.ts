import type { Socket } from 'node:net'

/** Invia un'email da una casella qualunque. Sempre cifrata: subito sulla porta 465, con STARTTLS sulle altre. */
export interface Casella { host: string; port: number; user: string; pass: string }
export interface Lettera { from: { email: string; name: string }; to: string; subject: string; text: string; html: string }

/** I servizi più usati, dal dominio dell'indirizzo. Gli altri si scrivono in CMS_MAIL_HOST. */
const NOTI: [RegExp, string, number?][] = [[/^(gmail|googlemail)\.com$/, 'smtp.gmail.com'], [/^(icloud|me|mac)\.com$/, 'smtp.mail.me.com', 587], [/^yahoo\./, 'smtp.mail.yahoo.com'], [/^libero\.it$/, 'smtp.libero.it'], [/^(virgilio|tin|alice|tim)\.it$/, 'out.virgilio.it'], [/^aruba\.it$/, 'smtps.aruba.it'], [/^zoho(mail)?\.(com|eu)$/, 'smtp.zoho.eu'], [/^fastmail\.com$/, 'smtp.fastmail.com'], [/^gmx\.(com|net|de)$/, 'mail.gmx.com']]
export function casella(user: string, pass: string, host: string): Casella | null {
  user = user.trim(); host = host.trim(); if (!user || !pass) return null
  const [, h, p] = host.match(/^([a-z\d.-]+)(?::(\d{2,5}))?$/i) ?? [], dom = user.split('@')[1]?.toLowerCase() ?? '', noto = NOTI.find(x => x[0].test(dom)); if (host && !h) return null
  // Gmail mostra la password per le app a gruppi di quattro: gli spazi non ne fanno parte
  const pw = /gmail\.com$/.test(h ?? noto?.[1] ?? '') ? pass.replace(/\s/g, '') : pass
  return h ? { host: h, port: Number(p) || 465, user, pass: pw } : noto ? { host: noto[1], port: noto[2] ?? 465, user, pass: pw } : null
}
const b64 = (s: string) => Buffer.from(s, 'utf8').toString('base64'), righe = (s: string) => b64(s).replace(/.{76}/g, '$&\r\n'), una = (s: string) => s.replace(/[\r\n]+/g, ' ')
const parola = (s: string) => /^[\x20-\x7e]*$/.test(s) ? s.replace(/["\\]/g, '') : `=?UTF-8?B?${b64(s)}?=`
export function messaggio(m: Lettera, ora = new Date(), id = crypto.randomUUID()) {
  const lim = `pw-${id}`, parte = (t: string, s: string) => `--${lim}\r\nContent-Type: text/${t}; charset=utf-8\r\nContent-Transfer-Encoding: base64\r\n\r\n${righe(s)}\r\n`
  return `From: ${m.from.name ? `"${parola(una(m.from.name))}" ` : ''}<${una(m.from.email)}>\r\nTo: <${una(m.to)}>\r\nSubject: ${una(m.subject).match(/.{1,40}/gu)!.map(parola).join(/^[\x20-\x7e]*$/.test(m.subject) ? '' : '\r\n ')}\r\nDate: ${ora.toUTCString().replace('GMT', '+0000')}\r\nMessage-ID: <${id}@${m.from.email.split('@')[1]}>\r\nMIME-Version: 1.0\r\nAuto-Submitted: auto-generated\r\nContent-Type: multipart/alternative; boundary="${lim}"\r\n\r\n${parte('plain', m.text)}${parte('html', m.html)}--${lim}--\r\n`
}
export async function spedisci(c: Casella, m: Lettera, ca?: string) {
  const [net, tls] = await Promise.all([import('node:net'), import('node:tls')]), pulito = (x: string) => { if (/[\r\n<>]/.test(x)) throw new Error('Indirizzo email non valido.'); return x }
  let s: Socket = c.port === 465 ? tls.connect({ host: c.host, port: c.port, servername: c.host, ca }) : net.connect(c.port, c.host), testo = '', rotto: Error | null = null, sveglia = () => {}
  const ascolta = () => { s.setTimeout(15_000, () => s.destroy(new Error('Il server di posta non risponde.'))); s.on('data', d => { testo += d; if (testo.length > 1e5) s.destroy(new Error('Risposta del server di posta non valida.')); sveglia() }); s.on('error', e => { rotto ??= e; sveglia() }); s.on('close', () => { rotto ??= new Error('Il server di posta ha chiuso il collegamento.'); sveglia() }) }
  /** Una risposta può stare su più righe: finisce con "codice spazio". */
  const leggi = async (attesi: string, cosa: string) => {
    for (;;) { const r = testo.match(/^(?:\d{3}-.*\r?\n)*(\d{3})(?: .*)?\r?\n/); if (r) { testo = testo.slice(r[0].length); if (!attesi.split(' ').includes(r[1])) throw new Error(cosa === 'accesso' ? 'Il server di posta rifiuta email o password. Con Gmail, iCloud e Yahoo serve una password per le app.' : `Il server di posta ha rifiutato ${cosa} (${r[1]}).`); return r[0] } if (rotto) throw rotto; await new Promise<void>(ok => { sveglia = ok }) }
  }
  const di = (x: string, attesi: string, cosa: string) => { s.write(x + '\r\n'); return leggi(attesi, cosa) }
  ascolta()
  try {
    await leggi('220', 'il collegamento'); let sa = await di('EHLO patchwork', '250', 'il saluto')
    if (c.port !== 465) {
      // senza cifratura la password non parte
      if (!/STARTTLS/i.test(sa)) throw new Error('Il server di posta non offre un collegamento cifrato su questa porta.')
      await di('STARTTLS', '220', 'la cifratura'); s.removeAllListeners(); s.setTimeout(0); testo = ''; s = tls.connect({ socket: s, servername: c.host, ca }); ascolta(); sa = await di('EHLO patchwork', '250', 'il saluto')
    }
    if (/AUTH[^\r\n]*\bPLAIN\b/i.test(sa)) await di(`AUTH PLAIN ${b64(`\0${c.user}\0${c.pass}`)}`, '235', 'accesso')
    else { await di('AUTH LOGIN', '334', 'accesso'); await di(b64(c.user), '334', 'accesso'); await di(b64(c.pass), '235', 'accesso') }
    await di(`MAIL FROM:<${pulito(m.from.email)}>`, '250', 'il mittente'); await di(`RCPT TO:<${pulito(m.to)}>`, '250 251', 'il destinatario'); await di('DATA', '354', 'il messaggio')
    await di(messaggio(m).replace(/^\./gm, '..') + '.', '250', 'il messaggio'); s.write('QUIT\r\n')
  } finally { s.end(); setTimeout(() => s.destroy(), 1000).unref?.() }
}
