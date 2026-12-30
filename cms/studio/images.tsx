import { useMemo, useState } from 'react'
import { ArrowRight, Bot, Check, Eraser, Search, Square } from 'lucide-react'
import { folderList } from '../core/folders.ts'
import { immagini, type Foto, type StatoAlt } from '../core/images.ts'
import type { Op } from '../core/ops.ts'
import { useAiAlt } from './alt.tsx'
import { openSettings } from './common.ts'
import { Destra } from './destra.tsx'
import { FileDetail } from './files.tsx'
import { Sel, thumb } from './fields.tsx'
import { studio, useStudio } from './state.ts'

const PESA = 500_000
const STATI: Record<StatoAlt, string> = { manca: 'Manca il testo', ai: 'Da rileggere', ok: 'Con testo', posto: 'Testo in ogni posto', deco: 'Decorativa' }
type Vedi = '' | StatoAlt | 'libere' | 'pesanti'
const FILTRI: [Vedi, string, (f: Foto) => boolean][] = [['', 'Tutte', () => true], ['manca', 'Senza testo', f => f.stato === 'manca'], ['ai', 'Da rileggere', f => f.stato === 'ai'], ['ok', 'Con testo', f => f.stato === 'ok' || f.stato === 'posto'], ['deco', 'Decorative', f => !!f.a.deco], ['libere', 'Non usate', f => !f.usi.length], ['pesanti', 'Pesanti', f => f.a.size > PESA]]
const scegli = (files: string[]) => studio.set({ files, scelta: null, sel: null, inspector: true }), via = () => studio.set({ files: [], ...(innerWidth < 1100 ? { inspector: false } : {}) })
/** A sinistra le immagini del sito, a destra quella scelta: testo, dove compare, sostituisci. Senza scelta, quanto manca. */
export function ImagesPanel() {
  const { doc: d, alt, role, ai, files = [] } = useStudio(), doc = d!, pronta = useAiAlt(), free = role !== 'view', [vedi, setVedi] = useState<Vedi>(''), [q, setQ] = useState(''), [dir, setDir] = useState(''), [ferme, setFerme] = useState<string[]>([])
  const foto = useMemo(() => immagini(doc), [doc]), dirs = folderList(doc), w = q.trim().toLowerCase(), prova = FILTRI.find(f => f[0] === vedi)![2]
  // chi scrive il testo che mancava non deve vedersi sparire la riga da sotto le dita: esce dal filtro quando lo si cambia
  const list = foto.filter(f => (prova(f) || ferme.includes(f.a.id)) && (!dir || f.a.folder === dir) && (!w || `${f.a.name} ${f.a.alt ?? ''} ${f.usi.map(u => u.dove).join(' ')}`.toLowerCase().includes(w)))
  const va = (v: Vedi) => { setVedi(v); setFerme(v === 'manca' || v === 'ai' ? foto.filter(FILTRI.find(f => f[0] === v)![2]).map(f => f.a.id) : []) }
  const mancano = foto.filter(f => f.stato === 'manca'), rilette = foto.filter(f => f.stato === 'ai'), prese = files.filter(id => foto.some(f => f.a.id === id)), una = prese.length === 1 ? foto.find(f => f.a.id === prese[0]) : undefined, tutte = list.length > 0 && list.every(f => prese.includes(f.a.id)), fatte = foto.length - mancano.length
  const at = una ? list.indexOf(una) : -1, dopo = list.slice(at + 1).concat(list.slice(0, Math.max(at, 0))).find(f => f.stato === 'manca' || f.stato === 'ai')
  const su = (op: (id: string) => Op, say: string) => { if (studio.run(prese.map(op))) studio.toast(`${prese.length} immagini: ${say}. ⌘Z per annullare.`) }
  const avanza = <div className="im-s"><p><strong>{fatte} di {foto.length}</strong> immagini sono descritte{rilette.length ? `, ${rilette.length} ancora da rileggere` : ''}.</p><i role="progressbar" aria-label="Immagini descritte" aria-valuenow={fatte} aria-valuemin={0} aria-valuemax={foto.length}><b style={{ width: `${foto.length ? fatte / foto.length * 100 : 0}%` }} /></i></div>
  const scrive = alt && <div className="btns"><span className="help" role="status">Scrivo {alt.done} di {alt.total}</span><button className="btn" onClick={() => studio.stopAlt()}><Square size={11} />Ferma</button></div>
  return <section className="left" aria-label="Immagini"><h2>Immagini</h2><div className="scroll">
    <div className="sec im-f"><label className="im-q"><Search size={13} /><input type="search" placeholder="Nome, testo o pagina" aria-label="Cerca tra le immagini" value={q} onChange={e => setQ(e.target.value)} /></label>
      <Sel label="Quali immagini vedere" value={vedi} onChange={v => va(v as Vedi)} options={FILTRI.map(([id, l, ok]) => ({ id, l, n: foto.filter(ok).length })).filter(x => x.n || !x.id || x.id === vedi).map(x => ({ value: x.id, label: `${x.l} (${x.n})` }))} />
      {dirs.length > 0 && <Sel label="Cartella" value={dir} onChange={setDir} options={[{ value: '', label: 'Tutte le cartelle' }, ...dirs.map(n => ({ value: n.folder.id, label: `${'\u2003'.repeat(n.depth)}${n.folder.name}` }))]} />}
      {free && list.length > 1 && <label className="check"><input type="checkbox" checked={tutte} onChange={() => tutte ? via() : scegli(list.map(f => f.a.id))} />{prese.length > 1 ? `${prese.length} scelte` : 'Scegli tutte'}</label>}</div>
    <ul className="im-l">{list.map(f => { const { a } = f, on = prese.includes(a.id); return <li key={a.id} className="line" data-on={on || undefined}>
      {free && <input type="checkbox" aria-label={`Scegli ${a.name}`} checked={on} onChange={() => { const l = on ? prese.filter(x => x !== a.id) : [...prese, a.id]; l.length ? scegli(l) : via() }} />}
      <button className="grow" aria-current={una === f || undefined} onClick={() => scegli([a.id])}><img src={thumb(a)} alt="" loading="lazy" /><span>{a.name}<small className="im-v" data-s={f.stato}>{STATI[f.stato]}</small></span></button></li> })}</ul>
    {!list.length && <p className="help pgs-n">{foto.length ? 'Nessuna immagine con questi filtri.' : 'Ancora nessuna immagine: caricane una da File.'}</p>}
    {una ? <Destra id={una.a.id} titolo={una.a.name} sotto={STATI[una.stato]} chiudi={via}><FileDetail one={una.a} />{dopo && free && <div className="sec im-z"><button className="btn pri" onClick={() => scegli([dopo.a.id])}>Prossima da descrivere<ArrowRight size={13} /></button></div>}</Destra>
      : prese.length > 1 ? <Destra id="tante" titolo={`${prese.length} immagini scelte`} chiudi={via}><div className="sec">{scrive || <>
        {pronta && <button className="btn pri" onClick={() => studio.writeAlt(prese)}><Bot size={13} />Scrivi i testi con l&apos;AI</button>}
        {rilette.some(f => prese.includes(f.a.id)) && <button className="btn" onClick={() => su(id => ({ op: 'asset.update', id, ai: false }), 'testo approvato')}><Check size={13} />I testi vanno bene</button>}
        <button className="btn" onClick={() => su(id => ({ op: 'asset.update', id, deco: true }), 'segnate come decorative')}><Eraser size={13} />Sono decorative</button></>}<p className="help">Una decorativa non ha un testo: chi usa un lettore di schermo la salta.</p></div></Destra>
        : <Destra id="tutte" titolo="Testi alternativi">
          <div className="sec">{avanza}<p className="help">Il testo alternativo descrive la foto a chi non la vede e ai motori di ricerca. Lo scrivi una volta e vale in tutte le pagine in cui compare.</p>
            {scrive || <>{free && pronta && mancano.length > 0 && <button className="btn pri" onClick={() => studio.writeAlt(mancano.map(f => f.a.id))}><Bot size={14} />{mancano.length === 1 ? 'Scrivi quello che manca' : `Scrivi i ${mancano.length} che mancano`}</button>}
              {free && (mancano[0] ?? rilette[0]) && <button className="btn" onClick={() => scegli([(mancano[0] ?? rilette[0]).a.id])}>{mancano.length ? 'Scrivili uno per uno' : 'Rileggili uno per uno'}<ArrowRight size={13} /></button>}</>}</div>
          {free && !ai && <div className="sec"><h3>Farli scrivere all&apos;AI</h3><p className="help">Qui nello studio: metti la tua chiave in CMS_AI_KEY, tra le variabili del sito. Resta sul server. Da Claude Code, senza chiave: apri il progetto e scrivi /cms-alt.</p><button className="btn" onClick={() => openSettings('ai')}>Impostazioni dell&apos;AI</button></div>}</Destra>}
  </div></section>
}
