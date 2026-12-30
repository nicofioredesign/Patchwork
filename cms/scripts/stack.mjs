#!/usr/bin/env node
/** Riconosce con cosa è fatto un sito e cosa serve perché Patchwork ci lavori bene.
 *  npm run cms:stack            lo mostra e aggiorna cms/stack.json, che lo studio legge
 *  npm run cms:stack -- --json  per l'assistente o altri strumenti */
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, relative, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

/** Servizi esterni: gruppo, nome, come si riconosce, "visita" se ricevono dati da chi visita. Lo stesso elenco vale per le pagine, nello studio. */
const SERVIZI = JSON.parse(readFileSync(new URL('../core/servizi.json', import.meta.url), 'utf8'))
const SKIP = /^(node_modules|\..*|cms|cms-studio|importati|dist|out|build|coverage)$/
const tree = (dir, ok, out = []) => { let l = []; try { l = readdirSync(dir, { withFileTypes: true }) } catch { return out } for (const e of l) { if (out.length > 4000) return out; const f = join(dir, e.name); if (e.isDirectory()) { if (!SKIP.test(e.name)) tree(f, ok, out) } else if (ok.test(e.name)) out.push(f) } return out }
/** Le parti di stack che cambiano qualcosa per il CMS. note = cosa succede, in parole semplici. */
const KNOWN = [
  ['Animazioni', 'gsap', 'GSAP', 'le animazioni restano, e si fermano mentre modifichi'], ['Animazioni', 'motion', 'Motion', 'le animazioni restano nel codice della sezione'], ['Animazioni', 'framer-motion', 'Framer Motion', 'le animazioni restano nel codice della sezione'],
  ['Animazioni', 'lenis', 'Lenis', 'lo scorrimento morbido resta sul sito, non nello studio'], ['Animazioni', 'tw-animate-css', 'tw-animate-css', ''], ['Animazioni', 'lottie-react', 'Lottie', 'resta nel codice'], ['Animazioni', '@rive-app/react-canvas', 'Rive', 'resta nel codice'],
  ['3D', 'ogl', 'OGL', 'le scene restano nel codice'], ['3D', 'pixi.js', 'PixiJS', 'le scene restano nel codice'], ['3D', 'matter-js', 'Matter.js', 'la fisica resta nel codice'], ['Animazioni', 'animejs', 'Anime.js', 'le animazioni restano nel codice'], ['Animazioni', 'locomotive-scroll', 'Locomotive Scroll', 'lo scorrimento resta nel codice'], ['Animazioni', 'split-type', 'SplitType', ''],
  ['3D', 'three', 'Three.js', 'le scene restano nel codice'], ['3D', '@react-three/fiber', 'React Three Fiber', 'le scene restano nel codice'], ['3D', '@splinetool/react-spline', 'Spline', 'le scene restano nel codice'],
  ['Componenti', '@base-ui/react', 'Base UI', ''], ['Componenti', 'radix-ui', 'Radix', ''], ['Componenti', '@headlessui/react', 'Headless UI', ''], ['Componenti', '@mui/material', 'MUI', 'colori e testi del tema restano nel codice'], ['Componenti', '@chakra-ui/react', 'Chakra UI', 'colori e testi del tema restano nel codice'],
  ['Componenti', 'swiper', 'Swiper', 'le voci si modificano, il carosello resta nel codice'], ['Componenti', 'embla-carousel-react', 'Embla', 'le voci si modificano, il carosello resta nel codice'],
  ['Icone', 'lucide-react', 'Lucide', ''], ['Icone', 'react-icons', 'React Icons', ''], ['Icone', '@phosphor-icons/react', 'Phosphor', ''], ['Icone', '@tabler/icons-react', 'Tabler', ''],
  ['Stile', 'styled-components', 'styled-components', 'i colori scritti negli stili restano nel codice'], ['Stile', '@emotion/react', 'Emotion', 'i colori scritti negli stili restano nel codice'], ['Stile', 'sass', 'Sass', 'le variabili $ restano nel codice: in palette entrano quelle CSS'],
  ['Contenuti', '@sanity/client', 'Sanity', 'c\'è già un CMS: le sezioni che leggono da lì restano com\'erano'], ['Contenuti', 'next-sanity', 'Sanity', 'c\'è già un CMS: le sezioni che leggono da lì restano com\'erano'], ['Contenuti', 'contentful', 'Contentful', 'c\'è già un CMS: le sezioni che leggono da lì restano com\'erano'], ['Contenuti', '@prismicio/client', 'Prismic', 'c\'è già un CMS: le sezioni che leggono da lì restano com\'erano'], ['Contenuti', '@supabase/supabase-js', 'Supabase', 'può ospitare anche contenuti e file del CMS'],
  ['Strumenti', 'react-hook-form', 'React Hook Form', ''], ['Strumenti', 'zod', 'Zod', ''], ['Strumenti', 'zustand', 'Zustand', ''], ['Strumenti', '@tanstack/react-query', 'TanStack Query', ''], ['Strumenti', 'swr', 'SWR', ''], ['Strumenti', 'next-auth', 'Auth.js', ''], ['Strumenti', 'prisma', 'Prisma', ''], ['Strumenti', 'drizzle-orm', 'Drizzle', ''],
  ['Lingue', 'next-intl', 'next-intl', 'i testi stanno nei file delle lingue: l\'importatore non li sposta'], ['Lingue', 'next-i18next', 'next-i18next', 'i testi stanno nei file delle lingue: l\'importatore non li sposta'],
]
export function detect(root) {
  const read = f => { try { return readFileSync(join(root, f), 'utf8') } catch { return '' } }, has = f => existsSync(join(root, f)), json = f => { try { return JSON.parse(read(f)) } catch { return {} } }
  const pkg = json('package.json'), deps = { ...pkg.dependencies, ...pkg.devDependencies }, ver = n => (json(`node_modules/${n}/package.json`).version ?? deps[n] ?? '').replace(/^[^\d]*/, ''), major = n => parseInt(ver(n)) || 0
  const src = has('src/app') || (has('src/pages') && !has('app')) ? join(root, 'src') : root, first = l => l.find(has) ?? '', list = [], stop = [], notes = [], add = (group, name, version = '', note = '') => { if (!list.some(x => x.name === name)) list.push({ group, name, version, ...(note ? { note } : {}) }) }
  const app = has('app') || has('src/app'), cfg = first(['next.config.ts', 'next.config.mjs', 'next.config.js', 'next.config.cjs']), conf = read(cfg).replace(/\/\*[^]*?\*\/|^\s*\/\/.*$/gm, '')

  /* la base */
  const others = { astro: 'Astro', '@remix-run/react': 'Remix', '@react-router/dev': 'React Router', '@tanstack/react-start': 'TanStack Start', nuxt: 'Nuxt', '@sveltejs/kit': 'SvelteKit', gatsby: 'Gatsby', '@angular/core': 'Angular', vite: 'Vite' }, other = Object.keys(others).find(d => deps[d])
  if (deps.next) { add('Base', 'Next.js', ver('next'), app ? 'App Router' : 'Pages Router'); if (!app) stop.push('Il sito usa la cartella pages/ di Next.js. Patchwork lavora con App Router: prima le pagine vanno portate in app/.'); else if (major('next') && major('next') < 15) stop.push(`Next.js ${ver('next')} è troppo vecchio: serve almeno la 15.`) }
  else if (other) { add('Base', others[other], ver(other)); stop.push(`Il sito è fatto con ${others[other]}. Patchwork lavora con Next.js (App Router): per usarlo il sito va prima portato lì.`) }
  else stop.push(has('index.html') ? 'È un sito in HTML, senza Next.js. Patchwork lavora con Next.js (App Router).' : 'Non trovo Next.js tra le dipendenze. Patchwork lavora con Next.js (App Router).')
  if (deps.react) { add('Base', 'React', ver('react')); if (major('react') && major('react') < 19) stop.push(`React ${ver('react')}: serve la 19.`) }
  const tsText = read('tsconfig.json'); add('Base', tsText ? 'TypeScript' : 'JavaScript', tsText ? ver('typescript') : '')

  /* stile */
  const css = tree(src, /\.(css|scss)$/i), tailwind = deps.tailwindcss || deps['@tailwindcss/postcss'] ? major('tailwindcss') || (deps['@tailwindcss/postcss'] ? 4 : 3) : 0
  const entry = css.find(f => /@import\s+['"]tailwindcss/.test(readFileSync(f, 'utf8'))), twConfig = first(['tailwind.config.ts', 'tailwind.config.js', 'tailwind.config.mjs', 'tailwind.config.cjs'])
  if (tailwind) add('Stile', 'Tailwind CSS', ver('tailwindcss') || String(tailwind), 'classi, colori e misure dei testi vengono riconosciuti')
  if (has('components.json')) add('Componenti', 'shadcn/ui', '', 'i componenti restano nel codice, testi e link si modificano')
  if (css.some(f => /\.module\.(css|scss)$/i.test(f))) add('Stile', 'CSS Modules', '', 'le classi restano quelle')
  // installata non vuol dire usata: si guarda chi la importa davvero, il codice del sito o solo Patchwork
  const leggi = l => l.map(f => { try { return readFileSync(f, 'utf8') } catch { return '' } }).filter(t => t.length < 6e5).join('\n'), CODICE = /\.(tsx?|jsx?|mjs|css|scss)$/i
  const blocchi = ['src/blocks/importati', 'blocks/importati'].filter(has), sito = leggi([...tree(src, CODICE), ...blocchi.flatMap(d => tree(join(root, d), CODICE))]), suo = leggi(tree(join(dirname(fileURLToPath(import.meta.url)), '..'), /\.tsx?$/))
  const usa = (t, dep) => new RegExp(`(from|import|require|@import|@plugin)\\s*\\(?\\s*['"]${dep.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(/|['"])`).test(t)
  for (const [group, dep, name, note] of KNOWN) if (deps[dep]) { add(group, name, ver(dep), note); const x = list.find(x => x.name === name), c = usa(sito, dep) || dep === 'prisma' || (dep === 'sass' && css.some(f => /scss$/i.test(f))); if (!c && x) x.uso = usa(suo, dep) ? 'cms' : 'no' }
  const servizi = SERVIZI.filter(([, , re]) => new RegExp(re).test(sito)).map(([group, name, , n]) => ({ group, name, dati: n === 'visita', ...(n && n !== 'visita' ? { note: n.charAt(0).toUpperCase() + n.slice(1) } : {}) }))
  if (Object.keys(deps).some(d => d.startsWith('@radix-ui/'))) add('Componenti', 'Radix')

  /* da dove viene, dove va, con cosa si lavora */
  const clone = ['.agents/skills', '.claude/skills', '.claude/commands', '.codex/skills'].flatMap(d => { try { return readdirSync(join(root, d)).map(n => join(root, d, n)) } catch { return [] } }).some(f => /clone/i.test(f.split(sep).at(-1))) || has('docs/research')
  const host = first(['wrangler.jsonc', 'wrangler.json', 'wrangler.toml']) ? 'Cloudflare' : has('vercel.json') || has('.vercel') ? 'Vercel' : has('netlify.toml') ? 'Netlify' : has('Dockerfile') ? 'Docker' : ''
  if (host) add('Hosting', host, '', host === 'Cloudflare' ? 'contenuti su D1 e file su R2' : host === 'Docker' ? 'serve Supabase o un disco che resta tra un avvio e l\'altro' : 'contenuti e file su Supabase')
  if (/output\s*:\s*['"]export['"]/.test(conf)) stop.push(`In ${cfg} c'è output: 'export': il sito diventa solo file statici e lo studio non può funzionare. Togli quella riga.`)
  if (/output\s*:\s*['"]standalone['"]/.test(conf) && !host) notes.push('Il sito è pronto per un server suo (standalone): lì i contenuti vanno su Supabase, o su un disco che resta tra un avvio e l\'altro.')
  const field = pkg.packageManager?.split('@')[0], pm = has('pnpm-lock.yaml') ? 'pnpm' : has('bun.lock') || has('bun.lockb') ? 'bun' : has('yarn.lock') ? 'yarn' : has('package-lock.json') ? 'npm' : field || 'npm'
  const lint = first(['eslint.config.mjs', 'eslint.config.js', 'eslint.config.ts', 'eslint.config.cjs', '.eslintrc.json', '.eslintrc.js', '.eslintrc.cjs']), biome = first(['biome.json', 'biome.jsonc'])
  // le regole più severe di TypeScript valgono per il codice del sito, non per il motore
  const strict = /"(noUnused(Locals|Parameters)|noUncheckedIndexedAccess|exactOptionalPropertyTypes|noImplicitOverride|noPropertyAccessFromIndexSignature|noImplicitReturns|isolatedDeclarations|erasableSyntaxOnly)"\s*:\s*true/.test(tsText) || /"extends"/.test(tsText)
  if (deps['next-intl'] || deps['next-i18next']) notes.push('I testi arrivano dai file delle lingue. Le sezioni si importano, ma i testi vanno prima riportati nel codice della sezione: lo fa /patchwork.')
  return { v: 1, ok: !stop.length, list, servizi, stop, notes, clone, pm, host, tailwind, files: { next: cfg, css: entry ? relative(root, entry).split(sep).join('/') : '', tailwind: twConfig, lint, biome, prettier: Boolean(deps.prettier || first(['.prettierrc', '.prettierrc.json', 'prettier.config.mjs', 'prettier.config.js'])) }, strict, twVersion: ver('tailwindcss') }
}
export const sayStack = s => { const by = {}; for (const x of s.list) if (x.uso !== 'no') (by[x.group] ??= []).push([x.name, x.version.match(/^\d+(\.\d+)?/)?.[0]].filter(Boolean).join(' ')); return Object.entries(by).map(([g, l]) => `  ${(g + ':').padEnd(13)}${l.join(', ')}`).join('\n') }

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const s = detect(process.cwd()); if (process.argv.includes('--json')) console.log(JSON.stringify(s, null, 1))
  else { console.log(`Stack del sito\n${sayStack(s)}`); if (s.servizi.length) console.log(`  ${'Servizi:'.padEnd(13)}${s.servizi.map(x => x.name).join(', ')}`); if (s.clone) console.log('  Fatto con una skill di clonazione: prima di metterlo online sostituisci testi, foto e marchi che non sono tuoi.'); for (const n of s.notes) console.log(`  ! ${n}`); for (const n of s.stop) console.log(`  ✗ ${n}`); console.log(s.ok ? '\nPatchwork può lavorarci.' : '\nCosì Patchwork non può lavorarci.') }
  const at = join(dirname(fileURLToPath(import.meta.url)), '../stack.json'); if (existsSync(at) && !relative(process.cwd(), at).startsWith('..')) writeFileSync(at, JSON.stringify({ list: s.list, servizi: s.servizi, notes: s.notes }, null, 1) + '\n')
  if (!s.ok) process.exitCode = 1
}
