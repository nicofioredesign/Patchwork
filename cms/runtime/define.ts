import type { ComponentType } from 'react'
import type { BlockSchema, PluginSchema, Schema } from '../core/types.ts'
import { PRIMITIVES } from '../core/blocks.ts'

export type BlockDef = Omit<BlockSchema, 'primitive' | 'container'> & { component: ComponentType<any> }
export type PluginDef = PluginSchema & {
  /** blocchi che il plugin aggiunge al pannello Aggiungi */
  blocks?: BlockDef[]
  /** componente montato una volta per pagina quando il plugin è attivo; riceve le opzioni come props */
  effect?: ComponentType<any>
  /** monta l'effetto anche mentre si modifica (es. i font) */
  inEditor?: boolean
}
export interface Cms { schema: Schema; components: Record<string, ComponentType<any>>; effects: Record<string, ComponentType<any>>; inEditor: string[] }

/** I blocchi del sito, per le funzioni che non ricevono cms (metadati). */
let known: Schema = { blocks: PRIMITIVES, plugins: [] }
export const currentSchema = () => known

export const defineBlock = (b: BlockDef) => b
export const definePlugin = (p: PluginDef) => p
export function defineCms({ blocks = [], plugins = [] }: { blocks?: BlockDef[]; plugins?: PluginDef[] }): Cms {
  const all = [...blocks, ...plugins.flatMap(p => (p.blocks ?? []).map(b => ({ ...b, plugin: p.id })))]
  const strip = ({ component, ...b }: BlockDef & { plugin?: string }) => b as BlockSchema
  known = { blocks: [...PRIMITIVES, ...all.map(strip)], plugins: plugins.map(({ blocks: _b, effect: _e, inEditor: _i, ...p }) => p) }
  return {
    schema: known,
    components: Object.fromEntries(all.map(b => [b.type, b.component])),
    effects: Object.fromEntries(plugins.filter(p => p.effect).map(p => [p.id, p.effect!])),
    inEditor: plugins.filter(p => p.inEditor).map(p => p.id),
  }
}
