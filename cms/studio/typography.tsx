import { useEffect, useState } from 'react'
import { Plus, Replace, Trash2, Upload } from 'lucide-react'
import { BREAKPOINTS, type FontFamily, type Styles, type TypeStyle } from '../core/types.ts'
import { familyOf, fontChoices, fontId, fontUses, readFontName, WEIGHT_NAMES, type FontChoice } from '../core/fonts.ts'
import { reachable } from '../core/css.ts'
import { uid } from '../core/ops.ts'
import { generateScale, RATIOS, SCALE_DEFAULT } from '../core/typography.ts'
import { Row, Sel, Txt } from './fields.tsx'
import { fitOf, FontPicker } from './fonts.tsx'
import { StyleEditor } from './style.tsx'
import { studio, useStudio, type Found } from './state.ts'

const FILES = '.woff2,.woff,.ttf,.otf', WEIGHTS = Object.entries(WEIGHT_NAMES).map(([w, n]) => ({ value: w, label: `${n} ${w}` }))
/** I file di una stessa famiglia diventano un font solo, con peso e corsivo letti dal nome. into = aggiungi a questo font. */
export async function uploadFonts(files: File[], into?: FontFamily): Promise<string[]> {
  const done = new Map<string, FontFamily>(), bad: string[] = []
  for (const f of files) {
    if (!/\.(woff2?|ttf|otf)$/i.test(f.name)) { bad.push(f.name); continue }
    try {
      const n = readFontName(f.name), id = into?.id ?? (fontId(n.family) || uid('f')), url = (await studio.api.upload(f)).url
      const old = done.get(id) ?? into ?? studio.s.doc!.fonts?.find(x => x.id === id) ?? { id, family: n.family, category: 'sans' as const, weights: [], variable: false, italic: false, faces: [] }
      done.set(id, withFaces(old, [...(old.faces ?? []).filter(x => x.range || x.weight !== n.weight || (x.style === 'italic') !== n.italic), { url, weight: n.weight, style: n.italic ? 'italic' : 'normal' }]))
    } catch (e) { studio.toast(`${f.name}: ${(e as Error).message}`, true) }
  }
  if (bad.length) studio.toast(`${bad.join(', ')}: servono file WOFF2, WOFF, TTF o OTF.`, true)
  for (const [k, f] of done) done.set(k, { ...f, fit: undefined, ...await fitOf(f.category, f.faces ?? []) })
  if (done.size) studio.run([...done.values()].map(font => ({ op: 'font.add' as const, font })))
  return [...done.keys()]
}
const withFaces = (f: FontFamily, faces: NonNullable<FontFamily['faces']>): FontFamily => {
  const span = faces.map(x => x.weight.split(' ').map(Number)), all = Object.keys(WEIGHT_NAMES).map(Number)
  return { ...f, faces, variable: span.some(s => s.length > 1), italic: faces.some(x => x.style === 'italic'), weights: all.filter(w => span.some(s => s.length > 1 ? w >= s[0] && w <= s[1] : s[0] === w)) }
}
const idOf = (f: FontChoice) => f.value.match(/^var\(--f-([\w-]+)\)$/)?.[1]
/** Il nome di un font che arriva dal codice del sito, es. da next/font. */
const nice = (family: string) => family.match(/^var\((--[\w-]+)/)?.[1] ? `Dal codice (${family.match(/^var\((--[\w-]+)/)![1]})` : family

function Fonts() {
  const doc = useStudio().doc!, roles = doc.tokens.filter(t => t.kind === 'font'), [open, setOpen] = useState(''), [swap, setSwap] = useState(''), [busy, setBusy] = useState(false), [hot, setHot] = useState(false)
  // quelli del sito, più quelli chiamati per nome dalla palette e caricati dal codice
  const mine = fontChoices(doc).filter(f => f.group !== 'Del sito'), code = roles.map(t => familyOf(t.value)).filter((x, i, l) => l.indexOf(x) === i && !mine.some(m => m.family === x) && !/^(system-ui|sans-serif|serif|monospace|inherit)$/.test(x)).map((family): FontChoice => ({ value: family, label: family, family, weights: [], italic: false, group: 'Del sito' }))
  const take = async (l: FileList | File[], into?: FontFamily) => { setBusy(true); const ids = await uploadFonts([...l], into); setBusy(false); if (ids[0]) setOpen(`var(--f-${ids[0]})`) }
  const add = () => { let n = roles.length + 1; while (doc.tokens.some(t => t.cssVar === `--font-${n}`)) n++; studio.run([{ op: 'token.set', token: { id: uid('t'), kind: 'font', name: `Font ${n}`, cssVar: `--font-${n}`, value: roles[0]?.value ?? 'system-ui, sans-serif' } }]) }
  return <>
    <div className="sec"><h3>Font del sito<button className="ic" aria-label="Aggiungi un ruolo" title="Aggiungi un ruolo, es. Etichette" onClick={add}><Plus size={14} /></button></h3>
      {roles.map(t => <div className="role" key={t.id}><Txt label={`Nome del ruolo ${t.name}`} commit value={t.name} onChange={name => studio.run([{ op: 'token.set', token: { ...t, name } }])} /><FontPicker raw value={t.value} onPick={value => studio.run([{ op: 'token.set', token: { ...t, value } }], t.id + 'v')} />{roles.length > 1 && <button className="ic" aria-label={`Elimina il ruolo ${t.name}`} title="Elimina il ruolo" disabled={JSON.stringify([doc.type, doc.classes, doc.pages, doc.components]).includes(`var(${t.cssVar})`)} onClick={() => studio.run([{ op: 'token.delete', id: t.id }])}><Trash2 size={13} /></button>}</div>)}
      {!roles.length && <p className="help">Con un ruolo, es. Titoli, cambi il font in un punto solo e cambia in tutto il sito.</p>}</div>
    <div className="sec" data-hot={hot || undefined} onDragOver={e => { e.preventDefault(); setHot(true) }} onDragLeave={() => setHot(false)} onDrop={e => { e.preventDefault(); e.stopPropagation(); setHot(false); take(e.dataTransfer.files) }}>
      <h3>Font in uso</h3>
      {[...code, ...mine].map(f => {
        const u = fontUses(doc, f), used = u.roles.length + u.styles.length + u.places > 0, id = idOf(f), full = doc.fonts?.find(x => x.id === id), on = open === f.value, asset = !full && id ? doc.assets.find(a => a.id === id) : undefined, files = full?.faces?.filter(x => !x.range) ?? []
        const where = [...u.roles, ...u.styles.filter(s => !u.roles.length || !/^H[1-6]$/.test(s))].slice(0, 4).join(', '), at = [where, u.places ? `${u.places} ${u.places === 1 ? 'elemento' : 'elementi'}` : ''].filter(Boolean).join(', ')
        return <div className="fnt" key={f.value}><button className="fnt-h" aria-expanded={on} onClick={() => { setOpen(on ? '' : f.value); setSwap('') }}><strong style={{ fontFamily: `"${f.family}", system-ui` }}>{nice(f.family)}</strong><small>{used ? at : 'Non usato'}</small></button>
          {on && <div className="fnt-b">
            {files.length > 0 ? <ul>{files.map((x, i) => <li key={x.url}><Sel label={`Peso del file ${i + 1}`} value={x.weight} onChange={weight => studio.run([{ op: 'font.add', font: withFaces(full!, full!.faces!.map(y => y === x ? { ...y, weight } : y)) }])} options={[...WEIGHTS, { value: '100 900', label: 'Variabile 100–900' }, ...(WEIGHT_NAMES[+x.weight] || x.weight === '100 900' ? [] : [{ value: x.weight, label: x.weight }])]} />
              <button className="btn" aria-pressed={x.style === 'italic'} title="Corsivo" onClick={() => studio.run([{ op: 'font.add', font: withFaces(full!, full!.faces!.map(y => y === x ? { ...y, style: x.style === 'italic' ? 'normal' : 'italic' } : y)) }])}><em>I</em></button><button className="ic" aria-label="Togli questo file" disabled={files.length < 2} onClick={() => studio.run([{ op: 'font.add', font: withFaces(full!, full!.faces!.filter(y => y !== x)) }])}><Trash2 size={13} /></button></li>)}</ul>
              : <p className="help">{!id ? 'Lo carica il codice del sito, o il plugin Google Fonts.' : asset ? 'Un file solo, dai File.' : `Da Google Fonts${full?.faces?.length ? ', copiato nel sito' : ''}: ${full?.variable ? `variabile da ${full.weights[0]} a ${full.weights.at(-1)}` : f.weights.join(', ')}.`}</p>}
            {swap === f.value ? <FontPicker real startOpen value="" onPick={v => { const to = v.slice(8, -1); if (studio.run([{ op: 'font.replace', from: id ?? f.family, to }])) { studio.toast(`${nice(f.family)} sostituito in tutto il sito.`); setSwap(''); setOpen(v) } }} />
              : <div className="btns">{used && <button className="btn" onClick={() => setSwap(f.value)}><Replace size={13} />Sostituisci</button>}{full && !full.faces?.some(x => x.range) && <label className="btn"><Upload size={13} />Aggiungi file<input type="file" hidden multiple accept={FILES} onChange={e => { take([...e.target.files!], full); e.target.value = '' }} /></label>}{full && <button className="btn" disabled={used} title={used ? 'Prima sostituiscilo' : undefined} aria-label={`Togli ${f.family} dal sito`} onClick={() => studio.run([{ op: 'font.delete', id: full.id }])}><Trash2 size={13} /></button>}</div>}
          </div>}</div> })}
      <label className="btn"><Upload size={13} />{busy ? 'Carico…' : 'Carica un font'}<input type="file" hidden multiple disabled={busy} accept={FILES} onChange={e => { take([...e.target.files!]); e.target.value = '' }} /></label>
      <p className="help">WOFF2 o WOFF, anche trascinati qui. Più file della stessa famiglia diventano un font solo, con i suoi pesi. Controlla di avere la licenza web.</p></div>
  </>
}

/** clamp(3rem, …, 6rem) → 48–96 px */
const sizeLabel = (v: string) => { const px = (x: string) => /rem$/.test(x) ? Math.round(parseFloat(x) * 16) : parseFloat(x), m = v.match(/^clamp\(\s*([\d.]+(?:rem|px)).*?([\d.]+(?:rem|px))\s*\)$/); return m ? `${px(m[1])}–${px(m[2])} px` : /^[\d.]+rem$/.test(v) ? `${px(v)} px` : v }
/** Le misure lette nella pagina, come le vogliono i controlli: corpo in px, interlinea e spaziatura in rapporto al corpo. */
const measured = (c?: Record<string, string>) => { if (!c) return; const px = parseFloat(c['font-size']), k = (v: string, d: number) => v === 'normal' ? d : parseFloat(v) / px; return { 'font-family': c['font-family'], 'font-weight': c['font-weight'], 'font-size': px, 'line-height': k(c['line-height'], 1.2), 'letter-spacing': k(c['letter-spacing'], 0) } }
const TAG: Record<string, string> = { h1: 'H1', h2: 'H2', h3: 'H3', h4: 'H4', h5: 'H5', h6: 'H6', p: 'Paragrafo', small: 'Piccolo' }
const DEVICE_HELP = (d: keyof typeof BREAKPOINTS) => d === 'base' ? 'Vale ovunque, salvo cambi sugli altri dispositivi.' : `Vale solo per ${BREAKPOINTS[d].label.toLowerCase()}.`

/** Crea gli stili globali da quelli che il sito ha già: a schermo non cambia nulla, ma da qui in poi si regolano in un punto solo. */
function fromSite(l: Found): TypeStyle[] {
  const doc = studio.s.doc!, fonts = fontChoices(doc)
  const one = (c: Record<string, string>): Record<string, string> => { const px = parseFloat(c['font-size']), fam = fonts.find(f => f.family === familyOf(c['font-family'])); return { ...(fam ? { 'font-family': fam.value } : {}), 'font-size': `${+(px / 16).toFixed(3)}rem`, 'font-weight': c['font-weight'], ...(c['line-height'] === 'normal' ? {} : { 'line-height': String(+(parseFloat(c['line-height']) / px).toFixed(2)) }), 'letter-spacing': c['letter-spacing'] === 'normal' ? '0em' : `${+(parseFloat(c['letter-spacing']) / px).toFixed(3)}em` } }
  return Object.keys(TAG).flatMap(tag => {
    const at = (d: string) => l.find(x => x.device === d)?.tags.find(t => t.tag === tag), b = at('base'); if (!b) return []
    const base = one(b.css), styles: Styles = { base }; let up = base
    // sugli altri dispositivi si scrive solo ciò che cambia
    for (const d of ['tablet', 'mobile'] as const) { const x = at(d); if (!x) continue; const v = one(x.css), diff = Object.fromEntries(Object.entries(v).filter(([k, y]) => up[k] !== y)); if (Object.keys(diff).length) styles[d] = diff; up = { ...up, ...v } }
    return [{ id: tag, name: TAG[tag], styles }]
  })
}

function Global() {
  const { doc: d, device, view, rev } = useStudio(), doc = d!, scale = doc.type ?? [], hit = studio.selected(), [open, setOpen] = useState(''), [g, setG] = useState(SCALE_DEFAULT), [gen, setGen] = useState(false), [name, setName] = useState<string | null>(null), [found, setFound] = useState<Found[number]['tags']>([]), [busy, setBusy] = useState(false)
  useEffect(() => { let on = true; const t = setTimeout(() => studio.readTypes().then(l => { if (on) setFound(l) }), 250); return () => { on = false; clearTimeout(t) } }, [view.id, rev, device, !!scale.length])
  // H2 piccolo, Paragrafo grande: varianti trovate nel codice del sito
  const kin = (id: string) => /^(h[1-6]|p)-\d+$/.test(id)
  const uses = (id: string) => [...doc.pages, ...doc.components].reduce((n, r) => n + reachable({ ...doc, components: [] }, r.root).filter(x => x.scale === id).length, 0)
  const count = (id: string) => found.find(t => t.tag === id)?.n ?? (TAG[id] || kin(id) ? 0 : uses(id)), num = (k: 'mobile' | 'desktop', l: string) => <label><span className="lab">{l}</span><input type="number" min={12} max={32} value={g[k]} onChange={e => setG({ ...g, [k]: +e.target.value || 16 })} /></label>
  const ratio = (k: 'ratioMobile' | 'ratioDesktop', l: string) => <label><span className="lab">{l}</span><Sel label={l} value={String(g[k])} onChange={v => setG({ ...g, [k]: +v })} options={RATIOS.map(([v, n]) => ({ value: String(v), label: `${n} ${v}` }))} /></label>
  const read = async () => { setBusy(true); const l = await studio.readTypesAll(), styles = fromSite(l); setBusy(false); if (styles.length && studio.run([{ op: 'type.set', styles: [...styles, ...scale.filter(s => !styles.some(x => x.id === s.id))] }])) studio.toast('Stili letti dal sito. Ora li regoli da qui.') }
  const missing = found.filter(t => TAG[t.tag] && !scale.some(s => s.id === t.tag))
  return <>
    <div className="sec"><h3>Stili globali</h3>
      {scale.length ? <p className="help">Cambi H1 qui e cambia in tutto il sito, anche nelle sezioni scritte a codice.</p> : <><p className="help">{found.length ? `Questa pagina usa ${found.filter(t => TAG[t.tag]).map(t => TAG[t.tag]).join(', ')}, con misure scritte nel codice.` : 'Non ci sono ancora stili globali.'} Portali qui per regolarli in un punto solo.</p><button className="btn pri" disabled={busy || !found.length} onClick={read}>{busy ? 'Leggo il sito…' : 'Usa gli stili del sito'}</button></>}
      {scale.length > 0 && missing.length > 0 && <><p className="help">{missing.map(t => TAG[t.tag]).join(', ')}: nel sito ci sono, qui ancora no.</p><button className="btn" disabled={busy} onClick={async () => { setBusy(true); const l = fromSite(await studio.readTypesAll()).filter(s => missing.some(m => m.tag === s.id)); setBusy(false); if (l.length) studio.run([{ op: 'type.set', styles: [...scale, ...l].sort((a, b) => ORDER.indexOf(a.id) - ORDER.indexOf(b.id)) }]) }}>{busy ? 'Leggo il sito…' : 'Aggiungi'}</button></>}
    </div>
    {scale.map(t => { const b = t.styles.base ?? {}, seen = found.find(x => x.tag === t.id)?.css, n = count(t.id), on = hit && ['heading', 'text', 'button', 'link'].includes(hit.node.type), fam = fontChoices(doc).find(f => f.value === b['font-family'])?.family, w = b['font-weight'] ?? (t.css ? seen?.['font-weight'] : undefined); return <div key={t.id} className="type" data-off={!n || undefined}><button className="type-h" aria-expanded={open === t.id} onClick={() => setOpen(open === t.id ? '' : t.id)}>
      <span style={{ fontFamily: fam ? `"${fam}", system-ui` : undefined, fontWeight: w as any, letterSpacing: b['letter-spacing'], fontSize: kin(t.id) ? 17 : ({ h1: 30, h2: 26, h3: 22, h4: 19, h5: 17, h6: 15, lead: 16, p: 14, small: 12 } as Record<string, number>)[t.id] ?? 16 }}>{t.name}</span>
      <small><b>{sizeLabel(t.styles[device]?.['font-size'] ?? b['font-size'] ?? (seen ? `${Math.round(parseFloat(seen['font-size']) * 10) / 10} px` : ''))}</b>{[w && (WEIGHT_NAMES[+w] ?? w), n ? `${n} ${TAG[t.id] || kin(t.id) ? 'in pagina' : 'nel sito'}` : TAG[t.id] || kin(t.id) ? 'non in pagina' : 'non usato'].filter(Boolean).join(', ')}</small></button>
      {open === t.id && <div className="sec nest"><p className="help">{DEVICE_HELP(device)}</p>
        <StyleEditor only="text" k={'type' + t.id} styles={t.styles} from={measured(seen)} put={(styles, m) => studio.run([{ op: 'type.update', id: t.id, styles }], m)} />
        <div className="btns">{on && <button className="btn" onClick={() => studio.run([{ op: 'node.update', id: hit.node.id, scale: hit.node.scale === t.id ? '' : t.id }])}>{hit.node.scale === t.id ? 'Togli dalla selezione' : 'Applica alla selezione'}</button>}{!/^(h[1-6]|p|small)$/.test(t.id) && !kin(t.id) && <button className="btn" disabled={uses(t.id) > 0} onClick={() => studio.run([{ op: 'type.delete', id: t.id }])}><Trash2 size={13} />Elimina</button>}</div></div>}</div> })}
    <div className="sec">
      {scale.length > 0 && (name === null ? <button className="btn" onClick={() => setName('')}><Plus size={13} />Stile di testo</button> : <form className="inline" onSubmit={e => { e.preventDefault(); if (name.trim()) { const id = uid('s'); studio.run([{ op: 'type.set', styles: [...scale, { id, name: name.trim(), styles: { base: { ...scale.find(t => t.id === 'p')?.styles.base } } }] }]); setOpen(id) } setName(null) }}><input autoFocus aria-label="Nome dello stile" placeholder="es. Etichetta" value={name} onChange={e => setName(e.target.value)} /><button className="btn pri">Crea</button></form>)}
      {gen ? <div className="form"><div className="two">{num('mobile', 'Testo su mobile')}{num('desktop', 'Testo su desktop')}</div><div className="two">{ratio('ratioMobile', 'Rapporto mobile')}{ratio('ratioDesktop', 'Rapporto desktop')}</div>
        <div className="scale" aria-hidden="true">{generateScale(g).slice(0, 6).map((t, i) => <span key={t.id} style={{ fontSize: Math.min(64, g.desktop * g.ratioDesktop ** (5 - i)) * .55 }}>{t.name}</span>)}</div>
        <div className="btns"><button className="btn pri" onClick={() => { if (studio.run([{ op: 'type.set', styles: generateScale(g, scale) }])) setGen(false) }}>{scale.length ? 'Ricalcola le misure' : 'Crea la scala'}</button><button className="btn" onClick={() => setGen(false)}>Annulla</button></div>{scale.length > 0 && <p className="help">Cambia corpo, interlinea e spaziatura. Font, pesi e colori restano.</p>}</div>
        : <button className="btn" onClick={() => setGen(true)}>{scale.length ? 'Ricalcola tutte le misure' : 'Crea una scala nuova'}</button>}</div>
  </>
}
const ORDER = ['h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'lead', 'p', 'small']
export const Typography = () => <><Fonts /><Global /></>
