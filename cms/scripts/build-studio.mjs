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
// le email partono dal server: lì bastano le loro frasi, non tutto il dizionario
const EMAIL = ['Reimposta la password dello studio', 'Ciao {0}, qualcuno ha chiesto di reimpostare la password del tuo account nello studio.', 'Il link vale 30 minuti e una volta sola.', 'Il link vale 3 giorni e una volta sola.', 'Crea il tuo accesso allo studio', 'Ciao {0}, {1} ti ha dato accesso allo studio del sito.', 'Ciao {0}, qui crei il tuo accesso allo studio del sito.', 'Se non te lo aspettavi, ignora questa email.', 'Crea il tuo accesso', 'Se non sei stato tu, ignora questa email: la password resta quella di prima.', 'Scegli una nuova password', 'La password dello studio è cambiata', 'Ciao {0}, la password del tuo account è appena stata cambiata e tutte le sessioni aperte sono state chiuse.', 'Se non sei stato tu, chiedi subito al titolare del sito di bloccare il tuo accesso.', 'Prova di Patchwork', 'Ciao {0}, se leggi questa email il recupero della password funziona.', 'Se il pulsante non funziona copia questo indirizzo:']
await writeFile(fileURLToPath(new URL('../server/mail.json', import.meta.url)), JSON.stringify(Object.fromEntries(Object.entries(lingue).map(([l, d]) => [l, Object.fromEntries(EMAIL.map(k => [k, d[k]]))])), null, 1) + '\n')
// una lingua, un file: il browser scarica solo quella che serve, prima dello studio
for (const [l, d] of Object.entries(lingue)) await writeFile(join(out, `${l}.js`), `globalThis.__l=${JSON.stringify(l)};globalThis.__L=${JSON.stringify(d)}`)
