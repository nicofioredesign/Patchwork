import { defineBlock, definePlugin } from '../runtime/define.ts'
import { Counter, GoogleFonts, Marquee, SmoothScroll } from './components.tsx'

/** I plugin inclusi. Per aggiungerne uno: installa il pacchetto, scrivi qui la definizione, aggiungila in cms.config.ts. */
export const gsap = definePlugin({ id: 'gsap', name: 'GSAP e ScrollTrigger', npm: ['gsap'], description: 'Fa partire tutto quello che imposti nel pannello Interazioni.' })
export const splitText = definePlugin({ id: 'split', name: 'SplitText', npm: ['gsap'], description: 'Anima i testi parola per parola o riga per riga.' })
export const smoothScroll = definePlugin({
  id: 'lenis', name: 'Scroll morbido', npm: ['lenis'], description: 'Scorrimento con inerzia, sincronizzato con GSAP.',
  options: { lerp: { type: 'number', label: 'Morbidezza', min: 0.03, max: 0.3, step: 0.01, help: 'Più basso = più lento a fermarsi' } }, defaults: { lerp: 0.1 }, effect: SmoothScroll,
})
export const googleFonts = definePlugin({
  id: 'fonts', name: 'Google Fonts', npm: [], description: 'Carica famiglie da Google. Per i font tuoi: Tipografia, Carica un font.',
  options: { families: { type: 'text', label: 'Famiglie', help: 'Separate da virgola, es. Inter Tight:400;600, Fraunces' } }, defaults: { families: '' }, effect: GoogleFonts, inEditor: true,
})
export const motionBlocks = definePlugin({
  id: 'motion-blocks', name: 'Blocchi animati', npm: ['gsap'], description: 'Aggiunge Testo scorrevole e Contatore al pannello Aggiungi.',
  blocks: [
    defineBlock({ type: 'marquee', label: 'Testo scorrevole', group: 'Animati', component: Marquee, fields: { text: { type: 'text', label: 'Testo' }, speed: { type: 'number', label: 'Velocità (px al secondo)', min: 20, max: 400, step: 10 } }, defaults: { text: 'Testo che scorre', speed: 80 }, styles: { base: { 'font-size': '48px', 'padding-top': '24px', 'padding-bottom': '24px' } } }),
    defineBlock({ type: 'counter', label: 'Contatore', group: 'Animati', component: Counter, fields: { value: { type: 'number', label: 'Numero' }, suffix: { type: 'text', label: 'Dopo il numero' } }, defaults: { value: 100, suffix: '' }, styles: { base: { 'font-size': '64px', 'line-height': '1' } } }),
  ],
})
export const allPlugins = [gsap, splitText, smoothScroll, googleFonts, motionBlocks]
