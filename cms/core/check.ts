import { FOLDER_NAME } from './folders.ts'
import { badTrack } from './track.ts'
import { badBanner, badStats } from './stats.ts'
import { EVENTS } from './types.ts'
import type { CField, CmsDoc, CmsNode, Field, Motion, Schema, Styles } from './types.ts'
import { ANIMATABLE } from './motion.ts'
import { KINDS } from './contacts.ts'
import { focusOk, roots, walk } from './ops.ts'
import { CODE, KEY as TKEY } from './i18n.ts'

/** Ultimo controllo prima di salvare, uguale per tutti: persone, ospiti e AI.
 *  Guarda il documento intero e non le singole operazioni, così vale anche per i modi di modificarlo che verranno. */
const KEY = /^\$?[A-Za-z]\w{0,60}$/, WANT: Record<CField['type'], Field['type']> = { text: 'textarea', rich: 'textarea', body: 'textarea', image: 'image', video: 'video', link: 'link', date: 'text', number: 'number', color: 'color', boolean: 'boolean', gallery: 'list' }
const ID = /^[\w-]{1,80}$/, MAX_TEXT = 20_000, MAX_DOC = 4_000_000
// chiavi con un significato speciale per React o per gli oggetti JavaScript
const BAD_KEY = /^(dangerouslySetInnerHTML|innerHTML|srcDoc|ref|children|__proto__|constructor|prototype|on[A-Z]\w*)$/
const okUrl = (u: unknown) => typeof u === 'string' && u.length < 3000 && /^(https?:\/\/|\/(?!\/)|#|page:|item:|contact:|mailto:|tel:|$)/i.test(u)
const plainObject = (v: unknown): v is Record<string, any> => !!v && typeof v === 'object' && !Array.isArray(v)

class Bad extends Error {}
const no = (m: string): never => { throw new Bad(m) }
const id = (v: unknown, what: string) => { if (typeof v !== 'string' || !ID.test(v)) no(`${what}: id non valido.`) }
const str = (v: unknown, what: string, max = 500) => { if (v !== undefined && v !== null && (typeof v !== 'string' || v.length > max)) no(`${what}: testo non valido o troppo lungo.`) }
const url = (v: unknown, what: string) => { if (v !== undefined && v !== null && !okUrl(v)) no(`${what}: indirizzo non valido.`) }
const web = (v: unknown, what: string) => { url(v, what); if (typeof v === 'string' && /\s/.test(v)) no(`${what}: un indirizzo non ha spazi.`); if (typeof v === 'string' && /^https?:/i.test(v)) try { new URL(v) } catch { no(`${what}: indirizzo non valido.`) } }

function value(v: unknown, what: string, depth = 0) {
  if (depth > 8) no(`${what}: contenuto troppo annidato.`)
  if (typeof v === 'string') { if (v.length > MAX_TEXT) no(`${what}: testo troppo lungo.`) }
  else if (Array.isArray(v)) { if (v.length > 500) no(`${what}: elenco troppo lungo.`); v.forEach(x => value(x, what, depth + 1)) }
  else if (plainObject(v)) for (const [k, x] of Object.entries(v)) { if (BAD_KEY.test(k)) no(`${what}: il campo "${k}" non è ammesso.`); value(x, what, depth + 1) }
}
/** Un campo di testo deve contenere testo, un link un link: altrimenti il componente del sito va in errore per i visitatori. */
function field(v: any, f: Field, what: string) {
  if (v === undefined || v === null) return
  const w = `${what}, ${f.label}`
  if (f.type === 'link') { if (!plainObject(v)) no(`${w}: valore non valido.`); if (v.href !== undefined && typeof v.href !== 'string') no(`${w}: indirizzo non valido.`) }
  else if (f.type === 'image') { if (!plainObject(v)) no(`${w}: valore non valido.`); url(v.src, w); str(v.alt, w, 2000) }
  else if (f.type === 'list') { if (!Array.isArray(v)) no(`${w}: valore non valido.`); for (const x of v) { if (!plainObject(x)) no(`${w}: valore non valido.`); for (const [k, g] of Object.entries(f.fields)) field(x[k], g, w) } }
  else if (typeof v === 'object') no(`${w}: valore non valido.`)
  else if (f.type === 'video') url(v, w)
}
function styles(s: Styles | undefined, what: string) {
  for (const b of Object.values(s ?? {})) for (const [k, v] of Object.entries(b ?? {})) if (!/^-{0,2}[a-z][a-z0-9-]*$/i.test(k) || !['string', 'number'].includes(typeof v) || String(v).length > 2000) no(`${what}: stile "${k}" non valido.`)
}
/** Si animano solo le proprietà previste: GSAP saprebbe scrivere anche innerHTML e gli attributi, cioè codice. */
function motion(m: Motion, what: string) {
  id(m.id, what); if (m.on) id(m.on, what); if (m.part !== undefined && (typeof m.part !== 'string' || !/^[\w-]{1,40}(\.([\w-]{1,40}|\*)){0,6}$/.test(m.part))) no(`${what}: parte dell'interazione non valida.`); str(m.start, what); str(m.end, what); str(m.event, what)
  for (const x of [m, ...(m.steps ?? [])]) if (typeof x.ease !== 'string' || !/^[\w.(), -]{0,60}$/.test(x.ease)) no(`${what}: curva dell'interazione non valida.`)
  for (const vars of [m.vars, m.to, ...(m.steps ?? []).map(s => s.vars)]) for (const [k, v] of Object.entries(vars ?? {})) if (!Object.hasOwn(ANIMATABLE, k) || (typeof v !== 'number' && (typeof v !== 'string' || v.length > 300 || /[<>]/.test(v)))) no(`${what}: "${k}" non si può animare. Vanno bene: ${Object.keys(ANIMATABLE).join(', ')}.`)
}
function node(n: CmsNode, doc: CmsDoc, schema?: Schema) {
  const def = schema?.blocks.find(b => b.type === n.type), what = n.name || def?.label || n.type
  id(n.id, what); str(n.name, what); if (!plainObject(n.props)) no(`${what}: contenuti non validi.`)
  const { ref, ...rest } = n.props; if (n.type === 'component') id(ref, what); else if (ref !== undefined) no(`${what}: il campo "ref" non è ammesso.`)
  value(n.type === 'embed' ? { ...rest, embed: '' } : rest, what); value(n.overrides ?? {}, what)
  if (n.type === 'embed') str(n.props.embed, what, 200_000)
  for (const [k, f] of Object.entries(def?.fields ?? {})) if (k !== 'embed') field(n.props[k], f, what)
  if (n.overrides && schema) for (const [inner, o] of Object.entries(n.overrides)) {
    let t: CmsNode | undefined; for (const c of doc.components) walk(c.root, x => { if (x.id === inner) t = x })
    const d = schema.blocks.find(b => b.type === t?.type); for (const [k, f] of Object.entries(d?.fields ?? {})) if (k !== 'embed') field(o[k], f, what)
  }
  for (const [k, v] of Object.entries(n.bind ?? {})) if (!ID.test(k) || typeof v !== 'string' || !KEY.test(v)) no(`${what}: collegamento non valido.`)
  for (const [k, l] of Object.entries(n.lists ?? {})) { if (!ID.test(k) || !plainObject(l?.map)) no(`${what}: collegamento non valido.`); id(l.collection, what); if (l.sort && !KEY.test(l.sort)) no(`${what}: ordine non valido.`); for (const [a, b] of Object.entries(l.map)) if (!ID.test(a) || typeof b !== 'string' || (b && !KEY.test(b))) no(`${what}: collegamento non valido.`); for (const x of [l.limit, l.offset]) if (x !== undefined && (!Number.isInteger(x) || x < 0)) no(`${what}: numero di voci non valido.`) }
  styles(n.styles, what); for (const [k, s] of Object.entries(n.parts ?? {})) { if (!/^[\w-]{1,40}(\.([\w-]{1,40}|\*|#)){0,6}$/.test(k)) no(`${what}: "${k.slice(0, 40)}" non è un campo valido.`); styles(s, what) }
  n.classes?.forEach(c => id(c, what)); if (n.scale) id(n.scale, what); n.motion?.forEach(m => motion(m, what))
}

/** Restituisce il motivo per cui il documento non si può salvare, oppure null. */
export function problem(doc: CmsDoc, schema?: Schema): string | null {
  try {
    if (doc?.version !== 1 || !Array.isArray(doc.pages) || !Array.isArray(doc.components) || !Array.isArray(doc.assets) || !Array.isArray(doc.tokens) || !Array.isArray(doc.redirects) || !plainObject(doc.plugins) || !plainObject(doc.site)) no('Documento del sito non valido.')
    if (JSON.stringify(doc).length > MAX_DOC) no('Il sito supera i 4 MB di contenuti.')
    if (doc.pages[0]?.slug !== '/' && !doc.pages.some(p => p.slug === '/')) no('Manca la home.')
    for (const k of ['name', 'lang', 'titleTemplate'] as const) str(doc.site[k], 'Sito'); str(doc.site.description, 'Sito', 2000)
    web(doc.site.url, 'Dominio del sito'); web(doc.site.image, 'Immagine del sito'); web(doc.site.favicon, 'Icona del sito')
    if (doc.site.locales !== undefined) { const l = doc.site.locales; if (!Array.isArray(l) || l.length > 30 || new Set(l.map(x => x?.code)).size !== l.length || l.some(x => !CODE.test(x?.code ?? '') || x.code === doc.site.lang)) no('Lingue del sito non valide.') }
    if (doc.contacts !== undefined) { if (!Array.isArray(doc.contacts) || doc.contacts.length > 100) no('Contatti non validi.'); for (const c of doc.contacts) { id(c?.id, 'Contatti'); if (!Object.hasOwn(KINDS, c.kind)) no('Contatti: tipo non valido.'); if (typeof c.value !== 'string') no('Contatti: valore non valido.'); str(c.value, 'Contatti', 600); str(c.label, 'Contatti', 120) } }
    if (doc.site.grid !== undefined && (!plainObject(doc.site.grid) || Object.entries(doc.site.grid).some(([k, v]) => !/^(base|wide|tablet|landscape|mobile)$/.test(k) || !plainObject(v) || Object.entries(v).some(([p, n]) => !/^(cols|gap|side)$/.test(p) || typeof n !== 'number' || !(n >= 0 && n <= 2000))))) no('Colonne guida non valide.')
    str(doc.site.glossary, 'Glossario', 8000); if (doc.site.devBadge !== undefined && typeof doc.site.devBadge !== 'boolean') no('Indicatore di Next non valido.')
    if (doc.site.modules !== undefined && (!plainObject(doc.site.modules) || Object.entries(doc.site.modules).some(([k, v]) => !/^[a-z]{1,30}$/.test(k) || typeof v !== 'boolean'))) no('Moduli dello studio non validi.')
    const en = doc.site.entity; if (en !== undefined) { if (!plainObject(en)) no('Chi siete: dati non validi.'); for (const [k, v] of Object.entries(en)) { if (k === 'sameAs') { if (!Array.isArray(v) || v.length > 30) no('Chi siete: profili non validi.'); for (const u of v) if (!/^https?:\/\//.test(u) || !okUrl(u)) no('Chi siete: i profili sono indirizzi che iniziano con https://.') } else str(v, 'Chi siete', 2000) } if (en.type && !['Organization', 'LocalBusiness', 'ProfessionalService', 'Restaurant', 'Store', 'Person'].includes(en.type)) no('Chi siete: tipo non valido.'); web(en.logo, 'Logo') }
    if (doc.site.track !== undefined) { const e = plainObject(doc.site.track) ? badTrack(doc.site.track) : 'Google e Pixel: impostazioni non valide.'; if (e) no(e) }
    if (doc.site.stats !== undefined) { const e = badStats(doc.site.stats); if (e) no(e) }
    if (doc.site.banner !== undefined) { const e = badBanner(doc.site.banner); if (e) no(e) }
    if (doc.site.bots !== undefined && !plainObject(doc.site.bots)) no('Robot non validi.')
    if (doc.site.disallow !== undefined && (!Array.isArray(doc.site.disallow) || doc.site.disallow.length > 100 || doc.site.disallow.some(p => typeof p !== 'string' || !/^\/[^\s#]{0,300}$/.test(p)))) no('robots.txt: ogni percorso inizia con / e non ha spazi.')
    if (doc.i18n !== undefined && !plainObject(doc.i18n)) no('Traduzioni non valide.')
    for (const [code, tr] of Object.entries(doc.i18n ?? {})) {
      if (!CODE.test(code) || !plainObject(tr)) no('Traduzioni non valide.')
      for (const [k, e] of Object.entries(tr)) { if (!TKEY.test(k) || k.length > 400 || !plainObject(e) || typeof e.t !== 'string' || !e.t || e.t.length > 100_000 || !/^[a-z0-9]{1,14}$/.test(e.h ?? '')) no(`Traduzione in ${code} non valida.`); if (/(^[pc]\.[^.]+\.slug|\.\$slug)$/.test(k) && !/^[a-z0-9-]{1,120}$/.test(e.t)) no(`Indirizzo in ${code} non valido.`) }
    }
    for (const t of doc.tokens) { id(t.id, 'Palette'); if (!/^--[a-z0-9-]+$/i.test(t.cssVar)) no('Palette: variabile non valida.'); str(t.value, 'Palette', 1000); if (t.prima !== undefined) str(t.prima, 'Palette', 1000); if (t.come !== undefined) id(t.come, 'Palette') }
    for (const t of [...(doc.type ?? []), ...(doc.classes ?? [])]) { id(t.id, t.name); styles(t.styles, t.name); if ('css' in t && t.css !== undefined) str(t.css, t.name, 1000) }
    for (const f of doc.fonts ?? []) { id(f.id, 'Font'); if (!/^[\w .&'-]{1,80}$/.test(f.family)) no('Font: nome non valido.'); if (f.fit !== undefined && !(Array.isArray(f.fit) && f.fit.length === 3 && f.fit.every(n => typeof n === 'number' && n >= 0 && n <= 400))) no('Font: ripiego non valido.'); for (const x of f.faces ?? []) { url(x.url, 'Font'); str(x.weight, 'Font', 20); str(x.range, 'Font', 2000); if (!/^[1-9]\d{0,3}( [1-9]\d{0,3})?$/.test(String(x.weight))) no('Font: peso non valido, es. 600.') } }
    if (doc.folders !== undefined) { if (!Array.isArray(doc.folders) || doc.folders.length > 500) no('Cartelle non valide.'); for (const f of doc.folders) { id(f?.id, 'Cartella'); if (typeof f.name !== 'string' || !FOLDER_NAME.test(f.name)) no('Cartella: nome non valido.'); if (f.parent !== undefined) id(f.parent, 'Cartella') } }
    for (const a of doc.assets) { if (a.folder !== undefined) id(a.folder, 'File'); id(a.id, 'File'); str(a.name, 'File', 300); str(a.alt, 'File', 2000); for (const k of ['deco', 'ai'] as const) if (a[k] !== undefined && typeof a[k] !== 'boolean') no('File: testo alternativo non valido.'); url(a.url, 'File'); url(a.poster, 'File'); url(a.fallback, 'File'); if (a.focus !== undefined && !focusOk(a.focus)) no('File: punto focale non valido.'); a.variants?.forEach(v => { url(v.url, 'File'); if (typeof v.w !== 'number') no('File: misura non valida.') }) }
    for (const [k, p] of Object.entries(doc.plugins)) { id(k, 'Plugin'); if (BAD_KEY.test(k)) no('Plugin: id non valido.'); value(p.options ?? {}, 'Plugin') }
    for (const r of doc.redirects) if (![r.from, r.to].every(s => typeof s === 'string' && /^\/(?!\/)[\w/-]*$/.test(s))) no('Reindirizzamento non valido.')
    for (const c of doc.components) { id(c.id, 'Componente'); str(c.name, 'Componente') }
    for (const p of doc.pages) {
      id(p.id, 'Pagina'); str(p.title, 'Pagina'); if (p.kind && !['collection', 'utility'].includes(p.kind)) no(`${p.title}: tipo di pagina non valido.`); if (p.seo?.imageField && !KEY.test(p.seo.imageField)) no(`${p.title}: campo non valido.`)
      if (!(p.kind === 'collection' ? /^(\/[a-z0-9-]+)+\/\*$/ : /^\/([a-z0-9-]+(\/[a-z0-9-]+)*)?$/).test(p.slug)) no(`${p.title}: indirizzo non valido.`)
      if (p.seo?.event && !Object.hasOwn(EVENTS, p.seo.event)) no(`${p.title}: evento non valido.`)
      str(p.seo?.title, p.title); str(p.seo?.description, p.title, 2000); web(p.seo?.image, p.title); web(p.seo?.canonical, p.title); str(p.seo?.price, p.title, 60); if (p.seo?.currency && !/^[A-Z]{3}$/.test(p.seo.currency)) no(`${p.title}: valuta non valida, es. EUR.`); if (p.seo?.schema && !['page', 'about', 'contact', 'article', 'service', 'product'].includes(p.seo.schema)) no(`${p.title}: tipo di contenuto non valido.`)
    }
    if (doc.collections && !Array.isArray(doc.collections)) no('Collezioni non valide.')
    for (const c of doc.collections ?? []) {
      id(c.id, 'Collezione'); str(c.name, 'Collezione', 80); str(c.singular, c.name, 80); if (!/^(\/[a-z0-9-]+)+$/.test(c.slug)) no(`${c.name}: indirizzo non valido.`)
      if (!Array.isArray(c.fields) || c.fields.length > 60) no(`${c.name}: campi non validi.`)
      for (const f of c.fields) { if (!KEY.test(f.key) || BAD_KEY.test(f.key) || !Object.hasOwn(WANT, f.type)) no(`${c.name}: campo "${f.label}" non valido.`); str(f.label, c.name, 80); if (f.list !== undefined && !['words', 'colors'].includes(f.list)) no(`${c.name}: campo "${f.label}" non valido.`) }
      if (!Array.isArray(c.items) || c.items.length > 2000) no(`${c.name}: troppe voci, il massimo è 2000.`)
      const slugs = new Set<string>(), ids = new Set<string>()
      for (const i of c.items) {
        const w = `${c.name}, ${i.name}`; id(i.id, c.name); str(i.name, c.name, 300); if (!/^[a-z0-9-]{1,120}$/.test(i.slug) || slugs.has(i.slug) || ids.has(i.id)) no(`${w}: indirizzo non valido o doppio.`); slugs.add(i.slug); ids.add(i.id)
        if (!plainObject(i.values)) no(`${w}: contenuti non validi.`)
        for (const [k, v] of Object.entries(i.values)) { const f = c.fields.find(x => x.key === k); if (!f) no(`${w}: il campo "${k}" non esiste.`); if (f!.type === 'body') { if (typeof v !== 'string' || v.length > 100_000) no(`${w}: testo non valido o troppo lungo.`) } else { value(v, w); f!.type === 'gallery' ? (Array.isArray(v) && v.length <= 200 ? v : no(`${w}: galleria non valida.`) as never).forEach(p => field(p, { type: 'image', label: f!.label }, w)) : field(v, { type: WANT[f!.type], label: f!.label } as Field, w) } }
      }
    }
    const seen = new Set<string>()
    for (const { root } of roots(doc)) walk(root, n => { node(n, doc, schema); if (seen.has(n.id)) no(`Due elementi hanno lo stesso id "${n.id}".`); seen.add(n.id) })
    return null
  } catch (e) { if (e instanceof Bad) return e.message; if (e instanceof TypeError || e instanceof RangeError) return 'Documento del sito non valido.'; throw e }
}
