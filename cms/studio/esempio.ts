import type { CmsDoc, Schema } from '../core/types.ts'
import { attention, daysBack, only, type Day, type Dev, type Kind, type Report, type Row } from '../core/stats.ts'
import { walk } from '../core/ops.ts'

/* Numeri segnaposto: finché non arriva una visita vera, la Dashboard mostra come sarà, con le pagine vere del sito.
   Nascono qui, nel browser, e non si salvano né si mandano da nessuna parte. Sempre gli stessi, così non sembrano veri. */
const SHARE: [Dev, number][] = [['m', .58], ['d', .36], ['t', .06]], FROM: [string, number][] = [['google.com', .42], ['diretto', .27], ['instagram.com', .16], ['linkedin.com', .09], ['behance.net', .06]]
const wave = (i: number) => 1 + .32 * Math.sin(i * 1.7) + .18 * Math.sin(i * .6 + 1)

export function example(doc: CmsDoc, schema: Schema, span: { days: number; dev: Dev | '' }): Report {
  const all = daysBack(span.days * 2), before = all.slice(0, span.days), days = all.slice(span.days)
  const pages = [...doc.pages.filter(p => p.kind !== 'collection').map(p => p.id), ...doc.pages.filter(p => p.kind === 'collection').flatMap(p => (doc.collections?.find(c => c.id === p.collection)?.items ?? []).filter(i => !i.draft).slice(0, 5).map(i => `${p.collection}/${i.id}`))].slice(0, 12)
  // un sito senza moduli ne mostra uno finto nella pagina dei contatti, o nell'ultima
  const where = pages.find(id => /contat|contact/i.test(doc.pages.find(p => p.id === id)?.title ?? '')) ?? pages.filter(p => !p.includes('/')).at(-1), formOf = (p: string) => { let k = ''; const pg = doc.pages.find(x => x.id === p); if (pg) walk(pg.root, n => { if (!k && n.type === 'form') k = n.id }); return k }, none = !pages.some(formOf)
  const make = (list: string[], from: number, k: number) => {
    const rows: Row[] = [], out: Day[] = [], put = (p: string, kind: Kind, e: string, d: Dev, n: number, s = 0) => { n = Math.round(n); if (n > 0) rows.push({ p, k: kind, e, d, n, s: Math.round(s) }) }
    let tot = 0; list.forEach((day, i) => { const v = 46 * k * wave(from + i) * ([0, 6].includes(new Date(`${day}T12:00:00Z`).getUTCDay()) ? .6 : 1); tot += v; for (const [d, w] of SHARE) { const n = Math.round(v * w); out.push({ day, k: 'view', d, n, s: n * (36 + 9 * wave(from + i + 3)) }, { day, k: 'arr', d, n: Math.round(n * .44), s: 0 }, { day, k: 'fo', d, n: Math.round(n * .02), s: 0 }) } })
    const weight = pages.map((_, i) => 1 / (i + 1.4)), W = weight.reduce((a, b) => a + b, 0)
    pages.forEach((p, i) => { const secs = attention(doc, schema, p, []).slice(0, 12)
      const form = formOf(p) || (none && p === where && secs.length ? `${secs.at(-1)!.id}|form` : '')
      for (const [d, w] of SHARE) { const v = tot * w * weight[i] / W; put(p, 'view', '', d, v, v * (52 - i * 3)); for (const [h, x] of FROM) put(p, 'arr', h, d, v * .44 * x); put(p, 'exit', '', d, v * .38)
        secs.forEach((s, j) => { const n = v * Math.max(.18, 1 - j * .13); put(p, 'sec', s.id, d, n, n * (6 + 5 * wave(j + i))); if (j < 4) put(p, 'clk', s.id, d, v * .12 / (j + 1)) })
        if (!i) { put(p, 'out', 'mail', d, v * .03); put(p, 'out', 'tel', d, v * .02) }
        if (form) { put(p, 'fs', form, d, v * .5); put(p, 'fi', form, d, v * .16); put(p, 'fo', form, d, v * .07) } } })
    return only({ rows, days: out }, span.dev)
  }
  return { days, now: make(days, span.days, 1), before: make(before, 0, .86), detail: null }
}
