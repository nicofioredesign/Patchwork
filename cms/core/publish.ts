import type { CmsDoc, CmsNode, Collection, Tr } from './types.ts'
import { addresses, langName, prune } from './i18n.ts'
import { CmsError, collectLinks, walk } from './ops.ts'
import { reachable } from './css.ts'
import { stamp } from './visibility.ts'

/** Mettere online solo una parte. Le parti sono: p:pagina, k:componente, c:collezione, i:collezione/voce, style, site, langs, plugins, focus.
 *  Il risultato è sempre un sito intero e valido: online resta com'era, con dentro le parti scelte e ciò che serve a farle funzionare. */
export type Group = 'pagine' | 'voci' | 'comuni'
export interface Change { id: string; group: Group; name: string; what: 'nuova' | 'modificata' | 'eliminata'; kind: string }
/** Una pubblicazione per dopo. La copia della bozza è quella del momento in cui la programmi: ciò che scrivi intanto non ci finisce. */
export interface Plan { id: string; at: number; by: string; byId: string; made: number; pick: string[]; names: string[] }

const J = JSON.stringify, byId = <T extends { id: string }>(l: T[] = []) => new Map(l.map(x => [x.id, x]))
const onLangs = (d: CmsDoc) => new Set((d.site.locales ?? []).filter(l => l.on).map(l => l.code))
/** A quale parte appartiene ogni testo tradotto. */
function owners(d: CmsDoc) {
  const at = new Map<string, string>()
  for (const p of d.pages) walk(p.root, n => at.set(n.id, `p:${p.id}`))
  for (const c of d.components) walk(c.root, n => at.set(n.id, `k:${c.id}`))
  return (key: string) => { const [k, a, b] = key.split('.'); return k === 'p' ? `p:${a}` : k === 'c' ? `c:${a}` : k === 'i' ? `i:${a}/${b}` : k === 's' ? 'site' : k === 'f' ? 'focus' : at.get(a) }
}
/** Le traduzioni di ogni parte, solo nelle lingue già online: le altre viaggiano con la lingua quando la attivi. */
function translated(d: CmsDoc, langs: Set<string>) {
  const own = owners(d), out = new Map<string, [string, string][]>()
  for (const code of langs) for (const [k, e] of Object.entries(d.i18n?.[code] ?? {})) { const u = own(k); if (u) out.set(u, [...(out.get(u) ?? []), [`${code} ${k}`, e.t]]) }
  return (u: string) => (out.get(u) ?? []).sort((a, b) => a[0] < b[0] ? -1 : 1)
}
// gli obiettivi si leggono solo nello studio: cambiarli non è una modifica al sito
const bare = ({ devBadge: _d, locales: _l, glossary: _g, modules: _m, grid: _r, stats, ...s }: CmsDoc['site']): Omit<CmsDoc['site'], 'devBadge' | 'locales' | 'glossary' | 'modules' | 'grid'> => { const { goals: _o, ...rest } = stats ?? {}; return Object.keys(rest).length ? { ...s, stats: rest } : s }
const look = (d: CmsDoc) => [d.tokens, d.type ?? [], d.classes ?? [], d.fonts ?? []]
const shape = (c: Collection, shared: Set<string>) => [c.name, c.singular, c.slug, c.fields, c.items.map(i => i.id).filter(i => shared.has(i))]

/** Solo le immagini che ci sono da entrambe le parti: una nuova porta già con sé il suo punto. */
const focuses = (d: CmsDoc, o: CmsDoc) => d.assets.filter(a => o.assets.some(x => x.id === a.id)).map(a => [a.id, a.focus ?? 0, a.deco ? 0 : a.alt ?? '']).sort((a, b) => a[0] < b[0] ? -1 : 1)
/** Cosa è diverso tra il sito online e la bozza, una riga per parte. */
/** I reindirizzamenti aggiunti o tolti a mano. Quelli nati spostando una pagina la seguono da soli e non contano. */
function aMano(online: CmsDoc, draft: CmsDoc) {
  const di = (d: CmsDoc) => [d.site.lang, ...(d.site.locales ?? []).map(l => l.code)].map(c => [c, addresses(d, c)] as const), A = di(online), B = new Map(di(draft)), era = new Set(A.flatMap(([, m]) => [...m.values()])), qui = new Set([...B.values()].flatMap(m => [...m.values()]))
  const a = new Map(online.redirects.map(r => [r.from, r.to])), b = new Set(draft.redirects.map(r => r.from)), mossa = (x: string, y: string) => A.some(([c, m]) => [...m].some(([id, s]) => s === x && B.get(c)?.get(id) === y))
  return { messi: draft.redirects.filter(r => !era.has(r.from) && a.get(r.from) !== r.to && !(a.has(r.from) && mossa(a.get(r.from)!, r.to))), tolti: online.redirects.filter(r => !b.has(r.from) && !qui.has(r.from) && qui.has(r.to)) }
}
export function changes(online: CmsDoc, draft: CmsDoc): Change[] {
  const out: Change[] = [], langs = new Set([...onLangs(online)].filter(c => onLangs(draft).has(c))), ta = translated(online, langs), tb = translated(draft, langs)
  const diff = <T extends { id: string }>(pre: string, group: Group, a: T[], b: T[], name: (x: T) => string, kind: (x: T) => string, sig: (x: T) => unknown) => {
    const A = byId(a), B = byId(b)
    for (const x of b) { const o = A.get(x.id), id = pre + x.id; if (!o) out.push({ id, group, name: name(x), what: 'nuova', kind: kind(x) }); else if (J([sig(o), ta(id)]) !== J([sig(x), tb(id)])) out.push({ id, group, name: name(x), what: 'modificata', kind: kind(x) }) }
    for (const x of a) if (!B.has(x.id)) out.push({ id: pre + x.id, group, name: name(x), what: 'eliminata', kind: kind(x) })
  }
  diff('p:', 'pagine', online.pages, draft.pages, p => p.kind === 'collection' ? `${draft.collections?.find(c => c.id === p.collection)?.name ?? online.collections?.find(c => c.id === p.collection)?.name ?? p.title}: modello` : p.title, p => p.kind === 'utility' ? 'Pagina di utilità' : p.kind ? 'Pagina di collezione' : 'Pagina', p => [p.title, p.kind === 'collection' ? '' : p.slug, p.seo, p.root])
  const ca = byId(online.collections), cb = byId(draft.collections)
  for (const id of new Set([...cb.keys(), ...ca.keys()])) {
    const a = ca.get(id), b = cb.get(id), c = (b ?? a)!, seen = (i: Collection['items'][number]) => !i.draft
    // le voci in bozza non si vedono da nessuna parte: non sono una modifica al sito
    const ia = (a?.items ?? []).filter(seen), ib = (b?.items ?? []).filter(seen)
    diff(`i:${id}/`, 'voci', ia, ib, i => i.name, () => c.singular, i => [i.name, i.slug, i.values, i.old])
  }
  diff('k:', 'comuni', online.components, draft.components, c => c.name, () => 'Componente', c => [c.name, c.root])
  for (const id of new Set([...cb.keys(), ...ca.keys()])) { const a = ca.get(id), b = cb.get(id), both = new Set((a?.items ?? []).map(i => i.id).filter(i => b?.items.some(x => x.id === i))); if (!a || !b || J([shape(a, both), ta(`c:${id}`)]) !== J([shape(b, both), tb(`c:${id}`)])) out.push({ id: `c:${id}`, group: 'comuni', name: (b ?? a)!.name, what: !a ? 'nuova' : !b ? 'eliminata' : 'modificata', kind: 'Collezione: campi, indirizzo e ordine' }) }
  const one = (id: string, name: string, kind: string, a: unknown, b: unknown) => { if (J(a) !== J(b)) out.push({ id, group: 'comuni', name, what: 'modificata', kind }) }
  one('contacts', 'Contatti', 'Telefono, email, indirizzo e social', online.contacts ?? [], draft.contacts ?? [])
  one('style', 'Stile globale', 'Palette, tipografia, font, stili condivisi', look(online), look(draft))
  one('site', 'Impostazioni del sito', 'Nome, dominio, robot, chi siete', [bare(online.site), ta('site')], [bare(draft.site), tb('site')])
  one('langs', 'Lingue', 'Quali lingue sono online', [online.site.locales ?? []].map(l => l.filter(x => x.on)), [draft.site.locales ?? []].map(l => l.filter(x => x.on)))
  one('focus', 'Immagini', 'Testi alternativi e punto focale', [focuses(online, draft), ta('focus')], [focuses(draft, online), tb('focus')])
  one('plugins', 'Plugin', 'Accesi, spenti e opzioni', online.plugins, draft.plugins)
  const mano = aMano(online, draft); one('redirects', 'Vecchi indirizzi', 'Reindirizzamenti scritti a mano', [], [...mano.messi, ...mano.tolti])
  return out
}

const uses = (n: CmsNode) => [...(n.type === 'collection-list' ? [n.props.collection] : []), ...Object.values(n.lists ?? {}).map(l => l.collection)].filter(Boolean) as string[]
/** Aggiunge alla scelta ciò senza cui non starebbe in piedi: un componente nuovo, una collezione nuova, la pagina che occupa lo stesso indirizzo. */
export function expand(online: CmsDoc, draft: CmsDoc, pick: Iterable<string>): Set<string> {
  const all = changes(online, draft), known = new Set(all.map(c => c.id)), out = new Set([...pick].filter(x => known.has(x))), B = byId(draft.pages)
  const add = (id: string) => { if (known.has(id) && !out.has(id)) { out.add(id); queue.push(id) } }, queue = [...out]
  while (queue.length) {
    const id = queue.shift()!, [k, x] = [id[0], id.slice(2)]
    const page = k === 'p' && id[1] === ':' ? B.get(x) : undefined, comp = k === 'k' ? draft.components.find(c => c.id === x) : undefined, top = page?.root ?? comp?.root
    if (top) for (const n of reachable(draft, top)) { if (n.type === 'component' && !online.components.some(c => c.id === n.props.ref)) add(`k:${n.props.ref}`); for (const c of uses(n)) if (!online.collections?.some(o => o.id === c)) add(`c:${c}`) }
    if (page?.collection && !online.collections?.some(c => c.id === page.collection)) add(`c:${page.collection}`)
    if (page) for (const o of online.pages) if (o.id !== page.id && o.slug === page.slug) add(`p:${o.id}`)
    if (k === 'c' && id[1] === ':') { const t = [...draft.pages, ...online.pages].find(p => p.collection === x); if (t && (!online.collections?.some(c => c.id === x) || !draft.collections?.some(c => c.id === x))) add(`p:${t.id}`) }
    if (k === 'i') { const [cid, iid] = x.split('/'), was = online.collections?.find(c => c.id === cid), i = draft.collections?.find(c => c.id === cid)?.items.find(y => y.id === iid); if (!was || (i && Object.keys(i.values).some(f => !was.fields.some(g => g.key === f)))) add(`c:${cid}`); if (was && i) for (const y of was.items) if (y.id !== iid && y.slug === i.slug) add(`i:${cid}/${y.id}`) }
    // un componente o una collezione eliminata non può sparire da sotto a chi la usa ancora online
    const gone = k === 'k' ? !comp : k === 'c' && id[1] === ':' && !draft.collections?.some(c => c.id === x)
    if (gone) for (const [pre, l] of [['p:', online.pages], ['k:', online.components]] as const) for (const o of l) walk(o.root, n => { if (k === 'k' ? n.type === 'component' && n.props.ref === x : uses(n).includes(x)) add(pre + o.id) })
  }
  return out
}
/** L'ordine della bozza per ciò che c'è, con le parti rimaste solo online al loro posto. */
function order<T extends { id: string }>(have: Map<string, T>, first: { id: string }[], then: { id: string }[]): T[] {
  const ids = first.map(x => x.id).filter(i => have.has(i))
  then.forEach((x, i) => { if (!have.has(x.id) || ids.includes(x.id)) return; const prev = then.slice(0, i).reverse().find(p => ids.includes(p.id)); ids.splice(prev ? ids.indexOf(prev.id) + 1 : 0, 0, x.id) })
  return ids.map(i => have.get(i)!)
}
const fill = <T,>(have: T[], more: T[], key: (x: T) => string) => { const k = new Set(have.map(key)); return [...have, ...more.filter(x => !k.has(key(x)))] }

/** Il sito che andrà online scegliendo solo alcune parti. */
export function compose(online: CmsDoc, draft: CmsDoc, wanted: Iterable<string> | null): CmsDoc {
  const list = changes(online, draft); if (!wanted) return structuredClone(draft)
  const pick = expand(online, draft, wanted), on = (id: string) => pick.has(id); if (list.every(c => on(c.id))) return structuredClone(draft)
  const from = <T extends { id: string }>(pre: string, a: T[] = [], b: T[] = []) => { const B = byId(b), m = new Map<string, T>(); for (const x of a) if (!on(pre + x.id)) m.set(x.id, x); else if (B.has(x.id)) m.set(x.id, B.get(x.id)!); for (const x of b) if (on(pre + x.id) && !m.has(x.id)) m.set(x.id, x); return m }
  const style = on('style'), langs = on('langs')
  const out: CmsDoc = structuredClone({
    ...online,
    site: { ...bare(on('site') ? draft.site : online.site), ...((langs ? draft : online).site.locales ? { locales: (langs ? draft : online).site.locales } : {}), ...(draft.site.devBadge ? { devBadge: true } : {}), ...(draft.site.glossary ? { glossary: draft.site.glossary } : {}), ...(draft.site.modules ? { modules: draft.site.modules } : {}), ...(draft.site.grid ? { grid: draft.site.grid } : {}), ...(((s, g) => Object.keys(s ?? {}).length || g ? { stats: { ...s, ...(g ? { goals: g } : {}) } } : {})(bare(on('site') ? draft.site : online.site).stats, draft.site.stats?.goals)) } as CmsDoc['site'],
    // aggiungere un colore o uno stile che manca non cambia nulla di ciò che è già online
    tokens: style ? draft.tokens : fill(online.tokens, draft.tokens, t => t.cssVar), type: style ? draft.type : fill(online.type ?? [], draft.type ?? [], t => t.id), classes: style ? draft.classes : fill(online.classes ?? [], draft.classes ?? [], t => t.id), fonts: fill(style ? draft.fonts ?? [] : online.fonts ?? [], draft.fonts ?? [], f => f.id),
    // un contatto nuovo serve ai link che lo usano già
    contacts: on('contacts') ? draft.contacts : fill(online.contacts ?? [], draft.contacts ?? [], c => c.id),
    plugins: on('plugins') ? draft.plugins : online.plugins, assets: fill(draft.assets, online.assets, a => a.id), folders: draft.folders,
    components: order(from('k:', online.components, draft.components), draft.components, online.components), pages: order(from('p:', online.pages, draft.pages), draft.pages, online.pages),
  })
  const cs = from('c:', online.collections, draft.collections)
  out.collections = structuredClone(order(cs, draft.collections ?? [], online.collections ?? []).map(c => {
    const a = online.collections?.find(x => x.id === c.id)?.items ?? [], b = draft.collections?.find(x => x.id === c.id)?.items ?? [], mine = on(`c:${c.id}`), keys = new Set(c.fields.map(f => f.key))
    const m = from(`i:${c.id}/`, a, b); return { ...c, items: (mine ? order(m, b, a) : order(m, a, b)).map(i => ({ ...i, values: Object.fromEntries(Object.entries(i.values).filter(([k]) => keys.has(k))) })) }
  })); if (!out.collections.length) delete out.collections; if (!out.contacts?.length) delete out.contacts; if (!out.folders) delete out.folders
  if (!on('focus')) for (const a of out.assets) { const o = online.assets.find(x => x.id === a.id); if (o) { for (const k of ['focus', 'alt', 'deco', 'ai'] as const) { if (o[k] === undefined) delete a[k]; else (a as any)[k] = o[k] } } }
  // il modello segue sempre l'indirizzo della sua collezione
  for (const p of out.pages) if (p.collection) p.slug = `${out.collections?.find(c => c.id === p.collection)?.slug ?? ''}/*`

  const oa = owners(online), ob = owners(draft), was = onLangs(online), i18n: Record<string, Record<string, Tr>> = {}
  for (const { code } of out.site.locales ?? []) {
    const a = online.i18n?.[code] ?? {}, b = draft.i18n?.[code] ?? {}
    i18n[code] = structuredClone(was.has(code) ? { ...Object.fromEntries(Object.entries(a).filter(([k]) => !on(oa(k) ?? ''))), ...Object.fromEntries(Object.entries(b).filter(([k]) => on(ob(k) ?? ''))) } : b)
  }
  if (Object.keys(i18n).length) out.i18n = i18n; else delete out.i18n
  prune(out)

  const seen = new Map<string, string>(); for (const p of out.pages) { const o = seen.get(p.slug); if (o) throw new CmsError(`"${o}" e "${p.title}" avrebbero lo stesso indirizzo: pubblicale insieme.`); seen.set(p.slug, p.title) }
  if (!seen.has('/')) throw new CmsError('Manca la home.')
  const live = new Set([out.site.lang, ...(out.site.locales ?? []).filter(l => l.on).map(l => l.code)].flatMap(c => [...addresses(out, c).values()])), red = new Map<string, string>()
  const mano = aMano(online, draft), via = new Set((on('redirects') ? mano.tolti : mano.messi).map(r => r.from)), si = on('redirects')
  for (const r of [...draft.redirects.filter(r => si || !via.has(r.from)), ...online.redirects.filter(r => !si || !via.has(r.from))]) if (!live.has(r.from) && (live.has(r.to) || !red.has(r.from)) && !(red.has(r.from) && live.has(red.get(r.from)!))) red.set(r.from, r.to)
  out.redirects = [...red].filter(([f, t]) => f !== t && live.has(t)).map(([f, t]) => ({ from: f, to: t }))
  // resta qualcosa da pubblicare: la revisione online non avanza
  out.rev = online.rev
  return out
}
/** Cose da sapere prima di pubblicare solo una parte. */
export function notes(online: CmsDoc, draft: CmsDoc, wanted: Iterable<string>): string[] {
  const want = new Set(wanted), pick = expand(online, draft, want), list = byId(changes(online, draft)), out: string[] = [], extra = [...pick].filter(x => !want.has(x)).map(x => list.get(x)!.name)
  if (extra.length) out.push(`Insieme ${extra.length === 1 ? 'va' : 'vanno'} online anche ${extra.join(', ')}: ${extra.length === 1 ? 'serve' : 'servono'} a quello che hai scelto.`)
  const left = new Set<string>()
  for (const p of draft.pages) if (pick.has(`p:${p.id}`)) for (const n of reachable(draft, p.root)) if (n.type === 'component' && list.has(`k:${n.props.ref}`) && !pick.has(`k:${n.props.ref}`)) left.add(list.get(`k:${n.props.ref}`)!.name)
  if (left.size) out.push(`${[...left].join(', ')}: ${left.size === 1 ? 'ha modifiche che restano' : 'hanno modifiche che restano'} in bozza.`)
  const there = new Set([...online.pages.map(p => p.id).filter(i => !pick.has(`p:${i}`)), ...draft.pages.map(p => p.id).filter(i => pick.has(`p:${i}`) || online.pages.some(o => o.id === i))]), dead = new Set<string>()
  for (const l of collectLinks(draft)) if (l.href.startsWith('page:') && l.owner.kind === 'page' && pick.has(`p:${l.owner.id}`)) { const id = l.href.slice(5).split('#')[0], p = draft.pages.find(x => x.id === id); if (p && !there.has(id)) dead.add(p.title) }
  if (dead.size) out.push(`Ci sono link verso ${[...dead].join(', ')}, che non ${dead.size === 1 ? 'è' : 'sono'} ancora online.`)
  if (pick.has('langs')) { const now = onLangs(online), add = [...onLangs(draft)].filter(c => !now.has(c)); if (add.length) out.push(`${add.map(c => langName(c)).join(', ')} va online con tutte le sue traduzioni.`) }
  return out
}
/** Applica al sito online le pubblicazioni programmate già scadute. Serve a leggerle in orario anche se nessuno ha lo studio aperto. */
export function apply(online: CmsDoc, plan: Plan, frozen: CmsDoc): CmsDoc { const next = compose(online, frozen, plan.pick); return { ...next, lastmod: stamp(online, next, new Date(plan.at).toISOString()) } }
