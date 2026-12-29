import { useEffect, useRef, useState } from 'react'
import { ArrowUp, Check as Tick, SplitSquareHorizontal, Square, Undo2 } from 'lucide-react'
import { find } from '../core/ops.ts'
import { picsIn } from '../core/entries.ts'
import { askAssistant, canUndoAssist, newChat, stopAssist, undoAssist } from './assist.ts'
import { studio, useStudio, type Did } from './state.ts'

/** Chiedi in parole tue: l'assistente usa gli stessi comandi dello studio, sulla bozza. */
export function Assistant() {
  const { chat, ai, doc, schema, view, sel, compare } = useStudio(), [t, setT] = useState(''), end = useRef<HTMLDivElement>(null), box = useRef<HTMLTextAreaElement>(null)
  useEffect(() => { end.current?.scrollIntoView({ block: 'end' }) }, [chat.log, chat.now])
  if (!ai || !studio.api.assist) return <div className="sec"><p>Puoi chiedere le modifiche in parole tue, in due modi.</p><h3>Qui nello studio</h3><p className="help">Metti la tua chiave in CMS_AI_KEY, tra le variabili del sito. Resta sul server e paghi solo quello che usi.</p><h3>Da Claude Code</h3><p className="help">Il progetto ha già il server MCP: apri Claude Code nella cartella del sito e chiedi. Non serve nessuna chiave in più.</p></div>
  const root = studio.root(), node = sel && find(doc!, sel)?.node, pics = root ? picsIn(doc!, schema, root) : []
  const ideas = [node && node !== root ? `Aggiungi un'altra voce come questa: ` : 'Aggiungi tre domande frequenti in fondo alla pagina, con risposte da completare', view.kind === 'page' && pics.some(p => p.src) ? 'Duplica questa pagina per un nuovo progetto, senza foto' : 'Accorcia i testi di questa pagina senza cambiarne il senso', 'Controlla la SEO e scrivi titoli e descrizioni che mancano']
  const send = () => { if (!t.trim() || chat.busy) return; askAssistant(t); setT('') }
  const go = (d: Did) => { if (d.page && doc!.pages.some(p => p.id === d.page)) return studio.open({ kind: 'page', id: d.page }); const h = d.id && find(doc!, d.id); if (h) h.owner.id === view.id ? studio.select(h.node.id, true) : studio.open(h.owner, h.node.id) }
  return <div className="as">
    <div className="as-l" role="log" aria-label="Conversazione">
      {!chat.log.length && <div className="as-0"><p>Scrivi cosa vuoi cambiare. Lavora sulla bozza: non pubblica nulla e si annulla con un clic.</p>{ideas.map(x => <button key={x} onClick={() => { setT(x); box.current?.focus() }}>{x.trim().replace(/:$/, '')}</button>)}</div>}
      {chat.log.map((m, i) => <div key={i} className="as-m" data-who={m.who} data-bad={m.bad || undefined}>
        {!!m.did?.length && <ul>{m.did.map((d, j) => <li key={j}><button onClick={() => go(d)} disabled={!d.id && !d.page}><Tick size={13} />{d.say}{d.n > 1 && <small>{d.n} volte</small>}</button></li>)}</ul>}
        {m.text && <p>{m.text}</p>}{chat.busy && i === chat.log.length - 1 && <p className="as-w" role="status">{chat.now}…</p>}
      </div>)}
      {canUndoAssist() && <div className="btns"><button className="btn" onClick={undoAssist}><Undo2 size={13} />Annulla tutto</button><button className="btn" disabled={!!compare} onClick={() => studio.compare()}><SplitSquareHorizontal size={13} />Confronta</button></div>}
      <div ref={end} />
    </div>
    <form className="as-f" onSubmit={e => { e.preventDefault(); send() }}><div className="as-b" onPointerDown={e => { if (e.target === e.currentTarget) { e.preventDefault(); box.current?.focus() } }}>
      <textarea ref={box} rows={2} aria-label="Cosa vuoi cambiare" placeholder={node && node !== root ? `Cambia ${studio.label(node)}…` : 'Cosa vuoi cambiare?'} value={t} onChange={e => setT(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send() } }} />
      <div className="as-s">{chat.log.length > 0 && !chat.busy && <button type="button" className="mini" onClick={newChat}>Ricomincia</button>}<span />{chat.busy ? <button type="button" className="as-go" aria-label="Ferma" title="Ferma" onClick={stopAssist}><Square size={11} fill="currentColor" /></button> : <button className="as-go" aria-label="Invia" title="Invia (Invio)" disabled={!t.trim()}><ArrowUp size={16} /></button>}</div></div>
    </form>
  </div>
}
