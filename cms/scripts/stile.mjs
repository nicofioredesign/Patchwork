/** Palette e stili di testo di un sito già fatto, dalle variabili CSS e dalle classi di Tailwind delle sezioni importate.
 *  A schermo non cambia nulla: i colori diventano variabili con lo stesso valore, i testi ricevono un nome (t-h2) e nessuna misura. */
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { found, mod, parseFile, place, tag } from './read.mjs'

const SKIP = /^(node_modules|\..*|cms|cms-studio|dist|out|build|coverage)$/, noComments = t => t.replace(/\/\*[^]*?\*\//g, '')
const tree = (dir, ok, out = []) => { let l = []; try { l = readdirSync(dir, { withFileTypes: true }) } catch { return out } for (const e of l) { const f = join(dir, e.name); if (e.isDirectory()) { if (!SKIP.test(e.name)) tree(f, ok, out) } else if (ok.test(e.name)) out.push(f) } return out }

/* ---------- colori ---------- */
const HEX = /^#([\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})$/i, FN = /^(rgba?|hsla?|oklch|oklab|lab|lch|color)\([^()]+\)$/i
export const isColor = v => HEX.test(v) || FN.test(v)
/** Lo stesso colore scritto in modi diversi è uno solo. */
export function norm(v) {
  v = v.trim().toLowerCase(); if (HEX.test(v)) return v.length < 6 ? '#' + [...v.slice(1)].map(c => c + c).join('') : v
  const m = v.match(/^rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)\s*\)$/); return m ? '#' + m.slice(1).map(n => Math.min(255, +n).toString(16).padStart(2, '0')).join('') : v.replace(/\s*,\s*/g, ', ').replace(/\s+/g, ' ')
}
/** Un nome che si capisce, dal colore: "Verde scuro". */
export function nameOf(v) {
  let h, s, l
  if (v.startsWith('#')) { const [r, g, b] = [1, 3, 5].map(i => parseInt(v.slice(i, i + 2), 16) / 255), hi = Math.max(r, g, b), lo = Math.min(r, g, b), d = hi - lo; l = (hi + lo) / 2; s = d ? d / (1 - Math.abs(2 * l - 1)) : 0; h = d ? (hi === r ? ((g - b) / d + 6) % 6 : hi === g ? (b - r) / d + 2 : (r - g) / d + 4) * 60 : 0; if (d < .04) s = 0 }
  else { const m = v.match(/^(oklch|hsla?)\(\s*([\d.]+)(%|deg)?[\s,]+([\d.]+)%?[\s,]+([\d.]+)(%|deg)?/); if (!m) return 'Colore'; if (m[1] === 'oklch') { l = m[3] === '%' ? +m[2] / 100 : +m[2]; s = +m[4] < .02 ? 0 : 1; h = (+m[5] + 335) % 360; l = Math.min(1, l * l * 1.05) } else { h = +m[2]; s = +m[4] / 100; l = +m[5] / 100 } }
  if (l > .985) return 'Bianco'; if (l < .035) return 'Nero'
  const tone = l < .25 ? ' scuro' : l > .82 ? ' chiaro' : ''
  if (s < .08) return `Grigio${tone}`; if (l > .9) return h > 20 && h < 75 ? 'Crema' : `${hue(h)} chiaro`; if (h > 12 && h < 45 && l < .35) return 'Marrone'
  return hue(h) + tone
}
const hue = h => h < 14 || h >= 345 ? 'Rosso' : h < 42 ? 'Arancio' : h < 68 ? 'Giallo' : h < 165 ? 'Verde' : h < 195 ? 'Turchese' : h < 255 ? 'Blu' : h < 290 ? 'Viola' : 'Rosa'
const slug = s => s.toLowerCase().normalize('NFD').replace(/[^\w]+/g, '-').replace(/^-|-$/g, '')
const WORDS = { background: 'Sfondo', foreground: 'Testo', primary: 'Principale', 'primary-foreground': 'Testo su principale', secondary: 'Secondario', 'secondary-foreground': 'Testo su secondario', muted: 'Fondo tenue', 'muted-foreground': 'Testo tenue', accent: 'Accento', 'accent-foreground': 'Testo su accento', card: 'Riquadri', 'card-foreground': 'Testo nei riquadri', popover: 'Menu', 'popover-foreground': 'Testo nei menu', destructive: 'Errore', border: 'Bordi', input: 'Bordo dei campi', ring: 'Contorno attivo', radius: 'Raggio degli angoli', brand: 'Marchio', 'font-sans': 'Testi', 'font-body': 'Testi', 'font-text': 'Testi', 'font-display': 'Titoli', 'font-heading': 'Titoli', 'font-title': 'Titoli', 'font-serif': 'Serif', 'font-mono': 'Codice' }
const title = n => { const k = n.replace(/^--(color-)?/, ''); if (WORDS[k]) return WORDS[k]; const x = k.replace(/[-_]+/g, ' ').trim(); return x.charAt(0).toUpperCase() + x.slice(1) }

/** Le variabili dichiarate nei CSS del sito: dove, con che valore, e se altrove cambiano (tema scuro, dispositivi). */
export function cssVars(files) {
  const vars = new Map()
  for (const f of files) {
    const t = noComments(readFileSync(f, 'utf8')), stack = []; let from = 0
    for (let i = 0; i < t.length; i++) {
      const c = t[i]; if (c === '"' || c === "'") { i = t.indexOf(c, i + 1); if (i < 0) break; continue } if (c !== '{' && c !== '}' && c !== ';') continue
      const s = t.slice(from, i).trim(); from = i + 1
      if (c === '{') { stack.push(s); continue }
      const m = s.match(/^(--[\w-]+)\s*:\s*([^]+)$/)
      if (m) {
        const where = stack.filter(x => !/^@layer/.test(x)), top = where.at(-1) ?? '', v = vars.get(m[1]) ?? { name: m[1], value: null, at: '', other: [] }
        const home = where.length === 1 && (/^(:root|html|:root\s*,\s*:host|:where\(:root\))$/.test(top) ? 'root' : /^@theme\b/.test(top) ? (/inline/.test(top) ? 'inline' : 'theme') : '')
        if (home) { v.value = m[2].trim(); v.at = home } else v.other.push(where.join(' ')); vars.set(m[1], v)
      }
      if (c === '}') stack.pop()
    }
  }
  return vars
}

export const each = (n, fn) => { if (!n || typeof n !== 'object') return; if (Array.isArray(n)) return n.forEach(x => each(x, fn)); if (n.type) fn(n); for (const k of Object.keys(n)) if (!/^(loc|start|end|extra|leadingComments|trailingComments|innerComments|tokens|errors)$/.test(k)) each(n[k], fn) }
export const cut = (text, edits) => { let s = '', at = 0; for (const e of edits.sort((a, b) => a.start - b.start || a.end - b.end)) { if (e.start < at) continue; s += text.slice(at, e.start) + e.t; at = e.end } return s + text.slice(at) }
const ARB = /([\w-]+)-\[(#[\da-f]{3,8}|(?:rgba?|hsla?|oklch|oklab)\([^\s\][()]+\))\](\/(?:\d+(?:\.\d+)?|\[[^\]\s]+\]))?(?![\w-])/gi, PAINT = /(^|:|-)?(bg|text|border(?:-[xytblrse])?|from|via|to|ring|ring-offset|outline|fill|stroke|divide|decoration|accent|caret|placeholder|shadow)$/
const plainOf = v => norm(v.replace(/_/g, ' '))

/* ---------- testi ---------- */
const KIND = /^(?:text-(?:xs|sm|base|lg|\d?xl|\[(?!#|rgb|hsl|okl|color:|var\()[^\]]+\])(?:\/\S+)?|font-(?:thin|extralight|light|normal|medium|semibold|bold|extrabold|black|sans|serif|mono|heading|display|\[[^\]]+\])|leading-\S+|tracking-\S+)$/
const bare = c => c.replace(/^(?:[^\s[\]:]+:|\[[^\]]+\]:)+/, ''), typo = css => css.split(/\s+/).filter(c => c && KIND.test(bare(c)))
const STEPS = { xs: 12, sm: 14, base: 16, lg: 18, xl: 20, '2xl': 24, '3xl': 30, '4xl': 36, '5xl': 48, '6xl': 60, '7xl': 72, '8xl': 96, '9xl': 128 }
const px = l => { let big = 0; for (const c of l) { const m = bare(c).match(/^text-(?:(\w+)|\[(?:length:)?(?:clamp\(.*?,)?([\d.]+)(px|rem|em|vw)?.*\])/); if (m) big = Math.max(big, m[1] ? STEPS[m[1]] ?? 0 : +m[2] * ({ rem: 16, em: 16, vw: 12.8 }[m[3]] ?? 1)) } return big }
const LABEL = { h1: 'H1', h2: 'H2', h3: 'H3', h4: 'H4', h5: 'H5', h6: 'H6', p: 'Paragrafo' }

/** files: le copie appena scritte. known: ciò che avevamo già dato in importazioni precedenti. */
export function siteStyle({ files, src, cwd, tokens, types, known, tailwind, deps, wraps = [] }) {
  const warn = [], add = [], out = new Map(), uid = () => 't' + Math.random().toString(36).slice(2, 9)
  const cssFiles = [...new Set([...tree(src, /\.(css|scss)$/i), ...['app', 'styles'].flatMap(d => tree(join(cwd, d), /\.(css|scss)$/i))])], vars = cssVars(cssFiles), code = tree(src, /\.[jt]sx?$/), all = code.map(f => { try { return readFileSync(f, 'utf8') } catch { return '' } }).join('\n'), css = cssFiles.map(f => noComments(readFileSync(f, 'utf8'))).join('\n')

  /* 1. le variabili che il sito ha già: si prendono solo quelle usate davvero */
  const dark = 'next-themes' in deps || /classList\.(add|toggle)\(\s*['"]dark['"]|<html[^>]*className=[^>]*\bdark\b|data-theme=/.test(all), used = v => {
    const n = v.name.slice(2), through = [...vars.values()].filter(x => x.at !== 'root' && x.value?.includes(`var(${v.name})`)).map(x => x.name)
    const util = x => { const m = x.match(/^--color-(.+)$/); return m && new RegExp(`-${m[1]}(?![\\w-])`).test(`${all}\n${css.replace(/--[\w-]+\s*:[^;]+;/g, '')}`) }
    if (n === 'radius' || through.some(t => /^--radius/.test(t))) return /\brounded-(sm|md|lg|xl|[2-4]xl)\b/.test(all) || all.includes(`var(${v.name})`)
    if (/^font-/.test(n) && new RegExp(`\\b${n}(?![\\w-])`).test(all)) return true
    return all.includes(`var(${v.name})`) || new RegExp(`(?<!--[\\w-]*\\s*:[^;{}]*)var\\(${v.name}\\b`).test(css.replace(/@theme[^{]*\{[^}]*\}/g, '')) || util(v.name) || through.some(util)
  }, triplet = []
  const mine = new Map(tokens.map(t => [t.cssVar, t])), taken = new Set([...vars.keys(), ...mine.keys()]), themed = []
  for (const v of vars.values()) {
    if (!v.value || v.at === 'inline' || mine.has(v.name) || !used(v)) continue
    const kind = isColor(v.value) || /^(white|black)$/.test(v.value) ? 'color' : /^(-?[\d.]+(px|rem|em|vw|vh|ch)|clamp\([^;]+\))$/.test(v.value) ? 'size' : /^--(font|ff)(?!-(size|weight|feature|variation))/.test(v.name) && /^[^()]+$/.test(v.value) && /(serif|monospace|system-ui)$/.test(v.value) ? 'font' : null
    if (!kind) { if (/^[\d.]+(deg)? [\d.]+% [\d.]+%$/.test(v.value)) triplet.push(v.name); continue }
    // se il valore cambia nel tema scuro o su un dispositivo, scriverlo dallo studio lo bloccherebbe
    if (v.other.some(w => /@media|@container|@supports/.test(w)) || (dark && v.other.length)) { themed.push(v.name); continue }
    const t = { id: uid(), kind, name: title(v.name), cssVar: v.name, value: v.value }; let n = 2; const base = t.name; while (add.some(x => x.name === t.name)) t.name = `${base} ${n++}`; add.push(t); mine.set(v.name, t)
  }
  if (themed.length) warn.push(`${themed.length === 1 ? 'Una variabile cambia' : `${themed.length} variabili cambiano`} con il tema scuro o sui dispositivi: ${themed.length === 1 ? 'resta' : 'restano'} nel codice (${themed.slice(0, 4).join(', ')}${themed.length > 4 ? '…' : ''})`)
  if (triplet.length) warn.push(`Colori scritti come tre numeri (${triplet.slice(0, 4).join(', ')}${triplet.length > 4 ? '…' : ''}): per averli in palette vanno riscritti come hsl(…)`)

  /* 2. i colori scritti a mano nelle sezioni importate */
  const texts = new Map(files.map(f => [f, readFileSync(f, 'utf8')])), asts = new Map(files.map(f => [f, parseFile(texts.get(f))])), hits = new Map(), ok = (pre, alpha) => PAINT.test(pre.split(':').at(-1)) && !(alpha && tailwind === 3)
  const see = v => { const k = plainOf(v); if (isColor(k)) hits.set(k, (hits.get(k) ?? 0) + 1) }
  const strings = f => { const l = []; each(asts.get(f), n => { if (n.type === 'StringLiteral' || n.type === 'TemplateElement') l.push(n) }); return l }
  /** Colori fuori dalle classi: style={{ color: '#…' }} e fill="#…" */
  const styled = f => { const l = []; each(asts.get(f), n => { if (n.type !== 'JSXAttribute') return; const k = n.name.name; if (/^(fill|stroke|stopColor|color)$/.test(k) && n.value?.type === 'StringLiteral' && isColor(n.value.value)) l.push([n.value, true]); if (k === 'style') each(n.value, p => { if (p.type === 'ObjectProperty' && p.value.type === 'StringLiteral' && /color|^background|^border|^fill$|^stroke$|^outline|shadow/i.test(p.key.name ?? p.key.value ?? '') && /#[\da-f]{3,8}\b/i.test(p.value.value)) l.push([p.value, false]) }) }); return l }
  for (const f of files) { if (tailwind) for (const n of strings(f)) for (const m of texts.get(f).slice(n.start, n.end).matchAll(ARB)) if (ok(m[1], m[3])) see(m[2]); for (const [n] of styled(f)) for (const m of n.value.matchAll(/#[\da-f]{3,8}\b/gi)) see(m[0]) }
  if (tailwind) for (const w of wraps) for (const m of (w.css ?? '').matchAll(ARB)) if (ok(m[1], m[3])) see(m[2])
  const byValue = new Map([...tokens, ...add].filter(t => t.kind === 'color').map(t => [norm(t.value), t])), order = [...hits].sort((a, b) => b[1] - a[1]), min = order.length > 16 ? 2 : 1
  for (const [v, n] of order.slice(0, 32)) if (!byValue.has(v) && n >= min) {
    const base = nameOf(v); let name = base, i = 2; while ([...tokens, ...add].some(t => t.name === name) || taken.has(`--${slug(name)}`)) name = `${base} ${i++}`
    const t = { id: uid(), kind: 'color', name, cssVar: `--${slug(name)}`, value: v }; taken.add(t.cssVar); add.push(t); byValue.set(v, t)
  }
  const swap = s => s.replace(ARB, (m, pre, v, alpha) => { const t = ok(pre, alpha) && byValue.get(plainOf(v)); return t ? `${pre}-[color:var(${t.cssVar})]${alpha ?? ''}` : m })

  /* 3. H1, H2, H3 e paragrafi: chi ha le stesse classi di testo è lo stesso stile */
  const groups = new Map(), spots = [], given = { ...known }
  if (tailwind) {
    for (const f of files) each(asts.get(f), n => {
      if (n.type !== 'JSXElement') return; const t = tag(n).replace(/^(motion|m)\./, ''); if (!LABEL[t]) return
      const a = n.openingElement.attributes.find(a => a.name?.name === 'className'), e = a?.value?.type === 'JSXExpressionContainer' ? a.value.expression : a?.value, lit = !a ? null : e?.type === 'StringLiteral' ? e : e?.type === 'CallExpression' && e.arguments[0]?.type === 'StringLiteral' ? e.arguments[0] : undefined
      if (lit === undefined || /\bt-(h[1-6]|p)\b/.test(lit?.value ?? '')) return
      const key = typo(lit?.value ?? '').sort().join(' '), g = groups.get(`${t} ${key}`) ?? { tag: t, key, n: 0, big: px(key.split(' ')) }; g.n++; groups.set(`${t} ${key}`, g); spots.push({ f, n, lit, g })
    })
    const made = [...types]
    for (const t of Object.keys(LABEL)) {
      const l = [...groups.values()].filter(g => g.tag === t).sort((a, b) => b.n - a.n || b.big - a.big), old = made.some(x => x.id === t); let main = l.find(g => given[`${t} ${g.key}`] === t) ?? (old ? null : (t === 'p' && l.find(g => !g.big)) || l[0])
      for (const g of l) {
        const k = `${t} ${g.key}`; if (given[k] && made.some(x => x.id === given[k])) { g.id = given[k]; continue }
        if (g === main) { g.id = t; made.push({ id: t, name: LABEL[t], styles: { base: {} }, ...(g.key ? { css: g.key } : {}) }); given[k] = t; continue }
        // un paragrafo che compare una volta sola non è uno stile del sito
        if (t === 'p' && (!g.key || (g.n < 2 && l.length > 6))) continue
        const first = main?.big || (t === 'p' ? 16 : 0), word = !g.big || !first || g.big === first ? 'alternativo' : g.big > first ? 'grande' : 'piccolo', base = `${LABEL[t]} ${word}`; let i = 2, name = base, j = 2; while (made.some(x => x.id === `${t}-${i}`)) i++; while (made.some(x => x.name === name)) name = `${base} ${j++}`
        g.id = `${t}-${i}`; made.push({ id: g.id, name, styles: { base: {} }, ...(g.key ? { css: g.key } : {}) }); given[k] = g.id
      }
    }
    const at = x => { const [t, n] = x.id.split('-'), i = ['h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'lead', 'p', 'small'].indexOf(t); return (i < 0 ? 99 : i) * 100 + (+n || 0) }; types = made.sort((a, b) => at(a) - at(b))
  }
  for (const f of files) {
    const text = texts.get(f), edits = [], tagged = new Map(spots.filter(s => s.f === f && s.g.id).map(s => [s.lit ?? s.n, s]))
    for (const s of tagged.values()) if (!s.lit && (s.g.key || s.g.id !== s.g.tag)) edits.push({ start: s.n.openingElement.name.end, end: s.n.openingElement.name.end, t: ` className="t-${s.g.id}"` })
    if (tailwind) for (const n of strings(f)) { const old = text.slice(n.start, n.end), s = tagged.get(n); let now = swap(old); if (s && (s.g.key || s.g.id !== s.g.tag)) now = now.slice(0, -1) + ` t-${s.g.id}` + now.slice(-1); if (now !== old) edits.push({ start: n.start, end: n.end, t: now }) }
    for (const [n] of styled(f)) { const now = text.slice(n.start, n.end).replace(/#[\da-f]{3,8}\b/gi, m => { const t = byValue.get(norm(m)); return t ? `var(${t.cssVar})` : m }); edits.push({ start: n.start, end: n.end, t: now }) }
    const done = cut(text, edits); if (done !== text) out.set(f, done)
  }
  if (tailwind) for (const w of wraps) if (w.css) w.css = swap(w.css)

  /* 4. colori rimasti nei componenti condivisi, che l'importazione non copia */
  const rest = new Map(), near = new Set(), reach = [...files]; while (reach.length) { const m = mod(reach.pop()); for (const i of m.imports.values()) { if (!/^(\.|@\/|~\/)/.test(i.from)) continue; const f = found(place(m, i.from, found)); if (f && !near.has(f) && !/[\\/]cms[\\/]/.test(relative(src, f).replace(/^/, '/'))) { near.add(f); reach.push(f) } } }
  for (const f of near) { const t = readFileSync(f, 'utf8'); for (const m of t.matchAll(ARB)) { const k = byValue.get(plainOf(m[2])); if (k && ok(m[1], m[3])) rest.set(f, (rest.get(f) ?? new Set()).add(k.cssVar)) } }
  return { add, types, given, out, warn, rest, colors: order.length }
}

/* ---------- colori e misure dei fogli di stile ---------- */
/** Ogni dichiarazione di un foglio CSS, con le regole che la contengono. I commenti e le stringhe restano fuori. */
export function decls(t) {
  const out = [], stack = []; let from = 0, deep = 0
  for (let i = 0; i < t.length; i++) {
    const c = t[i]
    if (c === '/' && t[i + 1] === '*') { const e = t.indexOf('*/', i + 2); if (e < 0) break; if (!t.slice(from, i).trim()) from = e + 2; i = e + 1; continue }
    if (c === '"' || c === "'") { let e = i + 1; while (e < t.length && t[e] !== c) e += t[e] === '\\' ? 2 : 1; i = e; continue }
    if (c === '(') deep++; if (c === ')') deep = Math.max(0, deep - 1); if (deep) continue
    if (c === '{') { stack.push(t.slice(from, i).replace(/\/\*[^]*?\*\//g, '').trim()); from = i + 1; continue }
    if (c !== ';' && c !== '}') continue
    const m = t.slice(from, i).match(/^(\s*(?:\/\*[^]*?\*\/\s*)*)([-\w]+)\s*:\s*([^]+)$/)
    if (m && stack.length) out.push({ prop: m[2].toLowerCase(), start: i - m[3].length, end: i, value: m[3], rules: [...stack] })
    from = i + 1; if (c === '}') stack.pop()
  }
  return out
}
export const sheets = (src, cwd) => [...new Set([...tree(src, /\.css$/i), ...['app', 'styles'].flatMap(d => tree(join(cwd, d), /\.css$/i))])].filter(f => !/[\\/]importati[\\/]/.test(f))
const COLOR = /#[\da-f]{3,8}\b|\b(?:rgba?|hsla?|oklch|oklab)\((?!\s*from\b)[^()]+\)/gi, SIZE = /(?<![\w.#-])(\d*\.?\d+)(px|rem)\b/g
const FAMILY = [[/^font-size$/, 'testo', 'Testo', 2, 14], [/^border(-\w+)*-radius$/, 'raggio', 'Raggio', 2, 6], [/^((row-|column-)?gap|padding(-\w+)*|margin(-\w+)*)$/, 'spazio', 'Spazio', 3, 12]]
/** Nel foglio il valore resta scritto accanto: color: var(--nero, #111). Senza lo studio, quindi, non cambia nulla. */
export function cssStyle({ src, cwd, tokens }) {
  const files = sheets(src, cwd).map(f => { const text = readFileSync(f, 'utf8'); return { f, text, l: decls(text).filter(d => !d.prop.startsWith('--') && !d.rules.some(r => /^@(font-face|property|theme|import|counter-style)/.test(r))) } })
  const vars = cssVars(sheets(src, cwd)), taken = new Set([...vars.keys(), ...tokens.map(t => t.cssVar)]), add = [], out = new Map(), uid = () => 't' + Math.random().toString(36).slice(2, 9)
  const colors = new Map(), sizes = new Map(), famOf = p => FAMILY.find(x => x[0].test(p)), clean = v => v.replace(/url\([^)]*\)|"[^"]*"|'[^']*'|var\([^()]*\)/g, m => ' '.repeat(m.length))
  const px = (n, u) => `${+n}${u}`
  for (const { l } of files) for (const d of l) { const v = clean(d.value); for (const m of v.matchAll(COLOR)) { const k = norm(m[0]); if (isColor(k) && !/^#?0{8}$|transparent/.test(k)) colors.set(k, (colors.get(k) ?? 0) + 1) } const fam = famOf(d.prop); if (fam) for (const m of v.matchAll(SIZE)) if (+m[1] > 0 && !/calc|clamp|min\(|max\(/.test(v)) { const k = `${fam[1]} ${px(m[1], m[2])}`; sizes.set(k, (sizes.get(k) ?? 0) + 1) } }
  const own = new Map(tokens.filter(t => t.kind === 'color' && !vars.get(t.cssVar)?.other.length).map(t => [norm(t.value), t.cssVar])), named = new Map(), names = new Set(tokens.map(t => t.name))
  const token = (kind, base, value) => { let name = base, i = 2; while (names.has(name) || taken.has(`--${slug(name)}`)) name = `${base} ${i++}`; names.add(name); const t = { id: uid(), kind, name, cssVar: `--${slug(name)}`, value }; taken.add(t.cssVar); add.push(t); return t.cssVar }
  const order = [...colors].sort((a, b) => b[1] - a[1]), min = order.length > 24 ? 2 : 1; for (const [v, n] of order.slice(0, 40)) if (own.has(v)) named.set(v, own.get(v)); else if (n >= min) named.set(v, token('color', nameOf(v), v))
  for (const [, id, label, few, most] of FAMILY) for (const [k] of [...sizes].filter(([k, n]) => k.startsWith(id + ' ') && n >= few).sort((a, b) => b[1] - a[1]).slice(0, most).sort((a, b) => parseFloat(a[0].slice(id.length + 1)) * (a[0].endsWith('rem') ? 16 : 1) - parseFloat(b[0].slice(id.length + 1)) * (b[0].endsWith('rem') ? 16 : 1))) { const v = k.slice(id.length + 1); named.set(k, token('size', `${label} ${v.replace('px', '').replace(/(\d)\.(\d)/, '$1,$2').replace('rem', ' rem')}`, v)) }
  for (const { f, text, l } of files) {
    const edits = []
    for (const d of l) { const v = clean(d.value), fam = famOf(d.prop), safe = !/calc|clamp|min\(|max\(/.test(v)
      for (const m of v.matchAll(COLOR)) { const c = named.get(norm(m[0])); if (c) edits.push({ start: d.start + m.index, end: d.start + m.index + m[0].length, t: `var(${c}, ${m[0]})` }) }
      if (fam && safe) for (const m of v.matchAll(SIZE)) { const c = named.get(`${fam[1]} ${px(m[1], m[2])}`); if (c && v[m.index - 1] !== '-') edits.push({ start: d.start + m.index, end: d.start + m.index + m[0].length, t: `var(${c}, ${m[0]})` }) } }
    if (edits.length) out.set(f, cut(text, edits))
  }
  return { add, out }
}
/** Le colonne del sito per ogni dispositivo, dalle griglie dei fogli di stile e dalle classi di Tailwind. Senza, lo studio le misura sulla pagina aperta. */
export function griglia({ src, cwd }) {
  const vars = cssVars(sheets(src, cwd)), W = { wide: 1600, base: 1440, tablet: 834, landscape: 667, mobile: 390 }, votes = {}
  const num = (v, w, deep = 0) => { v = (v ?? '').trim(); const m = v.match(/^(-?\d*\.?\d+)(px|rem|em|vw|%)?$/); if (m) return Math.round(+m[1] * ({ rem: 16, em: 16, vw: w / 100, '%': w / 100 }[m[2]] ?? 1)); const r = v.match(/^var\((--[\w-]+)(?:\s*,\s*([^]+))?\)$/); if (r && deep < 6) return num(vars.get(r[1])?.value ?? r[2], w, deep + 1); const c = v.match(/^clamp\(([^,]+),([^,]+),([^,]+)\)$/); if (c) { const [a, b, z] = c.slice(1).map(x => num(x, w, deep + 1)); return [a, z].every(Number.isFinite) ? Math.max(a, Math.min(Number.isFinite(b) ? b : z, z)) : NaN } return NaN }
  const device = rules => { const q = rules.filter(r => /^@media/.test(r)).join(' '), hi = q.match(/max-width\s*:\s*(\d+)|width\s*<=?\s*(\d+)/), lo = q.match(/min-width\s*:\s*(\d+)|width\s*>=?\s*(\d+)/), n = m => m && +(m[1] ?? m[2]); if (hi) return n(hi) <= 640 ? 'mobile' : n(hi) <= 767 ? 'landscape' : n(hi) <= 1100 ? 'tablet' : 'base'; if (lo) return n(lo) >= 1440 ? 'wide' : 'base'; return /@media/.test(q) && !/screen|all/.test(q) ? null : '' }
  const vote = (d, key, v, w = 1) => { if (!Number.isFinite(v) || v < 0) return; const m = ((votes[d] ??= {})[key] ??= new Map()); m.set(v, (m.get(v) ?? 0) + w) }
  const rules = new Map(); for (const f of sheets(src, cwd)) for (const d of decls(readFileSync(f, 'utf8'))) { const k = `${f}|${d.rules.join('|')}`; (rules.get(k) ?? rules.set(k, { rules: d.rules, p: {} }).get(k)).p[d.prop] = d.value.trim() }
  const grids = new Set()
  for (const { rules: r, p } of rules.values()) {
    const d = device(r), c = (p['grid-template-columns'] ?? '').match(/repeat\(\s*(\d+|var\(--[\w-]+\))\s*,/), sel = r.at(-1); if (d === null) continue; const dev = d || 'base', w = W[dev]
    const n = c && num(c[1], w); if (n >= 2 && n <= 24) { grids.add(sel); vote(dev, 'cols', n, n >= 6 ? 3 : 1) }
    if ((n >= 2 && n <= 24) || grids.has(sel)) { const g = (p['column-gap'] ?? p.gap ?? '').split(/\s+(?![^(]*\))/).at(-1); vote(dev, 'gap', num(g, w), n >= 6 ? 3 : 1); const pad = p['padding-inline'] ?? p['padding-left'] ?? (p.padding ?? '').split(/\s+(?![^(]*\))/)[(p.padding ?? '').includes(' ') ? 1 : 0]; const s = num(pad, w); if (s) vote(dev, 'side', s, 2) }
  }
  const code = tree(src, /\.[jt]sx$/).filter(f => !/[\\/](importati|cms)[\\/]/.test(f)).map(f => readFileSync(f, 'utf8')).join('\n')
  for (const m of code.matchAll(/(?<![\w-])(?:(sm|md|lg|xl|2xl):)?grid-cols-(\d+)/g)) vote(!m[1] ? 'mobile' : /sm|md/.test(m[1]) ? 'tablet' : 'base', 'cols', +m[2])
  const best = m => m && [...m].sort((a, b) => b[1] - a[1] || b[0] - a[0])[0][0], out = {}
  for (const [d, v] of Object.entries(votes)) { const cols = best(v.cols), gap = best(v.gap), side = best(v.side); if (!cols || (cols === 1 && d !== 'mobile')) continue; out[d] = { cols, ...(gap !== undefined ? { gap } : {}), ...(side !== undefined ? { side } : {}) } }
  return out
}
