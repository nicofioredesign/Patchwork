import { tr } from '../core/lingua.ts'
import type { Asset, CmsDoc } from '../core/types.ts'
import type { Op } from '../core/ops.ts'
import type { Persona, Role } from '../core/guard.ts'
import type { Report } from '../core/stats.ts'
import type { Result } from '../core/translate.ts'
import type { Scritti, Vista } from '../core/images.ts'

export interface Me { id: string; email: string; name: string; role: Persona; publish: boolean; testi: boolean; owner: boolean; twoFactor: boolean; lastLogin?: string; /** ha una password, oltre a Google */ pw?: boolean; /** account Google collegato */ google?: string; /** assistenti AI collegati */ apps?: { id: string; name: string; at: number; last: number }[]; keys?: { id: string; name: string; at: number; last: number; rp: string }[] }
export interface GuestLink { id: string; name: string; role: Persona; publish: boolean; testi?: boolean; exp: number; once: boolean; by: string; at: string; uses: number; lastUse?: string }
/** Un'altra finestra aperta sullo stesso sito. me = sei tu, da un'altra scheda. */
export interface Peer { tab: string; name: string; at: number; view: string; sel: string; inner: string; path: string; writing: boolean; me?: boolean }
export type Here = Pick<Peer, 'tab' | 'view' | 'sel' | 'inner' | 'path' | 'writing'>
export interface PlanInfo { id: string; at: number; by: string; names: string[]; mine?: boolean }
export interface Version { id: string; at: string; rev: number }
/** Come lo studio parla con chi conserva il sito. Un altro stack? Basta un altro adattatore. */
export interface Adapter {
  demo?: boolean
  previewUrl: string
  load(): Promise<{ doc: CmsDoc; publishedRev: number; role: Role; /** ruolo SEO: può cambiare anche i testi */ testi?: boolean; me?: Me | null; host?: string | null; hosting?: string; stack?: import('./state.ts').Stack | null; tecnica?: import('./state.ts').Tecnica | null; storage?: string; access?: boolean; canPublish?: boolean; guest?: { name: string; exp: number } | null; links?: string | null; /** le visite di questo browser non si contano */ mine?: boolean; /** modello che traduce, vuoto se non c'è */ ai?: string }>
  ops(ops: Op[], baseRev: number): Promise<{ rev: number }>
  rev(): Promise<{ rev: number; source: string }>
  /** dice cosa stai guardando e riceve cosa fanno gli altri */
  here?(p: Here): Promise<{ rev: number; source: string; others: Peer[] }>
  bye?(tab: string): void
  /** traduce un gruppo di testi; il risultato lo salva lo studio, così si può annullare */
  translate?(locale: string, keys: string[], review: boolean, signal: AbortSignal): Promise<Result>
  /** testi alternativi dalle foto, un lotto alla volta */
  alt?(items: Vista[], signal: AbortSignal): Promise<Scritti>
  /** l'assistente: exec esegue uno strumento sulla bozza e ne riporta il risultato. Restituisce la risposta finale */
  assist?(o: { system: string; turns: { who: 'you' | 'ai'; text: string }[]; exec: (name: string, input: any) => Promise<{ content: string; is_error?: boolean }>; signal: AbortSignal }): Promise<string>
  /** pick = solo queste parti (vedi core/publish.ts); at = programma per dopo */
  publish(o?: { pick?: string[]; at?: number }): Promise<{ rev?: number; part?: boolean; plan?: string }>
  /** contare o no le visite fatte da questo browser */
  mine?(on: boolean): Promise<{ mine: boolean }>
  /** statistiche: le vedono intere Admin e SEO, gli altri ricevono solo { brief } */
  stats?(days: number, dev: string): Promise<Report>
  statsMap?(days: number, dev: string, page: string): Promise<{ views: number; pts: [string, number, number, 0 | 1][] }>
  online?(): Promise<CmsDoc>
  plans?(): Promise<PlanInfo[]>
  unplan?(id: string): Promise<unknown>
  backupDone?(): Promise<unknown>
  /** solo demo: come salvare un file quando il browser non lo permette da sé */
  save?(name: string, b: Blob): Promise<void>
  /** che cosa offre la pagina d'accesso */ porte?(): Promise<{ google: boolean; mail: boolean; nuovo: boolean }>
  /** l'indirizzo di Google a cui andare */ google?(): Promise<{ url: string }>
  forgot?(email: string): Promise<unknown>
  reset?(code: string, password: string): Promise<{ email: string; twoFactor: boolean }>
  history(): Promise<Version[]>
  /** il sito com'era in quella versione, per dire che cosa cambia tornandoci */ version?(id: string): Promise<CmsDoc>
  restore(id: string): Promise<unknown>
  upload(f: File, onProgress?: (p: number) => void): Promise<Asset>
  login?(email: string, password: string): Promise<{ ticket?: string }>
  code?(ticket: string, code: string): Promise<unknown>
  account?(action: string, data?: Record<string, unknown>): Promise<any>
  users?(): Promise<Me[]>
  links?(): Promise<GuestLink[]>
  enter?(code: string): Promise<unknown>
  /** senza risposta dà il codice da firmare, con la firma fa entrare */
  passkey?(firma?: object): Promise<any>
  /** solo demo: guarda lo studio come lo vedrebbe chi apre il link */
  asGuest?(id: string | null): void
  log?(): Promise<{ at: string; who: string; what: string; /** com'è scritto nel registro, prima della traduzione */ cosa?: string }[]>
  logout?(): Promise<void>
}
export class HttpError extends Error { constructor(m: string, public status: number) { super(m) } }

export function httpAdapter(base = '/api/cms'): Adapter {
  const call = async (path: string, body?: unknown, signal?: AbortSignal) => {
    const form = body instanceof FormData
    const r = await fetch(`${base}/${path}`, body === undefined ? {} : { method: 'POST', signal, headers: { 'x-cms': '1', ...(form ? {} : { 'Content-Type': 'application/json' }) }, body: form ? body : JSON.stringify(body) })
    const d = await r.json().catch(() => ({}))
    if (!r.ok) throw new HttpError(tr(d.error ?? '') || (r.status === 413 ? 'il file è troppo grande per questo hosting.' : `Errore ${r.status}`), r.status)
    return d
  }
  return {
    previewUrl: '/cms-preview',
    load: () => call('doc'), rev: () => call('rev'), history: () => call('history'), version: id => call(`version?id=${encodeURIComponent(id)}`),
    ops: (ops, baseRev) => call('ops', { ops, baseRev }),
    here: p => call('here', p), bye: tab => { void fetch(`${base}/here`, { method: 'POST', keepalive: true, headers: { 'x-cms': '1', 'Content-Type': 'application/json' }, body: JSON.stringify({ tab, bye: true }) }).catch(() => {}) },
    alt: (items, signal) => call('alt', { items }, signal),
    translate: (locale, keys, review, signal) => call('translate', { locale, keys, review }, signal),
    // la conversazione riparte leggera a ogni richiesta: solo le parole, non le letture vecchie, che non valgono più
    async assist({ turns, exec, signal }) {
      const l: { role: 'user' | 'assistant'; content: any[] }[] = []
      for (const t of turns) { const role = t.who === 'you' ? 'user' as const : 'assistant' as const, c = { type: 'text', text: t.text }; if (l.at(-1)?.role === role) l.at(-1)!.content.push(c); else if (l.length || role === 'user') l.push({ role, content: [c] }) }
      for (let n = 0; n < 40; n++) {
        const r = await call('assist', { messages: l }, signal), words = r.content.filter((c: any) => c.type === 'text').map((c: any) => c.text).join('\n'); if (r.done) return words
        const out: any[] = []; for (const c of r.content) if (c.type === 'tool_use') out.push({ type: 'tool_result', tool_use_id: c.id, ...await exec(c.name, c.input) })
        l.push({ role: 'assistant', content: r.content }, { role: 'user', content: out })
      }
      throw new Error('Mi sono fermato dopo 40 passi. Dimmi se devo continuare.')
    },
    publish: (o = {}) => call('publish', o), online: () => call('online'), mine: on => call('mine', { on }), stats: (days, dev) => call(`stats?days=${days}&device=${dev}`), statsMap: (days, dev, page) => call(`stats-map?days=${days}&device=${dev}&page=${encodeURIComponent(page)}`), plans: () => call('plans'), unplan: id => call('unplan', { id }), backupDone: () => call('backup-done', {}),
    porte: () => call('login-porte', {}), google: () => call('login-google', {}), forgot: email => call('login-forgot', { email }), reset: (code, password) => call('login-reset', { code, password }), restore: id => call('restore', { id }),
    login: (email, password) => call('login', { email, password }), code: (ticket, code) => call('login-code', { ticket, code }),
    account: (action, data) => call('account', { action, ...data }), users: () => call('users'), links: () => call('links'), enter: code => call('login-link', { code }), passkey: f => call(f ? 'login-passkey' : 'login-passkey-start', f ?? {}), log: () => call('log').then((l: { at: string; who: string; what: string }[]) => l.map(e => ({ ...e, what: tr(e.what), cosa: e.what }))), logout: () => call('logout', {}),
    async upload(f, onProgress) {
      const big = /\.(webm|mp4|pdf|gif|jpe?g|png|webp|avif)$/i.test(f.name), type: Asset['type'] = /\.(webm|mp4)$/i.test(f.name) ? 'video' : /\.pdf$/i.test(f.name) ? 'file' : 'image'
      // un hosting può rifiutare le richieste grandi: oltre i 4 MB si va diretti nello storage, o a pezzi
      if (big && (type === 'video' || f.size > 4e6)) {
        const { direct, parts } = await call('upload-url', { name: f.name })
        if (parts) {
          const tags: string[] = [], n = Math.max(1, Math.ceil(f.size / parts.size))
          for (let i = 0; i < n; i++) {
            const body = f.slice(i * parts.size, (i + 1) * parts.size), q = new URLSearchParams({ name: parts.name, id: parts.id, n: String(i + 1) })
            // la rete può cadere a metà di un video: ogni pezzo si ritenta da solo
            for (let t = 0; ; t++) { const r = await fetch(`${base}/upload-part?${q}`, { method: 'POST', headers: { 'x-cms': '1', 'Content-Type': 'application/octet-stream' }, body }).catch(() => null); if (r?.ok) { tags.push((await r.json()).tag); break } if (t >= 2) throw new Error('caricamento interrotto, riprova.'); await new Promise(x => setTimeout(x, 800 * (t + 1))) }
            onProgress?.((i + 1) / n)
          }
          const d = await call('upload-done', { name: parts.name, id: parts.id, tags })
          return { id: '', name: f.name, url: d.url, type, size: d.size }
        }
        if (direct) {
          await new Promise<void>((ok, no) => { const x = new XMLHttpRequest(); x.open('PUT', direct.put); x.setRequestHeader('Content-Type', direct.type); x.setRequestHeader('cache-control', 'max-age=31536000'); x.upload.onprogress = e => onProgress?.(e.loaded / e.total); x.onload = () => x.status < 300 ? ok() : no(new HttpError(`Lo storage ha rifiutato il file (${x.status}).`, x.status)); x.onerror = () => no(new Error('connessione interrotta.')); x.send(f) })
          return { id: '', name: f.name, url: direct.url, type, size: f.size }
        }
      }
      const d = new FormData(); d.append('file', f); return call('upload', d)
    },
  }
}
