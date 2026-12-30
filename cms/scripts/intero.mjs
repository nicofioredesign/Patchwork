/** Porta nello studio un sito intero, pagina per pagina, con i menu del layout e le pagine a indirizzo variabile.
 *  Il lavoro sul codice lo fa albero.mjs; qui si decidono pagine, pezzi, dati comuni e collezioni. */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, relative, sep } from 'node:path'
import { mod, parses, rel, routeOf, src, tag } from './read.mjs'
import { albero, each, file, foglie, importOf, pezzi, reach, refs, valuta } from './albero.mjs'

const posix = p => { const x = p.split(sep).join('/').replace(/\.[jt]sx?$/, ''); return x.startsWith('.') ? x : './' + x }
const mainOf = o => o.exports.get('default')?.name ?? null
/** Il guscio: i componenti che il layout mette intorno a ogni pagina. */
function guscioDi(shared) {
  const out = []; for (const f of shared) { const o = file(f), seen = new Set(); each(o.byName.get(mainOf(o))?.node, n => { if (n.type !== 'JSXElement') return; const t = tag(n), i = o.m.imports.get(t), w = !seen.has(t) && importOf(o, t); seen.add(t); if (w && i) out.push({ f, usa: t, from: i.from, come: i.name, root: { f: w.o.f, name: w.name } }) }) } return out
}
/** pages, shared: i file. tools: ciò che import.mjs ha già (nomi, id, cartella, documento). */
export async function intero({ pages, shared, site, DIR, human, kebab, uid, busy, report, defs, origin, done, fresh }) {
  const entries = new Map(), plan = [], gusci = guscioDi(shared)
  for (const f of pages) {
    const route = routeOf(f), o = file(f), name = mainOf(o), row = { pagina: route, file: rel(f), fatte: [], saltate: [], avvisi: [] }; report.push(row); done[route] = { mancano: [], intero: true }
    const no = why => { row.saltate.push({ nome: human(route.split('/').pop() || 'Home'), perche: why, dove: rel(f) }); done[route].mancano.push(`${rel(f)}#pagina`) }
    if (!name || !o.byName.has(name)) { no('non trovo il componente della pagina'); continue }
    const vars = [...route.matchAll(/\[+(\.\.\.)?(\w+)\]+/g)], p = { f, route, row, no, name }
    if (vars.length) {
      if (vars.length > 1 || vars[0][1] || !route.endsWith(']')) { no('ha un indirizzo con più parti variabili'); continue }
      reach([f]).forEach(file); const { extra } = await valuta(f, 'globalThis.__extra = typeof generateStaticParams === "function" ? generateStaticParams() : []'); p.param = vars[0][2]; p.voci = (Array.isArray(extra) ? extra : []).map(x => x?.[p.param]).filter(x => typeof x === 'string')
      if (!p.voci.length) { no('non so quali indirizzi ha: manca generateStaticParams'); continue }
      p.tree = [{ root: { f, name }, nome: human(route.split('/').slice(-2)[0] || 'Voce') }]
    } else p.tree = pezzi(o, name)
    let server = false; for (const l of foglie(p.tree)) { const t = file(l.root.f).byName.get(l.root.name); each(t?.node, n => { if (n.type === 'AwaitExpression' && !p.param) server = true }) }
    if (server) { no('legge dati dal server mentre si apre: va adattata a mano'); continue }
    for (const l of foglie(p.tree)) { l.id = `${l.root.f}#${l.root.name}`; const e = entries.get(l.id) ?? { id: l.id, nome: l.nome, roots: [l.root], pagine: new Set() }; e.pagine.add(route); entries.set(l.id, e) }
    plan.push(p)
  }
  const list = [...entries.values()]; if (gusci.length) list.push({ id: 'guscio', roots: gusci.map(g => g.root) })
  if (!list.length) return null
  const t = await albero(list, { human, kebab, dir: DIR })
  for (const [f, code] of t.written) { mkdirSync(dirname(f), { recursive: true }); writeFileSync(f, code); if (/\.[jt]sx$/.test(f)) fresh.push(f) }

  /* le pagine a indirizzo variabile: l'elenco da cui nascono diventa una collezione */
  const legati = new Map()
  for (const p of plan) if (p.param) {
    const hit = t.live.map(c => { const v = c.x.valori[c.n]; if (!Array.isArray(v) || c.r.field?.type !== 'list') return null; const k = Object.keys(v[0] ?? {}).find(k => p.voci.every(s => v.some(x => x?.[k] === s))); return k && { c, k, v } }).find(Boolean)
    if (!hit || new Set(hit.v.map(x => x[hit.k])).size !== hit.v.length || hit.v.some(x => !/^[a-z0-9-]{1,120}$/.test(x[hit.k]))) { p.row.avvisi.push(`le sue ${p.voci.length} pagine entrano una per una: non trovo l'elenco da cui nascono`); continue }
    const { c, k, v } = hit, f = c.r.field, main = f.itemLabel, fields = [], map = {}, conv = {}
    for (const [n, x] of Object.entries(f.fields)) {
      if (n === main) { map[n] = '$name'; continue }
      const uno = x.type === 'list' && Object.keys(x.fields).length === 1 ? x.fields.testo?.type : '', words = /^text/.test(uno ?? '') && c.r.value.every(r => (r[n] ?? []).every(w => !String(w.testo).includes(','))), colors = uno === 'color', foto = uno === 'image'
      if ((x.type === 'list' && !words && !colors && !foto) || !/^[A-Za-z]\w{0,60}$/.test(n)) { delete f.fields[n]; continue }
      if (words || colors) conv[n] = l => l.map(w => w.testo).join(', '); if (foto) conv[n] = l => l.map(w => w.testo)
      map[n] = n; fields.push({ key: n, label: x.label, type: foto ? 'gallery' : words || colors || x.type === 'textarea' ? 'text' : x.type, ...(words ? { list: 'words' } : colors ? { list: 'colors' } : {}) })
    }
    f.fields[k] ??= { type: 'text', label: 'Indirizzo' }; map[k] = '$slug'
    const slug = p.route.replace(/\/\[\w+\]$/, ''), id = kebab(c.n), nome = human(c.n)
    p.coll = { id, name: nome, singular: human(slug.split('/').pop()), slug: slug || '/' + id, fields, items: c.r.value.map((r, i) => ({ id: `orig-${i}`, name: String(r[main] ?? v[i][k]).slice(0, 300), slug: v[i][k], values: Object.fromEntries(fields.filter(x => r[x.key] !== undefined).map(x => [x.key, conv[x.key] ? conv[x.key](r[x.key]) : r[x.key]])) })) }
    if (!slug) { p.row.avvisi.push('le voci stanno nella radice del sito: entrano una per una'); delete p.coll; continue }
    legati.set(c.key, { home: c.home, lists: { [c.key]: { collection: id, map } } }); const h = t.homes.get(c.home); h.fields[c.key] = { ...h.fields[c.key], fields: f.fields }; h.values[c.key] = []; (site.collections ??= []).push(p.coll)
  }
  const listsOf = home => Object.assign({}, ...[...legati.values()].filter(l => l.home === home).map(l => l.lists))

  /* i blocchi: uno per pezzo, più il guscio e i dati comuni */
  const here = f => posix(relative(DIR, f)), run = './../../cms/runtime/', names = new Set(Object.values(defs).map(d => d.name)), types = new Map()
  const used = new Set(['Guscio']), whereIs = r => t.copied.has(r.f) ? here(t.to(r.f)) : here(r.f)
  for (const e of list) {
    if (e.id === 'guscio') continue; const h = t.homes.get(e.id), r = e.roots[0], comp = file(r.f).exports.get(r.name) ? r.name : [...file(r.f).exports].find(([, x]) => x.name === r.name)?.[0]
    const pascal = kebab(e.nome).split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join('') || 'Pagina'; let name = pascal, i = 1; while (used.has(name) || names.has(name) || busy.has(kebab(name))) name = `${pascal}${++i}`; used.add(name)
    const p = plan.find(p => p.param && foglie(p.tree)[0].id === e.id), type = kebab(name), label = human(e.nome) + (i > 1 ? ` ${i}` : ''), imp = comp === 'default' ? 'Originale' : `{ ${comp} as Originale }`
    if (p) { h.fields.cmsSlug = { type: 'text', label: 'Indirizzo della voce' }; h.values.cmsSlug = p.voci[0] }
    const f = join(DIR, `${name}.tsx`), code = `/* eslint-disable */\n// @ts-nocheck\n'use client'\n// ${label}: tutto il codice originale, con i valori dello studio. Lo crea cms:importa.\nimport { Blocco } from '${run}sito.tsx'\nimport ${imp} from '${whereIs(r)}'\n\nexport function ${name}({ v, edit }: any) { return <Blocco v={v} edit={edit}><Originale${p ? ` key={v.cmsSlug} params={{ ${p.param}: v.cmsSlug }} searchParams={{}}` : ''} /></Blocco> }\n`
    writeFileSync(f, code); defs[type] = { name, label, fields: h.fields, defaults: h.values, intero: true }; origin[type] = `${rel(r.f)}#${r.name}`; types.set(e.id, { type, h, e, lists: listsOf(e.id) })
  }
  const fisso = (id, type, name, h, lists) => { if (!Object.keys(h.fields).length) return; defs[type] = { name: '', label: name, fields: h.fields, defaults: h.values, area: 'shell', intero: true }; site.components.push({ id, name, root: { id: uid(), type, name, props: structuredClone(h.values), ...(Object.keys(lists).length ? { lists } : {}) } }) }
  if (gusci.length) fisso('c-guscio', 'guscio', 'Menu e parti fisse', t.homes.get('guscio'), listsOf('guscio')); fisso('c-dati', 'dati-del-sito', 'Dati del sito', t.homes.get('dati'), listsOf('dati'))

  /* le pagine */
  const node = (l, p) => { const x = types.get(l.id), make = () => ({ id: uid(), type: x.type, name: defs[x.type].label, props: structuredClone(x.h.values), styles: { base: { display: 'contents' } }, ...(Object.keys(x.lists).length ? { lists: x.lists } : {}) })
    if (x.e.pagine.size > 1) { const id = 'c-' + x.type; if (!site.components.some(c => c.id === id)) site.components.push({ id, name: defs[x.type].label, root: make() }); return { id: uid(), type: 'component', props: { ref: id }, styles: { base: { display: 'contents' } }, overrides: {} } }
    return make() }
  const hasMain = l => { let m = false; const seen = new Set(), go = (f, n) => { const k = `${f}#${n}`; if (seen.has(k) || m) return; seen.add(k); const o = file(f), t = o.byName.get(n); if (!t) return; each(t.node, x => { if (x.type === 'JSXElement' && tag(x) === 'main') m = true }); for (const i of refs(t.node)) o.byName.has(i) ? go(f, i) : (w => w && go(w.o.f, w.name))(importOf(o, i)) }; for (const x of foglie(l)) go(x.root.f, x.root.name); return m }
  const layMain = shared.some(f => /<main[\s>]/.test(readFileSync(f, 'utf8')))
  for (const p of plan) {
    const build = l => l.map(x => x.box ? { id: uid(), type: 'container', ...(x.box.anchor ? { name: human(x.box.anchor) } : {}), props: { ...x.box }, children: build(x.figli) } : node(x, p)), flat = l => l.some(x => x.box && (x.box.tag === 'main' || flat(x.figli)))
    const page = (slug, title, more = {}) => ({ id: uid('p'), title, slug, seo: {}, root: { id: uid(), type: 'stack', name: 'Pagina', props: { tag: layMain || flat(p.tree) || hasMain(p.tree) ? 'div' : 'main', anchor: '', css: '' }, styles: { base: { display: 'contents' } }, children: build(p.tree) }, ...more })
    const put = (slug, title, more, fit) => {
      const old = site.pages.find(x => x.slug === slug); if (old && (old.root.children ?? []).length) { p.row.avvisi.push('nello studio ha già dei contenuti: non la tocco'); return }
      const n = page(slug, title, more); if (old) n.id = old.id; else if (!more?.kind) n.id = site.pages.some(x => x.id === (kebab(slug) || 'home')) ? n.id : kebab(slug) || 'home'; fit?.(n); if (old) Object.assign(old, n); else site.pages.push(n); p.row.creata = true; (p.row.create ??= []).push(slug)
    }
    if (p.coll) put(`${p.coll.slug}/*`, p.coll.singular, { kind: 'collection', collection: p.coll.id }, n => { n.root.children[0].bind = { cmsSlug: '$slug' } })
    else if (p.param) for (const s of p.voci) put(p.route.replace(/\[\w+\]$/, s), human(s), {}, n => { n.root.children[0].props.cmsSlug = s })
    else put(p.route, human(p.route.split('/').pop() || 'Home'))
    if (p.coll) p.row.collezione = `${p.coll.name}: ${p.coll.items.length} voci`
    for (const l of foglie(p.tree)) { const d = defs[types.get(l.id).type]; p.row.fatte.push({ nome: d.label, campi: Object.keys(d.fields).length, pezzi: [...new Set(Object.values(d.fields).map(f => f.gruppo).filter(Boolean))], resta: [] }) }
  }

  /* il layout usa le copie: stessi componenti, stesso aspetto, ma i testi arrivano dallo studio */
  const swaps = gusci.filter(g => t.copied.has(g.root.f)); done.layout = { mancano: [], parti: [], guscio: swaps.map(g => g.usa) }
  if (swaps.length) {
    writeFileSync(join(DIR, 'Guscio.tsx'), `/* eslint-disable */\n// @ts-nocheck\n// Le parti del layout, con i valori dello studio. Lo crea cms:importa.\nimport { getPublished } from '../../cms/server/published.ts'\nimport { Guscio } from '${run}sito.tsx'\nimport { valori } from '${run}valori.ts'\nimport { cms } from '../../cms.config.ts'\n${swaps.map((g, i) => `import ${g.come === 'default' ? `Originale${i}` : `{ ${g.come} as Originale${i} }`} from '${here(t.to(file(g.f).at(g.from) ?? g.root.f))}'`).join('\n')}\n\n${swaps.map((g, i) => `export async function ${g.usa}(props: any) { return <Guscio v={valori(await getPublished(), cms.schema)}><Originale${i} {...props} /></Guscio> }`).join('\n')}\n`)
    for (const f of new Set(swaps.map(g => g.f))) {
      const text = readFileSync(f, 'utf8'), mine = swaps.filter(g => g.f === f).map(g => g.usa), edits = []
      for (const n of mod(f).ast.body) if (n.type === 'ImportDeclaration') { const out = n.specifiers.filter(s => mine.includes(s.local.name)); if (!out.length) continue; const rest = n.specifiers.filter(s => !out.includes(s)), def = rest.find(s => s.type === 'ImportDefaultSpecifier'), n2 = rest.filter(s => s !== def); edits.push([n.start, n.end, `${rest.length ? `import ${[def && def.local.name, n2.length && `{ ${n2.map(s => text.slice(s.start, s.end)).join(', ')} }`].filter(Boolean).join(', ')} from ${text.slice(n.source.start, n.source.end)};\n` : ''}import { ${out.map(s => s.local.name).join(', ')} } from "${posix(relative(dirname(f), join(DIR, 'Guscio')))}";`]) }
      let now = text; for (const [a, b, x] of edits.sort((p, q) => q[0] - p[0])) now = now.slice(0, a) + x + now.slice(b)
      if (parses(now)) continue; const keep = join(DIR, 'originali', relative(join(src, 'app'), f) + '.txt'); if (!existsSync(keep)) { mkdirSync(dirname(keep), { recursive: true }); writeFileSync(keep, text) }
      // il layout è TypeScript controllato: l'estensione va scritta
      writeFileSync(f, now.replace(/(from "[^"]*importati\/Guscio)"/, '$1.tsx"')); done.layout.file = rel(f)
    }
  }
  return { avvisi: [...t.avvisi, ...(t.tolte.length ? [`Parole che il codice usa anche per decidere cosa mostrare, restano nel codice: ${t.tolte.slice(0, 12).join(', ')}${t.tolte.length > 12 ? '…' : ''}`] : [])], valori: [...t.homes.values()].map(h => h.values), guscio: done.layout }
}
