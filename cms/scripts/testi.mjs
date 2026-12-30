/** Avvolge i testi italiani dello studio in __t(): solo quelli che hanno una traduzione in cms/lingue.
 *  Non tocca chiavi, confronti, classi e tipi: ciò che il codice confronta deve restare uguale. */
import { createRequire } from 'node:module'
import { readdirSync, readFileSync } from 'node:fs'
import { basename } from 'node:path'
import { fileURLToPath } from 'node:url'

const { parse } = createRequire(import.meta.url)('next/dist/compiled/babel/parser')
const dir = fileURLToPath(new URL('../lingue/', import.meta.url))
export const lingue = Object.fromEntries(readdirSync(dir).filter(f => f.endsWith('.json')).map(f => [f.slice(0, -5), JSON.parse(readFileSync(dir + f, 'utf8'))]))
const NOTE = new Set(Object.values(lingue).flatMap(Object.keys))
const LIBERI = /^(className|id|key|type|href|src|role|htmlFor|target|rel|name|style|value|d|viewBox|kind|mode)$|^data-/
/** valori che fanno anche da chiave: si traducono dove si mostrano, con tr() */
const CHIAVI = { 'tecnologie.tsx': ['Online', 'Servizi', 'Base', 'Stile', 'Componenti', 'Animazioni', '3D', 'Icone', 'Contenuti', 'Lingue', 'Strumenti', 'Installate ma non usate'], 'agent.ts': null }
/** minuscole che si vedono anche fuori dai casi riconosciuti da schermo() */
const VISTE = { 'charts.tsx': 'lun mar mer gio ven sab dom', 'stats.tsx': 'lun mar mer gio ven sab dom arrivi', 'motion.tsx': 'inizio metà fine', 'assist.ts': 'fatto', 'backup.tsx': 'pagina pagine', 'fields.tsx': 'nessuno', 'grid.tsx': 'no', 'right.tsx': 'tutte automatico', 'pannelli.tsx': 'ritorna cambia sparisce', 'seo.tsx': 'descrizione immagine indirizzo foto', 'common.ts': 'scaduto', 'contacts.ts': 'nome', 'stats.ts': 'pulsante domanda modulo riquadro oggi', 'style.tsx': 'fluido sopra destra sotto sinistra', 'collections.tsx': 'testo voce' }
const testoJsx = s => { const l = s.split(/\r?\n/); return l.map((x, i) => (i ? x.replace(/^[ \t]+/, '') : x)).map((x, i) => (i < l.length - 1 ? x.replace(/[ \t]+$/, '') : x)).filter(Boolean).join(' ') }

/** visto(testo, perché) riceve i testi che restano com'erano: serve al controllo dei buchi. */
export function traduci(code, file, visto) {
  const nome = basename(file), ast = parse(code, { sourceType: 'module', plugins: ['typescript', ...(file.endsWith('x') ? ['jsx'] : [])] }), edits = [], edit = (a, b, t) => edits.push([a, b, t]), q = JSON.stringify
  const chiave = s => s.replace(/\s+/g, ' ').trim()
  /** minuscola da sola ("voce", "va"): può essere un identificativo, vale solo se finisce a schermo */
  const schermo = up => { let vista = false; for (let i = up.length - 1; i >= 0; i--) { const [n, k] = up[i]; if (/Function|Statement|Declaration/.test(n.type)) break; if (n.type === 'JSXAttribute') return !LIBERI.test(n.name.name) && vista; if (n.type === 'ConditionalExpression' && k === 'test') return false; if (n.type === 'CallExpression' && k === 'arguments' && n.callee.type === 'MemberExpression') return false; if (n.type === 'ConditionalExpression' || n.type === 'LogicalExpression' || n.type === 'BinaryExpression') { vista = true; if (n.type === 'BinaryExpression' && n.operator !== '+') return false } if (n.type === 'TemplateLiteral') vista = true; if (/^JSX(Element|Fragment)$/.test(n.type)) return true } return vista && up.some(([n]) => n.type === 'TemplateLiteral') }
  const fermo = (n, up) => {
    const [p, k] = up.at(-1) ?? [], [g] = up.at(-2) ?? []
    if (!p) return true
    if (/^(ImportDeclaration|ExportNamedDeclaration|ExportAllDeclaration|ImportExpression|Directive|SwitchCase)$/.test(p.type) && k !== 'consequent') return true
    if (/Property$|Method$/.test(p.type) && k === 'key' && !p.computed) return true
    if (/Property$/.test(p.type) && k === 'value' && /^(group|id|type|kind|key|t|op|cat)$/.test(p.key.name ?? '')) return true
    if (/^(BinaryExpression)$/.test(p.type) && p.operator !== '+') return true
    if (/^(Optional)?MemberExpression$/.test(p.type)) return true
    if (p.type === 'CallExpression' && k === 'arguments' && p.callee.type === 'MemberExpression' && /^(includes|has|get|startsWith|endsWith|indexOf|test|match|split|querySelector|querySelectorAll|closest|addEventListener|removeEventListener|getItem|setItem)$/.test(p.callee.property.name ?? '')) return true
    if (p.type === 'ArrayExpression' && g?.type === 'MemberExpression' && /^(includes|indexOf)$/.test(g.property.name ?? '')) return true
    if (p.type === 'TaggedTemplateExpression') return true
    for (let i = up.length - 1; i >= 0; i--) { const [x] = up[i]; if (/Function/.test(x.type)) break; if (x.type === 'JSXAttribute') { if (/^(className|id|key|href|src|htmlFor|style)$|^data-/.test(x.name.name)) return true; break } }
    return false
  }
  const nota = (t, n, up) => {
    const k = chiave(t); if (!/\p{L}{2}/u.test(k)) return null
    if (fermo(n, up)) return null
    if (CHIAVI[nome]?.includes(k)) return null
    if (CHIAVI[nome] === null) { const [p, w] = up.at(-1); if (!(p.type === 'CallExpression' && p.callee.name === 'tool' && w === 'arguments' && p.arguments[1] === n)) return null }
    if (!NOTE.has(k)) { visto?.(k, up); return null }
    if (/^[a-zà-ù]+$/.test(k) && n.type !== 'JSXText' && !schermo(up) && !VISTE[nome]?.split(' ').includes(k)) { visto?.(k, up); return null }
    return k
  }
  const lati = (t, x) => { const a = /^\s/.test(t) ? '" "+' : '', b = /\s$/.test(t) ? '+" "' : ''; return a || b ? `(${a}${x}${b})` : x }
  const walk = (n, up) => {
    if (n.type === 'ImportDeclaration' || (/^TS/.test(n.type) && !/^TS(As|NonNull|Satisfies)/.test(n.type))) return
    if (n.type === 'JSXText') { const t = testoJsx(n.value), k = t && nota(t, n, up); if (k) edit(n.start, n.end, `{${lati(t, `__t(${q(k)})`)}}`); return }
    if (n.type === 'StringLiteral') { const k = !/\n/.test(n.value) && nota(n.value, n, up); if (k) { const x = lati(n.value, `__t(${q(k)})`); edit(n.start, n.end, up.at(-1)[0].type === 'JSXAttribute' ? `{${x}}` : x) } return }
    if (n.type === 'TemplateLiteral') {
      const t = n.quasis.map((x, i) => x.value.cooked + (i < n.expressions.length ? `{${i}}` : '')).join(''), k = !/\n/.test(t) && nota(t, n, up)
      if (k) { const e = n.expressions, x = lati(t, '|').split('|'); if (!e.length) edit(n.start, n.end, `${x[0]}__t(${q(k)})${x[1]}`); else { edit(n.start, e[0].start - n.quasis[0].value.raw.length >= 0 ? n.quasis[0].end + 2 : 0, `${x[0]}__t(${q(k)},(`); for (let i = 1; i < e.length; i++) edit(n.quasis[i].start - 1, n.quasis[i].end + 2, '),('); edit(n.quasis.at(-1).start - 1, n.end, `))${x[1]}`) } }
    }
    for (const k of Object.keys(n)) { if (/^(loc|start|end|extra|leadingComments|trailingComments|innerComments|typeAnnotation|typeParameters|returnType)$/.test(k)) continue; const v = n[k]; for (const x of Array.isArray(v) ? v : [v]) if (x?.type) walk(x, [...up, [n, k]]) }
  }
  walk(ast.program, [])
  if (!edits.length) return code
  let out = code; for (const [a, b, t] of edits.sort((a, b) => b[0] - a[0])) out = out.slice(0, a) + t + out.slice(b)
  return `import { __t } from ${q(fileURLToPath(new URL('../core/lingua.ts', import.meta.url)))}\n${out}`
}
/** Per esbuild. */
export const plugin = { name: 'lingue', setup: b => b.onLoad({ filter: /[\\/]cms[\\/](studio|core)[\\/][^\\/]+\.tsx?$/ }, a => /(lingua|mcp|translate)\.ts$/.test(a.path) ? null : ({ contents: traduci(readFileSync(a.path, 'utf8'), a.path), loader: a.path.endsWith('x') ? 'tsx' : 'ts' })) }
