import type { Ask } from '../core/translate.ts'
import { ASSISTANT, ASSISTANT_TOOLS } from '../core/agent.ts'
import type { Guarda } from '../core/images.ts'
import { AuthError } from './auth.ts'

/** Il modello che traduce e che fa da assistente. La chiave resta sul server e non arriva mai al browser.
 *  Senza CMS_AI_URL si usa Claude; con CMS_AI_URL, qualunque servizio compatibile con /chat/completions. */
export const aiReady = () => !!process.env.CMS_AI_KEY
export const aiModel = () => process.env.CMS_AI_MODEL || (process.env.CMS_AI_URL ? '' : 'claude-sonnet-5-6')
const SCHEMA = { type: 'object', properties: { items: { type: 'array', items: { type: 'object', properties: { id: { type: 'integer' }, text: { type: 'string' } }, required: ['id', 'text'], additionalProperties: false } } }, required: ['items'], additionalProperties: false }

async function call(claude: () => object, other: () => object, ms: number): Promise<any> {
  const key = process.env.CMS_AI_KEY, base = process.env.CMS_AI_URL?.replace(/\/+$/, ''), model = aiModel()
  if (!key) throw new AuthError('Per usare l\'AI da qui serve CMS_AI_KEY. In alternativa lavora da Claude Code.', 409)
  // in chiaro solo verso un modello che gira su questo computer
  if (base && !/^https:\/\/|^http:\/\/(localhost|127\.0\.0\.1)[:/]/.test(base)) throw new AuthError('CMS_AI_URL deve iniziare con https://', 500)
  if (!model) throw new AuthError('Con CMS_AI_URL serve anche CMS_AI_MODEL.', 500)
  const r = await fetch(base ? `${base}/chat/completions` : 'https://api.anthropic.com/v1/messages', {
    method: 'POST', redirect: 'error', signal: AbortSignal.timeout(ms),
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}`, ...(base ? {} : { 'anthropic-version': '2026-10-21' }) },
    body: JSON.stringify({ model, ...(base ? other() : claude()) }),
  }).catch((e: Error) => { throw new AuthError(e.name === 'TimeoutError' ? 'Il modello non ha risposto in tempo. Riprova.' : 'Non riesco a raggiungere il servizio AI.', 502) })
  const d = await r.json().catch(() => null) as any
  // il messaggio del fornitore resta nel log: potrebbe contenere dettagli dell'account
  if (!r.ok) { console.error('[cms] ai', r.status, d?.error?.type ?? d?.error?.code ?? ''); throw new AuthError({ 401: 'La chiave in CMS_AI_KEY non è valida.', 403: 'La chiave in CMS_AI_KEY non ha i permessi necessari.', 404: `Il modello ${model} non esiste o non è disponibile per questa chiave.`, 429: 'Il servizio AI ha raggiunto il limite di richieste. Aspetta un minuto.', 529: 'Il servizio AI è sovraccarico. Riprova tra poco.' }[r.status] ?? 'Il servizio AI ha risposto con un errore. Il dettaglio è nel log.', 502) }
  return d
}
const TOO_LONG = ['max_tokens', 'length', 'model_context_window_exceeded']

export const ask: Ask = async (system, user) => {
  const d = await call(() => ({ max_tokens: 16_000, system, messages: [{ role: 'user', content: user }], output_config: { format: { type: 'json_schema', schema: SCHEMA } } }), () => ({ messages: [{ role: 'system', content: system }, { role: 'user', content: user }] }), 90_000)
  return answer(d, 'Il modello non ha tradotto questo testo.', 502)
}
/** Il testo della risposta, o il motivo per cui non c'è. */
function answer(d: any, refused: string, status: number): string {
  const base = !!process.env.CMS_AI_URL, stop = base ? d?.choices?.[0]?.finish_reason : d?.stop_reason
  if (TOO_LONG.includes(stop)) throw new AuthError('Il testo è troppo lungo per una sola richiesta.', status)
  if (['refusal', 'schema_enforcement_failed', 'content_filter'].includes(stop)) throw new AuthError(refused, status)
  const text = base ? d?.choices?.[0]?.message?.content : d?.content?.filter((c: any) => c.type === 'text').map((c: any) => c.text).join('')
  if (typeof text !== 'string' || !text) throw new AuthError('Il modello ha risposto senza testo.', 502)
  return text
}
/** Guarda le foto e risponde. Serve un modello che legge le immagini. */
export const look: Guarda = async (system, l) => answer(await call(
  () => ({ max_tokens: 16_000, system, messages: [{ role: 'user', content: l.flatMap(x => [{ type: 'text', text: x.testo }, { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: x.data } }]) }], output_config: { format: { type: 'json_schema', schema: SCHEMA } } }),
  () => ({ messages: [{ role: 'system', content: `${system}\nAnswer only with JSON: {"items":[{"id":1,"text":"..."}]}` }, { role: 'user', content: l.flatMap(x => [{ type: 'text', text: x.testo }, { type: 'image_url', image_url: { url: `data:image/jpeg;base64,${x.data}` } }]) }], response_format: { type: 'json_schema', json_schema: { name: 'alt', strict: true, schema: SCHEMA } } }), 90_000), 'Il modello non ha descritto questa immagine.', 422)

/* ---------- L'assistente: un passo alla volta. Il ciclo sta nello studio, che esegue gli strumenti sulla bozza ---------- */
export interface Msg { role: 'user' | 'assistant'; content: any[] }
export interface Turn { content: any[]; done: boolean }
const KINDS = { user: ['text', 'tool_result'], assistant: ['text', 'tool_use', 'thinking', 'redacted_thinking'] }
/** Dal browser arriva la conversazione: si accetta solo la forma attesa, il resto non parte. */
export function okMessages(l: unknown): l is Msg[] {
  return Array.isArray(l) && l.length > 0 && l.length <= 120 && l.at(-1)?.role === 'user' && l.every((m, i) => m && m.role === (i % 2 ? 'assistant' : 'user') && Array.isArray(m.content) && m.content.length > 0 && m.content.length <= 60 && m.content.every((c: any) => KINDS[m.role as 'user'].includes(c?.type)
    && (c.type !== 'text' || typeof c.text === 'string') && (c.type !== 'tool_result' || (typeof c.tool_use_id === 'string' && typeof c.content === 'string')) && (c.type !== 'tool_use' || (typeof c.id === 'string' && ['read', 'do'].includes(c.name)))))
}
export async function assist(messages: Msg[]): Promise<Turn> {
  const cache = { cache_control: { type: 'ephemeral' } }
  const d = await call(
    // istruzioni e conversazione restano in cache: dal secondo passo costano una frazione
    () => ({ max_tokens: 16_000, system: [{ type: 'text', text: ASSISTANT, ...cache }], tools: ASSISTANT_TOOLS, messages: messages.map((m, i) => i < messages.length - 1 ? m : { ...m, content: m.content.map((c, j) => j < m.content.length - 1 ? c : { ...c, ...cache }) }) }),
    () => ({ messages: [{ role: 'system', content: ASSISTANT }, ...messages.flatMap(m => m.role === 'user' ? [...m.content.filter(c => c.type === 'tool_result').map(c => ({ role: 'tool', tool_call_id: c.tool_use_id, content: c.content })), ...m.content.filter(c => c.type === 'text').map(c => ({ role: 'user', content: c.text }))]
      : [{ role: 'assistant', content: m.content.filter(c => c.type === 'text').map(c => c.text).join('\n') || null, ...(m.content.some(c => c.type === 'tool_use') ? { tool_calls: m.content.filter(c => c.type === 'tool_use').map(c => ({ id: c.id, type: 'function', function: { name: c.name, arguments: JSON.stringify(c.input ?? {}) } })) } : {}) }])], tools: ASSISTANT_TOOLS.map(t => ({ type: 'function', function: { name: t.name, description: t.description, parameters: t.input_schema } })) }),
    170_000)
  const base = !!process.env.CMS_AI_URL, m = d?.choices?.[0]?.message, stop = base ? d?.choices?.[0]?.finish_reason : d?.stop_reason
  if (TOO_LONG.includes(stop)) throw new AuthError('La richiesta è troppo grande per una volta sola. Dividila in parti, o inizia una nuova conversazione.', 502)
  if (['refusal', 'content_filter'].includes(stop)) throw new AuthError('Il modello non ha accettato questa richiesta.', 502)
  const parse = (s: string) => { try { return JSON.parse(s || '{}') } catch { return { errore: 'argomenti non validi' } } }
  const content = base ? [...(m?.content ? [{ type: 'text', text: String(m.content) }] : []), ...(m?.tool_calls ?? []).map((t: any) => ({ type: 'tool_use', id: t.id, name: t.function?.name, input: parse(t.function?.arguments) }))] : d?.content
  if (!Array.isArray(content) || !content.length) throw new AuthError('Il modello ha risposto senza testo.', 502)
  return { content, done: !content.some(c => c.type === 'tool_use') }
}
