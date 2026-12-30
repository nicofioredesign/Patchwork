/** In che lingua è scritto un sito: la dicono i suoi testi. `<html lang>` spesso è rimasto quello del modello di partenza, vale solo se i testi non bastano. */
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { linguaDi } from '../core/lingua.ts'

const VIA = /^(node_modules|\.\w.*|cms|public|dist|out|build|backup|content|docs|scripts|cms-preview|studio|api)$/
export function linguaSito(root) {
  const testi = []; let html = ''
  const giro = (d, importati) => {
    let l = []; try { l = readdirSync(d, { withFileTypes: true }) } catch { return }
    for (const e of l) {
      const f = join(d, e.name)
      // dei blocchi importati contano gli originali: gli altri hanno le etichette dello studio
      if (e.isDirectory()) { if (!VIA.test(e.name) && (!importati || e.name === 'originali')) giro(f, e.name === 'importati'); continue }
      if (importati || !/\.(tsx|jsx|ts|js|mdx)$/.test(e.name) || /\.(test|config|d)\.\w+$/.test(e.name)) continue
      const s = readFileSync(f, 'utf8').replace(/\/\*[^]*?\*\//g, ' ').replace(/^\s*\/\/.*$/gm, ' ')
      html ||= s.match(/<html[^>]*\blang=["']([a-z]{2})/i)?.[1].toLowerCase() ?? ''
      for (const m of s.matchAll(/>([^<>{}=;]{8,})</g)) testi.push(m[1])
      for (const m of s.matchAll(/(["'`])((?:\\.|(?!\1)[^\\\n]){12,})\1/g)) if (/^\p{L}[^=;<>{}]*( [^ ]+){3}/u.test(m[2]) && !/[-:]\w+[-:]|\bflex\b/.test(m[2])) testi.push(m[2].replace(/\\(.)/g, '$1'))
    }
  }
  giro(root); return linguaDi(testi) || html
}

const NOMI = { Sfondo: 'Background', Testo: 'Text', Principale: 'Primary', 'Testo su principale': 'Text on primary', Secondario: 'Secondary', 'Testo su secondario': 'Text on secondary', 'Fondo tenue': 'Soft background', 'Testo tenue': 'Soft text', Accento: 'Accent', 'Testo su accento': 'Text on accent', Riquadri: 'Cards', 'Testo nei riquadri': 'Text on cards', 'Testo nei menu': 'Text in menus', Errore: 'Error', Bordi: 'Borders', 'Bordo dei campi': 'Input border', 'Contorno attivo': 'Focus ring', 'Raggio degli angoli': 'Corner radius', Raggio: 'Radius', Spazio: 'Space', Marchio: 'Brand', Testi: 'Body', Titoli: 'Headings', Codice: 'Code', Colore: 'Color', Bianco: 'White', Nero: 'Black', Crema: 'Cream', Marrone: 'Brown', Grigio: 'Grey', Rosso: 'Red', Arancio: 'Orange', Giallo: 'Yellow', Verde: 'Green', Turchese: 'Teal', Blu: 'Blue', Viola: 'Purple', Rosa: 'Pink', Paragrafo: 'Paragraph', 'Dati del sito': 'Site data', 'Menu e parti fisse': 'Menu and fixed parts' }
const COME = { chiaro: 'Light', scuro: 'Dark', alternativo: 'alternate', grande: 'large', piccolo: 'small' }
/** I nomi che l'importatore dà da solo a colori, misure, testi e parti comuni, in inglese. Quelli scelti da una persona restano. */
export function nomeInglese(n) {
  const misura = String(n).match(/^(Raggio|Spazio|Testo) (\d+),(\d+)( \w+)?$|^(Raggio|Spazio|Testo) (\d+)( \w+)$/)
  if (misura) return `${NOMI[misura[1] ?? misura[5]]} ${misura[2] ? `${misura[2]}.${misura[3]}${misura[4] ?? ''}` : misura[6] + misura[7]}`
  const [, base, come, num] = String(n).match(/^(.*?)(?: (chiaro|scuro|alternativo|grande|piccolo))?( \d+)?$/) ?? [], b = NOMI[base] ?? (/^H[1-6]$/.test(base) && come ? base : null)
  return !b ? n : `${/^(chiaro|scuro)$/.test(come) ? `${COME[come]} ${b.toLowerCase()}` : come ? `${b} ${COME[come]}` : b}${num ?? ''}`
}
/** Nei siti non italiani anche lo studio non è in italiano. */
export function nomi(doc) {
  if (/^it\b/i.test(doc.site?.lang ?? 'it')) return doc
  for (const l of [doc.tokens, doc.type, doc.components]) { const c = new Set((l ?? []).map(x => x.name)); for (const x of l ?? []) { const n = nomeInglese(x.name); if (n !== x.name && !c.has(n)) { c.add(n); if (x.root?.name === x.name) x.root.name = n; x.name = n } } }
  return doc
}
