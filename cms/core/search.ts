import { itemUrl, templateOf } from './collections.ts'
import { reachable } from './css.ts'
import { plain } from './rich.ts'
import type { CmsDoc } from './types.ts'

const words = (v: unknown, out: string[]): void => { if (typeof v === 'string') { if (/\s/.test(v) && !/^(https?:|\/)/.test(v)) out.push(plain(v.replace(/^#{2,4} |!\[[^\]]*\]\([^)]*\)/gm, ''))) } else if (Array.isArray(v)) v.forEach(x => words(x, out)); else if (v && typeof v === 'object') Object.entries(v).forEach(([k, x]) => k !== 'embed' && words(x, out)) }
/** Solo ciò che è già pubblico: niente bozze, niente pagine nascoste ai motori di ricerca. */
export function searchIndex(doc: CmsDoc) {
  const text = (v: unknown) => { const o: string[] = []; words(v, o); return o.join(' ').replace(/\s+/g, ' ').slice(0, 900) }
  return [
    ...doc.pages.filter(p => !p.kind && !p.seo.noindex).map(p => ({ title: p.title, url: p.slug, text: text([p.seo.description, reachable(doc, p.root).filter(n => n.type !== 'site-nav').map(n => n.props)]) })),
    ...(doc.collections ?? []).filter(c => templateOf(doc, c.id) && !templateOf(doc, c.id)!.seo.noindex).flatMap(c => c.items.filter(i => !i.draft).map(i => ({ title: i.name, url: itemUrl(doc, c, i), text: text(i.values) }))),
  ].slice(0, 600)
}
