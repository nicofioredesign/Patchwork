import type { CItem, Collection } from '../core/types.ts'
import { segnaposto } from '../core/collections.ts'
import { uid } from '../core/ops.ts'
import { Monitor, Smartphone, Tablet, Tv, type LucideIcon } from 'lucide-react'
import { studio, type Device } from './state.ts'

/** I formati, con le stesse icone nella barra in alto e in Tipografia. */
export const DEVICES: [Device, LucideIcon][] = [['wide', Tv], ['base', Monitor], ['tablet', Tablet], ['landscape', Smartphone], ['mobile', Smartphone]]
export const vaiSu = (device: Device) => { studio.set({ device }); studio.setCanvas({ width: null, frame: '' }) }

/** Piccole cose usate da più pannelli: stanno qui perché i pannelli si caricano uno alla volta. */
export type SettingsTab = 'track' | 'site' | 'modules' | 'media' | 'domain' | 'tech' | 'backup' | 'ai' | 'keys'
export const openSettings = (t: SettingsTab) => { studio.set({ panel: 'settings', scelta: t, sel: null, inspector: true }) }
export const copy = (t: string) => navigator.clipboard?.writeText(t).then(() => studio.toast('Copiato.'), () => studio.toast('Copia non riuscita: seleziona il testo a mano.', true))
export const until = (t: number) => { const h = (t - Date.now()) / 36e5; return h <= 0 ? 'scaduto' : h < .95 ? `scade tra ${Math.max(1, Math.round(h * 60))} minuti` : h < 48 ? `scade tra ${Math.round(h)} ${Math.round(h) === 1 ? 'ora' : 'ore'}` : `scade tra ${Math.round(h / 24)} giorni` }
const nasce = (c: Collection, item: CItem, index: number) => studio.run([{ op: 'item.create', collection: c.id, item, index }])
/** Una copia nasce in bozza, accanto all'originale. */
export const copyItem = (c: Collection, i: CItem) => { const id = uid('v'); if (nasce(c, { id, name: `${i.name} copia`, slug: '', values: structuredClone(i.values), draft: true }, c.items.indexOf(i) + 1)) studio.showItem(c.id, id) }
/** In fondo all'elenco, in bozza e già impaginata: sul sito non si vede finché non la accendi. */
export function newItem(c: Collection) {
  const altre = c.items.map(i => i.values), id = uid('v'); let n = c.items.length + 1; while (c.items.some(i => i.name === `${c.singular} ${n}`)) n++
  if (nasce(c, { id, name: `${c.singular} ${n}`, slug: '', draft: true, values: Object.fromEntries(c.fields.map(f => [f.key, segnaposto(f, altre)] as const).filter(([, v]) => v !== undefined)) }, c.items.length)) { studio.showItem(c.id, id); studio.toast('Creata in bozza, con i segnaposto da sostituire.') }
}
export const askItem = (c: Collection) => { studio.openItem(c.id); newItem(c) }
/** Dove gira il sito e dove stanno i contenuti. */
export const PLACE: Record<string, string> = { cloudflare: 'Cloudflare', vercel: 'Vercel', netlify: 'Netlify', server: 'un tuo server', locale: 'questo computer' }
export const STORE: Record<string, string> = { cloudflare: 'Cloudflare: D1 per testi e utenti, R2 per i file', supabase: 'Supabase', file: 'i file del progetto' }
