/** Per le sezioni importate: rende gli elenchi dello studio nella forma che il codice del sito si aspetta.
 *  Nello studio un'immagine è { src, alt } e un link { href }; nel codice di solito sono semplici indirizzi. */
type Come = 'image' | 'link' | 'words' | 'texts' | 'id' | { pick: Record<string, any> } | { jsx: Record<string, any> } | { list: Form }
interface Form { /** cosa diventa ogni campo */ [key: string]: Come }
const PIXEL = 'data:image/gif;base64,R0lGODlhAQABAAAAACw=', ready = new WeakMap<object, any[]>(), where = new WeakMap<object, string>()
const give = (v: any, f: Come | undefined, path: string, i: number, seen: Set<string>): any => {
  if (f === 'image') return v?.src || PIXEL
  if (f === 'link') return v?.href ?? '#'
  if (f === 'words') return String(v ?? '').split(',').map(s => s.trim()).filter(Boolean)
  if (f === 'texts') return (Array.isArray(v) ? v : []).map(x => x?.testo ?? '')
  // una voce aggiunta nello studio nasce copiando l'ultima: il suo codice interno deve restare unico
  if (f === 'id') { let k = String(v || `voce-${i + 1}`); while (seen.has(k)) k += `-${i + 1}`; seen.add(k); return k }
  if (f && 'pick' in f) return f.pick[v] ?? Object.values(f.pick)[0]
  if (f && 'jsx' in f) return f.jsx[v] ?? v
  if (f && 'list' in f) return voci(v, f.list, path)
  return v
}
/** min = quante voci servono almeno perché il codice non si rompa, per esempio quando legge sempre la prima. opt = campi che nel codice potevano mancare. */
export function voci(l: any, form: Form | 'texts', path: string, min = 0, opt: string[] = []): any[] {
  const list = Array.isArray(l) ? l : [], old = ready.get(list); if (old) return old
  const seen = new Map<string, Set<string>>(), all = list.length >= min ? list : [...list, ...Array.from({ length: min - list.length }, () => ({}))]
  const out = form === 'texts' ? all.map(x => x?.testo ?? '') : all.map((v, i) => {
    const o: Record<string, any> = { ...v }
    for (const k of Object.keys(form)) { const s = seen.get(k) ?? new Set<string>(); seen.set(k, s); o[k] = give(v?.[k], form[k], `${path}.${i}.${k}`, i, s) ?? '' }
    for (const k of opt) { const x = v?.[k]; if (x === '' || x === undefined || x?.src === '' || (x?.href === '#' && form[k] === 'link') || (Array.isArray(x) && !x.length)) o[k] = undefined }
    where.set(o, `${path}.${i}`); return o
  })
  ready.set(list, out); return out
}
/** Il nome del campo da cui arriva un testo, per cliccarlo e cambiarlo nella pagina. Dove il codice ha messo un link o un grassetto si cambia dal pannello. */
export const campo = (v: any, k: string) => { const p = v && typeof v === 'object' ? where.get(v) : undefined; return p && !v[k]?.$$typeof ? `${p}.${k}` : undefined }
