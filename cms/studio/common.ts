import type { CItem, Collection } from '../core/types.ts'
import { uid } from '../core/ops.ts'
import { studio } from './state.ts'

/** Piccole cose usate da più pannelli: stanno qui perché i pannelli si caricano uno alla volta. */
export type SettingsTab = 'track' | 'look' | 'site' | 'modules' | 'media' | 'domain' | 'backup' | 'ai' | 'keys'
export const settingsTab: { first: SettingsTab | '' } = { first: '' }
export const openSettings = (t: SettingsTab) => { settingsTab.first = t; studio.set({ panel: 'settings' }) }
export const copy = (t: string) => navigator.clipboard?.writeText(t).then(() => studio.toast('Copiato.'), () => studio.toast('Copia non riuscita: seleziona il testo a mano.', true))
export const until = (t: number) => { const h = (t - Date.now()) / 36e5; return h <= 0 ? 'scaduto' : h < .95 ? `scade tra ${Math.max(1, Math.round(h * 60))} minuti` : h < 48 ? `scade tra ${Math.round(h)} ${Math.round(h) === 1 ? 'ora' : 'ore'}` : `scade tra ${Math.round(h / 24)} giorni` }
export function addItem(c: Collection, from?: CItem) {
  const id = uid('v'), name = from ? `${from.name} copia` : `${c.singular} ${c.items.length + 1}`
  if (studio.run([{ op: 'item.create', collection: c.id, item: { id, name, slug: '', values: structuredClone(from?.values ?? {}), draft: true }, index: from ? c.items.indexOf(from) + 1 : 0 }])) studio.openItem(c.id, id)
}
