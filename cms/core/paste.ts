import type { CmsDoc, CmsNode, Schema } from './types.ts'
import { applyOps, find, walk, type Op } from './ops.ts'
import { below, beside } from './arrange.ts'

/** Un testo che cambia da voce a voce: titolo, descrizione, bottone… inner = elemento dentro il componente. */
export interface Slot { id: string; key: string; inner: boolean; label: string }
const WORDS = ['heading', 'text', 'button', 'link', 'richtext']
export function slots(doc: CmsDoc, schema: Schema, node: CmsNode): Slot[] {
  const out: Slot[] = [], comp = node.type === 'component', root = comp ? doc.components.find(c => c.id === node.props.ref)?.root : node; if (!root) return out
  walk(root, n => {
    if (n.type === 'component') return
    const b = schema.blocks.find(x => x.type === n.type), name = n.name || b?.label || n.type
    if (WORDS.includes(n.type)) { if (!n.bind?.text) out.push({ id: n.id, key: 'text', inner: comp, label: name }) }
    else if (b && !b.primitive) for (const [k, f] of Object.entries(b.fields)) if ((f.type === 'text' || f.type === 'textarea') && !n.bind?.[k]) out.push({ id: n.id, key: k, inner: comp, label: f.label })
  })
  return out
}

const BULLET = /^\s*(?:[-*•‣▪–]\s+|\d{1,3}[.)]\s+)/, SPLIT = /\s[–—|-]\s|:\s+/
/** Capisce da sola come è fatto un elenco: colonne di un foglio, blocchi separati da righe vuote, oppure una voce per riga ("Titolo: descrizione"). */
export function parseList(text: string, fields: number): string[][] {
  const t = text.replace(/\r\n?/g, '\n').replace(/\u00a0/g, ' ').trim(); if (!t) return []
  const fit = (r: string[]) => { const x = r.map(c => c.trim()); return x.length > fields ? [...x.slice(0, fields - 1), x.slice(fields - 1).filter(Boolean).join(' ')] : x }, lines = t.split('\n')
  let rows: string[][]
  if (t.includes('\t')) rows = lines.filter(l => l.trim()).map(l => l.split('\t'))
  else if (lines.filter(l => l.trim()).every(l => /^\s*\|.*\|\s*$/.test(l))) rows = lines.filter(l => l.trim() && !/^[\s|:-]+$/.test(l)).map(l => l.trim().slice(1, -1).split('|'))
  else {
    const blocks = t.split(/\n[ ]*\n+/).map(b => b.split('\n').filter(l => l.trim()))
    if (fields > 1 && blocks.length > 1 && blocks.some(b => b.length > 1) && !blocks.some(b => b.length > 1 && b.every(l => BULLET.test(l)))) rows = blocks.map(([a, ...r]) => [a.replace(BULLET, ''), r.map(l => l.trim()).join(' ')])
    else rows = lines.filter(l => l.trim()).map(l => { const x = l.replace(BULLET, ''), m = fields > 1 ? x.match(SPLIT) : null; return m?.index ? [x.slice(0, m.index), x.slice(m.index + m[0].length)] : [x] })
  }
  return rows.map(fit).filter(r => r.some(Boolean)).slice(0, 100)
}

/** Ogni riga diventa una voce uguale nel layout. first = la prima riga riempie la voce di partenza. */
export function pasteList(doc: CmsDoc, schema: Schema, id: string, rows: string[][], where: 'sotto' | 'accanto', first = false): { ops: Op[]; id: string } | null {
  const h = find(doc, id), base = h && slots(doc, schema, h.node); if (!h?.parent || !base?.length || !rows.length) return null
  const all: Op[] = [], run = (ops: Op[]) => { all.push(...structuredClone(ops)); doc = applyOps(doc, ops, schema) }, set = (node: string, s: Slot[], r: string[]): Op[] => s.map((x, i) => x.inner ? { op: 'override.set', id: node, inner: x.id, props: { [x.key]: r[i] ?? '' } } : { op: 'node.update', id: x.id, props: { [x.key]: r[i] ?? '' } })
  let at = id; if (first) { run(set(id, base, rows[0])); rows = rows.slice(1) }
  for (const r of rows) { const b = (where === 'sotto' ? below : beside)(doc, at); if (!b) return null; run(b.ops); at = b.id; run(set(at, slots(doc, schema, find(doc, at)!.node), r)) }
  return { ops: all, id: at }
}
