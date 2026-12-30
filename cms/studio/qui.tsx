import { useEffect, useState, type ReactNode } from 'react'
import { ArrowRight, ChevronRight, Copy, Database, Image as ImageIcon, Plus, Trash2 } from 'lucide-react'
import type { CItem, Collection } from '../core/types.ts'
import { eSegnaposto, FOTO_VUOTA, inElenco, mancano, segnaposto, suggeriti, templateOf } from '../core/collections.ts'
import { cleanSlug, uid, type Op } from '../core/ops.ts'
import { blankLike, moveEntry, removeEntry, writeOps } from '../core/entries.ts'
import { conFoto, copertina, titolo, voce, type Elenco } from '../core/elenchi.ts'
import { Campo, ItemEditor, mini, Riga, VoceEditor, vuotoDi } from './collections.tsx'
import { Switch, Txt, Words } from './fields.tsx'
import { Grip, useDrag } from './drag.tsx'
import { studio, useStudio } from './state.ts'
import type { Fonte, Scelta } from './vicine.ts'

/** La colonna di destra quando la pagina mostra dei progetti. Fuori: ordine, copertina, nome e ciò che si vede negli elenchi. Dentro: tutti i campi della loro pagina. */
export function QuiVoci({ l, presa, tabs, testa, indietro, resto }: { indietro: () => void; l: Fonte[]; presa: Scelta | null; tabs?: ReactNode; /** sopra l'elenco: Contenuto e Pagina */ testa?: ReactNode; /** i testi scritti nella pagina, che non sono di nessuna voce */ resto?: ReactNode }) {
  const { doc, dentro, view } = useStudio(), ref = studio.itemRef(), at = dentro?.lastIndexOf('/') ?? -1
  // un testo cliccato nella pagina del progetto porta dentro il progetto
  const qui = presa && (ref?.item.id === presa.voce && ref.collection.id === presa.fonte || presa.fonte.startsWith('elenco:')) ? { fonte: presa.fonte, voce: presa.voce } : at > 0 ? { fonte: dentro!.slice(0, at), voce: dentro!.slice(at + 1) } : null
  const f = qui && l.find(x => x.id === qui.fonte), item = f?.c?.items.find(i => i.id === qui!.voce), i = f?.e ? Number(qui!.voce) : -1
  useEffect(() => { if (presa) document.querySelector('.right [data-cur]')?.scrollIntoView({ block: 'nearest' }) }, [presa?.campo, presa?.voce, !!item])
  const su = () => { indietro(); studio.set({ dentro: null, sel: null }) }, altro = resto && <details className="fgroup vq-x"><summary>{doc!.pages.find(p => p.id === view.id)?.kind === 'collection' ? 'Testi uguali in tutte le voci' : 'Altri testi della pagina'}</summary>{resto}</details>
  if (f?.c && item) return <aside className="right qui"><div className="scroll" key={item.id}><ItemEditor c={f.c} item={item} qui={{ su, tabs, cur: presa?.campo, visti: templateOf(doc!, f.c.id)?.id === view.id ? f.visti : [], go: v => studio.showItem(f.c.id, v), copia: () => copia(f.c, item) }} />{altro}</div></aside>
  if (f?.e?.items[i]) return <aside className="right qui"><div className="scroll" key={qui!.voce}><VoceEditor e={f.e} at={i} id={f.id} qui={{ su, tabs, cur: presa?.campo, go: v => studio.set({ sel: null, dentro: `${f.id}/${v}` }), copia: () => {} }} />{altro}</div></aside>
  return <aside className="right qui"><div className="scroll">{tabs ?? testa}{l.map(x => x.c ? <DaCollezione key={x.id} c={x.c} visti={x.visti} presa={presa?.fonte === x.id ? presa : null} aperta={ref?.collection.id === x.id ? ref.item.id : ''} /> : <DaElenco key={x.id} id={x.id} e={x.e} />)}{altro}</div></aside>
}
const rinomina = (i: CItem, name: string) => ({ name, ...(i.draft && i.slug.startsWith(cleanSlug(i.name).slice(1) || 'voce') ? { slug: name } : {}) })
const nasce = (c: Collection, item: CItem, index: number) => { if (studio.run([{ op: 'item.create', collection: c.id, item, index }])) studio.showItem(c.id, item.id) }
const copia = (c: Collection, i: CItem) => nasce(c, { id: uid('v'), name: `${i.name} copia`, slug: '', values: structuredClone(i.values), draft: true }, c.items.indexOf(i) + 1)

interface Voce { id: string; name: string; sub: string; cover?: string; draft?: boolean }
interface Fai { move: (id: string, to: number) => void; entra: (id: string) => void; nuova: () => void; copia: (id: string) => void; via: (id: string) => boolean; campi: (id: string) => ReactNode; stato?: (id: string) => ReactNode }
function Lista({ nome, una, rows, qui, inizio, g, tutte }: { nome: string; una: string; rows: Voce[]; /** quella mostrata nella pagina */ qui?: string; inizio?: string; g: Fai; tutte: () => void }) {
  const [open, setOpen] = useState(inizio ?? ''), lock = useStudio().lock
  useEffect(() => { if (inizio) setOpen(inizio) }, [inizio])
  const drag = useDrag({ name: k => rows.find(r => r.id === k)?.name ?? null, spot: (from, over, y) => { const a = rows.findIndex(r => r.id === from), b = rows.findIndex(r => r.id === over), dopo = y > .5; let to = b + (dopo ? 1 : 0); if (a < to) to--; return a === to || a < 0 || b < 0 ? null : { row: over, pos: dopo ? 'after' : 'before', text: `Posizione ${to + 1}`, run: () => g.move(from, to) } } })
  return <section className="vq" aria-label={nome}><header className="sel-h"><strong>{nome}</strong><small>{rows.length}</small>{!lock && <button className="ic" title="Voci e campi" aria-label={`Apri ${nome}`} onClick={tutte}><Database size={13} /></button>}<button className="btn sq vq-n" title={`Aggiungi ${una}`} aria-label={`Aggiungi ${una}`} onClick={g.nuova}><Plus size={14} /></button></header>
    <div {...drag.box}>{rows.map((r, at) => <div key={r.id} className="vq-v" data-open={open === r.id || undefined} data-qui={qui === r.id || undefined}>
      <div className="coll-i" {...drag.row(r.id)}>{rows.length > 1 && <Grip />}<button className="grow" aria-expanded={open === r.id} title="Trascina per spostare, oppure Alt e freccia su o giù" onClick={() => setOpen(open === r.id ? '' : r.id)} onKeyDown={e => { const d = e.altKey ? e.key === 'ArrowUp' ? -1 : e.key === 'ArrowDown' ? 1 : 0 : 0; if (d && at + d >= 0 && at + d < rows.length) { e.preventDefault(); e.stopPropagation(); g.move(r.id, at + d) } }}>{r.cover !== undefined && <span className="coll-c">{r.cover ? <img src={r.cover} alt="" loading="lazy" draggable={false} /> : <ImageIcon size={14} />}</span>}<span><strong>{r.name}</strong><small>{r.draft && <b>Bozza</b>}{r.sub}</small></span></button><button className="ic" title="Entra" aria-label={`Entra in ${r.name}`} onClick={() => g.entra(r.id)}><ChevronRight size={15} /></button></div>
      {open === r.id && <div className="vq-f">{g.campi(r.id)}<div className="vq-b"><button className="btn" onClick={() => g.entra(r.id)}>Entra<ArrowRight size={13} /></button>{g.stato?.(r.id)}<button className="ic" title="Duplica" aria-label={`Duplica ${r.name}`} onClick={() => g.copia(r.id)}><Copy size={13} /></button><button className="ic" title="Elimina" aria-label={`Elimina ${r.name}`} onClick={() => { if (g.via(r.id)) studio.toast(`${r.name} eliminato. Per riaverlo premi Annulla in alto.`) }}><Trash2 size={13} /></button></div></div>}</div>)}</div>{drag.ghost}</section>
}
function DaCollezione({ c, visti, presa, aperta }: { c: Collection; visti: string[]; presa: Scelta | null; aperta: string }) {
  const doc = useStudio().doc!, cover = c.fields.find(f => f.type === 'image') ?? c.fields.find(f => f.type === 'gallery'), fuori = inElenco(c, templateOf(doc, c.id)?.id === studio.s.view.id ? [] : visti), run = (o: Op) => studio.run([o]), di = (id: string) => c.items.find(i => i.id === id)!
  const src = (i: CItem) => (cover?.type === 'gallery' ? i.values[cover.key]?.[0]?.src : cover && i.values[cover.key]?.src) ?? '', set = (i: CItem, o: object, k: string) => studio.run([{ op: 'item.update', collection: c.id, id: i.id, ...o }], i.id + k)
  return <Lista nome={c.name} una={c.singular} qui={templateOf(doc, c.id)?.id === studio.s.view.id ? aperta : undefined} inizio={presa?.voce} tutte={() => studio.openItem(c.id)} rows={c.items.map(i => ({ id: i.id, name: i.name, draft: i.draft, cover: cover && (src(i) ? mini(src(i)) : ''), sub: fuori.map(f => i.values[f.key]).filter(Boolean).join(', ') }))} g={{
    move: (id, index) => run({ op: 'item.move', collection: c.id, id, index }), entra: id => studio.showItem(c.id, id), copia: id => copia(c, di(id)), via: id => run({ op: 'item.delete', collection: c.id, id }),
    // in fondo all'elenco, in bozza e già impaginata: sul sito non si vede finché non la accendi
    nuova: () => { const altre = c.items.map(i => i.values); let n = c.items.length + 1; while (c.items.some(i => i.name === `${c.singular} ${n}`)) n++; nasce(c, { id: uid('v'), name: `${c.singular} ${n}`, slug: '', draft: true, values: Object.fromEntries(c.fields.map(f => [f.key, segnaposto(f, altre)] as const).filter(([, v]) => v !== undefined)) }, c.items.length); studio.toast('Creata in bozza, con i segnaposto da sostituire.') },
    stato: id => { const i = di(id); return <div className="stato"><span>{i.draft ? 'Bozza' : 'Sul sito'}</span><Switch on={!i.draft} label={`${i.name} sul sito`} onChange={() => { const resta = c.fields.filter(f => eSegnaposto(f, i.values[f.key])).map(f => f.label); if (set(i, { draft: !i.draft }, 'd')) studio.toast(i.draft ? `Va sul sito quando pubblichi.${resta.length ? ` Restano segnaposto: ${resta.join(', ')}.` : ''}` : 'In bozza: sparisce dal sito quando pubblichi.') }} /></div> },
    campi: id => { const i = di(id), altre = c.items.filter(x => x !== i && !x.draft).map(x => x.values), manca = mancano(c.fields.map(f => ({ key: f.key, label: f.key })), i.values, altre), put = (k: string, v: any) => set(i, { values: { [k]: v } }, k)
      return <>{cover?.type === 'image' && <Riga label="Copertina" manca={manca.includes(cover.key) || eSegnaposto(cover, i.values[cover.key])}><Campo f={{ type: 'image', label: cover.label }} vuoto="" hints={[]} value={i.values[cover.key]} onChange={v => put(cover.key, v)} /></Riga>}
        <Riga label="Nome" cur={presa?.voce === id && presa.campo === '$name'}><Txt label="Nome della voce" value={i.name} onChange={name => set(i, rinomina(i, name), 'n')} /></Riga>
        {fuori.map(f => <Riga key={f.key} label={f.label} manca={manca.includes(f.key) || eSegnaposto(f, i.values[f.key])} cur={presa?.voce === id && presa.campo === f.key}>{f.list === 'words' ? <Words label={f.label} value={i.values[f.key] ?? ''} hints={suggeriti(altre.map(x => x[f.key]), true)} onChange={v => put(f.key, v)} /> : <Txt label={f.label} placeholder={vuotoDi(manca.includes(f.key))} hints={suggeriti(altre.map(x => x[f.key]))} value={i.values[f.key] ?? ''} onChange={v => put(f.key, v)} />}</Riga>)}</> },
  }} />
}
/** Progetti scritti dentro la pagina: stessi gesti, senza bozza perché non hanno una pagina loro. */
function DaElenco({ id, e }: { id: string; e: Elenco }) {
  const { doc, schema } = useStudio(), f = e.field.fields, testi = Object.keys(f).filter(k => /^text/.test(f[k].type)), main = e.field.itemLabel && testi.includes(e.field.itemLabel) ? e.field.itemLabel : testi[0], pochi = [...new Set([main, ...testi.filter(k => !e.items.some(v => String(v[k] ?? '').length > 80))])].filter(Boolean).slice(0, 3), pic = Object.keys(f).find(k => f[k].type === 'image')
  const put = (items: Record<string, any>[]) => studio.run(writeOps(doc!, schema, [{ id: e.id, path: e.path, value: items }])), entra = (i: string) => studio.set({ sel: null, dentro: `${id}/${i}` }), scrivi = (i: number, k: string, v: any) => studio.run(writeOps(doc!, schema, [{ id: e.id, path: `${e.path}.${i}.${k}`, value: v }]), `${e.id}${i}${k}`)
  return <Lista nome={e.label} una="Voce" tutte={() => studio.openItem(id)} rows={e.items.map((v, i) => { const s = copertina(f, v); return { id: String(i), name: titolo(e.field, v, i), cover: s && mini(s), sub: pochi.filter(k => k !== main).map(k => v[k]).filter(Boolean).join(', ') } })} g={{
    move: (i, to) => { const o = moveEntry(doc!, schema, voce(e, +i), to); if (o) studio.run(o) }, entra, via: i => studio.run(removeEntry(doc!, schema, voce(e, +i))),
    copia: i => { const { _i, _k, ...v } = e.items[+i]; void _i; void _k; if (put([...e.items.slice(0, +i + 1), structuredClone(main ? { ...v, [main]: `${v[main] ?? ''} copia`.trim() } : v), ...e.items.slice(+i + 1)])) entra(String(+i + 1)) },
    nuova: () => { const v = { ...blankLike(f, e.items[0]), ...Object.fromEntries(testi.map(k => [k, k === main ? `${f[k].label} ${e.items.length + 1}` : segnaposto({ key: k, label: f[k].label, type: 'text' }, e.items) ?? ''])) }; if (put([...e.items, conFoto(f, v, FOTO_VUOTA)])) { entra(String(e.items.length)); studio.toast('Aggiunta in fondo, con i segnaposto da sostituire.') } },
    campi: i => <>{pic && <Riga label="Copertina"><Campo f={f[pic]} vuoto="" hints={[]} value={e.items[+i]?.[pic]} onChange={v => scrivi(+i, pic, v)} /></Riga>}{pochi.map(k => <Riga key={k} label={f[k].label}><Campo f={f[k]} vuoto="Vuoto" hints={[]} value={e.items[+i]?.[k]} onChange={v => scrivi(+i, k, v)} /></Riga>)}</>,
  }} />
}
