/** In che lingua è scritto un sito: la dicono i suoi testi. `<html lang>` spesso è rimasto quello del modello di partenza, vale solo se i testi non bastano. */
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { linguaDi, lingueDi, linguaStudio } from '../core/lingua.ts'

const VIA = /^(node_modules|\.\w.*|cms|public|dist|out|build|backup|content|docs|scripts|cms-preview|studio|api)$/
const CARTELLE = /^(messages|locales?|langs?|languages|i18n|intl|translations?|dictionaries|lingue|traduzioni)$/i
const ISO = new Set('it en fr es de pt nl pl ro cs sk sl hr sr bg el hu fi sv da no nb et lv lt ru uk tr ar he fa zh ja ko hi vi th id ca eu gl ga mt sq is'.split(' '))
const codice = s => { const m = String(s).match(/^([a-z]{2})(?:[-_][a-z]{2,4})?$/i); return m && ISO.has(m[1].toLowerCase()) ? m[1].toLowerCase() : '' }

/** Le lingue di un sito: `letta` è quella dei suoi testi, `lingue` tutte quelle che ha, con la principale per prima.
 *  Più di una se ci sono i file delle lingue (messages/it.json, locales/en/…), un elenco nella configurazione, o testi scritti in due lingue. */
export function lingueSito(root) {
  const testi = [], file = new Set(), elenco = new Set(); let html = '', prima = ''
  const lingueIn = (d, dentro) => { let l = []; try { l = readdirSync(d, { withFileTypes: true }) } catch { return } for (const e of l) { const c = codice(e.isDirectory() ? e.name : (e.name.match(/^(.+)\.(json|ya?ml|ts|js|mjs|po)$/)?.[1] ?? '')); if (c) file.add(c); else if (e.isDirectory() && !dentro) lingueIn(join(d, e.name), true) } }
  const giro = (d, importati) => {
    let l = []; try { l = readdirSync(d, { withFileTypes: true }) } catch { return }
    for (const e of l) {
      const f = join(d, e.name)
      if (e.isDirectory() && CARTELLE.test(e.name)) lingueIn(f)
      // dei blocchi importati contano gli originali: gli altri hanno le etichette dello studio
      if (e.isDirectory()) { if (!VIA.test(e.name) && (!importati || e.name === 'originali')) giro(f, e.name === 'importati'); continue }
      if (importati || !/\.(tsx|jsx|ts|js|mjs|mdx)$/.test(e.name) || /\.(test|d)\.\w+$/.test(e.name)) continue
      const s = readFileSync(f, 'utf8').replace(/\/\*[^]*?\*\//g, ' ').replace(/^\s*\/\/.*$/gm, ' ')
      for (const m of s.matchAll(/\b(?:locales|languages|supportedLngs|supportedLocales)\b[^=:\n]{0,40}[=:]\s*\[([^\]]{4,400})\]/g)) { const c = [...m[1].matchAll(/["'`]([^"'`]+)["'`]/g)].map(x => codice(x[1])).filter(Boolean); if (new Set(c).size > 1) c.forEach(x => elenco.add(x)) }
      prima ||= codice(s.match(/\b(?:defaultLocale|defaultLanguage|defaultLng|fallbackLng)\b[^=:\n]{0,40}[=:]\s*["'`]([a-zA-Z_-]{2,7})["'`]/)?.[1] ?? '')
      if (/\.config\.\w+$/.test(e.name)) continue
      html ||= s.match(/<html[^>]*\blang=["']([a-z]{2})/i)?.[1].toLowerCase() ?? ''
      for (const m of s.matchAll(/>([^<>{}=;]{8,})</g)) testi.push(m[1])
      for (const m of s.matchAll(/(["'`])((?:\\.|(?!\1)[^\\\n]){12,})\1/g)) if (/^\p{L}[^=;<>{}]*( [^ ]+){3}/u.test(m[2]) && !/[-:]\w+[-:]|\bflex\b/.test(m[2])) testi.push(m[2].replace(/\\(.)/g, '$1'))
    }
  }
  giro(root); for (const d of ['public', 'content']) try { for (const e of readdirSync(join(root, d), { withFileTypes: true })) if (e.isDirectory() && CARTELLE.test(e.name)) lingueIn(join(root, d, e.name)) } catch { /* non c'è */ }
  const scritte = lingueDi(testi), letta = linguaDi(testi) || scritte[0] || html
  // l'elenco dichiarato vale più dei file, che possono essere di una libreria
  const tutte = elenco.size ? [...elenco] : file.size > 1 ? [...file] : scritte.length > 1 ? scritte : []
  if (tutte.length < 2) return { letta, lingue: letta ? [letta] : [] }
  const capo = [prima, linguaDi(testi), html, scritte[0]].find(x => x && tutte.includes(x)) ?? tutte[0]
  return { letta: letta || capo, lingue: [capo, ...tutte.filter(x => x !== capo)] }
}
/** I nomi che l'importatore dà da solo a colori, misure, testi e parti comuni. Colonne: inglese, francese, spagnolo, tedesco. */
const ALTRE = ['en', 'fr', 'es', 'de']
const NOMI = {
  Sfondo: ['Background', 'Fond', 'Fondo', 'Hintergrund'], Testo: ['Text', 'Texte', 'Texto', 'Text'], Principale: ['Primary', 'Principale', 'Principal', 'Primär'], 'Testo su principale': ['Text on primary', 'Texte sur principale', 'Texto sobre principal', 'Text auf Primär'],
  Secondario: ['Secondary', 'Secondaire', 'Secundario', 'Sekundär'], 'Testo su secondario': ['Text on secondary', 'Texte sur secondaire', 'Texto sobre secundario', 'Text auf Sekundär'], 'Fondo tenue': ['Soft background', 'Fond doux', 'Fondo tenue', 'Zarter Hintergrund'], 'Testo tenue': ['Soft text', 'Texte doux', 'Texto tenue', 'Zarter Text'],
  Accento: ['Accent', 'Accent', 'Acento', 'Akzent'], 'Testo su accento': ['Text on accent', 'Texte sur accent', 'Texto sobre acento', 'Text auf Akzent'], Riquadri: ['Cards', 'Cartes', 'Tarjetas', 'Karten'], 'Testo nei riquadri': ['Text on cards', 'Texte des cartes', 'Texto en tarjetas', 'Text in Karten'], 'Testo nei menu': ['Text in menus', 'Texte des menus', 'Texto en menús', 'Text in Menüs'],
  Errore: ['Error', 'Erreur', 'Error', 'Fehler'], Bordi: ['Borders', 'Bordures', 'Bordes', 'Rahmen'], 'Bordo dei campi': ['Input border', 'Bordure des champs', 'Borde de los campos', 'Rahmen der Felder'], 'Contorno attivo': ['Focus ring', 'Contour actif', 'Contorno activo', 'Fokusrahmen'], 'Raggio degli angoli': ['Corner radius', 'Rayon des angles', 'Radio de las esquinas', 'Eckenradius'],
  Raggio: ['Radius', 'Rayon', 'Radio', 'Radius'], Spazio: ['Space', 'Espace', 'Espacio', 'Abstand'], Marchio: ['Brand', 'Marque', 'Marca', 'Marke'], Testi: ['Body', 'Textes', 'Textos', 'Texte'], Titoli: ['Headings', 'Titres', 'Títulos', 'Überschriften'], Codice: ['Code', 'Code', 'Código', 'Code'], Paragrafo: ['Paragraph', 'Paragraphe', 'Párrafo', 'Absatz'],
  Colore: ['Color', 'Couleur', 'Color', 'Farbe'], Bianco: ['White', 'Blanc', 'Blanco', 'Weiß'], Nero: ['Black', 'Noir', 'Negro', 'Schwarz'], Crema: ['Cream', 'Crème', 'Crema', 'Creme'], Marrone: ['Brown', 'Marron', 'Marrón', 'Braun'], Grigio: ['Grey', 'Gris', 'Gris', 'Grau'], Rosso: ['Red', 'Rouge', 'Rojo', 'Rot'], Arancio: ['Orange', 'Orange', 'Naranja', 'Orange'],
  Giallo: ['Yellow', 'Jaune', 'Amarillo', 'Gelb'], Verde: ['Green', 'Vert', 'Verde', 'Grün'], Turchese: ['Teal', 'Turquoise', 'Turquesa', 'Türkis'], Blu: ['Blue', 'Bleu', 'Azul', 'Blau'], Viola: ['Purple', 'Violet', 'Violeta', 'Violett'], Rosa: ['Pink', 'Rose', 'Rosa', 'Rosa'],
  'Dati del sito': ['Site data', 'Données du site', 'Datos del sitio', 'Daten der Website'], 'Menu e parti fisse': ['Menu and fixed parts', 'Menu et parties fixes', 'Menú y partes fijas', 'Menü und feste Teile'],
}
const COME = { chiaro: ['Light', 'clair', 'claro', 'Hell'], scuro: ['Dark', 'foncé', 'oscuro', 'Dunkel'], alternativo: ['alternate', 'alternatif', 'alternativo', 'alternativ'], grande: ['large', 'grand', 'grande', 'groß'], piccolo: ['small', 'petit', 'pequeño', 'klein'] }
/** Un nome dell'importatore nella lingua dello studio. Quelli scelti da una persona restano. */
export function nomeIn(n, lingua = 'en') {
  const i = ALTRE.indexOf(lingua); if (i < 0) return n
  const misura = String(n).match(/^(Raggio|Spazio|Testo) (\d+(?:,\d+)?)( \w+)?$/)
  if (misura) return `${NOMI[misura[1]][i]} ${i ? misura[2] : misura[2].replace(',', '.')}${misura[3] ?? ''}`
  const [, base, come, num] = String(n).match(/^(.*?)(?: (chiaro|scuro|alternativo|grande|piccolo))?( \d+)?$/) ?? [], b = NOMI[base]?.[i] ?? (/^H[1-6]$/.test(base) && come ? base : null), c = COME[come]?.[i]
  if (!b) return n
  // in inglese chiaro e scuro vanno prima, in tedesco fanno una parola sola
  const tinta = /^(chiaro|scuro)$/.test(come)
  return `${!come ? b : tinta && lingua === 'en' ? `${c} ${b.toLowerCase()}` : tinta && lingua === 'de' ? c + b.toLowerCase() : `${b} ${c}`}${num ?? ''}`
}
/** Nei siti non italiani anche i nomi non sono in italiano. */
export function nomi(doc) {
  const lingua = linguaStudio(undefined, doc.site?.lang); if (lingua === 'it') return doc
  for (const l of [doc.tokens, doc.type, doc.components]) { const c = new Set((l ?? []).map(x => x.name)); for (const x of l ?? []) { const n = nomeIn(x.name, lingua); if (n !== x.name && !c.has(n)) { c.add(n); if (x.root?.name === x.name) x.root.name = n; x.name = n } } }
  return doc
}
