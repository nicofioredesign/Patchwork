/** Dove gira il sito e, su Cloudflare, i collegamenti a database e file. */
export type Hosting = 'cloudflare' | 'vercel' | 'netlify' | 'server' | 'locale'

export function hosting(): Hosting {
  // CMS_TARGET lo scrive withCms durante la build, se nel progetto c'è la configurazione di wrangler
  if (process.env.CMS_TARGET === 'cloudflare' && process.env.NODE_ENV === 'production') return 'cloudflare'
  if (process.env.VERCEL) return 'vercel'
  if (process.env.NETLIFY) return 'netlify'
  return process.env.NODE_ENV === 'production' ? 'server' : 'locale'
}
/** Chi sta davanti al sito, dalle intestazioni che aggiunge alla richiesta. */
export const rete = (req: Request) => { const h = req.headers; return h.has('cf-ray') ? 'Cloudflare' : h.has('x-vercel-id') ? 'Vercel' : h.has('x-nf-request-id') ? 'Netlify' : h.has('x-amz-cf-id') ? 'CloudFront' : h.has('fly-request-id') ? 'Fly.io' : '' }
export const building = () => process.env.NEXT_PHASE === 'phase-production-build'

/* Solo le parti di D1 e R2 che servono, così il kit non dipende dai tipi di Cloudflare. */
export interface D1Stmt { bind(...v: unknown[]): D1Stmt; first<T>(): Promise<T | null>; all<T>(): Promise<{ results: T[] }>; run(): Promise<{ meta: { changes: number } }> }
export interface D1 { prepare(sql: string): D1Stmt; batch(s: D1Stmt[]): Promise<unknown> }
export interface R2Obj { size: number; body: ReadableStream; httpMetadata?: { contentType?: string }; range?: { offset?: number; length?: number }; arrayBuffer(): Promise<ArrayBuffer> }
export interface R2Part { partNumber: number; etag: string }
export interface R2 {
  put(k: string, v: ArrayBufferView, o?: unknown): Promise<unknown>; get(k: string, o?: unknown): Promise<R2Obj | null>; head(k: string): Promise<R2Obj | null>; delete(k: string): Promise<void>
  createMultipartUpload(k: string, o?: unknown): Promise<{ uploadId: string }>
  resumeMultipartUpload(k: string, id: string): { uploadPart(n: number, v: ArrayBufferView): Promise<R2Part>; complete(p: R2Part[]): Promise<unknown>; abort(): Promise<void> }
}
export interface Bindings { CMS_DB: D1; CMS_FILES: R2 }

export async function bindings(): Promise<Bindings | null> {
  // OpenNext mette qui il contesto della richiesta
  const open = (globalThis as any)[Symbol.for('__cloudflare-context__')]?.env
  if (open?.CMS_DB && open?.CMS_FILES) return open
  if (hosting() !== 'cloudflare' || building()) return null
  try {
    // vinext e gli altri Worker
    const { env } = await import(/* webpackIgnore: true */ /* turbopackIgnore: true */ 'cloudflare:workers' as string)
    if (env?.CMS_DB && env?.CMS_FILES) return env
  } catch { /* non siamo in un Worker */ }
  return null
}
