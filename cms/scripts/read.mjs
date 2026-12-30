/** Legge il codice di un sito Next.js: componenti, sezioni e contenitori. Usato da sections.mjs e import.mjs. */
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join, relative, resolve, sep } from 'node:path'

export const cwd = process.cwd()
const { parse } = createRequire(join(cwd, 'package.json'))('next/dist/compiled/babel/parser')
export const src = existsSync(join(cwd, 'src/app')) ? join(cwd, 'src') : cwd, app = join(src, 'app'), rel = f => relative(cwd, f).split(sep).join('/')
if (!existsSync(app)) { console.error('Non trovo la cartella app/. Lancialo dalla cartella del sito.'); process.exit(2) }

/** Controlla che un file si legga: null, oppure dove si rompe. */
export const parseFile = text => parse(text, { sourceType: 'module', errorRecovery: true, plugins: ['typescript', 'jsx', 'decorators-legacy'] }).program
export const parses = text => { try { parse(text, { sourceType: 'module', plugins: ['typescript', 'jsx', 'decorators-legacy'] }); return null } catch (e) { return String(e.message).split('\n')[0].slice(0, 80) } }

/* ---------- leggere il codice ---------- */
const cache = new Map()
export function mod(file) {
  if (cache.has(file)) return cache.get(file)
  let ast = null, text = ''; try { text = readFileSync(file, 'utf8'); ast = parse(text, { sourceType: 'module', errorRecovery: true, plugins: ['typescript', 'jsx', 'decorators-legacy'] }).program } catch { /* file che non si legge: si segnala come componente esterno */ }
  const m = { file, text, ast, imports: new Map(), fns: new Map(), raw: new Map(), main: null }; cache.set(file, m); if (!ast) return m
  const keep = (name, node) => { if (name && node) m.fns.set(name, node) }
  for (const n of ast.body) {
    if (n.type === 'ImportDeclaration') for (const s of n.specifiers) m.imports.set(s.local.name, { from: n.source.value, name: s.type === 'ImportDefaultSpecifier' ? 'default' : s.imported?.name ?? '*' })
    const d = n.type === 'ExportNamedDeclaration' || n.type === 'ExportDefaultDeclaration' ? n.declaration : n; if (!d) continue
    if (d.type === 'FunctionDeclaration') { keep(d.id?.name, d); if (n.type === 'ExportDefaultDeclaration') m.main = d }
    if (d.type === 'VariableDeclaration') for (const v of d.declarations) { keep(v.id.name, unwrap(v.init)); if (d.kind === 'const' && v.id.name && v.init) m.raw.set(v.id.name, v.init) }
    if (n.type === 'ExportDefaultDeclaration' && d.type !== 'FunctionDeclaration') m.main = d.type === 'Identifier' ? m.fns.get(d.name) ?? null : unwrap(d)
  }
  return m
}
export const unwrap = n => { while (n && (n.type === 'CallExpression' || n.type?.startsWith('TS'))) n = n.type === 'CallExpression' ? n.arguments[0] : n.expression; return n }
export function target(m, name) {
  if (m.fns.has(name)) return { m, fn: m.fns.get(name) }
  const i = m.imports.get(name); if (!i || !/^(\.|@\/|~\/)/.test(i.from)) return null
  const f = found(place(m, i.from, found)); if (!f) return null
  const t = mod(f), fn = i.name === 'default' ? t.main : t.fns.get(i.name) ?? viaIndex(t, i.name); return fn?.m ? fn : fn ? { m: t, fn } : null
}
/** Il percorso di un import: relativo, oppure con @/ */
export const place = (m, from, ok) => from.startsWith('.') ? resolve(dirname(m.file), from) : [src, cwd].map(d => join(d, from.slice(2))).find(p => ok(p)) ?? join(src, from.slice(2))
export const found = p => [p, ...['.tsx', '.jsx', '.ts', '.js', '/index.tsx', '/index.ts', '/index.jsx', '/index.js'].map(e => p + e)].find(f => /\.[jt]sx?$/.test(f) && existsSync(f))
/** export { Hero } from './Hero' */
function viaIndex(t, name) { for (const n of t.ast?.body ?? []) if (/^Export(Named|All)Declaration$/.test(n.type) && n.source) { const s = n.specifiers?.find(s => s.exported.name === name); if (n.specifiers && !s) continue; const f = found(resolve(dirname(t.file), n.source.value)); if (!f) continue; const u = mod(f), fn = s?.local.name === 'default' ? u.main : u.fns.get(s?.local.name ?? name); if (fn) return { m: u, fn } } return null }
/** Ciò che una funzione restituisce, anche dentro un if o un && */
export function jsx(n) {
  if (!n) return []
  if (n.type === 'JSXElement') return [n]
  if (n.type === 'JSXFragment') return n.children.flatMap(jsx)
  if (n.type === 'JSXExpressionContainer') return jsx(n.expression)
  if (n.type === 'ConditionalExpression') return [...jsx(n.consequent), ...jsx(n.alternate)].slice(0, 1)
  if (n.type === 'LogicalExpression') return jsx(n.right)
  if (n.type === 'ArrayExpression') return n.elements.flatMap(jsx)
  if (/Function/.test(n.type)) return n.body.type === 'BlockStatement' ? returns(n.body).flatMap(jsx) : jsx(n.body)
  if (n.type?.startsWith('TS') || n.type === 'ParenthesizedExpression') return jsx(n.expression)
  return []
}
const returns = b => { const all = []; const go = n => { if (!n || typeof n !== 'object') return; if (Array.isArray(n)) return n.forEach(go); if (n.type === 'ReturnStatement') return void all.push(n.argument); if (/Function/.test(n.type ?? '')) return; for (const k of ['body', 'consequent', 'alternate', 'block', 'cases']) go(n[k]) }; go(b.body); return all.slice(-1) }
export const tag = n => { const x = n.openingElement.name; return x.type === 'JSXIdentifier' ? x.name : x.type === 'JSXMemberExpression' ? `${x.object.name}.${x.property.name}` : '' }
export const attr = (n, k) => { const a = n.openingElement.attributes.find(a => a.name?.name === k)?.value; return a?.type === 'StringLiteral' ? a.value : a?.expression?.type === 'StringLiteral' ? a.expression.value : '' }
export const kids = n => n.children.flatMap(c => c.type === 'JSXText' ? [] : jsx(c)), first = s => s[0] === s[0]?.toUpperCase() && /[a-z]/i.test(s[0] ?? '')

/** Conta cosa c'è dentro, seguendo anche i componenti. */
export function count(node, m, seen = new Set(), t = { testi: 0, immagini: 0, link: 0, elenchi: 0, animazioni: false }) {
  const go = n => {
    if (!n || typeof n !== 'object') return; if (Array.isArray(n)) return n.forEach(go)
    if (n.type === 'JSXText' && /\p{L}{2}/u.test(n.value)) t.testi++
    if (n.type === 'JSXElement') { const x = tag(n); if (/^(img|Image|picture|video)$/.test(x)) t.immagini++; else if (/^(a|Link)$/.test(x)) t.link++; else if (first(x)) { const c = target(m, x), key = c && `${c.m.file}#${x}`; if (c && !seen.has(key)) { seen.add(key); count(c.fn, c.m, seen, t) } } }
    if (n.type === 'CallExpression' && n.callee?.property?.name === 'map') t.elenchi++
    if (n.type === 'Identifier' && /^(gsap|useGSAP|ScrollTrigger|motion|animate)$/.test(n.name)) t.animazioni = true
    for (const k of Object.keys(n)) if (!/^(loc|start|end|extra|leadingComments|trailingComments|innerComments|tokens|errors)$/.test(k)) go(n[k])
  }
  go(node); return t
}
export const BLOCK = /^(section|header|footer|nav|aside|article)$/, WRAP = /^(main|div|body|html|Fragment|React\.Fragment)$/
/** Scende dai contenitori finché trova le sezioni vere: un <main> con dentro cinque pezzi sono cinque sezioni. */
export function split(nodes, m, deep = 0, wraps = []) {
  return nodes.flatMap(n => {
    const t = tag(n), inside = kids(n)
    if (deep < 6 && WRAP.test(t) && (inside.length > 1 || (inside.length === 1 && !n.children.some(c => c.type === 'JSXText' && c.value.trim())))) return split(inside, m, deep + 1, [...wraps, { n, m, tag: t }])
    if (deep < 6 && first(t)) {
      const c = target(m, t)
      // un componente che ne avvolge altri (Providers, SmoothScroll) non è una sezione, e uno che contiene più sezioni va diviso
      if (inside.length && !c) return split(inside, m, deep + 1, [...wraps, { n, m, tag: t, giro: true }])
      if (c) { const own = jsx(c.fn), sub = own.length === 1 && WRAP.test(tag(own[0])) ? kids(own[0]) : own, many = sub.filter(x => BLOCK.test(tag(x)) || (first(tag(x)) && jsx(target(c.m, tag(x))?.fn).some(y => BLOCK.test(tag(y))))); if (inside.length && !many.length) { const r = split(inside, m, deep + 1, [...wraps, { n, m, tag: t, giro: true }]); if (r.length && r.every(s => s.sciolto && !s.comp)) return [{ name: `<${t}> ${attr(n, 'id')}`.trim(), file: rel(m.file), line: n.loc.start.line, node: n, m, wraps }]; return r } if (many.length > 1) return split(sub, c.m, deep + 1, [...wraps, ...(own.length === 1 && WRAP.test(tag(own[0])) ? [{ n: own[0], m: c.m, tag: tag(own[0]) }] : [])]).map(s => ({ ...s, dentro: t })); return [{ name: t, file: rel(c.m.file), comp: `${c.m.file}#${t}`, line: c.fn.loc?.start.line, node: c.fn, m: c.m, call: n, from: m, wraps }] }
      return []
    }
    if (/^(script|style|link|noscript)$/i.test(t)) return []
    const label = attr(n, 'id') || attr(n, 'aria-label') || attr(n, 'className').split(/\s+/)[0] || t
    return [{ name: `<${t}> ${label === t ? '' : label}`.trim(), file: rel(m.file), line: n.loc.start.line, node: n, m, sciolto: !BLOCK.test(t), wraps }]
  })
}


/** Le pagine del sito (non quelle del CMS) e ciò che è condiviso da tutte. */
export function sitePages() {
  const pages = [], look = dir => { for (const e of readdirSync(dir, { withFileTypes: true })) { const f = join(dir, e.name); if (e.isDirectory()) { if (!/^(api|studio|cms-preview|uploads|node_modules|\..*)$/.test(e.name)) look(f) } else if (/^page\.[jt]sx?$/.test(e.name) && !/CmsPage|cms\/runtime/.test(readFileSync(f, 'utf8'))) pages.push(f) } }
  look(app)
  return { pages, shared: ['layout', 'template'].map(n => found(join(app, n))).filter(Boolean) }
}
export const routeOf = f => '/' + rel(dirname(f)).replace(/^(src\/)?app\/?/, '').split('/').filter(x => x && !/^[(@]/.test(x)).join('/')
/** Titolo, testo e griglia appoggiati direttamente alla pagina sono una sezione sola, a cui manca il contenitore. */
export const sectionsOf = m => split(jsx(m.main), m).reduce((l, s) => { const p = l.at(-1); if (p?.sciolto && s.sciolto && p.file === s.file && p.dentro === s.dentro) { p.node = [p.node, s.node].flat(); p.name = p.name.includes(' e altro') ? p.name : `${p.name} e altro` } else l.push(s); return l }, []).map((s, i, l) => ({ ...s, key: s.comp ? `${rel(s.comp.split('#')[0])}#${s.comp.split('#')[1]}` : `${s.file} ${s.name}${(n => n ? ` (${n + 1})` : '')(l.slice(0, i).filter(x => !x.comp && x.name === s.name && x.file === s.file).length)}` }))
