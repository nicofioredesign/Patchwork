import type { Device } from './types.ts'
/** Impostazioni del canvas: riguardano solo questo browser, non il sito. */
export type Vision = '' | 'deuteranomaly' | 'deuteranopia' | 'protanomaly' | 'protanopia' | 'tritanomaly' | 'tritanopia' | 'achromatomaly' | 'achromatopsia' | 'blur'
export interface View { /** null = quella del dispositivo */ width: number | null; /** null = adatta allo spazio */ scale: number | null; vision: Vision; text: number; edges: boolean; empty: boolean; xray: boolean; spacing: boolean; /** dispositivo simulato (devices.ts), ruotato, con le barre del browser */ frame: string; turned: boolean; bars: boolean; ruler: '' | 'px' | 'rem'; /** guide: colonne del sito, griglia a passo fisso, linee al centro */ cols: boolean; grid: boolean; step: number; center: boolean; bar: 'top' | 'bottom' }
export const VIEW: View = { width: null, scale: null, vision: '', text: 16, edges: false, empty: true, xray: false, spacing: false, frame: '', turned: false, bars: true, ruler: '', cols: false, grid: false, step: 8, center: false, bar: 'top' }
export const loadView = (): View => { try { return { ...VIEW, ...JSON.parse(localStorage.getItem('cms-canvas') ?? '{}'), vision: '', text: 16 } } catch { return { ...VIEW } } }

/** Simulazioni di Machado, Oliveira e Fernandes (2009): gravità 1 per chi non distingue il colore, 0.6 per chi lo distingue poco. Si applicano in RGB lineare. */
const M: Record<string, number[]> = {
  protanopia: [0.152286, 1.052583, -0.204868, 0.114503, 0.786281, 0.099216, -0.003882, -0.048116, 1.051998],
  deuteranopia: [0.367322, 0.860646, -0.227968, 0.280085, 0.672501, 0.047413, -0.01182, 0.04294, 0.968881],
  tritanopia: [1.255528, -0.076749, -0.178779, -0.078411, 0.930809, 0.147602, 0.004733, 0.691367, 0.3039],
  protanomaly: [0.38545, 0.769005, -0.154455, 0.100526, 0.829802, 0.069673, -0.007442, -0.02219, 1.029632],
  deuteranomaly: [0.498864, 0.674741, -0.173604, 0.205199, 0.754872, 0.039929, -0.011131, 0.030969, 0.980162],
  tritanomaly: [1.104996, -0.046633, -0.058363, -0.032137, 0.971635, 0.060503, 0.001336, 0.317922, 0.680742],
  achromatopsia: [0.2126, 0.7152, 0.0722, 0.2126, 0.7152, 0.0722, 0.2126, 0.7152, 0.0722],
  achromatomaly: [0.4488, 0.5006, 0.0506, 0.1488, 0.8006, 0.0506, 0.1488, 0.5006, 0.3506],
}
export const matrix = (v: Vision) => M[v] ? [0, 1, 2].map(r => [...M[v].slice(r * 3, r * 3 + 3), 0, 0].join(' ')).join(' ') + ' 0 0 0 1 0' : ''
/** Parte rimasta di ogni cono, per l'icona: pieno, debole, assente. */
export const VISIONS: { group: string; list: { v: Vision; label: string; name: string; dots: [Dot, Dot, Dot] }[] }[] = [
  { group: 'Rosso e verde', list: [{ v: 'deuteranomaly', label: 'Verde debole', name: 'Deuteranomalia', dots: ['full', 'weak', 'full'] }, { v: 'deuteranopia', label: 'Verde assente', name: 'Deuteranopia', dots: ['full', 'none', 'full'] }, { v: 'protanomaly', label: 'Rosso debole', name: 'Protanomalia', dots: ['weak', 'full', 'full'] }, { v: 'protanopia', label: 'Rosso assente', name: 'Protanopia', dots: ['none', 'full', 'full'] }] },
  { group: 'Blu e giallo', list: [{ v: 'tritanomaly', label: 'Blu debole', name: 'Tritanomalia', dots: ['full', 'full', 'weak'] }, { v: 'tritanopia', label: 'Blu assente', name: 'Tritanopia', dots: ['full', 'full', 'none'] }] },
  { group: 'Tutti i colori', list: [{ v: 'achromatomaly', label: 'Colori deboli', name: 'Acromatomalia', dots: ['weak', 'weak', 'weak'] }, { v: 'achromatopsia', label: 'Senza colori', name: 'Acromatopsia', dots: ['grey', 'grey', 'grey'] }] },
  { group: 'Ipovisione', list: [{ v: 'blur', label: 'Vista sfocata', name: '', dots: ['blur', 'blur', 'blur'] }] },
]
export type Dot = 'full' | 'weak' | 'none' | 'grey' | 'blur'

/** Le proprietà che lo studio legge dalla pagina: così vedi ciò che è già attivo anche quando arriva dal codice del sito. */
export const SEEN = ['color', 'text-align', 'font-style', 'text-decoration-line', 'text-transform', 'text-wrap', 'white-space', 'text-shadow', 'display', 'flex-direction', 'flex-wrap', 'align-items', 'justify-content', 'grid-template-columns', 'gap', 'row-gap', 'column-gap', 'width', 'height', 'min-width', 'min-height', 'max-width', 'max-height', 'overflow', 'aspect-ratio', 'object-fit', 'object-position', 'position', 'top', 'right', 'bottom', 'left', 'z-index', 'background-color', 'background-image', 'opacity', 'box-shadow', 'transform', 'filter', 'backdrop-filter', 'mix-blend-mode',
  ...['margin', 'padding'].flatMap(k => ['top', 'right', 'bottom', 'left'].map(s => `${k}-${s}`)), 'border-radius', ...['', '-top', '-right', '-bottom', '-left'].flatMap(s => ['width', 'style', 'color'].map(x => `border${s}-${x}`))]
/** Un valore che non fa nulla: non vale la pena aprire una sezione per mostrarlo. */
export const idle = (v: string) => !v || /^(none|normal|auto|static|visible|transparent|0|1|0px|0px 0px|start|nowrap|row|block|inline|50% 50%|fill|rgba\(0, 0, 0, 0\)|0% 0%)$/.test(v.trim())

/** A quale dispositivo appartiene una larghezza: decide quali stili si stanno modificando. */
export const deviceAt = (w: number): Device => w >= 1440 ? 'wide' : w >= 992 ? 'base' : w >= 768 ? 'tablet' : w >= 600 ? 'landscape' : 'mobile'
