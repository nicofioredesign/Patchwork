import type { ReactNode } from 'react'
import { BREAKPOINTS } from '../core/types.ts'
import type { View } from '../core/view.ts'
import { Check, Row, Switch, Txt } from './fields.tsx'
import { Seg } from './style.tsx'
import { disegna, studio, useStudio } from './state.ts'

/** Colonne, griglia e righelli sopra la pagina: aiutano ad allineare, chi visita non li vede. */
export function GridPanel() {
  const { canvas: v, device, grid: seen, doc, lock, role } = useStudio(), own = doc!.site.grid?.[device] ?? {}, mine = Object.keys(own).length > 0, free = disegna({ role }) && !lock, put = (p: Partial<View>) => studio.setCanvas(p)
  const save = (p: Partial<typeof own> | null) => { const { [device]: _, ...rest } = doc!.site.grid ?? {}; studio.run([{ op: 'site.update', site: { grid: p ? { ...rest, [device]: { ...own, ...p } } : rest } }], 'grid' + device) }
  const num = (s: string, a: number, b: number) => { const n = Math.round(parseFloat(s)); return Number.isFinite(n) ? Math.min(b, Math.max(a, n)) : null }
  const head = (l: string, on: boolean, set: (v: boolean) => void) => <h3>{l}<Switch on={on} label={`Mostra: ${l}`} onChange={set} /></h3>, unit = (n: ReactNode, u: string) => <span className="cs-n">{n}<small>{u}</small></span>
  return <>
    <div className="sec">{head('Colonne e gutter', v.cols, cols => put({ cols }))}
      {!v.cols ? <p className="help">Accendile per vedere le colonne del sito sopra la pagina.</p> : !seen ? <p className="help">Leggo la pagina…</p> : <>
        <p className="help">{BREAKPOINTS[device].label}: {mine ? 'misure scelte da te.' : seen.found ? 'misure lette da questa pagina.' : 'questa pagina non ha una griglia, vedi colonne standard.'}</p>
        {([['cols', 'Colonne', seen.cols, 1, 24, ''], ['gap', 'Gutter', seen.gap, 0, 400, 'px'], ['side', 'Margine', seen.left, 0, 1000, 'px']] as const).map(([k, l, n, a, b, u]) => <Row key={k} label={l}>{free ? unit(<Txt label={l} commit inputMode="numeric" value={String(own[k] ?? n)} onChange={x => { const y = num(x, a, b); if (y !== null) save({ [k]: y }) }} />, u) : <span>{own[k] ?? n} {u}</span>}</Row>)}
        {mine && free && <button className="mini" onClick={() => save(null)}>Rileggi dal sito</button>}</>}</div>
    <div className="sec">{head('Griglia', v.grid, grid => put({ grid }))}
      <Row label="Passo">{unit(<Txt label="Passo della griglia" commit inputMode="numeric" value={String(v.step)} onChange={x => { const n = num(x, 2, 200); if (n) put({ step: n, grid: true }) }} />, 'px')}</Row></div>
    <div className="sec"><h3>Righelli</h3>
      <Seg label="Righelli" value={v.ruler || 'no'} options={[['no', 'Nascosti'], ['px', 'px'], ['rem', 'rem']]} onChange={x => put({ ruler: x === 'px' || x === 'rem' ? x : '' })} />
      <Check label="Linee al centro" value={v.center} onChange={center => put({ center })} /></div>
    <div className="sec"><p className="help">Si vedono solo qui, mai nel sito. Tasti rapidi: ⇧G colonne, ⇧R righelli.</p></div>
  </>
}
