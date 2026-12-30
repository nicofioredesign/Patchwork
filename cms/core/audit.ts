import type { CmsDoc, CmsPage } from './types.ts'
import { collectLinks, linkState } from './ops.ts'
import { reachable } from './css.ts'
import { altOf } from './images.ts'

export interface Issue { level: 'errore' | 'avviso'; area: 'SEO' | 'Link' | 'Immagini' | 'Mobile'; text: string; pageId?: string; nodeId?: string; /** il campo che la sistema */ fix?: Fix; /** di che si parla: l'immagine o il link */ di?: string }
export type Fix = 'title' | 'description' | 'image' | 'slug' | 'alt' | 'link'

export const seoTitle = (doc: CmsDoc, p: CmsPage) => p.seo.title || (p.slug === '/' ? doc.site.name : doc.site.titleTemplate.replace('%s', p.title))

export function auditPage(doc: CmsDoc, p: CmsPage): Issue[] {
  const out: Issue[] = []
  const add = (level: Issue['level'], area: Issue['area'], text: string, nodeId?: string, fix?: Fix, di?: string) => out.push({ level, area, text, nodeId, pageId: p.id, ...(fix ? { fix } : {}), ...(di ? { di } : {}) })
  const title = seoTitle(doc, p), desc = p.seo.description || ''
  if (title.length > 60) add('avviso', 'SEO', `Titolo di ${title.length} caratteri: Google di solito taglia intorno ai 60.`, undefined, 'title')
  if (!desc && !(p.utility && p.utility !== 'search')) add(p.seo.noindex ? 'avviso' : 'errore', 'SEO', 'Manca la descrizione della pagina.', undefined, 'description')
  else if (desc.length > 160 && p.kind !== 'collection') add('avviso', 'SEO', `Descrizione di ${desc.length} caratteri: oltre i 160 viene spesso tagliata.`, undefined, 'description')
  if (!p.seo.image && !p.seo.imageField && !doc.site.image && !(p.utility && p.utility !== 'search')) add('avviso', 'SEO', "Manca l'immagine per la condivisione.", undefined, 'image')
  // una copia si pubblica spesso col nome provvisorio, e un indirizzo con maiuscole o numeri a caso non si legge
  const nome = p.slug.split('/').pop()!
  if (!p.kind && /-copia(-\d+)?$/.test(nome)) add('avviso', 'SEO', `Indirizzo provvisorio: ${p.slug}`, undefined, 'slug')
  else if (!p.kind && (/[A-Z_%]|\d{6}/.test(nome) || nome.length > 70)) add('avviso', 'SEO', `Indirizzo difficile da leggere: ${p.slug}`, undefined, 'slug')
  const nodes = reachable(doc, p.root)
  const h1 = nodes.filter(n => (n.type === 'heading' && n.props.level === '1') || n.props.h1 === true)
  if (h1.length > 1) add('avviso', 'SEO', `Ci sono ${h1.length} titoli H1 nella pagina.`, h1[1].id)
  const imgs = (v: any, id: string) => {
    if (Array.isArray(v)) v.forEach(x => imgs(x, id))
    else if (v && typeof v === 'object') {
      if ('src' in v) { if (v.src && !altOf(doc, v) && !doc.assets.find(a => a.url === v.src)?.deco) add('avviso', 'Immagini', `Immagine senza testo alternativo: ${String(v.src).startsWith('data:') ? 'file incorporato' : v.src}`, id, 'alt', String(v.src)) }
      else Object.values(v).forEach(x => imgs(x, id))
    }
  }
  nodes.forEach(n => { if (n.type !== 'video') Object.entries(n.props).forEach(([k, v]) => { if (!n.bind?.[k] && !n.lists?.[k]) imgs(v, n.id) }) })
  const ids = new Set(nodes.map(n => n.id))
  for (const l of collectLinks(doc)) if (ids.has(l.nodeId)) {
    const s = linkState(doc, l.href)
    if (s === 'rotto') add('errore', 'Link', `"${l.label}" porta a ${l.href}, che non esiste.`, l.nodeId, 'link', l.href)
    if (s === 'vuoto' && !nodes.find(n => n.id === l.nodeId)?.bind && !nodes.find(n => n.id === l.nodeId)?.lists) add('avviso', 'Link', `"${l.label}" non ha ancora una destinazione.`, l.nodeId)
  }
  return out
}
export const auditSite = (doc: CmsDoc) => doc.pages.flatMap(p => auditPage(doc, p))
