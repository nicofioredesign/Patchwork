/** "title" è un campo; "items.*.name" è lo stesso campo in tutte le voci di un elenco. */
export const partKey = (path: string) => path.replace(/\.\d+(?=\.|$)/g, '.*')
/** Il contenitore delle voci di un elenco: quello che ha la prima voce come primo figlio e la seconda come secondo. */
export const listKey = (list: string) => `${list}.#`
export const listTail = (list: string) => [0, 1].map(i => { const f = `[data-field^="${list.replace(/[^\w-]/g, '')}.${i}."]`, c = `:nth-child(${i + 1})`; return `:has(>${c} ${f},>${f}${c})` }).join('')
/** Le parti dentro una sezione, dal loro data-field. */
export const partTail = (key: string) => { const p = key.replace(/[^\w.*-]/g, '').split('*'); return p.length === 1 ? `[data-field="${p[0]}"]` : `[data-field^="${p[0]}"][data-field$="${p.at(-1)}"]` }
