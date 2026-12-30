import { existsSync, readFileSync } from 'node:fs'
import { Server } from 'node:http'
import type { NextConfig } from 'next'

/** Vale solo con npm run dev: quando i contenuti stanno altrove, il tondo resta spento. */
function badge(): boolean { for (const f of ['content/draft.json', 'content/site.json']) try { return JSON.parse(readFileSync(f, 'utf8')).site?.devBadge === true } catch { /* il prossimo */ } return false }
/** Avvolge la configurazione di Next: sottodominio dello studio e intestazioni di sicurezza.
 *  Usa solo rewrites e headers, senza middleware, così funziona anche su Cloudflare. CMS_HOST va impostata anche durante la build. */
export function withCms(config: NextConfig = {}): NextConfig {
  const host = process.env.CMS_HOST, hosts = [host, process.env.CMS_GUEST_HOST].filter(h => !!h).map(h => h!.replace(/:\d+$/, '').replace(/\./g, '\\.'))
  const on = host ? [{ type: 'host' as const, value: hosts.length > 1 ? `(?:${hosts.join('|')})` : hosts[0] }] : undefined
  // in sviluppo Next tiene per buono l'indirizzo scritto da chi chiama: toglierlo gli fa mettere quello vero, e lo studio senza password resta solo su questo computer
  if (process.env.NODE_ENV !== 'production' && !(globalThis as any).__cmsLocal) {
    (globalThis as any).__cmsLocal = true
    const emit = Server.prototype.emit
    Server.prototype.emit = function (this: Server, e: any, ...a: any[]) { if ((e === 'request' || e === 'upgrade') && a[0]?.headers) delete a[0].headers['x-forwarded-for']; return (emit as any).call(this, e, ...a) } as typeof emit
  }
  const cloudflare = ['wrangler.jsonc', 'wrangler.json', 'wrangler.toml'].some(f => existsSync(f))
  return {
    poweredByHeader: false,
    // il tondo di Next in basso a sinistra copre il sito e il canvas. Gli errori si vedono comunque; si riaccende da Impostazioni, Sito
    ...(badge() ? {} : { devIndicators: false as const }),
    ...config,
    env: { ...config.env, CMS_TARGET: cloudflare ? 'cloudflare' : '' },
    ...(host?.includes('.localhost') ? { allowedDevOrigins: [...(config.allowedDevOrigins ?? []), host.split(':')[0]] } : {}),
    async rewrites() {
      const r = await config.rewrites?.() ?? [], a = Array.isArray(r) ? { beforeFiles: [], afterFiles: r, fallback: [] } : { beforeFiles: r.beforeFiles ?? [], afterFiles: r.afterFiles ?? [], fallback: r.fallback ?? [] }
      // come ChatGPT, Claude e gli altri assistenti scoprono da dove si entra
      const ai = ['protected-resource', 'authorization-server'].map(x => ({ source: `/.well-known/oauth-${x}/:p*`, ...(on ? { has: on } : {}), destination: `/api/cms/oauth/${x === 'protected-resource' ? 'risorsa' : 'server'}` }))
      return { ...a, beforeFiles: [...ai, ...(on ? [{ source: '/', has: on, destination: '/studio' }] : []), ...a.beforeFiles] }
    },
    async redirects() {
      const r = await config.redirects?.() ?? []
      // sul sottodominio esiste solo lo studio: le pagine del sito restano sul dominio pubblico
      return on ? [{ source: '/:path((?!\\.well-known/oauth-|studio|cms-preview|cms-studio|api/cms|uploads|_next|__next|favicon).+)', has: on, destination: '/', permanent: false }, ...r] : r
    },
    async headers() {
      const common = [{ key: 'X-Content-Type-Options', value: 'nosniff' }, { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' }, { key: 'X-Frame-Options', value: 'SAMEORIGIN' }, { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' }]
      if (process.env.NODE_ENV === 'production') common.push({ key: 'Strict-Transport-Security', value: 'max-age=31536000' })
      const safe = [{ key: 'Content-Security-Policy', value: "object-src 'none'; base-uri 'self'; frame-ancestors 'self'" }]
      return [
        { source: '/:path*', headers: common },
        // sulle pagine del sito solo le regole che non toccano script, video e incorporati; lo studio ha le sue, più strette
        { source: '/', ...(on ? { missing: on } : {}), headers: safe }, { source: '/:path((?!(?:studio|cms-preview|uploads|api)(?:/|$)).+)', headers: safe },
        // il canvas mostra i contenuti del sito sullo stesso indirizzo dello studio: qui il codice scritto dentro l'HTML (onerror=…) non parte
        { source: '/cms-preview', headers: [{ key: 'Content-Security-Policy', value: "script-src-attr 'none'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'self'" }] },
        // un SVG aperto da solo non può eseguire nulla
        { source: '/uploads/:file*', headers: [{ key: 'Content-Security-Policy', value: "default-src 'none'; style-src 'unsafe-inline'; img-src data:; media-src 'self'; sandbox" }] },
        ...(on ? [{ source: '/:path*', has: on, headers: [{ key: 'X-Robots-Tag', value: 'noindex, nofollow' }] }] : []),
        ...(await config.headers?.() ?? []),
      ]
    },
  }
}
