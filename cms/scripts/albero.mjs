/** Importa un sito con tutto il suo codice: segue i componenti di ogni pagina a qualunque profondità, li copia in blocks/importati/sito
 *  e collega allo studio i testi, i link, le foto e i dati che trova. Il codice che muove la pagina resta identico.
 *  Serve quando le sezioni non si possono staccare: stato condiviso, dati in altri file, animazioni che si parlano. */
import { createRequire } from 'node:module'
import vm from 'node:vm'
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join, relative, sep } from 'node:path'
import { cwd, found, mod, parseFile, parses, place, rel, src, tag, unwrap } from './read.mjs'
import { distendi, fotoIn, leggi, schedario, semplice, umano } from '../core/forma.ts'

const SKIP = /^(loc|start|end|extra|leadingComments|trailingComments|innerComments|tokens|errors)$/
export const each = (n, fn, up = []) => { if (!n || typeof n !== 'object') return; if (Array.isArray(n)) return n.forEach(x => each(x, fn, up)); if (n.type && fn(n, up) === false) return; for (const k of Object.keys(n)) if (!SKIP.test(k)) each(n[k], fn, n.type ? [...up, n] : up) }
const isFn = n => /Function/.test(n?.type ?? ''), LOCAL = /^(\.|@\/|~\/)/, BIG = 3000
/** I nomi usati come variabili, compresi i componenti nel JSX. */
export function refs(n) {
  const s = new Set()
  each(n, (x, up) => {
    if (x.type.startsWith('TS') && !/^TS(As|Satisfies|NonNull)/.test(x.type)) return false; const p = up.at(-1)
    if (x.type === 'JSXIdentifier') { if ((/^JSX(Opening|Closing)Element$/.test(p?.type) && /^[A-Z_$]/.test(x.name)) || (p?.type === 'JSXMemberExpression' && p.object === x)) s.add(x.name); return }
    if (x.type !== 'Identifier') return
    if (p?.type === 'MemberExpression' && p.property === x && !p.computed) return
    if (/^Object(Property|Method)$/.test(p?.type) && p.key === x && !p.shorthand && !p.computed) return
    s.add(x.name)
  }); return s
}
/** I nomi che una funzione crea da sé. */
function born(fn) { const s = new Set(), take = p => each(p, (x, up) => { const q = up.at(-1); if (x.type === 'Identifier' && !(q?.type === 'ObjectProperty' && q.key === x && !q.shorthand) && !(q?.type === 'AssignmentPattern' && q.right === x)) s.add(x.name) }); each(fn, n => { if (isFn(n)) n.params?.forEach(take); if (n.type === 'VariableDeclarator') take(n.id); if (n.type === 'FunctionDeclaration' && n !== fn && n.id) s.add(n.id.name) }); return s }

/* ---------- i file ---------- */
const files = new Map()
/** Un file del sito: cosa dichiara, cosa usa, da dove. */
export function file(f) {
  if (files.has(f)) return files.get(f)
  const m = mod(f), o = { f, m, text: m.text, tops: [], byName: new Map(), exports: new Map(), stars: [], deps: new Set(), big: m.text.split('\n').length > BIG }; files.set(f, o); if (!m.ast) return o
  const at = spec => { const p = LOCAL.test(spec) && found(place(m, spec, found)); return p && !/[\\/]cms[\\/]/.test(relative(src, p).replace(/^/, '/')) ? p : null }; o.at = at
  for (const n of m.ast.body) {
    if (n.type === 'ImportDeclaration') { const p = n.importKind !== 'type' && at(n.source.value); if (p) o.deps.add(p); continue }
    const out = /^Export(Named|Default)Declaration$/.test(n.type), d = out ? n.declaration : n
    if (n.type === 'ExportAllDeclaration') { const p = at(n.source.value); if (p) { o.deps.add(p); o.stars.push(p) } continue }
    if (out && !d) { const p = n.source && at(n.source.value); if (p) o.deps.add(p); for (const s of n.specifiers) o.exports.set(s.exported.name, p ? { from: p, name: s.local?.name ?? '*' } : { name: s.local.name }); continue }
    if (!d || d.type?.startsWith('TS')) continue
    const add = (name, node, init) => { const t = { name, node, init, stmt: n, decl: d, out }; o.tops.push(t); if (name) o.byName.set(name, t); if (n.type === 'ExportDefaultDeclaration') o.exports.set('default', { name: name ?? 'default' }); else if (out && name) o.exports.set(name, { name }) }
    if (d.type === 'VariableDeclaration') for (const v of d.declarations) add(v.id.type === 'Identifier' ? v.id.name : null, v, v.init)
    else if (/^(Function|Class)Declaration$/.test(d.type)) add(d.id?.name ?? (n.type === 'ExportDefaultDeclaration' ? 'default' : null), d, d)
    else if (n.type === 'ExportDefaultDeclaration') d.type === 'Identifier' ? o.exports.set('default', { name: d.name }) : add('default', d, d)
    else o.tops.push({ name: null, node: d, init: null, stmt: n, decl: d })
  }
  each(m.ast.body, n => { if (n.type === 'ImportExpression' || (n.type === 'CallExpression' && n.callee.type === 'Import')) { const s = n.source ?? n.arguments[0], p = s?.value && at(s.value); if (p) o.deps.add(p) } })
  return o
}
/** Dove è dichiarato davvero un nome importato, anche passando da un index. */
function origin(o, name, deep = 0) {
  if (deep > 8 || !o) return null; const e = o.exports.get(name)
  if (e?.from) return e.name === '*' ? null : origin(file(e.from), e.name, deep + 1)
  if (e) { const i = o.m.imports.get(e.name); if (i && !o.byName.has(e.name)) { const p = o.at(i.from); return p ? origin(file(p), i.name, deep + 1) : null } return { o, name: e.name } }
  for (const s of o.stars) { const r = origin(file(s), name, deep + 1); if (r) return r } return null
}
export const importOf = (o, local) => { const i = o.m.imports.get(local), p = i && o.at?.(i.from); return p && i.name !== '*' ? origin(file(p), i.name) : null }
export function reach(starts) { const seen = new Set(starts), q = [...starts]; while (q.length) for (const d of file(q.shift()).deps) if (!seen.has(d)) { seen.add(d); q.push(d) } return seen }

/* ---------- i valori veri ---------- */
const nulla = () => { const f = function () {}, p = new Proxy(f, { get: (_, k) => k === Symbol.toPrimitive ? () => '' : k === Symbol.iterator ? function* () {} : k === 'then' || k === 'prototype' ? undefined : k === '__esModule' ? true : p, apply: () => p, construct: () => p, has: () => true, ownKeys: () => Reflect.ownKeys(f), set: () => true }); return p }
let esbuild = null
/** I nomi che il sito prende da ogni pacchetto: quello finto deve averli tutti. */
const nomi = pack => { const s = new Set(/^react\/jsx/.test(pack) ? ['jsx', 'jsxs', 'jsxDEV', 'Fragment'] : []); for (const { m, text } of files.values()) for (const [local, i] of m.imports) if (i.from === pack) { if (i.name === '*' || i.name === 'default') for (const x of text.matchAll(new RegExp(`\\b${local.replace(/\$/g, '\\$')}\\.([\\w$]+)`, 'g'))) s.add(x[1]); else s.add(i.name) } s.delete('default'); return [...s] }
/** Esegue il file con i pacchetti finti e legge le sue costanti: così valgono anche i dati calcolati (map, Array.from, funzioni). */
export async function valuta(f, extra = '') {
  esbuild ??= createRequire(join(cwd, 'package.json'))('esbuild')
  const o = file(f), names = o.tops.filter(t => t.name && t.name !== 'default' && t.decl.type === 'VariableDeclaration').map(t => t.name)
  const say = names.map(n => `get ${n}() { try { return ${n} } catch { return undefined } }`).join(', ')
  try {
    const r = await esbuild.build({ entryPoints: [f], bundle: true, write: false, format: 'iife', platform: 'browser', jsx: 'automatic', logLevel: 'silent', define: { 'process.env.NODE_ENV': '"production"', 'import.meta.url': '"file:///"' }, plugins: [{ name: 'patchwork', setup(b) {
      b.onLoad({ filter: /.*/ }, a => { if (a.path !== f) return; return { contents: `${readFileSync(f, 'utf8')}\n;globalThis.__fuori = { ${say} };${extra}`, loader: /\.tsx$/.test(f) ? 'tsx' : /\.ts$/.test(f) ? 'ts' : 'jsx', resolveDir: dirname(f) } })
      b.onLoad({ filter: /\.js$/, namespace: 'file' }, a => ({ contents: readFileSync(a.path, 'utf8'), loader: 'jsx', resolveDir: dirname(a.path) }))
      b.onResolve({ filter: /.*/ }, a => { if (a.kind === 'entry-point') return; const p = LOCAL.test(a.path) && found(place({ file: a.importer }, a.path, found)); return p ? { path: p } : { path: a.path, namespace: 'finto' } })
      b.onLoad({ filter: /.*/, namespace: 'finto' }, a => ({ contents: `const p = globalThis.__nulla(); export default p; ${nomi(a.path).map(n => `export const ${n} = p;`).join(' ')}`, loader: 'js' }))
    } }] })
    const box = { __nulla: nulla, console: { log() {}, warn() {}, error() {}, info() {} }, URL, URLSearchParams, Intl, TextEncoder, TextDecoder, structuredClone, setTimeout: () => 0, clearTimeout() {}, setInterval: () => 0, clearInterval() {}, requestAnimationFrame: () => 0, queueMicrotask() {}, performance: { now: () => 0 }, process: { env: { NODE_ENV: 'production' } } }
    vm.createContext(box); vm.runInContext(r.outputFiles[0].text, box, { timeout: 4000 })
    // copie pulite, del nostro mondo: gli oggetti di vm hanno un altro Object
    const own = v => { if (Array.isArray(v)) return v.map(own); if (v && typeof v === 'object') { const p = Object.getPrototypeOf(v); if (p && Object.getPrototypeOf(p)) return () => {}; return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, own(x)])) } return v }
    const out = {}; for (const n of names) { try { const v = box.__fuori[n]; if (v !== undefined && typeof v !== 'function') { const c = own(v); if (typeof c !== 'function') out[n] = c } } catch { /* questo valore resta nel codice */ } }
    return { valori: out, extra: own(await box.__extra) }
  } catch (e) { return { valori: {}, errore: e.errors?.[0]?.text ?? String(e.message ?? e).split('\n')[0] } }
}

/* ---------- testi scritti nel JSX ---------- */
const jsxText = s => { const l = s.split(/\r?\n/); return l.map((x, i) => (i ? x.replace(/^[ \t]+/, '') : x)).map((x, i) => (i < l.length - 1 ? x.replace(/[ \t]+$/, '') : x)).filter(Boolean).join(' ') }
const PROP = /^(children|placeholder|alt|title|.*(text|label|description|subtitle|heading|headline|eyebrow|caption|quote|cta|copy|content|titolo|testo|etichetta))$/i, MUTI = /^(script|style|noscript|link|meta|code|pre)$/
const FOTO = /\.(png|jpe?g|webp|avif|gif|svg)([?#].*)?$/i, FILM = /\.(mp4|webm|mov|m4v)([?#].*)?$/i
const TAGS = { h1: 'Titolo', h2: 'Titolo', h3: 'Sottotitolo', h4: 'Sottotitolo', p: 'Testo', button: 'Pulsante', a: 'Link', Link: 'Link', li: 'Voce', blockquote: 'Citazione', label: 'Etichetta', small: 'Nota' }
const bare = n => { while (n?.type?.startsWith('TS') || n?.type === 'ParenthesizedExpression') n = n.expression; return n }, says = n => { n = bare(n); return n?.type === 'StringLiteral' ? n.value : n?.type === 'TemplateLiteral' && !n.expressions.length ? n.quasis[0].value.cooked : null }
const attrOf = (el, k) => el.openingElement.attributes.find(a => a.type === 'JSXAttribute' && a.name.name === k)
/** Le zone di un componente lungo: ognuna prende il nome dal suo titolo. Con una zona sola basta il nome del componente. */
export function zone(fn) {
  const names = new Map(), says1 = n => { let s = ''; each(n.children, c => { if (c.type === 'JSXText') s += ' ' + jsxText(c.value); else if (c.type === 'JSXExpressionContainer') { const v = says(c.expression); if (v) s += ' ' + v } }); return s.replace(/\s+/g, ' ').trim() }
  each(fn, (n, up) => {
    if (n.type !== 'JSXElement' || !BOX.test(tag(n)) || !up.some(x => x.type === 'JSXElement')) return
    let h = ''; const a = attrOf(n, 'aria-label'); if (/^(section|nav|header|footer|aside|article)$/.test(tag(n)) && a) h = says(a.value) ?? ''
    if (!h) each(n.children, x => { if (!h && x.type === 'JSXElement' && /^h[1-4]$/.test(tag(x))) { const l = attrOf(x, 'aria-label'); h = says1(x) || (l && says(l.value)) || '' } })
    if (!/\p{L}/u.test(h)) h = { header: 'Testata', footer: 'Piè di pagina', nav: 'Menu' }[tag(n)] ?? ''
    if (h) names.set(n, h.length > 40 ? h.slice(0, 39).trimEnd() + '…' : h)
  })
  const many = new Set(names.values()).size > 1; return up => { if (many) for (let i = up.length - 1; i >= 0; i--) if (names.has(up[i])) return names.get(up[i]); return null }
}
/** Trova i testi, i link e le foto scritti in una funzione. put(tipo, valore, etichetta) restituisce il nome del campo. */
function letterali(fn, no, tolte, scrivi, edit, zona, foto) {
  let zone = null, alts = 0; const put = (...a) => scrivi(...a, zone)
  const ok = s => /[\p{L}\p{N}]/u.test(s) && !/^0+\s*%?$/.test(s.trim()), // uno 0 da solo è un contatore che il codice fa salire
     code = s => { if (no.has(s.trim())) { tolte.add(s.trim()); return true } return false }
  const inline = (n, label) => { n = bare(n); if (!n) return; const s = says(n); if (s !== null) { if (ok(s) && !code(s)) edit(n.start, n.end, `cmsDato(__v, '${put('text', s, label)}', ${JSON.stringify(s)})`); return } if (n.type === 'ConditionalExpression') { inline(n.consequent, label); inline(n.alternate, label) } else if (n.type === 'LogicalExpression') { if (n.operator !== '&&') inline(n.left, label); inline(n.right, label) } }
  const go = (n, up) => {
    if (n.type.startsWith('TS') && !/^TS(As|Satisfies|NonNull)/.test(n.type)) return false
    if (n.type !== 'JSXElement') return
    zone = zona([...up, n]); const t = tag(n), label = TAGS[t] ?? 'Testo'; if (MUTI.test(t)) return false
    for (const c of n.children) {
      if (c.type === 'JSXText') { const s = jsxText(c.value), w = s.trim(); if (!ok(w) || code(w)) continue; edit(c.start, c.end, `${/^\s/.test(s) ? "{' '}" : ''}{cmsDato(__v, '${put('text', w, label)}', ${JSON.stringify(w)})}${/\s$/.test(s) ? "{' '}" : ''}`) }
      else if (c.type === 'JSXExpressionContainer') inline(c.expression, label)
    }
    const s = attrOf(n, 'src'), a = attrOf(n, 'alt'), url = s && says(s.value?.type === 'JSXExpressionContainer' ? s.value.expression : s.value), alt = a && (a.value ? says(a.value.type === 'JSXExpressionContainer' ? a.value.expression : a.value) : null)
    if (url && /^(\/|https?:)/.test(url) && (FOTO.test(url) || FILM.test(url))) {
      const film = FILM.test(url), k = put(film ? 'video' : 'image', film ? url : { src: url, alt: alt ?? '' }, film ? 'Video' : 'Immagine'); edit(s.value.start, s.value.end, `{cmsDato(__v, '${k}', ${JSON.stringify(url)})}`)
      if (!film && alt !== null && alt !== undefined) edit(a.value.start, a.value.end, `{cmsAlt(__v, '${k}', ${JSON.stringify(alt)})}`)
    }
    // una foto scelta dai dati: il testo alternativo si cerca dal suo indirizzo. L'espressione si ripete, quindi solo se leggerla due volte non fa nulla
    else if (foto && s?.value?.type === 'JSXExpressionContainer' && !url && (a?.value || (!a && /^(img|Image)$/.test(t))) && quieta(s.value.expression)) {
      const u = foto(s.value.expression); alts++
      if (!a) edit(s.end, s.end, ` alt={cmsFoto(__v, ${u})}`)
      else { const e = a.value.type === 'JSXExpressionContainer'; edit(a.value.start, a.value.start + (e ? 1 : 0), `{cmsFoto(__v, ${u}, `); edit(a.value.end - (e ? 1 : 0), a.value.end, ')}') }
    }
    for (const x of n.openingElement.attributes) {
      if (x.type !== 'JSXAttribute' || !x.value) continue; const k = x.name.name, v = says(x.value.type === 'JSXExpressionContainer' ? x.value.expression : x.value); if (v === null || typeof k !== 'string') continue
      const swap = f => edit(x.value.start, x.value.end, `{cmsDato(__v, '${f}', ${JSON.stringify(v)})}`)
      if (/^(href|to)$/.test(k) && /^(\/|https?:|mailto:|tel:|#.)/.test(v) && /^[A-Z]|^a$/.test(t)) swap(put('link', { href: v }, 'Link'))
      else if (k === 'poster' && FOTO.test(v)) swap(put('image', { src: v, alt: '' }, 'Copertina del video'))
      else if (k !== 'alt' && PROP.test(k) && !/^aria-/.test(k) && umano(v, 'text') && !code(v) && (/^[A-Z]/.test(t) || /^(placeholder|title|label)$/.test(k))) swap(put('text', v, k === 'placeholder' ? 'Suggerimento del campo' : label))
    }
  }
  each(fn, go); return alts
}
const QUIETE = /^(Identifier|(Optional)?MemberExpression|TemplateLiteral|TemplateElement|StringLiteral|NumericLiteral|NullLiteral|ConditionalExpression|LogicalExpression|BinaryExpression|ParenthesizedExpression|TS\w+)$/, quieta = e => { let ok = QUIETE.test(e.type); each(e, n => { if (!QUIETE.test(n.type)) ok = false }); return ok }

/* ---------- i pezzi di una pagina ---------- */
const BOX = /^(main|div|section|article|aside|header|footer|nav)$/
/** Una funzione che restituisce solo JSX, senza stato né calcoli: si può smontare. */
const pura = fn => { if (!isFn(fn) || fn.async || fn.params.length) return null; if (fn.body.type !== 'BlockStatement') return bare(fn.body); const l = fn.body.body.filter(n => n.type !== 'EmptyStatement'); return l.length === 1 && l[0].type === 'ReturnStatement' ? bare(l[0].argument) : null }
const kids = n => n.children.filter(c => !(c.type === 'JSXText' && !c.value.trim()) && !(c.type === 'JSXExpressionContainer' && c.expression.type === 'JSXEmptyExpression'))
const fnOf = t => isFn(t?.init) ? t.init : null
let tagli = 0
/** Smonta una pagina: contenitori con dentro i pezzi. Un pezzo è un componente del sito, oppure un frammento di JSX. */
export function pezzi(o, name, deep = 0) {
  const t = o.byName.get(name), root = pura(fnOf(t)), whole = [{ root: { f: o.f, name }, nome: name }]; if (!root) return whole
  const leaf = n => {
    const x = tag(n)
    if (/^[A-Z][\w$]*$/.test(x) && !n.openingElement.attributes.length && !kids(n).length) { const w = o.byName.has(x) ? { o, name: x } : importOf(o, x); if (w) { const l = deep < 5 ? pezzi(w.o, w.name, deep + 1) : [{ root: { f: w.o.f, name: w.name }, nome: x }]; return l } }
    const old = (o.fette ??= new Map()).get(n); if (old) return [old]
    const id = `CmsPezzo${++tagli}`, fake = { type: 'ArrowFunctionExpression', params: [], body: n, start: n.start, end: n.end }, q = { name: id, node: n, init: fake, fn: fake, jsx: true, fetta: true, stmt: n, decl: { type: 'Fetta', start: n.start, end: n.end } }; o.tops.push(q); o.byName.set(id, q); o.exports.set(id, { name: id })
    const nome = /^[A-Z]/.test(x) ? x : (n.openingElement.attributes.map(a => a.type === 'JSXAttribute' && /^(id|aria-label)$/.test(a.name.name) && says(a.value)).find(Boolean) || name), z = { root: { f: o.f, name: id }, nome }; o.fette.set(n, z); q.nome = nome; return [z]
  }
  const go = n => {
    if (n.type === 'JSXFragment') { const l = kids(n); return l.every(c => /^JSX(Element|Fragment)$/.test(c.type)) ? l.flatMap(go) : null }
    if (n.type !== 'JSXElement') return null
    const x = tag(n), l = kids(n)
    if (BOX.test(x) && l.length > 1 && l.every(c => c.type === 'JSXElement') && l.some(c => /^[A-Z]|^(section|header|footer|article|nav)$/.test(tag(c)))) {
      const a = {}; for (const b of n.openingElement.attributes) { const v = b.type === 'JSXAttribute' && says(b.value); if (typeof v !== 'string' || !/^(className|id)$/.test(b.name.name)) return leaf(n); a[b.name.name] = v }
      return [{ box: { tag: x, css: a.className ?? '', anchor: a.id ?? '' }, figli: l.flatMap(go) }]
    }
    return leaf(n)
  }
  const out = go(root); return out && out.every(Boolean) ? out : whole
}
export const foglie = l => l.flatMap(x => x.box ? foglie(x.figli) : [x])

/** Le dichiarazioni che servono davvero, seguendo i nomi da un file all'altro. */
function usati(roots) {
  const seen = new Set(), q = roots.map(r => [r.f, r.name])
  while (q.length) { const [f, n] = q.pop(), k = `${f}#${n}`; if (seen.has(k)) continue; seen.add(k); const o = file(f), t = o.byName.get(n); if (!t) continue
    const l = refs(t.init ?? t.node); for (const y of o.tops) if (!y.name) { const z = refs(y.node); if (z.has(n)) z.forEach(i => l.add(i)) }
    for (const i of l) { if (i === n) continue; if (o.byName.has(i)) q.push([f, i]); else { const w = importOf(o, i); if (w) q.push([w.o.f, w.name]); else { const im = o.m.imports.get(i), p = im?.name === '*' && o.at(im.from); if (p) for (const y of file(p).byName.keys()) q.push([p, y]) } } }
    each(t.node, x => { if (x.type === 'ImportExpression' || (x.type === 'CallExpression' && x.callee.type === 'Import')) { const s = x.source ?? x.arguments[0], p = s?.value && o.at(s.value); if (p) for (const y of file(p).byName.keys()) q.push([p, y]) } }) }
  return seen
}

/* ---------- l'albero ---------- */
/** entries: [{ id, roots: [{ f, name }] }]. Un campo usato da una sola entrata è suo; se la usano in più, è dei dati comuni. */
export async function albero(entries, { human, kebab, dir }) {
  const all = reach(entries.flatMap(e => e.roots.map(r => r.f))); for (const f of all) file(f)
  const avvisi = [], pagine = new Set(entries.flatMap(e => e.roots).filter(r => /[\\/]page\.[jt]sx?$/.test(r.f)).map(r => r.f)), id = (f, n) => `${f}#${n}`
  for (const e of entries) e.usa = usati(e.roots)
  const no = new Set(), tolte = new Set()
  for (const f of all) each(file(f).m.ast?.body, n => {
    if (n.type === 'BinaryExpression' && /^[!=]==?$/.test(n.operator)) for (const x of [n.left, n.right]) { const s = says(x); if (s) no.add(s) }
    if (n.type === 'SwitchCase') { const s = says(n.test); if (s) no.add(s) }
    if (n.type === 'CallExpression' && /^(includes|indexOf|has)$/.test(n.callee.property?.name ?? '')) { const s = says(n.arguments[0]); if (s) no.add(s) }
    if (n.type === 'TSLiteralType' && n.literal.type === 'StringLiteral') no.add(n.literal.value)
  })
  /* 1. che cosa c'è in ogni file: componenti, funzioni e dati */
  const info = new Map()
  await Promise.all([...all].map(async f => {
    const o = file(f), x = { o, live: new Map(), derived: new Set(), comps: new Set(), names: new Map() }; info.set(f, x); if (o.big) { avvisi.push(`${rel(f)}: è molto grande, si legge ma non si copia`); return }
    for (const t of o.tops) { x.names.set(t, refs(t.init ?? t.node)); if (!t.name) continue; if (t.fetta) { x.comps.add(t.name); continue } const fn = isFn(t.init) ? t.init : t.init?.type === 'CallExpression' ? unwrap(t.init) : null
      if (isFn(fn)) { let hook = /^use[A-Z]/.test(t.name), jsx = false; each(fn.body, n => { if (n.type === 'JSXElement' || n.type === 'JSXFragment') jsx = true; if (n.type === 'CallExpression' && /^use([A-Z]|$)/.test(n.callee.name ?? n.callee.property?.name ?? '')) hook = true }); if (hook || (jsx && (/^[A-Z]/.test(t.name) || t.name === 'default'))) { x.comps.add(t.name); t.fn = fn; t.jsx = jsx } } }
    const { valori, errore } = await valuta(f); if (errore) avvisi.push(`${rel(f)}: non riesco a leggere i suoi dati (${errore.slice(0, 80)})`)
    x.valori = valori
  }))
  /* 2. quali dati si modificano: quelli con testi, foto o link. Gli ingredienti di altri dati si cambiano dal risultato */
  const own = (x, name) => { const t = x.o.byName.get(name); if (t) return { x, name }; const r = importOf(x.o, name); return r && info.has(r.o.f) ? { x: info.get(r.o.f), name: r.name } : null }
  const label = k => human(k), cand = new Map()
  for (const x of info.values()) for (const [n, v] of Object.entries(x.valori ?? {})) {
    if (x.comps.has(n)) continue; const opt = { no, tolte, label }
    if (typeof v === 'string' && !(umano(v, n) || /^(\/|https?:|mailto:|tel:|#[\da-f]{3}|rgb)|@/i.test(v))) continue
    if (typeof v === 'string' && /^[a-z]+:[a-z-]+$/.test(v)) continue
    const flat = semplice(v) && !fotoIn(v) && !schedario(v), r = flat ? distendi(v, '', opt) : leggi(v, n, opt)
    // numeri sciolti e nomi in codice (EXPORT: 'EXPORT') regolano le animazioni, non sono contenuti
    if (flat && r) for (const [k, f] of Object.entries(r.fields)) if (f.type === 'number' || (typeof r.values[k] === 'string' && r.values[k].toLowerCase() === k.split('_').pop().toLowerCase())) { delete r.fields[k]; delete r.values[k] }
    if (!r || (flat && !Object.keys(r.fields).length)) continue
    cand.set(`${x.o.f}#${n}`, { x, n, flat, r })
  }
  const users = new Map([...cand.keys()].map(k => [k, []]))
  for (const x of info.values()) for (const [t, l] of x.names) for (const id of l) { const w = own(x, id), k = w && `${w.x.o.f}#${w.name}`; if (k && users.has(k) && !(w.x === x && t.name === id)) users.get(k).push({ x, t }) }
  let again = true; while (again) { again = false; for (const [k, c] of cand) { const l = users.get(k); if (l.length && l.every(u => u.t.name && u.x !== undefined && cand.has(`${u.x.o.f}#${u.t.name}`)) && !(c.x.o.exports.has(c.n) && !l.length)) { cand.delete(k); again = true } } }
  const isLive = (x, id) => { const w = own(x, id); return w && (w.x.live.has(w.name) || w.x.derived.has(w.name)) ? w : null }
  for (const c of cand.values()) c.x.live.set(c.n, c)
  // ciò che si calcola da un dato modificabile si ricalcola con lui. Un dato calcolato da un altro non ha campi suoi
  again = true; while (again) { again = false; for (const x of info.values()) for (const [t, l] of x.names) { if (!t.name || x.derived.has(t.name) || x.comps.has(t.name) || t.decl.type === 'ClassDeclaration') continue; if ([...l].some(id => id !== t.name && isLive(x, id))) { x.derived.add(t.name); x.live.delete(t.name); again = true } } }

  /* 3. a chi appartiene ogni campo */
  const homes = new Map(entries.map(e => [e.id, { fields: {}, values: {} }])); homes.set('dati', { fields: {}, values: {} })
  const homeOf = (f, n) => { const l = entries.filter(e => e.usa.has(id(f, n))); return !l.length ? null : l.length === 1 ? l[0].id : 'dati' }
  const taken = new Set(), key = base => { const b = base.replace(/[^\w-]+/g, '').slice(0, 26) || 'campo'; let k = b, i = 2; while (taken.has(k)) k = `${b}${i++}`; taken.add(k); return k }
  /** Il pezzo di pagina in cui si vede: il primo componente che lo usa. */
  const zonaDi = (t, id) => { let z = null; each(t.fn, (n, up) => { if (!z && n.type === 'Identifier' && n.name === id && up.some(x => x.type === 'JSXElement')) z = zone(t.fn)(up) }); return z }
  const pieceOf = c => { const k = `${c.x.o.f}#${c.n}`, u = users.get(k).find(u => u.x.comps.has(u.t.name) && u.t.jsx); const same = new Set(users.get(k).filter(u => u.t.jsx).map(u => u.t.name)); return u && same.size === 1 ? zonaDi(u.t, u.x === c.x ? c.n : [...u.x.o.m.imports].find(([l]) => { const w = own(u.x, l); return w?.x === c.x && w.name === c.n })?.[0]) ?? human(u.t.nome ?? u.t.name) : human(c.n) }
  for (const x of info.values()) for (const [n, c] of x.live) {
    // nessuna pagina lo usa: non serve un campo
    c.home = homeOf(x.o.f, n); if (!c.home) { x.live.delete(n); continue }
    const h = homes.get(c.home), gruppo = pieceOf(c); c.key = key(n); c.gruppo = gruppo
    if (c.flat) for (const [k, f] of Object.entries(c.r.fields)) { const kk = `${c.key}_${k}`; if (kk.length > 40) continue; h.fields[kk] = { ...f, label: human(k.replace(/_/g, ' ')), gruppo }; h.values[kk] = c.r.values[k] }
    else { h.fields[c.key] = { ...c.r.field, label: human(n), gruppo }; h.values[c.key] = c.r.value }
  }

  /* 4. le modifiche al codice di ogni file */
  const plans = new Map()
  for (const [f, x] of info) {
    const { o } = x, edits = [], p = { x, edits, inject: new Map() }; plans.set(f, p); if (o.big) continue
    const said = new Map(), edit = (start, end, t) => edits.push({ start, end, t })
    for (const t of o.tops) {
      const lists = x.comps.has(t.name), fn = lists ? t.fn : isFn(t.init) ? t.init : null, h = homes.get(homeOf(f, t.name)); if (!fn || !h) continue
      const gruppo = t.fetta ? human(t.nome) : human(t.name === 'default' ? o.f.split(sep).pop().replace(/\.\w+$/, '') : t.name); let n = 0
      const put = (type, value, lab, z) => { const id = `${gruppo} ${type} ${JSON.stringify(value)}`; if (said.has(id)) return said.get(id); const k = key(kebab(gruppo).replace(/-(\w)/g, (_, c) => c.toUpperCase()) + (type === 'text' ? 'Testo' : type === 'image' ? 'Foto' : type === 'video' ? 'Video' : 'Link')); said.set(id, k); const long = type === 'text' && (value.length > 60 || value.includes('\n')); h.fields[k] = { type: long ? 'textarea' : type, label: lab, gruppo: z ?? gruppo }; h.values[k] = value; n++; return k }
      const alts = letterali(t.fetta ? fn.body : fn, no, tolte, put, edit, zone(fn), lists ? e => o.text.slice(e.start, e.end) : null); if (n || alts) { t.lit = true; if (t.fetta) for (const y of o.tops) if (y !== t && y.fn && y.fn.start <= fn.start && y.fn.end >= fn.end) y.lit = true }
      if (n && !lists) x.derived.add(t.name)
    }
  }
  // una funzione che scrive testi rende "calcolato" anche chi la usa
  again = true; while (again) { again = false; for (const x of info.values()) for (const [t, l] of x.names) { if (!t.name || x.derived.has(t.name) || x.comps.has(t.name) || x.live.has(t.name) || t.decl.type === 'ClassDeclaration') continue; if ([...l].some(id => id !== t.name && isLive(x, id))) { x.derived.add(t.name); again = true } } }

  /* 5. chi va copiato: chi ha qualcosa di modificabile, e chi importa un file copiato */
  const copied = new Set(), nav = x => [...x.o.m.imports.values()].some(i => i.from === 'next/navigation' && /^use(Pathname|Router)$/.test(i.name)), wants = new Set(entries.flatMap(e => e.roots.filter(r => file(r.f).byName.get(r.name)?.fetta || pagine.has(r.f)).map(r => r.f)))
  for (const [f, x] of info) if (!x.o.big && (x.live.size || x.derived.size || x.o.tops.some(t => t.lit) || nav(x) || wants.has(f))) copied.add(f)
  again = true; while (again) { again = false; for (const [f, x] of info) if (!copied.has(f) && !x.o.big && [...x.o.deps].some(d => copied.has(d))) { copied.add(f); again = true } }

  const to = f => join(dir, 'sito', relative(src, f)), posix = p => { const x = p.split(sep).join('/'); return x.startsWith('.') ? x : './' + x }, bareExt = p => p.replace(/\.[jt]sx?$/, '')
  const runtime = f => posix(relative(dirname(to(f)), join(src, 'cms/runtime/sito.tsx')))
  const out = new Map()
  for (const f of copied) {
    const x = info.get(f), { o } = x, { edits } = plans.get(f), text = o.text, edit = (start, end, t) => edits.push({ start, end, t }), sources = new Map(), top = []
    const spec = s => { const p = o.at(s); if (p && copied.has(p)) return posix(bareExt(relative(dirname(to(f)), to(p)))); return s.startsWith('.') ? posix(relative(dirname(to(f)), join(dirname(f), s))) : s }
    const bag = file => { if (file === f) return '__d'; if (!sources.has(file)) sources.set(file, `__d${sources.size + 1}`); return sources.get(file) }
    /** const { PROJECTS } = __d1(__v): i nomi modificabili usati in una funzione. */
    const pull = ids => { const by = new Map(); for (const id of ids) { const w = isLive(x, id); if (!w) continue; const b = bag(w.x.o.f); by.set(b, [...by.get(b) ?? [], w.name === id ? id : `${w.name}: ${id}`]) } return [...by].map(([b, l]) => `const { ${l.join(', ')} } = ${b}(__v)`) }
    for (const t of o.tops) {
      if (!x.comps.has(t.name)) continue; const fn = t.fn, mine = t.fetta ? born({ type: 'X', body: fn.body }) : born(fn), ids = [...x.names.get(t)].filter(i => !mine.has(i)), code = pull(ids); if (!code.length && !t.lit) continue
      const head = ['const __v = useValori()', ...code].join('; ')
      if (t.fetta) { t.head = head; continue }
      if (fn.body.type === 'BlockStatement') edit(fn.body.start + 1, fn.body.start + 1, ` ${head};`)
      else { const arrow = text.lastIndexOf('=>', fn.body.start); edit(arrow + 2, arrow + 2, ` { ${head}; return (`); edit(fn.end, fn.end, ') }') }
    }
    for (const n of o.m.ast.body) if (n.source) { const v = n.source.value, w = spec(v); if (n.type === 'ImportDeclaration' && v === 'next/navigation') { const l = n.specifiers.filter(s => /^use(Pathname|Router)$/.test(s.imported?.name)); if (l.length) { const rest = n.specifiers.filter(s => !l.includes(s)); edit(n.start, n.end, `import { ${l.map(s => s.imported.name === s.local.name ? s.local.name : `${s.imported.name} as ${s.local.name}`).join(', ')} } from '${runtime(f)}'${rest.length ? `\nimport { ${rest.map(s => text.slice(s.start, s.end)).join(', ')} } from 'next/navigation'` : ''}`); continue } } if (w !== v) edit(n.source.start, n.source.end, `'${w}'`) }
    each(o.m.ast.body, n => { if (n.type === 'ImportExpression' || (n.type === 'CallExpression' && n.callee.type === 'Import')) { const s = n.source ?? n.arguments[0]; if (s?.value) { const w = spec(s.value); if (w !== s.value) edit(s.start, s.end, `'${w}'`) } } if (n.type === 'NewExpression' && n.callee.name === 'URL' && n.arguments[0]?.value?.startsWith?.('.')) edit(n.arguments[0].start, n.arguments[0].end, `'${spec(n.arguments[0].value)}'`) })
    const apply = (a, b, l = edits) => { let s = '', at = a; for (const e of l.map((e, i) => ({ ...e, i })).filter(e => e.start >= a && e.end <= b).sort((p, q) => p.start - q.start || (q.start === q.end) - (p.start === p.end) || p.i - q.i)) { if (e.start < at) continue; s += text.slice(at, e.start) + e.t; at = e.end } return s + text.slice(at, b) }
    for (const t of o.tops) if (t.fetta) t.scrivi = () => `export function ${t.name}() { ${t.head ? t.head + '; ' : ''}return <>${apply(t.node.start, t.node.end)}</> }`
    // una pagina copiata non è più una rotta: via i dati per Google e le istruzioni per Next, e i parametri arrivano dallo studio
    if (pagine.has(f)) for (const t of o.tops) {
      if (/^(metadata|generateMetadata|generateStaticParams|viewport|generateViewport|dynamic|dynamicParams|revalidate|runtime|preferredRegion|maxDuration|fetchCache)$/.test(t.name ?? '')) { edit(t.stmt.start, t.stmt.end, ''); x.derived.delete(t.name) }
      else if (t.fn?.async) { const i = text.indexOf('async', t.stmt.start); edit(i, i + 6, ''); each(t.fn.body, n => { if (n.type !== 'AwaitExpression') return; const a = text.slice(n.argument.start, n.argument.end); if (!/^(\w+\.)?(params|searchParams)$/.test(a)) throw new Error(`${rel(f)}: legge dati dal server`); edit(n.start, n.argument.start, '') }) }
    }
    // il blocco dei dati: quelli dello studio, e tutto ciò che il file ne ricava
    if (x.live.size || x.derived.size) {
      const inside = o.tops.filter(t => x.derived.has(t.name)), need = new Set(inside.flatMap(t => [...x.names.get(t)])), away = pull([...need].filter(i => !o.byName.has(i)))
      const live = [...x.live].map(([n, c]) => `  const ${n} = cmsDato(__v, '${c.key}', __o().${n})`), done = new Set()
      const calc = inside.flatMap(t => { if (done.has(t.decl)) return []; done.add(t.decl); return t.decl.type === 'VariableDeclaration' ? t.decl.declarations.filter(v => x.derived.has(v.id.name)).map(v => `  const ${apply(v.start, v.end)}`) : [`  ${apply(t.decl.start, t.decl.end)}`] })
      top.push(`${x.live.size ? `const __o = () => ({ ${[...x.live.keys()].join(', ')} })\n` : ''}export const __d = cmsInsieme((__v) => {\n${[...away.map(a => '  ' + a), ...live, ...calc].join('\n')}\n  return { ${[...x.live.keys(), ...inside.map(t => t.name)].join(', ')} }\n})`)
      // fuori dal blocco le funzioni restano quelle originali: i testi scritti lì dentro non hanno __v
      for (const t of inside) for (let i = edits.length - 1; i >= 0; i--) if (edits[i].start >= t.decl.start && edits[i].end <= t.decl.end && edits[i].t.includes('__v')) edits.splice(i, 1)
    }
    x.sources = sources; x.body = { text, apply, top }
    out.set(f, () => {
      let body = apply(0, text.length); for (const t of o.tops) if (t.fetta && !t.fatta) { t.fatta = true; top.push(t.scrivi()) } const uses = [...top, body].join('\n'), rt = ['useValori', 'cmsDato', 'cmsAlt', 'cmsFoto', 'cmsInsieme', 'Blocco'].filter(n => new RegExp(`\\b${n}\\(|<${n}\\b`).test(uses))
      const client = [...x.comps].length > 0 || /^\s*(\/\*[^]*?\*\/|\/\/[^\n]*\n|\s)*['"]use client['"]/.test(text); body = body.replace(/^((?:\s|\/\*[^]*?\*\/|\/\/[^\n]*\n)*)['"]use client['"];?/, '$1')
      return `/* eslint-disable */\n// @ts-nocheck\n${client ? "'use client'\n" : ''}// Copia collegata allo studio di ${rel(f)}. La crea cms:importa: l'originale non è stato toccato.\n${rt.length ? `import { ${rt.join(', ')} } from '${runtime(f)}'\n` : ''}${[...sources].map(([d, n]) => `import { __d as ${n} } from '${posix(bareExt(relative(dirname(to(f)), to(d))))}'\n`).join('')}${body.trimStart()}\n${top.join('\n')}\n`
    })
  }
  const written = new Map(); for (const [f, make] of out) { const code = make(), bad = parses(code); if (bad) { if (process.env.CMS_DEBUG) console.error(code); throw new Error(`${rel(f)}: la copia non si legge (${bad})`) } written.set(to(f), code) }
  return { homes, written, copied, to, info, avvisi, tolte: [...tolte], live: [...cand.values()].filter(c => c.x.live.has(c.n)), isLive }
}
export { existsSync, parseFile }
