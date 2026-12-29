import type { CmsDoc, CmsPage, Utility } from './types.ts'

export interface PageNode { path: string; segment: string; /** assente se esistono solo sottopagine con questo indirizzo */ page?: CmsPage; children: PageNode[] }
export const segment = (slug: string) => slug.split('/').filter(Boolean).at(-1) ?? ''
export const parentPath = (slug: string) => { const p = slug.split('/').filter(Boolean); return p.length > 1 ? '/' + p.slice(0, -1).join('/') : null }
export const parentOf = (doc: CmsDoc, p: CmsPage) => p.kind ? undefined : doc.pages.find(x => !x.kind && x.slug === parentPath(p.slug))
export const descendants = (doc: CmsDoc, p: CmsPage) => p.slug === '/' || p.kind ? [] : doc.pages.filter(x => !x.kind && x.slug.startsWith(p.slug + '/'))

/** La gerarchia è quella degli indirizzi: /servizi/logo sta sotto /servizi. Una sola verità, niente da tenere allineato. */
export function pageTree(doc: CmsDoc): PageNode[] {
  const root: PageNode[] = [], at = new Map<string, PageNode>()
  const node = (path: string): PageNode => {
    const old = at.get(path); if (old) return old
    const n: PageNode = { path, segment: segment(path), children: [] }; at.set(path, n)
    const up = path === '/' ? null : parentPath(path)
    ;(up ? node(up).children : root).push(n)
    return n
  }
  for (const p of doc.pages) if (!p.kind) node(p.slug).page = p
  return root
}
/** Albero appiattito, per i menu a tendina. */
export function pageOptions(doc: CmsDoc): { page: CmsPage; depth: number }[] {
  const out: { page: CmsPage; depth: number }[] = []
  const go = (l: PageNode[], d: number) => l.forEach(n => { if (n.page) out.push({ page: n.page, depth: d }); go(n.children, d + 1) })
  go(pageTree(doc), 0)
  return out
}

export const UTILITY: Record<Utility, { title: string; slug: string; hint: string; heading: string; text: string }> = {
  notfound: { title: 'Pagina non trovata', slug: '/404', hint: 'Per gli indirizzi sbagliati', heading: 'Questa pagina non c\'è', text: 'L\'indirizzo è sbagliato o la pagina è stata spostata.' },
  search: { title: 'Ricerca', slug: '/cerca', hint: 'In pagine e collezioni', heading: 'Cerca nel sito', text: '' },
  closed: { title: 'Manutenzione', slug: '/manutenzione', hint: 'Copre tutto il sito', heading: 'Torniamo tra poco', text: 'Stiamo aggiornando il sito.' },
}
/** 404 e manutenzione non hanno un indirizzo da visitare. */
export const visitable = (p: CmsPage) => !p.kind || p.utility === 'search'
