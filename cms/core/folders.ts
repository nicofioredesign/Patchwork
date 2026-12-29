import type { Asset, CmsDoc, Folder } from './types.ts'

/** Le cartelle ordinano la libreria e basta: l'indirizzo dei file non cambia, quindi spostarli non rompe nessuna pagina. */
export const FOLDER_NAME = /^[^/\\<>\p{Cc}]{1,60}$/u
export interface FolderNode { folder: Folder; path: string; own: Asset[]; /** anche nelle sottocartelle */ total: number; children: FolderNode[] }

/** L'albero, in ordine alfabetico. Una cartella rimasta senza la sua, o chiusa in un cerchio, torna al primo livello. */
export function folderTree(doc: CmsDoc): FolderNode[] {
  const all = doc.folders ?? [], by = new Map(all.map(f => [f.id, f])), up = (f: Folder) => f.parent && f.parent !== f.id && by.has(f.parent) && !loops(f) ? f.parent : ''
  const loops = (f: Folder) => { const seen = new Set<string>(); let x: Folder | undefined = f; while (x) { if (seen.has(x.id)) return true; seen.add(x.id); x = x.parent ? by.get(x.parent) : undefined } return false }
  const kids = new Map<string, Folder[]>(), files = new Map<string, Asset[]>()
  for (const f of all) kids.set(up(f), [...kids.get(up(f)) ?? [], f])
  for (const a of doc.assets) if (a.folder) files.set(a.folder, [...files.get(a.folder) ?? [], a])
  const go = (id: string, pre: string): FolderNode[] => (kids.get(id) ?? []).sort((a, b) => a.name.localeCompare(b.name, 'it', { numeric: true, sensitivity: 'base' })).map(folder => { const path = pre + folder.name, children = go(folder.id, `${path}/`), own = files.get(folder.id) ?? []; return { folder, path, own, children, total: own.length + children.reduce((n, c) => n + c.total, 0) } })
  return go('', '')
}
/** L'albero in fila, con il livello di ognuna: per i menu. */
export const folderList = (doc: CmsDoc) => { const out: (FolderNode & { depth: number })[] = [], go = (l: FolderNode[], depth: number) => l.forEach(n => { out.push({ ...n, depth }); go(n.children, depth + 1) }); go(folderTree(doc), 0); return out }
/** I file che non stanno in nessuna cartella. */
export const loose = (doc: CmsDoc) => { const ids = new Set(doc.folders?.map(f => f.id)); return doc.assets.filter(a => !a.folder || !ids.has(a.folder)) }
/** "Progetti/Casa Lella" → le cartelle da creare e l'id dell'ultima. */
export function folderAt(doc: CmsDoc, path: string, uid: () => string): { id: string; make: Folder[] } {
  const make: Folder[] = []; let list = folderTree(doc), id = ''
  for (const name of path.split('/').map(s => s.trim()).filter(Boolean)) {
    const hit = list.find(n => n.folder.name.toLowerCase() === name.toLowerCase())
    if (hit) { id = hit.folder.id; list = hit.children } else { const f: Folder = { id: uid(), name, ...(id ? { parent: id } : {}) }; make.push(f); id = f.id; list = [] }
  }
  return { id, make }
}
