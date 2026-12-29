import type { Asset } from './types.ts'

/** Un posto per una foto, com'è nella pagina adesso. free = l'altezza segue la foto; whole = la foto si vede intera, senza ritaglio. */
export interface Slot { w: number; h: number; free?: boolean; whole?: boolean; device?: string }
const NAMED: [number, number][] = [[1, 1], [6, 5], [5, 6], [7, 5], [5, 7], [5, 4], [4, 3], [3, 2], [16, 10], [16, 9], [2, 1], [21, 9], [3, 1], [4, 5], [3, 4], [2, 3], [10, 16], [9, 16], [1, 2]]
/** 1200 × 800 → "3:2". Entro il due per cento è lo stesso formato, entro il cinque "circa". */
export const ratioName = (w: number, h: number) => { const r = w / h, hit = NAMED.map(([a, b]) => ({ a, b, d: Math.abs(r / (a / b) - 1) })).sort((x, y) => x.d - y.d)[0]; return hit.d <= .02 ? `${hit.a}:${hit.b}` : hit.d <= .05 ? `circa ${hit.a}:${hit.b}` : '' }
export interface Advice { /** formato consigliato, se il posto ne ha uno suo */ ratio: string; /** misure consigliate, in pixel */ w: number; h: number | null; free: boolean; /** cosa succede alla foto che c'è adesso */ state?: 'ok' | 'small' | 'soft' | 'cut' | 'empty'; note?: string }
/** Che foto ci vuole in questo posto, e come sta quella che c'è. Consiglia e basta: qualunque file va bene. */
export function advise(s: Slot, a?: Pick<Asset, 'width' | 'height' | 'url' | 'focus'>, max = 2560): Advice {
  // il doppio dei pixel, per gli schermi dei telefoni e dei portatili recenti
  const up = (n: number) => Math.ceil(n / 10) * 10, k = Math.min(2, Math.max(1, max / Math.max(s.w, s.h))), w = up(s.w * k), h = s.free ? null : up(s.h * k), out: Advice = { ratio: s.free ? '' : ratioName(s.w, s.h), w, h, free: !!s.free }
  if (!a?.width || !a.height) return out
  const vector = /\.svg(\?|$)/i.test(a.url), box = s.w / s.h, pic = a.width / a.height, seen = s.free ? 1 : Math.min(box / pic, pic / box), scale = s.free ? a.width / s.w : s.whole ? Math.max(a.width / s.w, a.height / s.h) : Math.min(a.width / s.w, a.height / s.h)
  if (!vector && scale < .98) return { ...out, state: 'small', note: 'È più piccola del posto: si vede sfocata.' }
  if (seen < .9) return { ...out, state: s.whole ? 'empty' : 'cut', note: s.whole ? 'Ha un altro formato: resta spazio vuoto ai lati.' : `Ha un altro formato: se ne vede il ${Math.round(seen * 100)}%.${a.focus ? '' : ' Con il punto focale scegli quale parte.'}` }
  if (!vector && scale < 1.4 && k > 1.4) return { ...out, state: 'soft', note: 'Va bene. Sugli schermi più nitidi può sembrare un po\' morbida.' }
  return { ...out, state: 'ok', note: 'Perfetta per questo posto.' }
}
