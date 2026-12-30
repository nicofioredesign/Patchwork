import { useEffect, useState } from 'react'
import { Bot, Copy, Unplug } from 'lucide-react'
import { copy } from './common.ts'
import { studio, useStudio } from './state.ts'

const when = (t: number) => new Date(t).toLocaleString('it-IT', { dateStyle: 'medium', timeStyle: 'short' })
const CHI = ['ChatGPT', 'Claude', 'Claude Code', 'Codex', 'Gemini CLI', 'Cursor', 'VS Code', 'Altri'] as const
/** Come si collega ognuno. Il resto lo fa l'accesso: si apre lo studio e si conferma. */
function passi(chi: typeof CHI[number], url: string): { passi: string[]; codice?: string } {
  const j = (v: object) => JSON.stringify(v, null, 2)
  switch (chi) {
    case 'ChatGPT': return { passi: ['Apri chatgpt.com/plugins e premi il pulsante +, poi "Add custom MCP server".', 'Scrivi un nome, incolla l\'indirizzo qui sopra e scegli OAuth.', 'Conferma, installa il plugin e accetta il collegamento quando si apre lo studio.'] }
    case 'Claude': return { passi: ['Su claude.ai apri Impostazioni, Connettori.', 'Aggiungi un connettore personalizzato e incolla l\'indirizzo qui sopra.', 'Premi Collega e accetta quando si apre lo studio.'] }
    case 'Claude Code': return { passi: ['Lancia il comando, poi scrivi /mcp e scegli cms per entrare.'], codice: `claude mcp add --transport http cms ${url}` }
    case 'Codex': return { passi: ['Lancia i due comandi: il secondo apre lo studio per il consenso.'], codice: `codex mcp add cms --url ${url}\ncodex mcp login cms` }
    case 'Gemini CLI': return { passi: ['Lancia il comando, poi scrivi /mcp auth cms.'], codice: `gemini mcp add --transport http cms ${url}` }
    case 'Cursor': return { passi: ['Aggiungi questo a ~/.cursor/mcp.json, poi premi Connect nelle impostazioni MCP.'], codice: j({ mcpServers: { cms: { url } } }) }
    case 'VS Code': return { passi: ['Aggiungi questo a .vscode/mcp.json, poi avvia il server da lì.'], codice: j({ servers: { cms: { type: 'http', url } } }) }
    default: return { passi: ['Va bene qualunque programma che parla MCP via HTTP: basta l\'indirizzo, l\'accesso si trova da solo.', 'Se il programma accetta solo una chiave fissa, usa CMS_TOKEN come Bearer. Vale per tutto il sito e non per una persona.'] }
  }
}
/** Collega un assistente AI e vede quelli collegati. */
export function Assistenti() {
  const { me, access, hosting } = useStudio(), url = `${location.origin}/api/cms/mcp`, [chi, setChi] = useState<typeof CHI[number]>('ChatGPT'), p = passi(chi, url), [via, setVia] = useState(''), apps = me?.apps ?? []
  const qui = /^(localhost|127\.0\.0\.1|\[::1\])$|\.localhost$/.test(location.hostname), web = chi === 'ChatGPT' || chi === 'Claude'
  if (studio.api.demo) return <div className="sec"><p className="help">Nel sito vero da qui colleghi ChatGPT, Claude e gli altri assistenti.</p></div>
  return <>
    {apps.length > 0 && <div className="people"><h4>Collegati</h4>{apps.map(a => <div className="person" key={a.id}><i className="face" aria-hidden="true"><Bot size={14} /></i><div className="grow2"><strong>{a.name}</strong><small>{a.to}</small><small>Ultimo uso {when(a.last)}</small></div><button className="btn" disabled={via === a.id} onClick={async () => { setVia(a.id); try { await studio.api.account!('app-remove', { id: a.id }); await studio.load(); studio.toast(`${a.name} è scollegato.`) } catch (e: any) { studio.toast(e.message, true) } setVia('') }}><Unplug size={13} />Scollega</button></div>)}</div>}
    <div className="sec form"><h3>Collega un assistente</h3><p className="help">Lavora in bozza sul sito, con i tuoi permessi e mai di più.</p>
      <div><span className="lab">Indirizzo MCP</span><div className="made"><input readOnly aria-label="Indirizzo MCP" value={url} onFocus={e => e.currentTarget.select()} /><button className="btn pri" onClick={() => copy(url)}><Copy size={13} />Copia</button></div></div>
      <div className="chips" role="group" aria-label="Quale assistente">{CHI.map(c => <button type="button" key={c} aria-pressed={c === chi} onClick={() => setChi(c)}>{c}</button>)}</div>
      {qui && web && <p className="warn-t">{chi} non raggiunge questo computer: collegalo dallo studio del sito online.</p>}
      <ol className="steps">{p.passi.map(x => <li key={x}>{x}</li>)}</ol>
      {p.codice && <><pre>{p.codice}</pre><button className="btn" onClick={() => copy(p.codice!)}><Copy size={13} />Copia</button></>}
      {access && <p className="help">Lo studio è dietro Cloudflare Access, che ferma gli assistenti sul web. Dal computer usa CMS_TOKEN e un service token: i passaggi sono in CMS.md.</p>}
      {!me && !access && hosting === 'locale' && <p className="help">In locale, senza password, si collega senza chiedere il consenso. Vale solo per i programmi su questo computer.</p>}</div>
  </>
}

/** Il consenso: chi chiede, dove torna, cosa potrà fare. */
export function Collega({ req, done }: { req: string; done: () => void }) {
  const { role, me } = useStudio(), [chi, setChi] = useState<{ name: string; dove: string; publish: boolean } | null>(null), [err, setErr] = useState(''), [busy, setBusy] = useState(false)
  const esci = () => { history.replaceState(null, '', location.pathname); done() }
  useEffect(() => { studio.api.consenso!(req).then(r => setChi(r as typeof chi), e => setErr(e.message)) }, [req])
  const si = async (ok: boolean) => { setBusy(true); try { const { to } = await studio.api.consenso!(req, ok) as { to: string }; history.replaceState(null, '', location.pathname); location.assign(to) } catch (e: any) { setErr(e.message); setBusy(false) } }
  if (err) return <div className="gate"><h1>Collegamento non riuscito</h1><p className="bad" role="alert">{err}</p><button className="btn" onClick={esci}>Vai allo studio</button></div>
  if (!chi) return <div className="gate"><p>Un momento…</p></div>
  return <div className="gate"><h1>Collegare {chi.name}?</h1><p>Potrà {role === 'view' ? 'leggere la bozza del sito, senza cambiarla' : `leggere e modificare la bozza del sito con i tuoi permessi${me ? `, ${me.name}` : ''}`}. {chi.publish && role !== 'view' && me?.publish ? 'Se glielo chiedi, potrà anche pubblicare.' : 'Non potrà pubblicare.'}</p>
    <p className="help">Dopo il consenso si torna a <strong>{chi.dove}</strong>. Se non lo riconosci, o non hai chiesto tu il collegamento, annulla.</p>
    <div className="btns"><button className="btn" disabled={busy} onClick={() => si(false)}>Annulla</button><button className="btn pri" disabled={busy} onClick={() => si(true)}>Collega</button></div></div>
}
