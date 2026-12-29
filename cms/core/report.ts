import type { CmsDoc, Schema } from './types.ts'
import { auditSite } from './audit.ts'
import { answers, siteChecks } from './visibility.ts'
import { progress } from './i18n.ts'

/** Tutto quello che si può migliorare, in un elenco solo: per l'AI e per l'MCP. */
export function report(doc: CmsDoc, schema: Schema) {
  const risposte = doc.pages.filter(p => !p.kind).flatMap(p => answers(doc, schema, p).filter(c => !c.ok).map(c => ({ level: 'avviso', area: 'AEO', text: `${c.text}. ${c.why}`, pageId: p.id, nodeId: c.nodeId })))
  return [...auditSite(doc), ...risposte, ...siteChecks(doc).filter(c => !c.ok).map(c => ({ level: 'avviso', area: 'GEO', text: `${c.text}. ${c.why}` })), ...(doc.site.locales ?? []).map(l => ({ l, p: progress(doc, schema, l.code) })).filter(x => x.p.ok < x.p.total).map(({ l, p }) => ({ level: 'avviso', area: 'Lingue', text: `${l.code}: ${p.missing} testi da tradurre, ${p.old} da rivedere.` }))]
}
