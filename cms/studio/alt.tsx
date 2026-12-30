import { Bot, Check, Eraser } from 'lucide-react'
import type { Asset } from '../core/types.ts'
import { Txt } from './fields.tsx'
import { studio, useStudio } from './state.ts'

/** Chi può chiedere all'AI di guardare le foto. */
export const useAiAlt = () => { const { ai, role, guest } = useStudio(); return !!ai && !!studio.api.alt && role !== 'view' && !guest }
/** Il testo alternativo di un file: scritto a mano, dall'AI, o assente di proposito. */
export function AltEdit({ a, small }: { a: Asset; small?: boolean }) {
  const pronta = useAiAlt(), { alt, role } = useStudio(), put = (p: { alt?: string; deco?: boolean; ai?: boolean }, key = '') => studio.run([{ op: 'asset.update', id: a.id, ...p }], key), ferma = role === 'view'
  if (ferma) return <p className="help">{a.deco ? 'Decorativa, senza testo.' : a.alt || 'Manca il testo alternativo.'}</p>
  return <div className="alt-e">
    {a.deco ? <p className="help">Decorativa: chi usa un lettore di schermo la salta.</p> : <Txt label={`Testo alternativo di ${a.name}`} area placeholder="Descrivi l'immagine per chi non la vede" value={a.alt ?? ''} onChange={v => put({ alt: v }, `alt${a.id}`)} />}
    <div className="btns">
      {a.ai && <button className="mini" data-ok="" onClick={() => put({ ai: false })}><Check size={12} />Va bene così</button>}
      {pronta && <button className="mini" disabled={!!alt} onClick={() => studio.writeAlt([a.id])}><Bot size={12} />{a.alt ? 'Riscrivi con l\'AI' : 'Scrivi con l\'AI'}</button>}
      <button className="mini" onClick={() => put(a.deco ? { deco: false } : { deco: true })}><Eraser size={12} />{a.deco ? 'Ha un significato' : 'È decorativa'}</button>
    </div>
    {!small && a.ai && <p className="help">Scritto dall&apos;AI: rileggilo.</p>}
  </div>
}
/** Dentro un elemento: vale il testo del file, a meno di scriverne uno solo per questo posto. */
export function AltQui({ src, value, onChange }: { src: string; value: string; onChange: (v: string) => void }) {
  const a = useStudio().doc!.assets.find(x => x.url === src)
  if (!a) return <Txt label="Testo alternativo" placeholder="Descrivi l'immagine per chi non la vede" value={value} onChange={onChange} />
  return <div className="alt-q">{value && !a.deco ? <><Txt label="Testo alternativo solo qui" area value={value} onChange={onChange} /><button className="mini" onClick={() => onChange('')}>{a.alt ? 'Usa quello del file' : 'Togli'}</button></> : <><AltEdit a={a} />{a.alt && !a.deco && <button className="mini" onClick={() => onChange(a.alt!)}>Scrivine uno solo per questo posto</button>}</>}</div>
}
