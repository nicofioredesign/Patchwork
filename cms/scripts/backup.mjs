#!/usr/bin/env node
/** Copia il sito online su questo computer.
 *    npm run cms:backup -- https://cms.nomedominio.it            uno zip in backup/, da rimettere con lo studio
 *    npm run cms:pull   -- https://cms.nomedominio.it            lo stesso sito qui, pronto per npm run dev
 *  Serve CMS_TOKEN uguale a quello online (anche da .env.local). Opzioni: --keep 10 (quanti zip tenere), --out cartella. */
import { createWriteStream } from 'node:fs'
import { access, mkdir, readdir, readFile, rename, rm, writeFile } from 'node:fs/promises'
import { once } from 'node:events'
import { join, resolve } from 'node:path'
import { fileName, layout, README, remap, siteFiles, stampName } from '../core/backup.ts'
import { zip } from '../core/zip.ts'

const die = m => { console.error(m); process.exit(1) }, args = process.argv.slice(2), opt = n => { const i = args.indexOf(`--${n}`); return i < 0 ? undefined : args[i + 1] }, pull = args.includes('--pull')
for (const f of ['.env.local', '.env']) try { process.loadEnvFile(f) } catch { /* non c'è */ }
const site = (args.find((a, i) => /^https?:\/\//.test(a) && !args[i - 1]?.startsWith('--')) ?? process.env.CMS_URL ?? '').replace(/\/+$/, ''), token = process.env.CMS_TOKEN ?? '', keep = Number(opt('keep') ?? 10), out = resolve(opt('out') ?? 'backup')
if (!site) die('Indica l\'indirizzo dello studio online: npm run cms:backup -- https://cms.nomedominio.it')
const here = /^http:\/\/(localhost|127\.0\.0\.1|[\w.-]+\.localhost)([:/]|$)/.test(site); if (!here && !site.startsWith('https://')) die('L\'indirizzo deve iniziare con https://')
if (!Number.isInteger(keep) || keep < 1) die('--keep vuole un numero, almeno 1.')
const access_ = process.env.CF_ACCESS_CLIENT_ID ? { 'CF-Access-Client-Id': process.env.CF_ACCESS_CLIENT_ID, 'CF-Access-Client-Secret': process.env.CF_ACCESS_CLIENT_SECRET ?? '' } : {}, H = { 'x-cms': '1', 'x-cms-client': 'mcp', ...(token ? { Authorization: `Bearer ${token}` } : {}), ...access_ }
const api = async (path, body) => { const r = await fetch(`${site}/api/cms/${path}`, { redirect: 'error', headers: { ...H, ...(body ? { 'Content-Type': 'application/json' } : {}) }, ...(body ? { method: 'POST', body: JSON.stringify(body) } : {}) }).catch(e => die(`${site} non risponde (${e.cause?.code ?? e.message}).`)); const d = await r.json().catch(() => ({})); if (!r.ok) die(r.status === 401 ? 'Accesso negato: CMS_TOKEN deve essere uguale qui e nel sito online.' : d.error ?? `Errore ${r.status}`); return d }
/** Ai file si manda il token solo se stanno sullo stesso indirizzo dello studio. */
const file = async u => { const own = !/^https?:/.test(u), r = await fetch(own ? new URL(u, site + '/') : u, { headers: own ? access_ : {} }).catch(() => null); return r?.ok ? new Uint8Array(await r.arrayBuffer()) : null }

const { doc: draft } = await api('doc'), online = await api('online'), urls = siteFiles(draft, online), lost = []
console.log(`${draft.site.name}: ${draft.pages.length} pagine, ${urls.length} file.`)

if (pull) {
  if (here) die('Il sito indicato è già su questo computer.')
  const content = resolve('content'), has = p => access(p).then(() => true, () => false)
  // quello che c'è adesso non si perde: va da parte prima di scrivere
  if (await has(content)) { const old = join(out, `locale-prima-di-${stampName('copia').replace('copia_', '').replace('.zip', '')}`); await mkdir(old, { recursive: true }); for (const f of ['site.json', 'draft.json']) if (await has(join(content, f))) await writeFile(join(old, f), await readFile(join(content, f))); console.log(`La copia locale di prima è in ${old}`) }
  const up = resolve('public/uploads'), map = new Map(), paths = layout(urls); await mkdir(up, { recursive: true }); await mkdir(content, { recursive: true })
  for (const u of urls) { const name = fileName(paths[u]), to = join(up, name); if (!(await has(to))) { const d = await file(u); if (!d) { lost.push(u); continue } await writeFile(to, d) } if (u !== `/uploads/${name}`) map.set(u, `/uploads/${name}`) }
  const put = async (f, d) => { const t = join(content, `${f}.tmp`); await writeFile(t, JSON.stringify(remap(d, map), null, 2)); await rename(t, join(content, f)) }
  await put('site.json', online); await put('draft.json', draft)
  console.log('Fatto: npm run dev per vederlo. Le modifiche fatte qui non toccano il sito online.')
} else {
  await mkdir(out, { recursive: true })
  const name = stampName(draft.site.name), to = join(out, name), paths = layout(urls), tmp = `${to}.tmp`, w = createWriteStream(tmp), enc = s => new TextEncoder().encode(s), found = {}
  async function* parts() { yield { name: 'LEGGIMI.txt', data: enc(README) }; for (const u of urls) { const d = await file(u); if (!d) { lost.push(u); continue } found[u] = paths[u]; yield { name: paths[u], data: d } } yield { name: 'backup.json', data: enc(JSON.stringify({ kit: 'cms', v: 1, at: new Date().toISOString(), site: draft.site.name, url: site, draft, online, files: found })) } }
  try { for await (const c of zip(parts())) if (!w.write(c)) await once(w, 'drain'); w.end(); await once(w, 'finish'); await rename(tmp, to) } catch (e) { w.destroy(); await rm(tmp, { force: true }); die(e.message) }
  await api('backup-done', {}); console.log(`Salvato ${to}`)
  // si tolgono solo gli zip fatti da questo script per questo sito, dal più vecchio
  const mine = new RegExp(`^${stampName(draft.site.name).split('_')[0]}_\\d{4}-\\d{2}-\\d{2}_\\d{2}-\\d{2}\\.zip$`), old = (await readdir(out)).filter(f => mine.test(f)).sort().reverse().slice(keep)
  for (const f of old) { await rm(join(out, f)); console.log(`Tolto il più vecchio: ${f}`) }
}
if (lost.length) { console.error(`Attenzione, ${lost.length} file non trovati:\n  ${lost.join('\n  ')}`); process.exitCode = 2 }
