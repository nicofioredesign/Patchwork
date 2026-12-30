import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { attr, cwd, parseFile, parses, rel, tag } from './read.mjs'
import { each } from './albero.mjs'

/** Il SEO e il GEO scritti nel codice coprirebbero quelli dello studio: titoli, descrizioni, dati strutturati, sitemap, robots e llms. Icone, manifest e verifiche di proprietà restano. */
export function senzaSeo({ shared, keep, DIR }) {
  const out = [], SEO = /^(title|description|keywords|openGraph|twitter|alternates|robots|authors|creator|publisher|category|abstract|applicationName|generator|referrer|other)$/
  for (const f of shared) {
    const text = readFileSync(f, 'utf8'), m = { ast: parseFile(text) }, cuts = [], what = new Set()
    for (const n of m.ast.body) {
      const d = n.type === 'ExportNamedDeclaration' ? n.declaration : null, v = d?.type === 'VariableDeclaration' && d.declarations[0]
      if (d?.type === 'FunctionDeclaration' && d.id.name === 'generateMetadata') { cuts.push([n.start, n.end]); what.add('metadata') }
      if (v && v.id.name === 'metadata') { let o = v.init; while (o?.type?.startsWith('TS')) o = o.expression; if (o?.type === 'ObjectExpression') for (const p of o.properties) if (SEO.test(p.key?.name ?? p.key?.value ?? '')) { let e = p.end; while (/[\s,]/.test(text[e]) && text[e] !== '\n') e++; cuts.push([p.start, e]); what.add(p.key.name ?? p.key.value) } }
    }
    each(m.ast.body, n => { if (n.type === 'JSXElement' && /^(script|Script)$/.test(tag(n)) && attr(n, 'type') === 'application/ld+json') { cuts.push([n.start, n.end]); what.add('dati strutturati') } })
    if (!cuts.length) continue; let now = text; for (const [a, b] of cuts.sort((x, y) => y[0] - x[0])) now = now.slice(0, a) + now.slice(b)
    if (parses(now)) { out.push(`${rel(f)}: da togliere a mano`); continue }
    const to = keep(f); if (!existsSync(to)) writeFileSync(to, text); writeFileSync(f, now); out.push(`${rel(f)}: ${[...what].join(', ')}`)
  }
  // un file statico vince su quello dello studio
  for (const f of ['robots.txt', 'sitemap.xml', 'llms.txt', 'llms-full.txt'].map(x => join(cwd, 'public', x))) if (existsSync(f)) { const to = join(DIR, 'originali', 'public', f.split(/[\\/]/).pop()); mkdirSync(dirname(to), { recursive: true }); renameSync(f, to); out.push(rel(f)) }
  return out
}
