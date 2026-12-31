// Prepara l'accesso allo studio online: npm run cms:accesso -- --email tu@esempio.it --studio https://cms.esempio.it
// Le chiavi di Resend e Google si scrivono una volta sola, in ~/.patchwork/accesso.env, e valgono per tutti i tuoi siti. Qui non si stampano mai.
import { randomBytes } from 'node:crypto'
import { chmodSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'

const a = process.argv.slice(2), arg = n => { const i = a.indexOf(`--${n}`); return i < 0 ? '' : a[i + 1]?.startsWith('--') ? '' : a[i + 1] ?? '' }, fine = (m, c = 1) => { console.log(m); process.exit(c) }
const casa = process.env.PATCHWORK_CASA || join(homedir(), '.patchwork'), comune = join(casa, 'accesso.env'), suo = join('.cms', 'variabili.env')
const leggi = f => existsSync(f) ? Object.fromEntries(readFileSync(f, 'utf8').split(/\r?\n/).map(r => r.match(/^\s*([A-Z_]+)\s*=\s*(.*?)\s*$/)).filter(m => m?.[2]).map(m => [m[1], m[2].replace(/^(["'])(.*)\1$/, '$2')])) : {}
const scrivi = (f, t) => { writeFileSync(f, t, { mode: 0o600 }); chmodSync(f, 0o600) }
const POSTA = ['CMS_MAIL_KEY', 'CMS_MAIL_FROM', 'CMS_MAIL_USER', 'CMS_MAIL_PASSWORD', 'CMS_MAIL_HOST'], GOOGLE = ['CMS_GOOGLE_ID', 'CMS_GOOGLE_SECRET']

if (!existsSync('package.json')) fine('Lancialo dalla cartella del sito.')
if (!existsSync(comune)) {
  mkdirSync(casa, { recursive: true, mode: 0o700 })
  scrivi(comune, `# Patchwork: le chiavi che valgono per tutti i tuoi siti. Restano su questo computer: non copiarle in una chat e non metterle in git.

# --- Email, con Resend ---
# 1. Su https://resend.com/domains aggiungi il tuo dominio e copia i record dove lo gestisci
# 2. Su https://resend.com/api-keys crea una chiave che possa solo spedire, per quel dominio
CMS_MAIL_KEY=
# Chi le firma, su quel dominio. Es. Patchwork <accesso@nomedominio.it>
CMS_MAIL_FROM=

# --- Entra con Google ---
# 1. Su https://console.cloud.google.com/auth/clients crea un progetto e un client "Applicazione web"
# 2. Per ogni sito aggiungi il suo indirizzo tra gli URI di reindirizzamento: te lo dice npm run cms:accesso
CMS_GOOGLE_ID=
CMS_GOOGLE_SECRET=
`)
}
const c = leggi(comune), v = leggi(suo), email = (arg('email') || v.CMS_OWNER_EMAIL || '').toLowerCase()
let studio = arg('studio') || v.CMS_STUDIO_URL || (v.CMS_HOST ? `https://${v.CMS_HOST}/` : '')
if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) fine("Controlla l'email dell'Admin.")
if (studio) { if (!/^https?:\/\//.test(studio)) studio = 'https://' + studio; let u; try { u = new URL(studio) } catch { fine("Controlla l'indirizzo dello studio.") } if (u.protocol !== 'https:' || u.search || u.hash) fine("L'indirizzo dello studio deve iniziare con https:// ed essere senza ? e #."); studio = u.href }
const u = studio && new URL(studio), host = u && u.pathname === '/' ? u.host : ''

// ciò che il sito ha già resta: con --aggiorna si riprendono le chiavi comuni
const nuovo = a.includes('--aggiorna') ? { ...v, ...Object.fromEntries([...POSTA, ...GOOGLE].filter(k => c[k]).map(k => [k, c[k]])) } : { ...c, ...v }
const posta = (nuovo.CMS_MAIL_KEY && nuovo.CMS_MAIL_FROM) || (nuovo.CMS_MAIL_USER && nuovo.CMS_MAIL_PASSWORD), google = nuovo.CMS_GOOGLE_ID && nuovo.CMS_GOOGLE_SECRET
if (email && studio) {
  // mai in git, nemmeno se il sito non ha ancora la riga che lo dice
  const ig = existsSync('.gitignore') ? readFileSync('.gitignore', 'utf8') : ''; if (!ig.split(/\r?\n/).some(l => l.trim().replace(/^\//, '') === '.cms/')) writeFileSync('.gitignore', `${ig.trimEnd()}\n\n# CMS\n.cms/\n`.trimStart())
  nuovo.CMS_OWNER_EMAIL = email; nuovo.CMS_SECRET ??= randomBytes(32).toString('hex')
  if (host) { nuovo.CMS_HOST = host; delete nuovo.CMS_STUDIO_URL } else { nuovo.CMS_STUDIO_URL = studio; delete nuovo.CMS_HOST }
  mkdirSync('.cms', { recursive: true }); scrivi(suo, Object.entries(nuovo).map(([k, x]) => `${k}=${/[\s#"'<]/.test(x) ? JSON.stringify(x) : x}`).join('\n') + '\n')
}

const si = x => x ? '✓' : '✗'
console.log(`
  ${si(email)} Email dell'Admin${email ? '' : ': aggiungi --email'}
  ${si(studio)} Indirizzo dello studio online${studio ? `: ${studio}` : ': aggiungi --studio'}
  ${si(posta)} Email: ${posta ? 'chi dimentica la password riceve un link, e gli inviti partono da soli' : `scrivi le due righe della posta in ${comune}`}
  ${si(google)} Google: ${google ? '"Entra con Google" è attivo' : `scrivi le due righe di Google in ${comune}, se lo vuoi`}`)
if (google && studio) console.log(`\n  Su https://console.cloud.google.com/auth/clients aggiungi questo tra gli URI di reindirizzamento:\n  ${u.origin}/api/cms/login-google`)
if (a.includes('--prova')) {
  if (!posta || !email) fine('\n  Per la prova servono la posta e --email.')
  Object.assign(process.env, nuovo)
  try { const { sendMail } = await import('../server/mail.ts'); await sendMail(email, 'Prova di Patchwork', ['Se leggi questa email il recupero della password funziona.']); console.log("\n  Email di prova inviata all'Admin: controlla anche lo spam.") } catch (e) { fine(`\n  L'email di prova non è partita: ${e.message}`) }
}
if (!email || !studio || !(posta || google)) fine('\n  Completa le righe con ✗ e rilancia lo stesso comando.', 2)
console.log(`
  Le variabili di questo sito sono pronte in ${suo}, che git ignora. Portale sull'hosting, poi ripubblica:
  - Vercel: Settings, Environment Variables, Import .env, e scegli il file
  - Netlify: npx netlify env:import ${suo}
  - Cloudflare: npx wrangler secret bulk ${suo}
  - Un tuo server: copiale in .env.production.local${host ? '\n  CMS_HOST serve anche durante la build: scrivila pure in .env.production.' : ''}

  Poi apri ${studio}: ${posta ? "scrivi l'email dell'Admin e arriva il link per creare l'accesso" : 'premi Entra con Google'}.`)
