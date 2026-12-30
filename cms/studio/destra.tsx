import { useEffect, useSyncExternalStore, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { ArrowLeft, X } from 'lucide-react'
import { studio, useStudio } from './state.ts'

/** La regola di tutti i pannelli: a sinistra si sceglie, a destra si lavora su ciò che si è scelto.
 * Il pannello disegna anche il suo dettaglio, dentro <Destra>: lo stato resta in un posto solo e la colonna è sempre la stessa. */
let posto: HTMLElement | null = null
const subs = new Set<() => void>(), sub = (f: () => void) => { subs.add(f); return () => { subs.delete(f) } }
export const postoDestra = (el: HTMLElement | null) => { if (el !== posto) { posto = el; subs.forEach(f => f()) } }
export const usePosto = () => useSyncExternalStore(sub, () => posto)

export function Destra({ id, titolo, sotto, chiudi, indietro, children }: { /** cambia scelta, riparte da capo */ id: string; titolo: ReactNode; sotto?: ReactNode; chiudi?: () => void; /** si torna all'elenco da cui si è partiti, che sta anche lui a destra */ indietro?: [nome: string, fai: () => void]; children: ReactNode }) {
  const el = usePosto(), { scelta, panel } = useStudio()
  // la voce scelta non c'è più (annullata, tolta da un altro): la destra torna alla pagina invece di restare vuota
  useEffect(() => () => { setTimeout(() => { if (scelta !== null && studio.s.scelta === scelta && studio.s.panel === panel && posto && !posto.childElementCount) studio.scegli(null) }) }, [scelta, panel])
  return el && createPortal(<><header className="sel-h">{indietro && <button className="ic" aria-label={`Torna a ${indietro[0]}`} title={`Torna a ${indietro[0]}`} onClick={indietro[1]}><ArrowLeft size={15} /></button>}<strong>{titolo}</strong>{sotto && <small>{sotto}</small>}{chiudi && <button className="ic" aria-label="Chiudi il dettaglio" title="Chiudi" onClick={chiudi}><X size={14} /></button>}</header><div className="scroll" key={id}>{children}</div></>, el)
}
/** Una riga dell'elenco di sinistra. */
export function Riga({ id, icona, nome, sotto, fine, onClick, ...p }: { id: string; icona?: ReactNode; nome: ReactNode; sotto?: ReactNode; /** a destra della riga: un'etichetta, un interruttore */ fine?: ReactNode; onClick?: () => void } & Record<string, unknown>) {
  const { scelta, sel } = useStudio()
  return <div className="line" aria-current={(scelta === id && !sel) || undefined}><button className="grow" {...p} onClick={onClick ?? (() => studio.scegli(id))}>{icona}<span>{nome}{sotto && <small>{sotto}</small>}</span></button>{fine}</div>
}
