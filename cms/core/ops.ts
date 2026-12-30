import { gemelle, scambia } from './images.ts'
import { familyOf, fontChoices } from './fonts.ts'
import { aspetto } from './typography.ts'
import type { Folder, Goal, CField, CItem, Collection, ListSource, Asset, CmsDoc, CmsNode, CmsPage, Motion, Schema, FontFamily, Locale, SharedStyle, Styles, Token, TypeStyle, Contact } from './types.ts'
import { FOLDER_NAME } from './folders.ts'
import { contactHref, contactOf, contactText, KINDS } from './contacts.ts'
import { descendants, parentOf, segment } from './pages.ts'
import { itemUrl, matchItem, usesCollection } from './collections.ts'
import { parseRich, plain, serializeRich } from './rich.ts'
import { addresses, CODE, codeOf, hash, KEY, localHref, localize, prune, sourceText } from './i18n.ts'

/** Tutte le modifiche possibili. Editor e MCP usano le stesse, il server le applica in ordine. */
export type Op =
  | { op: 'node.insert'; parentId: string; index?: number; node: CmsNode }
  | { op: 'node.update'; id: string; props?: Record<string, any>; styles?: Styles; name?: string; hidden?: CmsNode['hidden']; classes?: string[]; scale?: string; attrs?: Record<string, string>; /** null toglie tutti gli stili di quel campo */ parts?: Record<string, Styles | null>; /** null scollega */ bind?: Record<string, string | null>; lists?: Record<string, ListSource | null> }
  | { op: 'node.move'; id: string; parentId: string; index?: number }
  | { op: 'node.delete'; id: string }
  | { op: 'node.motion'; id: string; motion: Motion[] }
  | { op: 'override.set'; id: string; inner: string; props: Record<string, any> }
  | { op: 'component.create'; nodeId: string; componentId: string; instanceId: string; name: string }
  | { op: 'component.rename'; id: string; name: string }
  | { op: 'component.detach'; id: string }
  | { op: 'component.delete'; id: string }
  | { op: 'page.create'; page: CmsPage; index?: number }
  | { op: 'page.update'; id: string; title?: string; slug?: string; seo?: CmsPage['seo'] }
  | { op: 'page.move'; id: string; index: number }
  | { op: 'page.nest'; id: string; /** null = primo livello */ parentId: string | null; /** pagina prima della quale metterla */ before?: string }
  | { op: 'page.delete'; id: string; /** anche le sottopagine */ deep?: boolean }
  | { op: 'redirect.set'; /** vecchio indirizzo, es. /vecchia-pagina */ from: string; /** pagina a cui porta. null = toglilo */ to: string | null }
  | { op: 'collection.create'; collection: Collection; /** pagina modello delle voci */ page?: CmsPage }
  | { op: 'collection.update'; id: string; name?: string; singular?: string; slug?: string; fields?: CField[] }
  | { op: 'collection.delete'; id: string }
  | { op: 'item.create'; collection: string; item: CItem; index?: number }
  | { op: 'item.update'; collection: string; id: string; name?: string; slug?: string; values?: Record<string, any>; draft?: boolean }
  | { op: 'item.move'; collection: string; id: string; index: number }
  | { op: 'item.delete'; collection: string; id: string }
  | { op: 'font.add'; font: FontFamily }
  | { op: 'font.delete'; id: string }
  | { op: 'font.replace'; /** id del font, oppure nome della famiglia */ from: string; /** id di un font del sito */ to: string }
  | { op: 'token.set'; token: Token }
  | { op: 'token.delete'; id: string }
  /** Unisce colori: gli ids prendono il valore di to, dovunque siano usati, anche nel codice. to null = tornano com'erano. */
  | { op: 'token.unify'; ids: string[]; to: string | null }
  | { op: 'token.keep'; ids: string[]; ok: boolean }
  | { op: 'type.set'; styles: TypeStyle[] }
  | { op: 'type.update'; id: string; name?: string; styles?: Styles }
  | { op: 'type.delete'; id: string }
  /** Unifica: gli stili ids prendono l'aspetto di to. look = l'aspetto che vale per tutti, se non è quello di to. to null = tornano com'erano. */
  | { op: 'type.unify'; ids: string[]; to: string | null; look?: string }
  /** La differenza è voluta: non si segnala più. */
  | { op: 'type.keep'; ids: string[]; ok: boolean }
  | { op: 'class.set'; style: SharedStyle }
  | { op: 'class.update'; id: string; name?: string; styles?: Styles }
  | { op: 'class.delete'; id: string }
  | { op: 'asset.add'; asset: Asset }
  | { op: 'asset.replace'; id: string; /** il file che prende il suo posto in tutto il sito */ by: string }
  | { op: 'asset.update'; id: string; alt?: string; /** immagine senza significato: niente testo */ deco?: boolean; /** testo proposto dall'AI, da rileggere */ ai?: boolean; name?: string; /** null = centro */ focus?: [number, number] | null }
  | { op: 'asset.move'; ids: string[]; /** null = fuori da ogni cartella */ folder: string | null }
  | { op: 'asset.delete'; id: string }
  | { op: 'folder.set'; /** nuova, rinominata o spostata */ folder: Folder }
  | { op: 'folder.delete'; /** il contenuto passa alla cartella sopra */ id: string }
  | { op: 'plugin.set'; id: string; on?: boolean; options?: Record<string, any> }
  | { op: 'link.replace'; from: string; to: string }
  | { op: 'text.replace'; from: string; to: string; pageId?: string }
  | { op: 'contact.set'; contact: Contact; /** link già nel sito da agganciare a questo contatto */ hrefs?: string[] }
  | { op: 'contact.move'; id: string; index: number }
  | { op: 'contact.delete'; id: string }
  | { op: 'site.update'; site: Partial<CmsDoc['site']> }
  | { op: 'goal.set'; goal: Goal }
  | { op: 'goal.delete'; id: string }
  | { op: 'locale.set'; locale: Locale }
  | { op: 'locale.delete'; code: string }
  | { op: 'i18n.set'; locale: string; /** null o vuoto = togli */ entries: Record<string, string | null>; /** impronta del testo da cui si è tradotto, se nel frattempo può essere cambiato */ from?: Record<string, string> }
  | { op: 'doc.replace'; doc: CmsDoc }

export const uid = (p = 'n') => p + Math.random().toString(36).slice(2, 9)

const FIXED_KEYS = ['href', 'src', 'ref', 'level', 'tag', 'embed', 'anchor', 'css']
export class CmsError extends Error {}
export const focusOk = (f: unknown): f is [number, number] => Array.isArray(f) && f.length === 2 && f.every(n => typeof n === 'number' && n >= 0 && n <= 100)
const fail = (m: string): never => { throw new CmsError(m) }

export type Owner = { kind: 'page' | 'component'; id: string }
export function roots(doc: CmsDoc): { owner: Owner; root: CmsNode }[] {
  return [
    ...doc.pages.map(p => ({ owner: { kind: 'page' as const, id: p.id }, root: p.root })),
    ...doc.components.map(c => ({ owner: { kind: 'component' as const, id: c.id }, root: c.root })),
  ]
}
export function walk(node: CmsNode, fn: (n: CmsNode, parent: CmsNode | null, index: number) => void, parent: CmsNode | null = null, index = 0) {
  fn(node, parent, index)
  node.children?.forEach((c, i) => walk(c, fn, node, i))
}
export function find(doc: CmsDoc, id: string) {
  for (const { owner, root } of roots(doc)) {
    let hit: { node: CmsNode; parent: CmsNode | null; index: number; owner: Owner } | null = null
    walk(root, (node, parent, index) => { if (node.id === id) hit = { node, parent, index, owner } })
    if (hit) return hit as { node: CmsNode; parent: CmsNode | null; index: number; owner: Owner }
  }
  return null
}
const need = (doc: CmsDoc, id: string) => find(doc, id) ?? fail(`Elemento "${id}" non trovato.`) as never

export function cloneNode(n: CmsNode): CmsNode {
  const c = structuredClone(n)
  walk(c, x => { x.id = uid(); x.motion?.forEach(m => { m.id = uid('m') }) })
  return c
}

/** Visita ogni valore dentro props/overrides; fn può restituire un valore sostitutivo. */
function mapValues(v: any, fn: (v: any, key: string) => any, key = ''): any {
  const r = fn(v, key)
  if (r !== undefined) return r
  if (Array.isArray(v)) return v.map((x, i) => mapValues(x, fn, String(i)))
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, mapValues(x, fn, k)]))
  return v
}
function mapNodes(doc: CmsDoc, fn: (v: any, key: string) => any, pageId?: string) {
  for (const { owner, root } of roots(doc)) {
    if (pageId && owner.id !== pageId) continue
    walk(root, n => {
      n.props = mapValues(n.props, fn)
      if (n.overrides) n.overrides = mapValues(n.overrides, fn)
    })
  }
}

const usesComponent = (doc: CmsDoc, compId: string, target: string, seen = new Set<string>()): boolean => {
  if (compId === target) return true
  if (seen.has(compId)) return false
  seen.add(compId)
  let hit = false
  const c = doc.components.find(x => x.id === compId)
  if (c) walk(c.root, n => { if (n.type === 'component' && usesComponent(doc, n.props.ref, target, seen)) hit = true })
  return hit
}

const merge = (a: Record<string, any> = {}, b: Record<string, any> = {}) => {
  const r = { ...a }
  for (const [k, v] of Object.entries(b)) if (v === null || v === '') delete r[k]; else r[k] = v
  return r
}
const mergeStyles = (a: Styles = {}, b: Styles = {}) => {
  const r: Styles = { ...a }
  for (const [bp, s] of Object.entries(b) as [keyof Styles, Record<string, string>][]) { const m = merge(r[bp], s); if (Object.keys(m).length) r[bp] = m; else delete r[bp] }
  return r
}
/** Solo attributi innocui: niente eventi, stile, sorgenti o nomi riservati al CMS. */
export const okAttr = (k: string) => /^(data-|aria-)[a-z0-9-]+$|^(id|role|title|lang|dir|tabindex)$/.test(k) && !/^data-(n|i|field|empty|placeholder|cms.*)$/.test(k)
const cleanAttrs = (a: Record<string, string>) => { for (const k of Object.keys(a)) if (!okAttr(k)) fail(`L'attributo "${k}" non è ammesso. Vanno bene id, role, title, lang, dir, tabindex, data-* e aria-*.`); return Object.fromEntries(Object.entries(a).map(([k, v]) => [k, String(v)])) }
const okId = (id: string) => /^[a-z][\w-]*$/i.test(id) || fail(`"${id}" non è un nome valido.`)
export const cleanSlug = (s: string) => {
  const parts = s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').split('/').map(x => x.replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '')).filter(Boolean)
  return '/' + parts.join('/')
}
const RESERVED = ['/studio', '/cms-preview', '/api', '/_next', '/uploads', '/cms-studio']

const coll = (doc: CmsDoc, id: string) => doc.collections?.find(c => c.id === id) ?? fail('Collezione non trovata.') as never
/** Un indirizzo libero dentro la collezione: titolo, titolo-2, titolo-3… */
const itemSlug = (c: Collection, want: string, self?: string) => { const base = cleanSlug(want).split('/').filter(Boolean).join('-') || 'voce'; let s = base; for (let n = 2; c.items.some(i => i.slug === s && i.id !== self); n++) s = `${base}-${n}`; return s }
/** Il codice di una pagina importata intera si aspetta almeno una voce: senza, la pagina non si apre più. */
function almenoUna(doc: CmsDoc, c: Collection, schema?: Schema) {
  if (c.items.some(i => !i.draft)) return
  roots(doc).forEach(r => walk(r.root, n => { if (Object.values(n.lists ?? {}).some(l => l.collection === c.id) && schema?.blocks.find(b => b.type === n.type)?.intero) fail(`Lascia almeno una voce sul sito: le pagine che mostrano ${c.name} ne hanno bisogno.`) }))
}
function checkCollection(doc: CmsDoc, c: Collection) {
  if (c.slug === '/') fail('Scegli un indirizzo per la collezione, es. /blog.')
  if (RESERVED.some(r => c.slug === r || c.slug.startsWith(r + '/'))) fail(`L'indirizzo ${c.slug} è riservato.`)
  checkLang(doc, c.slug)
  if (doc.collections?.some(x => x !== c && x.id !== c.id && x.slug === c.slug)) fail(`Un'altra collezione usa già ${c.slug}.`)
  const keys = c.fields.map(f => f.key); if (new Set(keys).size !== keys.length || keys.some(k => !/^[a-z]\w*$/i.test(k))) fail('I campi della collezione hanno chiavi doppie o non valide.')
}
const checkLang = (doc: CmsDoc, slug: string) => { if (codeOf(doc, slug, true)) fail(`/${slug.split('/')[1]} è l'indirizzo di una lingua del sito.`) }
function checkSlug(doc: CmsDoc, slug: string, selfId?: string) {
  if (RESERVED.some(r => slug === r || slug.startsWith(r + '/'))) fail(`L'indirizzo ${slug} è riservato.`)
  checkLang(doc, slug)
  if (doc.pages.some(p => p.slug === slug && p.id !== selfId)) fail(`Esiste già una pagina con indirizzo ${slug}.`)
}

/** Cambia indirizzo a una pagina e a tutte le sue sottopagine, lasciando un reindirizzamento per ciascuna. */
function relocate(doc: CmsDoc, page: CmsPage, slug: string) {
  if (slug === '/') fail('L\'indirizzo / è della home.')
  if (slug.startsWith(page.slug + '/')) fail('Una pagina non può stare sotto sé stessa.')
  const moved = [page, ...descendants(doc, page)].map(p => ({ p, to: slug + p.slug.slice(page.slug.length) })), ids = new Set(moved.map(m => m.p.id))
  for (const { to } of moved) { const hit = doc.pages.find(x => x.slug === to && !ids.has(x.id)); checkSlug(doc, to, hit ? undefined : doc.pages.find(x => x.slug === to)?.id) }
  for (const { p, to } of moved) {
    const from = p.slug
    doc.redirects = doc.redirects.filter(r => r.from !== to).map(r => r.to === from ? { ...r, to } : r)
    doc.redirects.push({ from, to }); p.slug = to
  }
  doc.redirects = doc.redirects.filter(r => r.from !== r.to)
}
function apply(doc: CmsDoc, o: Op, schema?: Schema): CmsDoc {
  const block = (t: string) => schema?.blocks.find(b => b.type === t)
  const checkContainer = (n: CmsNode) => {
    if (n.type === 'component') fail('Dentro un componente si entra da "Modifica componente".')
    if (schema && !block(n.type)?.container) fail(`"${block(n.type)?.label ?? n.type}" non può contenere altri elementi.`)
  }
  const checkCycle = (n: CmsNode, owner: Owner) => {
    if (owner.kind === 'component') walk(n, x => { if (x.type === 'component' && usesComponent(doc, x.props.ref, owner.id)) fail('Un componente non può contenere sé stesso.') })
  }
  /** Controlla i tipi, completa i valori di partenza e garantisce id unici. */
  const normalize = (root: CmsNode) => {
    const ids = new Set<string>()
    roots(doc).forEach(r => walk(r.root, n => ids.add(n.id)))
    walk(root, n => {
      if (schema && n.type !== 'component' && !block(n.type)) fail(`Tipo di elemento "${n.type}" sconosciuto.`)
      if (n.type === 'component' && !doc.components.some(c => c.id === n.props?.ref)) fail(`Componente "${n.props?.ref}" non trovato.`)
      if (!/^[\w-]+$/.test(n.id ?? '') || ids.has(n.id)) n.id = uid()
      ids.add(n.id)
      if (n.attrs) n.attrs = cleanAttrs(n.attrs)
      const b = block(n.type)
      n.props = { ...structuredClone(b?.defaults ?? {}), ...n.props }
      if (b?.container && !n.children) n.children = []
    })
  }
  switch (o.op) {
    case 'node.insert': {
      const p = need(doc, o.parentId)
      checkContainer(p.node)
      normalize(o.node)
      checkCycle(o.node, p.owner)
      p.node.children ??= []
      p.node.children.splice(o.index ?? p.node.children.length, 0, o.node)
      return doc
    }
    case 'node.update': {
      const { node } = need(doc, o.id)
      if (o.props) {
        const f = block(node.type)?.fields
        if (f) for (const k of Object.keys(o.props)) if (!(k in f)) fail(`Il campo "${k}" non esiste in "${block(node.type)!.label}". Campi: ${Object.keys(f).join(', ') || 'nessuno'}.`)
        node.props = { ...node.props, ...o.props }
      }
      if (o.styles) {
        node.styles = mergeStyles(node.styles, o.styles)
      }
      if (o.name !== undefined) node.name = o.name || undefined
      if (o.hidden) node.hidden = { ...node.hidden, ...o.hidden }
      if (o.classes) { for (const c of o.classes) if (!doc.classes?.some(x => x.id === c)) fail(`Lo stile condiviso "${c}" non esiste.`); node.classes = o.classes.length ? o.classes : undefined }
      if (o.scale !== undefined) { if (o.scale && !doc.type?.some(t => t.id === o.scale)) fail(`"${o.scale}" non è nella scala tipografica.`); node.scale = o.scale || undefined }
      if (o.parts) {
        const p = { ...node.parts }
        for (const [k, s] of Object.entries(o.parts)) {
          if (!/^[\w-]+(\.(\*|#|[\w-]+))*$/.test(k)) fail(`"${k}" non è un campo valido.`)
          const m = s ? mergeStyles(p[k], s) : {}
          if (Object.keys(m).length) p[k] = m; else delete p[k]
        }
        node.parts = Object.keys(p).length ? p : undefined
      }
      if (o.bind) { node.bind = merge(node.bind, o.bind); if (!Object.keys(node.bind).length) delete node.bind }
      if (o.lists) { for (const l of Object.values(o.lists)) if (l) coll(doc, l.collection); node.lists = merge(node.lists, o.lists); if (!Object.keys(node.lists).length) delete node.lists }
      if (o.attrs) { const a = cleanAttrs(o.attrs); node.attrs = Object.keys(a).length ? a : undefined }
      return doc
    }
    case 'node.move': {
      const s = need(doc, o.id), t = need(doc, o.parentId)
      if (!s.parent) fail('La radice della pagina non si può spostare.')
      checkContainer(t.node)
      let inside = false
      walk(s.node, n => { if (n.id === o.parentId) inside = true })
      if (inside) fail('Non puoi spostare un elemento dentro sé stesso.')
      checkCycle(s.node, t.owner)
      let i = o.index ?? t.node.children?.length ?? 0
      if (s.parent!.id === t.node.id && s.index < i) i--
      s.parent!.children!.splice(s.index, 1)
      ;(t.node.children ??= []).splice(i, 0, s.node)
      return doc
    }
    case 'node.delete': {
      const { parent, index } = need(doc, o.id)
      if (!parent) fail('La radice della pagina non si può eliminare.')
      parent!.children!.splice(index, 1)
      return doc
    }
    case 'node.motion': need(doc, o.id).node.motion = o.motion.length ? o.motion.map(m => ({ ...m, id: m.id || uid('m') })) : undefined; return doc
    case 'override.set': {
      const { node } = need(doc, o.id)
      if (node.type !== 'component') fail('Le personalizzazioni valgono solo sulle istanze di un componente.')
      // svuotare un testo è una scelta: resta vuoto. null invece torna a quello del componente
      const def = find(doc, o.inner)?.node.props ?? {}, m = { ...node.overrides?.[o.inner] }
      for (const [k, v] of Object.entries(o.props)) if (v === null || (v === '' && !def[k])) delete m[k]; else m[k] = v
      node.overrides = { ...node.overrides, [o.inner]: m }
      if (!Object.keys(m).length) delete node.overrides[o.inner]
      return doc
    }
    case 'component.create': {
      const s = need(doc, o.nodeId)
      if (!s.parent) fail('Seleziona un elemento della pagina, non la pagina intera.')
      okId(o.componentId); okId(o.instanceId)
      doc.components.push({ id: o.componentId, name: o.name, root: s.node })
      s.parent!.children![s.index] = { id: o.instanceId, type: 'component', props: { ref: o.componentId } }
      return doc
    }
    case 'component.rename': (doc.components.find(c => c.id === o.id) ?? fail('Componente non trovato.') as never).name = o.name; return doc
    case 'component.detach': {
      const s = need(doc, o.id)
      const c = doc.components.find(x => x.id === s.node.props.ref) ?? fail('Componente non trovato.') as never
      const copy = structuredClone(c.root)
      walk(copy, n => { n.props = { ...n.props, ...s.node.overrides?.[n.id] } })
      s.parent!.children![s.index] = cloneNode(copy)
      return doc
    }
    case 'component.delete': {
      if (countInstances(doc, o.id)) fail('Il componente è ancora usato: scollega o elimina prima le sue istanze.')
      doc.components = doc.components.filter(c => c.id !== o.id)
      return doc
    }
    case 'page.create': {
      const page = structuredClone(o.page)
      if (page.kind === 'collection') { const c = coll(doc, page.collection ?? ''); if (doc.pages.some(p => p.collection === c.id)) fail('Questa collezione ha già una pagina modello.') }
      if (page.kind === 'utility' && doc.pages.some(p => p.utility === page.utility)) fail('Questa pagina di utilità c\'è già.')
      page.slug = page.kind === 'collection' ? `${coll(doc, page.collection!).slug}/*` : cleanSlug(page.slug)
      checkSlug(doc, page.slug)
      page.seo ??= {}
      normalize(page.root)
      doc.pages.splice(o.index ?? doc.pages.length, 0, page)
      doc.redirects = doc.redirects.filter(r => r.from !== page.slug)
      return doc
    }
    case 'page.update': {
      const p = doc.pages.find(x => x.id === o.id) ?? fail('Pagina non trovata.') as never
      if (o.title !== undefined) p.title = o.title
      if (o.slug !== undefined) {
        const slug = cleanSlug(o.slug)
        if (slug !== p.slug) {
          if (p.slug === '/') fail('La home resta su /.')
          if (p.kind === 'collection') fail('L\'indirizzo si cambia nelle impostazioni della collezione.')
          if (p.utility && p.utility !== 'search') fail('Questa pagina non ha un indirizzo proprio.')
          relocate(doc, p, slug)
        }
      }
      if (o.seo) p.seo = merge(p.seo, o.seo)
      return doc
    }
    case 'page.move': {
      const i = doc.pages.findIndex(p => p.id === o.id)
      if (i < 0) fail('Pagina non trovata.')
      doc.pages.splice(o.index, 0, ...doc.pages.splice(i, 1))
      return doc
    }
    case 'redirect.set': {
      const from = '/' + String(o.from ?? '').trim().replace(/^https?:\/\/[^/]+/, '').replace(/^\/+|\/+$/g, '')
      if (o.to === null) { doc.redirects = doc.redirects.filter(r => r.from !== from); return doc }
      const to = String(o.to ?? ''), vivo = (s: string) => doc.pages.some(p => p.slug === s && !p.kind) || !!matchItem(doc, s)
      if (!/^\/[\w-]+(\/[\w-]+)*$/.test(from)) fail('Un indirizzo ha solo lettere, numeri, trattini e barre: es. /vecchia-pagina.')
      if (vivo(from)) fail('A questo indirizzo c\'è già una pagina.')
      if (!vivo(to)) fail('Scegli una pagina di arrivo che esiste.')
      doc.redirects = [...doc.redirects.filter(r => r.from !== from), { from, to }]; return doc
    }
    case 'page.delete': {
      const p = doc.pages.find(x => x.id === o.id) ?? fail('Pagina non trovata.') as never
      if (p.slug === '/') fail('La home non si può eliminare.')
      const kids = descendants(doc, p)
      if (kids.length && !o.deep) fail(`"${p.title}" ha ${kids.length === 1 ? 'una sottopagina' : `${kids.length} sottopagine`}: spostale oppure elimina tutto insieme.`)
      const gone = new Set([p, ...kids]), slugs = new Set([...gone].map(x => x.slug))
      doc.pages = doc.pages.filter(x => !gone.has(x))
      // senza la sua pagina la manutenzione non si vede: lasciarla accesa svuoterebbe solo la sitemap
      if (doc.site.closed && !doc.pages.some(x => x.utility === 'closed')) delete doc.site.closed
      doc.redirects = doc.redirects.filter(r => !slugs.has(r.to))
      return doc
    }
    case 'page.nest': {
      const p = doc.pages.find(x => x.id === o.id) ?? fail('Pagina non trovata.') as never
      if (p.slug === '/') fail('La home resta al primo posto.')
      if (p.kind) fail('Si annidano solo le pagine statiche.')
      const up = o.parentId ? doc.pages.find(x => x.id === o.parentId) ?? fail('Pagina di destinazione non trovata.') as never : null
      if (up?.slug === '/') fail('Le pagine di primo livello stanno già sotto la home.')
      if (up && (up === p || descendants(doc, p).includes(up))) fail('Una pagina non può stare sotto sé stessa.')
      if ((parentOf(doc, p)?.id ?? null) !== (up?.id ?? null) || (!up && p.slug.split('/').length > 2)) {
        const base = `${up?.slug ?? ''}/${segment(p.slug)}`; let slug = base
        for (let n = 2; doc.pages.some(x => x !== p && x.slug === slug); n++) slug = `${base}-${n}`
        relocate(doc, p, slug)
      }
      doc.pages.splice(doc.pages.indexOf(p), 1)
      const i = o.before ? doc.pages.findIndex(x => x.id === o.before) : -1
      doc.pages.splice(i < 0 ? doc.pages.length : i, 0, p)
      return doc
    }
    case 'collection.create': {
      const c = o.collection; okId(c.id); c.slug = cleanSlug(c.slug); c.items ??= []
      if (doc.collections?.some(x => x.id === c.id)) fail('Questa collezione esiste già.')
      checkCollection(doc, c); (doc.collections ??= []).push(c)
      return o.page ? apply(doc, { op: 'page.create', page: { ...o.page, kind: 'collection', collection: c.id } }, schema) : doc
    }
    case 'collection.update': {
      const c = coll(doc, o.id)
      if (o.name) c.name = o.name
      if (o.singular) c.singular = o.singular
      if (o.slug !== undefined) {
        const slug = cleanSlug(o.slug)
        if (slug !== c.slug) { c.old = [...new Set([...(c.old ?? []).filter(x => x !== slug), c.slug])].slice(-10); c.slug = slug; const t = doc.pages.find(p => p.collection === c.id); if (t) t.slug = `${slug}/*` }
      }
      if (o.fields) {
        const gone = c.fields.filter(f => !o.fields!.some(x => x.key === f.key)).map(f => f.key)
        c.fields = o.fields
        for (const i of c.items) for (const k of gone) delete i.values[k]
      }
      checkCollection(doc, c); return doc
    }
    case 'collection.delete': {
      const c = coll(doc, o.id)
      roots(doc).forEach(r => { if (r.owner.kind === 'page' && doc.pages.find(p => p.id === r.owner.id)?.collection === c.id) return; walk(r.root, n => { if (usesCollection(n, c.id)) fail(`${c.name} è ancora usata in un elenco del sito: togli prima quello.`) }) })
      doc.collections = doc.collections!.filter(x => x !== c); doc.pages = doc.pages.filter(p => p.collection !== c.id); return doc
    }
    case 'item.create': {
      const c = coll(doc, o.collection), i = o.item; okId(i.id)
      if (c.items.some(x => x.id === i.id)) i.id = uid('v')
      i.slug = itemSlug(c, i.slug || i.name); i.values ??= {}; c.items.splice(o.index ?? c.items.length, 0, i); return doc
    }
    case 'item.update': {
      const c = coll(doc, o.collection), i = c.items.find(x => x.id === o.id) ?? fail('Voce non trovata.') as never
      if (o.name !== undefined) i.name = o.name
      if (o.slug !== undefined) { const s = itemSlug(c, o.slug, i.id); if (s !== i.slug) { if (!i.draft) i.old = [...new Set([...(i.old ?? []).filter(x => x !== s), i.slug])].slice(-10); i.slug = s } }
      if (o.values) { for (const k of Object.keys(o.values)) if (!c.fields.some(f => f.key === k)) fail(`Il campo "${k}" non esiste in ${c.name}. Campi: ${c.fields.map(f => f.key).join(', ')}.`); i.values = { ...i.values, ...o.values } }
      if (o.draft !== undefined) { if (o.draft) { const era = !i.draft; i.draft = true; if (era) almenoUna(doc, c, schema) } else delete i.draft }
      return doc
    }
    case 'item.move': { const c = coll(doc, o.collection), i = c.items.findIndex(x => x.id === o.id); if (i < 0) fail('Voce non trovata.'); c.items.splice(o.index, 0, ...c.items.splice(i, 1)); return doc }
    case 'item.delete': { const c = coll(doc, o.collection); const via = c.items.find(x => x.id === o.id); c.items = c.items.filter(x => x !== via); if (via && !via.draft) almenoUna(doc, c, schema); return doc }
    case 'font.add': {
      if (!/^[\w-]+$/.test(o.font.id) || !/^[\w .&'-]+$/.test(o.font.family)) fail('Nome del font non valido.')
      doc.fonts = [...(doc.fonts ?? []).filter(f => f.id !== o.font.id), o.font]
      return doc
    }
    case 'font.delete': {
      const f = doc.fonts?.find(x => x.id === o.id) ?? fail('Font non trovato.') as never, all = JSON.stringify([doc.tokens, doc.type, doc.classes, doc.pages, doc.components])
      if (new RegExp(`--f-${f.id}(?![\\w-])`).test(all) || doc.tokens.some(t => t.kind === 'font' && familyOf(t.value) === f.family)) fail(`${f.family} è ancora usato nel sito.`)
      doc.fonts = doc.fonts!.filter(x => x !== f)
      return doc
    }
    case 'font.replace': {
      const l = fontChoices(doc).filter(f => f.group !== 'Del sito'), id = (f: { value: string }) => f.value.slice(8, -1), to = l.find(f => id(f) === o.to) ?? fail('Il font da usare non è nel sito: aggiungilo prima.') as never, old = l.find(f => id(f) === o.from), family = old?.family ?? familyOf(o.from)
      if (family === to.family) return doc
      const raw = `"${to.family}", ${doc.fonts?.find(f => f.id === o.to)?.category === 'serif' ? 'serif' : doc.fonts?.find(f => f.id === o.to)?.category === 'mono' ? 'monospace' : 'sans-serif'}`
      // stili, scala, parole evidenziate e traduzioni lo chiamano con la variabile; la palette e il codice col nome
      const swap = <T,>(v: T): T => { if (typeof v === 'string') return (old ? v.replace(new RegExp(`--f-${o.from}(?![\\w-])`, 'g'), `--f-${o.to}`) : v) as T; if (Array.isArray(v)) return v.map(swap) as T; return v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, k === 'font-family' && typeof x === 'string' && familyOf(x) === family ? `var(--f-${o.to})` : swap(x)])) as T : v }
      doc.tokens = doc.tokens.map(t => t.kind !== 'font' ? t : { ...t, value: familyOf(t.value) === family ? raw : swap(t.value) })
      doc.type = swap(doc.type); doc.classes = swap(doc.classes); doc.pages = swap(doc.pages); doc.components = swap(doc.components); doc.collections = swap(doc.collections); doc.i18n = swap(doc.i18n)
      for (const k of ['type', 'classes', 'collections', 'i18n'] as const) if (doc[k] === undefined) delete doc[k]
      return doc
    }
    case 'token.set': {
      if (!/^--[a-z0-9-]+$/i.test(o.token.cssVar)) fail('La variabile CSS deve essere del tipo --nome.')
      if (doc.tokens.some(t => t.cssVar === o.token.cssVar && t.id !== o.token.id)) fail(`${o.token.cssVar} esiste già.`)
      const i = doc.tokens.findIndex(t => t.id === o.token.id), n = { ...o.token }
      // cambiare a mano un colore unito lo separa; cambiare quello che vale cambia anche gli altri
      if (i >= 0 && n.come && n.value !== doc.tokens[i].value) { delete n.come; delete n.prima }
      if (i < 0) doc.tokens.push(n); else doc.tokens[i] = n
      for (const t of doc.tokens) if (t.come === n.id) t.value = n.value
      return doc
    }
    case 'token.delete': { const p = doc.tokens.filter(t => t.come === o.id); if (p.length) fail(`Altri colori sono uniti a questo: ${p.map(t => t.name).join(', ')}. Prima separali.`); doc.tokens = doc.tokens.filter(t => t.id !== o.id); return doc }
    case 'token.keep': case 'token.unify': {
      const find = (id: string) => doc.tokens.find(x => x.id === id) ?? fail('Colore non trovato nella palette.') as never
      if (o.op === 'token.keep') { for (const id of o.ids) { const t = find(id); if (o.ok) t.ok = true; else delete t.ok } return doc }
      if (o.to === null) { for (const id of o.ids) { const t = find(id); if (t.come) { t.value = t.prima ?? t.value; delete t.come; delete t.prima } } return doc }
      const to = find(o.to), l = o.ids.map(find)
      if (to.come) fail(`"${to.name}" è già unito a un altro colore.`)
      if (l.includes(to)) fail('Un colore non si unisce con se stesso.')
      if ([to, ...l].some(t => t.kind !== 'color')) fail('Si uniscono solo i colori.')
      // chi era già unito a uno di questi segue il gruppo
      for (const t of l) { for (const x of doc.tokens) if (x.come === t.id) { x.come = to.id; x.value = to.value } t.prima ??= t.value; t.value = to.value; t.come = to.id; delete t.ok }
      return doc
    }
    case 'type.set': o.styles.forEach(t => okId(t.id)); doc.type = o.styles; return doc
    case 'type.update': {
      const t = doc.type?.find(x => x.id === o.id) ?? fail(`"${o.id}" non è nella scala tipografica.`) as never
      if (o.name !== undefined) t.name = o.name
      if (o.styles) t.styles = mergeStyles(t.styles, o.styles)
      return doc
    }
    case 'type.keep': case 'type.unify': {
      const find = (id: string) => doc.type?.find(x => x.id === id) ?? fail(`"${id}" non è nella scala tipografica.`) as never
      if (o.op === 'type.keep') { for (const id of o.ids) { const t = find(id); if (o.ok) t.ok = true; else delete t.ok } return doc }
      if (o.to === null) { for (const id of o.ids) delete find(id).come; return doc }
      const to = find(o.to), look = o.look && o.look !== o.to ? find(o.look) : null
      if (to.come || look?.come) fail(`"${(to.come ? to : look!).name}" è già unificato con un altro stile.`)
      if (o.ids.includes(o.to)) fail('Uno stile non si unifica con se stesso.')
      const l = o.ids.map(find); if (look) { to.styles = aspetto(look); to.da = look.da; to.px = look.px }
      // chi era già unito a uno di questi segue il gruppo
      for (const t of l) { for (const x of doc.type!) if (x.come === t.id) x.come = o.to; t.come = o.to; delete t.ok }
      return doc
    }
    case 'type.delete': {
      if (doc.type?.some(t => t.come === o.id)) fail('Altri stili prendono il suo aspetto: prima separali.')
      if (/^(h[1-6]|p|small)$/.test(o.id)) fail('Gli stili legati ai tag non si eliminano.')
      roots(doc).forEach(r => walk(r.root, n => { if (n.scale === o.id) fail('Questo stile è ancora usato nel sito.') }))
      doc.type = doc.type?.filter(t => t.id !== o.id)
      return doc
    }
    case 'class.set': {
      okId(o.style.id)
      const l = doc.classes ??= [], i = l.findIndex(c => c.id === o.style.id)
      if (i < 0) l.push(o.style); else l[i] = o.style
      return doc
    }
    case 'class.update': {
      const c = doc.classes?.find(x => x.id === o.id) ?? fail('Stile condiviso non trovato.') as never
      if (o.name !== undefined) c.name = o.name
      if (o.styles) c.styles = mergeStyles(c.styles, o.styles)
      return doc
    }
    case 'class.delete':
      roots(doc).forEach(r => walk(r.root, n => { if (n.classes?.includes(o.id)) { n.classes = n.classes.filter(c => c !== o.id); if (!n.classes.length) delete n.classes } }))
      doc.classes = doc.classes?.filter(c => c.id !== o.id)
      return doc
    case 'asset.add': doc.assets = [o.asset, ...doc.assets.filter(a => a.id !== o.asset.id)]; return doc
    case 'asset.update': {
      const a = doc.assets.find(x => x.id === o.id) ?? fail('File non trovato.') as never
      if ((o.alt !== undefined && typeof o.alt !== 'string') || (o.deco !== undefined && typeof o.deco !== 'boolean')) fail('Testo alternativo non valido.')
      if (o.alt !== undefined || o.deco !== undefined || o.ai !== undefined) {
        // le altre misure della stessa foto hanno lo stesso testo
        const g = gemelle(doc.assets), c = g.get(a.id)
        for (const x of c ? doc.assets.filter(y => g.get(y.id) === c) : [a]) {
          // un testo scritto a mano è già riletto; un testo vero toglie il segno di decorativa
          if (o.alt !== undefined) { x.alt = o.alt; delete x.ai; if (o.alt) delete x.deco }
          if (o.deco !== undefined) { if (o.deco) x.deco = true; else delete x.deco; delete x.ai }
          if (o.ai !== undefined) { if (o.ai === true) x.ai = true; else delete x.ai }
        }
      }
      if (o.name !== undefined) a.name = o.name
      if (o.focus !== undefined) { if (o.focus && (a.type !== 'image' || !focusOk(o.focus))) fail('Il punto focale è una coppia di percentuali tra 0 e 100, solo per le immagini.'); if (!o.focus || (o.focus[0] === 50 && o.focus[1] === 50)) delete a.focus; else a.focus = [o.focus[0], o.focus[1]] }
      return doc
    }
    case 'asset.replace': {
      const a = doc.assets.find(x => x.id === o.id) ?? fail('File non trovato.') as never, b = doc.assets.find(x => x.id === o.by) ?? fail('File non trovato.') as never
      if (a.type !== b.type) fail('Il nuovo file deve essere dello stesso tipo.'); if (a.id !== b.id) scambia(doc, a.url, b.url)
      return doc
    }
    case 'asset.move': {
      if (o.folder !== null && !doc.folders?.some(f => f.id === o.folder)) fail('Cartella non trovata.')
      for (const id of o.ids) { const a = doc.assets.find(x => x.id === id) ?? fail('File non trovato.') as never; if (o.folder) a.folder = o.folder; else delete a.folder }
      return doc
    }
    case 'folder.set': {
      const l = doc.folders ??= [], { id, parent } = o.folder, name = String(o.folder.name ?? '').trim(), old = l.find(f => f.id === id); if (!id || !FOLDER_NAME.test(name)) fail('Il nome di una cartella va da 1 a 60 caratteri, senza / \\ < >.')
      if (parent && !l.some(f => f.id === parent)) fail('Cartella non trovata.')
      for (let p = parent, n = 0; p; p = l.find(f => f.id === p)?.parent) if (p === id || n++ > 500) fail('Una cartella non può stare dentro sé stessa.')
      if (l.some(f => f.id !== id && (f.parent ?? '') === (parent ?? '') && f.name.toLowerCase() === name.toLowerCase())) fail(`C'è già una cartella "${name}" qui.`)
      const next = { id, name, ...(parent ? { parent } : {}) }; if (old) l[l.indexOf(old)] = next; else l.push(next)
      return doc
    }
    case 'folder.delete': {
      const f = doc.folders?.find(x => x.id === o.id); if (!f) return fail('Cartella non trovata.')
      doc.folders = doc.folders!.filter(x => x !== f); const up = f.parent && doc.folders.some(x => x.id === f.parent) ? f.parent : undefined
      // chi sale e trova un nome già preso ne prende uno libero
      for (const c of doc.folders) if (c.parent === f.id) { if (up) c.parent = up; else delete c.parent; const base = c.name; for (let n = 2; doc.folders.some(x => x !== c && x.parent === c.parent && x.name.toLowerCase() === c.name.toLowerCase()); n++) c.name = `${base.slice(0, 54)} ${n}` }
      for (const a of doc.assets) if (a.folder === f.id) { if (up) a.folder = up; else delete a.folder }
      if (!doc.folders.length) delete doc.folders; return doc
    }
    case 'asset.delete': doc.assets = doc.assets.filter(a => a.id !== o.id); prune(doc); return doc
    case 'plugin.set': {
      const cur = doc.plugins[o.id] ?? { on: false, options: {} }
      doc.plugins[o.id] = { on: o.on ?? cur.on, options: { ...cur.options, ...o.options } }
      return doc
    }
    case 'link.replace':
      mapNodes(doc, (v, k) => {
        if (k === 'href' && v === o.from) return o.to
        if (typeof v === 'string' && !FIXED_KEYS.includes(k) && /\]\(|\]\{/.test(v)) { const r = parseRich(v); if (r.some(x => x.m.a === o.from)) return serializeRich(r.map(x => x.m.a === o.from ? { t: x.t, m: { ...x.m, a: o.to } } : x)) }
      })
      return doc
    case 'text.replace':
      if (!o.from) fail('Indica il testo da cercare.')
      mapNodes(doc, (v, k) => {
        if (FIXED_KEYS.includes(k)) return v
        if (typeof v === 'string' && v.includes(o.from)) return v.replaceAll(o.from, o.to)
      }, o.pageId)
      return doc
    case 'contact.set': {
      const c = o.contact, l = doc.contacts ??= [], i = l.findIndex(x => x.id === c?.id), old = l[i]; if (!c?.id || !Object.hasOwn(KINDS, c.kind)) fail('Contatto non valido.')
      const next: Contact = { id: c.id, kind: c.kind, ...(c.label ? { label: c.label } : {}), value: String(c.value ?? '') }; if (i < 0) l.push(next); else l[i] = next
      for (const from of o.hrefs ?? []) if (from && from !== '#') doc = apply(doc, { op: 'link.replace', from, to: `contact:${c.id}` }, schema)
      // il numero scritto nelle pagine segue quello dell'elenco
      const was = old && contactText(old).trim(), now = contactText(next).trim(); if (was && now && was !== now && was.length > 5 && /\d{4}|@/.test(was.replace(/\s/g, ''))) { doc = apply(doc, { op: 'text.replace', from: was, to: now }, schema); for (const t of Object.values(doc.i18n ?? {})) for (const e of Object.values(t)) if (e.t?.includes(was)) e.t = e.t.split(was).join(now) }
      return doc
    }
    case 'contact.move': { const l = doc.contacts ?? [], i = l.findIndex(x => x.id === o.id); if (i < 0) fail('Contatto non trovato.'); l.splice(Math.max(0, Math.min(l.length - 1, o.index)), 0, ...l.splice(i, 1)); return doc }
    case 'contact.delete': {
      const c = doc.contacts?.find(x => x.id === o.id); if (!c) return fail('Contatto non trovato.')
      // chi lo usava conserva l'indirizzo che aveva
      doc = apply(doc, { op: 'link.replace', from: `contact:${c.id}`, to: contactHref(c) || '#' }, schema); doc.contacts = doc.contacts!.filter(x => x.id !== c.id); if (!doc.contacts.length) delete doc.contacts; return doc
    }
    case 'site.update': doc.site = { ...doc.site, ...o.site }; if (!doc.site.modules) delete doc.site.modules; if (doc.site.grid && !Object.keys(doc.site.grid).length) delete doc.site.grid; return doc
    case 'goal.set': {
      const g = o.goal, l = [...doc.site.stats?.goals ?? []], i = l.findIndex(x => x.id === g?.id); if (!g?.id || !g.name?.trim()) fail('Un obiettivo ha un nome.')
      const next: Goal = { id: g.id, name: g.name.trim(), on: g.on, target: g.target }; if (i < 0) l.push(next); else l[i] = next
      doc.site.stats = { ...doc.site.stats, goals: l }; return doc
    }
    case 'goal.delete': { const l = doc.site.stats?.goals?.filter(x => x.id !== o.id) ?? []; const { goals: _, ...rest } = doc.site.stats ?? {}; doc.site.stats = l.length ? { ...rest, goals: l } : rest; if (!Object.keys(doc.site.stats).length) delete doc.site.stats; return doc }
    case 'locale.set': {
      const { code, on, slugs } = o.locale ?? {}; if (!CODE.test(code ?? '')) fail('Il codice della lingua è di due lettere, es. en, oppure en-gb.')
      if (code === doc.site.lang) fail('È già la lingua principale del sito.')
      const l = doc.site.locales ??= [], i = l.findIndex(x => x.code === code)
      if (i < 0) { if ([...doc.pages, ...(doc.collections ?? [])].some(x => x.slug.split('/')[1] === code)) fail(`C'è già una pagina su /${code}: cambiale indirizzo e riprova.`); if (l.length >= 30) fail('Il massimo è 30 lingue.') }
      const next: Locale = { ...(i < 0 ? {} : l[i]), code, ...(on === undefined ? {} : { on }), ...(slugs === undefined ? {} : { slugs }) }
      if (!next.on) delete next.on; if (next.slugs !== false) delete next.slugs
      if (i < 0) l.push(next); else l[i] = next
      return doc
    }
    case 'locale.delete': { doc.site.locales = doc.site.locales?.filter(l => l.code !== o.code); if (!doc.site.locales?.length) delete doc.site.locales; if (doc.i18n) { delete doc.i18n[o.code]; if (!Object.keys(doc.i18n).length) delete doc.i18n } doc.redirects = doc.redirects.filter(r => r.from.split('/')[1] !== o.code); return doc }
    case 'i18n.set': {
      if (!doc.site.locales?.some(l => l.code === o.locale)) fail(`La lingua "${o.locale}" non è tra quelle del sito.`)
      const tr = (doc.i18n ??= {})[o.locale] ??= {}
      for (const [k, t] of Object.entries(o.entries)) {
        const src = sourceText(doc, k); if (!t) { if (Object.hasOwn(tr, k)) delete tr[k]; continue }
        if (src === undefined || !KEY.test(k)) continue
        // due pagine sorelle non possono finire allo stesso indirizzo
        let v = t; if (/^p\.[^.]+\.slug$|^c\.[^.]+\.slug$|\.\$slug$/.test(k)) { const base = cleanSlug(t).split('/').filter(Boolean).join('-'); if (!base) continue; const sib = siblings(doc, k, o.locale); v = base; for (let n = 2; sib.has(v); n++) v = `${base}-${n}` }
        tr[k] = { t: v, h: o.from?.[k] ?? hash(src) }
      }
      prune(doc); return doc
    }
    case 'doc.replace': { const d = structuredClone(o.doc); delete d.lastmod; return d }
    default: return fail(`Operazione "${(o as any).op}" sconosciuta.`)
  }
}

/** Applica le operazioni a una copia: se una fallisce, non cambia nulla. */
export function applyOps(doc: CmsDoc, ops: Op[], schema?: Schema): CmsDoc {
  let next = structuredClone(doc)
  for (const o of structuredClone(ops)) next = apply(next, o, schema)
  if (ops.some(o => MOVES.test(o.op))) keepAddresses(doc, next)
  return next
}
const MOVES = /^(page\.(update|nest)|collection\.update|item\.update|i18n\.set|locale\.set)$/
/** Se l'indirizzo di una pagina cambia in una lingua già online, quello vecchio reindirizza al nuovo. */
function keepAddresses(before: CmsDoc, after: CmsDoc) {
  for (const l of before.site.locales ?? []) if (l.on && after.site.locales?.some(x => x.code === l.code && x.on)) {
    const now = addresses(after, l.code), used = new Set(now.values())
    for (const [id, from] of addresses(before, l.code)) { const to = now.get(id); if (!to || to === from) continue; after.redirects = after.redirects.map(r => r.to === from ? { ...r, to } : r).filter(r => r.from !== from && r.from !== to && r.from !== r.to); if (!used.has(from)) after.redirects.push({ from, to }) }
  }
}
/** Gli indirizzi già presi allo stesso livello, in quella lingua. */
function siblings(doc: CmsDoc, key: string, code: string) {
  const [k, a, b] = key.split('.'), own = k === 'i' ? `${a}/${b}` : a, l = addresses(doc, code), base = addresses(doc, doc.site.lang), c = doc.collections?.find(x => x.id === a)
  const me = k === 'c' ? c!.slug : base.get(own) ?? (k === 'i' ? `${c!.slug}/${c!.items.find(i => i.id === b)?.slug}` : ''), up = me.slice(0, me.lastIndexOf('/'))
  return new Set([...base].filter(([id, p]) => id !== own && p !== '/' && p.slice(0, p.lastIndexOf('/')) === up).map(([id]) => l.get(id)!.split('/').at(-1)!))
}

export function countInstances(doc: CmsDoc, compId: string) {
  let n = 0
  roots(doc).forEach(r => walk(r.root, x => { if (x.type === 'component' && x.props.ref === compId) n++ }))
  return n
}

export interface LinkUse { owner: Owner; nodeId: string; href: string; label: string }
export function collectLinks(doc: CmsDoc): LinkUse[] {
  const out: LinkUse[] = []
  for (const { owner, root } of roots(doc)) walk(root, n => {
    const visit = (v: any, sib: any) => {
      if (typeof v === 'string') { if (/\]\(|\]\{/.test(v)) for (const r of parseRich(v)) if (r.m.a) out.push({ owner, nodeId: n.id, href: r.m.a, label: r.t }) }
      else if (Array.isArray(v)) v.forEach(x => visit(x, x))
      else if (v && typeof v === 'object') {
        if (typeof v.href === 'string') out.push({ owner, nodeId: n.id, href: v.href, label: plain(String(sib?.label ?? sib?.text ?? sib?.name ?? sib?.title ?? n.props.text ?? n.name ?? n.type)) })
        else Object.values(v).forEach(x => visit(x, v))
      }
    }
    Object.entries(n.props).forEach(([k, v]) => k !== 'embed' && visit(v, n.props))
    Object.values(n.overrides ?? {}).forEach(o => Object.values(o).forEach(v => visit(v, o)))
  })
  return out
}

export type LinkState = 'interno' | 'esterno' | 'ancora' | 'contatto' | 'vuoto' | 'rotto'
export function linkState(doc: CmsDoc, href: string): LinkState {
  if (!href || href === '#') return 'vuoto'
  if (href.startsWith('page:')) return doc.pages.some(p => p.id === href.slice(5).split('#')[0]) ? 'interno' : 'rotto'
  if (href.startsWith('item:')) return resolveHref(doc, href) === '#' ? 'rotto' : 'interno'
  if (href.startsWith('contact:')) { const c = contactOf(doc, href); return c && contactHref(c) ? 'contatto' : 'rotto' }
  if (href.startsWith('#')) return 'ancora'
  if (/^(mailto|tel):/.test(href)) return 'contatto'
  if (/^https?:\/\//.test(href)) return 'esterno'
  if (href.startsWith('/')) {
    const path = href.split(/[?#]/)[0].replace(/(.)\/$/, '$1'), code = codeOf(doc, path, true); if (code) doc = localize(doc, code)
    return path.startsWith('/uploads/') || doc.pages.some(p => p.slug === path) || matchItem(doc, path) || doc.redirects.some(r => r.from === path) ? 'interno' : 'rotto'
  }
  return 'rotto'
}

export function resolveHref(doc: CmsDoc, href = ''): string {
  if (href.startsWith('page:')) {
    const [id, hash] = href.slice(5).split('#')
    const p = doc.pages.find(x => x.id === id)
    return p ? p.slug + (hash ? '#' + hash : '') : '#'
  }
  if (href.startsWith('item:')) { const [cid, iid] = href.slice(5).split('/'), c = doc.collections?.find(x => x.id === cid), i = c?.items.find(x => x.id === iid); return (c && i && !i.draft && itemUrl(doc, c, i)) || '#' }
  if (href.startsWith('contact:')) { const c = contactOf(doc, href); return (c && contactHref(c)) || '#' }
  return /^(https?:\/\/|mailto:|tel:|\/|#)/i.test(href) ? localHref(doc, href) : '#'
}
export const usesAsset = (doc: CmsDoc, url: string) => {
  let n = 0
  const count = (v: any) => { n += JSON.stringify(v ?? null).split(JSON.stringify(url).slice(1, -1)).length - 1 }
  roots(doc).forEach(r => walk(r.root, x => { count(x.props); count(x.overrides); count(x.styles) }))
  doc.pages.forEach(p => count(p.seo.image)); count(doc.site.image); count(doc.site.favicon); count(doc.classes); doc.collections?.forEach(c => c.items.forEach(i => count(i.values)))
  return n
}
