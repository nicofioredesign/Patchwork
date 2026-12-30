import { useState } from 'react'
import { Bot, Copy, Plus, Unplug } from 'lucide-react'
import { copy } from './common.ts'
import { studio, useStudio } from './state.ts'

const when = (t: number) => new Date(t).toLocaleString('it-IT', { dateStyle: 'medium', timeStyle: 'short' })
const CHI = ['ChatGPT', 'Claude', 'Claude Code', 'Codex', 'Gemini CLI', 'Cursor', 'VS Code', 'Altro'] as const
/** Dove si incolla l'indirizzo. Non c'è altro da fare: nessun accesso da confermare. */
function passi(chi: typeof CHI[number], url: string): { passi: string[]; codice?: string } {
  const j = (v: object) => JSON.stringify(v, null, 2)
  switch (chi) {
    case 'ChatGPT': return { passi: ['Apri chatgpt.com/plugins e premi il pulsante +, poi "Add custom MCP server".', 'Scrivi un nome, incolla l\'indirizzo e come autenticazione scegli "No authentication".'] }
    case 'Claude': return { passi: ['Su claude.ai apri Impostazioni, Connettori.', 'Aggiungi un connettore personalizzato e incolla l\'indirizzo.'] }
    case 'Claude Code': return { passi: ['Lancia questo comando.'], codice: `claude mcp add --transport http cms ${url}` }
    case 'Codex': return { passi: ['Lancia questo comando.'], codice: `codex mcp add cms --url ${url}` }
    case 'Gemini CLI': return { passi: ['Lancia questo comando.'], codice: `gemini mcp add --transport http cms ${url}` }
    case 'Cursor': return { passi: ['Aggiungi questo a ~/.cursor/mcp.json.'], codice: j({ mcpServers: { cms: { url } } }) }
    case 'VS Code': return { passi: ['Aggiungi questo a .vscode/mcp.json, poi avvia il server da lì. Non caricare il file su git: contiene il tuo indirizzo.'], codice: j({ servers: { cms: { type: 'http', url } } }) }
    default: return { passi: ['Va bene qualunque programma che parla MCP via HTTP: incolla l\'indirizzo, senza altro accesso.'] }
  }
}
/** Collega un assistente AI con un indirizzo personale, e vede quelli collegati. */
export function Assistenti() {
  const { me, access, hosting } = useStudio(), [chi, setChi] = useState<typeof CHI[number]>('ChatGPT'), [via, setVia] = useState(''), [fatto, setFatto] = useState<{ id: string; url: string } | null>(null), apps = me?.apps ?? []
  const qui = /^(localhost|127\.0\.0\.1|\[::1\])$|\.localhost$/.test(location.hostname), web = chi === 'ChatGPT' || chi === 'Claude', libero = !me && !access && hosting === 'locale', url = libero ? `${location.origin}/api/cms/mcp` : fatto?.url, p = url ? passi(chi, url) : null
  if (studio.api.demo) return <div className="sec"><p className="help">Nel sito vero da qui colleghi ChatGPT, Claude e gli altri assistenti.</p></div>
  if (access) return <div className="sec form"><h3>Collega un assistente</h3><p className="help">Lo studio è dietro Cloudflare Access, che ferma gli assistenti sul web. Dal computer usa CMS_TOKEN e un service token: i passaggi sono in CMS.md.</p></div>
  const fai = async (id: string, f: () => Promise<void>) => { setVia(id); try { await f() } catch (e: any) { studio.toast(e.message, true) } setVia('') }
  return <>
    {apps.length > 0 && <div className="people"><h4>Collegati</h4>{apps.map(a => <div className="person" key={a.id}><i className="face" aria-hidden="true"><Bot size={14} /></i><div className="grow2"><strong>{a.name}</strong><small>{a.last ? `Ultimo uso ${when(a.last)}` : `Creato ${when(a.at)}, non ancora usato`}</small></div><button className="btn" disabled={via === a.id} onClick={() => fai(a.id, async () => { await studio.api.account!('app-remove', { id: a.id }); if (fatto?.id === a.id) setFatto(null); await studio.load(); studio.toast(`${a.name} è scollegato.`) })}><Unplug size={13} />Scollega</button></div>)}</div>}
    <div className="sec form"><h3>Collega un assistente</h3><p className="help">Lavora in bozza sul sito, con i tuoi permessi e mai di più.</p>
      <div className="chips" role="group" aria-label="Quale assistente">{CHI.map(c => <button type="button" key={c} aria-pressed={c === chi} onClick={() => { setChi(c); setFatto(null) }}>{c}</button>)}</div>
      {qui && web && <p className="help">{chi} non raggiunge questo computer: collegalo dallo studio del sito online.</p>}
      {!p ? <button className="btn pri" disabled={!!via} onClick={() => fai('nuovo', async () => { const r = await studio.api.account!('app-add', { name: chi }); await studio.load(); setFatto(r) })}><Plus size={13} />Crea indirizzo</button> : <>
        <div><span className="lab">Indirizzo MCP</span><div className="made"><input readOnly aria-label="Indirizzo MCP" value={url} onFocus={e => e.currentTarget.select()} /><button className="btn pri" onClick={() => copy(url!)}><Copy size={13} />Copia</button></div></div>
        {!libero && <p className="help">Trattalo come una password: chi lo ha lavora sul sito con i tuoi permessi. Non lo vedrai più, ma puoi crearne un altro.</p>}
        <ol className="steps">{p.passi.map(x => <li key={x}>{x}</li>)}</ol>
        {p.codice && <><pre>{p.codice}</pre><button className="btn" onClick={() => copy(p.codice!)}><Copy size={13} />Copia</button></>}
        {libero && <p className="help">In locale, senza password, vale solo per i programmi su questo computer.</p>}</>}</div>
  </>
}
