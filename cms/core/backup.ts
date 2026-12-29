import type { CmsDoc } from './types.ts'

/** Formato di un backup: backup.json con bozza e versione online, e la cartella files/ con immagini, video e font. Niente utenti né password. */
export interface Manifest { kit: 'cms'; v: 1; at: string; site: string; url: string; draft: CmsDoc; online: CmsDoc; /** indirizzo nel sito → percorso nello zip */ files: Record<string, string> }
export const README = `Backup del sito

backup.json   testi, pagine, stili, lingue: la bozza e la versione online
files/        immagini, video e font

Per rimetterlo: studio, Impostazioni, Backup, Ripristina da un backup.
Dentro non ci sono utenti, password né chiavi.
`
/** I file caricati nel sito, ovunque compaiano. Quelli ospitati altrove e quelli del codice restano fuori. */
export function siteFiles(...docs: CmsDoc[]): string[] {
  const out = new Set<string>(), re = /(?:https?:\/\/[^\s"'()<>\\]+?\/storage\/v1\/object\/public\/cms\/[\w%.~-]+\/|(?<![\w.~%-])\/uploads\/|(?<![\w.~%/-])uploads\/)[\w%.~-]+\.\w{2,5}/g
  for (const d of docs) for (const m of JSON.stringify(d).matchAll(re)) out.add(m[0])
  return [...out]
}
export const fileName = (url: string) => decodeURIComponent(url.split('/').at(-1)!).replace(/[^\w.-]+/g, '-')
/** Un percorso per ogni file: due nomi uguali in posti diversi non si sovrascrivono. */
export function layout(urls: string[]): Record<string, string> { const used = new Set<string>(), out: Record<string, string> = {}; for (const u of urls) { const n = fileName(u); let p = `files/${n}`; for (let k = 2; used.has(p); k++) p = `files/${k}-${n}`; used.add(p); out[u] = p } return out }
/** Sostituisce gli indirizzi dei file in tutto il documento, dal più lungo: nessuno può essere l'inizio di un altro. */
export function remap(doc: CmsDoc, map: Map<string, string>): CmsDoc {
  if (!map.size) return doc
  const keys = [...map.keys()].sort((a, b) => b.length - a.length).map(k => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')), re = new RegExp(`(?<![\\w.~%-])(?:${keys.join('|')})(?![\\w%~-])`, 'g')
  return JSON.parse(JSON.stringify(doc).replace(re, m => map.get(m) ?? m))
}
export const stampName = (site: string, d = new Date()) => { const z = (n: number) => String(n).padStart(2, '0'); return `${site.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'sito'}_${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}_${z(d.getHours())}-${z(d.getMinutes())}.zip` }
export function readManifest(text: string): Manifest {
  let m: any; try { m = JSON.parse(text) } catch { /* sotto */ }
  if (m?.kit !== 'cms' || m.v !== 1 || !Array.isArray(m.draft?.pages) || !Array.isArray(m.online?.pages) || typeof m.files !== 'object') throw new Error('Questo zip non è un backup dello studio.')
  return m
}
