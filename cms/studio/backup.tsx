import { useEffect, useState } from 'react'
import { Copy, Download, Upload } from 'lucide-react'
import { layout, README, readManifest, remap, siteFiles, stampName, type Manifest } from '../core/backup.ts'
import { unzip, zip } from '../core/zip.ts'
import { Pct } from './fields.tsx'
import { copy } from './common.ts'
import { studio, useStudio } from './state.ts'

const enc = (s: string) => new TextEncoder().encode(s), many = (n: number, a: string, b: string) => `${n} ${n === 1 ? a : b}`
const mb = (n: number) => n < 1e6 ? `${Math.max(1, Math.round(n / 1e3))} KB` : `${(n / 1e6).toFixed(1).replace('.', ',')} MB`
const save = (name: string, b: Blob) => { if (studio.api.save) return studio.api.save(name, b); const a = document.createElement('a'), u = URL.createObjectURL(b); a.href = u; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(u), 60_000); return Promise.resolve() }

/** Tutto avviene in questo browser: il server legge solo i file, uno alla volta. */
export function Backup() {
  const { doc } = useStudio(), [job, setJob] = useState<{ v: number; label: string } | null>(null), [lost, setLost] = useState<string[]>([]), [last, setLast] = useState<string | null>(null), [open, setOpen] = useState<{ m: Manifest; z: Awaited<ReturnType<typeof unzip>>; size: number } | null>(null), [which, setWhich] = useState<'draft' | 'online'>('draft'), [ask, setAsk] = useState(false)
  const seen = () => studio.api.log?.().then(l => setLast(l.find(e => (e.cosa ?? e.what) === 'Backup scaricato')?.at ?? ''), () => {}); useEffect(() => { seen() }, [])
  const days = last ? Math.floor((Date.now() - +new Date(last)) / 864e5) : null, host = studio.api.demo ? 'https://cms.nomedominio.it' : location.origin
  const make = async () => {
    setLost([]); setJob({ v: 0, label: 'Preparo il backup…' })
    try {
      await studio.settled(); const { doc: draft } = await studio.api.load(), online = await studio.api.online!(), urls = siteFiles(draft, online), paths = layout(urls), files: Record<string, string> = {}, gone: string[] = [], bits: Blob[] = []
      async function* all() {
        yield { name: 'LEGGIMI.txt', data: enc(README) }
        for (const [i, u] of urls.entries()) { setJob({ v: i / urls.length, label: `File ${i + 1} di ${urls.length}` }); const r = await fetch(u).catch(() => null); if (!r?.ok) { gone.push(u); continue } files[u] = paths[u]; yield { name: paths[u], data: new Uint8Array(await r.arrayBuffer()) } }
        yield { name: 'backup.json', data: enc(JSON.stringify({ kit: 'cms', v: 1, at: new Date().toISOString(), site: draft.site.name, url: draft.site.url, draft, online, files } satisfies Manifest)) }
      }
      // ogni pezzo diventa subito un Blob: il browser può tenerlo su disco invece che in memoria
      for await (const c of zip(all())) bits.push(new Blob([c]))
      const b = new Blob(bits, { type: 'application/zip' }); await save(stampName(draft.site.name), b); setLost(gone); await studio.api.backupDone?.(); seen(); studio.toast(`Backup pronto, ${mb(b.size)}.`)
    } catch (e: any) { studio.toast(e?.message || 'Backup non riuscito.', true) }
    setJob(null)
  }
  const read = async (f?: File) => { if (!f) return; setAsk(false); try { const z = await unzip(f), j = z.get('backup.json'); if (!j) throw new Error('Questo zip non è un backup dello studio.'); setOpen({ m: readManifest(new TextDecoder().decode(await j.read())), z, size: f.size }) } catch (e: any) { setOpen(null); studio.toast(e.message, true) } }
  const back = async () => {
    const { m, z } = open!; setAsk(false); setJob({ v: 0, label: 'Controllo i file…' })
    try {
      const doc = m[which], urls = siteFiles(doc).filter(u => m.files[u]), map = new Map<string, string>()
      for (const [i, u] of urls.entries()) {
        setJob({ v: i / urls.length, label: `File ${i + 1} di ${urls.length}` })
        // i file ancora al loro posto non si ricaricano
        if ((await fetch(u, { method: 'HEAD' }).catch(() => null))?.ok) continue
        const f = z.get(m.files[u]); if (!f) throw new Error(`Nel backup manca ${m.files[u]}.`)
        const name = m.files[u].split('/').at(-1)!, a = await studio.api.upload(new File([await f.read()], name, { type: /\.webm$/.test(name) ? 'video/webm' : /\.mp4$/.test(name) ? 'video/mp4' : '' })); map.set(u, a.url)
      }
      const next = remap(doc, map); delete next.lastmod
      if (studio.run([{ op: 'doc.replace', doc: { ...next, rev: studio.s.doc!.rev } }])) { await studio.settled(); if (studio.s.save !== 'error') { studio.toast('Backup ripristinato in bozza. Controllalo, poi pubblica.'); setOpen(null); studio.set({ view: { kind: 'page', id: studio.s.doc!.pages[0].id }, sel: null }) } }
    } catch (e: any) { studio.toast(e.message, true) }
    setJob(null)
  }
  return <>
    <div className="sec form"><h3>Scarica una copia</h3><p className="help">Uno zip con bozza, versione online, immagini, video e font. Senza utenti né password.</p>
      {last === null ? null : last ? <p className={days! > 30 ? 'warn' : 'help'}>Ultimo backup {days === 0 ? 'oggi' : days === 1 ? 'ieri' : `${days} giorni fa`}.</p> : <p className="help">Non hai ancora fatto un backup.</p>}
      {job && !open ? <Pct v={job.v} label={job.label} /> : <button className="btn pri" disabled={!!job} onClick={make}><Download size={13} />Scarica il backup</button>}
      {lost.length > 0 && <p className="bad">Mancano {many(lost.length, 'file che il sito cita ma non trova', 'file che il sito cita ma non trova')}: {lost.slice(0, 5).join(', ')}</p>}</div>
    <div className="sec form"><h3>Ripristina da un backup</h3>
      {!open ? <><p className="help">Torna in bozza: online non cambia nulla finché non pubblichi, e puoi annullare.</p><label className="btn"><Upload size={13} />Scegli lo zip<input type="file" accept=".zip,application/zip" hidden onChange={e => { read(e.target.files?.[0]); e.target.value = '' }} /></label></>
        : <><p><strong>{open.m.site}</strong>, {new Date(open.m.at).toLocaleString('it-IT', { dateStyle: 'long', timeStyle: 'short' })}</p><p className="help">{many(open.m[which].pages.length, 'pagina', 'pagine')}, {many(Object.keys(open.m.files).length, 'file', 'file')}, {mb(open.size)}.</p>
          {open.m.site !== doc!.site.name && <p className="warn">È il backup di un altro sito: sostituirebbe tutti i contenuti di {doc!.site.name}.</p>}
          <div className="seg" role="group" aria-label="Quale versione">{([['draft', 'La bozza'], ['online', 'Quella online']] as const).map(([v, l]) => <button key={v} aria-pressed={which === v} onClick={() => setWhich(v)}>{l}</button>)}</div>
          {job ? <Pct v={job.v} label={job.label} /> : ask ? <div className="ask"><p>Sostituire la bozza attuale di {doc!.site.name} con questa?</p><div className="btns"><button className="btn" onClick={() => setAsk(false)}>Annulla</button><button className="btn pri" onClick={back}>Sostituisci</button></div></div> : <div className="btns"><button className="btn" onClick={() => setOpen(null)}>Cambia file</button><button className="btn pri" onClick={() => setAsk(true)}>Ripristina in bozza</button></div>}</>}</div>
    <div className="sec form"><h3>Dal computer, anche in automatico</h3><p className="help">Nella cartella del progetto, con lo stesso <code>CMS_TOKEN</code> del sito online.</p>
      {([['Salva uno zip nella cartella backup', `npm run cms:backup -- ${host}`], ['Porta qui il sito online, per lavorarci in locale', `npm run cms:pull -- ${host}`]] as const).map(([l, c]) => <div key={c}><span className="lab">{l}</span><div className="made"><input readOnly aria-label={l} value={c} onFocus={e => e.currentTarget.select()} /><button className="btn" aria-label={`Copia: ${l}`} onClick={() => copy(c)}><Copy size={13} /></button></div></div>)}</div>
  </>
}
