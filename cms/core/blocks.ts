import type { BlockSchema, Field } from './types.ts'

const text: Field = { type: 'textarea', label: 'Testo', rich: true }
const opt = (...v: string[]) => v.map(x => ({ value: x, label: x }))
const tag: Field = { type: 'select', label: 'Tag HTML', options: opt('div', 'section', 'header', 'footer', 'main', 'article', 'aside', 'nav', 'ul', 'li') }
const anchor: Field = { type: 'text', label: 'ID per ancora', help: 'Per i link che scorrono fin qui, es. contatti' }

const css: Field = { type: 'text', label: 'Classi CSS', help: 'Quelle del codice del sito, anche di Tailwind. Es. max-w-5xl mx-auto' }

const box = (type: string, label: string, t: string, base: Record<string, string>, extra: Partial<BlockSchema> = {}): BlockSchema => ({
  type, label, group: 'Struttura', container: true, primitive: true, fields: { tag, anchor, css }, defaults: { tag: t, anchor: '', css: '' }, styles: { base }, ...extra,
})

/** Gli elementi base: gli unici che il CMS porta con sé. Tutto il resto sono componenti del tuo sito. */
export const PRIMITIVES: BlockSchema[] = [
  box('section', 'Sezione', 'section', { padding: '96px 40px' }, { styles: { base: { 'padding-top': '96px', 'padding-bottom': '96px', 'padding-left': '40px', 'padding-right': '40px' }, mobile: { 'padding-top': '56px', 'padding-bottom': '56px', 'padding-left': '20px', 'padding-right': '20px' } } }),
  box('container', 'Contenitore', 'div', { 'max-width': '1200px', width: '100%', 'margin-left': 'auto', 'margin-right': 'auto' }),
  box('row', 'Riga', 'div', { display: 'flex', gap: '24px', 'align-items': 'center' }, { styles: { base: { display: 'flex', gap: '24px', 'align-items': 'center' }, mobile: { 'flex-direction': 'column', 'align-items': 'stretch' } } }),
  box('stack', 'Colonna', 'div', { display: 'flex', 'flex-direction': 'column', gap: '16px' }),
  box('grid', 'Griglia', 'div', {}, { styles: { base: { display: 'grid', 'grid-template-columns': 'repeat(3, minmax(0, 1fr))', gap: '24px' }, tablet: { 'grid-template-columns': 'repeat(2, minmax(0, 1fr))' }, mobile: { 'grid-template-columns': 'minmax(0, 1fr)' } } }),
  { type: 'heading', label: 'Titolo', group: 'Testo', primitive: true, fields: { text, level: { type: 'select', label: 'Livello', options: opt('1', '2', '3', '4', '5', '6').map(o => ({ ...o, label: 'H' + o.value })) } }, defaults: { text: 'Nuovo titolo', level: '2' } },
  { type: 'text', label: 'Paragrafo', group: 'Testo', primitive: true, fields: { text }, defaults: { text: 'Scrivi qui il testo.' } },
  { type: 'button', label: 'Bottone', group: 'Link', primitive: true, fields: { text: { type: 'text', label: 'Testo' }, link: { type: 'link', label: 'Link' } }, defaults: { text: 'Scopri di più', link: { href: '#' } }, styles: { base: { 'padding-top': '14px', 'padding-bottom': '14px', 'padding-left': '22px', 'padding-right': '22px', 'background-color': '#111111', color: '#ffffff' } } },
  { type: 'link', label: 'Link di testo', group: 'Link', primitive: true, fields: { text: { type: 'text', label: 'Testo' }, link: { type: 'link', label: 'Link' } }, defaults: { text: 'Link', link: { href: '#' } } },
  { type: 'linkbox', label: 'Blocco link', group: 'Link', primitive: true, container: true, fields: { link: { type: 'link', label: 'Link' } }, defaults: { link: { href: '#' } }, styles: { base: { display: 'block', color: 'inherit', 'text-decoration': 'none' } } },
  { type: 'image', label: 'Immagine', group: 'Media', primitive: true, fields: { image: { type: 'image', label: 'Immagine' }, priority: { type: 'boolean', label: 'Carica subito', help: "Attivalo solo per l'immagine in apertura" }, sizes: { type: 'text', label: 'Larghezza a schermo', help: 'Aiuta a scegliere il file giusto, es. (max-width: 599px) 100vw, 50vw. Vuoto = automatico' } }, defaults: { image: { src: '', alt: '' }, priority: false, sizes: '' }, styles: { base: { width: '100%' } } },
  { type: 'video', label: 'Video', group: 'Media', primitive: true, fields: { src: { type: 'video', label: 'File video' }, autoplay: { type: 'boolean', label: 'Parte da solo, muto e in loop' }, controls: { type: 'boolean', label: 'Mostra i comandi' }, poster: { type: 'image', label: 'Copertina' } }, defaults: { src: '', autoplay: true, controls: false, poster: { src: '' } } },
  { type: 'divider', label: 'Linea', group: 'Struttura', primitive: true, fields: {}, defaults: {} },
  { type: 'collection-list', label: 'Elenco di collezione', group: 'Collezioni', primitive: true, container: true, fields: {}, defaults: { collection: '', limit: 0, offset: 0, sort: '', order: 'asc' }, styles: { base: { display: 'grid', 'grid-template-columns': 'repeat(3, minmax(0, 1fr))', gap: '24px' }, tablet: { 'grid-template-columns': 'repeat(2, minmax(0, 1fr))' }, mobile: { 'grid-template-columns': 'minmax(0, 1fr)' } } },
  { type: 'richtext', label: 'Testo lungo', group: 'Testo', primitive: true, fields: { text: { type: 'textarea', label: 'Testo', help: '## titolo, ### titolo piccolo, - elenco, 1. elenco numerato, > citazione, ![descrizione](immagine). Riga vuota = nuovo paragrafo.' } }, defaults: { text: '## Un titolo\n\nUn paragrafo.' }, styles: { base: { 'max-width': '68ch' } } },
  { type: 'search', label: 'Ricerca nel sito', group: 'Collezioni', primitive: true, fields: { placeholder: { type: 'text', label: 'Suggerimento' }, empty: { type: 'text', label: 'Se non trova nulla' } }, defaults: { placeholder: 'Cosa cerchi?', empty: 'Nessun risultato.' }, styles: { base: { width: '100%' } } },
  { type: 'faq', label: 'Domande e risposte', group: 'Testo', primitive: true, fields: { items: { type: 'list', label: 'Domande', itemLabel: 'q', fields: { q: { type: 'text', label: 'Domanda' }, a: { type: 'textarea', label: 'Risposta', rich: true } } }, open: { type: 'boolean', label: 'La prima è già aperta' } }, defaults: { items: [{ q: 'Una domanda che ti fanno spesso?', a: 'Rispondi subito nella prima frase, poi aggiungi il resto.' }], open: true }, styles: { base: { width: '100%' } } },
  { type: 'contacts', label: 'Contatti', group: 'Link', primitive: true, fields: { show: { type: 'select', label: 'Quali', options: [{ value: '', label: 'Tutti' }, { value: 'direct', label: 'Telefono, email e indirizzo' }, { value: 'social', label: 'Solo social' }] }, names: { type: 'boolean', label: 'Mostra il nome invece del valore' } }, defaults: { show: '', names: false } },
  { type: 'languages', label: 'Scelta della lingua', group: 'Link', primitive: true, fields: { short: { type: 'boolean', label: 'Solo la sigla (IT, EN)' } }, defaults: { short: true } },
  { type: 'embed', label: 'Codice', group: 'Media', primitive: true, fields: { embed: { type: 'textarea', label: 'HTML', help: 'Mappe, form, player. Incolla solo codice di cui ti fidi.' } }, defaults: { embed: '' } },
]
