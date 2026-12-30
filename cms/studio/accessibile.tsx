import { Copy, Crosshair } from 'lucide-react'
import type { Barrier } from '../runtime/access.ts'
import { copy } from './common.ts'
import { hexOf } from './color.tsx'
import { Destra } from './destra.tsx'
import { disegna, studio, useStudio } from './state.ts'

/** Cosa non va, perché conta, come si sistema. */
const DICE: Record<Barrier['kind'], [uno: string, tanti: (n: number) => string, perche: string, come: string]> = {
  contrasto: ['Testo poco leggibile', n => `${n} testi poco leggibili`, 'Il colore del testo è troppo vicino a quello dello sfondo: chi vede poco, o guarda il telefono al sole, non lo legge.', ''],
  nome: ['Link o pulsante senza nome', n => `${n} link o pulsanti senza nome`, 'Chi usa uno screen reader sente solo "link" o "pulsante", senza sapere dove porta. Succede con le icone.', 'Aggiungi un aria-label che dica cosa fa.'],
  campo: ['Campo senza etichetta', n => `${n} campi senza etichetta`, 'Chi non vede non sa cosa scrivere. Il testo grigio dentro il campo non basta: sparisce appena si scrive.', 'Collega una label al campo, oppure aggiungi un aria-label.'],
  alt: ['Immagine senza alt nel codice', n => `${n} immagini senza alt nel codice`, 'Lo screen reader legge il nome del file.', 'Aggiungi alt con la descrizione, o alt="" se è solo decorativa.'],
  tastiera: ['Si usa solo con il mouse', n => `${n} punti si usano solo con il mouse`, 'Reagisce al clic ma con il tasto Tab non ci si arriva: chi non usa il mouse resta fuori.', 'Trasformalo in un button, o in un link se porta a una pagina.'],
  livelli: ['Titoli che saltano un livello', n => `${n} titoli saltano un livello`, 'Chi naviga per titoli pensa di essersi perso una parte della pagina.', 'Usa il livello subito sotto: dopo un H2 viene un H3. L\'aspetto può restare uguale.'],
  ordine: ['Ordine del tasto Tab forzato', n => `${n} punti forzano l'ordine del tasto Tab`, 'Un tabindex sopra lo zero fa saltare il cursore in giro per la pagina.', 'Usa tabindex="0" o toglilo.'],
  riquadro: ['Riquadro incorporato senza titolo', n => `${n} riquadri incorporati senza titolo`, 'Mappe e video di altri siti vanno annunciati a chi non li vede.', 'Aggiungi title all\'iframe.'],
  lingua: ['Manca la lingua della pagina', () => 'Manca la lingua della pagina', 'Lo screen reader rischia di leggere l\'italiano con la pronuncia inglese.', 'Aggiungi lang al tag html.'],
  zoom: ['Lo zoom è bloccato', () => 'Lo zoom è bloccato', 'Dal telefono non si può ingrandire il testo.', 'Togli user-scalable=no e maximum-scale dal viewport.'],
  foto: ['Testo sopra una foto', n => `${n} testi sopra foto o sfumature`, 'Qui il contrasto cambia da punto a punto e non si può calcolare: guardali tu.', 'Se si legge male, scurisci la foto o metti un velo dietro il testo.'],
}
const nome = (b: Barrier) => b.at.length === 1 ? DICE[b.kind][0] : DICE[b.kind][1](b.at.length)
const virgola = (n: number) => String(n).replace('.', ',')
const id = (b: Barrier) => 'acc:' + b.key

/** A sinistra i problemi, a destra quello scelto: dove sta, perché conta, come si sistema. */
export function Accessibile() {
  const { barriers, view, scelta } = useStudio(); if (!barriers || view.kind !== 'page' || barriers.page !== view.id) return null
  const l = barriers.list, veri = l.filter(b => b.level !== 'nota'), b = l.find(x => id(x) === scelta)
  return <div className="sec acc"><h3>Accessibilità{veri.length > 0 && <small>{veri.length}</small>}</h3>
    {!veri.length && <p className="ok">Nessun problema trovato.</p>}
    <div>{l.map(x => <button className="issue" key={x.key} data-l={x.level} aria-current={scelta === id(x) || undefined} onClick={() => { studio.scegli(id(x)); studio.showBarrier(x.key, 0) }}><span>{nome(x)}{x.colors && <small><i style={{ color: x.colors.fg, background: x.colors.bg }}>Aa</i>{virgola(x.colors.ratio)} a 1, serve {virgola(x.colors.need)}</small>}</span></button>)}</div>
    <p className="help">Un controllo automatico non trova tutto: prova anche a usare la pagina con il solo tasto Tab.</p>
    {b && <Dettaglio b={b} />}</div>
}

function Dettaglio({ b }: { b: Barrier }) {
  const { doc, lock, role, checking } = useStudio(), [, , perche, come] = DICE[b.kind], c = b.colors, free = disegna({ role }) && !lock, t = c && doc!.tokens.find(x => x.kind === 'color' && hexOf(x.value).toLowerCase() === c.fg)
  const chiedi = `${nome(b)} (accessibilità, WCAG 2.2 AA).${c ? ` Testo ${c.fg} su ${c.bg}: contrasto ${c.ratio} a 1, ne serve ${c.need}. Il colore più vicino che va bene è ${c.fix}.` : ` ${come}`} Non cambiare altro dell'aspetto.\n${b.at.slice(0, 12).map(a => `- "${a.text}": ${a.html}`).join('\n')}`
  return <Destra id={id(b)} titolo={nome(b)} sotto="Accessibilità" chiudi={() => studio.scegli(null)}>
    <div className="sec"><p className="help">{perche}</p>{come && <p>{come}</p>}</div>
    {c && <div className="sec acc-c"><h3>Colore</h3><div className="acc-p"><figure style={{ color: c.fg, background: c.bg }}><span>Aa</span><figcaption>Adesso {c.fg}</figcaption></figure><figure style={{ color: c.fix, background: c.bg }}><span>Aa</span><figcaption>Si legge {c.fix}</figcaption></figure></div>
      {t && free ? <><button className="btn pri" onClick={() => { if (studio.run([{ op: 'token.set', token: { ...t, value: c.fix } }])) studio.toast(`${t.name} cambiato in tutto il sito. ⌘Z per annullare.`) }}>Cambia {t.name}</button><p className="help">È un colore della palette: cambia ovunque, anche dove fa da sfondo.</p></>
        : <button className="btn" onClick={() => copy(c.fix)}><Copy size={13} />Copia {c.fix}</button>}</div>}
    <div className="sec"><h3>Dove si trova<small>{b.at.length}</small></h3>{b.at.slice(0, 40).map((a, i) => <button className="use" key={i} onClick={() => studio.showBarrier(b.key, i)}><Crosshair size={13} />{a.text}</button>)}{b.at.length > 40 && <p className="help">E altri {b.at.length - 40}.</p>}</div>
    {b.kind !== 'foto' && <div className="sec"><button className="btn" onClick={() => copy(chiedi)}><Copy size={13} />Copia la richiesta per Claude Code</button><p className="help">Se sta nel codice del sito, incollala lì: dice cosa non va e in quali punti.</p></div>}
    <div className="sec"><button className="btn" disabled={checking} onClick={() => studio.checkDevices()}>{checking ? 'Controllo…' : 'Ricontrolla la pagina'}</button></div>
  </Destra>
}
