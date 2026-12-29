import { useEffect, useMemo, useState } from 'react'
import { CalendarClock, X } from 'lucide-react'
import type { CmsDoc } from '../core/types.ts'
import { auditSite } from '../core/audit.ts'
import { changes, expand, notes, type Group } from '../core/publish.ts'
import { shown } from '../core/modules.ts'
import type { PlanInfo } from './adapter.ts'
import { useDialog } from './keys.tsx'
import { studio, useStudio } from './state.ts'

const GROUPS: [Group, string][] = [['pagine', 'Pagine'], ['voci', 'Voci delle collezioni'], ['comuni', 'In comune a tutto il sito']]
export const when = (t: number) => new Date(t).toLocaleString('it-IT', { weekday: 'short', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit', ...(new Date(t).getFullYear() === new Date().getFullYear() ? {} : { year: 'numeric' }) })
const local = (d: Date) => new Date(+d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 16)
const tomorrow = () => { const d = new Date(); d.setDate(d.getDate() + 1); d.setHours(9, 0, 0, 0); return local(d) }

/** Cosa va online e quando. Senza toccare nulla si comporta come prima: tutto, adesso. */
export function Publish({ close }: { close: () => void }) {
  const s = useStudio(), [online, setOnline] = useState<CmsDoc | null>(null), [off, setOff] = useState<Set<string>>(new Set()), [later, setLater] = useState(false), [at, setAt] = useState(tomorrow), [busy, setBusy] = useState(false), doc = s.doc!
  useEffect(() => { studio.settled().then(() => studio.api.online!()).then(setOnline, e => { studio.toast(e.message, true); close() }) }, [])
  const list = useMemo(() => online ? changes(online, doc) : [], [online, doc]), chosen = list.filter(c => !off.has(c.id)), ids = chosen.map(c => c.id), whole = chosen.length === list.length
  const pick = useMemo(() => online ? expand(online, doc, ids) : new Set<string>(), [online, doc, ids.join()]), tips = useMemo(() => online && !whole ? notes(online, doc, ids) : [], [online, doc, ids.join()])
  const errors = auditSite(doc).filter(i => i.level === 'errore' && (whole || pick.has(`p:${i.pageId}`))), here = studio.page && list.find(c => c.id === `p:${studio.page!.id}`), t = +new Date(at), bad = later && !(t > Date.now() + 60_000)
  const item = studio.itemRef(), voice = item && list.find(c => c.id === `i:${item.collection.id}/${item.item.id}`), one = voice ?? here, only = one && chosen.length === 1 && chosen[0].id === one.id
  const go = async () => { setBusy(true); const ok = await studio.publish({ ...(whole ? {} : { pick: ids }), ...(later ? { at: t } : {}) }); setBusy(false); if (ok) close() }
  const flip = (l: string[], on: boolean) => setOff(o => { const n = new Set(o); for (const x of l) on ? n.delete(x) : n.add(x); return n })
  return <div className="pop pub" {...useDialog(close)} aria-label="Pubblica"><div className="pub-h"><strong>Cosa metto online?</strong><button className="ic" aria-label="Chiudi" onClick={close}><X size={15} /></button></div>
    {!online ? <p className="help">Confronto la bozza con il sito online…</p> : <>
      {list.length > 1 && <div className="chips" role="group" aria-label="Scelta rapida"><button aria-pressed={whole} onClick={() => setOff(new Set())}>Tutto, {list.length}</button>{one && <button aria-pressed={!!only} onClick={() => setOff(new Set(list.filter(c => c !== one).map(c => c.id)))}>Solo {one.name}</button>}</div>}
      {!list.length ? <p className="help">Non c'è nulla che cambi per chi visita il sito.</p> : <div className="pub-l">{GROUPS.map(([g, l]) => { const x = list.filter(c => c.group === g), on = x.filter(c => !off.has(c.id)).length; return x.length > 0 && <div key={g} role="group" aria-label={l}>
        <label className="check pub-g"><input type="checkbox" checked={on === x.length} ref={e => { if (e) e.indeterminate = on > 0 && on < x.length }} onChange={e => flip(x.map(c => c.id), e.target.checked)} />{l}</label>
        {x.map(c => <label className="check pub-i" key={c.id}><input type="checkbox" checked={!off.has(c.id)} onChange={e => flip([c.id], e.target.checked)} /><span>{c.name}<small>{c.kind}</small></span>{c.id[0] === 'p' && c.id[1] === ':' && c.what === 'modificata' && <button className="mini" aria-label={`Confronta ${c.name}`} onClick={e => { e.preventDefault(); close(); studio.compare(c.id.slice(2)) }}>Confronta</button>}<em data-w={c.what}>{off.has(c.id) && pick.has(c.id) ? 'serve' : c.what}</em></label>)}</div> })}</div>}
      {tips.map(x => <p className="help" key={x}>{x}</p>)}
      {errors.length > 0 && <p className="warn">{errors.length === 1 ? 'C\'è un errore' : `Ci sono ${errors.length} errori`} da sistemare. <button className="link" onClick={() => { close(); studio.set({ panel: 'check' }) }}>Vedi il controllo</button></p>}
      {!s.guest && shown(doc, 'plans') && list.length > 0 && <div className="pub-w"><div className="seg" role="group" aria-label="Quando"><button aria-pressed={!later} onClick={() => setLater(false)}>Adesso</button><button aria-pressed={later} onClick={() => setLater(true)}>Programma</button></div>
        {later && <><input type="datetime-local" aria-label="Giorno e ora" value={at} min={local(new Date())} onChange={e => setAt(e.target.value)} /><p className={bad ? 'bad' : 'help'}>{bad ? 'Scegli un orario nel futuro.' : 'Esce com\'è adesso: quello che cambi dopo resta in bozza.'}</p></>}</div>}
      <div className="btns"><button className="btn" onClick={close}>Aspetta</button><button className="btn pri" disabled={busy || (list.length > 0 && !chosen.length) || bad} onClick={go}>{busy ? 'Un momento…' : later ? 'Programma' : whole ? errors.length ? 'Pubblica comunque' : 'Pubblica' : `Pubblica ${pick.size === 1 ? '1 modifica' : `${pick.size} modifiche`}`}</button></div></>}
    <Plans />
  </div>
}
/** Le pubblicazioni in attesa. */
export function Plans({ empty }: { empty?: boolean }) {
  const { plansAt, canPublish } = useStudio(), [l, set] = useState<PlanInfo[]>([]), load = () => studio.api.plans?.().then(set, () => {}); useEffect(() => { load() }, [plansAt])
  if (!l.length) return empty ? <p className="help">Nessuna pubblicazione programmata.</p> : null
  return <div className="plans"><h4>Programmate</h4>{l.map(p => <div className="plan" key={p.id}><CalendarClock size={15} /><span><strong>{when(p.at)}</strong><small>{p.names.slice(0, 3).join(', ')}{p.names.length > 3 ? ` e altre ${p.names.length - 3}` : ''}</small></span>{canPublish && <button className="mini" onClick={async () => { try { await studio.api.unplan!(p.id); studio.toast('Pubblicazione annullata: le modifiche restano in bozza.') } catch (e: any) { studio.toast(e.message, true) } studio.set({ plansAt: Date.now() }) }}>Annulla</button>}</div>)}</div>
}
