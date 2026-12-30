import type { CmsDoc, CmsNode } from './types.ts'
import { walk } from './ops.ts'

/** Parti dello studio che si possono nascondere. Riguardano solo l'editor: spegnerne una non toglie nulla dal sito. */
export type ModuleId = 'add' | 'tree' | 'assistant' | 'collections' | 'components' | 'motion' | 'languages' | 'links' | 'plugins' | 'plans' | 'stats'
/** I pezzi che l'import mette fuori dalle pagine (menu, dati comuni): si trovano in Pagine, non sono componenti da riusare. */
const COMUNI = ['guscio', 'dati-del-sito']
/** Fatta di blocchi da aggiungere e spostare? Una pagina scritta a codice entra come un blocco solo: lì l'ordine è nel codice. Vuota conta come sì, va riempita. */
export const aBlocchi = (root: CmsNode) => { const l = root.children ?? []; return l.length !== 1 || !!l[0].children?.length || l[0].type === 'component' }
const pezzi = (d: CmsDoc) => d.pages.some(p => !p.utility && aBlocchi(p.root))
export const MODULES: { id: ModuleId; name: string; help: string; used(d: CmsDoc): boolean }[] = [
  { id: 'add', name: 'Aggiungi', help: 'Blocchi e sezioni da mettere nella pagina. Serve alle pagine fatte di blocchi, non a quelle scritte a codice.', used: pezzi },
  { id: 'tree', name: 'Navigator', help: 'La struttura della pagina, per spostare i blocchi. Senza, testi e foto restano nella colonna di destra.', used: pezzi },
  { id: 'assistant', name: 'Assistente', help: 'Chiedi le modifiche in parole tue: le fa sulla bozza, con gli stessi comandi dello studio.', used: () => true },
  { id: 'collections', name: 'Collezioni', help: 'Blog, progetti, prodotti: elenchi di voci con gli stessi campi.', used: d => !!d.collections?.length },
  { id: 'components', name: 'Componenti', help: 'Pezzi riusati in più pagine: ne cambi uno e cambiano tutti.', used: d => d.components.some(c => !COMUNI.includes(c.root.type)) },
  { id: 'motion', name: 'Interazioni', help: 'Animazioni GSAP allo scroll, al passaggio e al clic.', used: d => { let on = false; for (const r of [...d.pages, ...d.components]) walk(r.root, n => { if (n.motion?.length) on = true }); return on } },
  { id: 'languages', name: 'Lingue', help: 'Traduzioni, anche automatiche, con i loro indirizzi.', used: d => !!d.site.locales?.length },
  { id: 'links', name: 'Gestione link', help: 'Tutti i link in un elenco: trovi i rotti e li cambi insieme.', used: d => d.pages.length > 3 },
  { id: 'plugins', name: 'Plugin', help: 'Scroll morbido, font di Google, blocchi animati e quelli che aggiungi nel codice.', used: d => Object.entries(d.plugins).some(([k, p]) => p.on && k !== 'gsap') },
  { id: 'stats', name: 'Dashboard', help: 'Visite, clic, attenzione, moduli e obiettivi. Spegnere lo strumento non ferma la raccolta: quella si ferma da Dashboard, Raccolta.', used: () => true },
  { id: 'plans', name: 'Pubblicazioni programmate', help: 'Scegli giorno e ora in cui una modifica va online.', used: () => false },
]
/** Senza scelte (siti nati prima dei moduli) si vede tutto. Con {} ognuno compare quando il sito lo usa. true e false sono scelte tue. */
export const shown = (d: CmsDoc, id: string) => { const m = MODULES.find(x => x.id === id), s = d.site.modules; return !m || !s || (s[m.id] ?? m.used(d)) }
/** Spento apposta: spariscono anche i pulsanti che lo userebbero. */
export const allowed = (d: CmsDoc, id: ModuleId) => d.site.modules?.[id] !== false
