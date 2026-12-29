import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { ChartNoAxesColumn, ClipboardList, Eye, FileText, Flame, MousePointerClick, RefreshCw, SlidersHorizontal, Target, Trash2, X } from 'lucide-react'
import type { Goal, SiteStats } from '../core/types.ts'
import { attention, DEV, forms, goalCount, keyName, outName, pageName, sectionsOf, siteName, sum, top, brief, type Brief, type Dev, type Report, type Totals } from '../core/stats.ts'
import { find, roots, uid, walk } from '../core/ops.ts'
import { Check, Row, Sel, Txt } from './fields.tsx'
import { openSettings } from './common.ts'
import { studio, useStudio } from './state.ts'

const DAYS = [[1, 'Oggi'], [7, 'Ultimi 7 giorni'], [30, 'Ultimi 30 giorni'], [90, 'Ultimi 90 giorni'], [365, 'Ultimo anno']] as const
const n0 = (n: number) => Math.round(n).toLocaleString('it-IT'), pc = (n: number) => `${Math.round(n * 100)}%`
const time = (s: number) => s < 60 ? `${Math.round(s)} s` : `${Math.floor(s / 60)} min${Math.round(s % 60) ? ` ${Math.round(s % 60)} s` : ''}`
const views = (n: number) => `${n0(n)} ${n === 1 ? 'pagina vista' : 'pagine viste'}`, times = (n: number) => `${n0(n)} ${n === 1 ? 'volta' : 'volte'}`

const kept = new Map<string, { at: number; r: Report }>()
/** I numeri del periodo scelto. Restano un minuto: passare da una vista all'altra non li richiede di nuovo. */
function useReport() {
  const { span } = useStudio(), key = `${span.days} ${span.dev}`, [n, set] = useState(0), [err, setErr] = useState(''), old = kept.get(key)
  useEffect(() => { if (old && Date.now() - old.at < 60_000) return; let on = true; setErr(''); studio.api.stats!(span.days, span.dev).then(r => { kept.set(key, { at: Date.now(), r }); if (on) set(x => x + 1) }, e => { if (on) setErr(e.message) }); return () => { on = false } }, [key, n])
  return { r: old?.r, err, again: () => { kept.delete(key); set(x => x + 1) } }
}
const VIEWS = [['all', 'Panoramica', ChartNoAxesColumn], ['pages', 'Pagine', FileText], ['clicks', 'Clic', MousePointerClick], ['forms', 'Moduli', ClipboardList], ['goals', 'Obiettivi', Target], ['map', 'Mappa', Flame], ['client', 'Vista del cliente', Eye], ['setup', 'Raccolta', SlidersHorizontal]] as const
type View = (typeof VIEWS)[number][0]; let last: View = 'all'

export function Stats() {
  const { role, span, lock } = useStudio(), [at, setView] = useState<View>(last), view = lock && at === 'setup' ? 'all' : at, { r, err, again } = useReport(), full = role === 'full', go = (v: View) => { last = v; setView(v) }
  const put = (p: Partial<typeof span>) => studio.set({ span: { ...span, ...p } })
  const days = <Sel label="Periodo" value={String(span.days)} onChange={v => put({ days: +v })} options={DAYS.map(([v, label]) => ({ value: String(v), label }))} />
  const body = err ? <div className="empty"><p>{err}</p><button className="btn" onClick={again}>Riprova</button></div> : !r ? <div className="empty"><p role="status">Leggo i numeri…</p></div>
    : r.sql ? <div className="empty"><p>Su Supabase mancano le tabelle delle statistiche.</p><p className="help">Apri SQL Editor nel progetto e rilancia il file <code>cms/supabase.sql</code>. Quello che c'è già non si tocca.</p><button className="btn" onClick={again}>Ho fatto, riprova</button></div> : null
  if (!full || r?.brief) return <section className="settings stat" data-one aria-label="Statistiche"><div className="scroll"><div className="coll-h"><h3 className="big">Statistiche</h3><div className="stat-f">{days}</div></div>{body ?? <ForClient b={r!.brief!} />}</div></section>
  const P = { all: Overview, pages: Pages, clicks: Clicks, forms: Forms, goals: Goals, map: Maps, client: AsClient }[view as 'all']
  return <section className="settings coll stat" aria-label="Statistiche"><nav><h2>Statistiche</h2>{VIEWS.filter(v => !lock || v[0] !== 'setup').map(([v, l, I]) => <button key={v} aria-current={v === view || undefined} onClick={() => go(v)}><I size={15} /><span>{l}</span></button>)}</nav>
    <div className="scroll"><div className="coll-h"><h3 className="big">{VIEWS.find(v => v[0] === view)![1]}</h3>
      {view !== 'setup' && <div className="stat-f">{days}<Sel label="Dispositivo" value={span.dev} onChange={dev => put({ dev: dev as Dev | '' })} options={[{ value: '', label: 'Tutti i dispositivi' }, ...Object.entries(DEV).map(([value, label]) => ({ value, label }))]} /><button className="btn" aria-pressed={span.vs} title="Confronta con il periodo prima, lungo uguale" onClick={() => put({ vs: !span.vs })}>Confronto</button><button className="ic" aria-label="Aggiorna i numeri" title="Aggiorna" onClick={again}><RefreshCw size={14} /></button></div>}</div>
      {studio.api.demo && <p className="stat-x">Dati di esempio</p>}
      {view === 'setup' ? <Setup /> : body ?? (!sum(r!.now!.rows, 'view') && !['goals', 'map', 'client'].includes(view) ? <Nothing setup={() => go('setup')} /> : <P r={r!} go={go} />)}</div></section>
}
function Nothing({ setup }: { setup: () => void }) {
  const { doc } = useStudio(), off = doc!.site.stats?.base === 'off'
  return <div className="empty"><p>{off ? 'Le statistiche sono spente.' : 'Ancora nessuna visita in questo periodo.'}</p><p className="help">{off ? 'Accendile per iniziare a contare. Il passato non si può recuperare.' : 'Si contano dal momento in cui il sito è online con questa versione del CMS. Le tue visite dallo studio non contano.'}</p>{!studio.s.lock && <button className="btn" onClick={setup}>Cosa si raccoglie</button>}</div>
}

/* ---------- Pezzi ---------- */
const Delta = ({ now, old }: { now: number; old: number }) => { const { span } = useStudio(); if (!span.vs || !old) return null; const d = Math.round((now / old - 1) * 100); return <em>{d > 0 ? '+' : ''}{d}% sul periodo prima</em> }
/** Un elenco ordinato con la barra dietro: si confronta a colpo d'occhio, il numero resta scritto. */
function Bars({ list, max, empty, onPick }: { list: { key: string; name: ReactNode; sub?: ReactNode; n: number; say?: string; off?: boolean }[]; max?: number; empty: string; onPick?: (key: string) => void }) {
  const m = max ?? Math.max(1, ...list.map(x => x.n)); if (!list.length) return <p className="help">{empty}</p>
  return <ul className="bars">{list.map(x => { const inner = <><span className="bars-t"><span>{x.name}{x.sub && <small>{x.sub}</small>}</span><b>{x.say ?? n0(x.n)}</b></span><i style={{ width: `${Math.min(1, x.n / m) * 100}%` }} /></>; return <li key={x.key}>{onPick && !x.off ? <button onClick={() => onPick(x.key)}>{inner}</button> : <div>{inner}</div>}</li> })}</ul>
}
const LABEL = { arr: 'Arrivi', view: 'Pagine viste', time: 'Tempo attivo', form: 'Moduli inviati' } as const
type Metric = keyof typeof LABEL
/** Un giorno alla volta: la linea blu è il periodo scelto, quella grigia il periodo prima. */
function Chart({ r, m }: { r: Report; m: Metric }) {
  const { span } = useStudio(), box = useRef<HTMLDivElement>(null), [at, setAt] = useState<number | null>(null), days = r.days!, N = days.length
  const line = (t: Totals, days: string[]) => { const d = new Map<string, { n: number; s: number; f: number; v: number }>(); for (const x of t.days) { const o = d.get(x.day) ?? { n: 0, s: 0, f: 0, v: 0 }; if (x.k === 'arr') o.n += x.n; if (x.k === 'view') { o.v += x.n; o.s += x.s } if (x.k === 'fo') o.f += x.n; d.set(x.day, o) } return days.map(k => { const o = d.get(k); return !o ? 0 : m === 'arr' ? o.n : m === 'view' ? o.v : m === 'form' ? o.f : o.v ? o.s / o.v : 0 }) }
  const back = (k: string) => { const t = new Date(`${k}T12:00:00Z`); t.setUTCDate(t.getUTCDate() - N); return t.toISOString().slice(0, 10) }
  const now = useMemo(() => line(r.now!, days), [r, m]), old = useMemo(() => span.vs ? line(r.before!, days.map(back)) : null, [r, m, span.vs])
  const hi = Math.max(1, ...now, ...old ?? []), step = [1, 2, 2.5, 5, 10].map(k => k * 10 ** Math.floor(Math.log10(hi / 3 || 1))).find(s => s * 3 >= hi && (m === 'time' || s >= 1 && Number.isInteger(s))) ?? Math.ceil(hi / 3), max = step * 3
  const x = (i: number) => N < 2 ? 50 : i / (N - 1) * 100, y = (v: number) => 100 - v / max * 100, path = (l: number[]) => l.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(2)} ${y(v).toFixed(2)}`).join(''), say = (v: number) => m === 'time' ? time(v) : n0(v), day = (k: string, long = false) => new Date(`${k}T12:00:00`).toLocaleDateString('it-IT', long ? { weekday: 'short', day: 'numeric', month: 'short' } : { day: 'numeric', month: 'short' })
  if (N < 2) return null
  const pick = (cx: number) => { const b = box.current!.getBoundingClientRect(); setAt(Math.max(0, Math.min(N - 1, Math.round((cx - b.left) / b.width * (N - 1))))) }
  return <div className="sec chart"><div className="chart-h"><h3>{LABEL[m]} al giorno</h3>{old && <p className="chart-l"><span><i />Questo periodo</span><span><i data-old="" />Periodo prima</span></p>}</div>
    <div className="chart-b"><div className="chart-y" aria-hidden="true">{[3, 2, 1, 0].map(k => <span key={k}>{m === 'time' ? time(step * k) : n0(step * k)}</span>)}</div>
      <div className="chart-p" ref={box} tabIndex={0} role="img" aria-label={`${LABEL[m]} al giorno, da ${day(days[0])} a ${day(days[N - 1])}. Frecce per leggere un giorno.${at === null ? '' : ` ${day(days[at], true)}: ${say(now[at])}.`}`} onPointerMove={e => pick(e.clientX)} onPointerDown={e => pick(e.clientX)} onPointerLeave={() => setAt(null)} onBlur={() => setAt(null)} onKeyDown={e => { const d = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0; if (d) { e.preventDefault(); e.stopPropagation(); setAt(Math.max(0, Math.min(N - 1, (at ?? (d > 0 ? -1 : N)) + d))) } }}>
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">{[0, 1, 2, 3].map(k => <line key={k} x1="0" x2="100" y1={k * 100 / 3} y2={k * 100 / 3} />)}{old && <path d={path(old)} data-old="" />}<path d={path(now)} /></svg>
        {at !== null && <><i className="chart-c" style={{ left: `${x(at)}%` }} /><i className="chart-d" style={{ left: `${x(at)}%`, top: `${y(now[at])}%` }} /><div className="chart-t" data-end={x(at) > 60 || undefined} style={{ left: `${x(at)}%` }}><small>{day(days[at], true)}</small><b>{say(now[at])}</b>{old && <span>{say(old[at])} il {day(back(days[at]))}</span>}</div></>}</div>
      <div className="chart-x" aria-hidden="true"><span>{day(days[0])}</span>{N > 6 && <span>{day(days[Math.floor((N - 1) / 2)])}</span>}<span>{day(days[N - 1])}</span></div></div>
    <details className="more"><summary>Vedi i numeri</summary><div className="chart-n"><table><thead><tr><th>Giorno</th><th>{LABEL[m]}</th>{old && <th>Periodo prima</th>}</tr></thead><tbody>{days.map((d, i) => <tr key={d}><td>{day(d, true)}</td><td>{say(now[i])}</td>{old && <td>{say(old[i])}</td>}</tr>).reverse()}</tbody></table></div></details></div>
}

/* ---------- Viste ---------- */
type P = { r: Report; go: (v: View) => void }
function Overview({ r, go }: P) {
  const { doc, span } = useStudio(), now = r.now!.rows, old = r.before!.rows, [m, setM] = useState<Metric>('arr'), goals = doc!.site.stats?.goals ?? [], v = sum(now, 'view'), ov = sum(old, 'view'), avg = (t: number, n: number) => n ? t / n : 0
  const sent = (l: typeof now) => forms(l).reduce((a, f) => a + f.sent, 0), all = (l: typeof now) => goals.reduce((a, g) => a + goalCount(l, g), 0)
  const T: [Metric | 'goal', string, number, number, string?][] = [['arr', 'Arrivi', sum(now, 'arr'), sum(old, 'arr')], ['view', 'Pagine viste', v, ov], ['time', 'Tempo attivo per pagina', avg(sum(now, 'view', 's'), v), avg(sum(old, 'view', 's'), ov)], ['goal', 'Obiettivi raggiunti', all(now), all(old)], ['form', 'Moduli inviati', sent(now), sent(old)]]
  return <>
    <div className="tiles" role="group" aria-label="Numeri principali">{T.map(([k, l, n, o]) => <button key={k} aria-pressed={k === m && span.days > 1} onClick={() => k === 'goal' ? go('goals') : setM(k)}><span>{l}</span><strong>{k === 'time' ? time(n) : k === 'goal' && !goals.length ? 'Scegli' : n0(n)}</strong><Delta now={n} old={o} /></button>)}</div>
    <Chart r={r} m={m} />
    <div className="stat-2"><div className="sec"><h3>Pagine più viste</h3><Bars empty="Ancora nessuna." list={top(now, 'view', x => x.p).slice(0, 6).map(x => ({ key: x.key, name: pageName(doc!, x.key), n: x.n }))} onPick={k => { chosen = k; go('pages') }} /></div>
      <div className="sec"><h3>Da dove arrivano</h3><Bars empty="Ancora nessuno." list={top(now, 'arr', x => siteName(x.e)).slice(0, 6).map(x => ({ key: x.key, name: x.key, n: x.n }))} /></div>
      <div className="sec"><h3>Dispositivi</h3><Bars max={v || 1} empty="Ancora nessuno." list={top(now, 'view', x => x.d).map(x => ({ key: x.key, name: DEV[x.key as Dev], n: x.n, say: pc(x.n / v) }))} /></div></div>
    <p className="stat-n">Su {views(v)}. Un arrivo è una visita che inizia da fuori: qui nessuno viene riconosciuto, quindi chi torna conta di nuovo. Chi blocca gli script non si vede.</p>
    {r.now!.full && <p className="stat-n">In almeno un giorno si è raggiunto il limite di conteggi del piano gratuito di Cloudflare: da lì in poi le visite di quel giorno non sono contate.</p>}
    {r.detail && <Consent r={r} total={v} />}
  </>
}
/** Quello che si sa solo di chi ha accettato. */
function Consent({ r, total }: { r: Report; total: number }) {
  const { doc } = useStudio(), d = r.detail!
  return <><h3 className="big stat-h">Con il consenso</h3>
    {!d.views ? <div className="sec"><p className="help">Ancora nessuno ha accettato in questo periodo.</p></div> : <>
      <div className="tiles" data-still=""><div><span>Visitatori unici</span><strong>{n0(d.people)}</strong></div><div><span>Tornati più volte</span><strong>{n0(d.back)}</strong><em>{pc(d.back / Math.max(1, d.people))} dei visitatori</em></div><div><span>Pagine per visita</span><strong>{(d.views / Math.max(1, d.visits)).toLocaleString('it-IT', { maximumFractionDigits: 1 })}</strong></div></div>
      <div className="sec"><h3>Da una pagina all'altra</h3><Bars empty="Nessuno è passato a un'altra pagina." list={d.paths.slice(0, 8).map(p => ({ key: `${p.from} ${p.to}`, name: `${pageName(doc!, p.from)} → ${pageName(doc!, p.to)}`, n: p.n }))} /></div>
      <p className="stat-n">Su {views(d.views)} di chi ha accettato{total >= d.views ? `, il ${pc(d.views / total)} del totale` : ''}.{d.capped ? ' Sono le più recenti: il periodo ne contiene di più.' : ''}</p></>}</>
}
let chosen = ''
function Pages({ r }: P) {
  const { doc, schema } = useStudio(), rows = r.now!.rows, list = top(rows, 'view', x => x.p), [cur, set] = useState(chosen || list[0]?.key || ''), out = new Map(top(rows, 'exit', x => x.p).map(x => [x.key, x.n])), into = (k: string) => rows.reduce((a, x) => x.k === 'arr' && x.p === k ? a + x.n : a, 0)
  useEffect(() => { chosen = '' }, [])
  return <><p className="stat-n">Apri una pagina per vedere fin dove arriva chi la guarda.</p>{list.map(p => { const on = p.key === cur, secs = on ? attention(doc!, schema, p.key, rows) : [], order = on && r.detail ? r.detail.orders?.[p.key] : undefined; return <div className="stat-p" key={p.key} data-on={on || undefined}><button aria-expanded={on} onClick={() => set(on ? '' : p.key)}><strong>{pageName(doc!, p.key)}</strong><span><b>{n0(p.n)}</b> viste</span><span><b>{time(p.s / Math.max(1, p.n))}</b> attivi</span><span><b>{n0(into(p.key))}</b> arrivi</span><span><b>{n0(out.get(p.key) ?? 0)}</b> uscite</span></button>
    {on && <div className="sec"><h3>Sezioni, dall'alto in basso<span><button className="mini" onClick={() => studio.openHeat(p.key)}><Flame size={13} />Vedi sulla pagina</button></span></h3><Bars max={1} empty="La pagina non ha sezioni." list={secs.map(s => ({ key: s.id, name: s.name, sub: s.n ? `ci restano ${time(s.secs)}` : undefined, n: s.reach, say: pc(s.reach) }))} onPick={k => jump(k, p.key)} />{order && <p className="help">Il giro più comune tra chi ha accettato: {order.map(id => secs.find(s => s.id === id)?.name ?? '').filter(Boolean).join(' → ')}.</p>}</div>}</div> })}
    <p className="stat-n">La percentuale dice quante volte la sezione è entrata bene nello schermo. Il tempo conta solo i secondi in cui la pagina era davvero in uso.</p></>
}
/** Porta all'elemento nella pagina, aprendola se serve. */
function jump(key: string, page?: string) {
  const [id, sub = ''] = key.split('|'), doc = studio.s.doc!, h = find(doc, id); if (!h) return studio.toast('Questo elemento non c\'è più.', true)
  const [a, item] = (page ?? '').split('/'); if (item) studio.showItem(a, item)
  const path = sub && !/^(embed$|\w+:)/.test(sub) ? sub : null, at = h.owner.kind === 'page' ? h.owner.id : null
  if (h.owner.kind === 'component') { const host = doc.pages.find(p => (!a || p.id === a) && JSON.stringify(p.root).includes(`"ref":"${h.owner.id}"`)) ?? doc.pages.find(p => JSON.stringify(p.root).includes(`"ref":"${h.owner.id}"`)); let sel = ''; if (host) walk(host.root, n => { if (!sel && n.props.ref === h.owner.id) sel = n.id }); if (host && sel) { studio.set({ view: { kind: 'page', id: host.id }, mode: 'edit', sel, inner: id, path }); setTimeout(() => studio.post({ t: 'scroll', id: sel, inner: id, path }), 250); return } }
  studio.set({ view: at ? { kind: 'page', id: at } : { kind: 'component', id: h.owner.id }, mode: 'edit', sel: id, inner: null, path }); setTimeout(() => studio.post({ t: 'scroll', id, path }), 250)
}
function Clicks({ r }: P) {
  const { doc, schema } = useStudio(), rows = r.now!.rows, [k, set] = useState<'clk' | 'rage' | 'dead' | 'out'>('clk'), list = top(rows, k, x => x.e), pageOf = (key: string) => top(rows.filter(x => x.k === k && x.e === key), k, x => x.p)[0]?.key
  const SAY = { clk: 'Pulsanti e link, dal più cliccato. Un clic sulla riga porta all\'elemento.', rage: 'Tre o più clic veloci nello stesso punto: di solito qualcosa sembra rotto o troppo lento.', dead: 'Clic su qualcosa che sembra cliccabile ma non fa niente: spesso un\'immagine o un titolo a cui manca un link.', out: 'Telefono, email, WhatsApp e siti esterni aperti dalle tue pagine.' }
  return <><div className="stat-s"><div className="seg" role="group" aria-label="Tipo di clic">{([['clk', 'Più cliccati'], ['rage', 'Ripetuti'], ['dead', 'A vuoto'], ['out', 'Contatti e siti']] as const).map(([v, l]) => <button key={v} aria-pressed={k === v} onClick={() => set(v)}>{l}</button>)}</div></div>
    <div className="sec"><p className="help">{SAY[k]}</p><Bars empty={k === 'clk' || k === 'out' ? 'Ancora nessun clic.' : 'Nessuno, bene così.'} list={list.slice(0, 40).map(x => { if (k === 'out') return { key: x.key, name: outName(x.key), n: x.n, off: true }; const m = keyName(doc!, schema, x.key); return { key: x.key, name: m.name, sub: m.where, n: x.n, off: m.gone } })} onPick={key => jump(key, pageOf(key))} /></div>
    <p className="stat-n">Su {views(sum(rows, 'view'))}.</p></>
}
function Forms({ r }: P) {
  const { doc, schema } = useStudio(), l = forms(r.now!.rows), stops = r.detail?.stops ?? []
  if (!l.length) return <div className="empty"><p>In questo periodo nessuno ha visto un modulo.</p><p className="help">I moduli si riconoscono da soli nelle pagine. Con il comando <code>/cms-adatta</code> Claude dà loro un nome e segna quando l'invio riesce.</p></div>
  return <>{l.map(f => { const m = keyName(doc!, schema, f.key), s = stops.filter(x => x.form === f.key); return <div className="sec" key={f.key}><h3>{m.name}<span><button className="mini" disabled={m.gone} onClick={() => jump(f.key)}>Vai al modulo</button></span></h3><p className="help">{m.where}</p>
    {f.outside ? <><Bars max={f.seen} empty="" list={[{ key: 's', name: 'Visto', n: f.seen }]} /><p className="help">È un servizio esterno: si vede quante volte compare, non cosa succede dentro.</p></> : <>
      <Bars max={Math.max(f.seen, f.started, f.sent, 1)} empty="" list={[{ key: 's', name: 'Visto', n: f.seen }, { key: 'i', name: 'Iniziato', sub: f.seen ? `${pc(f.started / f.seen)} di chi lo vede` : undefined, n: f.started }, { key: 'o', name: f.sure ? 'Inviato con successo' : 'Invio provato', sub: f.started ? `${pc(f.sent / f.started)} di chi inizia` : undefined, n: f.sent }]} />
      {!f.sure && f.sent > 0 && <p className="help">Conta i tentativi: questo modulo non dice ancora quando l'invio riesce. Lo aggiunge Claude con <code>/cms-adatta</code>.</p>}
      {r.detail && (s.length ? <><h4>Dove ci si ferma, tra chi ha accettato</h4><Bars empty="" list={s.slice(0, 6).map(x => ({ key: x.field, name: x.field.replace(/[-_]+/g, ' '), n: x.n }))} /></> : f.started > f.sent && <p className="help">Nessuno, tra chi ha accettato, si è fermato a metà.</p>)}</>}</div> })}
    <p className="stat-n">Quello che viene scritto nei campi non si registra mai.</p></>
}
const WHAT: Record<Goal['on'], string> = { out: 'Clic su un contatto', click: 'Clic su un pulsante o link', form: 'Modulo inviato', page: 'Pagina aperta', section: 'Sezione raggiunta' }
/** Tutto ciò che può essere un obiettivo di quel tipo, con un nome leggibile. */
function targets(on: Goal['on'], r: Report | undefined): { value: string; label: string }[] {
  const { doc: d, schema } = studio.s, doc = d!, rows = r?.now?.rows ?? [], uniq = new Map<string, string>(), named = (key: string) => { const m = keyName(doc, schema, key); return m.gone ? '' : `${m.name} (${m.where})` }
  if (on === 'out') { for (const [k, l] of [['any', 'Telefono, email o WhatsApp'], ['wa', 'WhatsApp'], ['tel', 'Telefono'], ['mail', 'Email']]) uniq.set(k, l); for (const x of top(rows, 'out', x => x.e)) if (!uniq.has(x.key)) uniq.set(x.key, outName(x.key)) }
  if (on === 'page') { for (const p of doc.pages) if (p.kind !== 'collection') uniq.set(p.id, p.title) }
  if (on === 'form') { uniq.set('any', 'Qualunque modulo'); for (const f of forms(rows)) if (!f.outside) uniq.set(f.key, named(f.key)) }
  if (on === 'section') for (const p of doc.pages) for (const s of sectionsOf(doc, schema, p)) if (!uniq.has(s.id)) uniq.set(s.id, `${p.title}: ${s.name}`)
  if (on === 'click') { for (const x of top(rows, 'clk', x => x.e).slice(0, 60)) uniq.set(x.key, named(x.key)); for (const o of roots(doc)) walk(o.root, n => { if (['button', 'link'].includes(n.type) && !uniq.has(n.id)) uniq.set(n.id, named(n.id)) }) }
  return [...uniq].filter(([, l]) => l).map(([value, label]) => ({ value, label: label.slice(0, 80) }))
}
function Goals({ r }: P) {
  const { doc, lock } = useStudio(), goals = doc!.site.stats?.goals ?? [], now = r.now!.rows, old = r.before!.rows, arr = sum(now, 'arr'), [edit, setEdit] = useState<Goal | null>(null), opts = useMemo(() => edit ? targets(edit.on, r) : [], [edit?.on, r])
  const start = (on: Goal['on'] = 'out'): Goal => ({ id: uid('g'), name: '', on, target: targets(on, r)[0]?.value ?? '' })
  const save = () => { if (edit && studio.run([{ op: 'goal.set', goal: { ...edit, name: edit.name.trim() || opts.find(o => o.value === edit.target)?.label.slice(0, 80) || WHAT[edit.on] } }])) setEdit(null) }
  return <>{!goals.length && !edit && <div className="empty"><p>Un obiettivo è quello che vuoi che succeda: una chiamata, un modulo inviato, qualcuno che arriva ai prezzi.</p></div>}
    {goals.map(g => { const n = goalCount(now, g), from = r.detail?.goals[g.id] ?? []; return <div className="sec" key={g.id}><h3>{g.name}<span hidden={lock}><button className="mini" onClick={() => setEdit(g)}>Modifica</button><button className="ic" aria-label={`Elimina l'obiettivo ${g.name}`} onClick={() => studio.run([{ op: 'goal.delete', id: g.id }])}><Trash2 size={13} /></button></span></h3>
      <div className="goal"><strong>{times(n)}</strong><Delta now={n} old={goalCount(old, g)} />{arr > 0 && <span>{(n / arr * 100).toLocaleString('it-IT', { maximumFractionDigits: 1 })} ogni 100 arrivi</span>}</div>
      <p className="help">{WHAT[g.on]}: {targets(g.on, r).find(o => o.value === g.target)?.label ?? 'non esiste più, scegline un altro'}</p>
      {from.length > 0 && <><h4>Da dove arriva chi lo raggiunge, tra chi ha accettato</h4><Bars empty="" list={from.map(x => ({ key: x.ref, name: siteName(x.ref), n: x.n }))} /></>}</div> })}
    {edit ? <form className="sec form" onSubmit={e => { e.preventDefault(); save() }}><h3>{goals.some(g => g.id === edit.id) ? 'Modifica obiettivo' : 'Nuovo obiettivo'}</h3>
      <Row label="Cosa deve succedere" stack><Sel label="Cosa deve succedere" value={edit.on} onChange={on => setEdit({ ...start(on as Goal['on']), id: edit.id, name: edit.name })} options={Object.entries(WHAT).map(([value, label]) => ({ value, label }))} /></Row>
      <Row label="Quale" stack><Sel label="Quale" value={edit.target} onChange={target => setEdit({ ...edit, target })} options={[...(opts.some(o => o.value === edit.target) ? [] : [{ value: edit.target, label: 'Scegli' }]), ...opts]} /></Row>
      <Row label="Nome" stack><Txt label="Nome dell'obiettivo" value={edit.name} placeholder={opts.find(o => o.value === edit.target)?.label ?? ''} onChange={name => setEdit({ ...edit, name: name.slice(0, 80) })} /></Row>
      <div className="btns"><button type="button" className="btn" onClick={() => setEdit(null)}>Annulla</button><button className="btn pri" disabled={!edit.target}>Salva</button></div></form>
      : !lock && <div className="sec"><div className="btns"><button className="btn pri" onClick={() => setEdit(start())}>Nuovo obiettivo</button></div><p className="help">Vale anche per il passato: i clic e le pagine sono già contati. Non serve pubblicare.</p></div>}</>
}
function Maps({ r }: P) {
  const { doc } = useStudio(), l = top(r.now!.rows, 'view', x => x.p)
  return <div className="sec"><p className="help">Scegli una pagina: si apre com'è online, con sopra i clic, l'attenzione o i clic a vuoto. I segni seguono gli elementi, anche se sposti qualcosa.</p><Bars empty="Ancora nessuna pagina vista in questo periodo." list={l.map(x => ({ key: x.key, name: pageName(doc!, x.key), n: x.n, say: views(x.n) }))} onPick={k => studio.openHeat(k)} /></div>
}

/** Cosa si raccoglie, detto per esteso: chi gestisce il sito deve poterlo raccontare nell'informativa. */
function Setup() {
  const { doc } = useStudio(), s = doc!.site.stats ?? {}, base = s.base ?? 'on', put = (p: Partial<SiteStats>) => { const next: Record<string, unknown> = { ...s, ...p }; for (const k of Object.keys(next)) if (next[k] === undefined) delete next[k]; studio.run([{ op: 'site.update', site: { stats: next as SiteStats } }]) }
  return <><div className="sec"><h3>Statistiche di base</h3><div className="roles" role="radiogroup" aria-label="Statistiche di base">{([['on', 'Sempre attive', 'Somme senza riconoscere nessuno. Niente cookie, niente salvataggi, nessun codice personale.'], ['consent', 'Solo dopo il consenso', 'Le stesse somme, ma solo per chi accetta nel banner.'], ['off', 'Spente', 'Non si raccoglie nulla. I numeri già contati restano.']] as const).map(([k, l, h]) => <button key={k} role="radio" aria-checked={base === k} onClick={() => put({ base: k === 'on' ? undefined : k })}><span><strong>{l}</strong><small>{h}</small></span></button>)}</div>
      <p className="help">Pagine viste, arrivi e provenienza, dispositivo, tempo e arrivo su ogni sezione, clic, moduli visti e inviati. Si conservano 24 mesi.</p></div>
    <div className="sec"><h3>Statistiche dettagliate</h3><Check label="Raccoglile da chi accetta nel banner" value={!!s.detail} onChange={v => put({ detail: v || undefined })} />
      <p className="help">Visitatori unici e di ritorno, percorsi, punto esatto dei clic per la mappa, campo in cui ci si ferma. Serve un codice casuale nel browser, che si cancella se la persona cambia idea.</p>
      {s.detail && <><Row label="Si conservano per"><Sel label="Si conservano per" value={String(s.days ?? 90)} onChange={v => put({ days: +v === 90 ? undefined : +v as 30 | 180 })} options={[30, 90, 180].map(d => ({ value: String(d), label: `${d} giorni` }))} /></Row></>}
      {(s.detail || s.base === 'consent') && <div className="btns"><button className="btn" onClick={() => openSettings('track')}>Stilizza il banner</button></div>}</div>
    <div className="sec"><p className="help">Mai registrati: cosa si scrive nei campi, l'indirizzo IP, il video della visita. Se il browser chiede di non essere tracciato, le statistiche dettagliate restano spente.</p><p className="help">Valgono dopo aver pubblicato. È uno strumento, non un parere legale: prima di usarle fai controllare informativa e impostazioni a chi segue la privacy.</p></div></>
}

/** Per chi gestisce il sito: cosa vede chi ha il ruolo Contenuti. */
function AsClient({ r }: P) { const { doc, schema, span } = useStudio(); return <><p className="stat-n">Chi ha il ruolo Contenuti vede solo questo: il resto non parte nemmeno dal server.</p><ForClient b={brief(doc!, schema, r.now!, r.before!, span.days)} /></> }
function ForClient({ b }: { b: Brief }) {
  const L: [string, string, string?][] = [['Arrivi sul sito', n0(b.arrivals)], ['Pagina più vista', b.page?.name ?? 'Nessuna', b.page ? times(b.page.n) : undefined], ['Pulsante più cliccato', b.click?.name ?? 'Nessuno', b.click ? times(b.click.n) : undefined], ['Contatti ricevuti', n0(b.contacts), 'Telefono, email, WhatsApp e moduli'], ['Dispositivo principale', b.device?.name ?? 'Nessuno', b.device ? `${pc(b.device.share)} delle pagine viste` : undefined]]
  return <><p className="stat-w">{b.words}</p><dl className="five">{L.map(([k, v, h]) => <div key={k}><dt>{k}</dt><dd>{v}{h && <small>{h}</small>}</dd></div>)}</dl></>
}

/* ---------- La mappa ---------- */
export function HeatBar() {
  const s = useStudio(), h = s.heat!, { r, err } = useReport(), [show, set] = useState<'clk' | 'sec' | 'dead'>('clk'), [pts, setPts] = useState<{ key: string; views: number; pts: [string, number, number, 0 | 1][] } | null>(null), dev = s.span.dev || 'd', key = `${s.span.days} ${dev} ${h.page}`
  const rows = useMemo(() => (r?.now?.rows ?? []).filter(x => x.p === h.page), [r, h.page]), seen = sum(rows, 'view'), some = !!r?.detail?.views
  useEffect(() => { if (!some || !studio.api.statsMap) return; let on = true; studio.api.statsMap(s.span.days, dev, h.page).then(m => { if (on) setPts({ key, ...m }) }, () => {}); return () => { on = false } }, [key, some])
  const dots = pts?.key === key ? pts : null, l = useMemo(() => show === 'sec' ? [] : top(rows, show, x => x.e).slice(0, 60), [rows, show])
  useEffect(() => {
    const marks = show === 'sec' ? attention(h.online, s.schema, h.page, rows).map(x => ({ key: x.id, label: `${pc(x.reach)} arriva qui${x.n ? `, ${time(x.secs)}` : ''}`, hot: x.reach })) : l.map(x => ({ key: x.key, label: n0(x.n), hot: x.n / (l[0]?.n || 1) }))
    studio.set({ heat: { ...studio.s.heat!, draw: { show, marks, pts: show === 'sec' ? [] : (dots?.pts ?? []).filter(p => show === 'clk' || p[3]) } } })
  }, [show, rows, dots])
  const list = top(r?.now?.rows ?? [], 'view', x => x.p)
  return <footer className="crumbs cmp heat">
    <div className="seg" role="group" aria-label="Cosa mostra la mappa">{([['clk', 'Clic'], ['sec', 'Attenzione'], ['dead', 'Clic a vuoto']] as const).map(([k, t]) => <button key={k} aria-pressed={show === k} onClick={() => set(k)}>{t}</button>)}</div>
    <Sel label="Pagina" value={h.page} onChange={p => studio.openHeat(p)} options={[...(list.some(x => x.key === h.page) ? [] : [{ value: h.page, label: pageName(h.online, h.page) }]), ...list.map(x => ({ value: x.key, label: pageName(h.online, x.key) }))]} />
    <Sel label="Dispositivo" value={dev} onChange={d => studio.set({ span: { ...s.span, dev: d as Dev }, device: ({ d: 'base', t: 'tablet', m: 'mobile' } as const)[d as Dev] })} options={Object.entries(DEV).map(([value, label]) => ({ value, label }))} />
    <Sel label="Periodo" value={String(s.span.days)} onChange={v => studio.set({ span: { ...s.span, days: +v } })} options={DAYS.map(([v, label]) => ({ value: String(v), label }))} />
    <span className="cmp-t">{err || (!r ? 'Leggo i numeri…' : !seen ? `Nessuna visita da ${DEV[dev].toLowerCase()} in questo periodo.` : `Su ${views(seen)}${show !== 'sec' && dots?.pts.length ? `. I punti sono di chi ha accettato: ${views(dots.views)}` : ''}${studio.api.demo ? '. Dati di esempio' : ''}`)}</span>
    <span className="push" /><button className="btn" onClick={() => studio.set({ heat: null, device: 'base', panel: 'stats' })}><X size={13} />Chiudi</button>
  </footer>
}
