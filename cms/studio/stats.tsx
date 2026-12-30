import { minuscolo } from '../core/lingua.ts'
import { useEffect, useMemo, useState } from 'react'
import { ChartNoAxesColumn, ClipboardList, Eye, FileText, Flame, MousePointerClick, RefreshCw, SlidersHorizontal, Target, Trash2, X } from 'lucide-react'
import type { Goal, SiteStats } from '../core/types.ts'
import { attention, counting, DEV, forms, goalCount, keyName, outName, pageName, sectionsOf, siteName, sum, top, brief, type Brief, type Dev, type Report, type Totals } from '../core/stats.ts'
import { Bars, Calendar, Card, Cols, dayName, Flow, Funnel, Grid, n0, n1, None, pc, Reach, Scale, Spark, Split, time, Trend } from './charts.tsx'
import { find, roots, uid, walk } from '../core/ops.ts'
import { Check, Row, Sel, Txt } from './fields.tsx'
import { example } from './esempio.ts'
import { openSettings } from './common.ts'
import { studio, useStudio } from './state.ts'

const DAYS = [[1, 'Oggi'], [7, 'Ultimi 7 giorni'], [30, 'Ultimi 30 giorni'], [90, 'Ultimi 90 giorni'], [365, 'Ultimo anno']] as const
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
/** Il colore di un dispositivo non cambia mai, in nessun grafico. */
const TINT = { m: 1, d: 2, t: 3 } as const, DEVS = ['m', 'd', 't'] as const

export function Stats() {
  const { role, span, lock, doc, schema } = useStudio(), [at, setView] = useState<View>(last), view = lock && at === 'setup' ? 'all' : at, { r, err, again } = useReport(), full = role === 'full' || role === 'seo', go = (v: View) => { last = v; setView(v); if (v === 'client' && span.dev) put({ dev: '' }) }, s = doc!.site.stats
  const put = (p: Partial<typeof span>) => studio.set({ span: { ...span, ...p } })
  const days = <Sel label="Periodo" value={String(span.days)} onChange={v => put({ days: +v })} options={DAYS.map(([v, label]) => ({ value: String(v), label }))} />
  const body = err ? <div className="empty"><p>{err}</p><button className="btn" onClick={again}>Riprova</button></div> : !r ? <div className="empty"><p role="status">Leggo i numeri…</p></div>
    : r.sql ? <div className="empty"><p>Su Supabase mancano le tabelle delle statistiche.</p><p className="help">Apri SQL Editor nel progetto e rilancia il file <code>cms/supabase.sql</code>. Quello che c'è già non si tocca.</p><button className="btn" onClick={again}>Ho fatto, riprova</button></div> : null
  const demo = studio.api.demo && <p className="stat-x">Dati di esempio</p>
  if (!full || r?.brief) return <section className="settings stat" data-one aria-label="Dashboard"><div className="scroll"><div className="coll-h"><h3 className="big">Dashboard</h3><div className="stat-f">{days}</div></div>{demo}{body ?? <ForClient b={r!.brief!} />}</div></section>
  // mai decise: non si conta niente finché una persona non sceglie. Intanto, come nei periodi vuoti, si vede com'è fatta con numeri di esempio
  const never = s?.base === undefined && !s?.detail, shows = ['all', 'pages', 'clicks', 'forms'].includes(view), finto = shows && (never || (!body && !sum(r!.now!.rows, 'view')))
  const P = { all: Overview, pages: Pages, clicks: Clicks, forms: Forms, goals: Goals, map: Maps, client: AsClient }[view as 'all']
  return <section className="settings coll stat" aria-label="Dashboard"><nav><h2>Dashboard</h2>{VIEWS.filter(v => !lock || v[0] !== 'setup').map(([v, l, I]) => <button key={v} aria-current={v === view || undefined} onClick={() => go(v)}><I size={15} /><span>{l}</span></button>)}</nav>
    <div className="scroll"><div className="coll-h"><h3 className="big">{VIEWS.find(v => v[0] === view)![1]}</h3>
      {view !== 'setup' && <div className="stat-f">{days}{view !== 'client' && <Sel label="Dispositivo" value={span.dev} onChange={dev => put({ dev: dev as Dev | '' })} options={[{ value: '', label: 'Tutti i dispositivi' }, ...Object.entries(DEV).map(([value, label]) => ({ value, label }))]} />}{view !== 'client' && <button className="btn" aria-pressed={span.vs} title="Confronta con il periodo prima, lungo uguale" onClick={() => put({ vs: !span.vs })}>Confronto</button>}<button className="ic" aria-label="Aggiorna i numeri" title="Aggiorna" onClick={again}><RefreshCw size={14} /></button></div>}</div>
      {demo}
      {view === 'setup' ? never ? <Start /> : <Setup /> : finto ? <><Example never={never} setup={() => go('setup')} /><P r={example(doc!, schema, span)} go={go} /></> : body ?? <P r={r!} go={go} />}</div></section>
}
const setStats = (p: Partial<SiteStats>) => { const next: Record<string, unknown> = { ...studio.s.doc!.site.stats, ...p }; for (const k of Object.keys(next)) if (next[k] === undefined) delete next[k]; studio.run([{ op: 'site.update', site: { stats: next as SiteStats } }]) }
const BASE = [['on', 'Sempre attive', 'Somme senza riconoscere nessuno. Niente cookie, niente salvataggi, nessun codice personale.'], ['consent', 'Solo dopo il consenso', 'Le stesse somme, ma solo per chi accetta nel banner.'], ['off', 'Spente', 'Non si raccoglie nulla. I numeri già contati restano.']] as const
/** La prima volta: finché una persona non sceglie, il sito non conta niente. */
function Start() {
  const { lock } = useStudio()
  return <div className="start"><p className="stat-w">Il sito non sta contando niente. Scegli tu se e come iniziare.</p>
    <div className="cd"><h3>Cosa si conta</h3><p>Pagine viste, da dove si arriva, dispositivo, fin dove si legge, clic, moduli visti e inviati.</p><p className="help">Mai cosa si scrive nei campi, l'indirizzo IP o il video della visita.</p></div>
    <div className="cd"><h3>Prima di accendere</h3><p>Descrivile nell'informativa del sito, anche se non usano cookie, e falla controllare a chi segue la privacy.</p></div>
    {lock ? <p className="help">Il design è bloccato: sbloccalo per scegliere.</p> : <div className="cd"><h3>Come vuoi iniziare?</h3><div className="roles">{BASE.map(([k, l, h]) => <button key={k} onClick={() => { last = k === 'off' ? 'setup' : 'all'; setStats({ base: k }) }}><span><strong>{k === 'off' ? 'Non ora' : l}</strong><small>{k === 'off' ? 'Non si raccoglie nulla. Puoi accenderle quando vuoi da Raccolta.' : h}</small></span></button>)}</div><p className="help">Partono quando pubblichi.</p></div>}</div>
}
/** Sopra i numeri segnaposto: che non sono veri, perché, e cosa fare per averli. */
function Example({ never, setup }: { never: boolean; setup: () => void }) {
  const { doc, lock } = useStudio(), off = !counting(doc!.site.stats)
  return <div className="finto" role="note"><div><strong>Numeri di esempio</strong><p>{never ? 'Il sito non sta contando niente. Così vedrai la Dashboard quando accendi le statistiche.' : off ? 'Le statistiche sono spente. Accendile per vedere i numeri veri.' : 'Ancora nessuna visita in questo periodo. I numeri veri prendono il posto di questi alla prima visita, contata da quando hai pubblicato.'}</p></div>{!lock && <button className="btn" onClick={setup}>{never || off ? 'Accendi le statistiche' : 'Cosa si raccoglie'}</button>}</div>
}

/* ---------- Pezzi ---------- */
const Delta = ({ now, old }: { now: number; old: number }) => { const { span } = useStudio(); if (!span.vs || !old) return null; const d = Math.round((now / old - 1) * 100); return <em>{d > 0 ? '+' : ''}{d}% sul periodo prima</em> }
const LABEL = { arr: 'Arrivi', view: 'Pagine viste', time: 'Tempo attivo', form: 'Moduli inviati' } as const
type Metric = keyof typeof LABEL
/** Un valore al giorno, anche per i giorni senza visite. */
function series(t: Totals, days: string[], m: Metric) {
  const d = new Map<string, { n: number; s: number; f: number; v: number }>(); for (const x of t.days) { const o = d.get(x.day) ?? { n: 0, s: 0, f: 0, v: 0 }; if (x.k === 'arr') o.n += x.n; if (x.k === 'view') { o.v += x.n; o.s += x.s } if (x.k === 'fo') o.f += x.n; d.set(x.day, o) }
  return days.map(k => { const o = d.get(k); return !o ? 0 : m === 'arr' ? o.n : m === 'view' ? o.v : m === 'form' ? o.f : o.v ? o.s / o.v : 0 })
}
const past = (n: number) => (k: string) => { const t = new Date(`${k}T12:00:00Z`); t.setUTCDate(t.getUTCDate() - n); return t.toISOString().slice(0, 10) }
/** Su periodi lunghi i giorni fanno solo rumore: si leggono le settimane. La più vecchia, se è incompleta, si lascia fuori. */
function weeks(days: string[], list: number[], mean: boolean) { const out: { day: string; n: number }[] = []; for (let i = days.length - 7; i >= 0; i -= 7) { const l = list.slice(i, i + 7), t = l.reduce((a, b) => a + b, 0); out.unshift({ day: days[i], n: mean ? t / Math.max(1, l.filter(Boolean).length) : t }) } return out }
/** Quanto rende ogni giorno della settimana, in media. */
function weekdays(days: string[], list: number[]) {
  return ['lun', 'mar', 'mer', 'gio', 'ven', 'sab', 'dom'].map((name, i) => { const l = list.filter((_, k) => (new Date(`${days[k]}T12:00:00`).getDay() + 6) % 7 === i), n = l.reduce((a, b) => a + b, 0) / Math.max(1, l.length); return { key: name, name, n, say: n < 10 ? n1(n) : n0(n) } })
}

/* ---------- Viste ---------- */
type P = { r: Report; go: (v: View) => void }
function Overview({ r, go }: P) {
  const { doc, schema, span } = useStudio(), now = r.now!.rows, old = r.before!.rows, days = r.days!, N = days.length, arrivals = useMemo(() => series(r.now!, days, 'arr'), [r]), list = top(now, 'view', x => x.p), form = forms(now).find(f => !f.outside && f.seen), open = (k: string) => { chosen = k; go('pages') }, [m, setM] = useState<Metric>('arr'), goals = doc!.site.stats?.goals ?? [], v = sum(now, 'view'), ov = sum(old, 'view'), avg = (t: number, n: number) => n ? t / n : 0
  const sent = (l: typeof now) => forms(l).reduce((a, f) => a + f.sent, 0), all = (l: typeof now) => goals.reduce((a, g) => a + goalCount(l, g), 0)
  const long = N >= 90, read = (t: Totals, d: string[], k: Metric) => { const l = series(t, d, k); return long ? weeks(d, l, k === 'time').map(x => x.n) : l }
  const T: [Metric | 'goal', string, number, number, string?][] = [['arr', 'Arrivi', sum(now, 'arr'), sum(old, 'arr')], ['view', 'Pagine viste', v, ov], ['time', 'Tempo attivo per pagina', avg(sum(now, 'view', 's'), v), avg(sum(old, 'view', 's'), ov)], ['goal', 'Obiettivi raggiunti', all(now), all(old)], ['form', 'Moduli inviati', sent(now), sent(old)]]
  return <>
    <div className="tiles" role="group" aria-label="Numeri principali">{T.map(([k, l, n, o]) => <button key={k} aria-pressed={k === m && N > 1} onClick={() => k === 'goal' ? go('goals') : setM(k)}><span>{l}</span><strong>{k === 'time' ? time(n) : k === 'goal' && !goals.length ? 'Scegli' : n0(n)}</strong><Delta now={n} old={o} />{k !== 'goal' && <Spark list={read(r.now!, days, k)} />}</button>)}</div>
    <div className="dash">
      {N > 1 && <Card w={span.dev ? 12 : 8} title={`${LABEL[m]} ${long ? 'a settimana' : 'al giorno'}`} act={span.vs && <p className="chart-l"><span><i />Questo periodo</span><span><i data-old="" />Periodo prima</span></p>}><Trend week={long} label={LABEL[m]} days={long ? weeks(days, days.map(() => 0), false).map(x => x.day) : days} now={read(r.now!, days, m)} old={span.vs ? read(r.before!, days.map(past(N)), m) : null} past={past(N)} clock={m === 'time'} /></Card>}
      {!span.dev && <Card w={N > 1 ? 4 : 12} title="Dispositivi"><Split empty="Ancora nessuno." list={DEVS.map(d => ({ key: d, name: DEV[d], color: TINT[d], n: now.reduce((a, x) => x.k === 'view' && x.d === d ? a + x.n : a, 0) }))} /></Card>}
      <Card w={4} title="Da dove arrivano"><Bars empty="Ancora nessuno." list={top(now, 'arr', x => siteName(x.e)).slice(0, 6).map(x => ({ key: x.key, name: x.key, n: x.n }))} /></Card>
      <Card w={4} title="Pagine più viste"><Bars empty="Ancora nessuna." list={list.slice(0, 6).map(x => ({ key: x.key, name: pageName(doc!, x.key), n: x.n }))} onPick={open} /></Card>
      {N >= 14 && <Card w={4} title="Arrivi per giorno della settimana" note="In media."><Cols best empty="Ancora nessuno." list={weekdays(days, arrivals)} /></Card>}
      {N >= 90 && <Card title="Arrivi, giorno per giorno"><Calendar days={days} list={arrivals} what="arrivi" /></Card>}
      {list[0] && <Card w={form ? 7 : 12} title={`Fin dove si legge: ${pageName(doc!, list[0].key)}`} act={<button className="mini" onClick={() => open(list[0].key)}>Tutte le pagine</button>}><Reach list={attention(doc!, schema, list[0].key, now).slice(0, 7).map(x => ({ key: x.id, name: x.name, reach: x.reach, secs: x.secs }))} onPick={k => jump(k, list[0].key)} /></Card>}
      {form && <Card w={5} title={`Modulo: ${keyName(doc!, schema, form.key).name}`} act={<button className="mini" onClick={() => go('forms')}>Tutti i moduli</button>}><Funnel list={steps(form)} /></Card>}
    </div>
    <p className="stat-n">Su {views(v)}. Un arrivo è una visita che inizia da fuori: qui nessuno viene riconosciuto, quindi chi torna conta di nuovo. Chi blocca gli script non si vede.</p>
    {r.now!.full && <p className="stat-n">In almeno un giorno si è raggiunto il limite di conteggi del piano gratuito di Cloudflare: da lì in poi le visite di quel giorno non sono contate.</p>}
    {r.detail && <Consent r={r} total={v} />}
  </>
}
/** Quello che si sa solo di chi ha accettato. */
function Consent({ r, total }: { r: Report; total: number }) {
  const { doc } = useStudio(), d = r.detail!
  return <><h3 className="big stat-h">Con il consenso</h3>
    {!d.views ? <p className="stat-n">Ancora nessuno ha accettato in questo periodo.</p> : <>
      <div className="dash">
        <Card w={4} title="Visitatori"><p className="hero">{n0(d.people)}<small>unici</small></p><Split empty="" list={[{ key: 'n', name: 'Venuti una volta', n: d.people - d.back, color: 1 }, { key: 'b', name: 'Tornati', n: d.back, color: 2 }]} /><p className="help">{n1(d.views / Math.max(1, d.visits))} pagine per visita, in media.</p></Card>
        <Card w={8} title="Da una pagina all'altra"><Flow empty="Nessuno è passato a un'altra pagina." list={d.paths.slice(0, 8).map(p => ({ from: pageName(doc!, p.from), to: pageName(doc!, p.to), n: p.n }))} /></Card>
      </div>
      <p className="stat-n">Su {views(d.views)} di chi ha accettato{total >= d.views ? `, il ${pc(d.views / total)} del totale` : ''}.{d.capped ? ' Sono le più recenti: il periodo ne contiene di più.' : ''}</p></>}</>
}
let chosen = ''
function Pages({ r }: P) {
  const { doc, schema, span } = useStudio(), rows = r.now!.rows, list = top(rows, 'view', x => x.p), [pick, set] = useState(chosen), cur = list.find(x => x.key === pick)?.key ?? list[0].key, out = new Map(top(rows, 'exit', x => x.p).map(x => [x.key, x.n])), into = (k: string) => rows.reduce((a, x) => x.k === 'arr' && x.p === k ? a + x.n : a, 0)
  useEffect(() => { chosen = '' }, [])
  const secs = attention(doc!, schema, cur, rows), order = r.detail?.orders?.[cur], max = list[0].n, mine = rows.filter(x => x.p === cur), seen = sum(mine, 'view')
  return <><div className="dash">
    <Card w={5} title="Pagine" note="Scegli una pagina per vederla nel dettaglio."><div className="pgt" role="group" aria-label="Pagine">{list.map(p => <button key={p.key} aria-pressed={p.key === cur} onClick={() => set(p.key)}><span className="bars-t"><strong>{pageName(doc!, p.key)}</strong><b>{n0(p.n)}</b></span><i style={{ width: `${p.n / max * 100}%` }} /><small>{time(p.s / Math.max(1, p.n))} attivi, {n0(into(p.key))} arrivi, {n0(out.get(p.key) ?? 0)} uscite</small></button>)}</div></Card>
    <Card w={7} title={`Fin dove si legge: ${pageName(doc!, cur)}`} act={<button className="mini" onClick={() => studio.openHeat(cur)}><Flame size={13} />Vedi sulla pagina</button>}><Reach list={secs.map(s => ({ key: s.id, name: s.name, reach: s.reach, secs: s.secs }))} onPick={k => jump(k, cur)} />{order && <p className="help">Il giro più comune tra chi ha accettato: {order.map(id => secs.find(s => s.id === id)?.name ?? '').filter(Boolean).join(' → ')}.</p>}</Card>
    {!span.dev && <Card w={5} title="Da quale dispositivo la guardano"><Split empty="Ancora nessuno." list={DEVS.map(d => ({ key: d, name: DEV[d], color: TINT[d], n: mine.reduce((a, x) => x.k === 'view' && x.d === d ? a + x.n : a, 0) }))} /></Card>}
    <Card w={span.dev ? 12 : 7} title="I più cliccati in questa pagina"><Bars empty="Ancora nessun clic." list={top(mine, 'clk', x => x.e).slice(0, 5).map(x => { const m = keyName(doc!, schema, x.key); return { key: x.key, name: m.name, sub: m.where, n: x.n, off: m.gone } })} onPick={k => jump(k, cur)} /></Card>
  </div><p className="stat-n">Su {views(seen)}. La percentuale dice quante volte la sezione è entrata bene nello schermo. Il tempo conta solo i secondi in cui la pagina era davvero in uso.</p></>
}
/** Porta all'elemento nella pagina, aprendola se serve. */
function jump(key: string, page?: string) {
  const [id, sub = ''] = key.split('|'), doc = studio.s.doc!, h = find(doc, id); if (!h) return studio.toast('Questo elemento non c\'è più.', true)
  studio.set({ panel: null })
  const [a, item] = (page ?? '').split('/'); if (item) studio.showItem(a, item)
  const path = sub && !/^(embed$|\w+:)/.test(sub) ? sub : null, at = h.owner.kind === 'page' ? h.owner.id : null
  if (h.owner.kind === 'component') { const host = doc.pages.find(p => (!a || p.id === a) && JSON.stringify(p.root).includes(`"ref":"${h.owner.id}"`)) ?? doc.pages.find(p => JSON.stringify(p.root).includes(`"ref":"${h.owner.id}"`)); let sel = ''; if (host) walk(host.root, n => { if (!sel && n.props.ref === h.owner.id) sel = n.id }); if (host && sel) { studio.set({ view: { kind: 'page', id: host.id }, mode: 'edit', sel, inner: id, path }); setTimeout(() => studio.post({ t: 'scroll', id: sel, inner: id, path }), 250); return } }
  studio.set({ view: at ? { kind: 'page', id: at } : { kind: 'component', id: h.owner.id }, mode: 'edit', sel: id, inner: null, path }); setTimeout(() => studio.post({ t: 'scroll', id, path }), 250)
}
function Clicks({ r }: P) {
  const { doc, schema, span } = useStudio(), rows = r.now!.rows, hit = (k: 'clk' | 'rage' | 'dead', max: number) => top(rows, k, x => x.e).slice(0, max).map(x => { const m = keyName(doc!, schema, x.key); return { key: x.key, name: m.name, sub: m.where, n: x.n, off: m.gone } })
  const go = (k: 'clk' | 'rage' | 'dead') => (key: string) => jump(key, top(rows.filter(x => x.k === k && x.e === key), k, x => x.p)[0]?.key), clk = hit('clk', 12)
  // a parità di visite: quante volte si clicca, ogni cento pagine viste da quel dispositivo
  const rate = (key: string, d: Dev) => { const on = new Set(rows.filter(x => x.k === 'clk' && x.e === key).map(x => x.p)), v = rows.reduce((a, x) => x.k === 'view' && x.d === d && on.has(x.p) ? a + x.n : a, 0); return v < 10 ? null : rows.reduce((a, x) => x.k === 'clk' && x.d === d && x.e === key ? a + x.n : a, 0) / v * 100 }
  return <><div className="dash">
    <Card w={7} title="I più cliccati" note="Un clic sulla riga porta all'elemento."><Bars empty="Ancora nessun clic." list={clk} onPick={go('clk')} /></Card>
    <Card w={5} title="Contatti e siti esterni" note="Telefono, email, WhatsApp e link che escono dal sito."><Cols empty="Ancora nessun clic." list={top(rows, 'out', x => outName(x.e)).slice(0, 6).map(x => ({ key: x.key, name: x.key, full: x.key, n: x.n, say: n0(x.n) }))} /></Card>
    {!span.dev && clk.length > 0 && <Card title="Telefono, computer o tablet?" note="Clic ogni 100 pagine viste dallo stesso dispositivo. Se una casella è molto più chiara delle altre, lì il pulsante si vede o si tocca peggio."><Grid cols={DEVS.map(d => DEV[d])} rows={clk.filter(x => !x.off).slice(0, 8).map(x => ({ key: x.key, name: x.name, sub: x.sub, vals: DEVS.map(d => rate(x.key, d)) }))} onPick={go('clk')} /></Card>}
    <Card w={6} title="Clic a vuoto" note="Sembra cliccabile ma non fa niente: spesso manca un link."><Bars empty="Nessuno, bene così." list={hit('dead', 8)} onPick={go('dead')} /></Card>
    <Card w={6} title="Clic ripetuti" note="Tre o più clic veloci nello stesso punto: qualcosa sembra rotto o lento."><Bars empty="Nessuno, bene così." list={hit('rage', 8)} onPick={go('rage')} /></Card>
  </div><p className="stat-n">Su {views(sum(rows, 'view'))}.</p></>
}
const steps = (f: ReturnType<typeof forms>[number]) => [{ name: 'Visto', n: f.seen }, { name: 'Iniziato', n: f.started, sub: f.seen ? `${pc(f.started / f.seen)} di chi lo vede` : undefined }, { name: f.sure ? 'Inviato' : 'Invio provato', n: f.sent, sub: f.started ? `${pc(f.sent / f.started)} di chi inizia` : undefined }]
function Forms({ r }: P) {
  const { doc, schema } = useStudio(), l = forms(r.now!.rows), stops = r.detail?.stops ?? []
  if (!l.length) return <div className="empty"><p>In questo periodo nessuno ha visto un modulo.</p><p className="help">I moduli si riconoscono da soli nelle pagine. Con il comando <code>/patchwork</code> Claude dà loro un nome e segna quando l'invio riesce.</p></div>
  return <><div className="dash">{l.map(f => { const m = keyName(doc!, schema, f.key), s = stops.filter(x => x.form === f.key), side = !f.outside && r.detail; return <Card key={f.key} title={m.name} act={<button className="mini" disabled={m.gone} onClick={() => jump(f.key)}>Vai al modulo</button>} note={m.where}>
    {f.outside ? <><p className="hero">{n0(f.seen)}<small>{f.seen === 1 ? 'volta visto' : 'volte visto'}</small></p><None>È un servizio esterno: si vede quante volte compare, non cosa succede dentro.</None></> : <div className="fm" data-two={side ? '' : undefined}><div><Funnel list={steps(f)} />
      {!f.sure && f.sent > 0 && <p className="help">Conta i tentativi: questo modulo non dice ancora quando l'invio riesce. Lo aggiunge Claude con <code>/patchwork</code>.</p>}</div>
      {side && <div><h4>Dove ci si ferma, tra chi ha accettato</h4><Bars empty="Nessuno si è fermato a metà." list={s.slice(0, 6).map(x => ({ key: x.field, name: x.field.replace(/[-_]+/g, ' '), n: x.n }))} /></div>}</div>}</Card> })}</div>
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
  const { doc, lock, span } = useStudio(), goals = doc!.site.stats?.goals ?? [], now = r.now!.rows, old = r.before!.rows, arr = sum(now, 'arr'), [edit, setEdit] = useState<Goal | null>(null), opts = useMemo(() => edit ? targets(edit.on, r) : [], [edit?.on, r])
  const start = (on: Goal['on'] = 'out'): Goal => ({ id: uid('g'), name: '', on, target: targets(on, r)[0]?.value ?? '' })
  const save = () => { if (edit && studio.run([{ op: 'goal.set', goal: { ...edit, name: edit.name.trim() || opts.find(o => o.value === edit.target)?.label.slice(0, 80) || WHAT[edit.on] } }])) setEdit(null) }
  return <>{!goals.length && !edit && <div className="empty"><p>Un obiettivo è quello che vuoi che succeda: una chiamata, un modulo inviato, qualcuno che arriva ai prezzi.</p></div>}
    <div className="dash">{goals.map(g => { const n = goalCount(now, g), from = r.detail?.goals[g.id] ?? []; return <Card w={6} key={g.id} title={g.name} act={!lock && <><button className="mini" onClick={() => setEdit(g)}>Modifica</button><button className="ic" aria-label={`Elimina l'obiettivo ${g.name}`} onClick={() => studio.run([{ op: 'goal.delete', id: g.id }])}><Trash2 size={13} /></button></>} note={`${WHAT[g.on]}: ${targets(g.on, r).find(o => o.value === g.target)?.label ?? 'non esiste più, scegline un altro'}`}>
      <p className="hero">{n0(n)}<small>{n === 1 ? 'volta' : 'volte'}</small><Delta now={n} old={goalCount(old, g)} /></p>
      {arr > 0 && !span.dev && <><h4>Ogni 100 arrivi</h4><Scale unit="Ogni 100 arrivi" list={DEVS.flatMap(d => { const mine = now.filter(x => x.d === d), a = sum(mine, 'arr'); return a < 10 ? [] : [{ key: d, name: DEV[d], color: TINT[d], n: goalCount(mine, g) / a * 100 }] })} /></>}
      {arr > 0 && span.dev && <p className="help">{n1(n / arr * 100)} ogni 100 arrivi</p>}
      {from.length > 0 && <><h4>Da dove arriva chi lo raggiunge, tra chi ha accettato</h4><Bars empty="" list={from.map(x => ({ key: x.ref, name: siteName(x.ref), n: x.n }))} /></>}</Card> })}</div>
    {edit ? <form className="cd form solo" onSubmit={e => { e.preventDefault(); save() }}><h3>{goals.some(g => g.id === edit.id) ? 'Modifica obiettivo' : 'Nuovo obiettivo'}</h3>
      <Row label="Cosa deve succedere" stack><Sel label="Cosa deve succedere" value={edit.on} onChange={on => setEdit({ ...start(on as Goal['on']), id: edit.id, name: edit.name })} options={Object.entries(WHAT).map(([value, label]) => ({ value, label }))} /></Row>
      <Row label="Quale" stack><Sel label="Quale" value={edit.target} onChange={target => setEdit({ ...edit, target })} options={[...(opts.some(o => o.value === edit.target) ? [] : [{ value: edit.target, label: 'Scegli' }]), ...opts]} /></Row>
      <Row label="Nome" stack><Txt label="Nome dell'obiettivo" value={edit.name} placeholder={opts.find(o => o.value === edit.target)?.label ?? ''} onChange={name => setEdit({ ...edit, name: name.slice(0, 80) })} /></Row>
      <div className="btns"><button type="button" className="btn" onClick={() => setEdit(null)}>Annulla</button><button className="btn pri" disabled={!edit.target}>Salva</button></div></form>
      : !lock && <div className="solo"><div className="btns"><button className="btn pri" onClick={() => setEdit(start())}>Nuovo obiettivo</button></div><p className="help">Vale anche per il passato: i clic e le pagine sono già contati. Non serve pubblicare.</p></div>}</>
}
function Maps({ r }: P) {
  const { doc } = useStudio(), l = top(r.now!.rows, 'view', x => x.p)
  return <div className="cd solo"><p className="help">Scegli una pagina: si apre com'è online, con sopra i clic, l'attenzione o i clic a vuoto. I segni seguono gli elementi, anche se sposti qualcosa.</p><Bars empty="Ancora nessuna pagina vista in questo periodo." list={l.map(x => ({ key: x.key, name: pageName(doc!, x.key), n: x.n, say: views(x.n) }))} onPick={k => studio.openHeat(k)} /></div>
}

/** Cosa si raccoglie, detto per esteso: chi gestisce il sito deve poterlo raccontare nell'informativa. */
function Setup() {
  const { doc, mine } = useStudio(), s = doc!.site.stats ?? {}, base = s.base ?? 'off', put = setStats
  return <div className="dash"><div className="cd" data-w={6}><h3>Statistiche di base</h3><div className="roles" role="radiogroup" aria-label="Statistiche di base">{BASE.map(([k, l, h]) => <button key={k} role="radio" aria-checked={base === k} onClick={() => put({ base: k })}><span><strong>{l}</strong><small>{h}</small></span></button>)}</div>
      <p className="help">Pagine viste, arrivi e provenienza, dispositivo, tempo e arrivo su ogni sezione, clic, moduli visti e inviati. Si conservano 24 mesi.</p></div>
    <div className="cd" data-w={6}><h3>Statistiche dettagliate</h3><Check label="Raccoglile da chi accetta nel banner" value={!!s.detail} onChange={v => put({ detail: v || undefined })} />
      <p className="help">Visitatori unici e di ritorno, percorsi, punto esatto dei clic per la mappa, campo in cui ci si ferma. Serve un codice casuale nel browser, che si cancella se la persona cambia idea.</p>
      {s.detail && <><Row label="Si conservano per"><Sel label="Si conservano per" value={String(s.days ?? 90)} onChange={v => put({ days: +v === 90 ? undefined : +v as 30 | 180 })} options={[30, 90, 180].map(d => ({ value: String(d), label: `${d} giorni` }))} /></Row></>}
      {(s.detail || s.base === 'consent') && <div className="btns"><button className="btn" onClick={() => openSettings('track')}>Stilizza il banner</button></div>}</div>
    {studio.api.mine && <div className="cd" data-w={6}><h3>Le tue visite</h3><Check label="Non contare le visite da questo browser" value={mine} onChange={on => studio.setMine(on)} /><p className="help">Acceso da solo per chi apre lo studio. Per il telefono, apri lo studio una volta da lì. Funziona se lo studio sta sul dominio del sito, anche come <code>cms.nomedominio.it</code>.</p></div>}
    <div className="cd" data-w={studio.api.mine ? 6 : 12}><h3>Da sapere</h3><p className="help">Mai registrati: cosa si scrive nei campi, l'indirizzo IP, il video della visita. Se il browser chiede di non essere tracciato, le statistiche dettagliate restano spente.</p><p className="help">Le modifiche valgono dopo aver pubblicato. È uno strumento, non un parere legale: prima di usarle fai controllare informativa e impostazioni a chi segue la privacy.</p></div></div>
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
    <span className="cmp-t">{err || (!r ? 'Leggo i numeri…' : !seen ? `Nessuna visita da ${minuscolo(DEV[dev])} in questo periodo.` : `Su ${views(seen)}${show !== 'sec' && dots?.pts.length ? `. I punti sono di chi ha accettato: ${views(dots.views)}` : ''}${studio.api.demo ? '. Dati di esempio' : ''}`)}</span>
    <span className="push" /><button className="btn" onClick={() => studio.closeHeat()}><X size={13} />Chiudi</button>
  </footer>
}
