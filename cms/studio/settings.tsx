import { ChartNoAxesColumn, Archive, Blocks, Bot, Copy, Globe, Image as ImageIcon, Keyboard, Layers, Waypoints, type LucideIcon } from 'lucide-react'
import { useMemo } from 'react'
import { langName, rows } from '../core/i18n.ts'
import { linguaDi, lingueDi, minuscolo } from '../core/lingua.ts'
import { MEDIA_DEFAULT, type CmsDoc } from '../core/types.ts'
import { Check, FilePick, Row, Switch, Txt } from './fields.tsx'
import { MODULES, shown } from '../core/modules.ts'
import { copy, PLACE, STORE, type SettingsTab as Tab } from './common.ts'
import { TrackSettings } from './track.tsx'
import { Backup } from './backup.tsx'
import { Assistenti } from './assistenti.tsx'
import { Tecnologie } from './tecnologie.tsx'
import { Destra } from './destra.tsx'
import { studio, useStudio } from './state.ts'

const TABS: [Tab, string, LucideIcon, boolean][] = [['site', 'Sito', Globe, true], ['modules', 'Strumenti', Blocks, true], ['track', 'Google e Pixel', ChartNoAxesColumn, true], ['media', 'Immagini e video', ImageIcon, true], ['domain', 'Hosting e dominio', Waypoints, true], ['tech', 'Tecnologie', Layers, true], ['backup', 'Backup', Archive, true], ['ai', 'AI e MCP', Bot, true], ['keys', 'Scorciatoie', Keyboard, false]]

export function Settings() {
  const s = useStudio(), { scelta, sel } = s, tabs = TABS.filter(t => !t[3] || (s.role === 'seo' ? t[0] === 'site' : !s.lock && (s.role === 'full' || (s.role === 'design' && ['site', 'media', 'tech'].includes(t[0]))))), cur = tabs.find(t => t[0] === scelta)?.[0] ?? tabs[0][0]
  const P = { track: TrackSettings, site: Site, modules: Modules, media: Media, domain: Hosting, tech: Tecnologie, backup: Backup, ai: Ai, keys: Keys }[cur]
  return <section className="settings coll" aria-label="Impostazioni"><nav><h2>Impostazioni</h2>{tabs.map(([t, l, I]) => <button key={t} aria-current={(t === cur && !sel) || undefined} onClick={() => studio.scegli(t)}><I size={15} /><span>{l}</span></button>)}</nav><Destra id={cur} titolo={tabs.find(t => t[0] === cur)![1]}><P /></Destra></section>
}

function Site() {
  const { doc, schema, storage, role } = useStudio(), seo = role === 'seo', site = doc!.site, letta = useMemo(() => { const l = rows(doc!, schema, '-').flatMap(g => g.units.map(u => u.text)); /* in un sito bilingue la principale l'ha scelta una persona */ return lingueDi(l).includes(site.lang.toLowerCase().split('-')[0]) ? '' : linguaDi(l) }, [doc, schema]), put = (s: Partial<CmsDoc['site']>, k: string) => studio.run([{ op: 'site.update', site: s }], 'site' + k)
  return <div className="sec form">
    {!seo && <><Row label="Nome" stack><Txt label="Nome del sito" value={site.name} onChange={name => put({ name }, 'n')} /></Row>
    {role === 'full' && <Row label="Dominio pubblico" stack help="Serve per sitemap, canonical e condivisione."><Txt label="Dominio" commit value={site.url} onChange={url => put({ url: /^https?:\/\//.test(url) ? url : 'https://' + url }, 'u')} /></Row>}
    <Row label="Lingua" stack help="Codice a due lettere, es. it. È anche la lingua di Patchwork. Ognuno può cambiarla per sé in Account e accessi."><Txt label="Lingua" commit value={site.lang} onChange={lang => put({ lang }, 'l')} />{letta && letta !== site.lang.toLowerCase().split('-')[0] && !site.locales?.some(l => l.code === letta) && <div className="btns"><small className="help">I testi sembrano in {minuscolo(langName(letta))}.</small><button className="btn" onClick={() => put({ lang: letta }, 'l')}>Usa {letta}</button></div>}</Row></>}
    <Row label="Modello dei titoli" stack help="%s diventa il nome della pagina."><Txt label="Modello dei titoli" value={site.titleTemplate} onChange={titleTemplate => put({ titleTemplate }, 't')} /></Row>
    <Row label="Descrizione di riserva" stack><Txt label="Descrizione di riserva" area value={site.description} onChange={description => put({ description }, 'd')} /></Row>
    {!seo && <Row label="Favicon" stack help="SVG, oppure PNG quadrato da almeno 180 px."><FilePick intera kind="image" value={site.favicon ?? ''} onPick={favicon => put({ favicon }, 'f')} /></Row>}
    <Row label="Immagine di condivisione di riserva" stack><FilePick kind="image" value={site.image ?? ''} onPick={image => put({ image }, 'i')} /></Row>
    {storage === 'file' && role === 'full' && <><Check label="Mostra l'indicatore di Next.js in sviluppo" value={!!site.devBadge} onChange={devBadge => put({ devBadge }, 'b')} /><p className="help">È il tondo in basso a sinistra. Chi visita il sito non lo vede mai. Cambia al prossimo avvio di npm run dev.</p></>}
  </div>
}
/** Meno cose sullo schermo: ogni sito mostra solo gli strumenti che gli servono. */
function Modules() {
  const doc = useStudio().doc!, m = doc.site.modules, put = (modules: Record<string, boolean> | null) => studio.run([{ op: 'site.update', site: { modules } }])
  const mode = !m ? 'all' : Object.keys(m).length ? 'mine' : 'auto'
  return <><div className="sec form"><p className="help">Scegli quali strumenti vedere in questo studio. Spegnerne uno non toglie nulla dal sito.</p>
    <div className="seg" role="group" aria-label="Quanti strumenti mostrare"><button aria-pressed={mode === 'auto'} onClick={() => put({})}>Si adatta</button><button aria-pressed={mode === 'all'} onClick={() => put(null)}>Tutti</button></div>
    <p className="help">{mode === 'auto' ? 'Uno strumento compare quando il sito inizia a usarlo. Puoi accenderlo prima qui sotto.' : mode === 'all' ? 'Vedi tutto. Con "Si adatta" restano solo gli strumenti che il sito usa.' : 'Hai scelto tu alcuni strumenti. Gli altri seguono il sito.'}</p></div>
    <div className="sec mods">{MODULES.map(x => { const on = shown(doc, x.id), used = x.used(doc); return <div className="mod" key={x.id}><span><strong>{x.name}</strong><small>{x.help}{!on && used ? ' Il sito lo usa già: lì continua a funzionare.' : ''}</small></span><Switch label={x.name} on={on} onChange={v => put({ ...(m ?? Object.fromEntries(MODULES.map(y => [y.id, true]))), [x.id]: v })} /></div> })}</div></>
}
function Media() {
  const { doc, ai } = useStudio(), m = { ...MEDIA_DEFAULT, ...doc!.site.media }, put = (p: Partial<typeof m>) => studio.run([{ op: 'site.update', site: { media: { ...m, ...p } } }], 'media' + Object.keys(p))
  return <><div className="sec form"><h3>Immagini</h3>
    <Check label="Converti in WebP" value={m.webp} onChange={webp => put({ webp })} />
    <p className="help">JPG e PNG diventano WebP al caricamento, con versioni più piccole per telefono e tablet. SVG, GIF e AVIF restano come sono. Dati di posizione e fotocamera vengono tolti.</p>
    {m.webp && <><Row label="Qualità"><div className="range"><input type="range" aria-label="Qualità" min={50} max={95} value={m.quality} onChange={e => put({ quality: +e.target.value })} /><output>{m.quality}</output></div></Row>
    <Row label="Larghezza max"><select aria-label="Larghezza massima" value={m.maxWidth} onChange={e => put({ maxWidth: +e.target.value })}>{[1600, 1920, 2560, 3840].map(n => <option key={n} value={n}>{n} px</option>)}</select></Row></>}
    <h3>Testi alternativi</h3><Check label="Scrivili con l'AI quando carico" value={!!m.alt} onChange={alt => put({ alt })} /><p className="help">{ai ? 'Ogni foto che carichi riceve una descrizione, segnata da rileggere.' : 'Funziona dopo aver messo CMS_AI_KEY tra le variabili del sito.'} Li trovi tutti in Immagini.</p></div>
    <div className="sec form"><h3>Video</h3><Check label="Converti in WebM" value={m.webm} onChange={webm => put({ webm })} />
    <p className="help">MP4 e MOV diventano WebM (VP9), al massimo 1920 px, con copertina automatica. La conversione gira nel tuo browser: un video lungo richiede tempo, tieni aperta la scheda.</p>
    {m.webm && <><Check label="Tieni anche l'MP4 di riserva" value={m.keepMp4} onChange={keepMp4 => put({ keepMp4 })} /><p className="help">Consigliato: gli iPhone meno aggiornati non aprono i WebM. Il browser scarica solo uno dei due.</p></>}</div></>
}
function Hosting() {
  const { host, hosting, storage, access, doc, tecnica } = useStudio(), root = doc!.site.url.replace(/^https?:\/\/(www\.)?/, '').split('/')[0], want = `cms.${root}`
  const readonly = storage === 'file' && ['vercel', 'netlify'].includes(hosting)
  const dom = { cloudflare: 'Nel Worker: Settings, Domains & Routes, Add, Custom Domain.', vercel: 'Nel progetto: Settings, Domains.' }[hosting] ?? "Nel pannello del tuo hosting."
  return <>
    <div className="sec form"><h3>Dove si trova</h3>{studio.api.demo ? <p className="help">Nella demo tutto resta in questo browser. Nel kit l'archivio si sceglie da solo: D1 e R2 su Cloudflare, Supabase se lo colleghi, i file del progetto in locale.</p>
      : <><p>Il sito gira su {PLACE[hosting] ?? hosting}. I contenuti sono in {STORE[storage] ?? storage}.</p>
        {readonly ? <p className="bad">Qui i file sono in sola lettura, quindi lo studio non può salvare. Collega Supabase, oppure pubblica il sito su Cloudflare.</p>
          : hosting === 'locale' ? <p className="help">Online l'archivio si sceglie da solo in base all'hosting. Per Cloudflare lancia <code>npm run cms:cloudflare</code>.</p>
          : <p className="ok">Puoi modificare il sito direttamente online.</p>}</>}</div>
    <div className="sec form"><h3>Sottodominio</h3>{host ? <p className="ok">Lo studio risponde solo su {host}. Sul dominio pubblico non esiste.</p> : <><p className="help">Adesso lo studio è su /studio. Con un sottodominio dedicato sparisce dal sito pubblico, e il cookie di accesso resta separato dal resto.</p>
      <ol className="steps"><li>Scrivi <code>CMS_HOST={want}</code> nel file <code>.env.production</code>.</li><li>Nel progetto del sito aggiungi il dominio <code>{want}</code>. {dom}</li><li>Ripubblica e apri <code>https://{want}</code>.</li></ol><button className="btn" onClick={() => copy(`CMS_HOST=${want}`)}><Copy size={13} />Copia la variabile</button></>}</div>
    {!studio.api.demo && <div className="sec form"><h3>Come si entra</h3><p>{access ? 'Con Cloudflare Access: Google, codice via email o quello che hai scelto lì.' : tecnica?.google ? 'Con Google, oppure con email e password.' : 'Con email e password.'}</p>{!access && hosting === 'cloudflare' && <p className="help">Sul piano gratuito di Cloudflare conviene Access: il controllo della password supera il limite di calcolo per richiesta. I passaggi sono in CMS.md.</p>}</div>}
  </>
}

function Ai() {
  const { ai } = useStudio()
  return <><Assistenti />
    <div className="sec form"><h3>Dal computer del progetto</h3><p className="help">Il progetto contiene già <code>.mcp.json</code>: aprendo Claude Code nella cartella del sito si collega da solo, e può anche caricare file.</p></div>
    <div className="sec form"><h3>Modello dello studio</h3><p>{ai ? `Traduzioni, testi alternativi e assistente usano ${ai}.` : 'Traduzioni, testi alternativi e assistente dentro lo studio sono spenti: serve una chiave.'}</p><p className="help">Con <code>CMS_AI_KEY</code> si usa Claude. Per OpenAI, Gemini, Mistral o un modello tuo aggiungi <code>CMS_AI_URL</code>, l&apos;indirizzo compatibile con /chat/completions, e <code>CMS_AI_MODEL</code>.</p></div>
    <div className="sec form"><h3>Prova a chiedere</h3>{['Crea la pagina Spedizioni e sistema il link rotto nel piè di pagina.', 'Scrivi titoli e descrizioni SEO per tutte le pagine.', 'Traduci tutto il sito in inglese.', 'Controlla il sito e correggi gli errori.'].map(t => <button className="use" key={t} onClick={() => copy(t)}>{t}</button>)}</div>
    <div className="sec form"><h3>Limiti</h3><p className="help">Un assistente collegato lavora in bozza, con i permessi di chi l&apos;ha collegato. Non inserisce codice HTML, non ripristina versioni, non gestisce utenti e non pubblica, a meno che tu non imposti <code>CMS_AI_PUBLISH=1</code>. Quello che fa compare qui entro pochi secondi e lo puoi annullare.</p></div></>
}
const KEYS = [['⌘Z / ⇧⌘Z', 'Annulla e ripeti'], ['⌘C / ⌘V / ⌘D', 'Copia, incolla, duplica elemento'], ['Alt ↑ / Alt ↓', 'Sposta prima o dopo'], ['⇧Alt ↓', 'Aggiungi sotto un elemento uguale'], ['Canc', 'Elimina elemento'], ['Esc', 'Seleziona il contenitore'], ['⌘P', 'Anteprima'], ['⇧ clic', 'Seleziona un testo senza scriverci'], ['⌘B / ⌘I / ⌘U', 'Grassetto, corsivo, sottolineato'], ['⌘K', 'Link sul testo selezionato'], ['Invio / ⇧Invio', 'Conferma il testo, vai a capo'], ['↑ ↓ nei numeri', 'Più o meno 1, con ⇧ di 10']]
const Keys = () => <div className="sec form">{KEYS.map(([k, l]) => <div className="kb" key={k}><span>{l}</span><kbd>{k}</kbd></div>)}</div>
