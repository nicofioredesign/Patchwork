import { useRef, useState, type ReactNode } from 'react'

/* I grafici delle statistiche. Ognuno risponde a una domanda diversa; i valori sono sempre anche scritti. */
export const n0 = (n: number) => Math.round(n).toLocaleString('it-IT'), n1 = (n: number) => n.toLocaleString('it-IT', { maximumFractionDigits: 1 }), pc = (n: number) => `${Math.round(n * 100)}%`
export const time = (s: number) => s < 60 ? `${Math.round(s)} s` : `${Math.floor(s / 60)} min${Math.round(s % 60) ? ` ${Math.round(s % 60)} s` : ''}`
export const dayName = (k: string, long = false) => new Date(`${k}T12:00:00`).toLocaleDateString('it-IT', long ? { weekday: 'short', day: 'numeric', month: 'short' } : { day: 'numeric', month: 'short' })
export const None = ({ children }: { children: ReactNode }) => <p className="help">{children}</p>

/** Un riquadro della Dashboard. w = quante colonne su dodici. */
export function Card({ title, w = 12, act, note, children }: { title: string; w?: number; act?: ReactNode; note?: ReactNode; children: ReactNode }) {
  return <section className="cd" data-w={w} aria-label={title}><h3>{title}{act && <span>{act}</span>}</h3>{note && <p className="help">{note}</p>}{children}</section>
}
const line = (l: number[], max: number) => l.map((v, i) => `${i ? 'L' : 'M'}${(l.length < 2 ? 50 : i / (l.length - 1) * 100).toFixed(2)} ${(100 - v / (max || 1) * 100).toFixed(2)}`).join('')
/** L'andamento in piccolo, sotto a un numero. */
export const Spark = ({ list }: { list: number[] }) => list.length < 3 ? null : <svg className="spark" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d={`${line(list, Math.max(...list))}L100 100L0 100Z`} /><path d={line(list, Math.max(...list))} data-l="" /></svg>

/** Nel tempo: linea con area per il periodo scelto, linea grigia per quello prima. */
export function Trend({ label, days, now, old, past, clock, week }: { /** ogni punto è una settimana */ week?: boolean; label: string; days: string[]; now: number[]; old: number[] | null; /** il giorno corrispondente del periodo prima */ past: (day: string) => string; clock?: boolean }) {
  const box = useRef<HTMLDivElement>(null), [at, setAt] = useState<number | null>(null), N = days.length, hi = Math.max(1, ...now, ...old ?? [])
  const step = [1, 2, 2.5, 5, 10].map(k => k * 10 ** Math.floor(Math.log10(hi / 3 || 1))).find(s => s * 3 >= hi && (clock || s >= 1 && Number.isInteger(s))) ?? Math.ceil(hi / 3), max = step * 3, x = (i: number) => i / (N - 1) * 100, say = (v: number) => clock ? time(v) : n0(v)
  const pick = (cx: number) => { const b = box.current!.getBoundingClientRect(); setAt(Math.max(0, Math.min(N - 1, Math.round((cx - b.left) / b.width * (N - 1))))) }
  return <><div className="chart-b"><div className="chart-y" aria-hidden="true">{[3, 2, 1, 0].map(k => <span key={k}>{say(step * k)}</span>)}</div>
    <div className="chart-p" ref={box} tabIndex={0} role="img" aria-label={`${label} ${week ? 'a settimana' : 'al giorno'}, da ${dayName(days[0])} a ${dayName(days[N - 1])}. Frecce per leggere ${week ? 'una settimana' : 'un giorno'}.${at === null ? '' : ` ${dayName(days[at], true)}: ${say(now[at])}.`}`} onPointerMove={e => pick(e.clientX)} onPointerDown={e => pick(e.clientX)} onPointerLeave={() => setAt(null)} onBlur={() => setAt(null)} onKeyDown={e => { const d = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0; if (d) { e.preventDefault(); e.stopPropagation(); setAt(Math.max(0, Math.min(N - 1, (at ?? (d > 0 ? -1 : N)) + d))) } }}>
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">{[0, 1, 2, 3].map(k => <line key={k} x1="0" x2="100" y1={k * 100 / 3} y2={k * 100 / 3} />)}<path d={`${line(now, max)}L100 100L0 100Z`} data-area="" />{old && <path d={line(old, max)} data-old="" />}<path d={line(now, max)} /></svg>
      {at !== null && <><i className="chart-c" style={{ left: `${x(at)}%` }} /><i className="chart-d" style={{ left: `${x(at)}%`, top: `${100 - now[at] / max * 100}%` }} /><div className="chart-t" data-end={x(at) > 60 || undefined} style={{ left: `${x(at)}%` }}><small>{week ? 'Dal ' : ''}{dayName(days[at], true)}</small><b>{say(now[at])}</b>{old && <span>{say(old[at])} {week ? 'dal' : 'il'} {dayName(past(days[at]))}</span>}</div></>}</div>
    <div className="chart-x" aria-hidden="true"><span>{dayName(days[0])}</span>{N > 6 && <span>{dayName(days[Math.floor((N - 1) / 2)])}</span>}<span>{dayName(days[N - 1])}</span></div></div>
    <details className="more"><summary>Vedi i numeri</summary><div className="chart-n"><table><thead><tr><th>{week ? 'Settimana dal' : 'Giorno'}</th><th>{label}</th>{old && <th>Periodo prima</th>}</tr></thead><tbody>{days.map((d, i) => <tr key={d}><td>{dayName(d, true)}</td><td>{say(now[i])}</td>{old && <td>{say(old[i])}</td>}</tr>).reverse()}</tbody></table></div></details></>
}

/** Classifica: si confronta a colpo d'occhio, il numero resta scritto. */
export interface Item { key: string; name: ReactNode; sub?: ReactNode; n: number; say?: string; off?: boolean }
export function Bars({ list, max, empty, onPick }: { list: Item[]; max?: number; empty: string; onPick?: (key: string) => void }) {
  const m = max ?? Math.max(1, ...list.map(x => x.n)); if (!list.length) return <None>{empty}</None>
  return <ul className="bars">{list.map(x => { const inner = <><span className="bars-t"><span>{x.name}{x.sub && <small>{x.sub}</small>}</span><b>{x.say ?? n0(x.n)}</b></span><i style={{ width: `${Math.min(1, x.n / m) * 100}%` }} /></>; return <li key={x.key}>{onPick && !x.off ? <button onClick={() => onPick(x.key)}>{inner}</button> : <div>{inner}</div>}</li> })}</ul>
}
/** Colonne: poche voci affiancate, in un ordine che conta. best = la più alta resta piena, le altre si schiariscono. */
export function Cols({ list, best, empty }: { list: { key: string; name: string; full?: string; n: number; say: string }[]; best?: boolean; empty: string }) {
  const m = Math.max(...list.map(x => x.n), 0); if (!m) return <None>{empty}</None>
  return <ul className="cols">{list.map(x => <li key={x.key} data-soft={best && x.n < m || undefined}><b>{x.say}</b><i style={{ height: `calc((100% - 48px) * ${x.n / m})` }} /><span title={x.full}>{x.name}</span></li>)}</ul>
}
/** Un intero diviso in poche parti. Il colore segue sempre la stessa voce, anche se cambia l'ordine. */
export function Split({ list, empty }: { list: { key: string; name: string; n: number; color: 1 | 2 | 3; sub?: string }[]; empty: string }) {
  const all = list.reduce((a, x) => a + x.n, 0); if (!all) return <None>{empty}</None>
  return <div className="split"><div aria-hidden="true">{list.filter(x => x.n).map(x => <i key={x.key} style={{ flexGrow: x.n, background: `var(--s${x.color})` }} />)}</div><ul>{list.map(x => <li key={x.key}><i style={{ background: `var(--s${x.color})` }} /><span>{x.name}</span><small>{x.sub ?? n0(x.n)}</small><b>{pc(x.n / all)}</b></li>)}</ul></div>
}
/** Un anno in un colpo d'occhio: una colonna per settimana, più scuro = di più. */
export function Calendar({ days, list, what }: { days: string[]; list: number[]; what: string }) {
  const [at, set] = useState<number | null>(null), m = Math.max(1, ...list), pad = (new Date(`${days[0]}T12:00:00`).getDay() + 6) % 7, top = list.indexOf(Math.max(...list)), i = at ?? top
  return <div className="cal"><p className="help" role="status">{at === null ? 'Il giorno più forte: ' : ''}<b>{dayName(days[i], true)}</b>, {n0(list[i])} {what}</p>
    <div className="cal-g"><div className="cal-d" aria-hidden="true">{['lun', '', 'mer', '', 'ven', '', 'dom'].map((d, i) => <span key={i}>{d}</span>)}</div><div className="cal-c" role="img" aria-label={`${what} per giorno, da ${dayName(days[0])} a ${dayName(days[days.length - 1])}. ${what} al massimo in un giorno: ${m}.`} onPointerLeave={() => set(null)}>{Array.from({ length: pad }, (_, k) => <span key={k} />)}{days.map((d, k) => <i key={d} data-on={k === i || undefined} onPointerEnter={() => set(k)} onPointerDown={() => set(k)} style={{ background: list[k] ? `color-mix(in oklab, var(--sel) ${Math.round(12 + list[k] / m * 88)}%, var(--g0))` : 'var(--g2)' }} />)}</div></div></div>
}
/** Fin dove arriva chi guarda una pagina: la sagoma si stringe dove le persone se ne vanno, a destra quanto ci restano. */
export function Reach({ list, onPick }: { list: { key: string; name: string; reach: number; secs: number }[]; onPick: (key: string) => void }) {
  if (!list.length) return <None>La pagina non ha sezioni.</None>
  const long = Math.max(1, ...list.map(x => x.secs)), drop = list.map((x, i) => i < list.length - 1 ? x.reach - list[i + 1].reach : 0), worst = Math.max(...drop) >= .1 ? drop.indexOf(Math.max(...drop)) : -1
  return <div className="reach"><div className="reach-h" aria-hidden="true"><span>Sezione</span><span>Chi ci arriva</span><span>Quanto ci resta</span></div>
    {list.map((x, i) => { const a = x.reach * 50, b = (list[i + 1]?.reach ?? x.reach) * 50; return <button key={x.key} onClick={() => onPick(x.key)}><span className="reach-n">{x.name}{i === worst && <small>dopo questa se ne va il {pc(drop[i])}</small>}</span>
      <span className="reach-s"><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d={`M${50 - a} 0L${50 + a} 0L${50 + b} 100L${50 - b} 100Z`} /></svg><b>{pc(x.reach)}</b></span>
      <span className="reach-t"><i style={{ width: `calc((100% - 58px) * ${x.secs / long})` }} /><b>{x.secs ? time(x.secs) : 'nulla'}</b></span></button> })}</div>
}
/** Un modulo: quanti ne restano a ogni passo. */
export function Funnel({ list }: { list: { name: string; n: number; sub?: string }[] }) {
  const m = Math.max(1, ...list.map(x => x.n)), W = 100 / list.length
  return <div className="funnel"><dl style={{ gridTemplateColumns: `repeat(${list.length}, minmax(0, 1fr))` }}>{list.map(x => <div key={x.name}><dt>{x.name}</dt><dd>{n0(x.n)}{x.sub && <small>{x.sub}</small>}</dd></div>)}</dl>
    <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">{list.map((x, i) => { const a = Math.max(x.n / m * 50, .8), b = Math.max((list[i + 1]?.n ?? x.n) / m * 50, .8), l = i * W, r = (i + 1) * W - (i < list.length - 1 ? .4 : 0); return <path key={i} d={`M${l} ${50 - a}C${l + W * .5} ${50 - a} ${l + W * .5} ${50 - b} ${r} ${50 - b}L${r} ${50 + b}C${l + W * .5} ${50 + b} ${l + W * .5} ${50 + a} ${l} ${50 + a}Z`} /> })}</svg></div>
}
/** Da una pagina all'altra: più è largo il nastro, più persone ci passano. */
export function Flow({ list, empty }: { list: { from: string; to: string; n: number }[]; empty: string }) {
  const [on, set] = useState<number | null>(null); if (!list.length) return <None>{empty}</None>
  const all = list.reduce((a, x) => a + x.n, 0), unit = 170 / all, GAP = 26
  const side = (k: 'from' | 'to') => { const m = new Map<string, number>(); for (const x of list) m.set(x[k], (m.get(x[k]) ?? 0) + x.n); let y = 10; return [...m].sort((a, b) => b[1] - a[1]).map(([name, n]) => { const o = { name, n, y, h: Math.max(3, n * unit), used: 0 }; y += o.h + GAP; return o }) }
  const L = side('from'), R = side('to'), H = Math.max(...[L, R].map(s => s.at(-1)!.y + s.at(-1)!.h)) + 10
  const ribbons = L.flatMap(a => R.flatMap(b => { const i = list.findIndex(x => x.from === a.name && x.to === b.name); if (i < 0) return []; const h = Math.max(2, list[i].n * unit), y1 = a.y + a.used, y2 = b.y + b.used; a.used += h; b.used += h; return [{ i, d: `M0 ${y1}C50 ${y1} 50 ${y2} 100 ${y2}L100 ${y2 + h}C50 ${y2 + h} 50 ${y1 + h} 0 ${y1 + h}Z` }] }))
  const names = (s: typeof L) => <ul style={{ height: H }}>{s.map(x => <li key={x.name} style={{ top: x.y + x.h / 2 }}><span>{x.name}</span><b>{n0(x.n)}</b></li>)}</ul>, x = on === null ? null : list[on]
  return <><div className="flow" style={{ height: H }}>{names(L)}<svg viewBox={`0 0 100 ${H}`} preserveAspectRatio="none" role="img" aria-label={list.map(x => `Da ${x.from} a ${x.to}: ${x.n}`).join('. ')} onPointerLeave={() => set(null)}>{ribbons.map(r => <path key={r.i} d={r.d} data-on={on === r.i || undefined} data-off={on !== null && on !== r.i || undefined} onPointerEnter={() => set(r.i)} onPointerDown={() => set(r.i)} />)}</svg>{names(R)}</div>
    <p className="help">{x ? <>Da <b>{x.from}</b> a <b>{x.to}</b>: {n0(x.n)} {x.n === 1 ? 'volta' : 'volte'}</> : 'Passa su un nastro per leggere il passaggio.'}</p></>
}
/** Voci per dispositivo, in una griglia: più scuro = più clic a parità di visite. */
export function Grid({ rows, cols, onPick }: { rows: { key: string; name: string; sub?: string; vals: (number | null)[] }[]; cols: string[]; onPick: (key: string) => void }) {
  const m = Math.max(.1, ...rows.flatMap(r => r.vals.map(v => v ?? 0)))
  return <table className="heat-t"><thead><tr><th scope="col">Elemento</th>{cols.map(c => <th key={c} scope="col">{c}</th>)}</tr></thead><tbody>{rows.map(r => <tr key={r.key}><th scope="row"><button onClick={() => onPick(r.key)}>{r.name}{r.sub && <small>{r.sub}</small>}</button></th>{r.vals.map((v, i) => <td key={i} style={{ background: v ? `color-mix(in oklab, var(--sel) ${Math.round(4 + v / m * 40)}%, var(--g0))` : undefined }}>{v === null ? 'n.d.' : n1(v)}</td>)}</tr>)}</tbody></table>
}
/** Un valore su una scala comune, una riga per voce. */
export function Scale({ list, unit }: { list: { key: string; name: string; n: number; color: 1 | 2 | 3 }[]; unit: string }) {
  const m = Math.max(.1, ...list.map(x => x.n))
  return <ul className="scale" aria-label={unit}>{list.map(x => <li key={x.key}><span>{x.name}</span><div><i style={{ width: `${x.n / m * 100}%`, borderColor: `var(--s${x.color})` }} /></div><b>{n1(x.n)}</b></li>)}</ul>
}
