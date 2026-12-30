/** Riconosce i titoli e i testi del sito: per ogni H1, H2… legge dal codice font, misura, peso, interlinea e spaziatura su ogni dispositivo.
 *  Chi ha lo stesso aspetto è lo stesso stile; gli altri diventano varianti (h2-2), che lo studio mostra e fa unificare.
 *  Nel codice aggiunge solo un nome (t-h2): a schermo non cambia nulla. */
import { existsSync, readFileSync } from 'node:fs'
import { basename } from 'node:path'
import { cssVars, cut, decls, each, sheets } from './stile.mjs'
import { mod, parseFile, place, tag } from './read.mjs'

const LABEL = { h1: 'H1', h2: 'H2', h3: 'H3', h4: 'H4', h5: 'H5', h6: 'H6', p: 'Paragrafo' }, ORDER = ['h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'lead', 'p', 'small']
const PROPS = ['font-family', 'font-size', 'font-weight', 'line-height', 'letter-spacing'], WIDTHS = [['base', 1280], ['wide', 1600], ['tablet', 834], ['landscape', 667], ['mobile', 390]]
const SIZE = { xs: [.75, 1.333], sm: [.875, 1.429], base: [1, 1.5], lg: [1.125, 1.556], xl: [1.25, 1.4], '2xl': [1.5, 1.333], '3xl': [1.875, 1.2], '4xl': [2.25, 1.111], '5xl': [3, 1], '6xl': [3.75, 1], '7xl': [4.5, 1], '8xl': [6, 1], '9xl': [8, 1] }
const WEIGHT = { thin: 100, extralight: 200, light: 300, normal: 400, medium: 500, semibold: 600, bold: 700, extrabold: 800, black: 900 }, LEAD = { none: 1, tight: 1.25, snug: 1.375, normal: 1.5, relaxed: 1.625, loose: 2 }, TRACK = { tighter: '-0.05em', tight: '-0.025em', normal: '0em', wide: '0.025em', wider: '0.05em', widest: '0.1em' }, AT = { sm: 640, md: 768, lg: 1024, xl: 1280, '2xl': 1536 }
/** La regola vale a questa larghezza? null = dipende da altro (tema, movimento, stampa): non si conta. */
export function at(media, w) {
  if (/prefers|print|hover|pointer|orientation|height|not /.test(media)) return null
  const n = (v, u) => +v * (u === 'px' ? 1 : 16)
  return media.replace(/^@media/, '').split(',').some(q => [...q.matchAll(/(min|max)-width\s*:\s*([\d.]+)(px|rem|em)/g)].every(m => m[1] === 'min' ? w >= n(m[2], m[3]) : w <= n(m[2], m[3])) && [...q.matchAll(/width\s*(<=?|>=?)\s*([\d.]+)(px|rem|em)/g)].every(m => { const x = n(m[2], m[3]); return m[1] === '<' ? w < x : m[1] === '<=' ? w <= x : m[1] === '>' ? w > x : w >= x }))
}
const args = s => { const l = []; let d = 0, at = 0; for (let i = 0; i <= s.length; i++) { if (s[i] === '(') d++; if (s[i] === ')') d--; if (i === s.length || (s[i] === ',' && !d)) { l.push(s.slice(at, i).trim()); at = i + 1 } } return l }
/** 1rem + 2vw * 3, con le precedenze giuste. */
function conto(s, val) {
  const l = []; let d = 0, at = 0; for (let i = 0; i < s.length; i++) { if (s[i] === '(') d++; if (s[i] === ')') d--; if (!d && /[-+*/]/.test(s[i]) && /\s/.test(s[i - 1] ?? '') && /\s/.test(s[i + 1] ?? '')) { l.push(s.slice(at, i).trim(), s[i]); at = i + 1 } } l.push(s.slice(at).trim())
  if (l.length < 2) return l[0] === s.trim() && /[-+*/]\s|^\(/.test(s) ? NaN : val(l[0])
  let sum = 0, cur = val(l[0]), sign = 1; for (let i = 1; i < l.length; i += 2) { const x = val(l[i + 1]); if (l[i] === '*') cur *= x; else if (l[i] === '/') cur /= x; else { sum += sign * cur; sign = l[i] === '+' ? 1 : -1; cur = x } } return sum + sign * cur
}
/** Una misura CSS in pixel a quella larghezza; NaN se non si può sapere dal codice. */
export function pixel(v, w, vars = new Map(), deep = 0) {
  v = String(v ?? '').trim(); const m = v.match(/^(-?\d*\.?\d+)(px|rem|em|vw|%)?$/); if (m) return +m[1] * ({ rem: vars.rem ?? 16, em: 16, '%': .16, vw: w / 100 }[m[2]] ?? 1)
  const r = v.match(/^var\((--[\w-]+)(?:\s*,\s*([^]+))?\)$/); if (r) return deep > 6 ? NaN : pixel(vars.get(r[1])?.value ?? r[2], w, vars, deep + 1)
  const k = v.match(/^(calc|min|max)?\((.+)\)$/); if (k) { if (k[1] === 'min' || k[1] === 'max') return Math[k[1]](...args(k[2]).map(x => pixel(x, w, vars, deep + 1))); return conto(k[2], x => pixel(x, w, vars, deep + 1)) }
  if (/\s[-+*/]\s/.test(v) && !/^clamp\([^]*\)$/.test(v)) return conto(v, x => pixel(x, w, vars, deep + 1))
  const c = v.match(/^clamp\(([^]+)\)$/), z3 = c && args(c[1]); if (z3?.length === 3) { const [a, b, z] = z3.map(x => pixel(x, w, vars, deep + 1)); return Math.max(a, Math.min(Number.isFinite(b) ? b : z, z)) }
  return NaN
}
/** font: 500 48px/1.1 "Inter" → le sue parti */
function shorthand(v) {
  if (/^(inherit|initial|unset|revert)$/.test(v)) return Object.fromEntries(PROPS.filter(p => p !== 'letter-spacing').map(p => [p, 'inherit']))
  const m = v.match(/^((?:(?:italic|normal|oblique|small-caps|bold|bolder|lighter|\d{3})\s+)*)([\w.-]+(?:\([^)]*\))?)(?:\s*\/\s*([\w.]+(?:\([^)]*\))?))?\s+([^]+)$/); if (!m) return {}
  const w = m[1].match(/\d{3}|bold/)?.[0]; return { 'font-weight': w === 'bold' ? '700' : w ?? '400', 'font-size': m[2], 'line-height': m[3] ?? 'normal', 'font-family': m[4] }
}
function tailwind(c, w, vars) {
  const bits = c.split(/:(?![^[]*\])/), u = bits.pop(); for (const b of bits) { const m = b.match(/^(max-)?(sm|md|lg|xl|2xl)$/), z = b.match(/^(min|max)-\[([\d.]+)(px|rem)\]$/), n = m ? AT[m[2]] : z ? +z[2] * (z[3] === 'rem' ? 16 : 1) : null; if (n === null || ((m?.[1] || z?.[1] === 'max') ? w >= n : w < n)) return null }
  const free = s => s.match(/^\[(?:length:|family-name:|number:)?(.+)\]$/)?.[1].replace(/_/g, ' ') ?? (/^\((--[\w-]+)\)$/.test(s) ? `var${s}` : null), lead = s => free(s) ?? (LEAD[s] !== undefined ? String(LEAD[s]) : /^[\d.]+$/.test(s) ? `${s * .25}rem` : null)
  let m = u.match(/^text-(\[[^\]]+\]|\(--[\w-]+\)|[\w-]+)(?:\/(\S+))?$/)
  if (m) { const s = SIZE[m[1]], f = !s && /^\[(#|rgb|hsl|okl|color:)/.test(m[1]) ? null : free(m[1]), own = !s && !f && vars.has(`--text-${m[1]}`), l = m[2] && lead(m[2]); if (!s && !own && !(f && (/^(clamp|calc|min|max|var)\(|^-?[\d.]/.test(f)))) return null; return { 'font-size': vars.has(`--text-${m[1]}`) ? `var(--text-${m[1]})` : s ? `${s[0]}rem` : f, ...(l || s || vars.has(`--text-${m[1]}--line-height`) ? { 'line-height': l || (vars.has(`--text-${m[1]}--line-height`) ? `var(--text-${m[1]}--line-height)` : String(s[1])) } : {}) } }
  if ((m = u.match(/^leading-(\S+)$/)) && lead(m[1])) return { lead: lead(m[1]) }
  if ((m = u.match(/^(-?)tracking-(\S+)$/))) { const v = free(m[2]) ?? TRACK[m[2]]; return v ? { 'letter-spacing': m[1] ? `-${v}`.replace('--', '') : v } : null }
  if ((m = u.match(/^font-(\S+)$/))) { const f = free(m[1]); if (WEIGHT[m[1]] || /^\d+$/.test(f ?? '')) return { 'font-weight': String(WEIGHT[m[1]] ?? f) }; return f ? { 'font-family': f } : vars.has(`--font-${m[1]}`) ? { 'font-family': `var(--font-${m[1]})` } : null }
  return null
}
/** Le classi scritte sempre: quelle dentro una condizione cambiano mentre si usa la pagina. */
function classesOf(value, m) {
  const plain = [], local = []; const go = n => {
    if (!n || typeof n !== 'object') return; if (Array.isArray(n)) return n.forEach(go)
    if (n.type === 'ConditionalExpression' || n.type === 'LogicalExpression' || n.type === 'ObjectExpression') return
    if (n.type === 'StringLiteral') return void plain.push(...n.value.split(/\s+/).filter(Boolean)); if (n.type === 'TemplateElement') return void plain.push(...(n.value.cooked ?? '').split(/\s+/).filter(Boolean))
    if (n.type === 'MemberExpression' && n.object.type === 'Identifier') { const i = m.imports.get(n.object.name); if (i && /\.module\.(css|scss)$/.test(i.from)) return void local.push({ file: place(m, i.from, existsSync), name: n.computed ? n.property.value : n.property.name }); return }
    for (const k of ['expression', 'expressions', 'quasis', 'arguments', 'elements', 'left', 'right', 'callee', 'object']) go(n[k])
  }; go(value); return { plain, local }
}
/** types: gli stili già noti. known: quale aspetto ha già avuto quale nome. */
export function titoli({ files, src, cwd, types = [], known = {}, tailwind: major }) {
  const list = [...new Set(sheets(src, cwd))], vars = cssVars(list), rules = new Map(), given = { ...known }, warn = [], out = new Map(), made = types.map(t => ({ ...t }))
  const testi = new Map(), tutte = f => { if (!testi.has(f)) testi.set(f, decls(readFileSync(f, 'utf8'))); return testi.get(f) }
  const read = f => { if (!rules.has(f)) rules.set(f, existsSync(f) ? decls(readFileSync(f, 'utf8')).filter(d => /^(font(-family|-size|-weight)?|line-height|letter-spacing|clip|clip-path|width)$/.test(d.prop) && !d.rules.some(r => /^@(font-face|supports|container|keyframes|theme|utility)/.test(r) || r.includes('&'))).map(d => ({ prop: d.prop, value: d.value.replace(/\s*!important\s*$/, '').trim(), media: d.rules.filter(r => /^@media/.test(r)), sels: d.rules.at(-1).replace(/\([^)]*\)/g, m => m.replace(/,/g, ' ')).split(',').map(s => s.trim()) })) : []); return rules.get(f) }
  // le variabili e il corpo base (quanto vale 1rem) possono cambiare con lo schermo; una variabile ridefinita dentro un elemento non si può sapere
  const alla = new Map(), qui = w => { if (alla.has(w)) return alla.get(w); const m = new Map(), dentro = new Set(); let corpo = '16px'
    for (const f of list) for (const d of tutte(f)) { const sel = d.rules.filter(r => !/^@(media|layer)/.test(r)), radice = sel.length === 1 && sel[0].split(',').every(x => /^\s*(:root|html|:host|:where\(:root\)|@theme\b.*)\s*$/.test(x)), q = d.rules.filter(r => /^@media/.test(r)).every(x => at(x, w)); if (!q) continue
      if (d.prop.startsWith('--')) { if (radice) m.set(d.prop, { value: d.value.replace(/\s*!important\s*$/, '').trim() }); else dentro.add(d.prop) } else if (radice && d.prop === 'font-size') corpo = d.value }
    for (const k of dentro) m.set(k, { value: 'ignoto' }); m.rem = 16; m.rem = pixel(corpo, w, m) || 16; alla.set(w, m); return m }
  const common = list.filter(f => !/\.module\./.test(f))
  /** L'aspetto di un titolo, su ogni dispositivo. null = c'è solo per chi ascolta la pagina. */
  const look = (t, cl, text) => {
    if (cl.plain.includes('sr-only')) return null
    const one = w => {
      const s = major || t === 'p' ? Object.fromEntries(PROPS.map(p => [p, 'inherit'])) : { 'font-family': 'inherit', 'font-size': { h1: '2em', h2: '1.5em', h3: '1.17em', h4: '1em', h5: '.83em', h6: '.67em' }[t], 'font-weight': '700', 'line-height': 'inherit', 'letter-spacing': 'inherit' }, box = {}, hits = []; let i = 0
      const pass = (file, names) => { for (const d of read(file)) { if (!d.media.every(q => at(q, w))) continue; let best = -1
        for (const sel of d.sels) { const parts = sel.split(/\s*[>+~]\s*|\s+/), last = parts.pop(), m = last.match(/^([a-z][a-z0-9]*|\*)?((?:\.[\w-]+)*)$/i); if (!m || !last || (m[1] && m[1] !== '*' && m[1] !== t)) continue
          const cs = m[2].split('.').filter(Boolean); if (!cs.every(c => names.includes(c)) || (!cs.length && (!m[1] || /\.module\./.test(file)))) continue
          // ".hero .title": vale se la classe di fuori compare nello stesso file
          if (parts.some(p => !/^[a-z]*(\.[\w-]+)*$/i.test(p) || p.split('.').slice(1).some(c => !text.includes(c)) || /^(\.dark|\.light)$/.test(p))) continue
          best = Math.max(best, (cs.length + parts.join('').split('.').length - 1) * 100 + (m[1] && m[1] !== '*' ? 1 : 0) + parts.filter(p => /^[a-z]/i.test(p)).length) }
        if (best >= 0) hits.push({ best, i: i++, d }) } }
      for (const f of common) pass(f, cl.plain); for (const f of new Set(cl.local.map(l => l.file))) pass(f, cl.local.filter(l => l.file === f).map(l => l.name))
      for (const { d } of hits.sort((a, b) => a.best - b.best || a.i - b.i)) if (d.prop === 'font') Object.assign(s, shorthand(d.value)); else if (PROPS.includes(d.prop)) s[d.prop] = d.value === 'bold' && d.prop === 'font-weight' ? '700' : d.value === 'normal' && d.prop === 'font-weight' ? '400' : d.value; else box[d.prop] = d.value
      if (major) { let lead; const order = c => { const b = c.match(/^(?:max-)?(sm|md|lg|xl|2xl):/); return b ? (c.startsWith('max-') ? -1 : 1) * AT[b[1]] : 0 }; for (const c of [...cl.plain].sort((a, b) => (order(a) === 0 ? -1 : 0) - (order(b) === 0 ? -1 : 0) || order(a) - order(b))) { const v = tailwind(c, w, vars); if (v?.lead) lead = v.lead; else if (v) Object.assign(s, v) } if (lead) s['line-height'] = lead }
      return box.clip || /inset\(50%/.test(box['clip-path'] ?? '') || box.width === '1px' ? null : s
    }
    const all = Object.fromEntries(WIDTHS.map(([d, w]) => [d, one(w)])); if (!all.base) return null
    const diff = (a, b) => Object.fromEntries(Object.entries(a).filter(([k, v]) => b[k] !== v)), da = { base: all.base }, put = (d, up) => { const x = all[d] && diff(all[d], up); if (x && Object.keys(x).length) da[d] = x }
    put('wide', all.base); put('tablet', all.base); put('landscape', all.tablet ?? all.base); put('mobile', all.landscape ?? all.base); return da
  }
  const spots = []
  for (const f of files) { const text = readFileSync(f, 'utf8'), m = mod(f); each(parseFile(text), n => {
    if (n.type !== 'JSXElement') return; const t = tag(n).replace(/^(motion|m)\./, ''); if (!LABEL[t]) return
    const as = n.openingElement.attributes, a = as.find(a => a.name?.name === 'className'), st = as.find(a => a.name?.name === 'style'); if (!a && as.some(a => a.type === 'JSXSpreadAttribute')) return
    const cl = classesOf(a?.value, m), named = text.slice(a?.start ?? 0, a?.end ?? 0).match(new RegExp(`\\bt-(${t}(?:-\\d+)?)\\b`))?.[1]
    let fixed = false; each(st?.value, p => { if (p.type === 'ObjectProperty' && /^(font(Family|Size|Weight)?|lineHeight|letterSpacing)$/.test(p.key.name ?? p.key.value ?? '')) fixed = true })
    if (fixed) { if (t !== 'p') warn.push(`${basename(f)}, riga ${n.loc.start.line}: un ${LABEL[t]} ha la misura scritta in style, resta com'è`); return }
    const da = look(t, cl, text); if (da) spots.push({ f, n, a, t, named, da, key: `${t} @${JSON.stringify(da)}` })
  }) }
  const where = l => [...new Set(l.map(s => basename(s.f).replace(/\.\w+$/, '').replace(/([a-z\d])([A-Z])/g, '$1-$2').replace(/[-_]+/g, ' ').toLowerCase()).map(x => x[0].toUpperCase() + x.slice(1)))].slice(0, 8)
  const misure = da => { const out = {}, largo = da.wide?.['font-size'] ?? da.base['font-size'], pw = /inherit|em$/.test(largo.replace(/rem/g, '')) ? NaN : pixel(largo, 1600, qui(1600)); if (Number.isFinite(pw)) out.wide = Math.round(pw * 10) / 10; let v = da.base['font-size'], last; for (const [d, w] of WIDTHS) { if (d === 'wide') continue; v = da[d]?.['font-size'] ?? v; if (/inherit|em$/.test(v.replace(/rem/g, ''))) continue; const x = pixel(v, w, qui(w)), n = Number.isFinite(x) ? Math.round(x * 10) / 10 : 0 /* 0 = si sa solo nella pagina */; if (n !== last) out[d] = last = n } if (out.wide === out.base) delete out.wide; return out }
  const big = da => pixel(da.base['font-size'], 1280, qui(1280)) || 0
  for (const t of Object.keys(LABEL)) {
    const all = spots.filter(s => s.t === t), groups = new Map(); for (const s of all) { const k = s.named ?? given[s.key] ?? s.key; (groups.get(k) ?? groups.set(k, []).get(k)).push(s) }
    const put = (id, name, l) => { let x = made.find(m => m.id === id); if (!x) made.push(x = { id, name, styles: { base: {} } }); x.da ??= l[0].da; x.px = misure(x.da); x.dove = where(l); for (const s of l) { s.id = id; if (!s.named) given[s.key] = id } }
    const rest = []; for (const [k, l] of groups) (made.some(m => m.id === k) ? put(k, '', l) : rest.push(l))
    rest.sort((a, b) => b.length - a.length || big(b[0].da) - big(a[0].da))
    // lo stile del livello c'è già ma senza aspetto (Tailwind, o un'importazione di prima): è quello più usato
    const old = made.find(m => m.id === t); if (rest.length && (!old || (!old.da && !groups.has(t)))) put(t, LABEL[t], rest.shift())
    for (const l of rest) {
      if (t === 'p' && l.length < 2) continue // un paragrafo che compare una volta sola non è uno stile del sito
      const a = big(l[0].da), b = big(made.find(m => m.id === t)?.da ?? l[0].da), base = `${LABEL[t]} ${!a || !b || a === b ? 'alternativo' : a > b ? 'grande' : 'piccolo'}`; let i = 2, name = base, j = 2; while (made.some(x => x.id === `${t}-${i}`)) i++; while (made.some(x => x.name === name)) name = `${base} ${j++}`
      put(`${t}-${i}`, name, l)
    }
  }
  for (const f of files) { const text = readFileSync(f, 'utf8'), edits = []
    for (const s of spots) { if (s.f !== f || s.named || !s.id) continue; const v = s.a?.value, name = `t-${s.id}`
      if (!s.a) edits.push({ start: s.n.openingElement.name.end, end: s.n.openingElement.name.end, t: ` className="${name}"` })
      else if (v?.type === 'StringLiteral') edits.push({ start: v.end - 1, end: v.end - 1, t: ` ${name}` })
      else if (v?.expression) edits.push({ start: v.start, end: v.end, t: `{[${text.slice(v.expression.start, v.expression.end)}, '${name}'].filter(Boolean).join(' ')}` }) }
    if (edits.length) out.set(f, cut(text, edits)) }
  const pos = x => { const [t, n] = x.id.split('-'), i = ORDER.indexOf(t); return (i < 0 ? 99 : i) * 100 + (+n || 0) }
  return { types: made.sort((a, b) => pos(a) - pos(b)), given, out, warn }
}
