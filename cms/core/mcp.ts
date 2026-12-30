// @ts-nocheck
import { check, Draft, pageOf, runSteps, STEPS, toolOf, TOOLS } from './agent.ts'
import { changes } from './publish.ts'

/** Gli strumenti MCP: gli stessi dal computer (mcp/server.mjs) e dall'indirizzo online (/api/cms/mcp). api chiama lo studio con i permessi di chi si è collegato. */
export const ISTRUZIONI = 'Patchwork, il CMS di questo sito: ne gestisce pagine e contenuti. Parti da site_overview, poi get_page per avere gli id. Tutto finisce in bozza: chiama publish solo se la persona lo chiede. Nei testi: **grassetto**, *corsivo*, [link](page:id), [parole]{c=--colore h=--evidenziatore f=--font w=600 z=1.2em u s a=page:id}. Titoli e paragrafi prendono corpo e interlinea dalla scala tipografica: non impostarli sui singoli elementi. Per più modifiche insieme usa batch.'
export const S = (description?: string) => ({ type: 'string', ...(description ? { description } : {}) }), O = (properties: object, ...required: string[]) => ({ type: 'object', properties, required, additionalProperties: false })
const READ = { readOnlyHint: true }, SCRIVE = { readOnlyHint: false, destructiveHint: false, openWorldHint: false }
const text = (v: unknown) => ({ content: [{ type: 'text', text: typeof v === 'string' ? v : JSON.stringify(v ?? 'Fatto.', null, 1) }] })
interface Suo { name: string; about: string; input: any; run: (a: any) => unknown; hints: object }
export function strumenti(api: (path: string, body?: unknown) => Promise<any>, soloLettura = false) {
  const run = ops => api('ops', { ops }), load = async () => (await api('doc')).doc
  let blocks; const schema = async () => blocks ??= await api('schema')
  /** Le modifiche si provano su una copia e si salvano in una volta sola. */
  const draft = async () => { const [d, s] = await Promise.all([load(), schema()]); return new Draft(d, s) }
  const save = async (d, out) => d.ops.length ? { ...await run(d.ops), ...(Array.isArray(out) ? { risultati: out } : out) } : out ?? 'Nulla da cambiare.'
  const local: Suo[] = [], tool = (name, about, input, run, hints = {}) => { local.push({ name, about, input, run, hints: { ...SCRIVE, ...hints } }) }
  tool('batch', 'Più strumenti di modifica in una chiamata, in ordine: o riescono tutti o non cambia nulla, e nello studio si annullano insieme. "$1.id" usa l\'id restituito dal primo passo. Preferiscilo quando le modifiche sono più di una.', O({ steps: STEPS }, 'steps'), async ({ steps }) => { const d = await draft(); return save(d, runSteps(steps, d)) })
  tool('audit', 'Controlla SEO, risposte dirette (AEO), motori con AI (GEO), link rotti, immagini senza testo alternativo e traduzioni mancanti.', O({}), () => api('audit'), READ)
  tool('get_stats', 'Statistiche di visita, già sommate: arrivi, pagine, sezioni raggiunte e tempo, clic, clic a vuoto e ripetuti, moduli, obiettivi, con il periodo precedente. Mai singole visite. Di\' su quante visite ti basi.', O({ days: { type: 'integer', enum: [1, 7, 30, 90, 365], description: 'Predefinito 30' }, device: { type: 'string', enum: ['d', 't', 'm'], description: 'Computer, tablet, telefono. Assente = tutti' } }), ({ days = 30, device = '' }) => api(`stats?days=${days}&device=${device}`), READ)
  tool('list_translations', 'I testi da tradurre in una lingua, a pezzi, con chiave, posizione e testo originale. Senza state dà quelli mancanti o con l\'originale cambiato. Dopo averli salvati richiama per avere i successivi.', O({ locale: S(), state: { type: 'string', enum: ['todo', 'old', 'all'] }, page: S('Id o nome di pagina, componente o voce'), offset: { type: 'integer', description: 'Quanti saltarne, per rileggere con state all' } }, 'locale'), a => api('i18n-list', a), READ)
  tool('save_translations', 'Salva le traduzioni. text deve conservare **grassetto**, [testo](destinazione), [testo]{…}, {segnaposto}, titoletti e immagini dell\'originale; tipo "indirizzo" = solo minuscole senza accenti, numeri e trattini. Quelle sbagliate tornano in "scartate" con il motivo: correggile e salvale di nuovo.', O({ locale: S(), items: { type: 'array', maxItems: 500, items: O({ key: S(), text: S() }, 'key', 'text') } }, 'locale', 'items'), a => api('i18n-save', a))
  tool('list_changes', 'Cosa cambia tra il sito online e la bozza, una riga per parte (pagine, voci, componenti, stile, impostazioni, lingue), e le pubblicazioni programmate.', O({}), async () => { const [d, online, plans] = [await load(), await api('online'), await api('plans')]; return { daPubblicare: changes(online, d).map(c => ({ id: c.id, nome: c.name, tipo: c.kind, stato: c.what })), programmate: plans.map(p => ({ id: p.id, quando: new Date(p.at).toISOString(), cosa: p.names })) } }, READ)
  tool('publish', 'Mette online la bozza, tutta o solo alcune parti, subito o a un orario. Funziona solo se il sito lo permette (CMS_AI_PUBLISH=1) e la persona lo ha chiesto.', O({ only: { type: 'array', minItems: 1, items: S(), description: 'Solo queste parti: gli id di list_changes, oppure titolo o indirizzo di una pagina. Assente = tutto' }, at: S('Data e ora ISO con fuso, es. 2027-01-15T09:00:00+01:00. Assente = subito') }), async ({ only, at }) => {
    const body = {}
    if (only) { const d = await load(), online = await api('online'), list = changes(online, d); body.pick = only.map(x => { if (list.some(c => c.id === x)) return x; const c = list.find(c => c.id === `p:${pageOf(d, x).id}`); if (!c) throw new Error(`"${x}" non ha modifiche da pubblicare.`); return c.id }) }
    if (at) { if (!/T.*(Z|[+-]\d\d:?\d\d)$/.test(at) || Number.isNaN(+new Date(at))) throw new Error('Scrivi data e ora con il fuso, es. 2027-01-15T09:00:00+01:00.'); body.at = +new Date(at) }
    const r = await api('publish', body); return r.plan ? `Programmata per ${new Date(r.at).toISOString()} (id ${r.plan}).` : r.part ? 'Pubblicate solo le parti scelte: il resto è in bozza.' : `Pubblicato, revisione ${r.rev}.`
  }, { destructiveHint: true })
  tool('cancel_scheduled', 'Annulla una pubblicazione programmata. Le modifiche restano in bozza. Vale la stessa regola di publish.', O({ id: S() }, 'id'), async ({ id }) => { await api('unplan', { id }); return 'Annullata.' }, { destructiveHint: true })
  const legge = (h: any) => h.readOnlyHint === true
  return {
    tool, run, load,
    list: () => [...TOOLS.map(t => ({ name: t.name, description: t.about, inputSchema: t.input, annotations: t.read ? READ : { ...SCRIVE, destructiveHint: !!t.destructive } })), ...local.map(t => ({ name: t.name, description: t.about, inputSchema: t.input, annotations: t.hints }))].filter(t => !soloLettura || legge(t.annotations)),
    async call(name: string, a: any = {}) {
      try {
        const own = local.find(t => t.name === name), t = own ?? toolOf(name), e = check(t.input, a); if (e) throw new Error(e)
        if (own) return text(await own.run(a))
        const d = await draft(), out = t.run(a, d); return text(t.read ? out : await save(d, out))
      } catch (e: any) { return { ...text(e.message), isError: true } }
    },
  }
}

/** Le versioni del protocollo che cambiano solo parti che qui non si usano. */
const VERSIONI = ['2025-11-25', '2025-06-18', '2025-03-26', '2024-11-05']
/** Un messaggio JSON-RPC, senza sessione: ogni richiesta basta a sé stessa. null = era una notifica. */
export async function rispondi(m: any, t: ReturnType<typeof strumenti>): Promise<object | null> {
  if (!m || typeof m !== 'object' || m.jsonrpc !== '2.0' || typeof m.method !== 'string') return m?.jsonrpc === '2.0' && !m.method ? null : { jsonrpc: '2.0', id: null, error: { code: -32600, message: 'Richiesta non valida.' } }
  if (m.id === undefined || m.id === null) return null
  const ok = (result: object) => ({ jsonrpc: '2.0', id: m.id, result })
  if (m.method === 'initialize') return ok({ protocolVersion: VERSIONI.includes(m.params?.protocolVersion) ? m.params.protocolVersion : VERSIONI[0], capabilities: { tools: {} }, serverInfo: { name: 'patchwork', title: 'Patchwork', version: '1.0.0' }, instructions: ISTRUZIONI })
  if (m.method === 'ping') return ok({})
  if (m.method === 'tools/list') return ok({ tools: t.list() })
  if (m.method === 'tools/call' && typeof m.params?.name === 'string') return ok(await t.call(m.params.name, m.params.arguments ?? {}))
  return { jsonrpc: '2.0', id: m.id, error: { code: -32601, message: `Metodo sconosciuto: ${String(m.method).slice(0, 80)}` } }
}
