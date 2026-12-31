#!/usr/bin/env node
/** Installa il CMS in un sito Next.js (App Router) esistente: node install.mjs ../mio-sito [--cloudflare]. Non sovrascrive mai i tuoi file. */
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { homedir } from 'node:os'
import { createInterface } from 'node:readline/promises'
import { cp, mkdir, readdir, readFile, rm, writeFile, access } from 'node:fs/promises'
import { dirname, join, resolve, relative, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { detect, sayStack } from './cms/scripts/stack.mjs'
import { lingueSito, nomi } from './cms/scripts/lingua.mjs'
import { langName } from './cms/core/i18n.ts'
import { linguaStudio } from './cms/core/lingua.ts'

const [major, minor] = process.versions.node.split('.').map(Number)
if (major < 22 || (major === 22 && minor < 18)) { console.error(`Serve Node 22.18 o più recente, qui c'è ${process.versions.node}. Vale anche per i comandi cms:… e per l'MCP.`); process.exit(1) }
const from = dirname(fileURLToPath(import.meta.url)), to = resolve(process.argv[2] ?? '')
const has = p => access(p).then(() => true, () => false)
// node install.mjs --skill: il comando /patchwork in Claude Code, per tutti i tuoi siti
if (process.argv.includes('--skill')) {
  const d = join(homedir(), '.claude/skills/patchwork'); await mkdir(d, { recursive: true }); await writeFile(join(d, 'SKILL.md'), (await readFile(join(from, 'skills/patchwork/SKILL.md'), 'utf8')).replaceAll('~/patchwork', from))
  console.log(`Fatto. In Claude Code, dalla cartella di un sito, scrivi /patchwork.\nUsa il kit che sta in ${from}: non spostarlo, oppure rilancia questo comando.`); process.exit()
}
if (!process.argv[2] || !(await has(join(to, 'package.json')))) { console.error('Uso: node install.mjs <cartella del sito Next.js>'); process.exit(1) }
const stack = detect(to); console.log(`Stack del sito\n${sayStack(stack)}\n`)
if (!stack.ok) { console.error(stack.stop.join('\n')); process.exit(1) }
const base = (await has(join(to, 'src/app'))) ? 'src' : '', app = join(base, 'app')
if (!(await has(join(to, app)))) { console.error('Non trovo la cartella app/: serve Next.js con App Router.'); process.exit(1) }

// la lingua del sito la dicono i suoi testi, e diventa anche quella di Patchwork. Se ne ha più di una la sceglie una persona, prima di toccare qualunque file
const nuovo = !(await has(join(to, 'content/site.json'))), { letta, lingue } = lingueSito(to), nl = c => langName(c, 'it').toLowerCase(), detta = process.argv.flatMap((a, i, l) => a === '--lingua' ? [l[i + 1] ?? ''] : a.startsWith('--lingua=') ? [a.slice(9)] : [])[0]?.toLowerCase()
if (detta !== undefined && !/^[a-z]{2}(-[a-z]{2})?$/.test(detta)) { console.error('Dopo --lingua va il codice della lingua, es. --lingua it'); process.exit(1) }
let scelta = detta ?? ''
if (!scelta && nuovo && lingue.length > 1) {
  const e = lingue.map(nl), chi = `Il sito è in ${e.slice(0, -1).join(', ')} e ${e.at(-1)}.`
  if (process.stdin.isTTY && process.stdout.isTTY) {
    const r = createInterface({ input: process.stdin, output: process.stdout }), t = (await r.question(`${chi} Qual è la lingua principale? Anche lo studio sarà in quella.\n${lingue.map((l, i) => `  ${i + 1}. ${nl(l)}${i ? '' : ' (Invio)'}`).join('\n')}\n> `)).trim().toLowerCase(); r.close()
    scelta = !t ? lingue[0] : lingue[+t - 1] ?? lingue.find(l => l === t || nl(l) === t) ?? ''
    if (!scelta) { console.error('Non è tra le lingue del sito: rilancia e scegline una. Non ho toccato niente.'); process.exit(1) }
  } else { console.log(`${chi} Qual è la lingua principale? Anche lo studio sarà in quella.\nNon ho ancora toccato niente. Rilancia lo stesso comando aggiungendo:\n${lingue.map((l, i) => `  --lingua ${l}${i ? '' : '   (la più probabile)'}`).join('\n')}`); process.exit(2) }
}

// i progetti nuovi usano Cache Components: lì la cache si dichiara in un altro modo
let cached = false
for (const f of ['next.config.ts', 'next.config.mjs', 'next.config.js']) if (await has(join(to, f))) cached = /cacheComponents\s*:\s*true/.test(await readFile(join(to, f), 'utf8'))

const done = [], skipped = [], todo = []
// robots.js vale quanto robots.ts: se c'è già il tuo, in qualunque formato, resta quello
const twin = async d => { if (await has(d)) return d; const m = d.match(/^(.*)\.tsx?$/); if (m) for (const e of ['ts', 'tsx', 'js', 'jsx']) if (await has(`${m[1]}.${e}`)) return `${m[1]}.${e}`; return /[\\/](robots|sitemap)\.ts$/.test(d) && await has(d.replace(/\.ts$/, /robots/.test(d) ? '.txt' : '.xml')) ? d.replace(/\.ts$/, /robots/.test(d) ? '.txt' : '.xml') : null }
const put = async (path, data) => { const d = join(to, path), there = await twin(d); if (there) return void skipped.push(relative(to, there)); await mkdir(dirname(d), { recursive: true }); await writeFile(d, data); done.push(path) }
const copy = async path => { const t = await readFile(join(from, path), 'utf8'); return cached ? t.replace(/^export const revalidate = .*\n/m, '') : t }

// il motore si può aggiornare rilanciando lo script: si riscrivono solo cms/, public/cms-studio/ e CMS.md
// i file del motore che hai cambiato a mano finiscono prima in backup/, così un aggiornamento non cancella il tuo lavoro
const VERSION = JSON.parse(await readFile(join(from, 'package.json'), 'utf8')).version, engine = join(to, base, 'cms'), sheet = join(engine, 'versione.json')
const all = async (d, at = '') => (await Promise.all((await readdir(join(d, at), { withFileTypes: true })).map(e => e.isDirectory() ? all(d, join(at, e.name)) : [join(at, e.name)]))).flat()
const sign = async f => createHash('sha256').update(await readFile(f)).digest('hex').slice(0, 16), before = (await has(sheet)) ? JSON.parse(await readFile(sheet, 'utf8')) : null, touched = []
if (before) for (const [f, h] of Object.entries(before.files)) { const at = join(engine, f); if (!(await has(at))) continue; if (await sign(at) !== h) { touched.push(f); const keep = join(to, 'backup', `motore-${before.version}`, f); await mkdir(dirname(keep), { recursive: true }); await cp(at, keep) } if (!(await has(join(from, 'cms', f)))) await rm(at) }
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
const linguaDi = scelta || letta || 'it'
// le versioni prima scrivevano sempre "it": se il sito è in un'altra lingua sola e nessuno l'ha tradotto, si corregge. Quella scelta a mano, diversa da "it", resta
const corretta = detta || (letta !== 'it' && !lingue.includes('it') && before && /^0\.\d\./.test(before.version) ? letta : '')
if (corretta && !nuovo) for (const f of ['content/site.json', 'content/draft.json']) if (await has(join(to, f))) { const t = await readFile(join(to, f), 'utf8'), d = JSON.parse(t); if (d.site && d.site.lang !== corretta && (detta || d.site.lang === 'it') && !d.site.locales?.length) { d.site.lang = corretta; nomi(d); await writeFile(join(to, f), JSON.stringify(d, null, 2) + (t.endsWith('\n') ? '\n' : '')); done.push(`${f} (lingua del sito: ${nl(corretta)})`) } }
// niente scala tipografica: valgono gli stili del sito. In Tipografia, "Usa gli stili del sito" li porta nello studio
await put('content/site.json', JSON.stringify({ version: 1, rev: 1, site: { name, url: 'https://example.com', lang: linguaDi, titleTemplate: `%s — ${name}`, description: '', modules: {} }, tokens: [], components: [], pages: [{ id: 'home', title: 'Home', slug: '/', seo: {}, root: { id: 'root-home', type: 'stack', name: 'Pagina', props: { tag: 'main', anchor: '' }, children: [] } }], type: [], classes: [], assets: [], plugins: { gsap: { on: true, options: {} } }, redirects: [] }, null, 2))
await writeFile(join(to, 'CMS.md'), await copy('CMS.md')); done.push('CMS.md')
await put('.env.example', await copy('.env.example'))
// i comandi sono del kit, come CMS.md: seguono la sua versione
await mkdir(join(to, '.claude/skills/patchwork'), { recursive: true }); await writeFile(join(to, '.claude/skills/patchwork/SKILL.md'), await copy('skills/patchwork/SKILL.md')); done.push('.claude/skills/patchwork/SKILL.md')
for (const f of ['cms-adatta', 'cms-alt', 'cms-traduci', 'cms-visibilita'].map(n => `.claude/commands/${n}.md`)) { await mkdir(join(to, '.claude/commands'), { recursive: true }); await writeFile(join(to, f), await copy(f)); done.push(f) }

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
pkg.scripts = { ...pkg.scripts, 'studio:build': `node ${join(base, 'cms/scripts/build-studio.mjs')}`, 'cms:backup': `node ${join(base, 'cms/scripts/backup.mjs')}`, 'cms:pull': `node ${join(base, 'cms/scripts/backup.mjs')} --pull`, 'cms:sezioni': `node ${join(base, 'cms/scripts/sections.mjs')}`, 'cms:importa': `node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON ${join(base, 'cms/scripts/import.mjs')}`, 'cms:accesso': `node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON ${join(base, 'cms/scripts/accesso.mjs')}`, 'cms:cloudflare': `node ${join(base, 'cms/scripts/cloudflare.mjs')}`, 'cms:stack': `node ${join(base, 'cms/scripts/stack.mjs')}` }
const tsFile = join(to, 'tsconfig.json'); let ts = (await has(tsFile)) && await readFile(tsFile, 'utf8')
// un sito in solo JavaScript: il CMS è in TypeScript e gli serve la sua configurazione, con le stesse scorciatoie (@/) di jsconfig.json
if (!ts) {
  let own = {}; try { own = JSON.parse((await readFile(join(to, 'jsconfig.json'), 'utf8')).replace(/^\s*\/\/.*$/gm, '')).compilerOptions ?? {} } catch { /* nessuna scorciatoia */ }
  const c = JSON.parse(await readFile(join(from, 'tsconfig.json'), 'utf8')), paths = Object.entries(own.paths ?? {}).map(([k, l]) => [k, l.map(p => './' + join(own.baseUrl ?? '.', p).split(sep).join('/'))]); if (paths.length) c.compilerOptions.paths = Object.fromEntries(paths)
  ts = JSON.stringify(c, null, 2) + '\n'; await writeFile(tsFile, ts); done.push('tsconfig.json')
}
// TypeScript 7 funziona solo con le versioni più recenti di Next: la 5.9 va bene con tutte
ours.devDependencies.typescript = '^5.9.3'
for (const d of ['typescript', '@types/react', '@types/react-dom', '@types/node']) if (!pkg.dependencies[d]) pkg.devDependencies[d] ??= ours.devDependencies[d]
await writeFile(pkgFile, JSON.stringify(pkg, null, 2) + '\n')
if (ts && !ts.includes('allowImportingTsExtensions')) await writeFile(tsFile, ts.replace(/"compilerOptions"\s*:\s*\{/, m => `${m}\n    "allowImportingTsExtensions": true,`))

/* si adatta allo stack: il motore non deve pesare sul CSS del sito né far fallire i suoi controlli */
const p = x => join(base, x).split(sep).join('/'), change = async (f, fn, say) => { const old = await readFile(join(to, f), 'utf8'), now = fn(old); if (now && now !== old) { await writeFile(join(to, f), now); done.push(`${f} (${say})`); return true } return false }
const out = [`${p('cms')}/**`, 'public/cms-studio/**', `${p('blocks/importati')}/**`], F = stack.files
if (F.lint && !(await readFile(join(to, F.lint), 'utf8')).includes('public/cms-studio')) {
  const l = out.map(x => `'${x}'`).join(', '), ok = await change(F.lint, t => /^\.eslintrc\.json$/.test(F.lint) ? (() => { try { const c = JSON.parse(t); c.ignorePatterns = [...[c.ignorePatterns ?? []].flat(), ...out]; return JSON.stringify(c, null, 2) + '\n' } catch { return '' } })()
    : /globalIgnores\(\s*\[/.test(t) ? t.replace(/globalIgnores\(\s*\[/, m => `${m}\n    // Patchwork\n    ${l},`) : /(export default|=)\s*(defineConfig\()?\s*\[/.test(t) ? t.replace(/(export default|=)\s*(defineConfig\()?\s*\[(?![^]*(export default|=)\s*defineConfig\(\s*\[)/, m => `${m}\n  /* Patchwork */ { ignores: [${l}] },`) : '', 'il motore è fuori dal lint')
  if (!ok) todo.push(`In ${F.lint} escludi dal lint: ${out.join(', ')}`)
}
if (F.biome && !(await readFile(join(to, F.biome), 'utf8')).includes('cms-studio')) todo.push(`In ${F.biome} escludi: ${out.join(', ')}`)
if (F.prettier) { const f = join(to, '.prettierignore'), t = (await has(f)) ? await readFile(f, 'utf8') : ''; if (!t.includes('public/cms-studio')) { await writeFile(f, `${t.trimEnd()}${t.trim() ? '\n\n' : ''}# Patchwork\n${out.map(x => '/' + x.replace('/**', '')).join('\n')}\n`); done.push('.prettierignore') } }
if (stack.tailwind >= 4 && F.css) {
  const up = relative(dirname(F.css), '.').split(sep).join('/') || '.', [, minor4] = stack.twVersion.split('.').map(Number)
  if (stack.tailwind > 4 || !(minor4 < 1)) await change(F.css, t => t.includes('cms-studio') ? '' : t.replace(/^(?:[^]*\n)?[ \t]*@import\s[^;\n]+;/, m => `${m}\n\n/* Patchwork: le classi del motore non servono al sito */\n@source not "${up}/${p('cms')}";\n@source not "${up}/public/cms-studio";\n@source not "${up}/${p('blocks/importati/originali')}";\n`), 'Tailwind non legge il motore')
} else if (stack.tailwind === 3) {
  const want = [`'./${p('blocks')}/**/*.{ts,tsx}'`, `'./content/site.json'`], ok = F.tailwind && ((await readFile(join(to, F.tailwind), 'utf8')).includes('content/site.json') || await change(F.tailwind, t => /content\s*:\s*\[/.test(t) ? t.replace(/content\s*:\s*\[/, m => `${m}\n    /* Patchwork */ ${want.join(', ')},\n    `) : /content\s*:\s*\{[^}]*files\s*:\s*\[/.test(t) ? t.replace(/files\s*:\s*\[/, m => `${m}${want.join(', ')}, `) : '', 'Tailwind legge le sezioni importate'))
  if (!ok) todo.push(`Nella configurazione di Tailwind aggiungi a content: ${want.join(', ')}`)
}
if (stack.strict) for (const f of await all(engine)) if (/\.tsx?$/.test(f)) { const t = await readFile(join(engine, f), 'utf8'); if (!t.startsWith('// @ts-nocheck')) await writeFile(join(engine, f), `// @ts-nocheck\n${t}`) }
await writeFile(join(engine, 'stack.json'), JSON.stringify({ list: stack.list, servizi: stack.servizi, notes: stack.notes }, null, 1) + '\n')

// si adatta all'hosting: se il sito va su Cloudflare, prepara anche database e file
let wrangler = process.argv.includes('--cloudflare')
for (const f of ['wrangler.jsonc', 'wrangler.json', 'wrangler.toml']) wrangler ||= await has(join(to, f))
if (wrangler) { const c = await (await import('./cms/scripts/cloudflare.mjs')).setupCloudflare(to); done.push(...c.done); todo.push(...c.todo) }

// quale versione c'è e com'erano i file: serve al prossimo aggiornamento. Lo stack cambia col sito, non è del motore
await writeFile(sheet, JSON.stringify({ version: VERSION, files: Object.fromEntries(await Promise.all((await all(engine)).filter(f => !/^(versione|stack)\.json$/.test(f)).sort().map(async f => [f.split(sep).join('/'), await sign(join(engine, f))]))) }, null, 1) + '\n')
if (before) console.log(`${before.version === VERSION ? `Patchwork ${VERSION}, reinstallato` : `Patchwork aggiornato: ${before.version} → ${VERSION}`}${touched.length ? `\nAvevi cambiato a mano ${touched.length === 1 ? 'un file' : `${touched.length} file`} del motore. La tua copia è in backup/motore-${before.version}: ${touched.join(', ')}` : ''}`)
if (detta && !nuovo) for (const f of ['content/draft.json', 'content/site.json']) if (await has(join(to, f))) { const s = JSON.parse(await readFile(join(to, f), 'utf8')).site; if (s?.lang !== detta) { todo.push(`La lingua principale resta ${nl(s.lang)}: il sito ha già delle traduzioni. Si cambia dallo studio, in Impostazioni, Sito`); break } }
console.log(`Installato in ${relative(process.cwd(), to) || '.'}:\n  ${done.join('\n  ')}`)
if (skipped.length) console.log(`Già presenti, non toccati:\n  ${skipped.join('\n  ')}`)
// un sito nuovo per il CMS: le sue sezioni, le pagine e i contatti entrano subito nello studio
const run = (f, ...a) => spawnSync(process.execPath, ['--disable-warning=MODULE_TYPELESS_PACKAGE_JSON', join(to, base, 'cms/scripts', f), ...a], { cwd: to, encoding: 'utf8' }), fresh = done.includes('content/site.json') && !process.argv.includes('--senza-sezioni')
const got = fresh ? run('import.mjs') : null, seen = run('sections.mjs')
if (got?.status === 0 && got.stdout) console.log(`\nHo portato nello studio le sezioni del sito:${got.stdout}`)
else if (got) { console.log(/next\/dist|Cannot find/.test(got.stderr) ? '\nPer importare le sezioni servono le dipendenze: installale, poi lancia cms:importa' : `\nNon sono riuscito a importare le sezioni: ${got.stderr.trim().split('\n')[0]}`) }
else if (seen.status === 1 && seen.stdout) console.log(`\nLe sezioni che ho trovato nel sito:${seen.stdout.replace(/\n\n\d+ da sistemare[^]*/, '')}`)
const sua = linguaStudio(undefined, linguaDi)
if (nuovo) console.log(`\nLingua del sito: ${nl(linguaDi)}. ${sua === linguaDi.split('-')[0] ? 'Anche lo studio è in' : 'Patchwork non ce l\'ha ancora: lo studio è in'} ${nl(sua)}. Ognuno può cambiarla per sé in Account e accessi.`)
console.log(`\nOra:\n  1. ${stack.pm} install${got?.status === 0 ? '' : `\n     poi ${stack.pm} run cms:importa, che porta nello studio pagine, colori, immagini e contatti`}\n  2. ${stack.pm} run dev e apri /studio\n  3. in Claude Code: /patchwork, per completare ciò che resta\n  Per vedere a che punto è: ${stack.pm} run cms:sezioni`)
if (stack.notes.length) console.log(`\nDa sapere:\n  ${stack.notes.join('\n  ')}`)
if (stack.clone) console.log('\nIl sito nasce da una clonazione: prima di metterlo online sostituisci testi, foto e marchi che non sono tuoi.')
if (todo.length) console.log(`\nDa fare a mano:\n  ${todo.join('\n  ')}`)
// un sito importato prima che i titoli si riconoscessero da soli
if (before) { const t = await readFile(join(to, 'content/site.json'), 'utf8').then(JSON.parse, () => null); if (await has(join(to, base, 'blocks/importati/index.ts')) && !t?.type?.some(x => x.da)) console.log('\nPer riconoscere H1, H2 e testi del sito già importato: npm run cms:importa -- --titoli') }
if (home) console.log('\nLe tue pagine attuali restano online come sono. Quando la versione dello studio ti convince: npm run cms:importa -- --attiva')
