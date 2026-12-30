import { useMemo, useRef, useState } from 'react'
import { ArrowRight, Bot, Check, Eraser, Plus, Search, Square } from 'lucide-react'
import { folderList } from '../core/folders.ts'
import { immagini, type Foto, type StatoAlt } from '../core/images.ts'
import type { Op } from '../core/ops.ts'
import { useAiAlt } from './alt.tsx'
import { openSettings } from './common.ts'
import { Destra } from './destra.tsx'
import { FileDetail, Lavori } from './files.tsx'
import { Sel, thumb } from './fields.tsx'
import { panelOf, Tabs } from './keys.tsx'
import { scrive, studio, useStudio } from './state.ts'

const PESA = 500_000
const STATI: Record<StatoAlt, string> = { manca: 'Manca il testo', ai: 'Da rileggere', ok: 'Con testo', posto: 'Testo in ogni posto', deco: 'Decorativa' }
type Vedi = '' | StatoAlt | 'libere' | 'pesanti'
const FILTRI: [Vedi, string, (f: Foto) => boolean][] = [['', 'Tutte', () => true], ['manca', 'Senza testo', f => f.stato === 'manca'], ['ai', 'Da rileggere', f => f.stato === 'ai'], ['ok', 'Con testo', f => f.stato === 'ok' || f.stato === 'posto'], ['deco', 'Decorative', f => !!f.a.deco], ['libere', 'Non usate', f => !f.usi.length], ['pesanti', 'Pesanti', f => f.a.size > PESA]]
const kb = (n: number) => n > 1e6 ? `${(n / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1e3))} KB`
const scegli = (files: string[]) => studio.set({ files }), apri = (id: string) => studio.scegli(id), via = () => studio.scegli(null)
/** Una tabella sola, larga, accanto alla barra: una riga per immagine. A destra si apre quella cliccata; con le caselle si lavora su più immagini insieme. */
export function ImagesPanel() {
  const { doc: d, alt, role, ai, files = [], scelta } = useStudio(), doc = d!, pronta = useAiAlt(), free = role !== 'view', carico = scrive(studio.s), [vedi, setVedi] = useState<Vedi>(''), [q, setQ] = useState(''), [dir, setDir] = useState(''), [ferme, setFerme] = useState<string[]>([]), [hot, setHot] = useState(false), scegliFile = useRef<HTMLInputElement>(null)
  const foto = useMemo(() => immagini(doc), [doc]), dirs = folderList(doc), w = q.trim().toLowerCase(), prova = FILTRI.find(f => f[0] === vedi)![2]
  // chi scrive il testo che mancava non deve vedersi sparire la riga da sotto le dita: esce dal filtro quando lo si cambia
  const list = foto.filter(f => (prova(f) || ferme.includes(f.a.id)) && (!dir || f.a.folder === dir) && (!w || `${f.a.name} ${f.a.alt ?? ''} ${f.usi.map(u => u.dove).join(' ')}`.toLowerCase().includes(w)))
  const va = (v: Vedi) => { setVedi(v); setFerme(v === 'manca' || v === 'ai' ? foto.filter(FILTRI.find(f => f[0] === v)![2]).map(f => f.a.id) : []) }
  const mancano = foto.filter(f => f.stato === 'manca'), rilette = foto.filter(f => f.stato === 'ai'), prese = files.filter(id => foto.some(f => f.a.id === id)), una = foto.find(f => f.a.id === scelta || f.misure.some(m => m.id === scelta)), tutte = list.length > 0 && list.every(f => prese.includes(f.a.id)), fatte = foto.length - mancano.length
  const at = una ? list.indexOf(una) : -1, dopo = list.slice(at + 1).concat(list.slice(0, Math.max(at, 0))).find(f => f.stato === 'manca' || f.stato === 'ai')
  const su = (op: (id: string) => Op, say: string) => { if (studio.run(prese.map(op))) studio.toast(`${prese.length} immagini: ${say}. ⌘Z per annullare.`) }
  const avanza = <div className="im-s"><p><strong>{fatte} di {foto.length}</strong> immagini sono descritte{rilette.length ? `, ${rilette.length} ancora da rileggere` : ''}.</p><i role="progressbar" aria-label="Immagini descritte" aria-valuenow={fatte} aria-valuemin={0} aria-valuemax={foto.length}><b style={{ width: `${foto.length ? fatte / foto.length * 100 : 0}%` }} /></i></div>
  const scrivendo = alt && <div className="btns"><span className="help" role="status">Scrivo {alt.done} di {alt.total}</span><button className="btn" onClick={() => studio.stopAlt()}><Square size={11} />Ferma</button></div>
  const carica = async (l: File[]) => { const f = l.filter(x => x.type.startsWith('image/')); if (f.length < l.length) studio.toast('Qui vanno solo immagini: il resto caricalo da File.', true); if (f.length) await studio.upload(f, dir || undefined) }
  return <section className="left tavola" aria-label="Immagini" onDragOver={e => { if (carico && e.dataTransfer.types.includes('Files')) { e.preventDefault(); setHot(true) } }} onDragLeave={e => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setHot(false) }} onDrop={e => { if (!carico || !e.dataTransfer.files.length) return; e.preventDefault(); e.stopPropagation(); setHot(false); void carica([...e.dataTransfer.files]) }} data-hot={hot || undefined}>
    <header className="tv-h"><h2>Immagini</h2>{avanza}<span className="push" />
      {scrivendo || <>{free && pronta && mancano.length > 0 && <button className="btn pri" onClick={() => studio.writeAlt(mancano.map(f => f.a.id))}><Bot size={14} />{mancano.length === 1 ? 'Scrivi quello che manca' : `Scrivi i ${mancano.length} che mancano`}</button>}
        {free && (mancano[0] ?? rilette[0]) && <button className="btn" onClick={() => apri((mancano[0] ?? rilette[0]).a.id)}>{mancano.length ? 'Scrivili uno per uno' : 'Rileggili uno per uno'}<ArrowRight size={13} /></button>}</>}
      {carico && <><button className="ic" title="Carica immagini" aria-label="Carica immagini" onClick={() => scegliFile.current?.click()}><Plus size={16} /></button><input ref={scegliFile} type="file" accept="image/*" multiple hidden onChange={e => { const l = [...e.target.files!]; e.target.value = ''; void carica(l) }} /></>}</header>
    <Tabs id="im" label="Quali immagini vedere" value={vedi} onChange={v => { va(v); scegli([]) }} list={FILTRI.map(([id, l, ok]) => ({ id, l, n: foto.filter(ok).length })).filter(x => x.n || !x.id || x.id === vedi).map(x => [x.id, <>{x.l}<small>{x.n}</small></>] as const)} />
    <div className="tv-q"><label className="im-q"><Search size={13} /><input type="search" placeholder="Nome, testo o pagina" aria-label="Cerca tra le immagini" value={q} onChange={e => setQ(e.target.value)} /></label>
      {dirs.length > 0 && <Sel label="Cartella" value={dir} onChange={setDir} options={[{ value: '', label: 'Tutte le cartelle' }, ...dirs.map(n => ({ value: n.folder.id, label: `${'\u2003'.repeat(n.depth)}${n.folder.name}` }))]} />}</div>
    <div className="scroll" {...panelOf('im', vedi)}><Lavori />
      {list.length > 0 && <div className="tv-r tv-t">{free ? <input type="checkbox" aria-label="Scegli tutte" checked={tutte} ref={e => { if (e) e.indeterminate = prese.length > 0 && !tutte }} onChange={() => scegli(tutte ? [] : list.map(f => f.a.id))} /> : <i />}
        {prese.length > 0 ? <div className="scelti" role="group" aria-label="Immagini scelte"><span>{prese.length === 1 ? '1 scelta' : `${prese.length} scelte`}</span>{scrivendo || <>
          {pronta && <button className="btn" onClick={() => studio.writeAlt(prese)}><Bot size={13} />Scrivi i testi con l&apos;AI</button>}
          {rilette.some(f => prese.includes(f.a.id)) && <button className="btn" onClick={() => su(id => ({ op: 'asset.update', id, ai: false }), 'testo approvato')}><Check size={13} />I testi vanno bene</button>}
          <button className="btn" title="Una decorativa non ha un testo: chi usa un lettore di schermo la salta" onClick={() => su(id => ({ op: 'asset.update', id, deco: true }), 'segnate come decorative')}><Eraser size={13} />Sono decorative</button></>}</div>
          : <><span>Immagine</span><span>Testo alternativo</span><span>Misure</span><span>Peso</span><span>Usata in</span></>}</div>}
      <ul className="im-l">{list.map(f => { const { a } = f, on = prese.includes(a.id), posti = [...new Set(f.usi.map(u => u.dove))]; return <li key={a.id} className="tv-r" data-on={on || undefined} aria-current={una === f || undefined} onClick={e => { if (!(e.target as HTMLElement).closest('button, input')) apri(a.id) }}>
        {free ? <input type="checkbox" aria-label={`Scegli ${a.name}`} checked={on} onChange={() => scegli(on ? prese.filter(x => x !== a.id) : [...prese, a.id])} /> : <i />}
        <button className="grow" onClick={() => apri(a.id)}><img src={thumb(a)} alt="" loading="lazy" /><span>{a.name}{a.folder && !dir && <small>{dirs.find(n => n.folder.id === a.folder)?.folder.name}</small>}</span></button>
        <span className="im-v" data-s={f.stato} title={a.alt || undefined}>{f.stato === 'manca' || f.stato === 'deco' || f.stato === 'posto' ? STATI[f.stato] : a.alt || STATI[f.stato]}{f.stato === 'ai' && <small>Da rileggere</small>}</span>
        <span>{a.width ? `${a.width} × ${a.height}` : ''}</span><span data-pesa={a.size > PESA || undefined}>{kb(a.size)}</span><span title={posti.join('\n')}>{posti.length ? posti.length === 1 ? posti[0] : `${posti.length} posti` : 'Nessun campo'}</span></li> })}</ul>
      {!list.length && <p className="help pgs-n">{foto.length ? 'Nessuna immagine con questi filtri.' : 'Ancora nessuna immagine: trascinale qui o caricale con +.'}</p>}
      <div className="tv-f"><p className="help">Il testo alternativo descrive la foto a chi non la vede e ai motori di ricerca. Lo scrivi una volta e vale in tutte le pagine in cui compare.</p>
        {role === 'full' && !ai && <p className="help">Può scriverli l&apos;AI: metti la tua chiave in CMS_AI_KEY, tra le variabili del sito, oppure da Claude Code, senza chiave, scrivi /cms-alt. <button className="mini" onClick={() => openSettings('ai')}>Impostazioni dell&apos;AI</button></p>}</div></div>
    {una && <Destra id={una.a.id} titolo={una.a.name} sotto={STATI[una.stato]} chiudi={via}><FileDetail one={una.a} vai={id => id ? apri(id) : via()} />{dopo && free && <div className="sec im-z"><button className="btn pri" onClick={() => apri(dopo.a.id)}>Prossima da descrivere<ArrowRight size={13} /></button></div>}</Destra>}
  </section>
}
