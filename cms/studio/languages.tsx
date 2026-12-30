import { useDeferredValue, useMemo, useState } from 'react'
import { BookText, Bot, Check as Tick, Eye, Globe, Plus, Square, Trash2, Undo2 } from 'lucide-react'
import { minuscolo } from '../core/lingua.ts'
import { langName, progress, rows, wrong, type Row as R } from '../core/i18n.ts'
import { Check, Pct, Switch, Txt } from './fields.tsx'
import { copy } from './common.ts'
import { Destra } from './destra.tsx'
import { studio, useStudio } from './state.ts'

const COMMON = ['en', 'fr', 'de', 'es', 'pt', 'nl', 'pl', 'sq', 'ro', 'el', 'ar', 'zh', 'ja', 'ru', 'uk', 'sv', 'da', 'cs', 'hr', 'sl', 'hu', 'tr', 'ko', 'he', 'it']
type View = 'todo' | 'old' | 'all'
export function LanguagesPanel() {
  const { doc, schema, lock, scelta, locale, sel } = useStudio(), slow = useDeferredValue(doc!), list = doc!.site.locales ?? [], at = scelta ?? (locale || list[0]?.code || 'nuova'), setAt = (c: string) => studio.scegli(c), cur = list.find(l => l.code === at), stat = useMemo(() => new Map((slow.site.locales ?? []).map(l => [l.code, progress(slow, schema, l.code)])), [slow, schema])
  const page = cur ? 'lang' : at === 'glossario' && !lock ? 'glossary' : 'new'
  return <section className="settings coll" aria-label="Lingue"><nav><h2>Lingue</h2>
    <button disabled><Globe size={15} /><span>{langName(doc!.site.lang)}</span><small>principale</small></button>
    {list.map(l => <button key={l.code} aria-current={(l.code === at && !sel) || undefined} onClick={() => { studio.scegli(l.code); studio.set({ locale: l.code }) }}><Globe size={15} /><span>{langName(l.code)}</span><small>{stat.get(l.code)?.pct ?? 0}%</small></button>)}
    {!lock && <><button aria-current={page === 'new' || undefined} onClick={() => setAt('nuova')}><Plus size={15} />Aggiungi</button><button aria-current={page === 'glossary' || undefined} onClick={() => setAt('glossario')}><BookText size={15} />Glossario e tono</button></>}</nav>
    <Destra id={at} titolo={page === 'lang' ? langName(at) : page === 'glossary' ? 'Glossario e tono' : lock ? 'Lingue' : 'Aggiungi una lingua'} sotto={page === 'lang' ? `/${at}` : undefined}>{page === 'lang' ? <Lang key={at} code={at} back={() => setAt('nuova')} /> : page === 'glossary' ? <Glossary /> : lock ? <div className="sec"><p>Il sito ha una sola lingua.</p></div> : <New done={setAt} />}</Destra></section>
}
function New({ done }: { done: (c: string) => void }) {
  const { doc } = useStudio(), have = [doc!.site.lang, ...(doc!.site.locales ?? []).map(l => l.code)], [other, setOther] = useState('')
  const add = (code: string) => { if (studio.run([{ op: 'locale.set', locale: { code } }])) { studio.set({ locale: code }); done(code) } }
  return <><div className="sec"><p className="help">Traduci solo i testi: design, immagini e link restano unici per tutte le lingue. Ogni lingua ha i suoi indirizzi, es. <code>/en/…</code>, e resta nascosta finché non la metti online.</p><div className="chips">{COMMON.filter(c => !have.includes(c)).map(c => <button key={c} onClick={() => add(c)}>{langName(c)}</button>)}</div></div>
    <form className="sec form" onSubmit={e => { e.preventDefault(); add(other.trim().toLowerCase()) }}><label><span className="lab">Un'altra, con il suo codice</span><input placeholder="es. fi, oppure en-gb" value={other} onChange={e => setOther(e.target.value)} /></label><button className="btn" disabled={!/^[a-z]{2}(-[a-z]{2})?$/i.test(other.trim()) || have.includes(other.trim().toLowerCase())}>Aggiungi {/^[a-z]{2}/i.test(other) ? langName(other.trim().toLowerCase()) : ''}</button></form></>
}
function Glossary() {
  const site = useStudio().doc!.site
  return <><div className="sec coll-e gloss"><p className="help">Vale per tutte le lingue. Lo segue sia la traduzione da qui sia quella con Claude Code.</p><Txt label="Glossario e tono" area value={site.glossary ?? ''} placeholder={'Diamo del tu, frasi brevi.\nMira, Orsa e Vela sono nomi di lampade: non tradurli.\npreventivo → quote (non estimate)'} onChange={glossary => studio.run([{ op: 'site.update', site: { glossary: glossary || undefined } }], 'gloss')} /></div></>
}
function Lang({ code, back }: { code: string; back: () => void }) {
  const { doc: now, schema, lock, tr, ai, locale } = useStudio(), doc = useDeferredValue(now!), l = now!.site.locales!.find(x => x.code === code)!, name = langName(code), all = useMemo(() => rows(doc, schema, code), [doc, schema, code]), p = useMemo(() => progress(doc, schema, code), [doc, schema, code])
  const [view, setView] = useState<View>('all'), [q, setQ] = useState(''), [ask, setAsk] = useState(false), [review, setReview] = useState(true), left = p.missing + p.old, busy = tr?.code === code
  const hit = (u: R) => (view === 'all' || (view === 'old' ? u.state === 'old' : u.state !== 'ok')) && (!q || `${u.text} ${u.t}`.toLowerCase().includes(q.toLowerCase())), shown = all.map(g => ({ ...g, units: g.units.filter(hit) })).filter(g => g.units.length), need = { all: p.total, todo: left, old: p.old }
  const ready = !!studio.api.translate && !!ai
  return <>
    <div className="coll-h"><div className="btns"><button className="btn" aria-pressed={locale === code} onClick={() => studio.set({ locale: locale === code ? '' : code })}><Eye size={13} />{locale === code ? `Torna a ${minuscolo(langName(now!.site.lang))}` : 'Vedi nella pagina'}</button>{!lock && <button className="ic" title="Elimina" aria-label={`Elimina ${name}`} onClick={() => setAsk(true)}><Trash2 size={14} /></button>}</div></div>
    {ask && <div className="sec"><div className="ask"><p>Eliminare {name.toLowerCase()} e le sue {p.ok + p.old} traduzioni? Puoi sempre annullare.</p><div className="btns"><button className="btn" onClick={() => setAsk(false)}>Annulla</button><button className="btn pri" onClick={() => { if (studio.run([{ op: 'locale.delete', code }])) back() }}>Elimina</button></div></div></div>}
    <div className="sec coll-e"><Pct v={busy ? tr!.done / tr!.total : p.total ? p.ok / p.total : 1} label={busy ? `${tr!.done} di ${tr!.total}: ${tr!.now}` : left ? `${p.ok} testi tradotti su ${p.total}${p.old ? `, ${p.old} da rivedere` : ''}` : 'Tutto tradotto'} />
      {ready ? <><div className="btns">{busy ? <button className="btn" onClick={() => studio.stopTranslate()}><Square size={11} />Ferma</button> : <button className="btn pri" disabled={!left || !!tr} onClick={() => studio.translate(code, undefined, review)}><Bot size={14} />{left ? p.ok ? left === 1 ? 'Traduci 1 testo' : `Traduci ${left} testi` : 'Traduci tutto il sito' : 'Niente da tradurre'}</button>}</div>
        {!busy && <Check label="Rileggi ogni pagina dopo averla tradotta" value={review} onChange={setReview} />}<p className="help">Una pagina alla volta, con il suo contesto e il glossario. Link e formattazione vengono controllati da soli. {studio.api.demo ? 'Nella demo traduce Claude, con il tuo account.' : `Traduce ${ai}, con la chiave del sito.`}</p></>
        : studio.api.demo ? <p className="help">La traduzione automatica parte quando apri questa demo da Claude con il tuo account. Intanto puoi scrivere le traduzioni a mano.</p> : <div className="ask"><p>Per tradurre da qui aggiungi <code>CMS_AI_KEY</code> alle variabili del sito. Oppure, senza chiave, chiedilo a Claude Code:</p><div className="btns"><button className="btn" onClick={() => copy(`/cms-traduci ${code}`)}>Copia /cms-traduci {code}</button></div></div>}
      {!lock && <><div className="bot"><div><strong>Online</strong><Switch label="Lingua online" on={!!l.on} onChange={on => studio.run([{ op: 'locale.set', locale: { code, on } }])} /></div><p className="help">{l.on ? `Dalla prossima pubblicazione il sito risponde anche su /${code}. Le pagine tradotte per meno di due terzi non vengono proposte a Google.` : 'Per ora la vedi solo tu, nello studio.'}</p></div>
        <Check label="Traduci anche gli indirizzi" value={l.slugs !== false} onChange={slugs => studio.run([{ op: 'locale.set', locale: { code, slugs } }])} /></>}</div>
    <div className="coll-t"><input type="search" placeholder="Cerca nei testi" aria-label="Cerca nei testi" value={q} onChange={e => setQ(e.target.value)} /><div className="seg" role="group" aria-label="Quali testi">{([['all', 'Tutti'], ['todo', 'Da fare'], ['old', 'Da rivedere']] as const).map(([v, t]) => <button key={v} aria-pressed={view === v} onClick={() => setView(v)}>{t} {need[v]}</button>)}</div></div>
    {shown.map((g, i) => <Group key={g.id + view + !!q} g={g} code={code} open={i === 0 || !!q || view === 'old'} ready={ready && !tr} lock={lock} />)}
    {!shown.length && <div className="empty"><p>{q ? 'Nessun testo con queste parole.' : view === 'old' ? 'Nessun originale è cambiato dopo la traduzione.' : 'Non manca nulla.'}</p></div>}
  </>
}
const KIND = { pagina: 'Pagina', componente: 'Componente', voce: 'Voce', sito: 'Sito' }
function Group({ g, code, open, ready, lock }: { g: { id: string; name: string; kind: keyof typeof KIND; units: R[] }; code: string; open: boolean; ready: boolean; lock: boolean }) {
  const [on, set] = useState(open), left = g.units.filter(u => u.state !== 'ok')
  return <details className="tr-g" open={on} onToggle={e => set(e.currentTarget.open)}><summary><span>{g.name}<small>{KIND[g.kind]}{left.length ? `, ${left.length} da fare` : ''}</small></span></summary>
    {on && <div className="tr-l">{ready && left.length > 0 && <button className="btn" onClick={() => studio.translate(code, left.map(u => u.key))}><Bot size={13} />{left.length === 1 ? 'Traduci questo' : `Traduci questi ${left.length}`}</button>}{g.units.map(u => <Unit key={u.key} u={u} code={code} fixed={lock && studio.s.role !== 'seo' && /^[pc]\.[^.]+\.slug$/.test(u.key)} />)}</div>}</details>
}
/** Una riga: originale sopra, traduzione sotto. */
export function Unit({ u, code, fixed }: { u: R; code: string; fixed?: boolean }) {
  const bad = u.t && u.state !== 'missing' ? wrong(u.kind, u.text, u.t) : null
  return <div className="tr-u" data-s={u.state}><div className="tr-h"><span>{u.label}</span>{u.state === 'old' && <button className="mini" title="L'originale è cambiato dopo la traduzione" onClick={() => studio.putTr(code, { [u.key]: u.t })}><Tick size={12} />Va bene così</button>}{u.state !== 'missing' && !fixed && <button className="mini" title="Togli la traduzione" aria-label={`Togli la traduzione: ${u.label}`} onClick={() => studio.putTr(code, { [u.key]: null })}><Undo2 size={12} /></button>}</div>
    <p>{u.text.length > 600 ? `${u.text.slice(0, 600)}…` : u.text}</p>
    {fixed ? <p className="help">{u.t || 'Lo imposta chi ha il ruolo SEO, Design o Admin.'}</p> : <Txt label={`Traduzione: ${u.label}`} area={u.kind !== 'indirizzo'} commit={u.kind === 'indirizzo'} value={u.t} placeholder="Da tradurre" onChange={t => studio.putTr(code, { [u.key]: t || null }, `u${u.key}`)} />}
    {u.state === 'old' && <small className="warn">L'originale è cambiato</small>}{bad && <small className="warn">Attenzione: {bad}</small>}</div>
}
