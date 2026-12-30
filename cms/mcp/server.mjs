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
import { ISTRUZIONI, O, S, strumenti } from '../core/mcp.ts'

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
const { tool, run, load, list, call } = strumenti(api)

/* ---------- Solo da qui: i file del computer ---------- */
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

const server = new Server({ name: 'cms', version: '1.0.0' }, { capabilities: { tools: {} }, instructions: ISTRUZIONI })
server.setRequestHandler(ListToolsRequestSchema, async () => ({ tools: list() }))
server.setRequestHandler(CallToolRequestSchema, async ({ params: { name, arguments: a = {} } }) => call(name, a))
await server.connect(new StdioServerTransport())
