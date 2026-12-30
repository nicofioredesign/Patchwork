import { useMemo, useState } from 'react'
import { Bot, Check, Eraser, Replace, Search, Square, X } from 'lucide-react'
import { folderList } from '../core/folders.ts'
import { immagini, type Foto, type StatoAlt, type Uso } from '../core/images.ts'
import type { Op } from '../core/ops.ts'
import { AltEdit, useAiAlt } from './alt.tsx'
import { openSettings } from './common.ts'
import { Sel, thumb } from './fields.tsx'
import { studio, useStudio } from './state.ts'

const kb = (n: number) => n > 1e6 ? `${(n / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1e3))} KB`, PESA = 500_000
const STATI: Record<StatoAlt, string> = { manca: 'Manca il testo', ai: 'Da rileggere', ok: 'Con testo', posto: 'Testo in ogni posto', deco: 'Decorativa' }
type Vedi = '' | StatoAlt | 'libere' | 'pesanti'
const FILTRI: [Vedi, string, (f: Foto) => boolean][] = [['', 'Tutte', () => true], ['manca', 'Senza testo', f => f.stato === 'manca'], ['ai', 'Da rileggere', f => f.stato === 'ai'], ['ok', 'Con testo', f => f.stato === 'ok' || f.stato === 'posto'], ['deco', 'Decorative', f => !!f.a.deco], ['libere', 'Non usate', f => !f.usi.length], ['pesanti', 'Pesanti', f => f.a.size > PESA]]

const apri = (u: Uso) => { if (u.voce) studio.openItem(u.voce.collection, u.voce.item); else if (u.view) { studio.set({ view: u.view, sel: null, mode: 'edit', panel: 'tree' }); if (u.nodeId) studio.select(u.nodeId, true) } }
/** Le pagine in cui compare, una volta ciascuna. */
function Dove({ usi }: { usi: Uso[] }) {
  const [tutti, setTutti] = useState(false), l = [...new Map(usi.map(u => [u.dove, u])).values()], q = tutti ? l : l.slice(0, 3)
  if (!l.length) return <p className="help">Nessun campo la usa. Può comparire dal codice.</p>
  return <div className="chips">{q.map(u => u.view || u.voce ? <button key={u.dove} title="Aprila nello studio" onClick={() => apri(u)}>{u.dove}</button> : <span className="chip" key={u.dove}>{u.dove}</span>)}{l.length > q.length && <button onClick={() => setTutti(true)}>e altre {l.length - q.length}</button>}</div>
}
/** Tutte le immagini del sito, con il loro testo alternativo, dove compaiono e quanto pesano. */
export function ImagesPanel() {
  const { doc: d, alt, role, ai } = useStudio(), doc = d!, pronta = useAiAlt(), free = role !== 'view', [vedi, setVedi] = useState<Vedi>(''), [q, setQ] = useState(''), [dir, setDir] = useState(''), [scelte, setScelte] = useState<string[]>([]), [ferme, setFerme] = useState<string[]>([])
  const foto = useMemo(() => immagini(doc), [doc]), dirs = folderList(doc), w = q.trim().toLowerCase(), prova = FILTRI.find(f => f[0] === vedi)![2]
  // chi scrive il testo che mancava non deve vedersi sparire la riga da sotto le dita: esce dal filtro quando lo si cambia
  const list = foto.filter(f => (prova(f) || ferme.includes(f.a.id)) && (!dir || f.a.folder === dir) && (!w || `${f.a.name} ${f.a.alt ?? ''} ${f.usi.map(u => u.dove).join(' ')}`.toLowerCase().includes(w)))
  const va = (v: Vedi) => { setVedi(v); setFerme(v === 'manca' || v === 'ai' ? foto.filter(FILTRI.find(f => f[0] === v)![2]).map(f => f.a.id) : []); setScelte([]) }
  const mancano = foto.filter(f => f.stato === 'manca'), rilette = foto.filter(f => f.stato === 'ai'), prese = scelte.filter(id => foto.some(f => f.a.id === id)), tutte = list.length > 0 && list.every(f => prese.includes(f.a.id)), fatte = foto.length - mancano.length
  const su = (op: (id: string) => Op, say: string) => { if (studio.run(prese.map(op))) { studio.toast(`${prese.length === 1 ? '1 immagine' : `${prese.length} immagini`}: ${say}. ⌘Z per annullare.`); setScelte([]) } }
  const cambia = async (f: Foto, file: File) => { const [a] = await studio.upload([file], f.a.folder); if (!a) return; if (a.type !== 'image') return studio.toast('Serve un\'immagine.', true); if (studio.run([f.a, ...f.misure].map(x => ({ op: 'asset.replace' as const, id: x.id, by: a.id })))) studio.toast(`Sostituita ${f.usi.length === 1 ? 'in un posto' : `in ${f.usi.length} posti`}. Quella di prima resta nei file.`) }
  return <section className="settings stat imgs" data-one aria-label="Immagini"><div className="scroll">
    <div className="coll-h"><h3 className="big">Immagini</h3><div className="stat-f">
      {alt ? <><span className="help" role="status">Scrivo {alt.done} di {alt.total}</span><button className="btn" onClick={() => studio.stopAlt()}><Square size={11} />Ferma</button></>
        : free && pronta && mancano.length > 0 && <button className="btn pri" onClick={() => studio.writeAlt(mancano.map(f => f.a.id))}><Bot size={14} />{mancano.length === 1 ? 'Scrivi il testo che manca' : `Scrivi i ${mancano.length} testi che mancano`}</button>}
      <button className="ic" aria-label="Chiudi" title="Chiudi" onClick={() => studio.set({ panel: 'files' })}><X size={16} /></button></div></div>
    <div className="im-s"><p><strong>{fatte} di {foto.length}</strong> immagini sono descritte{rilette.length ? `, ${rilette.length} ancora da rileggere` : ''}.</p><i role="progressbar" aria-label="Immagini descritte" aria-valuenow={fatte} aria-valuemin={0} aria-valuemax={foto.length}><b style={{ width: `${foto.length ? fatte / foto.length * 100 : 0}%` }} /></i>
      <p className="help">Il testo alternativo descrive la foto a chi non la vede e ai motori di ricerca. Lo scrivi una volta e vale in tutte le pagine in cui compare.</p>
      {free && !ai && <details><summary>Farli scrivere all&apos;AI</summary><p className="help">Qui nello studio: metti la tua chiave in CMS_AI_KEY, tra le variabili del sito. Resta sul server. Da Claude Code, senza chiave: apri il progetto e scrivi /cms-alt.</p><button className="mini" onClick={() => openSettings('ai')}>Impostazioni dell&apos;AI</button></details>}</div>
    <div className="im-f"><div className="chips" role="group" aria-label="Quali immagini vedere">{FILTRI.map(([id, l, ok]) => { const n = foto.filter(ok).length; return (n > 0 || !id || id === vedi) && <button key={id} aria-pressed={vedi === id} onClick={() => va(id)}>{l} <em>{n}</em></button> })}</div>
      <label className="im-q"><Search size={13} /><input type="search" placeholder="Nome, testo o pagina" aria-label="Cerca tra le immagini" value={q} onChange={e => setQ(e.target.value)} /></label>
      {dirs.length > 0 && <Sel label="Cartella" value={dir} onChange={setDir} options={[{ value: '', label: 'Tutte le cartelle' }, ...dirs.map(n => ({ value: n.folder.id, label: `${'\u2003'.repeat(n.depth)}${n.folder.name}` }))]} />}</div>
    {free && list.length > 0 && <div className="im-b"><label className="check"><input type="checkbox" checked={tutte} onChange={() => setScelte(tutte ? [] : list.map(f => f.a.id))} />{prese.length ? prese.length === 1 ? '1 scelta' : `${prese.length} scelte` : 'Scegli tutte'}</label>
      {prese.length > 0 && <>{pronta && <button className="btn" disabled={!!alt} onClick={() => { studio.writeAlt(prese); setScelte([]) }}><Bot size={13} />Scrivi con l&apos;AI</button>}
        {rilette.some(f => prese.includes(f.a.id)) && <button className="btn" onClick={() => su(id => ({ op: 'asset.update', id, ai: false }), 'testo approvato')}><Check size={13} />Vanno bene</button>}
        <button className="btn" onClick={() => su(id => ({ op: 'asset.update', id, deco: true }), 'segnate come decorative')}><Eraser size={13} />Sono decorative</button></>}</div>}
    <ul className="im-l">{list.map(f => { const { a } = f, pesa = a.size > PESA; return <li key={a.id} data-on={prese.includes(a.id) || undefined}>
      {free && <input type="checkbox" aria-label={`Scegli ${a.name}`} checked={prese.includes(a.id)} onChange={() => setScelte(prese.includes(a.id) ? prese.filter(x => x !== a.id) : [...prese, a.id])} />}
      <button className="im-t" title="Dettagli del file" onClick={() => studio.set({ panel: 'files', files: [a.id], inspector: true })}><img src={thumb(a)} alt="" loading="lazy" /></button>
      <div className="im-i"><strong title={a.url}>{a.name}</strong><small>{a.width ? `${a.width} × ${a.height}, ` : ''}<span data-pesa={pesa || undefined}>{kb(a.size)}{pesa ? ', pesante' : ''}</span>{f.misure.length ? `, ${f.misure.length + 1} misure` : ''}</small><Dove usi={f.usi} />
        {free && <label className="mini"><Replace size={12} />Sostituisci<input type="file" accept="image/*" hidden onChange={e => { const x = e.target.files?.[0]; e.target.value = ''; if (x) cambia(f, x) }} /></label>}</div>
      <div className="im-a"><span className="im-v" data-s={f.stato}>{STATI[f.stato]}</span><AltEdit a={a} small />{new Set(f.usi.map(u => u.alt).filter(Boolean)).size > 0 && !a.deco && <p className="help">{(n => n === 1 ? 'Un posto ha un testo suo' : `${n} posti hanno un testo loro`)(f.usi.filter(u => u.alt).length)}: lì vale quello.</p>}</div></li> })}</ul>
    {!list.length && <p className="help im-n">{foto.length ? 'Nessuna immagine con questi filtri.' : 'Ancora nessuna immagine: caricane una da File.'}</p>}
  </div></section>
}
