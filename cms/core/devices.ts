/** Misure reali dei dispositivi, in pixel CSS. Per i Mac è la risoluzione di fabbrica ("Predefinita"), non quella fisica.
 *  Si simulano le misure e lo spazio che resta tolte le barre, non il motore del browser. */
export interface Preset { id: string; name: string; w: number; h: number; kind: 'desktop' | 'tablet' | 'mobile'; /** barre del sistema e del browser, sopra e sotto: indicative */ top: number; bottom: number }
const mac = (id: string, name: string, w: number, h: number): Preset => ({ id, name, w, h, kind: 'desktop', top: 125, bottom: 0 })
const win = (id: string, name: string, w: number, h: number): Preset => ({ id, name, w, h, kind: 'desktop', top: 87, bottom: 48 })
const tab = (id: string, name: string, w: number, h: number): Preset => ({ id, name, w, h, kind: 'tablet', top: 74, bottom: 0 })
const ios = (id: string, name: string, w: number, h: number): Preset => ({ id, name, w, h, kind: 'mobile', top: 59, bottom: 83 })
const and = (id: string, name: string, w: number, h: number): Preset => ({ id, name, w, h, kind: 'mobile', top: 104, bottom: 24 })
export const PRESETS: { group: string; list: Preset[] }[] = [
  { group: 'Portatili', list: [mac('mba13', 'MacBook Air 13″', 1470, 956), mac('mba15', 'MacBook Air 15″', 1710, 1107), mac('mbp14', 'MacBook Pro 14″', 1512, 982), mac('mbp16', 'MacBook Pro 16″', 1728, 1117), win('w1366', 'Portatile Windows piccolo', 1366, 768), win('w1536', 'Portatile Windows, scala 125%', 1536, 864)] },
  { group: 'Schermi', list: [mac('imac24', 'iMac 24″', 2240, 1260), win('fhd', 'Monitor Full HD', 1920, 1080), mac('d27', 'Schermo 27″', 2560, 1440)] },
  { group: 'Tablet', list: [tab('ipadmini', 'iPad mini', 744, 1133), tab('ipad', 'iPad e iPad Air 11″', 820, 1180), tab('ipadpro11', 'iPad Pro 11″', 834, 1210), tab('ipadpro13', 'iPad Pro 13″', 1032, 1376)] },
  { group: 'Telefoni', list: [ios('iphone', 'iPhone 17 e 18 Pro', 402, 874), ios('iphonemax', 'iPhone 17 e 18 Pro Max', 440, 956), ios('iphoneair', 'iPhone Air', 420, 912), { ...ios('iphonese', 'iPhone SE', 375, 667), top: 70, bottom: 44 }, and('pixel', 'Pixel 10', 412, 924), and('galaxy', 'Galaxy S24 e S25', 360, 780)] },
]
export const presetOf = (id?: string | null) => PRESETS.flatMap(g => g.list).find(p => p.id === id)
/** Schermo e finestra della pagina, anche ruotati. */
export function screenOf(p: Preset, turned: boolean, bars: boolean) {
  const t = turned && p.kind !== 'desktop', w = t ? p.h : p.w, h = t ? p.w : p.h, top = !bars ? 0 : t && p.kind === 'mobile' ? 50 : p.top, bottom = !bars ? 0 : t && p.kind === 'mobile' ? 21 : p.bottom
  return { w, h, top, bottom, view: h - top - bottom }
}
