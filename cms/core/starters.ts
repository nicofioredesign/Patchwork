import { fieldsOf } from './collections.ts'
import { cloneNode, uid } from './ops.ts'
import { UTILITY } from './pages.ts'
import type { CmsDoc, CmsNode, CmsPage, Collection, Utility } from './types.ts'

type Bare = Omit<CmsNode, 'id' | 'children' | 'props'> & { props?: Record<string, any>; children?: Bare[] }
const make = ({ children, ...n }: Bare): CmsNode => ({ ...n, id: uid(), props: n.props ?? {}, ...(children ? { children: children.map(make) } : {}) })
const pad: CmsNode['styles'] = { base: { padding: '88px 40px' }, mobile: { padding: '56px 20px' } }
/** Una pagina nuova parte con gli stessi componenti in testa e in coda della home. */
export function shell(doc: CmsDoc, middle: CmsNode[] = []): CmsNode {
  const kids = doc.pages[0].root.children ?? [], ends = [kids[0], kids.length > 1 ? kids.at(-1) : undefined].map(k => k?.type === 'component' ? [cloneNode(k)] : [])
  return { id: uid(), type: 'stack', name: 'Pagina', props: { tag: 'main', anchor: '' }, children: [...ends[0], ...middle, ...ends[1]] }
}
/** Il modello delle voci: nome come H1, poi i campi nell'ordine in cui li hai creati. */
export function templatePage(doc: CmsDoc, c: Collection): CmsPage {
  const bits: Bare[] = c.fields.filter(f => ['image', 'body', 'text', 'rich', 'date', 'video', 'gallery'].includes(f.type)).map((f): Bare =>
    f.type === 'image' ? { type: 'image', name: f.label, props: { image: { src: '', alt: '' }, priority: true, sizes: '' }, bind: { image: f.key }, styles: { base: { width: '100%', 'aspect-ratio': '16 / 9', 'object-fit': 'cover', 'margin-bottom': '32px' } } }
    : f.type === 'video' ? { type: 'video', name: f.label, props: { src: '', autoplay: false, controls: true }, bind: { src: f.key }, styles: { base: { 'margin-bottom': '32px' } } }
    : f.type === 'body' || f.type === 'gallery' ? { type: 'richtext', name: f.label, props: { text: '' }, bind: { text: f.key }, styles: { base: { 'max-width': '68ch' } } }
    : { type: 'text', name: f.label, props: { text: f.label }, bind: { text: f.key }, styles: { base: { 'margin-bottom': '20px' } } })
  const cover = c.fields.find(f => f.type === 'image'), lead = c.fields.find(f => f.type === 'text' || f.type === 'rich')
  return { id: uid('p'), title: c.singular, slug: '', kind: 'collection', collection: c.id, seo: { title: '', ...(lead ? { description: `{${lead.key}}` } : {}), ...(cover ? { imageField: cover.key } : {}) },
    root: shell(doc, [make({ type: 'section', name: c.singular, props: { tag: 'section', anchor: '' }, styles: pad, children: [{ type: 'container', props: { tag: 'article', anchor: '' }, styles: { base: { 'max-width': '960px', 'margin-left': 'auto', 'margin-right': 'auto' } }, children: [{ type: 'heading', name: 'Nome', props: { text: c.singular, level: '1' }, bind: { text: '$name' }, styles: { base: { 'margin-bottom': '20px' } } }, ...bits] }] })]) }
}
/** Come si presenta una voce dentro un elenco, finché non la ridisegni. */
export function listCard(c: Collection): CmsNode {
  const f = fieldsOf(c), img = f.find(x => x.type === 'image'), txt = c.fields.find(x => x.type === 'text' || x.type === 'rich')
  return make({ type: 'linkbox', name: 'Scheda', props: { link: { href: '#' } }, bind: { link: '$url' }, styles: { base: { display: 'block', color: 'inherit', 'text-decoration': 'none' } }, children: [
    ...(img ? [{ type: 'image', props: { image: { src: '', alt: '' }, priority: false, sizes: '' }, bind: { image: img.key }, styles: { base: { width: '100%', 'aspect-ratio': '4 / 3', 'object-fit': 'cover', 'margin-bottom': '14px' } } }] : []),
    { type: 'heading', props: { text: 'Nome', level: '3' }, bind: { text: '$name' } }, ...(txt ? [{ type: 'text', props: { text: txt.label }, bind: { text: txt.key } }] : [])] })
}
export function utilityPage(doc: CmsDoc, u: Utility): CmsPage {
  const d = UTILITY[u], inner: Bare[] = [{ type: 'heading', props: { text: d.heading, level: '1' }, styles: { base: { 'margin-bottom': '20px' } } }, ...(d.text ? [{ type: 'text', props: { text: d.text }, styles: { base: { 'margin-bottom': '32px' } } }] : []),
    ...(u === 'notfound' ? [{ type: 'button', props: { text: 'Torna alla home', link: { href: `page:${doc.pages.find(p => p.slug === '/')!.id}` } }, styles: { base: { 'padding-top': '14px', 'padding-bottom': '14px', 'padding-left': '22px', 'padding-right': '22px', 'background-color': '#111111', color: '#ffffff' } } }] : u === 'search' ? [{ type: 'search', props: { placeholder: 'Cosa cerchi?', empty: 'Nessun risultato.' } }] : [])]
  const section = make({ type: 'section', name: d.title, props: { tag: 'section', anchor: '' }, styles: { base: { ...pad!.base, 'min-height': u === 'closed' ? '100vh' : '60vh', ...(u === 'closed' ? { display: 'grid', 'align-content': 'center' } : {}) }, mobile: pad!.mobile! }, children: inner })
  // in manutenzione i link del sito non portano da nessuna parte: niente navigazione
  return { id: uid('p'), title: d.title, slug: d.slug, kind: 'utility', utility: u, seo: u === 'search' ? {} : { noindex: true }, root: u === 'closed' ? { id: uid(), type: 'stack', name: 'Pagina', props: { tag: 'main', anchor: '' }, children: [section] } : shell(doc, [section]) }
}

const pic = (name: string, ratio: string, more: Record<string, string> = {}, mobile: Record<string, string> = {}): Bare => ({ type: 'image', name, props: { image: { src: '', alt: '' }, priority: false, sizes: '' }, styles: { base: { width: '100%', 'aspect-ratio': ratio, 'object-fit': 'cover', ...more }, ...(Object.keys(mobile).length ? { mobile } : {}) } })
const cols = (n: number, children: Bare[]): Bare => ({ type: 'grid', name: 'Immagini', props: { tag: 'div', anchor: '' }, styles: { base: { display: 'grid', 'grid-template-columns': `repeat(${n}, minmax(0, 1fr))`, gap: '20px' }, mobile: { 'grid-template-columns': 'minmax(0, 1fr)', gap: '12px' } }, children })
/** Schermate già impaginate, con i segnaposto: ci lasci sopra le foto. */
export const SCREENS: { id: string; label: string; make: () => CmsNode }[] = [
  { id: 'project', label: 'Schermata progetto', make: () => make({ type: 'section', name: 'Progetto', props: { tag: 'section', anchor: '' }, styles: pad, children: [
    { type: 'heading', props: { text: 'Nome del progetto', level: '2' }, styles: { base: { 'margin-bottom': '12px' } } }, { type: 'text', props: { text: 'Cliente, anno, cosa hai fatto.' }, styles: { base: { 'margin-bottom': '32px' } } },
    cols(2, [pic('Copertina', '16 / 9', { 'grid-column': '1 / -1' }), pic('Immagine 2', '4 / 5'), pic('Immagine 3', '4 / 5'), pic('Immagine 4', '16 / 9', { 'grid-column': '1 / -1' })])] }) },
  { id: 'grid', label: 'Griglia di immagini', make: () => make({ type: 'section', name: 'Griglia di immagini', props: { tag: 'section', anchor: '' }, styles: pad, children: [cols(3, Array.from({ length: 6 }, (_, i) => pic(`Immagine ${i + 1}`, '4 / 5')))] }) },
]
