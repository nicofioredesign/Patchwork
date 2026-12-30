#!/usr/bin/env node
/** Prepara il progetto per Cloudflare Workers: npm run cms:cloudflare. Non sovrascrive configurazioni esistenti. */
import { access, readdir, readFile, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'

export async function setupCloudflare(root) {
  const at = f => join(root, f), has = f => access(at(f)).then(() => true, () => false), done = [], todo = []
  const pkg = JSON.parse(await readFile(at('package.json'), 'utf8')), name = (pkg.name ?? 'sito').toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 50) || 'sito'
  const vinext = !!(pkg.dependencies?.vinext ?? pkg.devDependencies?.vinext)
  const BIND = { d1_databases: [{ binding: 'CMS_DB', database_name: `${name}-cms` }], r2_buckets: [{ binding: 'CMS_FILES', bucket_name: `${name}-cms-files` }] }
  // la cache di OpenNext già impostata dal sito non si tocca; quella vuota di partenza non aggiornerebbe le pagine
  const onFile = 'open-next.config.ts', on = (await has(onFile)) ? await readFile(at(onFile), 'utf8') : '', bareCache = !vinext && /defineCloudflareConfig\(\s*(\{\s*\})?\s*\)/.test(on), cacheName = `${name}-cache`
  const old = (await Promise.all(['wrangler.jsonc', 'wrangler.json', 'wrangler.toml'].map(async f => await has(f) ? f : null))).find(Boolean)
  if (old) {
    let t = await readFile(at(old), 'utf8')
    const more = bareCache ? { d1_databases: [{ binding: 'NEXT_TAG_CACHE_D1', database_name: cacheName }], r2_buckets: [{ binding: 'NEXT_INC_CACHE_R2_BUCKET', bucket_name: cacheName }] } : { d1_databases: [], r2_buckets: [] }, was = t
    if (!t.includes('CMS_DB') && !t.includes('CMS_FILES')) {
      const add = Object.fromEntries(Object.entries(BIND).map(([k, l]) => [k, [...l, ...more[k].filter(x => !t.includes(x.binding))]]))
      if (old.endsWith('.toml')) t = `${t.trimEnd()}\n\n# Patchwork\n${Object.entries(add).flatMap(([k, l]) => l.map(o => `[[${k}]]\n${Object.entries(o).map(([a, v]) => `${a} = "${v}"`).join('\n')}\n`)).join('\n')}`
      // con gli ambienti (env) o elenchi già presenti decidi tu dove metterli
      else if (!/"(d1_databases|r2_buckets|env)"\s*:/.test(t)) t = t.replace(/\{\s*(?=["/])/, m => `{\n  ${JSON.stringify(add, null, 2).slice(4, -2)},\n  `)
      if (t !== was) { await writeFile(at(old), t); done.push(`${old} (database e file del CMS)`) }
    }
    if (!t.includes('CMS_DB') || !t.includes('CMS_FILES')) todo.push(old.endsWith('.toml')
      ? `Aggiungi a ${old}:\n\n[[d1_databases]]\nbinding = "CMS_DB"\ndatabase_name = "${name}-cms"\n\n[[r2_buckets]]\nbinding = "CMS_FILES"\nbucket_name = "${name}-cms-files"\n`
      : `Aggiungi a ${old}, unendoli a quelli che ci sono già:\n\n${JSON.stringify(BIND, null, 2).slice(2, -2)}\n`)
  } else {
    const cache = `${name}-cache`
    await writeFile(at('wrangler.jsonc'), JSON.stringify({
      $schema: 'node_modules/wrangler/config-schema.json', name, main: '.open-next/worker.js',
      compatibility_date: new Date(Date.now() - 864e5).toISOString().slice(0, 10), compatibility_flags: ['nodejs_compat', 'global_fetch_strictly_public'],
      assets: { directory: '.open-next/assets', binding: 'ASSETS' }, observability: { enabled: true },
      services: [{ binding: 'WORKER_SELF_REFERENCE', service: name }],
      d1_databases: [...BIND.d1_databases, { binding: 'NEXT_TAG_CACHE_D1', database_name: cache }],
      r2_buckets: [...BIND.r2_buckets, { binding: 'NEXT_INC_CACHE_R2_BUCKET', bucket_name: cache }],
    }, null, 2) + '\n'); done.push('wrangler.jsonc')
  }
  if (!vinext && ((!on && !old) || bareCache)) {
    await writeFile(at('open-next.config.ts'), `import { defineCloudflareConfig } from '@opennextjs/cloudflare'
import r2IncrementalCache from '@opennextjs/cloudflare/overrides/incremental-cache/r2-incremental-cache'
import memoryQueue from '@opennextjs/cloudflare/overrides/queue/memory-queue'
import d1NextTagCache from '@opennextjs/cloudflare/overrides/tag-cache/d1-next-tag-cache'

// le pagine restano in cache in R2; quando pubblichi dallo studio, il tag in D1 le fa rigenerare
export default defineCloudflareConfig({ incrementalCache: r2IncrementalCache, tagCache: d1NextTagCache, queue: memoryQueue, enableCacheInterception: true })
`); done.push('open-next.config.ts')
  } else if (old && !vinext && !/tagCache/.test(on)) todo.push('In open-next.config.ts servono una incrementalCache e una tagCache (vedi CMS.md): senza, pubblicare dallo studio non aggiorna le pagine.')
  if (!vinext) {
    const before = JSON.stringify(pkg)
    pkg.dependencies ??= {}; pkg.devDependencies ??= {}
    if (!pkg.devDependencies['@opennextjs/cloudflare']) pkg.dependencies['@opennextjs/cloudflare'] ??= '^1.21.2'
    if (!pkg.dependencies.wrangler) pkg.devDependencies.wrangler ??= '^4.177.0'
    pkg.scripts = { ...pkg.scripts }
    pkg.scripts['cf:preview'] ??= 'opennextjs-cloudflare build && opennextjs-cloudflare preview'
    pkg.scripts['cf:deploy'] ??= 'opennextjs-cloudflare build && opennextjs-cloudflare deploy'
    if (JSON.stringify(pkg) !== before) { await writeFile(at('package.json'), JSON.stringify(pkg, null, 2) + '\n'); done.push('package.json (cf:preview, cf:deploy)') }
  }
  // Cache Components non funziona ancora bene con OpenNext: le pagine non si aggiornerebbero alla pubblicazione
  if (!vinext) for (const f of ['next.config.ts', 'next.config.mjs', 'next.config.js']) if (await has(f)) {
    const c = await readFile(at(f), 'utf8'); if (!/cacheComponents\s*:\s*true/.test(c)) continue
    const base = (await has('src/app')) ? 'src' : '.', used = []
    for (const e of await readdir(at(base), { recursive: true, withFileTypes: true })) {
      const p = join(e.parentPath, e.name).slice(root.length + 1)
      if (e.isFile() && /\.[jt]sx?$/.test(e.name) && !/(^|[\\/])(node_modules|\.next|\.open-next|cms)[\\/]/.test(p) && /['"]use cache/.test(await readFile(at(p), 'utf8'))) used.push(p)
    }
    if (used.length) { todo.push(`Su Cloudflare va tolto cacheComponents da ${f}, ma il tuo codice usa "use cache" in: ${used.join(', ')}. Sostituiscilo prima con fetch o revalidate, poi rilancia questo comando.`); continue }
    await writeFile(at(f), c.replace(/cacheComponents\s*:\s*true/, 'cacheComponents: false').replace(/partialPrefetching\s*:\s*true/, 'partialPrefetching: false'))
    const pub = join(base, 'cms/server/published.ts')
    if (await has(pub)) await writeFile(at(pub), `import { livePublished } from './store.ts'\n\n/** Il documento online, letto dal sito pubblico. */\nexport const getPublished = () => livePublished()\n`)
    done.push(`${f} (cacheComponents spento: con Cloudflare le pagine non si aggiornerebbero)`)
  }
  const ig = (await has('.gitignore')) ? await readFile(at('.gitignore'), 'utf8') : ''
  if (!ig.includes('.open-next')) { await writeFile(at('.gitignore'), `${ig.trimEnd()}\n\n# Cloudflare\n.open-next\n.wrangler\n.dev.vars*\n`); done.push('.gitignore') }
  return { done, todo }
}

if (process.argv[1]?.endsWith('cloudflare.mjs')) {
  const { done, todo } = await setupCloudflare(resolve(process.argv[2] ?? '.'))
  if (!done.length && !todo.length) console.log('Era già tutto pronto.')
  if (done.length) console.log(`Pronto per Cloudflare:\n  ${done.join('\n  ')}`)
  if (todo.length) console.log(`\nDa fare a mano:\n\n${todo.join('\n\n')}`)
  console.log('\nOra: npm install, poi npm run cf:preview per provarlo in locale e npm run cf:deploy per metterlo online.')
}
