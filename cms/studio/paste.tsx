import { minuscolo } from '../core/lingua.ts'
import { useMemo, useState } from 'react'
import { parseList } from '../core/paste.ts'
import { Check } from './fields.tsx'

/** Un elenco copiato da un documento, un foglio o una chat diventa voci. Prima di aggiungere si vede come è stato capito. */
export function PasteBox({ labels, places, onAdd, close }: { labels: string[]; places?: boolean; onAdd: (rows: string[][], where: 'sotto' | 'accanto', first: boolean) => void; close: () => void }) {
  const [t, setT] = useState(''), [where, setWhere] = useState<'sotto' | 'accanto'>('sotto'), [first, setFirst] = useState(false), rows = useMemo(() => parseList(t, labels.length), [t, labels.length]), n = rows.length
  return <div className="paste"><label><span className="lab">Incolla qui l'elenco</span><textarea autoFocus rows={5} value={t} onChange={e => setT(e.target.value)} placeholder={labels.length > 1 ? `${labels[0]}: ${minuscolo(labels[1])}\n${labels[0]}: ${minuscolo(labels[1])}` : 'Una voce per riga'} /></label>
    {n ? <div className="paste-p"><table><thead><tr>{labels.map((l, i) => <th key={i}>{l}</th>)}</tr></thead><tbody>{rows.slice(0, 4).map((r, i) => <tr key={i}>{labels.map((_, k) => <td key={k}>{r[k] || '–'}</td>)}</tr>)}</tbody></table>{n > 4 && <p className="help">E {n === 5 ? 'un\'altra' : `altre ${n - 4}`}.</p>}</div>
      : <p className="help">Una voce per riga{labels.length > 1 ? ', con titolo e testo divisi da due punti o trattino' : ''}. Vanno bene anche le celle di un foglio di calcolo{labels.length > 1 ? ' o i blocchi separati da una riga vuota' : ''}.</p>}
    {places && <><div className="seg" role="group" aria-label="Dove aggiungerle">{(['sotto', 'accanto'] as const).map(w => <button key={w} aria-pressed={where === w} onClick={() => setWhere(w)}>{w === 'sotto' ? 'Sotto' : 'Accanto'}</button>)}</div><Check label="La prima riga riempie questa voce" value={first} onChange={setFirst} /></>}
    <div className="btns"><button className="btn" onClick={close}>Annulla</button><button className="btn pri" disabled={!n} onClick={() => { onAdd(rows, where, first); close() }}>{n ? `Aggiungi ${n - (places && first ? 1 : 0) || ''} ${n - (places && first ? 1 : 0) === 1 ? 'voce' : n - (places && first ? 1 : 0) ? 'voci' : ''}`.trim() : 'Aggiungi'}</button></div></div>
}
