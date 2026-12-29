import type { CmsDoc, FontFamily } from './types.ts'

export const WEIGHT_NAMES: Record<number, string> = { 100: 'Sottile', 200: 'Extra leggero', 300: 'Leggero', 400: 'Normale', 500: 'Medio', 600: 'Semigrassetto', 700: 'Grassetto', 800: 'Extra grassetto', 900: 'Nero' }
export const fontId = (family: string) => family.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
const idOf = (v: string) => String(v).replace(/[^\w-]/g, ''), famOf = (v: string) => String(v).replace(/[^\w .&'-]/g, '')
export const familyOf = (value: string) => value.split(',')[0].trim().replace(/^['"]|['"]$/g, '')
const cleanName = (file: string) => file.replace(/\.[a-z0-9]+$/i, '').replace(/[^\w -]/g, ' ').trim()

export interface FontChoice { /** da scrivere in font-family */ value: string; label: string; family: string; weights: number[]; italic: boolean; group: 'Del sito' | 'Google' | 'Caricati' }
const ALL = [100, 200, 300, 400, 500, 600, 700, 800, 900]
/** Tutti i font usabili adesso, con i pesi che hanno davvero. */
export function fontChoices(doc: CmsDoc): FontChoice[] {
  const g = (doc.fonts ?? []).map((f): FontChoice => ({ value: `var(--f-${f.id})`, label: f.family, family: f.family, weights: f.weights, italic: f.italic, group: 'Google' }))
  const up = doc.assets.filter(a => a.type === 'font').map((a): FontChoice => ({ value: `var(--f-${a.id})`, label: cleanName(a.name), family: cleanName(a.name), weights: ALL, italic: true, group: 'Caricati' }))
  const legacy = String(doc.plugins.fonts?.on ? doc.plugins.fonts.options.families ?? '' : '').split(',').map(x => { const [family, w] = x.trim().split(':'); return { family, weights: (w ?? '400').split(';').map(Number) } })
  const site = doc.tokens.filter(t => t.kind === 'font').map((t): FontChoice => { const family = familyOf(t.value), k = [...g, ...up].find(x => x.family === family), l = legacy.find(x => x.family === family); return { value: `var(${t.cssVar})`, label: t.name, family, weights: k?.weights ?? l?.weights ?? ALL, italic: k?.italic ?? true, group: 'Del sito' } })
  return [...site, ...g, ...up]
}
export const choiceOf = (doc: CmsDoc, value: string) => fontChoices(doc).find(f => f.value === value) ?? fontChoices(doc).find(f => f.family === familyOf(value))

export const fontLink = (f: FontFamily) => {
  const w = f.variable ? `${f.weights[0]}..${f.weights.at(-1)}` : null, fam = encodeURIComponent(f.family).replace(/%20/g, '+')
  const spec = f.italic ? `ital,wght@${[0, 1].flatMap(i => w ? [`${i},${w}`] : f.weights.map(x => `${i},${x}`)).join(';')}` : `wght@${w ?? f.weights.join(';')}`
  return `https://fonts.googleapis.com/css2?family=${fam}:${spec}&display=swap`
}
const format = (u: string) => ({ woff2: ' format("woff2")', woff: ' format("woff")', ttf: ' format("truetype")', otf: ' format("opentype")' })[u.split(/[?#]/)[0].split('.').at(-1)!.toLowerCase() as 'woff'] ?? ''
const NAMED: [RegExp, number][] = [[/(extra|ultra)[ _-]?light/i, 200], [/thin|hairline/i, 100], [/(semi|demi)[ _-]?bold|demi/i, 600], [/(extra|ultra)[ _-]?bold|heavy/i, 800], [/black/i, 900], [/bold/i, 700], [/medium/i, 500], [/light/i, 300], [/regular|book|roman|normal/i, 400]]
/** "Suisse-SemiBoldItalic.woff2" → Suisse, 600, corsivo. Così i file di una famiglia diventano un font solo, con i suoi pesi. */
export function readFontName(file: string): { family: string; weight: string; italic: boolean } {
  const T = '(?:extra|ultra|semi|demi|thin|hairline|light|regular|book|roman|normal|medium|bold|heavy|black|italic|oblique|corsivo|variable|font|vf|wght|opsz|ital|webs?|webfont|latin|ext|v\\d+|[1-9]00(?:italic|it|i)?)', stem = file.replace(/\.[a-z0-9]+$/i, '').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  // la prima parola è sempre il nome: "Blackletter" e "Lightbox" non sono pesi. Se è attaccata, "SuisseBold", si stacca il pezzo finale
  const [head, ...rest] = stem.split(/[-_ [\],.]+/).filter(Boolean), glued = head?.match(new RegExp(`^(.*[a-z\\d])((?:Extra|Ultra|Semi|Demi|Thin|Light|Regular|Book|Medium|Bold|Heavy|Black|Italic|Variable|VF)+)$`)), marks = [glued?.[2] ?? '', ...rest.filter(w => new RegExp(`^${T}+$`, 'i').test(w))].join(' ')
  const words = [glued?.[1] ?? head ?? '', ...rest.filter(w => !new RegExp(`^${T}+$`, 'i').test(w))].join(' ')
  const variable = /variable|\bvf\b|wght/i.test(marks), num = marks.match(/[1-9]00/)?.[0]
  return { family: words.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/[^\w .&'-]/g, '').replace(/\s+/g, ' ').trim() || 'Font', weight: variable ? '100 900' : num ?? String(NAMED.find(([r]) => r.test(marks))?.[1] ?? 400), italic: /italic|oblique|corsivo|\d(it|i)\b/i.test(marks) }
}
/** Quante volte un font compare davvero: nella palette, negli stili globali e nei singoli elementi. */
export function fontUses(doc: CmsDoc, f: FontChoice): { roles: string[]; styles: string[]; places: number } {
  const id = f.value.match(/^var\(--f-([\w-]+)\)$/)?.[1], hit = (v: unknown) => typeof v === 'string' && (familyOf(v) === f.family || (!!id && new RegExp(`--f-${id}(?![\\w-])`).test(v))), own = (s: unknown) => { let n = 0; const go = (v: any, k = ''): void => { if (typeof v === 'string') { if (k === 'font-family' ? hit(v) : !!id && v.includes(']{') && new RegExp(`f=--f-${id}(?![\\w-])`).test(v)) n++ } else if (v && typeof v === 'object') for (const [x, y] of Object.entries(v)) go(y, x) }; go(s); return n }
  return { roles: doc.tokens.filter(t => t.kind === 'font' && hit(t.value)).map(t => t.name), styles: [...(doc.type ?? []), ...(doc.classes ?? [])].filter(t => own(t.styles) > 0).map(t => t.name), places: own([doc.pages, doc.components, doc.collections]) }
}
/** I file da chiedere subito: il carattere dei titoli e quello dei testi, non tutti i pesi. */
export function firstFonts(doc: CmsDoc): string[] {
  const used = doc.tokens.filter(t => t.kind === 'font').map(t => (doc.fonts ?? []).find(f => f.family === familyOf(t.value) || t.value.includes(`var(--f-${f.id})`))), out = new Set<string>()
  for (const f of used) { const l = (f?.faces ?? []).filter(x => x.style !== 'italic' && (!x.range || /U\+0000/i.test(x.range))), x = l.find(y => y.weight.includes(' ')) ?? l.find(y => y.weight === '400') ?? (l.length === 1 ? l[0] : undefined); if (x && /\.woff2$/i.test(x.url)) out.add(x.url) }
  return [...out].slice(0, 2)
}
export function fontsCss(doc: CmsDoc) {
  const url = (u: string) => u.replace(/["\\<>]/g, ''), css: string[] = [], vars: string[] = []
  for (const f of doc.fonts ?? []) {
    for (const x of f.faces ?? []) css.push(`@font-face{font-family:"${famOf(f.family)}";src:url("${url(x.url)}")${format(x.url)};font-weight:${String(x.weight).replace(/[^\d ]/g, '')};font-style:${x.style === 'italic' ? 'italic' : 'normal'};font-display:swap${x.range ? `;unicode-range:${String(x.range).replace(/[^U+0-9A-F,\- ?]/gi, '')}` : ''}}`)
    const serif = f.category === 'serif', fit = f.faces?.length && f.fit?.map(n => Number(n) || 0), spare = `${famOf(f.family)} ripiego`
    if (fit) css.push(`@font-face{font-family:"${spare}";src:local("${serif ? 'Times New Roman' : 'Arial'}");size-adjust:${fit[0]}%;ascent-override:${fit[1]}%;descent-override:${fit[2]}%;line-gap-override:0%}`)
    vars.push(`--f-${idOf(f.id)}:"${famOf(f.family)}",${fit ? `"${spare}",` : ''}${serif ? 'serif' : f.category === 'mono' ? 'monospace' : 'sans-serif'}`)
  }
  for (const a of doc.assets) if (a.type === 'font') { css.push(`@font-face{font-family:"${cleanName(a.name)}";src:url("${url(a.url)}");font-weight:1 1000;font-display:swap}`); vars.push(`--f-${idOf(a.id)}:"${cleanName(a.name)}",sans-serif`) }
  return `${css.join('')}${vars.length ? `:root{${vars.join(';')}}` : ''}`
}
