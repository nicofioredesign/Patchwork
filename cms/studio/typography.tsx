import { useEffect, useState } from 'react'
import { Plus, Replace, Trash2, Upload , ALargeSmall } from 'lucide-react'
import { BREAKPOINTS, type FontFamily, type Styles, type TypeStyle } from '../core/types.ts'
import { familyOf, fontChoices, fontId, fontUses, readFontName, WEIGHT_NAMES, type FontChoice } from '../core/fonts.ts'
import { reachable } from '../core/css.ts'
import { uid } from '../core/ops.ts'
import { doppioni, sulDispositivo, generateScale, RATIOS, SCALE_DEFAULT } from '../core/typography.ts'
import { Destra, Riga } from './destra.tsx'
import { Row, Sel, Txt } from './fields.tsx'
import { fitOf, FontPicker } from './fonts.tsx'
import { DEVICES, vaiSu } from './common.ts'
import { panelOf, Tabs } from './keys.tsx'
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

const chiudi = () => studio.scegli(null)
function Fonts() {
  const { doc: d, scelta } = useStudio(), doc = d!, roles = doc.tokens.filter(t => t.kind === 'font'), [swap, setSwap] = useState(''), [busy, setBusy] = useState(false), [hot, setHot] = useState(false)
  // quelli del sito, più quelli chiamati per nome dalla palette e caricati dal codice
  const mine = fontChoices(doc).filter(f => f.group !== 'Del sito'), code = roles.map(t => familyOf(t.value)).filter((x, i, l) => l.indexOf(x) === i && !mine.some(m => m.family === x) && !/^(system-ui|sans-serif|serif|monospace|inherit)$/.test(x)).map((family): FontChoice => ({ value: family, label: family, family, weights: [], italic: false, group: 'Del sito' })), tutti = [...code, ...mine]
  const take = async (l: FileList | File[], into?: FontFamily) => { setBusy(true); const ids = await uploadFonts([...l], into); setBusy(false); if (ids[0]) studio.scegli(`f:var(--f-${ids[0]})`) }
  const add = () => { let n = roles.length + 1; while (doc.tokens.some(t => t.cssVar === `--font-${n}`)) n++; const id = uid('t'); if (studio.run([{ op: 'token.set', token: { id, kind: 'font', name: `Font ${n}`, cssVar: `--font-${n}`, value: roles[0]?.value ?? 'system-ui, sans-serif' } }])) studio.scegli(id) }
  const famiglia = (v: string) => { const id = v.match(/^var\(--f-([\w-]+)\)/)?.[1]; return nice(doc.fonts?.find(f => f.id === id)?.family ?? familyOf(v)) }
  const usi = (f: FontChoice) => { const u = fontUses(doc, f), used = u.roles.length + u.styles.length + u.places > 0, where = [...u.roles, ...u.styles.filter(s => !u.roles.length || !/^H[1-6]$/.test(s))].slice(0, 4).join(', '); return { used, at: [where, u.places ? `${u.places} ${u.places === 1 ? 'elemento' : 'elementi'}` : ''].filter(Boolean).join(', ') } }
  const t = roles.find(x => x.id === scelta), f = tutti.find(x => 'f:' + x.value === scelta), id = f && idOf(f), full = id ? doc.fonts?.find(x => x.id === id) : undefined, asset = !full && id ? doc.assets.find(a => a.id === id) : undefined, files = full?.faces?.filter(x => !x.range) ?? [], u = f && usi(f)
  return <>
    <h3 className="pgs-h">Font del sito<button className="ic" aria-label="Aggiungi un ruolo" title="Aggiungi un ruolo, es. Etichette" onClick={add}><Plus size={14} /></button></h3>
    <div className="rows">{roles.map(x => <Riga key={x.id} id={x.id} icona={<ALargeSmall size={14} />} nome={x.name} sotto={famiglia(x.value)} />)}{!roles.length && <p className="help pgs-n">Con un ruolo, es. Titoli, cambi il font in un punto solo e cambia in tutto il sito.</p>}</div>
    <div data-hot={hot || undefined} onDragOver={e => { e.preventDefault(); setHot(true) }} onDragLeave={() => setHot(false)} onDrop={e => { e.preventDefault(); e.stopPropagation(); setHot(false); take(e.dataTransfer.files) }}>
      <h3 className="pgs-h">Font in uso</h3>
      <div className="rows">{tutti.map(x => { const k = usi(x); return <Riga key={x.value} id={'f:' + x.value} nome={<b style={{ fontFamily: `"${x.family}", system-ui` }}>{nice(x.family)}</b>} sotto={k.used ? k.at : 'Non usato'} onClick={() => { setSwap(''); studio.scegli('f:' + x.value) }} /> })}</div>
      <div className="sec"><label className="btn"><Upload size={13} />{busy ? 'Carico…' : 'Carica un font'}<input type="file" hidden multiple disabled={busy} accept={FILES} onChange={e => { take([...e.target.files!]); e.target.value = '' }} /></label>
        <p className="help">WOFF2 o WOFF, anche trascinati qui. Controlla di avere la licenza web.</p></div></div>
    {t && <Destra id={t.id} titolo={t.name} sotto="Ruolo" chiudi={chiudi}><div className="sec"><Row label="Nome" stack><Txt label={`Nome del ruolo ${t.name}`} commit value={t.name} onChange={name => name.trim() && studio.run([{ op: 'token.set', token: { ...t, name } }])} /></Row><div><span className="lab">Font</span><FontPicker raw value={t.value} onPick={value => studio.run([{ op: 'token.set', token: { ...t, value } }], t.id + 'v')} /></div><p className="help">Cambiandolo qui cambia in tutto il sito, ovunque si usi questo ruolo.</p></div>
      {roles.length > 1 && <div className="sec">{(usato => <><button className="btn" aria-label={`Elimina il ruolo ${t.name}`} title={usato ? 'Ancora in uso' : undefined} disabled={usato} onClick={() => { studio.run([{ op: 'token.delete', id: t.id }]); chiudi() }}><Trash2 size={13} />Elimina</button>{usato && <p className="help">È in uso: prima toglilo dagli stili.</p>}</>)(JSON.stringify([doc.type, doc.classes, doc.pages, doc.components]).includes(`var(${t.cssVar})`))}</div>}</Destra>}
    {f && u && <Destra id={'f:' + f.value} titolo={nice(f.family)} sotto="Font" chiudi={chiudi}>
      <div className="sec"><p className="fo-pr" style={{ fontFamily: `"${f.family}", system-ui` }}>Aa Bb Cc 123</p><p className="help">{u.used ? `Lo usano: ${u.at}.` : 'Non lo usa nessuno stile.'}</p></div>
      <div className="sec fnt-b"><h3>{files.length ? 'File e pesi' : 'Da dove arriva'}</h3>
        {files.length > 0 ? <ul>{files.map((x, i) => <li key={x.url}><Sel label={`Peso del file ${i + 1}`} value={x.weight} onChange={weight => studio.run([{ op: 'font.add', font: withFaces(full!, full!.faces!.map(y => y === x ? { ...y, weight } : y)) }])} options={[...WEIGHTS, { value: '100 900', label: 'Variabile 100–900' }, ...(WEIGHT_NAMES[+x.weight] || x.weight === '100 900' ? [] : [{ value: x.weight, label: x.weight }])]} />
          <button className="btn" aria-pressed={x.style === 'italic'} title="Corsivo" onClick={() => studio.run([{ op: 'font.add', font: withFaces(full!, full!.faces!.map(y => y === x ? { ...y, style: x.style === 'italic' ? 'normal' : 'italic' } : y)) }])}><em>I</em></button><button className="ic" aria-label="Togli questo file" disabled={files.length < 2} onClick={() => studio.run([{ op: 'font.add', font: withFaces(full!, full!.faces!.filter(y => y !== x)) }])}><Trash2 size={13} /></button></li>)}</ul>
          : <p className="help">{!id ? 'Lo carica il codice del sito, o il plugin Google Fonts.' : asset ? 'Un file solo, dai File.' : `Da Google Fonts${full?.faces?.length ? ', copiato nel sito' : ''}: ${full?.variable ? `variabile da ${full.weights[0]} a ${full.weights.at(-1)}` : f.weights.join(', ')}.`}</p>}
        {full && !full.faces?.some(x => x.range) && <label className="btn"><Upload size={13} />Aggiungi file<input type="file" hidden multiple accept={FILES} onChange={e => { take([...e.target.files!], full); e.target.value = '' }} /></label>}</div>
      <div className="sec">{swap === f.value ? <><h3>Sostituisci con</h3><FontPicker real startOpen value="" onPick={v => { const to = v.slice(8, -1); if (studio.run([{ op: 'font.replace', from: id ?? f.family, to }])) { studio.toast(`${nice(f.family)} sostituito in tutto il sito.`); setSwap(''); studio.scegli('f:' + v) } }} /></>
        : <div className="btns">{u.used && <button className="btn" onClick={() => setSwap(f.value)}><Replace size={13} />Sostituisci ovunque</button>}{full && <button className="btn" disabled={u.used} title={u.used ? 'Prima sostituiscilo' : undefined} aria-label={`Togli ${f.family} dal sito`} onClick={() => { studio.run([{ op: 'font.delete', id: full.id }]); chiudi() }}><Trash2 size={13} />Togli</button>}</div>}</div></Destra>}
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
  const { doc: d, device, view, rev, scelta } = useStudio(), doc = d!, scale = doc.type ?? [], [g, setG] = useState(SCALE_DEFAULT), [found, setFound] = useState<Found[number]['tags']>([]), [busy, setBusy] = useState(false)
  useEffect(() => { let on = true; const t = setTimeout(() => studio.readTypes().then(l => { if (on) setFound(l) }), 250); return () => { on = false; clearTimeout(t) } }, [view.id, rev, device, !!scale.length])
  // H2 piccolo, Paragrafo grande: varianti trovate nel codice del sito
  const kin = (id: string) => /^(h[1-6]|p)-\d+$/.test(id), base = (id: string) => /^(h[1-6]|p|small)$/.test(id) || kin(id)
  const uses = (id: string) => [...doc.pages, ...doc.components].reduce((n, r) => n + reachable({ ...doc, components: [] }, r.root).filter(x => x.scale === id).length, 0)
  const count = (id: string) => found.find(t => t.tag === id)?.n ?? (TAG[id] || kin(id) ? 0 : uses(id)), num = (k: 'mobile' | 'desktop', l: string) => <label><span className="lab">{l}</span><input type="number" min={12} max={32} value={g[k]} onChange={e => setG({ ...g, [k]: +e.target.value || 16 })} /></label>
  const ratio = (k: 'ratioMobile' | 'ratioDesktop', l: string) => <label><span className="lab">{l}</span><Sel label={l} value={String(g[k])} onChange={v => setG({ ...g, [k]: +v })} options={RATIOS.map(([v, n]) => ({ value: String(v), label: `${n} ${v}` }))} /></label>
  const read = async () => { setBusy(true); const l = await studio.readTypesAll(), styles = fromSite(l); setBusy(false); if (styles.length && studio.run([{ op: 'type.set', styles: [...styles, ...scale.filter(s => !styles.some(x => x.id === s.id))] }])) studio.toast('Stili letti dal sito. Ora li regoli da qui.') }
  const missing = found.filter(t => TAG[t.tag] && !scale.some(s => s.id === t.tag))
  const add = () => { const id = uid('s'); let n = 1; while (scale.some(t => t.name === `Stile ${n}`)) n++; if (studio.run([{ op: 'type.set', styles: [...scale, { id, name: `Stile ${n}`, styles: { base: { ...scale.find(t => t.id === 'p')?.styles.base } } }] }])) studio.scegli(id) }
  const vista = (t: TypeStyle) => { const b = t.styles.base ?? {}, seen = found.find(x => x.tag === t.id)?.css, n = count(t.id), w = b['font-weight'] ?? (t.css ? seen?.['font-weight'] : undefined); return { b, seen, n, w, fam: fontChoices(doc).find(f => f.value === b['font-family'])?.family, info: [w && (WEIGHT_NAMES[+w] ?? w), n ? `${n} ${base(t.id) ? 'in pagina' : 'nel sito'}` : base(t.id) ? 'non in pagina' : 'non usato'].filter(Boolean).join(', '), px: sizeLabel(t.styles[device]?.['font-size'] ?? b['font-size'] ?? (seen && parseFloat(seen['font-size']) ? `${Math.round(parseFloat(seen['font-size']) * 10) / 10} px` : quanto(t))) } }
  // una scheda per formato: cambiandola anche la pagina passa a quel dispositivo, e a destra si lavora su quella misura
  const riga = (t: TypeStyle) => {
    const x = sulDispositivo(t, device); if (x.via) return null
    const live = found.find(f => f.tag === t.id), css = live?.css, fam = fontChoices(doc).find(f => f.value === x.font)?.family ?? (css && nice(familyOf(css['font-family']))), w = /^\d+$/.test(x.peso ?? '') ? x.peso : css?.['font-weight'], n = live?.n ?? 0, px = !x.valore && css ? Math.round(parseFloat(css['font-size']) * 10) / 10 : x.px
    return <div key={t.id} className="type" data-off={(!n && !uses(t.id)) || undefined}><button className="type-h" aria-current={scelta === t.id || undefined} title={n ? `${n} in questa pagina` : 'Non in questa pagina'} onClick={() => studio.scegli(t.id)}>
      <span style={{ fontFamily: fam ? `"${fam}", system-ui` : undefined, fontWeight: w as any, fontSize: kin(t.id) ? 17 : ({ h1: 30, h2: 26, h3: 22, h4: 19, h5: 17, h6: 15, lead: 16, p: 14, small: 12 } as Record<string, number>)[t.id] ?? 16 }}>{t.name}</span>
      <small title={fam || undefined}><b>{px ? `${px} px` : x.valore ? sizeLabel(x.valore) : 'come intorno'}</b><i>{[fam, w && (WEIGHT_NAMES[+w] ?? w)].filter(Boolean).join(', ')}</i></small></button></div>
  }
  const uniti = scale.filter(t => t.come === scelta), cur = scale.find(t => t.id === scelta), v = cur && vista(cur)
  return <>
    <h3 className="pgs-h">Stili globali{scale.length > 0 && <button className="ic" title="Nuovo stile di testo" aria-label="Nuovo stile di testo" onClick={add}><Plus size={14} /></button>}</h3>
    {(!scale.length || missing.length > 0) && <div className="sec">
      {!scale.length && <><p className="help">{found.length ? `Questa pagina usa ${found.filter(t => TAG[t.tag]).map(t => TAG[t.tag]).join(', ')}, con misure scritte nel codice.` : 'Non ci sono ancora stili globali.'} Portali qui per regolarli in un punto solo.</p><button className="btn pri" disabled={busy || !found.length} onClick={read}>{busy ? 'Leggo il sito…' : 'Usa gli stili del sito'}</button></>}
      {scale.length > 0 && missing.length > 0 && <><p className="help">{missing.map(t => TAG[t.tag]).join(', ')}: nel sito ci sono, qui ancora no.</p><button className="btn" disabled={busy} onClick={async () => { setBusy(true); const l = fromSite(await studio.readTypesAll()).filter(s => missing.some(m => m.tag === s.id)); setBusy(false); if (l.length) studio.run([{ op: 'type.set', styles: [...scale, ...l].sort((a, b) => ORDER.indexOf(a.id) - ORDER.indexOf(b.id)) }]) }}>{busy ? 'Leggo il sito…' : 'Aggiungi'}</button></>}
    </div>}
    {scale.length > 0 && <><Tabs id="formato" label="Formato" value={device} onChange={vaiSu} list={FORMATI} /><div {...panelOf('formato', device)}>{scale.filter(t => !t.come).map(riga)}</div></>}
    <div className="sec"><button className="btn" onClick={() => studio.scegli('scala')}>{scale.length ? 'Ricalcola tutte le misure' : 'Crea una scala nuova'}</button></div>
    {cur && v && <Destra id={cur.id} titolo={cur.name} sotto={`${BREAKPOINTS[device].label}, ${v.px}`} chiudi={chiudi}>
      <div className="sec"><p className="help">Cambia in tutto il sito, anche nelle sezioni scritte a codice. {DEVICE_HELP(device)}</p>{!base(cur.id) && <Row label="Nome" stack><Txt label="Nome dello stile" commit value={cur.name} onChange={name => name.trim() && studio.run([{ op: 'type.update', id: cur.id, name: name.trim() }])} /></Row>}</div>
      {uniti.length > 0 && <div className="sec"><h3>Unificati</h3><p className="help">Prendono questo aspetto: {uniti.map(t => t.name).join(', ')}.</p><button className="btn" onClick={() => studio.run([{ op: 'type.unify', ids: uniti.map(t => t.id), to: null }])}>Separa</button></div>}
      <div className="sec"><StyleEditor only="text" k={'type' + cur.id} styles={cur.styles} from={measured(v.seen)} put={(styles, m) => studio.run([{ op: 'type.update', id: cur.id, styles }], m)} /></div>
      {!base(cur.id) && <div className="sec"><button className="btn" disabled={uses(cur.id) > 0} title={uses(cur.id) ? 'Ancora in uso' : undefined} onClick={() => { studio.run([{ op: 'type.delete', id: cur.id }]); chiudi() }}><Trash2 size={13} />Elimina</button><p className="help">Per usarlo, scegli un testo nella pagina e in Stile imposta lo Stile di testo.</p></div>}</Destra>}
    {scelta === 'scala' && <Destra id="scala" titolo="Scala delle misure" chiudi={chiudi}><div className="sec form"><div className="two">{num('mobile', 'Testo su mobile')}{num('desktop', 'Testo su desktop')}</div><div className="two">{ratio('ratioMobile', 'Rapporto mobile')}{ratio('ratioDesktop', 'Rapporto desktop')}</div>
      <div className="scale" aria-hidden="true">{generateScale(g).slice(0, 6).map((t, i) => <span key={t.id} style={{ fontSize: Math.min(64, g.desktop * g.ratioDesktop ** (5 - i)) * .55 }}>{t.name}</span>)}</div>
      <button className="btn pri" onClick={() => { if (studio.run([{ op: 'type.set', styles: generateScale(g, scale) }])) chiudi() }}>{scale.length ? 'Ricalcola le misure' : 'Crea la scala'}</button>{scale.length > 0 && <p className="help">Cambia corpo, interlinea e spaziatura. Font, pesi e colori restano.</p>}</div></Destra>}
  </>
}
const FORMATI = DEVICES.map(([d, I]) => [d, <span data-d={d} title={BREAKPOINTS[d].label}><I size={16} role="img" aria-label={BREAKPOINTS[d].label} /></span>] as const)
const ORDER = ['h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'lead', 'p', 'small']
/** 120 px, su telefono 42: letto dal codice, anche se la pagina aperta non lo usa. */
const quanto = (t: TypeStyle) => { const own = t.styles.base?.['font-size']; if (own) return sizeLabel(own); const v = Object.entries(t.px ?? {}).filter(([, n]) => n), b = t.px?.base, m = v.at(-1); return !v.length || !b && t.px?.base === 0 ? (t.da?.base?.['font-size'] === 'inherit' ? 'come il testo intorno' : '') : b === undefined ? `${m![1]} px su telefono` : m![0] === 'base' ? `${b} px` : `${b} px, telefono ${m![1]}` }
/** Lo stesso livello con aspetti diversi si vede appena arrivi: a sinistra quale, a destra si decide. */
function Doppi() {
  const { doc: d, scelta, view, rev, device } = useStudio(), doc = d!, scale = doc.type ?? [], l = doppioni(scale), [h1, setH1] = useState<{ text: string; id?: string }[]>([]), [tiene, setTiene] = useState(''), [no, setNo] = useState<string[]>([])
  useEffect(() => { let on = true; const t = setTimeout(() => studio.readTypes().then(() => { if (on) setH1(studio.h1) }), 400); return () => { on = false; clearTimeout(t) } }, [view.id, rev, device])
  useEffect(() => { setTiene(''); setNo([]) }, [scelta])
  if (!l.length && h1.length < 2) return null
  const cur = l.find(x => 'u:' + x.id === scelta), tutti = cur ? [scale.find(t => t.id === cur.id)!, ...cur.altri] : [], vale = tutti.find(t => t.id === tiene) ?? tutti[0], altri = tutti.filter(t => t !== vale && !no.includes(t.id))
  const unisci = () => { if (!cur) return; const ids = [...altri.map(t => t.id), vale.id].filter(id => id !== cur.id); // se il livello base resta fuori, il gruppo prende l'aspetto scelto senza toccarlo
    const fuori = no.includes(cur.id), to = fuori ? vale.id : cur.id; if (studio.run([{ op: 'type.unify', ids: ids.filter(id => id !== to), to, ...(fuori ? {} : { look: vale.id }) }])) { studio.toast(`${TAG[cur.id]} unificato in tutto il sito.`); chiudi() } }
  return <>
    <h3 className="pgs-h">Da unificare</h3>
    <div className="rows">{l.map(x => <Riga key={x.id} id={'u:' + x.id} nome={TAG[x.id]} sotto={`${x.altri.length + 1} aspetti diversi`} fine={<span className="tag">{x.altri.length + 1}</span>} />)}
      {h1.length > 1 && <Riga id="u:pagina" nome={`${h1.length} H1 in questa pagina`} sotto="Ne basta uno" />}</div>
    {cur && <Destra id={'u:' + cur.id} titolo={TAG[cur.id]} sotto={`${tutti.length} aspetti`} chiudi={chiudi}>
      <div className="sec"><p className="help">Nel sito lo stesso livello è scritto in modi diversi. Scegli quello giusto: gli altri lo prendono.</p></div>
      <div className="uni" role="radiogroup" aria-label={`Aspetto giusto per ${TAG[cur.id]}`}>{tutti.map(t => { const b = { ...t.da?.base, ...t.styles.base }, fam = fontChoices(doc).find(f => f.value === b['font-family']), v = t === vale, w = b['font-weight']; return <div key={t.id} className="uni-r" data-on={v || undefined}>
        <label><input type="radio" name={'uni' + cur.id} checked={v} onChange={() => { setTiene(t.id); setNo(no.filter(x => x !== t.id)) }} /><span><b style={{ fontFamily: fam ? `"${fam.family}", system-ui` : undefined, fontWeight: (/^\d+$/.test(w ?? '') ? w : undefined) as any }}>{t.name}</b><small>{[quanto(t), WEIGHT_NAMES[+w!]].filter(Boolean).join(', ')}</small>{t.dove?.length ? <small>{t.dove.join(', ')}</small> : null}</span></label>
        {v ? <span className="tag">Vale</span> : <button className="btn" aria-pressed={!no.includes(t.id)} title={no.includes(t.id) ? 'Resta com\'è' : 'Prenderà l\'aspetto scelto'} onClick={() => setNo(no.includes(t.id) ? no.filter(x => x !== t.id) : [...no, t.id])}>{no.includes(t.id) ? 'Resta' : 'Unisci'}</button>}</div> })}</div>
      <div className="sec"><button className="btn pri" disabled={!altri.length} onClick={unisci}>{altri.length === tutti.length - 1 ? 'Unifica tutti' : `Unifica ${altri.length + 1}`}</button><button className="btn" onClick={() => { if (studio.run([{ op: 'type.keep', ids: cur.altri.map(t => t.id), ok: true }])) chiudi() }}>Lascia diversi</button><p className="help">Cambia solo l'aspetto, i testi restano. Si può sempre separare, dallo stile {TAG[cur.id]}.</p></div></Destra>}
    {scelta === 'u:pagina' && h1.length > 1 && <Destra id="u:pagina" titolo="H1 in questa pagina" sotto={String(h1.length)} chiudi={chiudi}><div className="sec"><p className="help">L'H1 dice di cosa parla la pagina: tienine uno, gli altri diventano H2.</p></div>
      <div className="rows">{h1.map((x, i) => <div className="line" key={i}><button className="grow" disabled={!x.id} onClick={() => x.id && studio.select(x.id)}><span>{x.text || 'Senza testo'}<small>{i ? 'Da cambiare in H2' : 'Il primo della pagina'}</small></span></button></div>)}</div>
      <div className="sec"><p className="help">Aprilo e cambia il livello in Contenuto. Se il titolo è scritto nel codice, il livello si cambia lì.</p></div></Destra>}
  </>
}
export const Typography = () => <><Doppi /><Global /><Fonts /></>
