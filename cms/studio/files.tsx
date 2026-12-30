import { type CSSProperties, type DragEvent, type ReactNode, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Check, ChevronRight, Folder as FolderIcon, FolderPlus, Images, LayoutGrid, List, Pencil, Plus, Trash2, TriangleAlert, X, Replace } from 'lucide-react'
import type { Asset, BlockSchema } from '../core/types.ts'
import { FOLDER_NAME, folderList, folderTree, loose, type FolderNode } from '../core/folders.ts'
import { uid, usesAsset } from '../core/ops.ts'
import { Destra, usePosto } from './destra.tsx'
import { Grip, useDrag } from './drag.tsx'
import { Area, Focus, Row, Sel, thumb, Txt } from './fields.tsx'
import { useTree } from './keys.tsx'
import { immagini, type Uso } from '../core/images.ts'
import { AltEdit } from './alt.tsx'
import { dragProps } from './left.tsx'
import { scrive, studio, useStudio } from './state.ts'

const kb = (n: number) => n > 1e6 ? `${(n / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1e3))} KB`, ALL = '*', NONE = '-', pad = (d: number) => 8 + d * 20
const KIND = { image: 'Immagini', video: 'Video', font: 'Font', file: 'Altri file' }, saved = () => { try { return localStorage.getItem('cms-files') === 'list' } catch { return false } }
const many = (n: number) => n === 1 ? '1 file' : `${n} file`

const moveFiles = (ids: string[], folder: string) => { const doc = studio.s.doc!, l = ids.filter(id => (doc.assets.find(a => a.id === id)?.folder ?? '') !== folder); if (l.length && studio.run([{ op: 'asset.move', ids: l, folder: folder || null }])) studio.toast(`${many(l.length)} in ${doc.folders?.find(f => f.id === folder)?.name ?? 'Senza cartella'}.`) }
/** Più file insieme: si spostano o si tolgono. Quelli usati nelle pagine restano. */
function Insieme({ ids }: { ids: string[] }) {
  const doc = useStudio().doc!, flat = folderList(doc), chosen = doc.assets.filter(a => ids.includes(a.id))
  const drop = () => {
    const l = chosen.filter(a => !usesAsset(doc, a.url)), kept = chosen.length - l.length
    if (l.length && !studio.run(l.map(a => ({ op: 'asset.delete' as const, id: a.id })))) return
    studio.set({ files: [] }); studio.toast(l.length ? `${many(l.length)} ${l.length === 1 ? 'tolto' : 'tolti'} dalla libreria.${kept ? ` ${kept === 1 ? 'Uno resta: è usato' : `${kept} restano: sono usati`} nelle pagine.` : ''} ⌘Z per annullare.` : 'Sono tutti usati nelle pagine: prima toglili da lì.', !l.length)
  }
  return <div className="scelti" role="group" aria-label="File scelti"><span>{chosen.length === 1 ? '1 scelto' : `${chosen.length} scelti`}</span>
    {flat.length > 0 && <Sel label="Sposta in" value="?" onChange={v => moveFiles(ids, v)} options={[{ value: '?', label: 'Sposta in' }, { value: '', label: 'Senza cartella' }, ...flat.map(n => ({ value: n.folder.id, label: `${'\u2003'.repeat(n.depth)}${n.folder.name}` }))]} />}
    <button className="btn" onClick={drop}><Trash2 size={13} />Togli</button><button className="ic" aria-label="Togli la selezione" title="Togli la selezione" onClick={() => studio.set({ files: [] })}><X size={14} /></button></div>
}
const apri = (u: Uso) => { if (u.voce) studio.openItem(u.voce.collection, u.voce.item); else if (u.view) { studio.set({ view: u.view, sel: null, mode: 'edit', /* la tabella delle immagini copre la pagina */ ...(studio.s.panel === 'images' ? { panel: null } : {}) }); if (u.nodeId) studio.select(u.nodeId, true) } }
/** Le pagine in cui compare, una volta ciascuna. */
function Dove({ usi }: { usi: Uso[] }) {
  const [tutti, setTutti] = useState(false), l = [...new Map(usi.map(u => [u.dove, u])).values()], q = tutti ? l : l.slice(0, 6)
  if (!l.length) return <p className="help">Nessun campo la usa. Può comparire dal codice.</p>
  return <>{q.map(u => u.view || u.voce ? <button className="use" key={u.dove} title="Aprila nello studio" onClick={() => apri(u)}>{u.dove}</button> : <span className="use" key={u.dove}>{u.dove}</span>)}{l.length > q.length && <button className="mini" onClick={() => setTutti(true)}>e altre {l.length - q.length}</button>}</>
}
/** Un file nella colonna di destra: lo stesso dettaglio da File e da Immagini. vai = il file che prende il suo posto, null se non c'è più. */
export function FileDetail({ one, vai }: { one: Asset; vai: (id: string | null) => void }) {
  const doc = useStudio().doc!, flat = folderList(doc), uses = usesAsset(doc, one.url), known = flat.some(n => n.folder.id === one.folder), foto = useMemo(() => one.type === 'image' ? immagini(doc).find(f => f.a.id === one.id || f.misure.some(m => m.id === one.id)) : undefined, [doc, one.id])
  const libero = scrive(studio.s)
  const cambia = async (file: File) => { const [a] = await studio.upload([file], one.folder); if (!a) return; if (a.type !== 'image') return studio.toast('Serve un\'immagine.', true); if (studio.run([foto!.a, ...foto!.misure].map(x => ({ op: 'asset.replace' as const, id: x.id, by: a.id })))) { studio.toast(`Sostituita ${foto!.usi.length === 1 ? 'in un posto' : `in ${foto!.usi.length} posti`}. Quella di prima resta nei file.`); vai(a.id) } }
  return <>
    <div className="sec">{(one.type === 'image' || one.poster) && <img className="fi-big" src={thumb(one)} alt="" />}<p className="help">{kb(one.size)}{one.from ? ` (era ${kb(one.from)})` : ''}{one.width ? `, ${one.width} × ${one.height}` : ''}{one.variants?.length ? `, ${one.variants.length} versioni più piccole` : ''}{one.fallback ? ', con MP4 di riserva' : ''}.{one.type === 'font' ? ' Lo trovi tra i font dello Stile.' : one.type !== 'image' && !uses ? ' Non è usato in nessuna pagina.' : ''}{one.type === 'image' && one.size > 5e5 ? ' È pesante: sostituiscila con una più leggera.' : ''}</p>
      {foto && libero && <label className="btn"><Replace size={13} />Sostituisci{foto.usi.length > 1 ? ' ovunque' : ''}<input type="file" accept="image/*" hidden onChange={e => { const x = e.target.files?.[0]; e.target.value = ''; if (x) cambia(x) }} /></label>}</div>
    {one.type === 'image' && <div className="sec"><Row label="Testo alternativo" stack help="Vale in ogni punto del sito in cui compare questa foto."><AltEdit a={one} /></Row>{!one.deco && foto && (n => n > 0 && <p className="help">{n === 1 ? 'Un posto ha un testo suo' : `${n} posti hanno un testo loro`}: lì vale quello.</p>)(foto.usi.filter(u => u.alt).length)}</div>}
    {foto && <div className="sec"><h3>Dove compare</h3><Dove usi={foto.usi} /></div>}
    {one.type === 'image' && libero && <div className="sec"><Focus url={one.url} open /></div>}
    {libero && <><div className="sec"><Row label="Nome" stack><Txt label="Nome del file" commit value={one.name} onChange={v => v.trim() && studio.run([{ op: 'asset.update', id: one.id, name: v.trim() }])} /></Row>
      {flat.length > 0 && <Row label="Cartella" stack><Sel label="Cartella" value={known ? one.folder! : ''} onChange={v => moveFiles([one.id], v)} options={[{ value: '', label: 'Senza cartella' }, ...flat.map(n => ({ value: n.folder.id, label: `${'\u2003'.repeat(n.depth)}${n.folder.name}` }))]} /></Row>}</div>
    <div className="sec"><button className="btn" disabled={uses > 0} title={uses ? 'Prima toglilo dalle pagine' : ''} onClick={() => { if (studio.run([{ op: 'asset.delete', id: one.id }])) { vai(null); studio.toast('1 file tolto dalla libreria. ⌘Z per annullare.') } }}><Trash2 size={13} />Togli dalla libreria</button></div></>}
  </>
}
export function Files() {
  const keys = useTree(), s = useStudio(), doc = s.doc!, picks = s.files ?? [], setPicks = (files: string[]) => studio.set({ files }), free = s.role !== 'view', [at, setAt] = useState(ALL), [shut, setShut] = useState<Set<string>>(new Set()), [edit, setEdit] = useState<{ id: string; parent?: string } | null>(null)
  const [q, setQ] = useState(''), [kind, setKind] = useState(''), [rows, setRows] = useState(saved), last = useRef(''), moving = useRef<string[] | null>(null), /* un file dal computer vince: un trascinamento finito nella pagina può aver lasciato qui i suoi */ miei = (e: DragEvent) => e.dataTransfer.types.includes('Files') ? null : moving.current, [hot, setHot] = useState('')
  const tree = folderTree(doc), flat = folderList(doc), rest = loose(doc), here = flat.find(n => n.folder.id === at), where = here || at === NONE ? at : ALL, open = (id: string) => setShut(x => { const y = new Set(x); y.delete(id); return y })
  const words = q.trim().toLowerCase(), dentro = new Set<string>(), giu = (n: FolderNode) => { dentro.add(n.folder.id); n.children.forEach(giu) }; if (here) giu(here)
  // una cartella mostra anche ciò che sta nelle sue sottocartelle, come dice il suo numero
  const pool = where === ALL ? doc.assets : where === NONE ? rest : doc.assets.filter(a => a.folder && dentro.has(a.folder))
  const list = useMemo(() => pool.filter(a => (!words || `${a.name} ${a.alt ?? ''}`.toLowerCase().includes(words)) && (kind === 'free' ? a.type !== 'font' && !usesAsset(doc, a.url) : !kind || a.type === kind)), [doc, words, kind, where])
  const manca = useMemo(() => new Set(immagini(doc).filter(f => f.stato === 'manca').flatMap(f => [f.a, ...f.misure].map(a => a.id))), [doc])
  const uno = doc.assets.find(a => a.id === s.scelta), scorso = useRef(0), lista = useRef<HTMLDivElement>(null), into = here ? here.folder.id : undefined
  const go = (id: string) => { setAt(id); scorso.current = 0; studio.set({ files: [], scelta: null, sel: null, inspector: true }) }
  const apriFile = (id: string | null) => { if (id && lista.current) scorso.current = lista.current.closest('.scroll')?.scrollTop ?? 0; studio.set({ scelta: id, files: [] }) }
  // tornando dal dettaglio l'elenco è dove l'avevi lasciato
  useLayoutEffect(() => { const box = !uno && lista.current?.closest('.scroll'); if (box) box.scrollTop = scorso.current }, [uno, usePosto()])
  const view = (v: boolean) => { setRows(v); try { localStorage.setItem('cms-files', v ? 'list' : 'grid') } catch { /* vale solo per ora */ } }
  const nameOf = (id?: string) => flat.find(n => n.folder.id === id)?.folder.name, move = (ids: string[], folder: string) => moveFiles(ids, folder)
  const pick = (id: string, e: { metaKey?: boolean; ctrlKey?: boolean; shiftKey?: boolean }, add = false) => {
    if (e.shiftKey && last.current && list.some(a => a.id === last.current)) { const i = list.findIndex(a => a.id === last.current), j = list.findIndex(a => a.id === id); return setPicks([...new Set([...picks, ...list.slice(Math.min(i, j), Math.max(i, j) + 1).map(a => a.id)])]) }
    last.current = id; const on = picks.includes(id); if (add || e.metaKey || e.ctrlKey) setPicks(on ? picks.filter(x => x !== id) : [...picks, id]); else apriFile(id)
  }
  const dnd = useDrag({
    name: k => free && flat.some(n => n.folder.id === k) ? nameOf(k)! : null, open,
    spot: (from, over) => {
      const me = flat.find(n => n.folder.id === from), t = flat.find(n => n.folder.id === over); if (!me || over === from || over === NONE) return null
      let up = t; while (up) { if (up.folder.id === from) return null; up = flat.find(n => n.folder.id === up!.folder.parent) }
      const parent = t?.folder.id; if ((me.folder.parent ?? '') === (parent ?? '')) return null
      return { row: over, pos: 'in', text: t ? `Dentro ${t.folder.name}` : 'Al primo livello', run: () => { if (parent) open(parent); studio.run([{ op: 'folder.set', folder: { id: from, name: me.folder.name, parent } }]) } }
    },
  })
  /** Su una riga cadono i file della libreria e quelli dal computer. */
  const land = (id: string) => ({
    onDragOver: (e: DragEvent) => { if (id === ALL || !free || !(miei(e) || e.dataTransfer.types.includes('Files'))) return; e.preventDefault(); e.stopPropagation(); if (hot !== id) setHot(id) },
    onDragLeave: () => setHot(h => h === id ? '' : h),
    onDrop: (e: DragEvent) => { if (id === ALL) return; e.preventDefault(); e.stopPropagation(); setHot(''); const f = id === NONE ? '' : id, l = miei(e); moving.current = null; if (l) move(l, f); else if (e.dataTransfer.files.length) { open(id); studio.upload([...e.dataTransfer.files], f || undefined) } },
  })
  const name = (v: string) => { const e = edit!, n = v.trim(); setEdit(null); if (!n || n === nameOf(e.id)) return; if (studio.run([{ op: 'folder.set', folder: { id: e.id, name: n, parent: e.parent } }])) { if (e.parent) open(e.parent); if (!nameOf(e.id)) go(e.id) } }
  const field = (v: string, d: number, lines?: ReactNode) => <form className="pg fo" style={{ paddingLeft: pad(d) }} onSubmit={e => { e.preventDefault(); name(new FormData(e.currentTarget).get('n') as string) }}>{lines}<i className="tw" /><FolderIcon size={14} /><input name="n" autoFocus aria-label="Nome della cartella" placeholder="Nome della cartella" maxLength={60} pattern={FOLDER_NAME.source.replace('\\p{Cc}', '')} title="Senza / \ < >" defaultValue={v} onFocus={e => e.target.select()} onKeyDown={e => { if (e.key === 'Escape') { e.stopPropagation(); setEdit(null) } }} onBlur={e => name(e.target.value)} /></form>
  const lines = (more: boolean[], leaf: boolean) => more.map((m, k) => <i key={k} className="ln" style={{ left: pad(k) + 9 }} data-m={k === more.length - 1 ? m ? 'tee' : 'end' : m ? 'on' : 'no'} data-leaf={leaf || undefined} />)
  const kill = (n: FolderNode) => { const up = nameOf(n.folder.parent); if (studio.run([{ op: 'folder.delete', id: n.folder.id }])) { if (at === n.folder.id) setAt(n.folder.parent ?? ALL); studio.toast(`Cartella eliminata.${n.total || n.children.length ? ` Il contenuto è in ${up ?? (n.children.length ? 'primo livello' : 'Senza cartella')}.` : ''} ⌘Z per annullare.`) } }
  const line = (n: FolderNode, d: number, more: boolean[]): ReactNode => {
    const { id, name } = n.folder, closed = shut.has(id), c = n.children.length, adding = edit?.parent === id && !nameOf(edit.id), sub = free && at === id && !closed, { over, ...r } = dnd.row(id) as ReturnType<typeof dnd.row> & { over?: number }
    if (edit?.id === id) return <div key={id} role="none">{field(name, d, lines(more, true))}</div>
    return <div key={id} role="none">
      <div className="pg fo" role="treeitem" aria-level={d + 1} aria-expanded={c ? !closed : undefined} aria-selected={at === id} {...r} data-over={hot === id ? 'in' : r['data-over']} style={{ paddingLeft: pad(d) }} {...land(id)}>
        {lines(more, !c)}{c ? <button className="tw" aria-label={`${closed ? 'Apri' : 'Chiudi'} ${name}`} onClick={() => setShut(x => { const y = new Set(x); closed ? y.delete(id) : y.add(id); return y })}><ChevronRight size={13} className={closed ? '' : 'turn'} /></button> : <i className="tw" />}
        <button className="grow" onClick={() => go(id)}><FolderIcon size={14} /><span>{name}</span></button>
        {free && <><button className="ic" title="Rinomina" aria-label={`Rinomina ${name}`} onClick={() => setEdit({ id, parent: n.folder.parent })}><Pencil size={12} /></button><button className="ic" title="Elimina la cartella, i file restano" aria-label={`Elimina la cartella ${name}`} onClick={() => kill(n)}><Trash2 size={12} /></button><Grip /></>}<em className="tag">{n.total}</em>
      </div>
      {!closed && c > 0 && <div role="group">{n.children.map((k, i) => line(k, d + 1, [...more, i < c - 1 || sub]))}</div>}
      {adding ? field('', d + 1, lines([...more, false], true)) : sub && <button className="pg pg-new" style={{ paddingLeft: pad(d + 1) }} aria-label={`Nuova sottocartella in ${name}`} onClick={() => { open(id); setEdit({ id: uid('d'), parent: id }) }}>{lines([...more, false], true)}<i className="tw" /><FolderPlus size={13} />Sottocartella</button>}
    </div>
  }
  const base = (id: string, label: string, n: number, I: typeof Images) => { const { over, ...r } = dnd.row(id) as ReturnType<typeof dnd.row> & { over?: number }; return <div className="pg fo" role="treeitem" aria-level={1} aria-selected={where === id} {...r} data-over={hot === id ? 'in' : r['data-over']} style={{ paddingLeft: pad(0) }} {...land(id)}><i className="tw" /><button className="grow" onClick={() => go(id)}><I size={14} /><span>{label}</span></button><em className="tag">{n}</em></div> }
  const item = (a: Asset) => {
    const on = picks.includes(a.id), node = a.type === 'image' ? () => ({ ...studio.makeNode(studio.block('image') as BlockSchema), props: { image: { src: a.url, alt: '' } } }) : a.type === 'video' ? () => ({ ...studio.makeNode(studio.block('video') as BlockSchema), props: { src: a.url, autoplay: true } }) : null, d = node ? dragProps(a.name, node, a.type === 'image') : null
    return <div key={a.id} className="fi" role="option" aria-selected={on} tabIndex={0} title={a.name} draggable={free} onClick={e => pick(a.id, e)} onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); pick(a.id, e, e.key === ' ') } }}
      onDragStart={e => { if (d) d.onDragStart(e); else e.dataTransfer.setData('text/plain', a.name); e.dataTransfer.effectAllowed = 'copyMove'; moving.current = on ? picks : [a.id] }} onDragEnd={() => { d?.onDragEnd(); moving.current = null; setHot('') }}>
      <span className="thumb">{a.type === 'image' || a.poster ? <img src={thumb(a)} alt="" loading="lazy" draggable={false} /> : <span>{a.type === 'font' ? 'Ag' : a.name.split('.').pop()!.toUpperCase()}</span>}{manca.has(a.id) && <TriangleAlert className="warn" size={13} role="img" aria-label="Manca il testo alternativo"><title>Manca il testo alternativo</title></TriangleAlert>}<i className="fi-c" onClick={e => { e.stopPropagation(); pick(a.id, {}, true) }}>{on && <Check size={11} strokeWidth={3} />}</i></span>
      <span className="fi-n">{a.name}{rows && <small>{kb(a.size)}{a.width ? `, ${a.width} × ${a.height}` : ''}{a.folder !== into && nameOf(a.folder) ? `, in ${nameOf(a.folder)}` : ''}</small>}</span></div>
  }
  const titolo = here?.folder.name ?? (where === NONE ? 'Senza cartella' : 'Tutti i file')
  return <>
    <h3 className="pgs-h fo-h">Cartelle{free && <button className="ic" title="Nuova cartella" aria-label="Nuova cartella" onClick={() => setEdit({ id: uid('d') })}><Plus size={14} /></button>}</h3>
    <div className="pgs" {...keys} {...dnd.box} aria-label="Cartelle">{base(ALL, 'Tutti i file', doc.assets.length, Images)}{tree.map(n => line(n, 0, []))}{edit && !edit.parent && !nameOf(edit.id) && field('', 0)}{tree.length > 0 && rest.length > 0 && base(NONE, 'Senza cartella', rest.length, FolderIcon)}</div>{dnd.ghost}
    <div className="sec"><p className="help">Scegli una cartella: a destra vedi solo i suoi file. Trascinali su un'altra cartella per spostarli.</p><button className="btn" onClick={() => studio.set({ panel: 'images' })}><Images size={13} />Immagini e testi alternativi</button></div>
    {uno ? <Destra id={uno.id} titolo={uno.name} indietro={[titolo, () => apriFile(null)]}><FileDetail one={uno} vai={apriFile} /></Destra>
      : <Destra id={`dir${where}`} titolo={titolo} sotto={many(pool.length)} chiudi={innerWidth < 1100 ? () => studio.set({ inspector: false }) : undefined}>
        <div ref={lista} className="sec fi-top" data-hot={hot === 'zona' || undefined} onDragOver={e => { if (miei(e)) return; e.preventDefault(); setHot('zona') }} onDragLeave={() => setHot('')} onDrop={e => { if (miei(e)) return; e.preventDefault(); e.stopPropagation(); setHot(''); if (e.dataTransfer.files.length) studio.upload([...e.dataTransfer.files], into) }}>
          {free && <Area multiple sopra={hot === 'zona'} dove={here && `, in ${here.folder.name}`} onFiles={f => studio.upload(f, into)} />}
          <Lavori />
          <div className="fi-q"><input type="search" placeholder={where === ALL ? 'Cerca' : `Cerca in ${titolo}`} aria-label="Cerca un file" value={q} onChange={e => { setQ(e.target.value); setPicks([]) }} /><Sel label="Filtra per tipo" value={kind} onChange={v => { setKind(v); setPicks([]) }} options={[{ value: '', label: 'Tutti i tipi' }, ...Object.entries(KIND).map(([value, label]) => ({ value, label })), { value: 'free', label: 'Non usati' }]} /><span className="btns"><button className="ic" aria-label="Griglia" aria-pressed={!rows} onClick={() => view(false)}><LayoutGrid size={13} /></button><button className="ic" aria-label="Elenco" aria-pressed={rows} onClick={() => view(true)}><List size={14} /></button></span></div>
          {picks.length > 0 && free && <Insieme ids={picks} />}
          <div className={rows ? 'fi-l' : 'grid3 fi-g'} role="listbox" aria-multiselectable aria-label="File" data-some={picks.length > 0 || undefined}>{list.map(item)}</div>
          {!list.length && <p className="help">{words || kind ? 'Nessun file trovato.' : 'Ancora nessun file qui. Foto e video diventano WebP e WebM da soli; vanno bene anche font, SVG, PDF e Lottie.'}</p>}
        </div></Destra>}
  </>
}
/** I caricamenti in corso. */
export const Lavori = () => <>{useStudio().jobs.map(j => <div className="job" key={j.id}><span>{j.name}<small>{j.stage}{j.pct !== undefined ? ` ${Math.round(j.pct * 100)}%` : ''}</small></span><i style={{ width: `${(j.pct ?? 0) * 100}%` } as CSSProperties} data-wait={j.pct === undefined || undefined} /></div>)}</>
