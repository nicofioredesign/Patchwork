#!/usr/bin/env node
/** Installa il CMS in un sito Next.js (App Router) esistente: node install.mjs ../mio-sito [--cloudflare]. Non sovrascrive mai i tuoi file. */
import { spawnSync } from 'node:child_process'
import { cp, mkdir, readFile, rm, writeFile, access } from 'node:fs/promises'
import { dirname, join, resolve, relative, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const [major, minor] = process.versions.node.split('.').map(Number)
if (major < 22 || (major === 22 && minor < 18)) { console.error(`Serve Node 22.18 o più recente, qui c'è ${process.versions.node}. Vale anche per i comandi cms:… e per l'MCP.`); process.exit(1) }
const from = dirname(fileURLToPath(import.meta.url)), to = resolve(process.argv[2] ?? '')
const has = p => access(p).then(() => true, () => false)
if (!process.argv[2] || !(await has(join(to, 'package.json')))) { console.error('Uso: node install.mjs <cartella del sito Next.js>'); process.exit(1) }
const base = (await has(join(to, 'src/app'))) ? 'src' : '', app = join(base, 'app')
if (!(await has(join(to, app)))) { console.error('Non trovo la cartella app/: serve Next.js con App Router.'); process.exit(1) }

// i progetti nuovi usano Cache Components: lì la cache si dichiara in un altro modo
let cached = false
for (const f of ['next.config.ts', 'next.config.mjs', 'next.config.js']) if (await has(join(to, f))) cached = /cacheComponents\s*:\s*true/.test(await readFile(join(to, f), 'utf8'))

const done = [], skipped = [], todo = []
const put = async (path, data) => { const d = join(to, path); if (await has(d)) return void skipped.push(path); await mkdir(dirname(d), { recursive: true }); await writeFile(d, data); done.push(path) }
const copy = async path => { const t = await readFile(join(from, path), 'utf8'); return cached ? t.replace(/^export const revalidate = .*\n/m, '') : t }

// il motore si può aggiornare rilanciando lo script: si riscrivono solo cms/, public/cms-studio/ e CMS.md
await cp(join(from, 'cms'), join(to, base, 'cms'), { recursive: true }); done.push(join(base, 'cms/'))
// i pezzi dell'editor cambiano nome a ogni versione: senza questa pulizia i vecchi resterebbero per sempre
await rm(join(to, 'public/cms-studio'), { recursive: true, force: true }); await cp(join(from, 'public/cms-studio'), join(to, 'public/cms-studio'), { recursive: true }); done.push('public/cms-studio/')
// content/ resta nella radice del progetto anche quando il codice sta in src/
if (base) for (const n of ['store.ts', 'store-cloudflare.ts']) { const f = join(to, base, 'cms/server', n); await writeFile(f, (await readFile(f, 'utf8')).replace('../../content/site.json', '../../../content/site.json')) }

if (cached) await writeFile(join(to, base, 'cms/server/published.ts'), `import { cacheLife, cacheTag } from 'next/cache'\nimport { livePublished } from './store.ts'\n\n/** Il documento online, letto dal sito pubblico. */\nexport async function getPublished() {\n  'use cache'\n  cacheLife('minutes')\n  cacheTag('cms')\n  return livePublished()\n}\n`)
// sitemap e robots scritti da una versione precedente del kit si aggiornano; i tuoi restano come sono
const MINE = { 'app/sitemap.ts': 'sitemapUrls(await getPublished())', 'app/robots.ts': 'const { site } = await getPublished()' }
for (const [f, sign] of Object.entries(MINE)) { const d = join(to, base, f); if (await has(d) && (await readFile(d, 'utf8')).includes(sign)) { await writeFile(d, await copy(f)); done.push(`${join(base, f)} (aggiornato)`) } }
for (const f of ['app/studio/route.ts', 'app/api/cms/[...path]/route.ts', 'app/cms-preview/page.tsx', 'app/cms-preview/canvas.tsx', 'app/uploads/[file]/route.ts', 'app/sitemap.ts', 'app/robots.ts', 'app/llms.txt/route.ts', 'app/llms-full.txt/route.ts', 'app/not-found.tsx']) await put(join(base, f), await copy(f))
// se hai già una home, le pagine del CMS convivono: la home passa al CMS quando togli app/page.tsx
const home = (await has(join(to, app, 'page.tsx'))) || (await has(join(to, app, 'page.jsx')))
await put(join(app, home ? '[...slug]' : '[[...slug]]', 'page.tsx'), home ? (await copy('app/[[...slug]]/page.tsx')).replace('slug?: string[]', 'slug: string[]').replace('generateStaticParams = cmsStaticParams', "generateStaticParams = async () => { const p = (await cmsStaticParams()).filter(p => p.slug.length); return p.length ? p : [{ slug: ['_'] }] }") : await copy('app/[[...slug]]/page.tsx'))
await put(join(base, 'cms.config.ts'), `import { defineCms } from './cms/runtime/define.ts'\nimport { allPlugins } from './cms/plugins/index.ts'\nimport { blocks } from './blocks/index.ts'\n\nexport const cms = defineCms({ blocks, plugins: allPlugins })\n`)
await put(join(base, 'blocks/index.ts'), `import { defineBlock } from '../cms/runtime/define.ts'\n\n/** Le sezioni di questo sito modificabili dallo studio. Vedi CMS.md. */\nexport const blocks: ReturnType<typeof defineBlock>[] = []\n`)
const name = JSON.parse(await readFile(join(to, 'package.json'), 'utf8')).name ?? 'Il mio sito'
// niente scala tipografica: valgono gli stili del sito. In Tipografia, "Usa gli stili del sito" li porta nello studio
await put('content/site.json', JSON.stringify({ version: 1, rev: 1, site: { name, url: 'https://example.com', lang: 'it', titleTemplate: `%s — ${name}`, description: '', modules: {} }, tokens: [], components: [], pages: [{ id: 'home', title: 'Home', slug: '/', seo: {}, root: { id: 'root-home', type: 'stack', name: 'Pagina', props: { tag: 'main', anchor: '' }, children: [] } }], type: [], classes: [], assets: [], plugins: { gsap: { on: true, options: {} } }, redirects: [] }, null, 2))
await writeFile(join(to, 'CMS.md'), await copy('CMS.md')); done.push('CMS.md')
await put('.env.example', await copy('.env.example'))
// i comandi sono del kit, come CMS.md: seguono la sua versione
for (const f of ['cms-adatta', 'cms-traduci', 'cms-visibilita'].map(n => `.claude/commands/${n}.md`)) { await mkdir(join(to, '.claude/commands'), { recursive: true }); await writeFile(join(to, f), await copy(f)); done.push(f) }

const mcpFile = join(to, '.mcp.json'), mcp = (await has(mcpFile)) ? JSON.parse(await readFile(mcpFile, 'utf8')) : {}
if (!mcp.mcpServers?.cms) { const ours = JSON.parse(await copy('.mcp.json')).mcpServers.cms; ours.args = [join(base, 'cms/mcp/server.mjs')]; mcp.mcpServers = { ...mcp.mcpServers, cms: ours }; await writeFile(mcpFile, JSON.stringify(mcp, null, 2)); done.push('.mcp.json') }
const pkgFile = join(to, 'package.json'), pkg = JSON.parse(await readFile(pkgFile, 'utf8')), ours = JSON.parse(await copy('package.json'))
pkg.dependencies ??= {}
// sottodominio e intestazioni di sicurezza passano dalla configurazione di Next
for (const f of ['next.config.ts', 'next.config.mjs', 'next.config.js']) if (await has(join(to, f))) {
  const c = await readFile(join(to, f), 'utf8'), m = c.match(/export default ([A-Za-z_$][\w$]*);?/)
  if (!c.includes('withCms') && m) { await writeFile(join(to, f), `import { withCms } from './${join(base, 'cms/next.ts')}'\n${c.replace(m[0], `export default withCms(${m[1]});`)}`); done.push(`${f} (aggiunto withCms)`) }
  else if (!c.includes('withCms')) todo.push(`In ${f} avvolgi la configurazione: export default withCms({ ... })`)
}
const ig = join(to, '.gitignore'), igText = (await has(ig)) ? await readFile(ig, 'utf8') : ''
const hide = ['.cms/', 'backup/'].filter(x => !igText.split(/\r?\n/).some(l => l.trim().replace(/^\//, '') === x))
if (hide.length) await writeFile(ig, `${igText.trimEnd()}\n\n# CMS: utenti in locale e copie del sito\n${hide.join('\n')}\n`)
for (const d of ['gsap', 'lenis', '@modelcontextprotocol/sdk']) pkg.dependencies[d] ??= ours.dependencies[d]
pkg.devDependencies ??= {}
for (const d of ['lucide-react', 'esbuild', 'mediabunny', 'uqr', '@jsquash/webp']) if (!pkg.dependencies[d]) pkg.devDependencies[d] ??= ours.devDependencies[d]
pkg.scripts = { ...pkg.scripts, 'studio:build': `node ${join(base, 'cms/scripts/build-studio.mjs')}`, 'cms:backup': `node ${join(base, 'cms/scripts/backup.mjs')}`, 'cms:pull': `node ${join(base, 'cms/scripts/backup.mjs')} --pull`, 'cms:sezioni': `node ${join(base, 'cms/scripts/sections.mjs')}`, 'cms:importa': `node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON ${join(base, 'cms/scripts/import.mjs')}`, 'cms:cloudflare': `node ${join(base, 'cms/scripts/cloudflare.mjs')}` }
const tsFile = join(to, 'tsconfig.json'); let ts = (await has(tsFile)) && await readFile(tsFile, 'utf8')
// un sito in solo JavaScript: il CMS è in TypeScript e gli serve la sua configurazione, con le stesse scorciatoie (@/) di jsconfig.json
if (!ts) {
  let own = {}; try { own = JSON.parse((await readFile(join(to, 'jsconfig.json'), 'utf8')).replace(/^\s*\/\/.*$/gm, '')).compilerOptions ?? {} } catch { /* nessuna scorciatoia */ }
  const c = JSON.parse(await readFile(join(from, 'tsconfig.json'), 'utf8')), paths = Object.entries(own.paths ?? {}).map(([k, l]) => [k, l.map(p => './' + join(own.baseUrl ?? '.', p).split(sep).join('/'))]); if (paths.length) c.compilerOptions.paths = Object.fromEntries(paths)
  ts = JSON.stringify(c, null, 2) + '\n'; await writeFile(tsFile, ts); done.push('tsconfig.json'); for (const d of ['typescript', '@types/react', '@types/react-dom', '@types/node']) if (!pkg.dependencies[d]) pkg.devDependencies[d] ??= ours.devDependencies[d]
}
await writeFile(pkgFile, JSON.stringify(pkg, null, 2) + '\n')
if (ts && !ts.includes('allowImportingTsExtensions')) await writeFile(tsFile, ts.replace(/"compilerOptions"\s*:\s*\{/, m => `${m}\n    "allowImportingTsExtensions": true,`))

// si adatta all'hosting: se il sito va su Cloudflare, prepara anche database e file
let wrangler = process.argv.includes('--cloudflare')
for (const f of ['wrangler.jsonc', 'wrangler.json', 'wrangler.toml']) wrangler ||= await has(join(to, f))
if (wrangler) { const c = await (await import('./cms/scripts/cloudflare.mjs')).setupCloudflare(to); done.push(...c.done); todo.push(...c.todo) }

console.log(`Installato in ${relative(process.cwd(), to) || '.'}:\n  ${done.join('\n  ')}`)
if (skipped.length) console.log(`Già presenti, non toccati:\n  ${skipped.join('\n  ')}`)
// un sito nuovo per il CMS: le sue sezioni, le pagine e i contatti entrano subito nello studio
const run = (f, ...a) => spawnSync(process.execPath, ['--disable-warning=MODULE_TYPELESS_PACKAGE_JSON', join(to, base, 'cms/scripts', f), ...a], { cwd: to, encoding: 'utf8' }), fresh = done.includes('content/site.json') && !process.argv.includes('--senza-sezioni')
const got = fresh ? run('import.mjs') : null, seen = run('sections.mjs')
if (got?.status === 0 && got.stdout) console.log(`\nHo portato nello studio le sezioni del sito:${got.stdout}`)
else if (got) { console.log(/next\/dist|Cannot find/.test(got.stderr) ? '\nPer importare le sezioni servono le dipendenze: npm install, poi npm run cms:importa' : `\nNon sono riuscito a importare le sezioni: ${got.stderr.trim().split('\n')[0]}`) }
else if (seen.status === 1 && seen.stdout) console.log(`\nLe sezioni che ho trovato nel sito:${seen.stdout.replace(/\n\n\d+ da sistemare[^]*/, '')}`)
console.log(`\nOra:\n  1. npm install\n  2. npm run dev e apri /studio\n  3. in Claude Code: /cms-adatta, per ciò che resta da fare\n  Per vedere a che punto è: npm run cms:sezioni`)
if (todo.length) console.log(`\nDa fare a mano:\n  ${todo.join('\n  ')}`)
if (home) console.log('\nLe tue pagine attuali restano online come sono. Quando la versione dello studio ti convince: npm run cms:importa -- --attiva')
