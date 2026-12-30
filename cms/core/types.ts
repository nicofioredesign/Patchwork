/** Il documento del sito: l'unica fonte di verità per editor, sito pubblico e MCP. */

export type Device = 'wide' | 'base' | 'tablet' | 'landscape' | 'mobile'
export type StateKey = 'hover' | 'focus' | 'active' | 'visited'
export type Breakpoint = Device | StateKey
export type Styles = Partial<Record<Breakpoint, Record<string, string>>>

export type Trigger = 'load' | 'scroll' | 'scrub' | 'hover' | 'click' | 'mouse' | 'event'
export type Vars = Record<string, string | number>
export interface MotionStep { id: string; vars: Vars; duration: number; ease: string; /** secondi di pausa (o di anticipo, se negativi) rispetto al passo prima */ gap: number }
export interface Motion {
  id: string
  trigger: Trigger
  /** nome del preset da cui è partita, solo informativo */
  preset?: string
  /** self = l'elemento, children = i figli in sequenza, words/lines = testo spezzato (plugin SplitText) */
  target: 'self' | 'children' | 'words' | 'lines' | 'chars'
  /** id di un altro elemento da animare al posto di questo */
  on?: string
  /** solo una parte della sezione: "title", oppure "items.*.name" per lo stesso campo in tutte le voci */
  part?: string
  /** from: vars è la partenza; to: vars è l'arrivo; fromTo: da vars a to. Senza valore: from per load/scroll/scrub, to per gli altri */
  mode?: 'from' | 'to' | 'fromTo'
  vars: Vars
  to?: Vars
  /** passi successivi della sequenza */
  steps?: MotionStep[]
  duration: number
  delay: number
  stagger: number
  ease: string
  staggerFrom?: 'start' | 'center' | 'end' | 'edges' | 'random'
  repeat?: number
  yoyo?: boolean
  repeatDelay?: number
  /** ScrollTrigger: es. "top 85%" */
  start?: string
  end?: string
  /** secondi di ritardo con cui l'animazione insegue lo scroll */
  scrub?: number
  pin?: boolean
  /** riparte ogni volta che l'elemento rientra in vista */
  replay?: boolean
  /** clic: toggle = avanti e indietro, restart = ricomincia */
  action?: 'toggle' | 'restart'
  /** nome dell'evento lanciato dal codice: window.dispatchEvent(new Event('nome')) */
  event?: string
  devices?: 'desktop' | 'mobile'
}

export interface CmsNode {
  id: string
  type: string
  name?: string
  props: Record<string, any>
  styles?: Styles
  hidden?: Partial<Record<Device, boolean>>
  /** stili dei singoli testi dentro una sezione a codice, per campo: "title", "items.*.name" */
  parts?: Record<string, Styles>
  /** stili condivisi, per id, nell'ordine in cui si applicano */
  classes?: string[]
  /** stile della scala tipografica, se diverso da quello del tag */
  scale?: string
  attrs?: Record<string, string>
  motion?: Motion[]
  children?: CmsNode[]
  /** solo per type "component": testi/link/immagini cambiati in questa istanza, per id del nodo interno */
  overrides?: Record<string, Record<string, any>>
  /** valori presi dalla voce della collezione: campo dell'elemento → campo della voce */
  bind?: Record<string, string>
  /** elenchi di una sezione a codice riempiti da una collezione */
  lists?: Record<string, ListSource>
}
export interface ListSource { collection: string; /** campo della sezione → campo della voce */ map: Record<string, string>; sort?: string; order?: 'asc' | 'desc'; limit?: number; offset?: number }

export interface CField { key: string; label: string; type: 'text' | 'rich' | 'body' | 'image' | 'video' | 'link' | 'date' | 'number' | 'color' | 'boolean' | 'gallery'; help?: string; /** testo che contiene un elenco separato da virgole: nello studio si aggiunge e si toglie un pezzo alla volta */ list?: 'words' | 'colors' }
export interface CItem { id: string; name: string; slug: string; values: Record<string, any>; draft?: boolean; /** indirizzi precedenti: reindirizzano a quello nuovo */ old?: string[] }
export interface Collection { id: string; name: string; singular: string; slug: string; fields: CField[]; items: CItem[]; old?: string[] }

export interface Seo { /** evento per Pixel e Analytics quando si apre la pagina */ event?: keyof typeof EVENTS | ''; title?: string; description?: string; image?: string; noindex?: boolean; canonical?: string; /** pagine di collezione: campo da cui prendere l'immagine di condivisione */ imageField?: string; /** cosa descrive la pagina, per i dati strutturati. Vuoto = si capisce da sola */ schema?: PageSchema | ''; /** prodotti: es. 120 o {prezzo} */ price?: string; currency?: string; /** resta fuori dalla sitemap, ma si può trovare */ nositemap?: boolean }
export interface Contact { id: string; kind: 'phone' | 'email' | 'whatsapp' | 'address' | 'instagram' | 'facebook' | 'linkedin' | 'tiktok' | 'youtube' | 'behance' | 'x' | 'link'; /** nome mostrato, es. "Prenotazioni" */ label?: string; value: string }
export type PageSchema = 'page' | 'about' | 'contact' | 'article' | 'service' | 'product'
export type Utility = 'notfound' | 'search' | 'closed'
/** Senza kind è una pagina statica. collection = modello di tutte le voci di una collezione. utility = 404, ricerca, manutenzione. */
export interface CmsPage { id: string; title: string; slug: string; seo: Seo; root: CmsNode; kind?: 'collection' | 'utility'; collection?: string; utility?: Utility }
export interface Component { id: string; name: string; root: CmsNode }
/** Uno stile della scala tipografica (h1…h6, p, small o personalizzato). */
export interface TypeStyle { id: string; name: string; styles: Styles; /** le classi con cui il codice del sito scrive questo testo: lo stile parte da lì, e styles contiene solo ciò che cambi */ css?: string; /** l'aspetto che ha nel codice, letto dall'importazione */ da?: Styles; /** quanto è grande sui dispositivi, in pixel */ px?: Partial<Record<Breakpoint, number>>; /** i pezzi del sito che lo usano */ dove?: string[]; /** unificato: prende l'aspetto di quest'altro stile */ come?: string; /** la differenza è voluta: non si segnala più */ ok?: boolean }
/** Uno stile condiviso tra più elementi, come una classe. */
export interface SharedStyle { id: string; name: string; styles: Styles }
export interface Token { id: string; kind: 'color' | 'font' | 'size'; name: string; cssVar: string; value: string; /** unito a un altro colore, con il suo id: ne prende il valore */ come?: string; /** il valore di prima, se si separa */ prima?: string; /** simile a un altro di proposito */ ok?: boolean }
/** Una cartella della libreria. parent = la cartella che la contiene. */
export interface Folder { id: string; name: string; parent?: string }
export interface Asset { id: string; name: string; url: string; /** id della cartella */ folder?: string; type: 'image' | 'video' | 'font' | 'file'; size: number; alt?: string; /** decorativa: resta senza testo di proposito */ deco?: boolean; /** testo scritto dall'AI e non ancora riletto */ ai?: boolean; width?: number; height?: number; /** immagini: versioni più piccole */ variants?: { w: number; url: string }[]; /** video: copertina e formato di riserva */ poster?: string; fallback?: string; /** peso del file originale */ from?: number; /** punto che deve restare visibile quando l'immagine viene ritagliata, in percentuale da sinistra e dall'alto */ focus?: [number, number] }
/** Un font di Google installato nel sito. faces = file copiati nel sito; senza, si carica da Google. */
export interface FontFamily { id: string; family: string; category: 'sans' | 'serif' | 'mono'; weights: number[]; variable: boolean; italic: boolean; faces?: { url: string; weight: string; style: string; range?: string }[]; /** quanto adattare Arial o Times finché il font non arriva, in %: così il testo non si sposta */ fit?: [size: number, up: number, down: number] }
export interface MediaSettings { webp: boolean; webm: boolean; quality: number; maxWidth: number; keepMp4: boolean; /** scrive da solo il testo alternativo di ciò che carichi */ alt?: boolean }
export const MEDIA_DEFAULT: MediaSettings = { webp: true, webm: true, quality: 82, maxWidth: 2560, keepMp4: true }

/** Una lingua oltre a quella principale. on = online; slugs: false = gli indirizzi restano quelli originali. */
export interface Locale { code: string; on?: boolean; slugs?: boolean }
/** Una traduzione e l'impronta del testo da cui è stata fatta: se l'originale cambia, si vede. */
export interface Tr { t: string; h: string }
/** Chi c'è dietro al sito: finisce nei dati strutturati e in llms.txt. */
export interface Entity { type?: 'Organization' | 'LocalBusiness' | 'ProfessionalService' | 'Restaurant' | 'Store' | 'Person'; name?: string; description?: string; logo?: string; email?: string; phone?: string; street?: string; city?: string; zip?: string; region?: string; country?: string; founded?: string; sameAs?: string[] }
/** Robot delle AI: conta solo ciò che è spento. */
export interface Bots { search?: boolean; user?: boolean; training?: boolean }

/** Google e Pixel. Gli id sono pubblici: finiscono nel codice della pagina. */
export interface Track { /** Search Console */ google?: string; /** verifica del dominio di Meta */ meta?: string; /** Analytics, G-… */ ga?: string; /** Tag Manager, GTM-… */ gtm?: string; /** Google Ads, AW-… */ ads?: string; /** Pixel di Meta */ pixel?: string; /** TikTok */ tiktok?: string; /** false = lo chiede già un altro servizio */ consent?: boolean; /** testo dell'avviso, vuoto = quello pronto */ text?: string; /** pagina con l'informativa: page:id o indirizzo */ privacy?: string }
/** Cosa conta per te: un clic su un elemento, un contatto toccato, una pagina aperta, un modulo inviato, una sezione raggiunta. */
export interface Goal { id: string; name: string; on: 'click' | 'out' | 'page' | 'form' | 'section'; target: string }
/** Statistiche del sito. base: assente = nessuno ha ancora deciso, quindi non si raccoglie nulla; 'on' = sempre attive, 'consent' = anche quelle solo con il consenso, 'off' = spente. detail = quelle con il consenso. days = quanto si conservano le visite. */
export interface SiteStats { base?: 'on' | 'consent' | 'off'; detail?: boolean; days?: 30 | 90 | 180; goals?: Goal[] }
/** Aspetto del banner. I testi vuoti usano quelli pronti, nella lingua della pagina. */
export interface Banner { place?: 'left' | 'center' | 'right' | 'bar' | 'window'; bg?: string; ink?: string; accent?: string; font?: string; size?: number; radius?: number; pad?: number; flat?: boolean; line?: boolean; button?: 'full' | 'line' | 'round'; texts?: Record<string, { title?: string; text?: string; yes?: string; no?: string; pick?: string; save?: string }> }
export const EVENTS = { ViewContent: 'Ha visto un prodotto o un servizio', Lead: 'Ha chiesto un preventivo', Contact: 'Ti ha contattato', CompleteRegistration: 'Si è iscritto', Purchase: 'Ha comprato' } as const

export interface CmsDoc {
  version: 1
  rev: number
  site: { /** colonne guida scelte a mano nello studio; senza, si leggono dalla pagina */ grid?: Partial<Record<Device, { cols?: number; gap?: number; side?: number }>>; /** parti dello studio da mostrare, vedi core/modules.ts */ modules?: Record<string, boolean> | null; name: string; url: string; lang: string; titleTemplate: string; description: string; image?: string; favicon?: string; media?: MediaSettings; /** solo in sviluppo: mostra il tondo di Next in basso a sinistra */ devBadge?: boolean; /** tutto il sito mostra la pagina di manutenzione */ closed?: boolean; locales?: Locale[]; /** parole da rendere sempre così, e tono: valgono per ogni traduzione */ glossary?: string; entity?: Entity; bots?: Bots; /** percorsi vietati a tutti i robot */ disallow?: string[]; track?: Track; stats?: SiteStats; banner?: Banner }
  tokens: Token[]
  type?: TypeStyle[]
  classes?: SharedStyle[]
  fonts?: FontFamily[]
  components: Component[]
  collections?: Collection[]
  pages: CmsPage[]
  assets: Asset[]
  folders?: Folder[]
  plugins: Record<string, { on: boolean; options: Record<string, any> }>
  redirects: { from: string; to: string }[]
  /** telefono, email, social: scritti una volta, usati ovunque con contact:id */
  contacts?: Contact[]
  /** lingua → testo (vedi i18n.ts) → traduzione */
  i18n?: Record<string, Record<string, Tr>>
  /** solo nella versione online: quando è cambiata l'ultima volta ogni pagina o voce */
  lastmod?: Record<string, string>
}

/** gruppo = il pezzo di pagina a cui appartiene (Testata, Prezzi…), per il Navigator */
export type Field = { gruppo?: string } & (
  | { type: 'text' | 'textarea' | 'color' | 'link' | 'image' | 'video'; label: string; help?: string; /** accetta grassetto, colori e link: il componente riceve testo già formattato */ rich?: boolean; /** solo video: qui può stare anche una foto */ foto?: boolean }
  | { type: 'number'; label: string; min?: number; max?: number; step?: number; help?: string }
  | { type: 'boolean'; label: string; help?: string }
  | { type: 'select'; label: string; options: { value: string; label: string }[]; help?: string }
  | { type: 'list'; label: string; itemLabel?: string; fields: Record<string, Field>; help?: string })

export interface BlockSchema {
  type: string
  label: string
  group: string
  fields: Record<string, Field>
  defaults: Record<string, any>
  styles?: Styles
  /** testata o piè di pagina del sito: restano fuori da <main>, e prima arriva il link "Vai al contenuto". shell: menu e dati del layout, uguali in tutte le pagine */
  area?: 'header' | 'footer' | 'shell'
  /** una pagina o un suo pezzo importati con tutto il loro codice: i valori arrivano ai componenti da runtime/sito.tsx */
  intero?: boolean
  /** può contenere altri elementi */
  container?: boolean
  /** se presente, il blocco compare solo col plugin attivo */
  plugin?: string
  /** elemento base del CMS (non un componente del sito) */
  primitive?: boolean
  children?: Omit<CmsNode, 'id'>[]
}
export interface PluginSchema { id: string; name: string; description: string; npm: string[]; options?: Record<string, Field>; defaults?: Record<string, any> }
export interface Schema { blocks: BlockSchema[]; plugins: PluginSchema[] }

export type LinkValue = { href: string; newTab?: boolean; nofollow?: boolean; download?: boolean }
export type ImageValue = { src: string; alt?: string }

export const BREAKPOINTS = {
  wide: { label: 'Schermo grande', width: 1600, media: '(min-width: 1440px)', range: '(min-width: 1440px)' },
  base: { label: 'Desktop', width: 1280, media: '', range: '(min-width: 992px)' },
  tablet: { label: 'Tablet', width: 834, media: '(max-width: 991px)', range: '(min-width: 768px) and (max-width: 991px)' },
  landscape: { label: 'Mobile orizzontale', width: 667, media: '(max-width: 767px)', range: '(min-width: 600px) and (max-width: 767px)' },
  mobile: { label: 'Mobile', width: 390, media: '(max-width: 599px)', range: '(max-width: 599px)' },
} as const
/** Da chi eredita ogni dispositivo, dal più vicino. */
export const LAYERS: Record<Breakpoint, Breakpoint[]> = { base: ['base'], wide: ['wide', 'base'], tablet: ['tablet', 'base'], landscape: ['landscape', 'tablet', 'base'], mobile: ['mobile', 'landscape', 'tablet', 'base'], hover: ['hover', 'base'], focus: ['focus', 'base'], active: ['active', 'hover', 'base'], visited: ['visited', 'base'] }
