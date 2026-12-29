import { defineBlock } from '../cms/runtime/define.ts'
import { LampHero, ProductList, SiteFooter, SiteNav } from './site.tsx'

/** Le sezioni di QUESTO sito. Il codice resta tuo: qui dichiari solo cosa si può modificare dallo studio. */
const links = { type: 'list', label: 'Voci', itemLabel: 'label', fields: { label: { type: 'text', label: 'Testo' }, link: { type: 'link', label: 'Link' } } } as const

export const blocks = [
  defineBlock({
    type: 'site-nav', label: 'Navigazione', group: 'Sezioni del sito', area: 'header', component: SiteNav,
    fields: { brand: { type: 'text', label: 'Nome' }, home: { type: 'link', label: 'Link del nome' }, links },
    defaults: { brand: 'Nome', home: { href: '/' }, links: [] },
  }),
  defineBlock({
    type: 'lamp-hero', label: 'Apertura', group: 'Sezioni del sito', component: LampHero,
    fields: { title: { type: 'textarea', label: 'Titolo', rich: true }, text: { type: 'textarea', label: 'Testo', rich: true }, cta: { type: 'text', label: 'Testo del bottone' }, link: { type: 'link', label: 'Link del bottone' }, image: { type: 'image', label: 'Immagine' } },
    defaults: { title: 'Titolo di apertura', text: 'Una frase di presentazione.', cta: 'Scopri', link: { href: '#' }, image: { src: '', alt: '' }, h1: true },
  }),
  defineBlock({
    type: 'product-list', label: 'Elenco prodotti', group: 'Sezioni del sito', component: ProductList,
    fields: { title: { type: 'text', label: 'Titolo', rich: true }, items: { type: 'list', label: 'Prodotti', itemLabel: 'name', fields: { name: { type: 'text', label: 'Nome' }, note: { type: 'text', label: 'Descrizione', rich: true }, price: { type: 'text', label: 'Prezzo' }, image: { type: 'image', label: 'Immagine' }, link: { type: 'link', label: 'Link' } } } },
    defaults: { title: 'Prodotti', items: [{ name: 'Prodotto', note: 'Descrizione', price: '€ 0', image: { src: '', alt: '' }, link: { href: '#' } }] },
  }),
  defineBlock({
    type: 'site-footer', label: 'Piè di pagina', group: 'Sezioni del sito', area: 'footer', component: SiteFooter,
    fields: { text: { type: 'textarea', label: 'Testo', rich: true }, note: { type: 'text', label: 'Nota' }, links },
    defaults: { text: 'Contatti', note: '', links: [] },
  }),
]
