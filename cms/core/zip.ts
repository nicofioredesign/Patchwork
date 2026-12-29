/** Uno zip minimo, senza dipendenze: gira nel browser e in Node. Scrive senza comprimere (immagini e video lo sono già), legge anche quelli ricompressi a mano. */
const T = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0 } return t })()
export function crc32(d: Uint8Array) { let c = 0xffffffff; for (let i = 0; i < d.length; i++) c = T[(c ^ d[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0 }
const LIMIT = 0xfff00000
export interface ZipFile { name: string; data: Uint8Array<ArrayBuffer> }

/** Restituisce i pezzi uno alla volta: si possono scrivere su disco senza tenere tutto in memoria. */
export async function* zip(files: AsyncIterable<ZipFile> | Iterable<ZipFile>, at = new Date()): AsyncGenerator<Uint8Array<ArrayBuffer>> {
  const time = at.getHours() << 11 | at.getMinutes() << 5 | at.getSeconds() >> 1, day = Math.max(0, at.getFullYear() - 1980) << 9 | at.getMonth() + 1 << 5 | at.getDate(), dir: Uint8Array<ArrayBuffer>[] = []; let pos = 0, n = 0
  for await (const f of files) {
    const name = new TextEncoder().encode(f.name), crc = crc32(f.data), h = new Uint8Array(30 + name.length), v = new DataView(h.buffer)
    if (pos + f.data.length > LIMIT) throw new Error('Il sito supera i 4 GB: per copie così grandi usa gli strumenti del tuo hosting.')
    v.setUint32(0, 0x04034b50, true); v.setUint16(4, 20, true); v.setUint16(6, 0x800, true); v.setUint16(10, time, true); v.setUint16(12, day, true); v.setUint32(14, crc, true); v.setUint32(18, f.data.length, true); v.setUint32(22, f.data.length, true); v.setUint16(26, name.length, true); h.set(name, 30)
    const c = new Uint8Array(46 + name.length), w = new DataView(c.buffer); w.setUint32(0, 0x02014b50, true); w.setUint16(4, 20, true); w.setUint16(6, 20, true); c.set(h.subarray(6, 28), 8); w.setUint32(42, pos, true); c.set(name, 46); dir.push(c)
    pos += h.length + f.data.length; n++; yield h; yield f.data
  }
  const size = dir.reduce((s, d) => s + d.length, 0), e = new Uint8Array(22), v = new DataView(e.buffer); for (const d of dir) yield d
  v.setUint32(0, 0x06054b50, true); v.setUint16(8, n, true); v.setUint16(10, n, true); v.setUint32(12, size, true); v.setUint32(16, pos, true); yield e
}

/** Apre uno zip senza caricarlo tutto: ogni file si legge quando serve. */
export async function unzip(src: Blob): Promise<Map<string, { size: number; read(): Promise<Uint8Array<ArrayBuffer>> }>> {
  const bytes = async (a: number, b: number) => new Uint8Array(await src.slice(a, b).arrayBuffer()), bad = () => new Error('Questo file non è uno zip valido.')
  const from = Math.max(0, src.size - 66_000), end = await bytes(from, src.size); let i = end.length - 22; while (i >= 0 && !(end[i] === 0x50 && end[i + 1] === 0x4b && end[i + 2] === 5 && end[i + 3] === 6)) i--
  if (i < 0) throw bad()
  const e = new DataView(end.buffer, i), count = e.getUint16(10, true), size = e.getUint32(12, true), start = e.getUint32(16, true); if (start + size > src.size || size > 50e6) throw bad()
  const dir = await bytes(start, start + size), v = new DataView(dir.buffer), out = new Map<string, { size: number; read(): Promise<Uint8Array<ArrayBuffer>> }>()
  for (let p = 0, k = 0; k < count; k++) {
    if (p + 46 > dir.length || v.getUint32(p, true) !== 0x02014b50) throw bad()
    const how = v.getUint16(p + 10, true), crc = v.getUint32(p + 16, true), packed = v.getUint32(p + 20, true), full = v.getUint32(p + 24, true), nl = v.getUint16(p + 28, true), at = v.getUint32(p + 42, true), name = new TextDecoder().decode(dir.subarray(p + 46, p + 46 + nl))
    p += 46 + nl + v.getUint16(p + 30, true) + v.getUint16(p + 32, true)
    if (name.endsWith('/')) continue
    out.set(name, { size: full, read: async () => {
      const h = new DataView((await bytes(at, at + 30)).buffer); if (h.byteLength < 30 || h.getUint32(0, true) !== 0x04034b50) throw bad()
      const s = at + 30 + h.getUint16(26, true) + h.getUint16(28, true), part = src.slice(s, s + packed); let d: Uint8Array<ArrayBuffer>
      if (how === 0) d = new Uint8Array(await part.arrayBuffer())
      else if (how === 8) {
        // un file che si gonfia oltre la misura dichiarata è una trappola: ci si ferma lì
        const r = part.stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader(); d = new Uint8Array(full); let n = 0
        for (;;) { const { done, value } = await r.read(); if (done) break; if (n + value.length > full) throw bad(); d.set(value, n); n += value.length } if (n !== full) throw bad()
      } else throw new Error('Questo zip usa una compressione che non conosco.')
      if (d.length !== full || crc32(d) !== crc) throw new Error(`${name} è rovinato.`); return d
    } })
  }
  return out
}
