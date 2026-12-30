#!/usr/bin/env node
/** Porta nello studio le sezioni di un sito già fatto.
 *  npm run cms:importa               crea i blocchi e compone le pagine, senza toccare i tuoi file
 *  npm run cms:importa -- --attiva   le pagine passano al CMS; gli originali restano in blocks/importati/originali
 *  Di ogni sezione fa una copia in blocks/importati, con testi, link, immagini ed elenchi modificabili. */
import { createRequire } from 'node:module'
import { statSync, copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmdirSync, writeFileSync } from 'node:fs'
import { basename, dirname, join, relative, sep } from 'node:path'
import { nomi } from './lingua.mjs'
import { app, attr, count, cwd, first, found, jsx, mod, parseFile, parses, place, rel, routeOf, sectionsOf, sitePages, src, tag, target, unwrap } from './read.mjs'
import { cssStyle, griglia, siteStyle } from './stile.mjs'
import { titoli } from './titoli.mjs'
import { intero } from './intero.mjs'
import { senzaSeo } from './seo.mjs'
import { KINDS, SOCIAL, strayContacts } from '../core/contacts.ts'
import { applyOps, collectLinks, linkState, walk } from '../core/ops.ts'
import { problem } from '../core/check.ts'
import { PRIMITIVES } from '../core/blocks.ts'
import { folderAt } from '../core/folders.ts'
import { MODULES, shown } from '../core/modules.ts'

const DIR = join(src, 'blocks/importati'), ORIGIN = join(DIR, 'origine.json'), PAGES = join(DIR, 'pagine.json'), STYLE = join(DIR, 'stile.json'), SITE = join(cwd, 'content/site.json'), quiet = process.argv.includes('--json')
const read = f => { try { return JSON.parse(readFileSync(f, 'utf8')) } catch { return null } }
const posix = p => { const x = p.split(sep).join('/'); return x.startsWith('.') ? x : './' + x }
const kebab = s => s.replace(/([a-z\d])([A-Z])/g, '$1-$2').normalize('NFD').replace(/[^\w]+/g, '-').toLowerCase().replace(/^-+|-+$/g, '').replace(/^(\d)/, 's-$1')
const human = s => { const x = s.replace(/([a-z\d])([A-Z])/g, '$1 $2').replace(/[-_]+/g, ' ').trim().toLowerCase(); return x.charAt(0).toUpperCase() + x.slice(1) }
const WORDS = /[\p{L}\p{N}]/u, SKIP = /^(loc|start|end|extra|leadingComments|trailingComments|innerComments|tokens|errors)$/
const each = (n, fn, up = []) => { if (!n || typeof n !== 'object') return; if (Array.isArray(n)) return n.forEach(x => each(x, fn, up)); if (n.type && fn(n, up) === false) return; for (const k of Object.keys(n)) if (!SKIP.test(k)) each(n[k], fn, n.type ? [...up, n] : up) }
const PIXEL = 'data:image/gif;base64,R0lGODlhAQABAAAAACw='

/* ---------- valori scritti nel codice ---------- */
const flat = v => ['string', 'number', 'boolean'].includes(typeof v)
const NO = Symbol('no')
/** Dove si leggono le costanti: il file in cui siamo e i nomi che la funzione ridefinisce per conto suo. */
let scope = null
const within = (m, inner, f) => { const old = scope; if ((old?.deep ?? 0) > 12) return NO; scope = { m, inner, deep: (old?.deep ?? 0) + 1 }; try { return f() } finally { scope = old } }
/** La costante con quel nome, anche se arriva da un altro file del sito. */
function constNode(m, name) {
  if (m.raw.has(name)) return { node: m.raw.get(name), m }
  if (m.fns.has(name)) return null
  const t = target(m, name); if (!t?.fn) return null
  for (const [k, node] of t.m.raw) if (t.m.fns.get(k) === t.fn) return { node, m: t.m }
  return t.fn === t.m.main && /^(Object|Array)Expression$/.test(t.fn.type) ? { node: t.fn, m: t.m } : null
}
const bare = n => { while (n?.type?.startsWith('TS') || n?.type === 'ParenthesizedExpression' || n?.type === 'JSXExpressionContainer') n = n.expression; return n }
/** SITO.telefono: segue i nomi fino al valore scritto. */
function follow(n) {
  n = bare(n); if (!scope || !n) return null
  if (n.type === 'Identifier') return scope.inner.has(n.name) ? null : constNode(scope.m, n.name)
  if (n.type !== 'MemberExpression') return null
  const o = follow(n.object), key = n.computed ? (/^(String|Numeric)Literal$/.test(n.property.type) ? n.property.value : null) : n.property.name; if (!o || key === null) return null
  const b = bare(o.node); if (b.type === 'ArrayExpression' && typeof key === 'number' && b.elements[key]) return { node: b.elements[key], m: o.m }
  const p = b.type === 'ObjectExpression' && !b.properties.some(p => p.type !== 'ObjectProperty') && b.properties.find(p => (p.key.name ?? p.key.value) === key); return p ? { node: p.value, m: o.m } : null
}
/* foto importate dal codice: import foto from './foto.jpg' */
const PIC = /\.(png|jpe?g|webp|avif|gif|svg)$/i, pics = new Map()
const sizeOf = (() => { let f = null; try { f = createRequire(join(cwd, 'package.json'))('next/dist/compiled/image-size') } catch { /* senza misure la foto resta nel codice */ } return p => { try { const s = (f.imageSize ?? f.default ?? f)(readFileSync(p)); return s?.width && s.height ? { width: Math.round(s.width), height: Math.round(s.height) } : null } catch { return null } } })()
function picture(m, name) {
  const i = m.imports.get(name); if (!i || i.name !== 'default' || !PIC.test(i.from) || !/^(\.|@\/|~\/)/.test(i.from)) return null
  const file = place(m, i.from, existsSync), size = existsSync(file) && sizeOf(file); if (!size) return null
  const pub = join(cwd, 'public') + sep; if (file.startsWith(pub)) { const url = '/' + file.slice(pub.length).split(sep).join('/'); pics.set(url, { ...size }); return url }
  for (const [url, p] of pics) if (p.file === file) return url
  const [, stem, ext] = basename(file).match(/^(.*)(\.\w+)$/), same = f => existsSync(f) && !readFileSync(f).equals(readFileSync(file)); let n = 1, url
  do url = `/importate/${kebab(stem) || 'foto'}${n > 1 ? `-${n}` : ''}${ext.toLowerCase()}`; while ((pics.has(url) || same(join(cwd, 'public', url))) && ++n)
  pics.set(url, { ...size, file }); return url
}
/** Un valore letterale o una costante del sito, oppure NO. */
function lit(n) {
  if (!n) return NO; n = bare(n); if (!n) return NO
  if (scope && n.type === 'Identifier' && !scope.inner.has(n.name)) { const u = picture(scope.m, n.name); if (u) return u }
  if (scope && n.type === 'MemberExpression' && n.object.type === 'Identifier' && !n.computed && n.property.name === 'src' && !scope.inner.has(n.object.name)) { const u = picture(scope.m, n.object.name); if (u) return u }
  if (n.type === 'Identifier' || n.type === 'MemberExpression') { const c = follow(n); return c ? within(c.m, new Set(), () => lit(c.node)) : NO }
  if (n.type === 'TemplateLiteral' && n.expressions.length) { const l = n.expressions.map(lit); return l.every(flat) ? n.quasis.map((q, i) => q.value.cooked + (l[i] ?? '')).join('') : NO }
  if (n.type === 'BinaryExpression' && n.operator === '+') { const a = lit(n.left), b = lit(n.right); return flat(a) && flat(b) && (typeof a === 'string' || typeof b === 'string') ? `${a}${b}` : NO }
  if (n.type === 'CallExpression' && n.callee.type === 'MemberExpression' && !n.callee.computed && /^(replace|replaceAll|trim|toLowerCase|toUpperCase)$/.test(n.callee.property.name)) {
    const s = lit(n.callee.object), a = n.arguments.map(x => x.type === 'RegExpLiteral' ? new RegExp(x.pattern, x.flags) : lit(x)); if (typeof s !== 'string' || a.some(x => typeof x !== 'string' && !(x instanceof RegExp))) return NO; try { return s[n.callee.property.name](...a) } catch { return NO }
  }
  if (/^(String|Numeric|Boolean)Literal$/.test(n.type)) return n.value
  if (n.type === 'NullLiteral') return ''
  if (n.type === 'TemplateLiteral' && !n.expressions.length) return n.quasis[0].value.cooked
  if (n.type === 'UnaryExpression' && n.operator === '-' && n.argument.type === 'NumericLiteral') return -n.argument.value
  if (n.type === 'ArrayExpression') { const l = n.elements.map(lit); return l.includes(NO) ? NO : l }
  if (n.type === 'ObjectExpression') { const o = {}; for (const p of n.properties) { if (p.type !== 'ObjectProperty' || p.computed) return NO; const v = lit(p.value); if (v === NO) return NO; o[p.key.name ?? p.key.value] = v } return o }
  return NO
}
/** Il testo come lo mostra React: a capo e rientri del codice non contano. */
const jsxText = s => { const l = s.split(/\r?\n/); return l.map((x, i) => (i ? x.replace(/^[ \t]+/, '') : x)).map((x, i) => (i < l.length - 1 ? x.replace(/[ \t]+$/, '') : x)).filter(Boolean).join(' ') }

/* ---------- da sezione a blocco ---------- */
class Skip extends Error {}
const JSX_HELP = 'Nel codice contiene link o grassetti: se cambi il testo diventa semplice.'
/** I nomi usati come variabili, non le chiavi degli oggetti né i tipi. */
function refs(n) { const s = new Set(); each(n, (x, up) => { if (x.type.startsWith('TS') && !/^TS(As|Satisfies|NonNull)/.test(x.type)) return false; if (x.type !== 'Identifier') return; const p = up.at(-1); if (p?.type === 'MemberExpression' && p.property === x && !p.computed) return; if (p?.type === 'ObjectProperty' && p.key === x && !p.shorthand) return; s.add(x.name) }); return s }
const IMG = /^(img|Image)$/, LINK = /^(a|Link)$/, TEXTY = /^(children|.*(title|text|label|description|subtitle|heading|eyebrow|caption|quote|author|cta|copy|body|content|price|titolo|testo|etichetta|descrizione|sottotitolo|prezzo|autore|citazione))$/i
const BY_TAG = { h1: ['title', 'Titolo'], h2: ['title', 'Titolo'], h3: ['subtitle', 'Sottotitolo'], h4: ['subtitle', 'Sottotitolo'], p: ['text', 'Testo'], blockquote: ['quote', 'Citazione'], button: ['button', 'Pulsante'], a: ['link', 'Link'], Link: ['link', 'Link'], li: ['item', 'Voce'], span: ['label', 'Etichetta'], small: ['note', 'Nota'], strong: ['label', 'Etichetta'], label: ['label', 'Etichetta'] }
const NAMES = { 'aria-label': 'Descrizione per i lettori di schermo', links: 'Link', items: 'Voci', tags: 'Etichette', heading: 'Titolo', body: 'Testo', content: 'Testo', icon: 'Icona', avatar: 'Foto', logo: 'Logo', video: 'Video', cta: 'Pulsante', features: 'Caratteristiche', perks: 'Vantaggi', columns: 'Colonne', title: 'Titolo', titolo: 'Titolo', text: 'Testo', testo: 'Testo', description: 'Descrizione', desc: 'Descrizione', subtitle: 'Sottotitolo', label: 'Etichetta', name: 'Nome', nome: 'Nome', price: 'Prezzo', prezzo: 'Prezzo', image: 'Immagine', img: 'Immagine', src: 'Immagine', href: 'Link', link: 'Link', url: 'Link', year: 'Anno', date: 'Data', quote: 'Citazione', author: 'Autore', role: 'Ruolo', question: 'Domanda', answer: 'Risposta', q: 'Domanda', a: 'Risposta', category: 'Categoria', number: 'Numero', value: 'Valore', eyebrow: 'Occhiello', alt: 'Descrizione immagine' }

/** I nomi che una funzione crea da sé: parametri e variabili, anche nelle funzioni interne. */
function born(fn) { const s = new Set(), take = p => each(p, (x, up) => { if (x.type === 'Identifier' && !(up.at(-1)?.type === 'ObjectProperty' && up.at(-1).key === x && !up.at(-1).shorthand)) s.add(x.name) }); each(fn, n => { if (/Function/.test(n.type)) n.params.forEach(take); if (n.type === 'VariableDeclarator') take(n.id) }); return s }
function convert(sec, name, out) { return within(sec.m, born(sec.comp ? sec.node : sec.m.main), () => build(sec, name, out)) }
function build(sec, name, out) {
  const m = sec.m, inline = !sec.comp, fn = inline ? null : sec.node, text = m.text, edits = [], fields = {}, defaults = {}, left = []
  if (fn?.async) throw new Skip('legge dati sul server')
  const edit = (start, end, t) => edits.push({ start, end, t }), taken = new Set(), count = {}
  const locals = refs(inline ? sec.node : fn)
  const fresh = (b, label) => { const base = b.replace(/[^\w$]+(\w?)/g, (_, c) => c.toUpperCase()); let k = base, i = 1; while (taken.has(k) || (locals.has(k) && !props.has(k))) k = `${base}${++i}`; taken.add(k); count[label] = (count[label] ?? 0) + 1; return [k, count[label] > 1 ? `${label} ${count[label]}` : label] }
  const add = (base, label, field, value) => { const [k, l] = fresh(base, label); fields[k] = { ...field, label: l }; defaults[k] = value; return k }

  // props passate dalla pagina: <Hero title="…" items={servizi} />
  const props = new Map(), pat = fn?.params[0]?.type === 'AssignmentPattern' ? fn.params[0].left : fn?.params[0]
  const valueOf = (n, mm) => { const x = n?.type === 'JSXExpressionContainer' ? n.expression : n; return x ? within(mm, born(mm.main), () => lit(x)) : true }
  for (const a of sec.call?.openingElement.attributes ?? []) { if (a.type !== 'JSXAttribute') throw new Skip('riceve i dati dalla pagina'); const v = valueOf(a.value, sec.from); if (v === NO) throw new Skip(`riceve "${a.name.name}" dalla pagina`); props.set(a.name.name, v) }
  if (sec.call?.children.some(c => c.type !== 'JSXText' || c.value.trim())) throw new Skip('contiene altri elementi')
  if (pat && pat.type === 'Identifier') throw new Skip('usa le props tutte insieme')
  if (pat && pat.type !== 'ObjectPattern') throw new Skip('ha parametri particolari')
  const named = new Map((pat?.properties ?? []).filter(p => p.type === 'ObjectProperty').map(p => [p.key.name, (p.value.type === 'AssignmentPattern' ? p.value.left : p.value).name]))
  if (pat?.properties.some(p => p.type === 'RestElement')) throw new Skip('usa le props tutte insieme')
  for (const [k, p] of named) if (!props.has(k)) { const d = pat.properties.find(x => x.key?.name === k)?.value; if (d?.type === 'AssignmentPattern') { const v = lit(d.right); if (v !== NO) props.set(k, v) } }
  for (const k of props.keys()) if (named.get(k) && named.get(k) !== k) throw new Skip('rinomina le props')

  const field = (el, key) => { if (/^[a-z]/.test(tag(el)) || tag(el) === 'Link' || tag(el) === 'Image') { const o = el.openingElement; if (!o.attributes.some(a => a.name?.name === 'data-field')) edit(o.name.end, o.name.end, ` data-field=${key}`) } }
  const attrOf = (el, k) => el.openingElement.attributes.find(a => a.type === 'JSXAttribute' && a.name.name === k)
  const has = el => el.children.filter(c => !(c.type === 'JSXText' && !jsxText(c.value).trim()) && !(c.type === 'JSXExpressionContainer' && c.expression.type === 'JSXEmptyExpression'))
  const PLAIN = { strong: '**', b: '**', em: '*', i: '*' }
  /** Solo testo, a capo e grassetti semplici: diventa un campo unico. */
  const words = el => {
    let s = '', br = false
    for (const c of el.children) {
      if (c.type === 'JSXText') { const t = decode(jsxText(c.value)); s += t }
      else if (c.type === 'JSXExpressionContainer') { if (c.expression.type === 'JSXEmptyExpression') continue; const v = lit(c); if (typeof v !== 'string') return null; s += v }
      else if (c.type === 'JSXElement' && tag(c) === 'br' && !c.openingElement.attributes.length) { s = s.replace(/ +$/, '') + '\n'; br = true }
      else if (c.type === 'JSXElement' && PLAIN[tag(c)] && !c.openingElement.attributes.length) { const t = words(c); if (!t || t.br || /[*_[\]{}]/.test(t.s) || t.s !== t.s.trim()) return null; s += PLAIN[tag(c)] + t.s + PLAIN[tag(c)]; }
      else return null
    }
    return WORDS.test(s) ? { s: s.trim(), br } : null
  }
  const setText = (el, w, key) => {
    const s = el.children[0].start, e = el.children.at(-1).end; edit(s, e, `{${key}}`)
    if (w.br) { const st = attrOf(el, 'style'); if (!st) edit(el.openingElement.name.end, el.openingElement.name.end, " style={{ whiteSpace: 'pre-line' }}"); else if (st.value.expression?.type === 'ObjectExpression') edit(st.value.expression.start + 1, st.value.expression.start + 1, " whiteSpace: 'pre-line',") }
  }
  const link = (el, get, put) => {
    const a = attrOf(el, 'href'), v = a && get(a.value); if (typeof v !== 'string') return
    const blank = attr(el, 'target') === '_blank', k = put({ href: v || '#', ...(blank ? { newTab: true } : {}) }); edit(a.start, a.end, /^[a-z]|^Link$/.test(tag(el)) ? `{...${k}}` : `href={${k}?.href}`)
    if (blank) for (const n of ['target', 'rel']) { const x = attrOf(el, n); if (x) edit(x.start, x.end, '') }
  }
  /** Una foto importata porta con sé le misure: next/image le vuole scritte quando l'indirizzo è un testo. */
  const sizes = {}, sized = (el, l, k) => { const p = l.filter(u => pics.has(u)); if (tag(el) !== 'Image' || !p.length) return ''; const b = attrOf(el, 'placeholder'); if (b) edit(b.start, b.end, ''); if (attrOf(el, 'fill') || (attrOf(el, 'width') && attrOf(el, 'height'))) return ''; for (const u of p) { const { width, height } = pics.get(u); sizes[u] = { width, height } } return ` {...(misure[${k}?.src] ?? misure[${JSON.stringify(p[0])}])}` }
  const image = (el, l, k) => { const s = attrOf(el, 'src'), a = attrOf(el, 'alt'); edit(s.start, s.end, `src={${k}?.src || '${PIXEL}'}${sized(el, l, k)}`); if (a) edit(a.start, a.end, `alt={${k}?.alt ?? ''}`); else edit(s.end, s.end, ` alt={${k}?.alt ?? ''}`) }

  /* un elenco: array scritto nel codice e poi .map() */
  const choices = {}, extra = new Map()
  /** Se il codice usa l'elenco anche in altri modi (find, indice, stato), resta dov'è. */
  const alone = id => { let other = false; each(inline ? sec.node : fn.body, (n, up) => { if (n.type !== 'Identifier' || n.name !== id) return; const p = up.at(-1), g = up.at(-2); if (p?.type === 'VariableDeclarator' && p.id === n) return; if (p?.type === 'ObjectProperty' && p.key === n && !p.shorthand) return; if (p?.type === 'MemberExpression' && p.property === n && !p.computed) return; if (p?.type === 'MemberExpression' && p.object === n && (p.property.name === 'length' || (p.property.name === 'map' && g?.type === 'CallExpression'))) return; other = true }); return other }
  /** Le righe di un elenco. Icone ed elenchi di parole non sono testi: conv dice come riportarli indietro. */
  const wordsIn = x => { const t = []; each(x, n => { if (n.type === 'JSXElement' && /^(svg|style|script)$/.test(tag(n))) return false; if (n.type === 'JSXText') t.push(decode(jsxText(n.value))); else if (n.type === 'JSXExpressionContainer') { const v = lit(n); if (typeof v === 'string') t.push(v) } }); const w = t.join('').replace(/\s+/g, ' ').trim(); return WORDS.test(w) ? w : '' }
  const table = (node, mm, conv) => within(mm, mm === m ? scope.inner : new Set(), () => {
    const plain = lit(node), b = bare(node); if (b?.type !== 'ArrayExpression' || !b.elements.length || !b.elements.every(e => bare(e)?.type === 'ObjectExpression')) return plain
    // elenchi di parole: con una virgola dentro diventano elenchi veri, altrimenti un testo solo
    const rows = [], long = new Set(b.elements.flatMap(e => bare(e).properties.filter(p => p.type === 'ObjectProperty' && !p.computed).filter(p => { const v = lit(p.value); return Array.isArray(v) && v.some(w => typeof w !== 'string' || w.includes(',')) }).map(p => p.key.name ?? p.key.value)))
    for (const [i, e] of b.elements.entries()) { const r = {}; rows.push(r); for (const p of bare(e).properties) {
      if (p.type !== 'ObjectProperty' || p.computed) return NO; const k = p.key.name ?? p.key.value, v = lit(p.value), x = bare(p.value), pic = x.type === 'Identifier' && typeof v === 'string' && pics.has(v)
      if (Array.isArray(v) && !long.has(k)) { if (conv[k] && conv[k].is !== 'words') return NO; conv[k] = { is: 'words' }; r[k] = v.join(', '); continue }
      if (v !== NO && !pic) { r[k] = v; continue }
      const said = !pic && /^JSX(Element|Fragment)$/.test(x.type) ? wordsIn(x) : ''
      if (said) { if (conv[k] && conv[k].is !== 'jsx') return NO; const c = conv[k] ??= { is: 'jsx', code: {}, names: {}, nodes: [], m: mm }; c.code[said] = mm.text.slice(x.start, x.end); c.nodes.push(x); r[k] = said; continue }
      if (conv[k]?.is === 'jsx' || (!pic && x.type !== 'Identifier' && x.type !== 'JSXElement')) return NO; if (conv[k]?.is === 'words' || !/^[\w$]+$/.test(k)) return NO
      const c = conv[k] ??= { is: 'choice', code: {}, names: {}, nodes: [], m: mm }; if (pic) c.pic = true; const code = mm.text.slice(x.start, x.end); let n = x.type === 'Identifier' ? x.name : tag(x).replace(/\W/g, ''), j = 1; const n0 = n; while (c.code[n] !== undefined && c.code[n] !== code) n = `${n0}${++j}`
      c.code[n] = code; c.names[i] = n; c.nodes.push(x); r[k] = v === NO ? n : v
    } }
    return rows.some(r => Object.keys(conv).some(k => conv[k].is === 'words' && Array.isArray(r[k]))) ? NO : rows
  })
  /** Ciò che le icone usano deve arrivare anche nella copia. */
  const bringIn = conv => {
    for (const c of Object.values(conv)) if (c.is === 'choice' || c.is === 'jsx') for (const id of new Set(c.nodes.flatMap(x => { const l = []; each(x, (y, up) => { if (y.type === 'Identifier' || (y.type === 'JSXIdentifier' && !/^JSXAttribute$/.test(up.at(-1)?.type) && /^[A-Z]/.test(y.name))) l.push(y.name) }); return l }))) {
      if (c.m === m) { if (scope.inner.has(id)) return false; also.add(id); continue }
      const i = c.m.imports.get(id), at = i ? { from: i.from.startsWith('.') ? shift(join(dirname(c.m.file), i.from)) : i.from, name: i.name } : c.m.ast.body.some(n => n.type === 'ExportNamedDeclaration' && (n.declaration?.id?.name === id || n.declaration?.declarations?.some(v => v.id.name === id))) ? { from: shift(c.m.file), name: id } : null
      const here = m.imports.get(id); if (!at || at.name === '*') return false; if (here && here.from === at.from && here.name === at.name) { also.add(id); continue } if (here || m.fns.has(id) || scope.inner.has(id)) return false; extra.set(id, at)
    }
    return true
  }
  const also = new Set(), shift = f => { const r = relative(DIR, f).split(sep).join('/'); return r.startsWith('.') ? r : './' + r }
  const lists = new Map(), dynamic = []
  /** Lo sfondo scritto nelle classi di Tailwind o nello stile diventa un'immagine da scegliere. */
  const backdrop = n => {
    const st = attrOf(n, 'style'), cs = attr(n, 'className'), hit = [...cs.matchAll(/(^|\s)bg-\[url\((['"]?)([^'")\]]+)\2\)\]/g)]
    if (hit.length === 1 && !st && !/:bg-(\[url|none|gradient|linear)/.test(cs) && PICTURE.test(hit[0][3])) { const k = add('sfondo', 'Sfondo', { type: 'image' }, { src: hit[0][3], alt: '' }), a = attrOf(n, 'className'); edit(a.end, a.end, ` style={${k}?.src ? { backgroundImage: \`url("\${${k}.src}")\` } : undefined}`); return }
    const p = st && bare(st.value); if (p?.type !== 'ObjectExpression') return; const b = p.properties.find(x => x.type === 'ObjectProperty' && /^background(Image)?$/.test(x.key.name ?? x.key.value)); if (!b) return
    const v = lit(b.value), u = typeof v === 'string' ? v.match(/^([^]*?)url\((['"]?)([^'")]+)\2\)([^]*)$/) : null; if (!u || /url\(/.test(u[4]) || !PICTURE.test(u[3])) return
    const k = add('sfondo', 'Sfondo', { type: 'image' }, { src: u[3], alt: '' }); edit(b.value.start, b.value.end, `${JSON.stringify(u[1] + 'url("')} + (${k}?.src || '${PIXEL}') + ${JSON.stringify('")' + u[4])}`)
  }
  /** <video src> oppure <video><source src></video>, con la sua copertina. */
  const film = n => {
    const inside = n.children.filter(c => c.type === 'JSXElement' && tag(c) === 'source'), el = attrOf(n, 'src') ? n : inside.length === 1 ? inside[0] : null, s = el && attrOf(el, 'src'), v = s && lit(s.value), po = attrOf(n, 'poster'), pv = po && lit(po.value)
    if (typeof v === 'string' && FILM.test(v)) { const k = add('video', 'Video', { type: 'video' }, v); edit(s.start, s.end, `src={${k} || undefined}`); field(n, `"${k}"`); const ty = attrOf(el, 'type'); if (ty) edit(ty.start, ty.end, ''); if (el !== n) edit(n.openingElement.name.end, n.openingElement.name.end, ` key={${k}}`) } else if ((s || inside.length) && !deep) left.push('un video')
    if (typeof pv === 'string' && PICTURE.test(pv)) { const k = add('copertina', 'Copertina del video', { type: 'image' }, { src: pv, alt: '' }); edit(po.start, po.end, `poster={${k}?.src || undefined}`) }
  }
  const list = call => {
    const o = call.callee.object, cb = call.arguments[0]; if (!cb || !/Function/.test(cb.type) || cb.params.length > 2) return false
    let raw, base, own = null; const conv = {}
    if (o.type === 'Identifier') { if (alone(o.name)) return false; if (props.has(o.name) && (named.has(o.name) || !fn)) raw = props.get(o.name); else { const inFn = localConst(o.name); own = inFn; const c = inFn ? { node: inFn.init, m } : scope.inner.has(o.name) ? null : constNode(m, o.name); raw = c ? table(c.node, c.m, conv) : NO } base = o.name } else if (o.type === 'MemberExpression' && !o.computed) {
      // dati.servizi.map(…), con i dati in un file a parte
      const c = follow(o), said = text.slice(o.start, o.end), [a, z] = inline ? [[sec.node].flat()[0].start, [sec.node].flat().at(-1).end] : [fn.start, fn.end]; base = o.property.name; if (!c || taken.has(base) || locals.has(base) || lists.has(base) || text.slice(a, z).split(said).length !== 2) return false; raw = table(c.node, c.m, conv)
    } else if (o.type === 'ArrayExpression' || o.type.startsWith('TS')) { raw = table(o, m, conv); base = 'voci' } else return false
    if (!Array.isArray(raw) || !raw.length) return false
    const strings = raw.every(x => typeof x === 'string' || typeof x === 'number'), rows = strings ? raw.map(x => ({ testo: String(x) })) : raw
    if (!strings && !rows.every(r => r && typeof r === 'object' && !Array.isArray(r) && Object.values(r).every(flat))) return false; if (strings && Object.keys(conv).length) return false
    const p = cb.params[0]; if (!p) return false
    // la voce passata intera a un altro componente: lì dentro non si vede come la usa
    if (!strings && p.type === 'Identifier') { let whole = false; each(cb.body, (n, up) => { if (n.type === 'Identifier' && n.name === p.name && /^JSX(ExpressionContainer|SpreadAttribute)$/.test(up.at(-1)?.type)) whole = true }); if (whole) return false }
    const keys = [...new Set(rows.flatMap(r => Object.keys(r)))], used = new Map(), it = p.type === 'Identifier' ? p.name : null, bag = p.type === 'ObjectPattern' ? new Map(p.properties.filter(x => x.type === 'ObjectProperty').map(x => [(x.value.type === 'AssignmentPattern' ? x.value.left : x.value).name, x.key.name])) : null
    if (!it && (!bag || p.properties.some(x => x.type === 'RestElement'))) return false
    // it.titolo, { titolo }, oppure la voce stessa se è un elenco di parole
    const keyOf = n => { while (n?.type === 'JSXExpressionContainer' || n?.type?.startsWith('TS')) n = n.expression; if (strings) return n?.type === 'Identifier' && n.name === it ? 'testo' : null; if (it && n?.type === 'MemberExpression' && !n.computed && n.object.name === it && keys.includes(n.property.name)) return n.property.name; return bag && n?.type === 'Identifier' ? bag.get(n.name) ?? null : null }
    const done = new Set(), saved = edits.length, sub = {}, K = lists.get(base)?.key ?? null, listKey = K ?? base, idx = cb.params[1]?.type === 'Identifier' ? cb.params[1].name : 'indice'
    const ref = k => strings ? `${it}.testo` : it ? `${it}.${k}` : [...bag].find(([, v]) => v === k)[0], dataKey = k => `{\`${listKey}.\${${idx}}.${k}\`}`
    // prima si capisce a cosa serve ogni valore: immagine, link o testo
    each(cb.body, n => { if (n.type !== 'JSXElement') return; const t = tag(n), h = attrOf(n, 'href'), s = attrOf(n, 'src'); if (h && keyOf(h.value)) used.set(keyOf(h.value), 'link'); if (s && IMG.test(t) && keyOf(s.value)) used.set(keyOf(s.value), 'image') })
    if (!strings && keys.some(k => !used.has(k) && rows.every(r => typeof r[k] === 'string' && PICTURE.test(r[k])))) return false
    for (const [k, c] of Object.entries(conv)) if (c.pic && used.get(k) !== 'image') c.is = 'choice'; else if (c.pic) delete conv[k]
    if (Object.keys(conv).some(k => used.has(k)) || !bringIn(conv)) { edits.length = saved; return false }
    for (const [k, c] of Object.entries(conv)) if (c.is === 'choice') rows.forEach((r, i) => { r[k] = c.names[i] ?? '' })
    each(cb.body, n => {
      if (n.type !== 'JSXElement') return; const t = tag(n), h = attrOf(n, 'href'), s = attrOf(n, 'src'), hk = h && keyOf(h.value), sk = s && keyOf(s.value)
      if (hk) { edit(h.start, h.end, /^[a-z]|^Link$/.test(t) ? `{...${ref(hk)}}` : `href={${ref(hk)}?.href}`); done.add(h.value.expression ?? h.value) }
      if (sk && IMG.test(t)) { const a = attrOf(n, 'alt'), ak = a && keyOf(a.value), al = a ? lit(a.value) : ''; sub[sk] = r => (ak ? String(r[ak] ?? '') : typeof al === 'string' ? al : ''); image(n, rows.map(r => r[sk]), ref(sk)); field(n, dataKey(sk)); done.add(s.value.expression ?? s.value); if (ak && a.value.expression) done.add(a.value.expression) }
      const c = has(n); if (c.length === 1 && c[0].type === 'JSXExpressionContainer') { const k = keyOf(c[0]); if (k && conv[k]?.is === 'jsx') field(n, `{typeof ${ref(k)} === 'string' ? ${dataKey(k).slice(1, -1)} : undefined}`); if (k && !used.has(k) && !conv[k]) { used.set(k, 'text'); field(n, dataKey(k)) } }
    })
    // gli altri usi (key, classi, confronti) continuano a ricevere il valore semplice
    each(cb.body, (n, up) => { const k = keyOf(n); if (!k || done.has(n) || n.type === 'JSXExpressionContainer') return; const parent = up.at(-1); if (parent?.type === 'ObjectProperty' && parent.key === n && !parent.shorthand) return; if (parent?.type === 'MemberExpression' && parent.property === n && !parent.computed) return; const kind = used.get(k); if (kind === 'image') edit(n.end, n.end, '?.src'); else if (kind === 'link') edit(n.end, n.end, '?.href'); else if (strings) edit(n.end, n.end, '.testo'); return false })
    if (cb.params.length < 2) { const open = text.slice(cb.start, p.start).includes('('); edit(p.start, p.start, open ? '' : '('); edit(p.end, p.end, open ? `, ${idx}` : `, ${idx})`) }
    if (p.typeAnnotation) { edit(p.typeAnnotation.start, p.typeAnnotation.end, ': any') }
    const fs = {}, lab = {}; for (const k of keys) { const kind = used.get(k), v = rows.find(r => r[k] !== undefined)[k], L = NAMES[k] ?? human(k), l = (lab[L] = (lab[L] ?? 0) + 1) > 1 ? `${L} ${lab[L]}` : L; fs[k] = conv[k]?.is === 'choice' ? { type: 'select', label: /^icona?$/i.test(k) ? 'Icona' : l, options: Object.keys(conv[k].code).map(v => ({ value: v, label: human(v) })) } : conv[k]?.is === 'jsx' ? { type: 'textarea', label: l, help: JSX_HELP } : conv[k] ? { type: 'text', label: l, help: 'Separa le voci con una virgola.' } : kind === 'image' ? { type: 'image', label: l } : kind === 'link' ? { type: 'link', label: l } : typeof v === 'boolean' ? { type: 'boolean', label: l } : typeof v === 'number' ? { type: 'number', label: l } : { type: String(v).length > 60 || rows.some(r => String(r[k] ?? '').length > 60) ? 'textarea' : 'text', label: l } }
    const show = keys.find(k => /^(title|titolo|name|nome|label|question|q|testo)$/i.test(k)) ?? keys.find(k => fs[k].type === 'text')
    // icone e parole separate da virgole tornano come le aspetta il codice
    const back = Object.entries(conv).map(([k, c]) => c.is === 'choice' ? `${k}: scelte.${base}_${k}[v.${k}] ?? Object.values(scelte.${base}_${k})[0]` : c.is === 'jsx' ? `${k}: scelte.${base}_${k}[v.${k}] ?? v.${k}` : `${k}: String(v.${k} ?? '').split(',').map(s => s.trim()).filter(Boolean)`)
    for (const [k, c] of Object.entries(conv)) if (c.is === 'choice' || c.is === 'jsx') choices[`${base}_${k}`] = c.code
    edit(o.start, o.end, `((${base} ?? []) as any[])${back.length ? `.map(v => ({ ...v, ${back.join(', ')} }))` : ''}`)
    if (!K) {
      taken.add(base); const L = human(base), l = (count[L] = (count[L] ?? 0) + 1) > 1 ? `${L} ${count[L]}` : L
      fields[base] = { type: 'list', label: l, ...(show ? { itemLabel: show } : {}), fields: fs }
      defaults[base] = rows.map(r => Object.fromEntries(keys.map(k => [k, used.get(k) === 'image' ? { src: String(r[k] ?? ''), alt: sub[k]?.(r) ?? '' } : used.get(k) === 'link' ? { href: String(r[k] || '#') } : r[k] ?? ''])))
      lists.set(base, { key: base }); if (own) edit(own.decl.start, own.decl.end, '')
    } else if (JSON.stringify(Object.keys(fields[base].fields).map(k => fields[base].fields[k].type)) !== JSON.stringify(Object.values(fs).map(f => f.type))) { edits.length = saved; throw new Skip(`usa "${base}" in due modi diversi`) }
    return true
  }
  /* la forma generale: il codice della sezione resta com'è e riceve le voci nel formato che conosce. Vale per schede, caroselli, elenchi doppi e annidati */
  const shaped = new Map(), clickable = new Set(), PICTURE = /^(\/|https?:\/\/|\.\/)\S+\.(png|jpe?g|webp|avif|gif|svg)(\?\S*)?$/i, FILM = /^(\/|https?:\/\/)\S+\.(mp4|webm|mov)(\?\S*)?$/i, HREF = /^(https?:\/\/|\/(?!\/)|#|mailto:|tel:)\S*$/i, CLASSY = /(^|\s)-?((sm|md|lg|xl|hover|dark):|(bg|text|from|to|via|border|w|h|p[xytblr]?|m[xytblr]?|col-span|row-span|rotate|aspect)-)[\w[\]#./%-]+/
  const keysIn = fs => Object.entries(fs).flatMap(([k, f]) => f.type === 'list' ? keysIn(f.fields) : [k])
  /** Da righe del codice a campi: tipo, valori per lo studio e istruzioni per tornare indietro. null = qui non c'è niente da modificare a mano. */
  function formOf(rows, conv, codeOf, shows) {
    const keys = [...new Set(rows.flatMap(r => Object.keys(r)))], fs = {}, form = {}, opt = keys.filter(k => rows.some(r => r[k] === undefined)), vals = rows.map(() => ({})), lab = {}; let seen = 0
    for (const k of keys) {
      const L = NAMES[k] ?? human(k), label = (lab[L] = (lab[L] ?? 0) + 1) > 1 ? `${L} ${lab[L]}` : L, l = rows.map(r => r[k]).filter(v => v !== undefined && v !== ''), put = f => rows.forEach((r, i) => { vals[i][k] = f(r[k]) }), c = conv[k], text = l.every(v => typeof v === 'string')
      if (c?.is === 'choice') { form[k] = `{ pick: scelte.${codeOf(k)} }`; choices[codeOf(k)] = c.code; rows.forEach((r, i) => { vals[i][k] = c.names[i] ?? '' }); if (Object.keys(c.code).length > 1) fs[k] = { type: 'select', label, options: Object.keys(c.code).map(v => ({ value: v, label: human(v) })) }; continue }
      if (c?.is === 'jsx') { form[k] = `{ jsx: scelte.${codeOf(k)} }`; choices[codeOf(k)] = c.code; fs[k] = { type: 'textarea', label, help: JSX_HELP }; put(v => v ?? ''); seen++; continue }
      if (c?.is === 'words') { form[k] = `'words'`; put(v => v ?? ''); fs[k] = { type: 'text', label, help: 'Separa le voci con una virgola.' }; seen++; continue }
      if (l.length && l.every(Array.isArray)) {
        const inner = l.flat(); if (!inner.length) return null
        if (inner.every(x => typeof x === 'string')) { form[k] = `'texts'`; put(v => (v ?? []).map(testo => ({ testo }))); fs[k] = { type: 'list', label, itemLabel: 'testo', fields: { testo: { type: inner.some(x => x.length > 60) ? 'textarea' : 'text', label: 'Testo' } } }; seen++; continue }
        if (!inner.every(x => x && typeof x === 'object' && !Array.isArray(x))) return null
        const sub = formOf(inner, {}, () => '', shows); if (!sub) return null; let at = 0; put(v => (v ?? []).map(() => sub.vals[at++])); form[k] = `{ list: ${sub.code} }`; fs[k] = { type: 'list', label, ...(sub.show ? { itemLabel: sub.show } : {}), fields: sub.fs }; seen++; continue
      }
      if (!l.every(flat)) return null
      // classi e codici interni non sono contenuti: restano nelle voci, ma non nel pannello
      if (text && l.length && (/(class(name)?|gradient|variant)$/i.test(k) || l.every(v => CLASSY.test(v)))) { put(v => v ?? ''); continue }
      if (text && /^(id|key|slug|value|anchor)$/i.test(k) && l.length === rows.length && new Set(l).size === l.length && !shows.has(k)) { form[k] = `'id'`; put(v => v); continue }
      if (text && l.length && l.every(v => PICTURE.test(v))) { form[k] = `'image'`; const alt = keys.find(x => /^alt$/i.test(x)) ?? keys.find(x => /^(title|name|client|label)$/i.test(x)); rows.forEach((r, i) => { vals[i][k] = { src: r[k] ?? '', alt: String(r[alt] ?? '') } }); fs[k] = { type: 'image', label }; seen++; continue }
      if (text && l.length && l.every(v => FILM.test(v))) { put(v => v ?? ''); fs[k] = { type: 'video', label }; seen++; continue }
      if (text && l.length && l.every(v => HREF.test(v))) { form[k] = `'link'`; put(v => ({ href: v || '#' })); fs[k] = { type: 'link', label }; seen++; continue }
      if (text && l.length && l.every(v => /^#[\da-f]{3,8}$/i.test(v))) { put(v => v ?? ''); fs[k] = { type: 'color', label }; continue }
      put(v => v ?? (typeof l[0] === 'boolean' ? false : typeof l[0] === 'number' ? 0 : '')); const long = l.some(v => String(v).length > 60); if (text) seen++
      fs[k] = typeof l[0] === 'boolean' ? { type: 'boolean', label } : typeof l[0] === 'number' ? { type: 'number', label } : { type: long ? 'textarea' : 'text', label }
    }
    if (!seen) return null
    const show = keys.find(k => /^(title|titolo|name|nome|label|heading|question|q)$/i.test(k) && fs[k]) ?? keys.find(k => ['text', 'textarea'].includes(fs[k]?.type))
    return { fs, vals, show, opt, code: `{ ${Object.entries(form).map(([k, v]) => `${/^[\w$]+$/.test(k) ? k : JSON.stringify(k)}: ${v}`).join(', ')} }` }
  }
  /** Un nome di elenco usato nella sezione, comunque lo si usi. */
  function shape(id, needsText = false) {
    if (shaped.has(id)) return true; if (lists.has(id) || props.has(id) || taken.has(id)) return false
    const own = localConst(id), c = own ? { node: own.init, m } : scope.inner.has(id) ? null : constNode(m, id); if (!c || (fn && fn.body.type !== 'BlockStatement')) return false
    // se lo usa anche un'altra funzione del file, cambiarlo qui non basterebbe
    if (!own) for (const t of m.ast.body) { const d = /^Export(Named|Default)Declaration$/.test(t.type) ? t.declaration ?? t : t; if (t.type === 'ImportDeclaration' || d === fn || (d.type === 'VariableDeclaration' && d.declarations.some(v => v.id.name === id || v.init === fn || unwrap(v.init) === fn)) || (inline && d === m.main)) continue; if (/^(Function|Variable)Declaration$/.test(d.type) && refs(d).has(id)) return false }
    const conv = {}, raw = table(c.node, c.m, conv); if (!Array.isArray(raw) || !raw.length || raw.length > 200) return false
    const use = inline ? sec.node : fn.body, L = NAMES[id] ?? human(id); let first = false
    each(use, n => { if (n.type === 'MemberExpression' && n.computed && n.object.type === 'Identifier' && n.object.name === id) first = true })
    const named1 = () => (count[L] = (count[L] ?? 0) + 1) > 1 ? `${L} ${count[L]}` : L
    if (raw.every(x => typeof x === 'string')) {
      if (needsText || !raw.some(x => WORDS.test(x)) || raw.every(x => CLASSY.test(x) || PICTURE.test(x) || FILM.test(x))) return false
      fields[id] = { type: 'list', label: named1(), itemLabel: 'testo', fields: { testo: { type: raw.some(x => x.length > 60) ? 'textarea' : 'text', label: 'Testo' } } }
      defaults[id] = raw.map(testo => ({ testo })); shaped.set(id, `cmsVoci(${id}Voci, 'texts', '${id}', ${first ? 1 : 0})`)
      // [...MARCHI, ...MARCHI].map((m, i) => <span>{m}</span>): il giro doppio punta alla stessa voce
      each(use, n => { if (n.type !== 'CallExpression' || n.callee?.property?.name !== 'map') return; let o = bare(n.callee.object); const own = o.type === 'Identifier' && o.name !== id && localConst(o.name); if (own) o = bare(own.init); const only = (o.type === 'Identifier' && o.name === id) || (o.type === 'ArrayExpression' && o.elements.length && o.elements.every(e => e?.type === 'SpreadElement' && e.argument.name === id)), cb = n.arguments[0]; if (!only || cb?.params?.[1]?.type !== 'Identifier' || cb.params[0].type !== 'Identifier') return
        each(cb.body, x => { if (x.type === 'JSXElement') { const k = has(x); if (k.length === 1 && k[0].type === 'JSXExpressionContainer' && k[0].expression.name === cb.params[0].name) field(x, `{\`${id}.\${${cb.params[1].name} % ${id}.length}.testo\`}`) } }) })
    } else {
      if (!raw.every(r => r && typeof r === 'object' && !Array.isArray(r)) || !bringIn(conv)) return false
      const shows = new Set(); each(m.ast.body, (n, up) => { if (n.type === 'JSXExpressionContainer' && /^JSX(Element|Fragment)$/.test(up.at(-1)?.type) && n.expression.type === 'MemberExpression' && !n.expression.computed) shows.add(n.expression.property.name) })
      const f = formOf(raw, conv, k => `${id}_${k}`, shows); if (!f) return false
      fields[id] = { type: 'list', label: named1(), ...(f.show ? { itemLabel: f.show } : {}), fields: f.fs }; defaults[id] = f.vals
      shaped.set(id, `cmsVoci(${id}Voci, ${f.code}, '${id}', ${first ? 1 : 0}${f.opt.length ? `, ${JSON.stringify(f.opt)}` : ''})`)
      for (const k of keysIn(f.fs)) clickable.add(k)
    }
    taken.add(id); lists.set(id, { key: id }); if (own) edit(own.decl.start, own.decl.end, `const ${id} = ${shaped.get(id)}`)
    return true
  }
  /** Un testo o una foto letti da una voce si cambiano cliccandoli, anche dentro un componente dello stesso file. */
  let marked = false
  const mark = () => { if (clickable.size) for (const t of m.ast.body) if (t.type !== 'ImportDeclaration') each(t, n => {
    if (n.type !== 'JSXElement') return; const get = v => { const e = v ? bare(v) : null; const o = e?.type === 'MemberExpression' && !e.computed && clickable.has(e.property.name) ? bare(e.object) : null; return o && (o.type === 'Identifier' || (o.type === 'MemberExpression' && bare(o.object).type === 'Identifier')) ? [m.text.slice(e.object.start, e.object.end), e.property.name] : null }
    const k = has(n), hit = (IMG.test(tag(n)) && get(attrOf(n, 'src')?.value)) || (k.length === 1 && k[0].type === 'JSXExpressionContainer' && get(k[0])); if (!hit || edits.some(e => e.start === n.openingElement.name.end && e.t.startsWith(' data-field'))) return
    field(n, `{cmsCampo(${hit[0]}, '${hit[1]}')}`); marked = true }) }
  const body = fn?.body?.type === 'BlockStatement' ? fn.body.body : []
  const localConst = id => { for (const d of body) if (d.type === 'VariableDeclaration') for (const v of d.declarations) if (v.id.name === id) return d.declarations.length === 1 ? { decl: d, init: v.init } : null; return null }

  let deep = 0
  const visit = n => {
    if (!n || typeof n !== 'object') return; if (Array.isArray(n)) return n.forEach(visit)
    if (n.type === 'CallExpression' && n.callee?.type === 'MemberExpression' && n.callee.property.name === 'map') { 
      const cb = n.arguments[0], o = bare(n.callee.object), draws = /"JSX(Element|Fragment)"/.test(JSON.stringify(cb ?? {}, (k, v) => SKIP.test(k) ? undefined : v)), go = () => { if (cb?.body) { deep++; visit(cb.body); deep-- } }
      if (list(n)) return go(); if (!draws) return
      // Array.from({ length: 2 }).map(…): ripete soltanto, il contenuto è dentro
      if ((o.type === 'ArrayExpression' && o.elements.every(e => e?.type === 'NumericLiteral' || (e?.type === 'SpreadElement' && /^(Call|New)Expression$/.test(e.argument.type) && e.argument.callee.name === 'Array'))) || (o.type === 'CallExpression' && o.callee.object?.name === 'Array')) return go()
      // const giro = [...MARCHI, ...MARCHI]: conta l'elenco da cui nasce
      const from = (x, far = 0) => [...refs(x)].flatMap(id => { const own = localConst(id); if (own && far < 3 && lit(own.init) === NO && !(bare(own.init)?.type === 'ArrayExpression' && bare(own.init).elements.every(e => bare(e)?.type === 'ObjectExpression'))) return from(own.init, far + 1); return own || constNode(m, id) ? [id] : [] })
      const ids = [...new Set(from(o))]; if (ids.length && ids.map(id => shape(id)).every(Boolean)) return go()
      if (!deep) left.push('un elenco'); return go() }
    if (n.type === 'JSXElement') {
      const t = tag(n), host = /^[a-z]/.test(t)
      if (/^(svg|style|script|noscript|iframe|canvas)$/.test(t)) return
      if (IMG.test(t)) { const s = attrOf(n, 'src'), id = s && bare(s.value)?.type === 'Identifier' ? bare(s.value).name : null
        if (id && named.has(id) && typeof props.get(id) === 'string' && props.get(id)) { let uses = 0; each(fn.body, x => { if (x.type === 'Identifier' && x.name === id) uses++ }); if (uses === 1) { const a = attrOf(n, 'alt'), al = a ? lit(a.value) : ''; taken.add(id); fields[id] = { type: 'image', label: NAMES[id] ?? human(id) }; defaults[id] = { src: props.get(id), alt: typeof al === 'string' ? al : '' }; image(n, [props.get(id)], id); field(n, `"${id}"`); return } if (pics.has(props.get(id))) throw new Skip(`usa la foto "${id}" in più punti`) }
        const v = s && lit(s.value); if (typeof v === 'string' && v && !v.startsWith('data:')) { const a = attrOf(n, 'alt'), al = a ? lit(a.value) : '', k = add('image', 'Immagine', { type: 'image' }, { src: v, alt: typeof al === 'string' ? al : '' }); image(n, [v], k); field(n, `"${k}"`) } else if (s && !deep) dynamic.push(bare(s.value)); return }
      if (t === 'video') return film(n)
      if (host) backdrop(n)
      const w = words(n), c = has(n), [base, label] = /eyebrow|kicker|overline|occhiello/i.test(attr(n, 'className')) ? ['eyebrow', 'Occhiello'] : BY_TAG[t] ?? ['text', 'Testo']
      let key = null
      if (w) { const long = w.s.length > 60 || w.br || /^(p|blockquote)$/.test(t); key = add(LINK.test(t) ? 'label' : base, LINK.test(t) ? 'Testo del link' : label, { type: long || /^h\d$/.test(t) ? 'textarea' : 'text', ...(long || /^h\d$/.test(t) ? { rich: true } : {}) }, w.s); setText(n, w, key); field(n, `"${key}"`) }
      else if (c.length === 1 && c[0].type === 'JSXExpressionContainer' && c[0].expression.type === 'Identifier' && typeof props.get(c[0].expression.name) === 'string') { key = c[0].expression.name; if (!fields[key]) { taken.add(key); const v = props.get(key); fields[key] = { type: v.length > 60 ? 'textarea' : 'text', label: NAMES[key] ?? human(key), ...(v.length > 60 ? { rich: true } : {}) }; defaults[key] = v } field(n, `"${key}"`) }
      link(n, v => v && lit(v), v => add(key && LINK.test(t) ? `${key}Link` : 'href', key ? `Destinazione di "${w?.s.slice(0, 24) ?? key}"` : 'Link', { type: 'link' }, v))
      if (!host && t !== 'Link') for (const a of n.openingElement.attributes) if (a.type === 'JSXAttribute' && TEXTY.test(a.name.name)) { const v = lit(a.value); if (typeof v === 'string' && WORDS.test(v)) { const k = add(a.name.name, NAMES[a.name.name] ?? human(a.name.name), { type: v.length > 60 ? 'textarea' : 'text' }, v); edit(a.start, a.end, `${a.name.name}={${k}}`) } }
      if (key && w) return
      // testo accanto ad altri elementi: si cambia dal pannello
      for (const x of n.children) if (x.type === 'JSXText') { const s = decode(jsxText(x.value)); if (/\p{L}{2}|\p{N}/u.test(s)) { const k = add('text', 'Testo', { type: s.length > 60 ? 'textarea' : 'text' }, s.trim()); edit(x.start, x.end, `${/^\s/.test(s) ? "{' '}" : ''}{${k}}${/\s$/.test(s) ? "{' '}" : ''}`) } } else visit(x)
      for (const a of n.openingElement.attributes) if (a.value?.type === 'JSXExpressionContainer') visit(a.value.expression)
      return
    }
    for (const k of Object.keys(n)) if (!SKIP.test(k)) visit(n[k])
  }

  visit(inline ? sec.node : fn.body)
  // SLIDES[attiva].titolo: elenchi letti senza .map()
  for (const id of refs(inline ? sec.node : fn.body)) if (!lists.has(id) && !props.has(id)) { const c = localConst(id) || scope.inner.has(id) ? null : constNode(m, id), a = c && bare(c.node); if (a?.type === 'ArrayExpression' && a.elements.length && a.elements.every(e => bare(e)?.type === 'ObjectExpression')) shape(id, true) }
  mark(); if (dynamic.some(d => !(d?.type === 'MemberExpression' && clickable.has(d.property?.name)))) left.push("un'immagine")
  const uses = [...(shaped.size ? ['voci as cmsVoci'] : []), ...(marked ? ['campo as cmsCampo'] : [])]
  // le altre props restano tali e quali, col valore che la pagina passava
  const baked = new Map() // onDark e simili: il CMS non accetta nomi da evento, il valore resta scritto nella copia
  for (const [k, v] of props) if (!fields[k]) { if (/^on[A-Z]/.test(k) && flat(v)) { baked.set(k, `${k} = ${JSON.stringify(v)}`); continue } if (flat(v)) { fields[k] = typeof v === 'boolean' ? { type: 'boolean', label: human(k) } : typeof v === 'number' ? { type: 'number', label: human(k) } : { type: 'text', label: NAMES[k] ?? human(k) }; defaults[k] = v } else throw new Skip(`riceve "${k}" dalla pagina`) }
  if (!Object.keys(fields).length) throw new Skip('non ha testi, link o immagini scritti nel codice')

  /* animazioni ferme nel canvas */
  let editing = false
  if (body.length) each(fn.body, n => { if (n.type !== 'CallExpression' || !/^(useEffect|useLayoutEffect|useGSAP|useIsomorphicLayoutEffect)$/.test(n.callee.name ?? '')) return; const cb = n.arguments[0]; if (cb?.body?.type !== 'BlockStatement' || !/gsap|ScrollTrigger|SplitText|animate\(|Lenis|IntersectionObserver/.test(text.slice(cb.start, cb.end))) return; edit(cb.body.start + 1, cb.body.start + 1, ' if (inStudio) return;'); editing = true })

  /* firma e file */
  const keys = Object.keys(fields), as = k => shaped.has(k) ? `${k}: ${k}Voci` : k
  if (fn) {
    if (pat) { const old = pat.properties.map(p => baked.get(p.key?.name) ?? text.slice(p.start, p.end)).filter((_, i) => !keys.includes(pat.properties[i].key.name) || pat.properties[i].value.type === 'AssignmentPattern'); const names = [...old, ...keys.filter(k => !named.has(k) || !old.some(o => o.startsWith(k))).map(as)]; edit(fn.params[0].start, fn.params[0].end, `{ ${names.join(', ')} }: any`) }
    else { const from = fn.type === 'FunctionDeclaration' || fn.type === 'FunctionExpression' ? (fn.id?.end ?? fn.start) : fn.start, i = text.indexOf('()', from); if (i < 0 || i > fn.body.start) throw new Skip('ha una firma particolare'); edit(i, i + 2, `({ ${keys.map(as).join(', ')} }: any)`) }
    const top = [...shaped].filter(([id]) => !localConst(id)).map(([id, c]) => `\n  const ${id} = ${c}`).join(''); if (top) edit(fn.body.start + 1, fn.body.start + 1, top + '\n')
    if (editing) edit(fn.body.start + 1, fn.body.start + 1, '\n  const inStudio = useEditing()')
  }
  const apply = (a, b) => { let s = '', at = a; const l = edits.map((e, i) => ({ ...e, i })).filter(e => e.start >= a && e.end <= b).sort((x, y) => x.start - y.start || (x.end === x.start) - (y.end === y.start) || x.i - y.i); for (const e of l) { if (e.start < at) continue; s += text.slice(at, e.start) + e.t; at = e.end } return s + text.slice(at, b) }
  // solo ciò che la sezione usa davvero, non tutta la pagina da cui viene
  const need = new Set(also), names = n => { const s = new Set(); each(n, x => { if (x.type === 'Identifier' || x.type === 'JSXIdentifier') s.add(x.name) }); return s }, tops = m.ast.body.filter(n => n.type !== 'ImportDeclaration').map(n => { const d = /^Export(Named|Default)Declaration$/.test(n.type) ? n.declaration ?? n : n; return { n, d, defs: d.type === 'VariableDeclaration' ? d.declarations.map(v => v.id.name) : d.id ? [d.id.name] : [] } })
  const main = fn && tops.find(t => t.d === fn || (t.d.type === 'VariableDeclaration' && t.d.declarations.some(v => v.init === fn || unwrap(v.init) === fn))), queue = [inline ? sec.node : main?.d ?? fn], keep = new Set(main ? [main] : [])
  while (queue.length) for (const id of names(queue.pop())) { if (need.has(id) || lists.has(id)) continue; need.add(id); const t = tops.find(t => t.defs.includes(id)); if (t && !keep.has(t) && !(lists.has(id))) { keep.add(t); queue.push(t.d) } }
  if (inline) { const known = new Set([...tops.flatMap(t => t.defs), ...m.imports.keys()]), pageFn = m.main, inner = new Set(); each(pageFn?.body, x => { if (x.type === 'VariableDeclarator') (x.id.type === 'Identifier' ? [x.id.name] : [...names(x.id)]).forEach(i => inner.add(i)) }); for (const p of pageFn?.params ?? []) names(p).forEach(i => inner.add(i)); const jsxNames = names(sec.node); for (const i of inner) if (jsxNames.has(i) && !known.has(i) && !lists.has(i)) throw new Skip(`usa "${i}", calcolato nella pagina`) }
  // gsap.registerPlugin(ScrollTrigger) e simili: senza, le animazioni della copia non partono
  const mine = main ? main.defs : []; for (const t of tops) if (!t.defs.length && /^(Expression|If)Statement$/.test(t.d.type)) { const l = names(t.d); if (![...l].some(i => need.has(i)) || mine.some(i => l.has(i))) continue; keep.add(t); queue.push(t.d); while (queue.length) for (const id of names(queue.pop())) { if (need.has(id)) continue; need.add(id); const o = tops.find(o => o.defs.includes(id)); if (o && !keep.has(o)) { keep.add(o); queue.push(o.d) } } }
  const imports = m.ast.body.filter(n => n.type === 'ImportDeclaration' && (!n.specifiers.length || n.specifiers.some(s => need.has(s.local.name)))).map(n => { const v = n.source.value; if (/^(server-only|fs|node:|next\/headers)/.test(v)) throw new Skip('usa codice che gira solo sul server'); return text.slice(n.start, n.source.start) + `'${v.startsWith('.') ? shift(join(dirname(m.file), v)) : v}'` + text.slice(n.source.end, n.end) })
  for (const n of tops) if (keep.has(n)) each(n.d, x => { if (x.type === 'ImportExpression' || (x.type === 'CallExpression' && x.callee.type === 'Import')) { const a = x.source ?? x.arguments[0]; if (a?.value?.startsWith?.('.')) edit(a.start, a.end, `'${shift(join(dirname(m.file), a.value))}'`) } })
  const parts = tops.filter(t => keep.has(t)).map(t => { const s = apply(t.d.start, t.d.end); return t === main ? (t.d.type === 'VariableDeclaration' ? `const ${name} = ${apply(t.d.declarations.find(v => v.init === fn || unwrap(v.init) === fn).init.start, t.d.end)}` : t.d.type === 'FunctionDeclaration' ? s.replace(/^(async\s+)?function\s*[\w$]*/, `function ${name}`) : `const ${name} = ${s}`) : s })
  if (inline) { const l = [sec.node].flat(), s = l.map(n => apply(n.start, n.end)).join('\n    '); parts.push(`function ${name}({ ${keys.map(as).join(', ')} }: any) {\n${[...shaped].map(([id, c]) => `  const ${id} = ${c}\n`).join('')}  return <>\n    ${s}\n  </>\n}`) }
  else if (!main) throw new Skip('non riesco a isolarla dal suo file')
  // le icone da scegliere, le misure delle foto, e via gli import rimasti senza lavoro
  const picked = Object.entries(choices).map(([k, c]) => `  ${k}: { ${Object.entries(c).map(([n, code]) => n === code ? n : `${/^[\w$]+$/.test(n) ? n : JSON.stringify(n)}: ${code}`).join(', ')} },`); if (picked.length) parts.unshift(`const scelte: Record<string, Record<string, any>> = {\n${picked.join('\n')}\n}`)
  if (Object.keys(sizes).length) parts.unshift(`const misure: Record<string, { width: number; height: number }> = ${JSON.stringify(sizes)}`)
  const code = parts.join('\n'), serve = imports.filter(s => { const l = s.match(/^import\s+(?:type\s+)?([^]*?)\s+from\s/)?.[1]; return !l || l.replace(/\b[\w$]+\s+as\s+/g, '').match(/[\w$]+/g)?.some(i => i !== 'type' && new RegExp(`(?<![\\w$]|(?<!\\.\\.)\\.)${i.replace(/\$/g, '\\$')}(?![\\w$])`).test(code)) })
  for (const [id, { from, name: n }] of extra) serve.push(n === 'default' ? `import ${id} from '${from}'` : `import { ${n === id ? id : `${n} as ${id}`} } from '${from}'`)
  imports.splice(0, imports.length, ...serve); out.pics = Object.values(defaults).flatMap(v => Array.isArray(v) ? v.flatMap(r => Object.values(r)) : [v]).map(v => v?.src).filter(u => pics.get(u)?.file)
  const client = m.ast.directives?.some(d => d.value.value === 'use client') || /^\s*['"]use client['"]/.test(text)
  // i tipi li ha già controllati l'originale: qui le props arrivano dallo studio
  out.code = `/* eslint-disable */
// @ts-nocheck
${client ? "'use client'\n" : ''}// Copia modificabile dallo studio di ${rel(m.file)}. L'originale non è stato toccato.\n${editing ? `import { useEditing } from '${posix(relative(DIR, join(src, 'cms/runtime/editing.tsx')))}'\n` : ''}${uses.length ? `import { ${uses.join(', ')} } from '${posix(relative(DIR, join(src, 'cms/runtime/voci.ts')))}'\n` : ''}${imports.join('\n')}${imports.length ? '\n' : ''}\n${parts.join('\n\n')}\n\nexport { ${name} }\n`
  // una sezione che il CMS non accetterebbe non deve fermare tutte le altre
  const no = problem({ ...site, components: [], pages: [{ id: 'prova', title: 'Prova', slug: '/', seo: {}, root: { id: 'r', type: 'stack', props: { tag: 'main', anchor: '' }, children: [{ id: 'x', type: 'prova', props: defaults }] } }] }); if (no) throw new Skip(no.replace(/^\w+: /, '').replace(/\.$/, ''))
  // una copia che non si legge bloccherebbe tutto il sito: meglio lasciare la sezione dov'è
  const bad = parses(out.code); if (bad && process.env.CMS_DEBUG) console.error(out.code); if (bad) throw new Skip(`la copia non si compila (${bad})`)
  // un nome usato ma rimasto fuori dalla copia romperebbe la pagina solo una volta online
  const ast = parseFile(out.code), told = new Set(ast.body.filter(n => n.type === 'ImportDeclaration').flatMap(n => n.specifiers.map(s => s.local.name))); for (const n of ast.body) if (n.type !== 'ImportDeclaration') { const d = n.declaration ?? n; if (d.id) told.add(d.id.name); for (const v of d.declarations ?? []) names(v.id).forEach(i => told.add(i)) } born(ast.body).forEach(i => told.add(i))
  const said = refs(ast.body); each(ast.body, (n, up) => { if (n.type === 'JSXIdentifier' && /^[A-Z]/.test(n.name) && /^JSX(Opening|Member)/.test(up.at(-1)?.type) && up.at(-1).property !== n) said.add(n.name) })
  for (const i of said) if (!told.has(i) && (m.imports.has(i) || m.fns.has(i))) throw new Skip(`nella copia mancherebbe "${i}"`)
  Object.assign(out, { fields, defaults, left, fisso: [...baked.values()].join() })
}
const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: '\u00a0', rsquo: '’', lsquo: '‘', ldquo: '“', rdquo: '”', mdash: '—', ndash: '–', hellip: '…', copy: '©', euro: '€', middot: '·', egrave: 'è', agrave: 'à', ograve: 'ò', ugrave: 'ù', igrave: 'ì', eacute: 'é', rarr: '→', larr: '←', times: '×', reg: '®', trade: '™' }
// il parser ha già sciolto le entità nei testi: resta solo il caso in cui non le conosce
function decode(s) { return s.replace(/&(?:#(\d+)|#x([\da-f]+)|(\w+));/gi, (m, d, h, n) => d ? String.fromCodePoint(+d) : h ? String.fromCodePoint(parseInt(h, 16)) : ENT[n] ?? m) }

/* ---------- pagine ---------- */
const site = read(SITE); if (!site) { console.error('Manca content/site.json: prima installa il CMS con install.mjs.'); process.exit(2) }
const { pages, shared } = sitePages(); pages.sort((a, b) => routeOf(a) < routeOf(b) ? -1 : 1)
const origin = read(ORIGIN) ?? {}, defs = read(join(DIR, 'campi.json')) ?? {}, files = new Set(existsSync(DIR) ? readdirSync(DIR).map(f => f.replace(/\.tsx$/, '')) : [])
const uid = () => 'i' + Math.random().toString(36).slice(2, 9), meta = m => within(m, new Set(), () => { const n = m.fns.get('metadata'), out = {}; for (const p of n?.properties ?? []) { const k = p.key?.name; if (k === 'title') { const v = lit(p.value); if (typeof v === 'string') out.title = v; else if (v !== NO && v) { out.title = v.absolute ?? v.default; out.template = v.template } } if (k === 'description') { const v = lit(p.value); if (typeof v === 'string') out.description = v } } return out })
const style = n => { const a = n.openingElement.attributes.find(a => a.name?.name === 'style'), v = a && lit(a.value); return v && v !== NO ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k.replace(/[A-Z]/g, c => '-' + c.toLowerCase()), typeof x === 'number' && !/^(opacity|zIndex|flex|flexGrow|flexShrink|order|lineHeight|fontWeight)$/.test(k) ? `${x}px` : String(x)])) : null }

if (process.argv.includes('--attiva')) { activate(); process.exit() }
if (process.argv.includes('--titoli')) { soloTitoli(); process.exit() }
const lay = shared.map(f => meta(mod(f))).find(x => x.title || x.description)
// i nomi degli elementi base e dei blocchi che hai già scritto tu
const busy = new Set([...PRIMITIVES.map(b => b.type), ...['index.ts', 'index.tsx'].flatMap(f => { try { return [...readFileSync(join(src, 'blocks', f), 'utf8').matchAll(/type:\s*['"]([\w-]+)['"]/g)].map(m => m[1]) } catch { return [] } })])
const report = [], fresh = [], done = read(PAGES) ?? {}, layoutMain = shared.some(f => /<main[\s>]/.test(readFileSync(f, 'utf8')))
/* due modi. A sezioni: ogni pezzo della pagina diventa un blocco a sé. Intero: quando i pezzi non si possono staccare (stato condiviso, dati in altri file,
   componenti dentro componenti) arriva tutto l'albero dei componenti. Basta una pagina che lo richiede, perché le copie devono essere le stesse ovunque */
const manca = s => { try { const o = {}; convert(s, 'X', o); if (o.left.length) return true } catch { return true } let inner = false; each(s.node, n => { if (n.type !== 'JSXElement' || !first(tag(n))) return; const c = target(s.m, tag(n)), t = c && count(c.fn, c.m); if (t && t.testi + t.immagini + t.link) inner = true }); return inner }
const tutto = !process.argv.includes('--a-sezioni') && !Object.keys(origin).length && (process.argv.includes('--intero') || pages.some(f => routeOf(f).includes('[') || sectionsOf(mod(f)).some(manca)) || shared.some(f => sectionsOf(mod(f)).some(s => s.comp && manca(s))))
const inteso = tutto ? await intero({ pages, shared, site, DIR, human, kebab, uid, busy, report, defs, origin, done, fresh }) : null
if (!tutto) for (const f of pages) {
  const route = routeOf(f), row = { pagina: route, file: rel(f), fatte: [], saltate: [], avvisi: [] }; report.push(row)
  // entrata intera la volta prima: rifarla a sezioni la romperebbe
  if (done[route]?.intero) { row.avvisi.push('è già nello studio'); continue }
  if (route.includes('[')) { row.avvisi.push('ha un indirizzo variabile: meglio una collezione, la prepara /patchwork'); continue }
  const m = mod(f), list = sectionsOf(m).filter(s => { const t = JSON.stringify(s.node ?? '', (k, v) => SKIP.test(k) ? undefined : v); return /JSXText|JSXElement/.test(t) }), nodes = [], miss = []; done[route] = { mancano: miss }
  if (m.main?.async) row.avvisi.push('legge dati sul server')
  row.moduli = list.flatMap(s => formsIn(s).map(x => ({ ...x, sezione: labelOf(s) })))
  for (const s of list) bring(s, row, nodes, miss)
  /* i contenitori della pagina, con le loro classi, tornano intorno alle sezioni */
  const lap = new Set(nodes.flatMap(n => n.s.wraps.filter(w => w.giro).map(w => w.tag))); for (const t of lap) row.avvisi.push(`<${t}> avvolge la pagina: se serve, spostalo in app/layout.tsx`)
  const boxOf = w => { const css = attr(w.n, 'className'), st = style(w.n), id = attr(w.n, 'id'); if (!css && w.n.openingElement.attributes.some(a => a.name?.name === 'className')) row.avvisi.push(`le classi di <${w.tag}> sono calcolate: ricontrollale`); return { id: uid(), type: 'container', ...(w.tag === 'main' ? { name: 'Principale' } : {}), props: { tag: /^(main|section|div|article|aside)$/.test(w.tag) ? w.tag : 'div', anchor: id, css }, ...(st ? { styles: { base: st } } : {}), children: [] } }
  const root = { id: uid(), type: 'stack', name: 'Pagina', props: { tag: layoutMain ? 'div' : 'main', anchor: '', css: '' }, children: [] }, open = []
  for (const { s, node } of nodes) { const w = s.wraps.filter(x => !x.giro && !/^(html|body|Fragment|React\.Fragment)$/.test(x.tag)); let i = 0; while (i < open.length && i < w.length && open[i].n === w[i].n) i++; open.length = i; for (; i < w.length; i++) { const b = boxOf(w[i]); (open.at(-1)?.box ?? root).children.push(b); open.push({ n: w[i].n, box: b }) } (open.at(-1)?.box ?? root).children.push(node) }
  // un contenitore solo, intorno a tutto: è la pagina stessa
  if (root.children.length === 1 && root.children[0].type === 'container') { const b = root.children[0]; root.props = { ...b.props, tag: b.props.tag === 'div' && !layoutMain ? 'main' : b.props.tag === 'main' && layoutMain ? 'div' : b.props.tag }; root.children = b.children; if (b.styles) root.styles = b.styles }
  if (!list.length) row.avvisi.push('non ha sezioni: reindirizza altrove, o disegna tutto da codice')
  if (!nodes.length) continue
  const old = site.pages.find(p => p.slug === route)
  if (old && (old.root.children ?? []).length) { row.avvisi.push('nello studio ha già dei contenuti: le sezioni nuove sono in Aggiungi'); continue }
  // titoli e descrizioni per Google non si portano dietro: si scrivono da capo nello studio, in SEO
  const page = { id: old?.id ?? (kebab(route) || 'home'), title: old?.title && route === '/' ? old.title : human(route.split('/').pop() || 'Home'), slug: route, seo: {}, root }
  if (old) Object.assign(old, page); else site.pages.push(page); row.creata = true
}

/* testata e piè di pagina scritti in ogni pagina: diventano un componente, così si cambiano una volta sola */
{
  const spots = new Map(), mine = new Set(report.filter(r => r.creata).map(r => r.pagina))
  for (const p of site.pages) if (mine.has(p.slug)) { const go = n => (n.children ?? []).forEach((c, i) => { if (defs[c.type]?.area) { const k = `${c.type} ${JSON.stringify(c.props)}`; spots.set(k, [...spots.get(k) ?? [], { n, i, c }]) } else go(c) }); go(p.root) }
  for (const l of spots.values()) if (l.length > 1) { const { type } = l[0].c, id = 'c-' + type; if (site.components.some(c => c.id === id)) continue; site.components.push({ id, name: defs[type].label, root: l[0].c }); for (const { n, i } of l) n.children[i] = { id: uid(), type: 'component', props: { ref: id }, overrides: {} }; (report.find(r => r.creata).insieme ??= []).push(defs[type].label) }
}

/** I moduli dentro una sezione, per le statistiche: nome, e se dicono quando l'invio è riuscito. Quelli di un servizio esterno si contano solo come visti. */
function formsIn(s) {
  const out = [], done = /data-cms-done/.test(JSON.stringify(s.node, (k, v) => SKIP.test(k) ? undefined : v))
  each(s.node, n => { if (n.type !== 'JSXElement') return; const t = tag(n)
    if (t === 'form') { const f = []; each(n.children, c => { if (c.type === 'JSXElement' && /^(input|textarea|select)$/i.test(tag(c)) && !/^(submit|hidden|button)$/.test(attr(c, 'type'))) f.push(attr(c, 'name') || attr(c, 'type') || tag(c)) }); out.push({ nome: attr(n, 'data-cms-form') || attr(n, 'aria-label') || '', campi: f, riuscita: done }) }
    if (t === 'iframe' && /typeform|tally\.so|jotform|docs\.google\.com\/forms/.test(attr(n, 'src'))) out.push({ nome: '', esterno: true, campi: [], riuscita: false }) })
  return out
}
/** Il nome che leggerai nello studio: quello del componente, l'id, il titolo, e solo alla fine la classe. */
function labelOf(s) {
  if (s.comp) return human(s.comp.split('#')[1])
  const el = [s.node].flat()[0], id = attr(el, 'id') || attr(el, 'aria-label'); if (id) return human(id)
  let head = ''; each(s.node, n => { if (!head && n.type === 'JSXElement' && /^h[1-4]$/.test(tag(n))) { const t = []; each(n.children, c => { if (c.type === 'JSXText') t.push(jsxText(c.value)) }); head = t.join(' ').replace(/\s+/g, ' ').trim() } })
  if (head) return human(head.split(' ').slice(0, 4).join(' ')); const c = attr(el, 'className').split(/\s+/)[0]; return c && !/[:[\]\d]/.test(c) ? human(c) : 'Sezione'
}
/** Una sezione diventa un blocco; se c'è già, si riusa. */
function bring(s, row, nodes, miss) {
  const key = s.key, label = labelOf(s)
  const kin = Object.keys(origin).filter(t => origin[t] === key); let type = null, props = null
  try {
    const pascal = kebab(s.comp ? s.comp.split('#')[1] : label).split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join('') || 'Sezione', out = {}
    // già importata: si riusa. Se qui riceve altri parametri (senza id, in versione scura) è una variante, con una copia sua
    if (kin.length) { convert(s, 'X', out); const form = d => JSON.stringify([Object.keys(d?.fields ?? {}), d?.fisso ?? '']); type = kin.find(t => form(defs[t]) === form(out)) ?? null; props = out.defaults }
    if (!type) {
      for (const k of Object.keys(out)) delete out[k]
      let name = pascal, i = 1; while (files.has(name) || name === 'Index' || busy.has(kebab(name))) name = `${pascal}${++i}`
      convert(s, name, out); type = kebab(name); mkdirSync(DIR, { recursive: true }); for (const u of out.pics) { const to = join(cwd, 'public', u); mkdirSync(dirname(to), { recursive: true }); copyFileSync(pics.get(u).file, to) } writeFileSync(join(DIR, `${name}.tsx`), out.code); files.add(name); fresh.push(join(DIR, `${name}.tsx`)); origin[type] = key; props = out.defaults
      const area = s.node.type === 'JSXElement' ? tag(s.node) : jsx(s.node).map(tag)[0]; defs[type] = { name, label: i > 1 ? `${label} ${i}` : label, fields: out.fields, defaults: out.defaults, ...(area === 'header' || area === 'footer' ? { area } : {}), ...(out.fisso ? { fisso: out.fisso } : {}) }
    }
    row.fatte.push({ nome: defs[type].label, campi: Object.keys(out.fields).length, resta: [...new Set(out.left)] }); nodes.push({ s, node: { id: uid(), type, props: structuredClone(props) } })
  } catch (e) { if (!(e instanceof Skip) && process.env.CMS_DEBUG) throw e; miss.push(key); row.saltate.push({ nome: label, perche: e instanceof Skip ? e.message : 'è scritta in un modo che non so leggere', dove: `${s.file}:${s.line ?? 1}` }) }
  }

/* testata e piè di pagina: componenti, pronti per entrare in ogni pagina quando il CMS le gestisce tutte */
if (!tutto && !Object.values(done).some(d => d?.intero)) for (const f of shared) {
  const row = { pagina: 'tutte le pagine', file: rel(f), fatte: [], saltate: [], avvisi: [] }, nodes = [], miss = []; report.push(row); done.layout = { mancano: miss, parti: [] }
  for (const s of sectionsOf(mod(f))) if (/JSXText/.test(JSON.stringify(s.node, (k, v) => SKIP.test(k) ? undefined : v)) || s.comp) bring(s, row, nodes, miss)
  for (const { s, node } of nodes) { const name = defs[node.type].label, id = 'c-' + node.type; if (!site.components.some(c => c.id === id)) site.components.push({ id, name, root: node }); done.layout.parti.push({ id, name, key: s.key, dopo: after(mod(f), s) }) }
}
/** Sta dopo il contenuto della pagina? */
function after(m, s) { let at = Infinity; each(m.main, n => { if (n.type === 'JSXExpressionContainer' && n.expression.name === 'children') at = Math.min(at, n.start) }); return ([s.call ?? s.node].flat()[0]).start > at }

/** Quanti aspetti diversi ha ogni livello di titolo: si dice subito, si decide nello studio. */
function dilloTitoli(types) { for (const h of ['h1', 'h2', 'h3', 'h4', 'h5', 'h6']) { const l = types.filter(t => (t.id === h || t.id.startsWith(h + '-')) && !t.come); if (l.length > 1) console.log(`  ! ${h.toUpperCase()} ha ${l.length} aspetti diversi${l.some(t => t.dove?.length) ? `: ${l.map(t => `${t.name} (${(t.dove ?? []).join(', ')})`).join('; ')}` : ''}. Si unificano nello studio, in Tipografia`) } }
/** npm run cms:importa -- --titoli: riconosce i titoli di un sito già importato, senza rifare l'importazione. */
function soloTitoli() {
  const files = [], go = d => { for (const e of existsSync(d) ? readdirSync(d, { withFileTypes: true }) : []) { const f = join(d, e.name); if (e.isDirectory()) { if (e.name !== 'originali') go(f) } else if (/\.[jt]sx$/.test(e.name)) files.push(f) } }; go(DIR)
  if (!files.length) return console.log('Nessuna sezione importata: prima lancia cms:importa.')
  const p = read(join(cwd, 'package.json')) ?? {}, d = { ...p.dependencies, ...p.devDependencies }, r = titoli({ files, src, cwd, types: site.type ?? [], known: read(STYLE)?.testi ?? {}, tailwind: d.tailwindcss || d['@tailwindcss/postcss'] ? 4 : 0 })
  for (const [f, t] of r.out) { const no = parses(t); if (no) throw new Error(`${rel(f)}: ${no}`) }
  // la bozza ha già i suoi stili: si aggiunge solo ciò che manca
  const put = f => { const s = read(f), doc = s?.doc ?? s; if (!doc?.pages) return; doc.type = r.types.map(t => { const o = doc.type?.find(x => x.id === t.id); return o ? { ...o, da: o.da ?? t.da, px: t.px, dove: t.dove } : t }).concat((doc.type ?? []).filter(o => !r.types.some(t => t.id === o.id))); writeFileSync(f, JSON.stringify(s, null, 2) + '\n') }
  for (const [f, t] of r.out) writeFileSync(f, t); put(SITE); put(join(cwd, 'content/draft.json')); writeFileSync(STYLE, JSON.stringify({ testi: r.given }, null, 1))
  console.log(`Testi: ${r.types.map(t => t.name).join(', ')}`); dilloTitoli(r.types); for (const w of r.warn) console.log(`  ! ${w}`)
}

/* ---------- palette, stili di testo e link ---------- */
const pkg = read(join(cwd, 'package.json')) ?? {}, deps = { ...pkg.dependencies, ...pkg.devDependencies }, major = +(deps.tailwindcss?.match(/\d+/)?.[0] ?? 0) || (deps['@tailwindcss/postcss'] || deps.tailwindcss ? 4 : 0)
const newPages = new Set(report.filter(r => r.creata).flatMap(r => r.create ?? [r.pagina])), wraps = []; for (const p of site.pages) if (newPages.has(p.slug)) walk(p.root, n => { if (n.props?.css) wraps.push(n.props) })
const look = fresh.length ? siteStyle({ files: fresh, src, cwd, tokens: site.tokens, types: site.type ?? [], known: read(STYLE)?.testi ?? {}, tailwind: major, deps, wraps }) : null
if (look) { for (const [f, t] of look.out) if (!parses(t)) writeFileSync(f, t); site.tokens = [...site.tokens, ...look.add]; site.type = look.types; writeFileSync(STYLE, JSON.stringify({ testi: look.given }, null, 1)) }
// i colori e le misure scritti nei fogli di stile: stesso valore, ma con un nome che si cambia dallo studio
const sheet = fresh.length ? cssStyle({ src, cwd, tokens: site.tokens }) : null
if (sheet) { for (const [f, t] of sheet.out) writeFileSync(f, t); site.tokens = [...site.tokens, ...sheet.add] }
// H1, H2 e testi: chi ha lo stesso aspetto è lo stesso stile, gli altri si vedono subito nello studio e si unificano da lì
const testi = fresh.length ? titoli({ files: fresh, src, cwd, types: site.type ?? [], known: look?.given ?? {}, tailwind: major }) : null
if (testi) { for (const [f, t] of testi.out) if (!parses(t)) writeFileSync(f, t); site.type = testi.types; look.warn.push(...testi.warn); writeFileSync(STYLE, JSON.stringify({ testi: testi.given }, null, 1)) }
if (fresh.length && !site.site.grid) { const g = griglia({ src, cwd }); if (Object.keys(g).length) site.site.grid = g }
/** /prezzi diventa un collegamento alla pagina: se ne cambi l'indirizzo, i link la seguono. */
const toPage = v => { if (Array.isArray(v)) return v.forEach(toPage); if (!v || typeof v !== 'object') return; if (typeof v.href === 'string' && /^\/(?!\/)/.test(v.href) && !v.href.includes('?')) { const [path, hash] = v.href.split('#'), p = site.pages.find(p => p.slug === (path.replace(/(.)\/$/, '$1') || '/')); if (p) v.href = `page:${p.id}${hash ? '#' + hash : ''}` } Object.values(v).forEach(toPage) }
if (newPages.size && site.site.modules?.links === undefined) site.site.modules = { ...site.site.modules, links: true } // un sito appena arrivato: i suoi link si vedono subito tutti insieme
for (const r of [...site.pages.filter(p => newPages.has(p.slug)), ...(fresh.length ? site.components : [])]) walk(r.root, n => { for (const [k, v] of Object.entries(n.props ?? {})) if (k !== 'embed') toPage(v) })

/* ---------- dati comuni ---------- */
let doc = site
// del vecchio SEO resta solo il nome del sito, che non è un titolo per Google
if (lay?.title && site.site.name === read(join(cwd, 'package.json'))?.name) { const l = lay.title.split(/\s+[|—–·-]\s+/); site.site.name = l.length > 1 && l[0].length > l.at(-1).length ? l.at(-1) : l[0]; site.site.titleTemplate = `%s — ${site.site.name}` }
// i contatti di testata e piè di pagina, anche se restano nel layout
const loose = []; for (const f of shared) for (const s of sectionsOf(mod(f))) each(s.node, n => { if (n.type === 'JSXElement') { const h = attr(n, 'href'); if (h) loose.push({ href: h, label: n.children.map(c => c.type === 'JSXText' ? jsxText(c.value) : '').join('').trim() }) } })
// anche quelli scritti in mezzo a un testo, o in un dato che non è un link
const scan = v => { if (typeof v === 'string') { for (const m of v.match(/[\w.+-]+@[\w-]+(\.[\w-]+)*\.[a-z]{2,}/gi) ?? []) if (!/\.(png|jpe?g|webp|svg|gif|avif)$/i.test(m)) loose.push({ href: `mailto:${m}`, label: '' }) } else if (v && typeof v === 'object') Object.values(v).forEach(scan) }
for (const p of doc.pages) walk(p.root, n => scan(n.props)); for (const c of doc.components) walk(c.root, n => scan(n.props)); for (const c of doc.collections ?? []) c.items.forEach(i => scan(i.values))
const contacts = strayContacts(doc, [...collectLinks(doc), ...loose])
// un profilo ancora senza nome (https://instagram.com/) è un posto già pronto: si completa dal pannello Contatti
for (const l of [...collectLinks(doc), ...loose]) { let u; try { u = new URL(l.href) } catch { continue } const kind = u.pathname === '/' && SOCIAL.find(k => KINDS[k].host.test(u.hostname)); if (kind && !contacts.some(c => c.contact.kind === kind)) contacts.push({ contact: { kind, value: l.href }, hrefs: [l.href] }) }
if (contacts.length && !doc.contacts?.length) doc = applyOps(doc, contacts.map(c => ({ op: 'contact.set', contact: { ...c.contact, id: uid() }, hrefs: c.hrefs })))

// le foto e i video del sito entrano in File, con le stesse cartelle di public/. Restano dove sono: qui c'è solo l'elenco
const media = { image: /\.(png|jpe?g|webp|avif|gif|svg)$/i, video: /\.(mp4|webm|mov)$/i, file: /\.pdf$/i }, alts = new Map()
const note = v => { if (Array.isArray(v)) v.forEach(note); else if (v && typeof v === 'object') { if (typeof v.src === 'string' && typeof v.alt === 'string' && v.alt && !alts.has(v.src)) alts.set(v.src, v.alt); Object.values(v).forEach(note) } }; note(doc.pages); note(doc.components); note(Object.values(defs).map(d => d.defaults))
const shelf = (dir, path) => { let l = []; try { l = readdirSync(join(cwd, 'public', dir), { withFileTypes: true }) } catch { return }
  for (const e of l.sort((a, b) => a.name.localeCompare(b.name, 'it', { numeric: true }))) {
    const at = dir ? `${dir}/${e.name}` : e.name, url = '/' + at.split('/').map(encodeURIComponent).join('/'); if (e.name.startsWith('.') || doc.assets.length >= 2000) continue
    if (e.isDirectory()) { if (!dir && /^(cms-studio|uploads)$/.test(e.name)) continue; const clean = !dir && e.name === 'importate' ? 'Dal codice' : e.name.replace(/[/\\<>]/g, ' ').trim().slice(0, 60); shelf(at, clean ? [...path, clean] : path); continue }
    const type = Object.keys(media).find(k => media[k].test(e.name)); if (!type || doc.assets.some(a => a.url === url || a.url === '/' + at) || (!dir && /^(favicon|icon|apple-|android-|mstile|og[-.])/i.test(e.name))) continue
    const file = join(cwd, 'public', at), size = type === 'image' ? sizeOf(file) : null, use = [url, '/' + at].find(u => alts.has(u)), to = folderAt(doc, path.join('/'), () => uid('d'))
    doc = applyOps(doc, [...to.make.map(folder => ({ op: 'folder.set', folder })), { op: 'asset.add', asset: { id: uid('f'), name: e.name.slice(0, 300), url: /^[\w./~-]+$/.test('/' + at) ? '/' + at : url, type, size: statSync(file).size, ...(size ?? {}), ...(use ? { alt: alts.get(use) } : {}), ...(to.id ? { folder: to.id } : {}) } }]); shelved++
  } }
let shelved = 0; { const old = new Set(doc.assets.map(a => a.id)); shelf('', []); doc.assets = [...doc.assets.filter(a => !old.has(a.id)).reverse(), ...doc.assets.filter(a => old.has(a.id))] }

if (Object.keys(defs).length) {
  mkdirSync(DIR, { recursive: true }); writeFileSync(ORIGIN, JSON.stringify(origin, null, 1)); writeFileSync(PAGES, JSON.stringify(done, null, 1)); writeFileSync(join(DIR, 'campi.json'), JSON.stringify(defs, null, 1))
  writeFileSync(join(DIR, 'index.ts'), `import { defineBlock } from '../../cms/runtime/define.ts'\n${Object.values(defs).filter(d => d.name).map(d => `import { ${d.name} } from './${d.name}.tsx'`).join('\n')}\n\n/** Le sezioni del sito portate nello studio da cms:importa. Puoi rinominare campi ed etichette; non cambiare \`type\`. */\nexport const importati = [\n${Object.entries(defs).map(([type, d]) => `  defineBlock({\n    type: '${type}', label: ${JSON.stringify(d.label)}, group: 'Sezioni del sito', component: ${d.name || '() => null'},${d.area ? ` area: '${d.area}',` : ''}${d.intero ? ' intero: true,' : ''}\n    fields: ${JSON.stringify(d.fields)},\n    defaults: ${JSON.stringify(d.defaults)},\n  }),`).join('\n')}\n]\n`)
  const bf = found(join(src, 'blocks/index')), t = bf && readFileSync(bf, 'utf8')
  if (t && !t.includes('importati')) { const n = t.replace(/(export const blocks[^=]*=\s*)\[/, '$1[...importati, '); if (n !== t) writeFileSync(bf, n.replace(/^/, "import { importati } from './importati/index.ts'\n").replace('[...importati, ]', '[...importati]')) ; else report.push({ avvisi: ['in blocks/index.ts aggiungi ...importati all\'elenco'] }) }
}
const wrong = problem(doc); if (wrong) { console.error(`Non salvo le pagine: ${wrong}`); process.exit(1) }
writeFileSync(SITE, JSON.stringify(nomi(doc), null, 2) + '\n')

// ogni sezione sta in un riquadro suo: le regole "figlio diretto" sulle sezioni non la trovano più
const strict = new Set(), css = d => { for (const e of readdirSync(d, { withFileTypes: true })) { const f = join(d, e.name); if (e.isDirectory()) { if (!/^(node_modules|\.next|cms|public|\..*)$/.test(e.name)) css(f) } else if (/\.(css|scss)$/.test(e.name)) for (const m of readFileSync(f, 'utf8').replace(/\/\*[^]*?\*\//g, '').matchAll(/[^{};]*(?:(?:main|body)[\w.#-]*\s*>\s*(?:section|header|footer|div|\*|:)|section\s*[+~]\s*section|section:(?:first|last|nth)[\w-]*)[^{};]*(?=\{)/g)) strict.add(`${m[0].trim().replace(/\s+/g, ' ')}  ${rel(f)}`) } }; css(src)
if (strict.size) report.push({ avvisi: [...strict].slice(0, 5).map(x => `CSS da ricontrollare, la regola vale sui figli diretti: ${x}`) })

// quello che questo sito non usa non occupa posto nello studio
const spenti = MODULES.filter(m => ['add', 'tree', 'components'].includes(m.id) && !shown(doc, m.id)).map(m => m.name)
const made = report.reduce((n, r) => n + (r.fatte?.length ?? 0), 0)
if (quiet) console.log(JSON.stringify({ pagine: report, contatti: doc.contacts ?? [], palette: [...(look?.add ?? []), ...(sheet?.add ?? [])], griglia: site.site.grid ?? null, file: shelved, collezioni: (doc.collections ?? []).map(c => ({ nome: c.name, voci: c.items.length, indirizzo: c.slug })), modo: tutto ? 'intero' : 'a sezioni', nascosti: spenti, testi: testi?.types.map(t => ({ id: t.id, nome: t.name, classi: t.css, aspetto: t.da, dove: t.dove })) ?? [], avvisi: [...(look?.warn ?? []), ...(inteso?.avvisi ?? [])], coloriNelCodice: Object.fromEntries([...(look?.rest ?? [])].map(([f, s]) => [rel(f), [...s]])), link: collectLinks(doc).map(l => ({ testo: l.label, verso: l.href, stato: linkState(doc, l.href) })) }, null, 1))
else {
  for (const r of report) { if (!r.pagina) { r.avvisi.forEach(a => console.log(`  ! ${a}`)); continue } console.log(`\n${r.pagina}  (${r.file})`); for (const x of r.fatte) console.log(`  ✓ ${x.nome.padEnd(24)} ${x.campi === 1 ? '1 campo ' : `${x.campi} campi`}${x.resta.length ? `; resta nel codice: ${x.resta.join(', ')}` : ''}`); for (const x of r.fatte) if (x.pezzi?.length) console.log(`      ${x.pezzi.slice(0, 14).join(', ')}${x.pezzi.length > 14 ? '…' : ''}`); if (r.collezione) console.log(`  ✓ Collezione ${r.collezione}`); for (const x of r.saltate) console.log(`  ○ ${x.nome.padEnd(24)} da completare: ${x.perche}  ${x.dove}`); for (const a of r.avvisi) console.log(`  ! ${a}`) }
  const both = report.flatMap(r => r.insieme ?? []); if (both.length) console.log(`\nUguali in più pagine, ora si cambiano una volta sola: ${both.join(', ')}`)
  const mods = report.flatMap(r => (r.moduli ?? []).map(m => ({ ...m, pagina: r.pagina }))); if (mods.length) { console.log('\nModuli, per le statistiche:'); for (const m of mods) console.log(`  ${m.pagina}, ${m.sezione}: ${m.esterno ? 'servizio esterno, si conta solo quante volte si vede' : `${m.campi.length} ${m.campi.length === 1 ? 'campo' : 'campi'}${m.nome ? `, "${m.nome}"` : ', senza nome'}${m.riuscita ? '' : ', non dice quando l\'invio riesce'}`}`); if (mods.some(m => !m.esterno && !(m.nome && m.riuscita))) console.log('  Nome e segno di invio riuscito li aggiunge /patchwork.') }
  if (look) {
    const c = look.add.filter(t => t.kind === 'color'), l = testi.types.filter(t => t.css !== undefined || /^(h[1-6]|p)(-\d+)?$/.test(t.id))
    if (c.length) console.log(`\nPalette: ${c.length} ${c.length === 1 ? 'colore' : 'colori'} (${c.slice(0, 8).map(t => t.name).join(', ')}${c.length > 8 ? '…' : ''})`)
    if (l.length) console.log(`Testi: ${l.map(t => t.name).join(', ')}`)
    dilloTitoli(l)
    for (const w of look.warn) console.log(`  ! ${w}`)
    for (const [f, s] of look.rest) console.log(`  ! ${rel(f)}: usa colori della palette scritti a mano (${[...s].join(', ')})`)
  }
  if (sheet?.add.length) { const n = k => sheet.add.filter(t => t.kind === k).length; console.log(`Dai fogli di stile: ${n('color')} colori e ${n('size')} misure, in ${sheet.out.size} file CSS`) }
  if (site.site.grid) console.log(`Griglia: ${Object.entries(site.site.grid).map(([d, g]) => `${d} ${[g.cols && `${g.cols} colonne`, g.gap !== undefined && `spazio ${g.gap}`, g.side !== undefined && `margine ${g.side}`].filter(Boolean).join(', ')}`).join('; ')}`)
  if (inteso?.guscio.guscio?.length) console.log(`Nel layout, ora con i testi dello studio: ${inteso.guscio.guscio.join(', ')} (${inteso.guscio.file})`)
  for (const a of inteso?.avvisi ?? []) console.log(`  ! ${a}`)
  const ways = {}, n1 = (n, one, many) => `${n} ${n === 1 ? one : many}`; for (const l of collectLinks(doc)) { const s = linkState(doc, l.href); (ways[s] ??= []).push(l) }
  if (Object.keys(ways).length) { const say = { interno: ['interno', 'interni'], ancora: 'verso un punto della pagina', esterno: ['esterno', 'esterni'], contatto: ['contatto', 'contatti'], vuoto: 'senza destinazione', rotto: 'verso pagine che non trovo' }; console.log(`Link: ${Object.keys(say).filter(k => ways[k]).map(k => n1(ways[k].length, ...(Array.isArray(say[k]) ? say[k] : [say[k], say[k]]))).join(', ')}`); for (const l of ways.rotto ?? []) console.log(`  ! ${l.label}: ${l.href}`) }
  if (shelved) console.log(`\nFile: ${shelved} da public/${doc.folders?.length ? `, in ${doc.folders.length} ${doc.folders.length === 1 ? 'cartella' : 'cartelle'}` : ''}`)
  if (doc.contacts?.length) console.log(`\nContatti: ${doc.contacts.map(c => c.value).join(', ')}`)
  if (made && spenti.length) console.log(`\nNascosti nello studio perché il sito è scritto a codice: ${spenti.join(', ')}. Si riaccendono da Impostazioni, Moduli.`)
  console.log(made ? `\n${made} sezioni nello studio. Le tue pagine sono ancora online come prima.\nQuando ti convincono: npm run cms:importa -- --attiva` : '\nNessuna sezione nuova.')
}

/** Le pagine importate per intero passano al CMS. I file originali si spostano, non si cancellano. */
function activate() {
  const moved = [], kept = [], store = join(DIR, 'originali'), state = read(PAGES) ?? {}, anyway = process.argv.includes('--comunque')
  const keep = f => { const to = join(store, relative(app, f)) + '.txt'; mkdirSync(dirname(to), { recursive: true }); return to }
  for (const f of pages) {
    const route = routeOf(f), base = route.replace(/\/\[\w+\]$/, ''), p = site.pages.find(x => x.slug === route || (base !== route && (x.slug === `${base}/*` || (state[route] && x.slug.startsWith(`${base}/`) && !x.slug.slice(base.length + 1).includes('/'))))), miss = state[route]?.mancano
    if (!p?.root.children?.length || !miss) { kept.push(`${route}: non è nello studio`); continue }
    if (miss.length && !anyway) { kept.push(`${route}: ${miss.length === 1 ? 'manca una sezione' : `mancano ${miss.length} sezioni`} (${miss.map(k => k.split(/[ #]/).slice(1).join(' ')).join(', ')})`); continue }
    renameSync(f, keep(f)); moved.push(route); let d = dirname(f); while (d !== app && !readdirSync(d).length) { rmdirSync(d); d = dirname(d) }
  }
  // con la home nel CMS la rotta deve rispondere anche su "/"
  const a = join(app, '[...slug]'), b = join(app, '[[...slug]]'); if (moved.includes('/') && existsSync(a) && !existsSync(b)) { renameSync(a, b); const pf = join(b, 'page.tsx'); writeFileSync(pf, readFileSync(pf, 'utf8').replace('slug: string[]', 'slug?: string[]').replace(/generateStaticParams = async \(\) => \{[^\n]*\}\n?/, 'generateStaticParams = cmsStaticParams\n')) }
  /* testata e piè di pagina passano dal layout alle pagine, solo se nel sito non resta nessuna pagina che li prende da lì */
  const parts = state.layout?.parti ?? []
  if (parts.length && shared.length === 1) {
    const f = shared[0], m = mod(f), l = sectionsOf(m), cut = parts.map(p => ({ p, n: l.find(s => s.key === p.key) })).filter(x => x.n && (x.n.call ? x.n.from === m : x.n.m === m))
    if (kept.length) kept.push(`testata e piè di pagina: restano nel layout finché tutte le pagine non sono nel CMS`)
    else if (cut.length === parts.length) {
      const text = m.text; writeFileSync(keep(f), text)
      // un <main> che avvolge solo il contenuto si sposta nella pagina: testata e piè di pagina non devono finirci dentro
      let wrap = null; each(m.main, n => { if (n.type === 'JSXElement' && tag(n) === 'main') { const k = n.children.filter(c => c.type !== 'JSXText' || c.value.trim()); if (k.length === 1 && k[0].expression?.name === 'children' && n.openingElement.attributes.every(a => a.value?.type === 'StringLiteral' && /^(className|id)$/.test(a.name.name))) wrap = { start: n.start, end: n.end, put: '{children}', css: attr(n, 'className'), id: attr(n, 'id') } } })
      const spans = [...cut.flatMap(x => [x.n.call ?? x.n.node].flat()), ...(wrap ? [wrap] : [])].sort((x, y) => y.start - x.start); let out = text; for (const n of spans) out = out.slice(0, n.start) + (n.put ?? '') + out.slice(n.end); writeFileSync(f, out)
      const inst = p => ({ id: uid(), type: 'component', props: { ref: p.id }, overrides: {} })
      for (const p of site.pages) {
        if (p.root.children?.some(n => n.type === 'component' && parts.some(x => x.id === n.props.ref))) continue
        // le classi della pagina restano al contenuto: testata e piè di pagina ne erano fuori
        const inner = p.root.props.css || p.root.styles ? [{ id: uid(), type: 'container', name: 'Principale', props: { ...p.root.props }, ...(p.root.styles ? { styles: p.root.styles } : {}), children: p.root.children ?? [] }] : p.root.children ?? []
        if (inner !== p.root.children) { p.root.props = { tag: p.root.props.tag === 'main' ? 'div' : p.root.props.tag, anchor: '', css: '' }; delete p.root.styles }
        const mid = wrap ? [{ id: uid(), type: 'container', name: 'Principale', props: { tag: 'main', anchor: wrap.id, css: wrap.css }, children: inner }] : inner
        p.root.children = [...parts.filter(x => !x.dopo).map(inst), ...mid, ...parts.filter(x => x.dopo).map(inst)]
      }
      const bad = problem(site); if (bad) { writeFileSync(f, text); console.error(`Testata e piè di pagina restano nel layout: ${bad}`) } else { writeFileSync(SITE, JSON.stringify(site, null, 2) + '\n'); moved.push('testata e piè di pagina') }
    }
  }
  const via = moved.length && !kept.length ? senzaSeo({ shared, keep, DIR }) : []
  console.log(moved.length ? `Ora ${moved.length === 1 ? 'la gestisce' : 'le gestisce'} il CMS: ${moved.join(', ')}.\nGli originali sono in ${rel(store)}.` : 'Nessuna pagina da attivare.'); if (via.length) console.log(`Tolto il vecchio SEO/GEO, si rifà nello studio in SEO:\n  ${via.join('\n  ')}`); if (kept.length) console.log(`Restano com'erano:\n  ${kept.join('\n  ')}`)
}
