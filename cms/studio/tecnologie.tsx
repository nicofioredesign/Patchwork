import { tr } from '../core/lingua.ts'
import { useMemo } from 'react'
import { Box, Code2, Component, Copy, Database, Languages, Palette, PackageX, Plug, Server, Shapes, Sparkles, type LucideIcon } from 'lucide-react'
import SERVIZI from '../core/servizi.json'
import { copy, PLACE, STORE } from './common.ts'
import { studio, useStudio } from './state.ts'

interface Voce { name: string; version?: string; note?: string }
const ICONE: Record<string, LucideIcon> = { Online: Server, Servizi: Plug, Base: Code2, Stile: Palette, Componenti: Component, Animazioni: Sparkles, '3D': Box, Icone: Shapes, Contenuti: Database, Lingue: Languages, 'Installate ma non usate': PackageX }
const ORDINE = ['Base', 'Stile', 'Componenti', 'Animazioni', '3D', 'Icone', 'Contenuti', 'Lingue', 'Strumenti']
const TRACCE = { google: 'Google Search Console', meta: 'Meta Business', gtm: 'Google Tag Manager', ga: 'Google Analytics', ads: 'Google Ads', pixel: 'Pixel di Meta', tiktok: 'TikTok Pixel' } as const
const VISITA = 'Riceve dati da chi visita: va nell\'informativa'
const corta = (v?: string) => v?.match(/^\d+(\.\d+)?/)?.[0] ?? '', grande = (t: string) => t.charAt(0).toUpperCase() + t.slice(1)

/** Con cosa è fatto il sito e su cosa gira: dal codice, dalle pagine, dalle impostazioni e dal server che risponde adesso. */
export function Tecnologie() {
  const { doc: d, stack, hosting, storage, access, ai, tecnica: t } = useStudio(), doc = d!
  const gruppi = useMemo(() => {
    const out: [string, Voce[]][] = [], list = stack?.list ?? [], host = list.find(x => x.group === 'Hosting')
    const online: Voce[] = studio.api.demo ? [] : [{ name: grande(PLACE[hosting] ?? hosting), note: hosting === 'locale' ? 'Hosting: stai lavorando in locale' : 'Hosting' }]
    if (t?.rete && t.rete !== PLACE[hosting]) online.push({ name: t.rete, note: 'Sta davanti al sito e gestisce le richieste' })
    if (host && host.name !== PLACE[hosting]) online.push({ name: `Pronto per ${host.name}`, note: 'Nel progetto c\'è già la configurazione' })
    if (!studio.api.demo) online.push({ name: grande((STORE[storage] ?? storage).split(':')[0]), note: storage === 'cloudflare' ? 'Contenuti su D1, file su R2' : 'Qui stanno contenuti e immagini' }, { name: access ? 'Cloudflare Access' : 'Email e password', note: hosting === 'locale' ? 'Come si entrerà nello studio online' : 'Come si entra nello studio' })
    if (t?.email) online.push({ name: t.email, note: 'Invia le email di recupero password' })
    if (ai) online.push({ name: ai, note: 'Modello AI dello studio' })
    if (t?.node) online.push({ name: 'Node.js', version: t.node, note: 'Esegue il sito' })
    out.push(['Online', online])
    // servizi: quelli accesi nelle impostazioni, quelli scritti nel codice, quelli incorporati nelle pagine
    const s = new Map<string, Voce>(), metti = (name: string, dove: string, dati: boolean, nota = '') => { if (!s.has(name)) s.set(name, { name, note: [dove, nota || (dati ? VISITA : '')].filter(Boolean).join('. ') }) }
    for (const [k, name] of Object.entries(TRACCE)) if (doc.site.track?.[k as 'ga']) metti(name, 'Da Google e Pixel', k !== 'google' && k !== 'meta')
    for (const x of stack?.servizi ?? []) metti(x.name, `${tr(x.group)}, nel codice`, x.dati, x.note && tr(x.note))
    const testo = JSON.stringify([doc.pages, doc.components, doc.collections]); for (const [g, name, re, n] of SERVIZI) if (!s.has(name) && new RegExp(re).test(testo)) metti(name, `${tr(g)}, nelle pagine`, n === 'visita')
    if (doc.fonts?.some(f => !f.faces?.length)) metti('Google Fonts, da Google', 'Font, da Design', true); else if (doc.fonts?.length) metti('Google Fonts', 'Font, da Design', false, 'Copiati nel sito: Google non riceve dati da chi visita')
    out.push(['Servizi', [...s.values()]])
    const usate = list.filter(x => x.group !== 'Hosting' && x.uso !== 'no'), nomi = [...new Set([...ORDINE, ...usate.map(x => x.group)])]
    for (const g of nomi) out.push([g, usate.filter(x => x.group === g).map(x => ({ name: x.name, version: x.version, note: x.uso === 'cms' ? 'Serve allo studio: il codice del sito non la usa' : x.note && grande(tr(x.note)) }))])
    out.push(['Installate ma non usate', list.filter(x => x.uso === 'no').map(x => ({ name: x.name, version: x.version, note: 'Nel codice del sito non compare: puoi chiedere di toglierla' }))])
    return out.filter(([g, l]) => l.length || g === 'Servizi')
  }, [doc, stack, hosting, storage, access, ai, t])
  const testo = () => gruppi.filter(g => g[1].length).map(([g, l]) => `${tr(g)}\n${l.map(x => `- ${[x.name, x.version].filter(Boolean).join(' ')}`).join('\n')}`).join('\n\n')
  return <div className="tec">
    {gruppi.map(([g, l]) => { const I = ICONE[g] ?? Plug; return <div className="sec" key={g}><h3><I size={14} />{tr(g)}<small>{l.length || ''}</small></h3>
      {l.length ? <ul>{l.map(x => <li key={x.name}><strong>{x.name}</strong>{corta(x.version) && <span title={x.version}>{corta(x.version)}</span>}{x.note && <small>{x.note}</small>}</li>)}</ul> : <p className="help">Nessun servizio esterno riconosciuto nel codice, nelle pagine e nelle impostazioni.</p>}</div> })}
    {!!stack?.notes.length && <div className="sec"><h3>Da sapere</h3>{stack.notes.map(n => <p className="help" key={n}>{tr(n)}</p>)}</div>}
    <div className="sec"><div className="btns"><button className="btn" onClick={() => copy(testo())}><Copy size={13} />Copia l&apos;elenco</button></div><p className="help">Il codice si rilegge a ogni aggiornamento di Patchwork, o con <code>npm run cms:stack</code>. Il resto è sempre quello di adesso.</p></div>
  </div>
}
