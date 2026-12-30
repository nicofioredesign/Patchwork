import { build } from 'esbuild'
import { copyFile, rm, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { lingue, plugin } from './testi.mjs'

const studio = fileURLToPath(new URL('../studio/main.tsx', import.meta.url)), out = 'public/cms-studio'
await rm(out, { recursive: true, force: true })
// convertitori di immagini e video in pezzi separati: si scaricano solo quando servono
await build({ entryPoints: { studio }, outdir: out, bundle: true, plugins: [plugin], splitting: true, chunkNames: 'chunk-[hash]', format: 'esm', target: 'es2022', jsx: 'automatic', minify: true, legalComments: 'linked', define: { 'process.env.NODE_ENV': '"production"' }, logLevel: 'info' })
await copyFile(fileURLToPath(new URL('../studio/segnaposto.webp', import.meta.url)), join(out, 'segnaposto.webp'))
await copyFile(join(dirname(createRequire(studio).resolve('@jsquash/webp/encode.js')), 'codec/enc/webp_enc_simd.wasm'), join(out, 'webp.wasm'))
// una lingua, un file: il browser scarica solo quella che serve, prima dello studio
for (const [l, d] of Object.entries(lingue)) await writeFile(join(out, `${l}.js`), `globalThis.__l=${JSON.stringify(l)};globalThis.__L=${JSON.stringify(d)}`)
