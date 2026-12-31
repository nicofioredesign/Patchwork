import { minuscolo, trSchema } from '../core/lingua.ts'
import { scelta } from './vicine.ts'
import { shown } from '../core/modules.ts'
import type { Barrier } from '../runtime/access.ts'
import type { Heat } from '../runtime/heat.ts'
import type { Dev } from '../core/stats.ts'
import { asks } from '../core/track.ts'
import { PRIMITIVES } from '../core/blocks.ts'
import type { Slot } from '../core/fitting.ts'
import { useSyncExternalStore } from 'react'
import { MEDIA_DEFAULT, type Asset, type BlockSchema, type CmsDoc, type CmsNode, type Device, type Schema, type StateKey, type Styles } from '../core/types.ts'
import { applyOps, cloneNode, find, uid, type Op } from '../core/ops.ts'
import { partKey } from '../core/css.ts'
import { deviceAt } from '../core/view.ts'
import { guard, type Role } from '../core/guard.ts'
import type { Issue } from '../core/audit.ts'
import { merge3 } from '../core/merge.ts'
import { addEntry, emptied, entryOf, moveEntry, putPic, removeEntry, swapPics, picsIn, writeOps, type Entry, type Ref } from '../core/entries.ts'
import { below, beside, moveTo } from '../core/arrange.ts'
import { differences, type Diff } from '../core/diff.ts'
import { collectionOf, matchItem, templateOf, type ItemRef } from '../core/collections.ts'
import { HttpError, type Adapter, type Me, type Peer } from './adapter.ts'
import { listCard } from '../core/starters.ts'
import { loadView, type View } from '../core/view.ts'
import { codeOf, langName, localize } from '../core/i18n.ts'
import { plan } from '../core/translate.ts'
import { gemelle, LOTTO } from '../core/images.ts'
import { presetOf, screenOf } from '../core/devices.ts'
import { prepare, vista } from './media.ts'

export type Panel = 'add' | 'pages' | 'tree' | 'components' | 'palette' | 'type' | 'grid' | 'files' | 'images' | 'contacts' | 'links' | 'seo' | 'collections' | 'languages' | 'check' | 'plugins' | 'history' | 'access' | 'settings' | 'assistant' | 'stats'
/** Pannelli che a sinistra hanno solo le voci: aprendoli, a destra c'è già la prima. */
/** Pannelli che stanno insieme sotto una sola icona, con le schede in alto. La chiave è quello che si apre per primo. */
export const UNITI: Partial<Record<Panel, { nome: string; schede: [Panel, string][] }>> = {
  palette: { nome: 'Design', schede: [['palette', 'Palette'], ['type', 'Tipografia'], ['grid', 'Griglia']] },
  contacts: { nome: 'Contatti e link', schede: [['contacts', 'Contatti'], ['links', 'Link']] },
}
export const unione = (p: Panel | null) => Object.values(UNITI).find(u => u.schede.some(([x]) => x === p))
export const IN_DUE: Panel[] = ['collections', 'settings', 'access', 'languages']
/** Questi hanno sempre qualcosa da mostrare a destra, anche prima di scegliere. */
export const SEMPRE: Panel[] = ['settings', 'access', 'languages', 'seo', 'files']
/** Il dettaglio sta accanto alle voci, e la pagina dietro si sfoca: qui non si lavora su quella. */
export const ACCANTO: Panel[] = ['settings', 'access', 'stats']
/** Colonna di destra più larga. */
export const LARGHI: Panel[] = [...IN_DUE, 'files']
export type { Device }
export type Theme = 'auto' | 'light' | 'dark'
const dark = matchMedia('(prefers-color-scheme: dark)')
/** Lo studio nasce scuro; chiaro o come il sistema si scelgono in Impostazioni. */
const savedTheme = (): Theme => { try { const t = localStorage.getItem('cms-theme'); return t === 'light' || t === 'auto' ? t : 'dark' } catch { return 'dark' } }
export interface Job { id: string; name: string; stage: string; pct?: number }
export interface Translating { code: string; done: number; total: number; now: string; failed: { key: string; why: string }[] }
export interface S {
  doc: CmsDoc | null; schema: Schema; rev: number; publishedRev: number
  view: { kind: 'page' | 'component'; id: string }; sel: string | null
  /** testo preciso: id dell'elemento dentro un componente e campo dentro una sezione a codice */
  inner: string | null; path: string | null; computed: Record<string, string | number> | null; pickFont: number
  panel: Panel | null; inspector: boolean; /** la voce scelta nell'elenco di sinistra: a destra c'è il suo dettaglio */ scelta: string | null; tab: 'content' | 'style' | 'motion'; /** interazione in prova adesso nella pagina */ playing?: { id: string; n: number }; /** misure dei posti per le foto nell'elemento scelto */ slots?: Record<string, Slot>; /** file scelti nel pannello File: a destra se ne vedono i dettagli */ files?: string[]; /** colonne e margini letti dalla pagina, con la guida accesa */ grid?: { cols: number; gap: number; left: number; width: number; found: boolean }; /** colonne degli elenchi nella sezione scelta */ lists?: Record<string, number>
  device: Device; state: StateKey | null; mode: 'edit' | 'play'; /** ingrandimento della pagina, sopra la misura che entra nello schermo: 1 = intera */ lente: number
  role: Role; /** ruolo SEO: può cambiare anche i testi */ testi: boolean; lock: boolean; theme: Theme
  save: 'saved' | 'saving' | 'error'; login: boolean; fatal: string
  toast: { text: string; bad?: boolean; n: number } | null; /** testi alternativi in scrittura */ alt: { done: number; total: number } | null
  /** campi delle sezioni importate intere, nell'ordine in cui si vedono nella pagina */ ordine: Record<string, number>; /** dati comuni che una sezione mostra */ visti: Record<string, string[]>; chat: Chat; undo: Step[]; redo: Step[]; peers: Peer[]; /** voce mostrata nella pagina modello, per collezione */ item: Record<string, string>; /** nella colonna di destra: la voce in cui si è entrati, "fonte/voce". null = l'elenco */ dentro: string | null; /** collezione e voce aperte nel pannello */ coll: { id: string; item?: string } | null; canvas: View; domIssues: (Issue & { device: Device })[] | null; /** accessibilità della pagina controllata, e quale pagina era */ barriers: { page: string; list: Barrier[] } | null; checking: boolean; jobs: Job[]; me: Me | null; host: string | null; hosting: string; stack: Stack | null; /** cosa risponde adesso: solo Admin e Design */ tecnica: Tecnica | null; storage: string; access: boolean; canPublish: boolean; ai: string; /** le visite di questo browser non si contano */ mine: boolean; /** periodo e dispositivo scelti nelle statistiche */ span: { days: number; dev: Dev | ''; vs: boolean }; /** mappa aperta sopra la pagina online */ heat: { online: CmsDoc; page: string; draw: Heat | null; /** il filtro da rimettere quando si chiude */ was: Dev | '' } | null; /** il banner del consenso si vede nella pagina mentre lo si stilizza */ banner: boolean; /** confronto aperto tra sito online e bozza */ compare: { online: CmsDoc; show: 'online' | 'draft'; at: number } | null; /** cambia quando cambiano le pubblicazioni programmate */ plansAt: number; /** lingua mostrata nel canvas; vuoto = la principale */ locale: string; tr: Translating | null; guest: { name: string; exp: number } | null; linksWhy: string | null
}
/** Chi lavora con i contenuti, e chi ha il design bloccato. */
const CONTENUTI: Panel[] = ['stats', 'assistant', 'pages', 'collections', 'files', 'images', 'contacts', 'links', 'languages', 'check', 'history', 'access', 'settings']
const APRE: Partial<Record<Role, Panel[]>> = { content: CONTENUTI, seo: ['stats', 'assistant', 'pages', 'images', 'seo', 'check', 'history', 'access', 'settings'], view: ['pages', 'access'] }
type Chi = Pick<S, 'role' | 'lock' | 'testi'>
/** Admin e Design possono comporre le pagine. */
export const disegna = (s: Pick<S, 'role'>) => s.role === 'full' || s.role === 'design'
/** Indirizzi, reindirizzamenti e ciò che leggono Google e le AI. */
export const cura = (s: Chi) => s.role === 'seo' || (disegna(s) && !s.lock)
/** Testi, voci e immagini delle pagine. */
export const scrive = (s: Chi) => s.role !== 'view' && (s.role !== 'seo' || s.testi)
/** I pannelli di ogni ruolo. */
export const apre = (s: Chi, p: Panel) => { const l = APRE[s.role]; return l ? l.includes(p) || (s.role === 'seo' && s.testi && CONTENUTI.includes(p)) : !s.lock || p === 'seo' || CONTENUTI.includes(p) }
export type Found = { device: Device; tags: { tag: string; n: number; css: Record<string, string> }[] }[]
/** Con cosa è fatto il sito, letto dal codice quando si installa Patchwork o con npm run cms:stack. */
export interface Stack { list: { group: string; name: string; version: string; note?: string; /** cms = la usa solo Patchwork, no = nessuno */ uso?: string }[]; /** servizi esterni trovati nel codice */ servizi?: { group: string; name: string; dati: boolean; note?: string }[]; notes: string[] }
export interface Tecnica { node: string; rete: string; email: string; google?: boolean }
export interface Did { say: string; n: number; id?: string; page?: string }
export interface Turn { who: 'you' | 'ai'; text: string; did?: Did[]; bad?: boolean }
export interface Chat { log: Turn[]; busy: boolean; now: string; /** l'ultima modifica fatta dall'assistente: finché è in cima si annulla tutta insieme */ mark: unknown }
export const NO_CHAT: Chat = { log: [], busy: false, now: '', mark: null }
/** Una tua modifica: com'era il sito prima e com'è dopo. L'annulla riporta indietro solo la differenza. */
interface Step { before: CmsDoc; after: CmsDoc; what?: string }
type Job1 = { ops: Op[] } | { step: Step }
export const PEER_COLORS = ['#c2410c', '#0f766e', '#9333ea', '#be185d', '#4d7c0f', '#0369a1']
export const peerColor = (p: Peer) => PEER_COLORS[[...p.name + p.tab].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7) % PEER_COLORS.length]
export { deviceAt }
type Drag = { node: () => CmsNode; label: string }

export class Studio {
  s: S = { ordine: {}, visti: {}, chat: NO_CHAT, doc: null, schema: { /* gli elementi base ci sono sempre; quelli del sito arrivano con la pagina */ blocks: PRIMITIVES, plugins: [] }, rev: 0, publishedRev: 0, view: { kind: 'page', id: '' }, sel: null, inner: null, path: null, computed: null, pickFont: 0, panel: 'add', scelta: null, inspector: true, tab: 'style', device: 'base', state: null, mode: 'edit', lente: 1, role: 'full', testi: false, lock: false, theme: savedTheme(), save: 'saved', login: false, fatal: '', toast: null, alt: null, undo: [], redo: [], peers: [], item: {}, coll: null, dentro: null, canvas: loadView(), domIssues: null, barriers: null, checking: false, jobs: [], me: null, host: null, hosting: '', stack: null, tecnica: null, storage: '', access: false, canPublish: true, ai: '', mine: true, span: { days: 30, dev: '', vs: true }, heat: null, banner: false, compare: null, plansAt: 0, locale: '', tr: null, guest: null, linksWhy: null }
  frame: HTMLIFrameElement | null = null
  zoom = 1
  /** quanto resta da spostare a sinistra, in alto, a destra, in basso, e il punto da tenere fermo mentre si ingrandisce */
  spazio = [0, 0, 0, 0]; punto: { x: number; y: number } | null = null
  drag: Drag | null = null
  clip: CmsNode | null = null
  styleClip: Styles | null = null
  private subs = new Set<() => void>()
  /** modifiche fatte qui e non ancora arrivate al server, in ordine */
  private queue: Job1[] = []
  /** ultima versione confermata dal server: sopra si riapplicano le modifiche in coda */
  private base: CmsDoc | null = null
  readonly tab = uid('t'); private writing = false; private told = ''; private toldAt = 0
  private busy = false
  private timer: any
  private lastMerge = { key: '', at: 0 }
  private rev = 0
  private waits = new Map<string, (i: any[]) => void>()

  constructor(public api: Adapter) {
    addEventListener('message', this.onMessage)
    this.paint(); dark.addEventListener('change', () => { this.paint(); this.push() })
    addEventListener('pointerdown', () => this.post({ t: 'commit' }), true)
    addEventListener('beforeunload', e => { if (this.queue.length || this.busy) { this.flush(); e.preventDefault() } })
    addEventListener('pagehide', () => api.bye?.(this.tab))
    const loop = async () => { await this.poll(); setTimeout(loop, this.s.peers.length ? 1200 : 3000) }
    setTimeout(loop, 1000)
  }
  /** Il tema è una preferenza di questo browser, non del sito. */
  get light() { return this.s.theme === 'light' || (this.s.theme === 'auto' && !dark.matches) }
  private paint() { const t = this.light ? 'light' : 'dark'; document.documentElement.dataset.theme = t; document.querySelector('meta[name=color-scheme]')?.setAttribute('content', t) }
  setTheme(theme: Theme) { this.s = { ...this.s, theme }; try { localStorage.setItem('cms-theme', theme) } catch { /* vale solo fino alla chiusura */ } this.paint(); this.push(); this.set({}) }
  subscribe = (f: () => void) => { this.subs.add(f); return () => { this.subs.delete(f) } }
  get = () => this.s
  set(p: Partial<S>) {
    // cambiando modalità o misura si riparte dalla pagina intera
    if (this.s.lente !== 1 && p.lente === undefined && ((p.mode && p.mode !== this.s.mode) || (p.device && p.device !== this.s.device) || p.compare || p.heat || (p.canvas && (p.canvas.scale !== this.s.canvas.scale || p.canvas.width !== this.s.canvas.width || p.canvas.frame !== this.s.canvas.frame)))) p = { ...p, lente: 1 }
    // i pannelli in due colonne aprono anche la destra, che sugli schermi stretti si richiude uscendo
    if (p.panel !== undefined && p.panel !== this.s.panel) { const due = p.panel && IN_DUE.includes(p.panel); p = { scelta: null, ...(due ? { sel: null, inspector: true } : { ...(p.panel && (SEMPRE.includes(p.panel) || p.panel === 'images') ? { sel: null, ...(innerWidth < 1100 ? {} : { inspector: true }) } : {}), ...(innerWidth < 1100 && this.aDestra ? { inspector: false } : {}) }), ...p } }
    // un clic nella pagina porta a destra l'elemento cliccato
    if (p.sel && !('scelta' in p)) p = { ...p, scelta: null }
    if ('sel' in p && !('inner' in p)) p = { ...p, inner: null, path: null, computed: null }
    if (p.view && !('dentro' in p)) p = { ...p, dentro: null }
    // uno stato (hover…) riguarda l'elemento su cui l'hai scelto
    if ('sel' in p && !('state' in p) && (p.sel !== this.s.sel || (p.path ?? null) !== this.s.path || (p.inner ?? null) !== this.s.inner)) p = { ...p, state: null }
    if (this.s.files?.length && !p.files && (p.sel || (p.panel !== undefined && p.panel !== this.s.panel))) p = { ...p, files: [] }
    this.s = { ...this.s, ...p }
    if (this.s.locale && this.s.doc && !this.s.doc.site.locales?.some(l => l.code === this.s.locale)) this.s.locale = ''
    if (this.s.doc && this.s.sel && !find(this.s.doc, this.s.sel)) this.s = { ...this.s, sel: null, inner: null, path: null }
    this.subs.forEach(f => f())
    if (p.doc || p.view || 'sel' in p || 'path' in p || p.mode || 'lock' in p || 'inspector' in p || p.peers || p.item || p.canvas || 'state' in p || 'locale' in p || 'compare' in p || 'heat' in p || 'banner' in p) this.push()
  }
  /** Con questo pannello, e senza niente di scelto nella pagina, la destra è del pannello. */
  get aDestra() { const { panel, scelta, sel } = this.s; return !!panel && !sel && (scelta !== null || SEMPRE.includes(panel) || panel === 'collections') }
  /** Sceglie una voce nell'elenco di sinistra. null = nessuna: a destra torna la pagina. */
  scegli(id: string | null) { this.set(id === null ? { scelta: null, ...(innerWidth < 1100 ? { inspector: false } : {}) } : { scelta: id, sel: null, inspector: true }) }
  toast(text: string, bad = false) {
    const n = Date.now(); this.set({ toast: { text, bad, n } })
    setTimeout(() => { if (this.s.toast?.n === n) this.set({ toast: null }) }, bad ? 6000 : 3000)
  }
  post(m: Record<string, any>) { this.frame?.contentWindow?.postMessage({ cms: true, ...m }, this.api.demo ? '*' : location.origin) }
  push() { const { doc, locale, view, sel, inner, path, mode, lock, compare: c, heat } = this.s; if (doc && heat) return this.pushHeat(heat); if (doc && c) return this.pushCompare(doc, c); if (doc) this.post({ t: 'state', state: { doc, locale, view, sel, inner, path, mode, lock, destra: this.s.inspector && innerWidth >= 1100, readonly: !scrive(this.s), light: this.light, banner: this.s.banner ? asks(doc) : null, item: this.itemRef(), state: this.s.state, canvas: this.s.canvas, peers: this.here().filter(p => p.sel).map(p => ({ name: p.name, color: peerColor(p), sel: p.sel, inner: p.inner, path: p.path, writing: p.writing })) } }) }

  /** Nel confronto la pagina si guarda soltanto: riquadri sulle differenze, niente selezione né testi modificabili. */
  private pushCompare(doc: CmsDoc, c: NonNullable<S['compare']>) {
    const shown = c.show === 'online' && c.online.pages.some(p => p.id === this.s.view.id) ? c.online : doc, l = this.diffs(), NAME = { nuovo: 'Nuovo', modificato: 'Modificato', spostato: 'Spostato', eliminato: 'Eliminato' }, item = this.itemRef(), col = item && shown.collections?.find(x => x.id === item.collection.id), it = col?.items.find(i => i.id === item!.item.id)
    this.post({ t: 'state', state: { doc: shown, locale: this.s.locale, view: this.s.view, sel: null, inner: null, path: null, mode: 'edit', lock: true, readonly: true, quiet: true, light: this.light, item: col && it ? { collection: col, item: it } : undefined, state: null, canvas: this.s.canvas, peers: l.map((d, i) => ({ name: NAME[d.what], color: i === c.at ? '#1d4ed8' : '#b45309', sel: d.id, inner: '', path: d.at ?? '', writing: false })) } })
  }
  /** La mappa: la pagina online com'è, con sopra i segni. Si guarda soltanto. */
  private pushHeat(h: NonNullable<S['heat']>) {
    const [id, item] = h.page.split('/'), page = item ? h.online.pages.find(p => p.kind === 'collection' && p.collection === id) : h.online.pages.find(p => p.id === id), col = item ? h.online.collections?.find(c => c.id === id) : undefined, it = col?.items.find(i => i.id === item); if (!page) return
    this.post({ t: 'state', state: { doc: h.online, locale: '', view: { kind: 'page', id: page.id }, sel: null, inner: null, path: null, mode: 'edit', lock: true, readonly: true, quiet: true, light: this.light, item: col && it ? { collection: col, item: it } : undefined, state: null, canvas: this.s.canvas, peers: [], heat: h.draw } })
  }
  async setMine(on: boolean) { try { this.set({ mine: (await this.api.mine!(on)).mine }) } catch (e: any) { this.toast(e.message, true) } }
  /** Torna alle statistiche, con il filtro di prima: la mappa ne vuole sempre uno. */
  closeHeat() { this.set({ heat: null, device: 'base', panel: 'stats', span: { ...this.s.span, dev: this.s.heat?.was ?? '' } }) }
  async openHeat(page: string) {
    try { const online = await this.api.online!(), [id, item] = page.split('/'), ok = item ? online.collections?.some(c => c.id === id && c.items.some(i => i.id === item)) : online.pages.some(p => p.id === id); if (!ok) return this.toast('Questa pagina non è online.', true); const view = this.s.doc!.pages.find(p => item ? p.kind === 'collection' && p.collection === id : p.id === id); this.set({ mode: 'edit', sel: null, ...(view ? { view: { kind: 'page', id: view.id } } : {}), ...(item ? { item: { ...this.s.item, [id]: item } } : {}), heat: { online, page, draw: null, was: this.s.heat ? this.s.heat.was : this.s.span.dev }, device: ({ d: 'base', t: 'tablet', m: 'mobile' } as const)[this.s.span.dev || 'd'], span: { ...this.s.span, dev: this.s.span.dev || 'd' } }) } catch (e: any) { this.toast(e.message, true) }
  }
  /** Differenze della pagina aperta, nella lingua che stai guardando. */
  diffs(): Diff[] { const { doc, compare: c, view, locale } = this.s; return doc && c && view.kind === 'page' ? differences(locale ? localize(c.online, locale) : c.online, locale ? localize(doc, locale) : doc, view.id, this.itemRef()?.item.id) : [] }
  async compare(page?: string) {
    try { const online = await this.api.online!(), view = page ? { kind: 'page' as const, id: page } : this.s.view, has = online.pages.some(p => p.id === view.id); this.set({ view, sel: null, mode: 'edit', compare: { online, show: has ? 'online' : 'draft', at: 0 } }) } catch (e: any) { this.toast(e.message, true) }
  }
  flip(show: 'online' | 'draft') { const c = this.s.compare; if (c) this.set({ compare: { ...c, show } }) }
  /** Va a una differenza. Se in questa versione non c'è, passa all'altra. */
  seeDiff(at: number) {
    const c = this.s.compare, d = this.diffs()[at]; if (!c || !d) return
    this.set({ compare: { ...c, at, show: d.what === 'nuovo' ? 'draft' : d.what === 'eliminato' ? 'online' : c.show } }); setTimeout(() => this.post({ t: 'scroll', id: d.id }), 80)
  }

  async load() {
    try {
      const { doc, publishedRev, role, testi = false, me = null, host = null, hosting = '', stack = null, tecnica = null, storage = '', access = false, canPublish = true, guest = null, links = null, ai = '', mine: own = true } = await this.api.load()
      this.rev = doc.rev; this.base = doc
      const mine = this.replay(doc)
      const keep = (this.s.view.kind === 'page' ? mine.pages : mine.components).some(x => x.id === this.s.view.id)
      // un lavoro lungo (traduzioni, testi alternativi) resta un solo Annulla anche se il sito si ricarica a metà: ciò che è arrivato da altri entra nel "prima"
      const last = this.s.undo.at(-1), undo = last && this.lastMerge.key[0] === '!' && last.after === this.s.doc ? [...this.s.undo.slice(0, -1), { ...last, before: merge3(last.after, mine, last.before).doc, after: mine }] : this.s.undo
      // si parte da Aggiungi solo dove c'è qualcosa da comporre
      if (!this.s.doc && this.s.panel === 'add' && !shown(mine, 'add')) this.set({ panel: 'pages' })
      this.set({ undo, doc: mine, role, testi, me, host, hosting, stack, tecnica, storage, access, canPublish, ai, guest, mine: own, linksWhy: links, ...(disegna({ role }) ? {} : { lock: true, panel: this.s.lock && this.s.panel && apre({ role, testi, lock: true }, this.s.panel) ? this.s.panel : 'pages' }), rev: doc.rev, publishedRev, login: false, fatal: '', save: this.queue.length ? 'saving' : 'saved', ...(keep ? {} : { view: { kind: 'page', id: doc.pages[0].id }, sel: null }) })
    } catch (e: any) { e instanceof HttpError && e.status === 401 ? this.set({ login: true }) : this.set({ fatal: e.message }) }
  }

  /** Mette le modifiche in coda sopra una versione appena arrivata. Se una non si può più applicare (un altro ha eliminato quell'elemento) si salta. */
  private replay(doc: CmsDoc): CmsDoc {
    for (const q of this.queue) if ('step' in q) doc = merge3(q.step.before, q.step.after, doc).doc; else for (const o of q.ops) try { doc = applyOps(doc, [o], this.s.schema) } catch { /* non c'è più */ }
    return doc
  }
  /** Perché questa modifica non si può fare, con il ruolo di chi usa lo studio: la stessa regola che poi applica il server. */
  vieta(before: CmsDoc, after: CmsDoc) { const { role, testi, lock } = this.s; return guard(before, after, role, testi) ?? (lock && disegna({ role }) ? guard(before, after, 'content') : null) }
  /** Applica subito in locale, salva dopo mezzo secondo. merge unisce in un solo annulla le modifiche ravvicinate allo stesso campo. */
  run(ops: Op[], merge = ''): boolean {
    const { doc, schema, undo } = this.s; if (!doc || this.s.compare || this.s.heat) return false
    if (this.s.role === 'view') { this.toast('Hai un accesso in sola visione.'); return false }
    try {
      const next = applyOps(doc, ops, schema), now = Date.now(), no = this.vieta(doc, next)
      if (no) { this.toast(no, true); return false }
      const same = merge && this.lastMerge.key === merge && (merge[0] === '!' || now - this.lastMerge.at < 1200) && undo.at(-1)?.after === doc
      this.lastMerge = { key: merge, at: now }
      const last = this.queue.at(-1), mine = structuredClone(ops); if (last && 'ops' in last) last.ops.push(...mine); else this.queue.push({ ops: mine })
      this.set({ doc: next, undo: same ? [...undo.slice(0, -1), { ...undo.at(-1)!, after: next }] : [...undo.slice(-60), { before: doc, after: next }], redo: [], save: 'saving' })
      this.schedule()
      return true
    } catch (e: any) { this.toast(e.message, true); return false }
  }
  private schedule(ms = 500) { clearTimeout(this.timer); this.timer = setTimeout(() => this.flush(), ms) }
  async flush() {
    clearTimeout(this.timer)
    if (this.busy) return this.schedule()
    const job = this.queue.shift(); if (!job || !this.base) return
    this.busy = true
    const back = () => { this.queue.unshift(job) }
    try {
      const at = this.rev, next = 'step' in job ? merge3(job.step.before, job.step.after, this.base).doc : null
      const { rev } = await this.api.ops(next ? [{ op: 'doc.replace', doc: next }] : (job as { ops: Op[] }).ops, at)
      this.busy = false
      // nessun altro ha scritto in mezzo: la nostra copia è già giusta. Altrimenti si riparte dalla versione del server
      if (rev === at + 1) { this.base = next ?? applyOps(this.base, (job as { ops: Op[] }).ops, this.s.schema); this.rev = rev; this.set({ rev, save: this.queue.length ? 'saving' : 'saved' }) } else await this.load()
      if (this.queue.length) this.schedule(60)
    } catch (e: any) {
      this.busy = false
      if (!(e instanceof HttpError)) { back(); this.set({ save: 'error' }); this.schedule(4000); return }
      if (e.status === 401) { back(); return this.set({ login: true, save: 'error' }) }
      if (e.status === 409) { back(); await this.load(); return this.schedule(80) }
      this.toast(e.message, true); await this.load()
      if (this.queue.length) this.schedule(60)
    }
  }
  private time(from: 'undo' | 'redo', to: 'undo' | 'redo') {
    const { doc } = this.s, stack = this.s[from], d = stack.at(-1); if (!d || !doc) return
    const step = from === 'undo' ? { before: d.after, after: d.before } : d, { doc: next, clashes } = merge3(step.before, step.after, doc)
    const no = this.vieta(doc, next); if (no) return this.toast(no, true)
    this.lastMerge.key = ''
    this.queue.push({ step })
    this.set({ doc: next, [from]: stack.slice(0, -1), [to]: [...this.s[to], d], save: 'saving' } as any)
    if (clashes) this.toast('Una parte l\'ha cambiata anche un\'altra persona: lì resta la sua versione.')
    this.schedule()
  }
  undo = () => this.time('undo', 'redo')
  redo = () => this.time('redo', 'undo')

  /** Gli altri, esclusa la finestra stessa. */
  here = () => this.s.peers.filter(p => p.view === this.viewKey())
  private viewKey = () => `${this.s.view.kind}:${this.s.view.id}`
  private async poll() {
    if (document.hidden || !this.s.doc || this.s.login) return
    try {
      const { sel, inner, path } = this.s, me = { tab: this.tab, view: this.viewKey(), sel: sel ?? '', inner: inner ?? '', path: path ?? '', writing: this.writing }, key = JSON.stringify(me)
      // da soli basta un segnale ogni tanto; se cambia qualcosa, o c'è un altro, subito
      const r = this.api.here && (this.s.peers.length || key !== this.told || Date.now() - this.toldAt > 6000) ? (this.told = key, this.toldAt = Date.now(), await this.api.here(me)) : { ...await this.api.rev(), others: this.s.peers }
      if (JSON.stringify(r.others.map(({ at: _, ...p }) => p)) !== JSON.stringify(this.s.peers.map(({ at: _, ...p }) => p))) this.set({ peers: r.others })
      if (r.rev === this.rev || this.busy) return
      const before = this.base
      await this.load()
      if (r.source === 'mcp' && before && this.base) { this.set({ undo: [...this.s.undo, { before, after: this.base }], redo: [] }); this.toast("L'AI ha modificato il sito. Puoi annullare.") }
    } catch { /* il server tornerà: riproviamo al prossimo giro */ }
  }
  follow(p: Peer) { const [kind, id] = p.view.split(':'); if (id) this.open({ kind: kind as 'page', id }, p.sel || null) }

  /** La voce con cui si riempie la pagina modello aperta. */
  itemRef(): ItemRef | undefined {
    const doc = this.s.doc, p = this.page, c = p?.kind === 'collection' && doc ? collectionOf(doc, p.collection) : null; if (!c) return
    const item = c.items.find(i => i.id === this.s.item[c.id]) ?? c.items[0]; return item && { collection: c, item }
  }
  /** Le collezioni da cui un elemento può prendere valori: quella dell'elenco che lo contiene, oppure quella della pagina modello. */
  source(id: string): ItemRef['collection'] | undefined {
    const doc = this.s.doc!; for (let h = find(doc, id); h; h = h.parent ? find(doc, h.parent.id) : null) { const up = h.parent; if (up?.type === 'collection-list') return collectionOf(doc, up.props.collection); if (!up && h.owner.kind === 'page') return collectionOf(doc, doc.pages.find(p => p.id === h!.owner.id)?.collection) }
  }
  /** A sinistra le collezioni, a destra quella scelta o la voce, che si vede anche nella pagina. */
  openItem(c: string, item?: string) { this.set({ panel: 'collections', coll: { id: c, item }, sel: null, inspector: true }); if (item !== undefined && collectionOf(this.s.doc!, c)) this.showItem(c, item) }
  showItem(c: string, item: string) { const t = templateOf(this.s.doc!, c); this.set({ item: { ...this.s.item, [c]: item }, dentro: `${c}/${item}`, ...(this.s.panel === 'collections' ? { coll: { id: c, item } } : {}), ...(t ? { view: { kind: 'page', id: t.id }, sel: null, mode: 'edit' } : {}) }) }
  setWidth(width: number) { this.s = { ...this.s, device: deviceAt(width) }; this.setCanvas({ width, frame: '' }) }
  /** Un dispositivo vero: la larghezza decide anche quali stili stai modificando. */
  setFrame(frame: string, turned = this.s.canvas.turned) { const p = presetOf(frame); if (p) this.s = { ...this.s, device: deviceAt(screenOf(p, turned, true).w) }; this.setCanvas({ frame: p ? frame : '', turned, width: null, scale: null }) }

  /** Salva una o più traduzioni nella lingua indicata. */
  putTr(code: string, entries: Record<string, string | null>, merge = '', from?: Record<string, string>) { return this.run([{ op: 'i18n.set', locale: code, entries, from }], merge) }
  private stopper: AbortController | null = null
  stopTranslate() { this.stopper?.abort() }
  /** Traduce tutto ciò che manca o è cambiato, un pezzo alla volta. Ogni pezzo è salvato appena pronto; un solo Annulla li toglie tutti. */
  async translate(code: string, only?: string[], review = true) {
    const { doc, schema, lock } = this.s; if (!doc || !this.api.translate || this.s.tr) return
    const fixed = (k: string) => lock && this.s.role !== 'seo' && /^[pc]\.[^.]+\.slug$/.test(k), todo = plan(doc, schema, code, only).map(b => ({ ...b, keys: b.keys.filter(k => !fixed(k)) })).filter(b => b.keys.length), total = todo.reduce((n, b) => n + b.keys.length, 0)
    if (!total) return this.toast('È già tutto tradotto.')
    const stop = this.stopper = new AbortController(), key = `!tr${Date.now()}`; let t: Translating = { code, done: 0, total, now: todo[0].name, failed: [] }, ok = 0
    this.set({ tr: t })
    try {
      // il server traduce ciò che ha salvato: prima devono arrivarci le modifiche fatte qui
      await this.flush(); for (let i = 0; (this.busy || this.queue.length) && i < 100; i++) { if (!this.busy) await this.flush(); await new Promise(r => setTimeout(r, 60)) }
      for (const b of todo) {
        this.set({ tr: t = { ...t, now: b.name } })
        const r = await this.api.translate(code, b.keys, review, stop.signal); if (stop.signal.aborted) break
        const n = Object.keys(r.entries).length; if (n && !this.putTr(code, r.entries, key, r.from)) break; ok += n
        this.set({ tr: t = { ...t, done: t.done + b.keys.length, failed: [...t.failed, ...r.rejected] } })
      }
      this.toast(stop.signal.aborted ? `Fermata. ${ok} testi in ${minuscolo(langName(code))} sono già salvati.` : t.failed.length ? `${ok} testi tradotti, ${t.failed.length} da completare a mano.` : `${ok} testi tradotti in ${minuscolo(langName(code))}.`, t.failed.length > 0 && !stop.signal.aborted)
    } catch (e: any) { this.toast(stop.signal.aborted ? `Fermata. ${ok} testi già salvati.` : `${e.message}${ok ? ` ${ok} testi sono già salvati.` : ''}`, !stop.signal.aborted) }
    this.stopper = null; this.set({ tr: null })
  }
  private altStop: AbortController | null = null
  stopAlt() { this.altStop?.abort(); this.altCoda = [] }
  private altCoda: string[] = []
  /** Scrive i testi alternativi guardando le foto. Ognuno è salvato appena pronto, segnato "da rileggere"; un solo Annulla li toglie tutti. */
  async writeAlt(ids: string[]) {
    if (!this.api.alt || !this.s.ai || this.s.role === 'view' || !ids.length) return
    if (this.s.alt) { this.altCoda.push(...ids); return this.set({ alt: { ...this.s.alt, total: this.s.alt.total + ids.length } }) }
    const stop = this.altStop = new AbortController(), key = `!alt${Date.now()}`, capo = gemelle(this.s.doc!.assets), todo = [...new Set(ids.map(id => capo.get(id) ?? id))], no: string[] = []; let ok = 0, done = 0, first = ''
    this.set({ alt: { done: 0, total: todo.length } })
    const lotto = async () => {
      while (!stop.signal.aborted) {
        const doc = this.s.doc!, l = todo.splice(0, LOTTO).flatMap(id => doc.assets.find(a => a.id === id && a.type === 'image') ?? []); if (!l.length) { if (!todo.length) return; continue }
        const era = new Map(l.map(a => [a.id, a.alt ?? ''])), viste = (await Promise.all(l.map(async a => { try { return { id: a.id, data: await vista(a.variants?.find(v => v.w >= 700)?.url ?? a.url) } } catch { no.push(a.id); return null } }))).filter(v => v !== null)
        const r = viste.length ? await this.api.alt!(viste, stop.signal) : { alt: {}, no: [] }; if (stop.signal.aborted) return
        no.push(...r.no)
        // chi nel frattempo ha scritto a mano ha ragione
        const ops = Object.entries(r.alt).filter(([id]) => { const a = this.s.doc!.assets.find(x => x.id === id); return a && (a.alt ?? '') === era.get(id) }).map(([id, alt]) => alt ? { op: 'asset.update' as const, id, alt, ai: true } : { op: 'asset.update' as const, id, deco: true, ai: true })
        if (ops.length && !this.run(ops, key)) return stop.abort(); ok += ops.length; done += l.length
        todo.push(...this.altCoda.splice(0)); this.set({ alt: { done, total: Math.max(this.s.alt?.total ?? 0, done) } })
      }
    }
    try {
      // il server prende il contesto da ciò che ha salvato
      await this.settled(); await Promise.all([lotto(), lotto()].map(p => p.catch(e => { if (!stop.signal.aborted) { first = e.message; stop.abort() } })))
      const what = ok === 1 ? '1 testo scritto' : `${ok} testi scritti`
      this.toast(first ? `${first}${ok ? ` ${what}, già salvati.` : ''}` : stop.signal.aborted ? `Fermata. ${what}.` : `${what}, da rileggere.${no.length ? ` ${no.length === 1 ? 'Un\'immagine è' : `${no.length} immagini sono`} da descrivere a mano.` : ''}`, !!first || (!ok && !stop.signal.aborted))
    } catch (e: any) { this.toast(e.message, true) }
    this.altStop = null; this.altCoda = []; this.set({ alt: null })
  }
  /** Ingrandisce la pagina senza cambiarne l'impaginazione. Il punto indicato, in pixel della pagina, resta sotto al mouse. */
  ingrandisci(lente: number, punto: { x: number; y: number } | null = null) { this.punto = punto; const l = Math.min(6, Math.max(1, lente)); this.set({ lente: l < 1.02 ? 1 : l }) }
  passo(su: boolean) { const P = [1, 1.25, 1.5, 2, 3, 4, 6], l = this.s.lente; this.ingrandisci((su ? P.find(x => x > l + .01) : P.findLast(x => x < l - .01)) ?? l) }
  setCanvas(p: Partial<View>) { const canvas = { ...this.s.canvas, ...p }; try { localStorage.setItem('cms-canvas', JSON.stringify(canvas)) } catch { /* vale solo per ora */ } this.set({ canvas }) }

  /** Aspetta che tutto ciò che hai fatto sia arrivato al server. */
  async settled() {
    await this.flush()
    while (this.busy) await new Promise(r => setTimeout(r, 50))
    for (let i = 0; this.queue.length && i < 20 && this.s.save !== 'error'; i++) { await this.flush(); while (this.busy) await new Promise(r => setTimeout(r, 50)) }
    if (this.queue.length) throw new Error('Non riesco a salvare: controlla la connessione.')
  }
  async publish(o: { pick?: string[]; at?: number } = {}): Promise<boolean> {
    try {
      await this.settled(); const r = await this.api.publish(o)
      if (r.plan) { this.set({ plansAt: Date.now() }); this.toast('Pubblicazione programmata.') }
      else { this.set({ publishedRev: r.rev!, plansAt: Date.now() }); this.toast(`${r.part ? 'Pubblicato quello che hai scelto. Il resto è in bozza.' : 'Pubblicato.'}${this.api.demo ? ' Nella demo è una simulazione.' : ''}`) }
      return true
    } catch (e: any) { this.toast(e.message, true); return false }
  }

  block = (t: string): BlockSchema | undefined => this.s.schema.blocks.find(b => b.type === t)
  label = (n: CmsNode) => n.name || (n.type === 'component' ? this.s.doc?.components.find(c => c.id === n.props.ref)?.name : this.block(n.type)?.label) || n.type
  root = () => (this.s.view.kind === 'page' ? this.s.doc?.pages : this.s.doc?.components)?.find(x => x.id === this.s.view.id)?.root
  selected = () => this.s.doc && this.s.sel ? find(this.s.doc, this.s.sel) : null
  get page() { return this.s.doc?.pages.find(p => p.id === (this.s.view.kind === 'page' ? this.s.view.id : '')) ?? null }

  makeNode(b: BlockSchema): CmsNode {
    if (b.type === 'collection-list') { const c = this.s.doc?.collections?.[0]; return { id: uid(), type: b.type, props: { ...structuredClone(b.defaults), collection: c?.id ?? '' }, styles: structuredClone(b.styles), children: c ? [listCard(c)] : [] } }
    return { id: uid(), type: b.type, props: structuredClone(b.defaults), ...(b.styles ? { styles: structuredClone(b.styles) } : {}), ...(b.container ? { children: [] } : {}) }
  }
  makeInstance = (ref: string): CmsNode => ({ id: uid(), type: 'component', props: { ref } })
  insert(node: CmsNode, at?: { parentId: string; index: number }) {
    if (!at) {
      const root = this.root(); if (!root) return
      const s = this.selected(), kids = root.children ?? []
      if (s && this.block(s.node.type)?.container && s.node.id !== root.id) at = { parentId: s.node.id, index: s.node.children?.length ?? 0 }
      else if (s?.parent) at = { parentId: s.parent.id, index: s.index + 1 }
      // senza selezione si aggiunge in fondo, ma sopra il piè di pagina
      else at = { parentId: root.id, index: kids.length > 1 && kids.at(-1)!.type === 'component' ? kids.length - 1 : kids.length }
    }
    // un elenco o le domande appoggiati direttamente sulla pagina toccherebbe i bordi: lo si mette in una sezione
    const whole = ['collection-list', 'faq'].includes(node.type) && at.parentId === this.root()?.id ? { ...this.makeNode(this.block('section')!), children: [node] } : node
    if (this.run([{ op: 'node.insert', ...at, node: whole }])) { this.set({ sel: node.id, tab: 'content' }); setTimeout(() => this.post({ t: 'scroll', id: node.id }), 80) }
  }
  /** Cosa si sta stilizzando davvero: l'elemento, un testo dentro la sezione, o un elemento dentro il componente. */
  target() {
    const s = this.selected(); if (!s) return null
    const inner = this.s.inner ? find(this.s.doc!, this.s.inner)?.node : null, node = inner ?? s.node, key = this.s.path ? partKey(this.s.path) : null
    return { node, key, inner: !!inner, styles: (key ? node.parts?.[key] : node.styles) ?? {} as Styles }
  }
  putStyle(styles: Styles, merge = '') {
    const t = this.target(); if (!t) return
    this.run([{ op: 'node.update', id: t.node.id, ...(t.key ? { parts: { [t.key]: styles } } : { styles }) }], merge && t.node.id + (t.key ?? '') + merge)
  }
  style(props: Record<string, string>) { const bp = this.s.state ?? this.s.device; this.putStyle({ [bp]: props }, bp + Object.keys(props)) }
  select(id: string | null, scroll = false) { this.set({ sel: id }); if (id && scroll) this.post({ t: 'scroll', id }) }
  open(view: S['view'], sel: string | null = null) { this.set({ view, sel, mode: 'edit' }); if (sel) setTimeout(() => this.post({ t: 'scroll', id: sel }), 120) }
  /** Apre la pagina o il componente che contiene l'elemento e lo seleziona. */
  reveal(nodeId: string) { const h = this.s.doc && find(this.s.doc, nodeId); if (h) this.open(h.owner, nodeId) }
  remove() { const e = this.entry(); if (e && e.index >= 0) { if (this.run(removeEntry(this.s.doc!, this.s.schema, e))) { this.set({ sel: e.id, inner: e.inner ?? null }); this.toast('Voce eliminata. ⌘Z per annullare.') } return } const s = this.selected(), l = s && this.label(s.node); if (s?.parent && this.run([{ op: 'node.delete', id: s.node.id }])) this.toast(`${l} eliminato. ⌘Z per annullare.`) }
  duplicate() { const e = this.entry(); if (e && e.index >= 0) { this.addVoice(e, structuredClone(e.items[e.index])); return } const s = this.selected(); if (!s?.parent) return; const n = cloneNode(s.node); if (this.run([{ op: 'node.insert', parentId: s.parent.id, index: s.index + 1, node: n }])) this.set({ sel: n.id }) }
  /** La voce scelta in un elenco dentro una sezione: una domanda, un link del menu, un prodotto. */
  entry() { const { doc, schema, sel, inner, path, locale } = this.s; return doc && sel && !locale ? entryOf(doc, schema, sel, inner, path) : null }
  /** Aggiunge una voce dopo quella scelta, oppure in fondo, e ci mette subito dentro il cursore. */
  addVoice(e: Entry, item?: Record<string, any>) {
    const a = addEntry(this.s.doc!, this.s.schema, e, item); if (!this.run(a.ops)) return
    const path = a.first && `${e.list}.${a.index}.${a.first}`; this.set({ sel: e.id, inner: e.inner ?? null, path })
    if (path) setTimeout(() => this.post(item ? { t: 'scroll', id: e.id, inner: e.inner, path } : { t: 'write', id: e.id, inner: e.inner, path }), 80)
  }
  private moveVoice(e: Entry, to: number) { const ops = moveEntry(this.s.doc!, this.s.schema, e, to); if (ops && this.run(ops)) { const [, ...rest] = (this.s.path ?? '').slice(e.list.length + 1).split('.'); this.set({ sel: e.id, inner: e.inner ?? null, path: [e.list, to, ...rest].join('.') }) } }
  /** Le foto prendono il posto di quella indicata; le altre riempiono i segnaposto vuoti che seguono. */
  async fillPics(r: Ref & { from?: { collection: string; item: string; key: string } }, files: File[]) {
    const l = (await this.upload(files)).filter(a => a.type === 'image'); if (!l.length) return
    this.putPics(r, l.map(a => ({ src: a.url })))
  }
  putPics(r: Ref & { from?: { collection: string; item: string; key: string } }, l: { src: string; alt?: string }[]) {
    const { doc, schema } = this.s; if (!doc) return
    if (r.from) { this.run([{ op: 'item.update', collection: r.from.collection, id: r.from.item, values: { [r.from.key]: { src: l[0].src, alt: l[0].alt ?? '' } } }]); return }
    const h = find(doc, r.id); if (!h) return
    const all = picsIn(doc, schema, h.parent ?? h.node), i = all.findIndex(p => p.id === r.id && (p.inner ?? null) === (r.inner ?? null) && p.path === r.path), to: Ref[] = [r, ...all.slice(i + 1).filter(p => !p.src)].slice(0, l.length)
    if (this.run(to.length === 1 ? putPic(doc, schema, r, l[0]) : writeOps(doc, schema, to.map((p, i) => ({ ...p, value: { src: l[i].src, alt: l[i].alt ?? '' } }))))) this.set({ sel: r.id, inner: r.inner ?? null })
    if (l.length > to.length) this.toast(`${to.length === 1 ? 'Una foto è' : `${to.length} foto sono`} al suo posto. Le altre sono in File.`)
  }
  /** La stessa sezione, stesso layout, con i segnaposto al posto delle foto. */
  copyEmpty() { const s = this.selected(); if (!s?.parent) return; const n = emptied(this.s.doc!, this.s.schema, s.node); if (this.run([{ op: 'node.insert', parentId: s.parent.id, index: s.index + 1, node: n }])) { this.set({ sel: n.id }); setTimeout(() => this.post({ t: 'scroll', id: n.id }), 80); this.toast('Copia pronta: lascia le foto sui segnaposto.') } }
  /** Un'altra voce sotto quella scelta, con lo stesso layout. */
  addBelow() { const e = this.entry(); if (e) this.addVoice(e); else this.addNear(below) }
  addBeside() { this.addNear(beside) }
  private addNear(how: typeof below) { const s = this.selected(), b = s?.parent && how(this.s.doc!, s.node.id); if (b && this.run(b.ops)) { this.set({ sel: b.id }); setTimeout(() => this.post({ t: 'scroll', id: b.id }), 80) } }
  shift(d: -1 | 1) { const e = this.entry(); if (e && e.index >= 0) { this.moveVoice(e, e.index + d); return } const s = this.selected(); if (!s?.parent) return; const i = s.index + d; if (i < 0 || i >= s.parent.children!.length) return; this.run([{ op: 'node.move', id: s.node.id, parentId: s.parent.id, index: d > 0 ? i + 1 : i }]) }
  toComponent(name: string) {
    const s = this.selected(); if (!s?.parent) return this.toast('Seleziona prima un elemento della pagina.', true)
    const instanceId = uid(), componentId = uid('c')
    if (this.run([{ op: 'component.create', nodeId: s.node.id, componentId, instanceId, name }])) this.set({ sel: instanceId, panel: 'components' })
  }
  async upload(files: File[], folder?: string): Promise<Asset[]> {
    const out: Asset[] = [], jobs = files.map(f => ({ id: uid('j'), name: f.name, stage: 'In attesa' }) as Job)
    const tell = (id: string, p: Partial<Job> | null) => this.set({ jobs: p ? this.s.jobs.map(j => j.id === id ? { ...j, ...p } : j) : this.s.jobs.filter(j => j.id !== id) })
    this.set({ jobs: [...this.s.jobs, ...jobs] })
    for (const [i, f] of files.entries()) {
      const id = jobs[i].id
      try {
        const p = await prepare(f, { ...MEDIA_DEFAULT, ...this.s.doc?.site.media }, (stage, pct) => tell(id, { stage, pct }))
        tell(id, { stage: 'Carico', pct: undefined })
        const up = (x: File) => this.api.upload(x, pct => tell(id, { pct })), a = await up(p.main)
        const asset: Asset = { ...a, id: uid('f'), name: p.main.name, ...(folder && this.s.doc?.folders?.some(x => x.id === folder) ? { folder } : {}), width: p.width, height: p.height, ...(p.main !== f ? { from: f.size } : {}) }
        if (p.variants.length) asset.variants = await Promise.all(p.variants.map(async v => ({ w: v.w, url: (await up(v.file)).url })))
        if (p.poster) asset.poster = (await up(p.poster)).url
        if (p.fallback) asset.fallback = (await up(p.fallback)).url
        if (asset.type === 'image' && !asset.width) await new Promise<void>(r => { const im = new Image(); im.onload = () => { asset.width = im.naturalWidth || undefined; asset.height = im.naturalHeight || undefined; r() }; im.onerror = () => r(); im.src = asset.url })
        if (this.run([{ op: 'asset.add', asset }])) out.push(asset)
        if (p.note) this.toast(`${f.name}: ${p.note}`)
      } catch (e: any) { this.toast(`${f.name}: ${e.message}`, true) }
      tell(id, null)
    }
    if (this.s.doc?.site.media?.alt) void this.writeAlt(out.filter(a => a.type === 'image' && !a.alt).map(a => a.id))
    return out
  }

  key(e: { key: string; mod: boolean; shift: boolean; alt: boolean }): boolean {
    const k = e.key.toLowerCase(), c = this.s.compare
    if (this.s.heat) { if (k !== 'escape') return false; this.closeHeat(); return true }
    if (c) { if (k === 'escape') this.set({ compare: null }); else if (k === ' ') { if (c.online.pages.some(p => p.id === this.s.view.id)) this.flip(c.show === 'online' ? 'draft' : 'online') } else if (k === 'arrowleft' || k === 'arrowright') { const n = this.diffs().length; if (n) this.seeDiff((c.at + (k === 'arrowright' ? 1 : n - 1)) % n) } else return false; return true }
    if (e.mod && this.s.mode === 'play' && '=+-_0'.includes(k)) { k === '0' ? this.ingrandisci(1) : this.passo(k === '=' || k === '+'); return true }
    const v = this.s.canvas, flip = { e: 'edges', m: 'empty', x: 'xray', d: 'spacing' }[k] as 'edges' | undefined
    if (e.mod && e.shift && flip) { this.setCanvas({ [flip]: !v[flip] }); return true }
    const next = <T,>(l: readonly T[], x: T) => l[(l.indexOf(x) + 1) % l.length]
    if (e.shift && !e.mod && !e.alt && k === 'r') { this.setCanvas({ ruler: next(['', 'px', 'rem'] as const, v.ruler) }); return true }
    if (e.shift && !e.mod && !e.alt && k === 'g') { this.setCanvas({ cols: !v.cols }); return true }
    if (e.mod && k === 'z') { e.shift ? this.redo() : this.undo(); return true }
    if (e.mod && k === 'y') { this.redo(); return true }
    if (e.mod && k === 's') { this.flush(); this.toast('Salvato in bozza.'); return true }
    if (e.mod && k === 'p') { this.set({ mode: this.s.mode === 'edit' ? 'play' : 'edit' }); return true }
    if (e.mod && k === 'd') { this.duplicate(); return true }
    if (e.mod && k === 'c') { const s = this.selected(); if (s) { this.clip = structuredClone(s.node); this.toast('Copiato.') } return true }
    if (e.mod && k === 'v') { if (this.clip) this.insert(cloneNode(this.clip)); return true }
    if (k === 'escape') { if (this.s.mode === 'play') this.set({ mode: 'edit' }); else if (this.s.path || this.s.inner) this.select(this.s.sel); else this.select(this.selected()?.parent?.id ?? null); return true }
    if (k === 'delete' || k === 'backspace') { this.remove(); return true }
    if (e.alt && e.shift && k === 'arrowdown') { this.addBelow(); return true }
    if (e.alt && (k === 'arrowup' || k === 'arrowleft')) { this.shift(-1); return true }
    if (e.alt && (k === 'arrowdown' || k === 'arrowright')) { this.shift(1); return true }
    return false
  }

  private onMessage = async (e: MessageEvent) => {
    if (!this.frame || e.source !== this.frame.contentWindow || (!this.api.demo && e.origin !== location.origin) || !e.data?.cms) return
    const m = e.data
    if (m.t === 'ready') { this.set({ schema: trSchema(m.schema) }); this.push(); this.post({ t: 'zoom', z: this.zoom, spazio: this.spazio }) }
    if (m.t === 'key') return void this.key(m)
    if (this.s.heat) return
    if (this.s.compare) { if (m.t === 'select') { const i = this.diffs().findIndex(d => d.id === m.id); if (i >= 0) this.set({ compare: { ...this.s.compare, at: i } }) } return }
    if (m.t === 'select') { const { doc: d, schema, sel, path } = this.s, r = this.itemRef(), di = (id: string | null, p?: string | null) => !!d && !!scelta(d, schema, id, p, r); this.set({ sel: m.id, inner: m.inner ?? null, path: m.path ?? null, /* il primo clic su un progetto apre i suoi campi; chi sta già cambiando lo stile ci resta */ ...(di(m.id, m.path) && !di(sel, path) ? { tab: 'content' as const } : di(sel, path) && !di(m.id, m.path) && this.s.tab === 'content' ? { tab: 'style' as const } : {}) }) }
    if (m.t === 'pizzica') this.ingrandisci(this.s.lente * Math.exp(-m.d / 120), { x: m.x, y: m.y })
    if (m.t === 'sposta') document.querySelector('.stage')?.scrollBy({ left: m.x, top: m.y, behavior: 'instant' })
    if (m.t === 'grid') this.set({ grid: m.grid })
    if (m.t === 'lists' && JSON.stringify([m.lists, m.slots]) !== JSON.stringify([this.s.lists, this.s.slots])) this.set({ lists: m.lists, slots: m.slots })
    if (m.t === 'playing') this.set({ playing: { id: m.id, n: Date.now() } })
    if (m.t === 'ordine') { const l = m.list as [string, string][], visti: S['visti'] = {}; for (const [k, h] of l) if (h && !k.startsWith(h + '|')) (visti[h] ??= []).push(k); this.set({ ordine: Object.fromEntries(l.map(([k], i) => [k, i] as const).reverse()), visti }) }
    if (m.t === 'computed') this.set({ computed: m.values })
    if (m.t === 'style') this.style(m.props)
    if (m.t === 'fonts') this.set({ inspector: true, tab: 'style', pickFont: this.s.pickFont + 1 })
    if (m.t === 'navigate') { const main = this.s.doc!, to = m.href.split('#')[0], code = codeOf(main, to, true), doc = localize(main, code); if (code !== this.s.locale) this.set({ locale: code }); const hit = matchItem(doc, to), p = doc.pages.find(p => p.slug === to); hit ? this.showItem(hit.collection.id, hit.item.id) : p ? this.set({ view: { kind: 'page', id: p.id }, sel: null }) : this.toast(`${m.href} non è una pagina di questo sito.`, true) }
    // scrivendo un testo il suo stile serve accanto: la colonna si apre da sola dove c'è posto. Chi cura solo i contenuti non ne ha bisogno
    if (m.t === 'writing') { this.writing = m.on; if (m.on && !this.s.inspector && !this.s.lock && innerWidth >= 1100) this.set({ inspector: true }); void this.poll() }
    if (m.t === 'stile') this.set({ inspector: true, tab: 'style' })
    if (m.t === 'taken') this.toast(`${m.name} sta scrivendo qui.`)
    if (m.t === 'field') this.s.locale ? this.putTr(this.s.locale, { [`i.${m.collection}.${m.item}.${m.key}`]: m.value }) : this.run([{ op: 'item.update', collection: m.collection, id: m.item, ...(m.key === '$name' ? { name: m.value } : { values: { [m.key]: m.value } }) }])
    if (m.t === 'below') this.addBelow()
    if (m.t === 'voice') { const e = entryOf(this.s.doc!, this.s.schema, m.id, m.inner, m.path); if (e) { if (m.to === undefined) this.addVoice(e); else { this.set({ sel: m.id, inner: m.inner ?? null, path: m.path }); this.moveVoice(e, m.to) } } }
    if (m.t === 'swap') { if (this.run(swapPics(this.s.doc!, this.s.schema, m.a, m.b))) this.set({ sel: m.b.id, inner: m.b.inner ?? null }) }
    if (m.t === 'pic') { const img = this.drag?.node().props.image; this.drag = null; if (m.files?.length) this.fillPics(m.ref, m.files); else if (img?.src) this.putPics(m.ref, [img]) }
    if (m.t === 'move') { const ops = moveTo(this.s.doc!, m.id, m.to); if (ops && this.run(ops)) this.set({ sel: m.id }) }
    if (m.t === 'text') this.setText(m)
    // nella pagina modello un testo non collegato vale per tutte: chi scrive guardando una voce sola non può saperlo
    if (m.t === 'text' && !this.s.locale) { const c = this.source(m.id); if (c && c.items.length > 1) this.toast(`Questo testo cambia in tutte le voci di ${c.name} (${c.items.length}).${this.s.lock ? '' : ' Per averne uno diverso in ognuna usa il pannello a destra.'}`) }
    if (m.t === 'types') { this.h1 = m.h1 ?? []; this.types.get(m.id)?.(m.list) }
    if (m.t === 'audit') { this.waits.get(m.id)?.(m.issues); this.waits.delete(m.id) }
    if (m.t === 'drop') {
      const at = { parentId: m.parentId, index: m.index }
      if (m.files?.length) {
        const img = this.block('image')!
        for (const a of await this.upload(m.files)) if (a.type === 'video') this.insert({ ...this.makeNode(this.block('video')!), props: { src: a.url, autoplay: true } }, { ...at, index: at.index++ }); else if (a.type === 'image') this.insert({ ...this.makeNode(img), props: { image: { src: a.url, alt: a.alt ?? '' } } }, { ...at, index: at.index++ })
      } else if (this.drag) { this.insert(this.drag.node(), at); this.drag = null }
    }
  }
  private setText({ id, inner, path, value }: { id: string; inner?: string; path: string; value: string }) {
    const doc = this.s.doc!, node = find(doc, inner ?? id)?.node; if (!node) return
    if (this.s.locale) { const o = inner && find(doc, id)?.node.overrides?.[inner]; this.putTr(this.s.locale, { [o && path.split('.')[0] in o ? `o.${id}.${inner}.${path}` : `n.${inner ?? id}.${path}`]: value }); return }
    this.run(writeOps(doc, this.s.schema, [{ id, inner, path, value }]))
  }

  private measure = (q: Record<string, unknown> = { t: 'audit' }) => new Promise<any[] | null>(res => { const id = uid('a'); this.waits.set(id, res); this.post({ ...q, id }); setTimeout(() => { if (this.waits.delete(id)) res(null) }, q.t === 'access' ? 12_000 : 3000) })
  /** Apre la pagina a ogni larghezza e misura il layout vero. */
  async checkDevices() {
    const back = { device: this.s.device, sel: this.s.sel }, out: S['domIssues'] = [], pageId = this.s.view.id
    this.set({ checking: true, mode: 'edit', sel: null })
    this.set({ device: 'base' }); await new Promise(r => setTimeout(r, back.device === 'base' ? 200 : 700)); const list: Barrier[] | null = await this.measure({ t: 'access' }); let muta = !list
    for (const device of ['tablet', 'landscape', 'mobile'] as Device[]) {
      this.set({ device }); await new Promise(r => setTimeout(r, 700))
      const l = await this.measure(); if (!l) muta = true; for (const i of l ?? []) out.push({ ...i, area: 'Mobile', pageId, device })
    }
    this.set({ ...back, checking: false, domIssues: muta ? null : out, barriers: list && { page: pageId, list } }); if (muta) this.toast('La pagina non ha risposto: aspetta che finisca di caricare e riprova.', true)
  }
  /** Mostra nella pagina uno dei punti trovati. */
  async showBarrier(key: string, i: number) { if (!(await this.measure({ t: 'barrier', key, i }))?.length) this.toast('La pagina è cambiata: ripeti il controllo.') }
  /** Titoli e testi che ci sono davvero nella pagina aperta, con le misure che hanno adesso. */
  readTypes(): Promise<Found[number]['tags']> { return new Promise(r => { const id = uid('q'), t = setTimeout(() => { this.types.delete(id); r([]) }, 3000); this.types.set(id, l => { clearTimeout(t); this.types.delete(id); r(l) }); this.post({ t: 'types', id, ids: (this.s.doc?.type ?? []).map(t => t.id).filter(x => !/^(h[1-6]|p|small)$/.test(x)) }) }) }
  h1: { text: string; id?: string }[] = []
  private types = new Map<string, (l: Found[number]['tags']) => void>()
  /** Le stesse misure su computer, tablet e telefono: cambia vista per un attimo, poi torna dov'eri. */
  async readTypesAll(): Promise<Found> {
    const { device, mode } = this.s, out: Found = []; this.set({ mode: 'edit' })
    for (const d of ['base', 'tablet', 'mobile'] as const) { this.set({ device: d }); await new Promise(r => setTimeout(r, 700)); out.push({ device: d, tags: await this.readTypes() }) }
    this.set({ device, mode }); return out
  }
}

export let studio: Studio
export const initStudio = (a: Adapter) => (studio = new Studio(a))
export const useStudio = () => useSyncExternalStore(studio.subscribe, studio.get)
