import { ASSISTANT, Draft, runSteps, toolOf, use, type Step } from '../core/agent.ts'
import { report } from '../core/report.ts'
import { digest } from '../core/stats.ts'
import { guard } from '../core/guard.ts'
import { find } from '../core/ops.ts'
import type { CmsDoc } from '../core/types.ts'
import { NO_CHAT, studio, type Chat, type Did, type Turn } from './state.ts'

const MAX = 30_000, cut = (v: unknown) => { const t = typeof v === 'string' ? v : JSON.stringify(v) ?? 'fatto'; return t.length > MAX ? `${t.slice(0, MAX)}\n… (tagliato: chiedi una parte più piccola, per esempio get_element)` : t }
let stopper: AbortController | null = null
export const stopAssist = () => stopper?.abort()
const set = (p: Partial<Chat>) => studio.set({ chat: { ...studio.s.chat, ...p } })
export const newChat = () => { stopAssist(); studio.set({ chat: NO_CHAT }) }

/** Dove sta guardando chi scrive: "questa sezione" deve voler dire qualcosa. */
function around(doc: CmsDoc) {
  const { view, sel, inner, path, device } = studio.s, p = view.kind === 'page' ? doc.pages.find(x => x.id === view.id) : doc.components.find(x => x.id === view.id), n = sel ? find(doc, sel)?.node : null
  return `[Contesto, scritto dallo studio: è aperta ${view.kind === 'page' ? 'la pagina' : 'il componente'} "${p && ('title' in p ? p.title : p.name)}" (id ${view.id})${n ? `. Elemento scelto: ${studio.label(n)}, id ${n.id}${inner ? `, inner ${inner}` : ''}${path ? `, campo ${path}` : ''}` : '. Nessun elemento scelto'}${device === 'base' ? '' : `. Vista ${device}`}.]`
}

export async function askAssistant(text: string) {
  const { chat, doc } = studio.s, api = studio.api.assist; if (!text.trim() || chat.busy || !api || !doc) return
  const stop = stopper = new AbortController(), key = `!ai${Date.now()}`, turns = [...chat.log, { who: 'you' as const, text: text.trim() }], did: Did[] = []
  const show = (now = '') => set({ now, log: [...turns, { who: 'ai', text: '', did: [...did] }] })
  set({ busy: true }); show('Leggo la richiesta')
  /** Esegue uno strumento sulla bozza. Un errore torna al modello, che si corregge da solo. */
  const exec = async (name: string, input: any): Promise<{ content: string; is_error?: boolean }> => {
    try {
      if (stop.signal.aborted) throw new Error('Fermato dalla persona.')
      const before = studio.s.doc!, d = new Draft(before, studio.s.schema)
      if (name === 'read') { if (input?.tool === 'audit') { show('Controlla il sito'); return { content: cut(report(before, studio.s.schema)) } } if (input?.tool === 'get_stats') { show('Legge le statistiche'); const i = input.input ?? {}, r = await studio.api.stats?.([1, 7, 30, 90, 365].includes(i.days) ? i.days : 30, ['d', 't', 'm'].includes(i.device) ? i.device : ''); if (!r) throw new Error('Qui le statistiche non ci sono.'); return { content: cut(digest(before, studio.s.schema, r)) } } const t = toolOf(input?.tool); if (!t.read) throw new Error(`${t.name} modifica: usa do.`); show(t.say); return { content: cut(use(t.name, input.input, d)) } }
      if (name !== 'do') throw new Error('Ci sono solo read e do.')
      const steps = input?.steps as Step[], out = runSteps(steps, d), no = guard(before, d.doc, 'ai') ?? (studio.s.lock ? guard(before, d.doc, 'content') : null); if (no) throw new Error(no)
      if (d.ops.length) { if (!studio.run(d.ops, key)) throw new Error('La modifica non è stata accettata.'); set({ mark: studio.s.undo.at(-1) }) }
      steps.forEach((s, i) => {
        const t = toolOf(s.tool), r = out[i] as any; if (t.read) return
        const last = did.at(-1), id = r?.radice || s.tool.endsWith('_page') ? undefined : r?.id ?? s.input?.id ?? s.input?.b?.id, page = s.tool.endsWith('_page') && typeof r?.id === 'string' ? r.id : undefined
        if (last?.say === t.say && !page) { last.n++; last.id = id ?? last.id } else did.push({ say: t.say, n: 1, ...(typeof id === 'string' && !id.startsWith('$') ? { id } : {}), ...(page ? { page } : {}) })
      })
      const seen = did.at(-1)?.id, root = studio.root(); if (seen && root && find(studio.s.doc!, seen)?.owner.id === studio.s.view.id) setTimeout(() => studio.post({ t: 'scroll', id: seen }), 120)
      show('Continua'); return { content: cut(out) }
    } catch (e) { return { content: (e as Error).message, is_error: true } }
  }
  let end: Turn
  try {
    const l = turns.filter(t => t.text).slice(-12), said = await api({ system: ASSISTANT, turns: l.map((t, i) => i === l.length - 1 ? { ...t, text: `${t.text}\n\n${around(doc)}` } : t), exec, signal: stop.signal })
    end = { who: 'ai', text: said.trim() || (did.length ? 'Fatto.' : 'Non ho cambiato nulla.'), did }
  } catch (e) { end = { who: 'ai', did, ...(stop.signal.aborted ? { text: did.length ? 'Fermato. Quello che vedi qui sopra è già in bozza.' : 'Fermato.' } : { text: `${(e as Error).message}${did.length ? ' Quello che vedi qui sopra è già in bozza.' : ''}`, bad: true }) } }
  if (stopper === stop) { stopper = null; studio.set({ chat: { ...studio.s.chat, busy: false, now: '', log: [...turns, end] } }) }
}
/** Toglie tutto quello che ha fatto l'ultima richiesta. */
export const canUndoAssist = () => { const { chat, undo } = studio.s; return !chat.busy && !!chat.mark && undo.at(-1) === chat.mark }
export const undoAssist = () => { if (canUndoAssist()) { studio.undo(); set({ mark: null }) } }
