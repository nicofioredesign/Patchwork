/** Unione a tre: porta su `theirs` solo ciò che cambia da `base` a `mine`.
 *  Serve all'annulla quando si lavora in più persone: torna indietro la tua modifica e resta quella degli altri. */
const same = (a: unknown, b: unknown) => a === b || JSON.stringify(a) === JSON.stringify(b)
const obj = (v: unknown): v is Record<string, any> => !!v && typeof v === 'object' && !Array.isArray(v)
const keyed = (v: unknown): v is { id: string }[] => Array.isArray(v) && v.every(x => obj(x) && typeof x.id === 'string')

export interface Merged<T> { doc: T; /** punti in cui anche un altro ha cambiato la stessa cosa: resta la sua */ clashes: number }
export function merge3<T>(base: T, mine: T, theirs: T): Merged<T> {
  let clashes = 0
  // un elemento spostato da un contenitore a un altro conserva le modifiche fatte intanto dagli altri
  const live = new Map<string, any>(), was = new Map<string, any>(), index = (v: any, to: Map<string, any>): void => { if (Array.isArray(v)) v.forEach(x => index(x, to)); else if (obj(v)) { if (typeof v.id === 'string' && 'type' in v) to.set(v.id, v); Object.values(v).forEach(x => index(x, to)) } }
  index(theirs, live); index(base, was)
  const arrive = (x: any): any => was.has(x.id) && live.has(x.id) ? go(was.get(x.id), x, live.get(x.id)) : x
  const take = (m: any, b: any): any => Array.isArray(m) ? m.map(x => { const old = obj(x) && typeof x.id === 'string' && Array.isArray(b) ? b.find((y: any) => y?.id === x.id) : undefined; return old ? take(x, old) : obj(x) && 'type' in x ? arrive(x) : x }) : obj(m) ? Object.fromEntries(Object.entries(m).map(([k, v]) => [k, take(v, b?.[k])])) : m
  const go = (b: any, m: any, t: any): any => {
    if (same(b, m)) return t
    if (same(m, t)) return t
    if (same(b, t)) return take(m, b)
    if (obj(b) && obj(m) && obj(t)) {
      const out: Record<string, any> = {}
      for (const k of new Set([...Object.keys(t), ...Object.keys(m)])) { const v = go(b[k], m[k], t[k]); if (v !== undefined) out[k] = v }
      return out
    }
    if (keyed(b) && keyed(m) && keyed(t)) {
      const B = new Map(b.map(x => [x.id, x])), M = new Map(m.map(x => [x.id, x])), T = new Map(t.map(x => [x.id, x]))
      let ids = t.map(x => x.id).filter(id => M.has(id) || !B.has(id))
      const order = (l: { id: string }[]) => l.map(x => x.id).filter(id => B.has(id) && M.has(id) && T.has(id)), was = order(b), want = order(m)
      if (!same(was, want)) { const q = same(was, order(t)) ? [...want] : null; if (q) ids = ids.map(id => want.includes(id) ? q.shift()! : id); else clashes++ }
      m.forEach((x, i) => { if (B.has(x.id) || T.has(x.id)) return; const prev = m.slice(0, i).reverse().find(p => ids.includes(p.id)); ids.splice(prev ? ids.indexOf(prev.id) + 1 : 0, 0, x.id) })
      return ids.map(id => T.has(id) ? (M.has(id) && B.has(id) ? go(B.get(id), M.get(id), T.get(id)) : T.get(id)) : arrive(M.get(id)))
    }
    clashes++; return t
  }
  const doc = go(base, mine, theirs)
  // ogni id una volta sola: se un elemento compare in due posti vince il primo
  const seen = new Set<string>(), once = (v: any): any => {
    if (Array.isArray(v)) return v.filter(x => { if (!obj(x) || typeof x.id !== 'string' || !('type' in x) || !('props' in x)) return true; if (seen.has(x.id)) return false; seen.add(x.id); return true }).map(once)
    if (obj(v)) return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, once(x)]))
    return v
  }
  return { doc: once(doc), clashes }
}
