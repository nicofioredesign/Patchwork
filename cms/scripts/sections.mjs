#!/usr/bin/env node
/** Trova le sezioni del sito e dice quali sono già modificabili dallo studio.
 *  npm run cms:sezioni          elenco
 *  npm run cms:sezioni -- --json   per l'AI
 *  Finisce con errore finché resta qualcosa da fare: /cms-adatta lo usa come controllo finale. */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { count, cwd, found, jsx, mod, rel, routeOf, sectionsOf, sitePages, split, src, target } from './read.mjs'

/* ---------- cosa c'è nel CMS ---------- */
const blocksFile = found(join(src, 'blocks/index')) ?? found(join(cwd, 'blocks/index')), known = new Map()
if (blocksFile) {
  const m = mod(blocksFile), go = n => { if (!n || typeof n !== 'object') return; if (Array.isArray(n)) return n.forEach(go); if (n.type === 'CallExpression' && n.callee?.name === 'defineBlock') { const p = Object.fromEntries((n.arguments[0]?.properties ?? []).map(p => [p.key?.name ?? p.key?.value, p.value])), name = p.component?.name, c = name && target(m, name); if (p.type?.value) known.set(p.type.value, { type: p.type.value, label: p.label?.value, comp: c && `${c.m.file}#${name}`, name, c }) } for (const k of Object.keys(n)) if (!/^(loc|start|end)$/.test(k)) go(n[k]) }
  go(m.ast?.body); const more = found(join(src, 'blocks/importati/index')); if (more) { const x = mod(more); (function look(n) { if (!n || typeof n !== 'object') return; if (Array.isArray(n)) return n.forEach(look); if (n.type === 'CallExpression' && n.callee?.name === 'defineBlock') { const p = Object.fromEntries(n.arguments[0].properties.map(p => [p.key?.name ?? p.key?.value, p.value])), name = p.component?.name, c = name && target(x, name); known.set(p.type.value, { type: p.type.value, label: p.label?.value, comp: c && `${c.m.file}#${name}`, name, c }) } for (const k of Object.keys(n)) if (!/^(loc|start|end)$/.test(k)) look(n[k]) })(x.ast?.body) }
}
// le sezioni copiate da cms:importa: l'originale resta nel sito, la copia è quella modificabile
const origin = new Map(); try { for (const [type, from] of Object.entries(JSON.parse(readFileSync(join(src, 'blocks/importati/origine.json'), 'utf8')))) origin.set(from, { type }) } catch { /* nessuna importazione */ }
// una sezione saltata in una pagina resta da fare, anche se altrove la stessa è entrata
let stato = {}; try { stato = JSON.parse(readFileSync(join(src, 'blocks/importati/pagine.json'), 'utf8')) } catch { /* nessuna importazione */ }
const missing = new Set(); try { for (const [r, p] of Object.entries(JSON.parse(readFileSync(join(src, 'blocks/importati/pagine.json'), 'utf8')))) for (const k of p.mancano) missing.add(`${r} ${k}`) } catch { /* nessuna importazione */ }
const byComp = new Map([...known.values()].filter(b => b.comp).map(b => [b.comp, b]))

const { pages, shared } = sitePages()
const list = [...shared, ...pages].map(f => {
  const m = mod(f), route = routeOf(f), layout = shared.includes(f)
  const l = sectionsOf(m).map(({ node, m: mm, comp, sciolto, wraps, call, from, key, ...s }) => { const whole = layout ? stato.layout?.guscio?.includes(s.name) && 'guscio' : stato[route]?.intero && !stato[route].mancano.length && 'intero', b = (whole && { type: whole }) || (comp && byComp.get(comp)) || (!missing.has(`${route} ${key}`) && origin.get(key)), c = count(node, mm); return { ...s, ...c, stato: b ? 'nel CMS' : 'da fare', ...(comp ? { pezzo: true } : {}), ...(b ? { blocco: b.type } : {}) } }).filter(s => s.testi + s.immagini + s.link + s.elenchi > 0 || s.blocco || (s.pezzo && !layout))
  return { pagina: layout ? 'tutte le pagine' : route, file: rel(f), sezioni: l }
}).filter(p => p.sezioni.length)

// una sezione dichiarata nel CMS che ne contiene altre: nello studio sarebbe un blocco unico, difficile da usare
const big = [...known.values()].filter(b => b.c).flatMap(b => { const n = split(jsx(b.c.fn), b.c.m); return n.length > 2 ? [{ blocco: b.type, nome: b.label ?? b.name, file: rel(b.c.m.file), sezioni: n.map(s => s.name) }] : [] })
let whole = []
try { const site = JSON.parse(readFileSync(join(cwd, 'content/site.json'), 'utf8')); whole = site.pages.filter(p => !p.kind && !stato[p.slug]?.intero && (p.root.children ?? []).filter(n => n.type !== 'component').length === 1 && JSON.stringify(p.root).length > 9000 && !known.get(p.root.children.find(n => n.type !== 'component')?.type)?.c === false).map(p => p.title) } catch { /* sito ancora senza contenuti */ }
const todo = list.reduce((n, p) => n + p.sezioni.filter(s => s.stato !== 'nel CMS').length, 0)

if (process.argv.includes('--json')) console.log(JSON.stringify({ daFare: todo + big.length, pagine: list, daDividere: big, pagineConUnaSezione: whole }, null, 1))
else {
  for (const p of list) {
    console.log(`\n${p.pagina}  (${p.file})`)
    for (const s of p.sezioni) console.log(`  ${s.stato === 'nel CMS' ? '✓' : '○'} ${s.name.padEnd(26)} ${[s.testi && `${s.testi} testi`, s.immagini && `${s.immagini} immagini`, s.link && `${s.link} link`, s.elenchi && `${s.elenchi} elenchi`, s.animazioni && 'animata', !s.blocco && s.testi + s.immagini + s.link + s.elenchi === 0 && 'contenuti in altri file'].filter(Boolean).join(', ')}${s.dentro ? `, dentro ${s.dentro}` : ''}  ${s.file}:${s.line ?? 1}`)
  }
  for (const b of big) console.log(`\nDa dividere: "${b.nome}" contiene ${b.sezioni.length} sezioni (${b.sezioni.join(', ')}). ${b.file}`)
  for (const t of whole) console.log(`\nLa pagina "${t}" ha una sezione sola: controlla che non sia da dividere.`)
  if (!list.length && !big.length) console.log(`Tutte le pagine passano dal CMS. Blocchi del sito: ${known.size}.`)
  else console.log(todo + big.length ? `\n${todo + big.length} da sistemare. In Claude Code: /patchwork` : '\nTutte le sezioni sono nel CMS.')
}
process.exitCode = todo + big.length ? 1 : 0
