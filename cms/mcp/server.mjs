#!/usr/bin/env node
/** Server MCP del CMS: gli stessi strumenti dell'assistente dello studio (core/agent.ts), più quelli che servono solo da qui: file dal computer, traduzioni, pubblicazione. */
import { execFile } from 'node:child_process'
import { mkdtemp, readFile, realpath, rm } from 'node:fs/promises'
import { homedir, tmpdir } from 'node:os'
import { basename, extname, join, relative, resolve } from 'node:path'
import { promisify } from 'node:util'
import { Server } from '@modelcontextprotocol/sdk/server/index.js'
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'
import { CallToolRequestSchema, ListToolsRequestSchema } from '@modelcontextprotocol/sdk/types.js'
import { check, Draft, pageOf, runSteps, STEPS, toolOf, TOOLS } from '../core/agent.ts'
import { changes } from '../core/publish.ts'

const BASE = (process.env.CMS_URL || 'http://localhost:3000').replace(/\/$/, '') + '/api/cms/'
// il token viaggia solo cifrato, tranne verso questo computer
if (!/^https:\/\/|^http:\/\/(localhost|127\.0\.0\.1|\[::1\]|[\w.-]+\.localhost)([:/]|$)/.test(BASE)) { console.error('CMS_URL deve iniziare con https://'); process.exit(1) }
const TOKEN = process.env.CMS_TOKEN && !process.env.CMS_TOKEN.startsWith('${') ? process.env.CMS_TOKEN : ''
/** Se il sottodominio è protetto da Cloudflare Access, serve anche il suo service token. */
const ACCESS = process.env.CF_ACCESS_CLIENT_ID && !process.env.CF_ACCESS_CLIENT_ID.startsWith('${') ? { 'CF-Access-Client-Id': process.env.CF_ACCESS_CLIENT_ID, 'CF-Access-Client-Secret': process.env.CF_ACCESS_CLIENT_SECRET ?? '' } : {}
async function api(path, body) {
  const form = body instanceof FormData
  let r
  try { r = await fetch(BASE + path, { method: body ? 'POST' : 'GET', redirect: 'error', headers: { 'x-cms': '1', 'x-cms-client': 'mcp', ...(TOKEN ? { Authorization: `Bearer ${TOKEN}` } : {}), ...ACCESS, ...(body && !form ? { 'Content-Type': 'application/json' } : {}) }, body: form ? body : body && JSON.stringify(body) }) } catch { throw new Error(`Il sito non risponde su ${BASE}. Avvia "npm run dev" o controlla CMS_URL.`) }
  const d = await r.json().catch(() => ({}))
  if (!r.ok) throw new Error(r.status === 401 ? 'Accesso negato: CMS_TOKEN deve essere uguale qui e nel sito, e lungo almeno 24 caratteri.' : d.error ?? `Errore ${r.status}`)
  return d
}
const run = ops => api('ops', { ops })
const load = async () => (await api('doc')).doc
let blocks
const schema = async () => blocks ??= await api('schema')
const text = v => ({ content: [{ type: 'text', text: typeof v === 'string' ? v : JSON.stringify(v ?? 'Fatto.', null, 1) }] })
const S = description => ({ type: 'string', ...(description ? { description } : {}) }), O = (properties, ...required) => ({ type: 'object', properties, required, additionalProperties: false })

/** Le modifiche si provano su una copia e si salvano in una volta sola. */
const draft = async () => { const [d, s] = await Promise.all([load(), schema()]); return new Draft(d, s) }
const save = async (d, out) => d.ops.length ? { ...await run(d.ops), ...(Array.isArray(out) ? { risultati: out } : out) } : out ?? 'Nulla da cambiare.'

/* ---------- Solo da qui ---------- */
const local = []
const tool = (name, about, input, run, hints = {}) => local.push({ name, about, input, run, hints })
const READ = { readOnlyHint: true }
tool('batch', 'Più strumenti di modifica in una chiamata, in ordine: o riescono tutti o non cambia nulla, e nello studio si annullano insieme. "$1.id" usa l\'id restituito dal primo passo. Preferiscilo quando le modifiche sono più di una.', O({ steps: STEPS }, 'steps'), async ({ steps }) => { const d = await draft(); return save(d, runSteps(steps, d)) })
tool('audit', 'Controlla SEO, risposte dirette (AEO), motori con AI (GEO), link rotti, immagini senza testo alternativo e traduzioni mancanti.', O({}), () => api('audit'), READ)
tool('get_stats', 'Statistiche di visita, già sommate: arrivi, pagine, sezioni raggiunte e tempo, clic, clic a vuoto e ripetuti, moduli, obiettivi, con il periodo precedente. Mai singole visite. Di\' su quante visite ti basi.', O({ days: { type: 'integer', enum: [1, 7, 30, 90, 365], description: 'Predefinito 30' }, device: { type: 'string', enum: ['d', 't', 'm'], description: 'Computer, tablet, telefono. Assente = tutti' } }), ({ days = 30, device = '' }) => api(`stats?days=${days}&device=${device}`), READ)
tool('list_translations', 'I testi da tradurre in una lingua, a pezzi, con chiave, posizione e testo originale. Senza state dà quelli mancanti o con l\'originale cambiato. Dopo averli salvati richiama per avere i successivi.', O({ locale: S(), state: { type: 'string', enum: ['todo', 'old', 'all'] }, page: S('Id o nome di pagina, componente o voce'), offset: { type: 'integer', description: 'Quanti saltarne, per rileggere con state all' } }, 'locale'), a => api('i18n-list', a), READ)
tool('save_translations', 'Salva le traduzioni. text deve conservare **grassetto**, [testo](destinazione), [testo]{…}, {segnaposto}, titoletti e immagini dell\'originale; tipo "indirizzo" = solo minuscole senza accenti, numeri e trattini. Quelle sbagliate tornano in "scartate" con il motivo: correggile e salvale di nuovo.', O({ locale: S(), items: { type: 'array', maxItems: 500, items: O({ key: S(), text: S() }, 'key', 'text') } }, 'locale', 'items'), a => api('i18n-save', a))
const sh = promisify(execFile)
/** L'AI legge solo immagini, video, font e PDF, e solo da cartelle adatte: un testo malevolo letto altrove non può farle pubblicare una chiave o un documento privato. */
const KINDS = ['.jpg', '.jpeg', '.png', '.webp', '.avif', '.gif', '.tif', '.tiff', '.svg', '.mp4', '.mov', '.m4v', '.webm', '.woff2'], extra = process.env.CMS_UPLOAD_DIR && !process.env.CMS_UPLOAD_DIR.startsWith('${') ? process.env.CMS_UPLOAD_DIR : ''
async function allowed(path) {
  const real = await realpath(resolve(path)).catch(() => { throw new Error(`Non trovo il file ${path}.`) }), ext = extname(real).toLowerCase(), home = homedir()
  const inside = async d => { const r = relative(await realpath(d).catch(() => '/nessuna'), real); return r && !r.startsWith('..') && !/^([A-Za-z]:|[\\/])/.test(r) && !r.split(/[\\/]/).some(x => x.startsWith('.')) }
  const own = [process.cwd(), ...(extra ? [extra] : [])], common = ['Desktop', 'Downloads', 'Pictures', 'Movies', 'Videos', 'Scrivania', 'Scaricati', 'Immagini', 'Video'].map(x => join(home, x))
  if (ext === '.pdf' ? (await Promise.all(own.map(inside))).some(Boolean) : KINDS.includes(ext) && (await Promise.all([...own, ...common].map(inside))).some(Boolean)) return real
  throw new Error('Posso caricare immagini, video e font dal progetto, da Scrivania, Download, Immagini e Filmati; i PDF solo dal progetto. Per aggiungere una cartella imposta CMS_UPLOAD_DIR.')
}
/** Stessa conversione dello studio, fatta su questo computer: sharp per le immagini, ffmpeg per i video se c'è. */
async function convert(path, m) {
  const ext = extname(path).toLowerCase(), stem = basename(path, extname(path)), data = await readFile(path), asIs = { main: [basename(path), data], variants: [] }
  if (['.jpg', '.jpeg', '.png', '.webp', '.tif', '.tiff'].includes(ext) && m.webp !== false) {
    let sharp; try { sharp = (await import('sharp')).default } catch { return { ...asIs, note: 'sharp non è installato: immagine caricata senza conversione.' } }
    const make = w => sharp(data).rotate().resize({ width: w, withoutEnlargement: true }).webp({ quality: m.quality ?? 82 }).toBuffer({ resolveWithObject: true })
    const { data: main, info } = await make(m.maxWidth ?? 2560), variants = []
    for (const w of [480, 960, 1600]) if (w < info.width * 0.85) variants.push([w, `${stem}.webp`, (await make(w)).data])
    return { main: [`${stem}.webp`, main], width: info.width, height: info.height, variants }
  }
  if (['.mp4', '.mov', '.m4v'].includes(ext) && m.webm !== false) {
    const dir = await mkdtemp(join(tmpdir(), 'cms-'))
    try {
      const out = join(dir, 'v.webm'), cover = join(dir, 'c.png'), fit = "scale='min(1920,iw)':-2"
      await sh('ffmpeg', ['-y', '-i', path, '-vf', fit, '-c:v', 'libvpx-vp9', '-crf', '32', '-b:v', '0', '-row-mt', '1', '-c:a', 'libopus', '-map_metadata', '-1', out], { maxBuffer: 1e8 })
      await sh('ffmpeg', ['-y', '-i', path, '-vf', fit, '-frames:v', '1', cover], { maxBuffer: 1e8 })
      const poster = await convert(cover, { ...m, webp: true })
      return { main: [`${stem}.webm`, await readFile(out)], width: poster.width, height: poster.height, variants: [], poster: [`${stem}-copertina.webp`, poster.main[1]], ...(m.keepMp4 !== false && ext !== '.mov' ? { fallback: [basename(path), data] } : {}) }
    } catch (e) { if (e.code === 'ENOENT' && ext === '.mp4') return { ...asIs, note: 'ffmpeg non è installato: video caricato in MP4. Dallo studio, con Chrome, la conversione è automatica.' }; throw new Error(e.code === 'ENOENT' ? 'Per i MOV serve ffmpeg, oppure caricali dallo studio.' : 'Conversione del video non riuscita.') }
    finally { await rm(dir, { recursive: true, force: true }) }
  }
  return asIs
}
tool('upload_file', 'Carica un file dal computer nella libreria. JPG e PNG diventano WebP, MP4 e MOV diventano WebM.', O({ path: S(), alt: S() }, 'path'), async ({ path, alt }) => {
  path = await allowed(path)
  const c = await convert(path, (await load()).site.media ?? {}), up = async ([name, data]) => { const f = new FormData(); f.append('file', new Blob([data]), name); return api('upload', f) }
  const a = await up(c.main), asset = { ...a, alt, ...(c.width ? { width: c.width, height: c.height } : {}) }
  if (c.variants.length) asset.variants = await Promise.all(c.variants.map(async ([w, n, d]) => ({ w, url: (await up([n, d])).url })))
  if (c.poster) asset.poster = (await up(c.poster)).url
  if (c.fallback) asset.fallback = (await up(c.fallback)).url
  await run([{ op: 'asset.add', asset }])
  return { ...asset, ...(c.note ? { nota: c.note } : {}) }
})
tool('list_changes', 'Cosa cambia tra il sito online e la bozza, una riga per parte (pagine, voci, componenti, stile, impostazioni, lingue), e le pubblicazioni programmate.', O({}), async () => { const [d, online, plans] = [await load(), await api('online'), await api('plans')]; return { daPubblicare: changes(online, d).map(c => ({ id: c.id, nome: c.name, tipo: c.kind, stato: c.what })), programmate: plans.map(p => ({ id: p.id, quando: new Date(p.at).toISOString(), cosa: p.names })) } }, READ)
tool('publish', 'Mette online la bozza, tutta o solo alcune parti, subito o a un orario. Funziona solo se il sito lo permette (CMS_AI_PUBLISH=1) e la persona lo ha chiesto.', O({ only: { type: 'array', minItems: 1, items: S(), description: 'Solo queste parti: gli id di list_changes, oppure titolo o indirizzo di una pagina. Assente = tutto' }, at: S('Data e ora ISO con fuso, es. 2027-01-15T09:00:00+01:00. Assente = subito') }), async ({ only, at }) => {
  const body = {}
  if (only) { const d = await load(), online = await api('online'), list = changes(online, d); body.pick = only.map(x => { if (list.some(c => c.id === x)) return x; const c = list.find(c => c.id === `p:${pageOf(d, x).id}`); if (!c) throw new Error(`"${x}" non ha modifiche da pubblicare.`); return c.id }) }
  if (at) { if (!/T.*(Z|[+-]\d\d:?\d\d)$/.test(at) || Number.isNaN(+new Date(at))) throw new Error('Scrivi data e ora con il fuso, es. 2027-01-15T09:00:00+01:00.'); body.at = +new Date(at) }
  const r = await api('publish', body); return r.plan ? `Programmata per ${new Date(r.at).toISOString()} (id ${r.plan}).` : r.part ? 'Pubblicate solo le parti scelte: il resto è in bozza.' : `Pubblicato, revisione ${r.rev}.`
}, { destructiveHint: true })
tool('cancel_scheduled', 'Annulla una pubblicazione programmata. Le modifiche restano in bozza. Vale la stessa regola di publish.', O({ id: S() }, 'id'), async ({ id }) => { await api('unplan', { id }); return 'Annullata.' }, { destructiveHint: true })

const server = new Server({ name: 'cms', version: '0.2.0' }, { capabilities: { tools: {} }, instructions: 'Patchwork, il CMS di questo sito: ne gestisce pagine e contenuti. Parti da site_overview, poi get_page per avere gli id. Tutto finisce in bozza: chiama publish solo se la persona lo chiede. Nei testi: **grassetto**, *corsivo*, [link](page:id), [parole]{c=--colore h=--evidenziatore f=--font w=600 z=1.2em u s a=page:id}. Titoli e paragrafi prendono corpo e interlinea dalla scala tipografica: non impostarli sui singoli elementi. Per più modifiche insieme usa batch.' })
server.setRequestHandler(ListToolsRequestSchema, async () => ({ tools: [...TOOLS.map(t => ({ name: t.name, description: t.about, inputSchema: t.input, annotations: t.read ? READ : t.destructive ? { destructiveHint: true } : {} })), ...local.map(t => ({ name: t.name, description: t.about, inputSchema: t.input, annotations: t.hints }))] }))
server.setRequestHandler(CallToolRequestSchema, async ({ params: { name, arguments: a = {} } }) => {
  try {
    const own = local.find(t => t.name === name), t = own ?? toolOf(name), e = check(t.input, a); if (e) throw new Error(e)
    if (own) return text(await own.run(a))
    const d = await draft(), out = t.run(a, d); return text(t.read ? out : await save(d, out))
  } catch (e) { return { ...text(e.message), isError: true } }
})
await server.connect(new StdioServerTransport())
