import type { MediaSettings } from '../core/types.ts'

/** Tutto avviene nel browser di chi carica: niente servizi esterni, e il server non lavora. */
export interface Prepared { main: File; width?: number; height?: number; variants: { w: number; file: File }[]; poster?: File; fallback?: File; note?: string }
type Tell = (stage: string, pct?: number) => void
const stem = (n: string) => n.replace(/\.[^.]+$/, '')
const WIDTHS = [480, 960, 1600]

export async function prepare(f: File, s: MediaSettings, tell: Tell): Promise<Prepared> {
  if (/^image\/(jpeg|png|webp|bmp)$/.test(f.type) && s.webp) return image(f, s, tell)
  if (/heic|heif/i.test(f.type + f.name)) throw new Error('le foto HEIC non si leggono dal browser. Esportala in JPG.')
  if (/^video\//.test(f.type) || /\.(mp4|mov|m4v|webm|mkv)$/i.test(f.name)) return s.webm ? video(f, s, tell) : { main: f, variants: [] }
  return { main: f, variants: [] }
}

async function image(f: File, s: MediaSettings, tell: Tell): Promise<Prepared> {
  tell('Converto in WebP')
  let bmp: ImageBitmap
  try { bmp = await createImageBitmap(f) } catch { throw new Error('immagine illeggibile o danneggiata.') }
  const w = Math.min(bmp.width, s.maxWidth), h = Math.round(bmp.height * w / bmp.width)
  const out = async (tw: number) => new File([await webp(draw(bmp, tw, Math.round(bmp.height * tw / bmp.width)), s.quality)], `${stem(f.name)}.webp`, { type: 'image/webp' })
  // un WebP già a misura non si ricomprime: perderebbe qualità per niente
  const main = f.type === 'image/webp' && w === bmp.width ? f : await out(w)
  const variants = []
  for (const vw of WIDTHS) if (vw < w * 0.85) variants.push({ w: vw, file: await out(vw) })
  bmp.close()
  return { main, width: w, height: h, variants }
}
function draw(src: ImageBitmap | HTMLCanvasElement | OffscreenCanvas, w: number, h: number): HTMLCanvasElement {
  let cur: CanvasImageSource & { width: number; height: number } = src
  // si dimezza a passi: ridurre molto in un colpo solo lascia i bordi seghettati
  while (cur.width > w * 2) { const c = document.createElement('canvas'); c.width = Math.ceil(cur.width / 2); c.height = Math.ceil(cur.height / 2); const x = c.getContext('2d')!; x.imageSmoothingQuality = 'high'; x.drawImage(cur, 0, 0, c.width, c.height); cur = c }
  const c = document.createElement('canvas'); c.width = w; c.height = Math.max(1, h)
  const x = c.getContext('2d')!; x.imageSmoothingQuality = 'high'; x.drawImage(cur, 0, 0, c.width, c.height)
  return c
}
async function webp(c: HTMLCanvasElement, quality: number): Promise<Blob> {
  const b = (globalThis as any).__noWebp ? null : await new Promise<Blob | null>(r => c.toBlob(r, 'image/webp', quality / 100))
  if (b?.type === 'image/webp') return b
  // Safari non sa scrivere WebP: si usa il codificatore di Google in WebAssembly
  const { default: encode, init } = await import('@jsquash/webp/encode.js')
  await init({ locateFile: () => '/cms-studio/webp.wasm' })
  return new Blob([await encode(c.getContext('2d')!.getImageData(0, 0, c.width, c.height), { quality })], { type: 'image/webp' })
}

async function video(f: File, s: MediaSettings, tell: Tell): Promise<Prepared> {
  tell('Preparo il video')
  const M = await import('mediabunny')
  const input = new M.Input({ source: new M.BlobSource(f), formats: M.ALL_FORMATS })
  try {
    const t = await input.getPrimaryVideoTrack(); if (!t) throw new Error('non contiene una traccia video.')
    const nw = await t.getDisplayWidth(), nh = await t.getDisplayHeight(), k = Math.min(1, 1920 / Math.max(nw, nh)), even = (n: number) => Math.round(n * k / 2) * 2, width = even(nw), height = even(nh)
    let poster: File | undefined
    if (await t.canDecode()) {
      const first = await t.getFirstTimestamp(), c = (await new M.CanvasSink(t, { width, height, fit: 'fill' }).getCanvas(first + 0.05)) ?? (await new M.CanvasSink(t, { width, height, fit: 'fill' }).getCanvas(first))
      if (c) poster = new File([await webp(draw(c.canvas as HTMLCanvasElement, width, height), s.quality)], `${stem(f.name)}-copertina.webp`, { type: 'image/webp' })
    }
    const mp4 = (await input.getFormat()) === M.MP4 || /mp4/.test(f.type)
    const asIs = (note?: string): Prepared => ({ main: f, width, height, variants: [], poster, note })
    if (/webm/.test(f.type)) return asIs()
    if (!(await M.canEncodeVideo('vp9', { width, height }))) { if (mp4) return asIs('questo browser non crea WebM: caricato in MP4. Da Chrome la conversione parte da sola.'); throw new Error('questo browser non crea WebM. Riprova da Chrome.') }
    const target = new M.BufferTarget(), output = new M.Output({ format: new M.WebMOutputFormat(), target })
    const conv = await M.Conversion.init({ input, output, showWarnings: false, video: { codec: 'vp9', width, height, fit: 'fill', quality: M.QUALITY_MEDIUM, allowTransformationMetadata: false }, audio: { codec: 'opus', quality: M.QUALITY_MEDIUM }, tags: {} })
    if (!conv.isValid) { if (mp4) return asIs('formato non convertibile qui: caricato in MP4.'); throw new Error('formato non convertibile.') }
    conv.onProgress = p => tell('Converto in WebM', p)
    await conv.execute()
    const main = new File([target.buffer!], `${stem(f.name)}.webm`, { type: 'video/webm' })
    return { main, width, height, variants: [], poster, fallback: mp4 && s.keepMp4 ? f : undefined }
  } finally { input.dispose?.() }
}

/** Una copia piccola in JPEG per l'AI che scrive il testo alternativo: basta a capire la foto e costa poco. Vale anche per gli SVG. */
export async function vista(url: string, side = 768): Promise<string> {
  const im = new Image(); im.crossOrigin = 'anonymous'; im.src = url; await im.decode()
  const w0 = im.naturalWidth || side, h0 = im.naturalHeight || side, k = Math.min(1, side / Math.max(w0, h0)) * (/\.svg($|\?)/i.test(url) ? Math.max(1, side / Math.max(w0, h0)) : 1), w = Math.max(1, Math.round(w0 * k)), h = Math.max(1, Math.round(h0 * k))
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d', { willReadFrequently: true })!; x.imageSmoothingQuality = 'high'; x.drawImage(im, 0, 0, w, h)
  // il JPEG non ha trasparenza: un logo chiaro va su fondo scuro, altrimenti sparirebbe
  const d = x.getImageData(0, 0, w, h).data; let vuoti = 0, luce = 0, pieni = 0
  for (let i = 0; i < d.length; i += 16) if (d[i + 3] < 128) vuoti++; else { pieni++; luce += d[i] * .3 + d[i + 1] * .59 + d[i + 2] * .11 }
  x.globalCompositeOperation = 'destination-over'; x.fillStyle = vuoti && pieni && luce / pieni > 150 ? '#2b2b2b' : '#ffffff'; x.fillRect(0, 0, w, h)
  for (const q of [.8, .6, .4]) { const b = c.toDataURL('image/jpeg', q).split(',')[1]; if (b.length < 600_000) return b }
  throw new Error('immagine troppo grande.')
}
