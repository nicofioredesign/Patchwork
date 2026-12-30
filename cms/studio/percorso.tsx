import type { CmsDoc, CmsNode, CmsPage } from '../core/types.ts'
import { parentOf } from '../core/pages.ts'
import { aBlocchi } from '../core/modules.ts'
import { find } from '../core/ops.ts'
import { partKey } from '../core/part.ts'
import { partsIn } from './parts.tsx'
import { fonti, scelta } from './vicine.ts'
import { studio, useStudio } from './state.ts'

const nudo = (t: string) => t.normalize('NFD').toLowerCase().replace(/[^a-z]/g, '')
/** La pagina che elenca una collezione: da lì si torna quando si è dentro una voce. La Home che ne mostra qualcuna non conta.
 *  Nelle pagine scritte a codice l'elenco non si vede nei blocchi: vale il nome, della pagina o del suo pezzo (projects-page per project). */
export function elencoDi(doc: CmsDoc, id: string): CmsPage | undefined {
  const c = doc.collections?.find(x => x.id === id), l = doc.pages.filter(p => !p.kind && p.slug !== '/'), nomi = c ? [c.slug, c.name].map(nudo).filter(x => x.length > 3) : []
  return l.find(p => p.slug === c?.slug) ?? l.find(p => { const suoi = [p.slug, p.title, ...(p.root.children ?? []).map(n => n.type)].map(nudo); return nomi.some(x => suoi.some(y => y.includes(x))) }) ?? l.find(p => fonti(doc, studio.s.schema, p, {}).some(f => f.id === id))
}
/** Dove sei nel sito: Home, le pagine sopra, questa. */
export function pagineSopra(doc: CmsDoc, p: CmsPage): CmsPage[] {
  const l: CmsPage[] = [], home = doc.pages.find(x => x.slug === '/')
  for (let x = p.kind === 'collection' ? elencoDi(doc, p.collection!) : parentOf(doc, p); x && !l.includes(x); x = parentOf(doc, x)) l.unshift(x)
  if (home && home !== p && !l.includes(home)) l.unshift(home)
  return l
}
/** In basso: la strada fino alla pagina e, dentro la pagina, fino a ciò che hai scelto. Ogni passo si clicca. */
export function Percorso() {
  const s = useStudio(), doc = s.doc!, p = studio.page, ref = studio.itemRef(), hit = studio.selected(), comp = s.view.kind === 'component' && doc.components.find(c => c.id === s.view.id)
  const nodi: CmsNode[] = []; if (s.mode === 'edit') for (let n = hit; n; n = n.parent ? find(doc, n.parent.id) : null) nodi.unshift(n.node)
  // la radice è la pagina stessa, e una pagina scritta a codice è un blocco solo: ripeterne il nome non dice niente
  const dentro = p && nodi[0] === p.root ? nodi.slice(aBlocchi(p.root) ? 1 : nodi[1] === p.root.children?.[0] ? 2 : 1) : nodi, parte = hit && s.path && s.mode === 'edit' ? partsIn(hit.node).find(x => x.path && partKey(x.path) === partKey(s.path!)) : undefined
  // un campo del progetto aperto si chiama con il suo nome, non con quello del pezzo di codice che lo contiene
  const campo = s.mode === 'edit' && ref ? scelta(doc, s.schema, s.sel, s.path, ref) : null, suo = campo && ref && campo.voce === ref.item.id ? campo.campo === '$name' ? 'Nome' : ref.collection.fields.find(f => f.key === campo.campo)?.label : undefined
  const qui = p && (p.kind === 'collection' ? ref?.item.name ?? doc.collections?.find(c => c.id === p.collection)?.name ?? p.title : p.title), fermo = !dentro.length && !parte && !suo
  return <nav className="passi" aria-label="Percorso">
    {p && pagineSopra(doc, p).map(x => <button key={x.id} onClick={() => studio.open({ kind: 'page', id: x.id })}>{x.title}</button>)}
    {p && <button aria-current={fermo ? 'page' : undefined} onClick={() => studio.set({ sel: null, inner: null, path: null })}>{qui}</button>}
    {comp && !nodi.length && <span>{comp.name}</span>}
    {!suo && dentro.map(n => <button key={n.id} aria-current={(n.id === s.sel && !parte) || undefined} onClick={() => studio.select(n.id)}>{studio.label(n)}</button>)}
    {(suo || parte) && <span aria-current="true">{suo ?? parte!.label}</span>}
  </nav>
}
