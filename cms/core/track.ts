import type { CmsDoc, Track } from './types.ts'

type Id = 'google' | 'meta' | 'ga' | 'gtm' | 'ads' | 'pixel' | 'tiktok'
/** Ogni codice ha una forma precisa: qualunque altra cosa non entra nella pagina. */
export const IDS: { key: Id; name: string; ok: RegExp; /** come trovarlo in un pezzo di codice incollato */ find: RegExp; hint: string; where: string }[] = [
  { key: 'google', name: 'Google Search Console', ok: /^[\w-]{20,100}$/, find: /google-site-verification["'\s]*(?:content=|[=:])["'\s]*([\w-]{20,100})/i, hint: 'Incolla il tag HTML di verifica', where: 'https://search.google.com/search-console/welcome' },
  { key: 'ga', name: 'Google Analytics', ok: /^G-[A-Z0-9]{4,20}$/, find: /\b(G-[A-Z0-9]{4,20})\b/, hint: 'G-XXXXXXXXXX', where: 'https://analytics.google.com/' },
  { key: 'gtm', name: 'Google Tag Manager', ok: /^GTM-[A-Z0-9]{4,12}$/, find: /\b(GTM-[A-Z0-9]{4,12})\b/, hint: 'GTM-XXXXXXX', where: 'https://tagmanager.google.com/' },
  { key: 'ads', name: 'Google Ads', ok: /^AW-\d{6,14}$/, find: /\b(AW-\d{6,14})\b/, hint: 'AW-123456789', where: 'https://ads.google.com/' },
  { key: 'pixel', name: 'Pixel di Meta', ok: /^\d{10,20}$/, find: /fbq\(\s*['"]init['"]\s*,\s*['"](\d{10,20})['"]|facebook\.com\/tr\?id=(\d{10,20})/, hint: 'Solo numeri, o tutto il codice', where: 'https://business.facebook.com/events_manager2' },
  { key: 'meta', name: 'Dominio verificato da Meta', ok: /^[a-z0-9]{20,60}$/, find: /facebook-domain-verification["'\s]*(?:content=|[=:])["'\s]*([a-z0-9]{20,60})/i, hint: 'Incolla il tag di verifica', where: 'https://business.facebook.com/settings/owned-domains' },
  { key: 'tiktok', name: 'Pixel di TikTok', ok: /^[A-Z0-9]{15,30}$/, find: /ttq\.load\(\s*['"]([A-Z0-9]{15,30})['"]/, hint: 'Codice, o tutto lo script', where: 'https://ads.tiktok.com/i18n/events_manager' },
]
/** Si può incollare il codice da solo oppure tutto lo script che dà Google o Meta: qui resta solo l'id. null = non riconosciuto. */
export function readId(key: Id, text: string): string | null {
  const d = IDS.find(x => x.key === key)!, t = text.trim(); if (!t) return ''
  if (d.ok.test(t)) return t
  const m = t.match(d.find), v = m?.slice(1).find(Boolean); return v && d.ok.test(v) ? v : null
}
/** Ciò che traccia le persone. Le verifiche del dominio no: quelle non chiedono consenso. */
export const tracks = (t?: Track) => !!t && !!(t.ga || t.gtm || t.ads || t.pixel || t.tiktok)
/** Cosa c'è da chiedere a chi visita: niente, e il banner non esiste. */
export function asks(doc: CmsDoc): { stats: boolean; marketing: boolean; others: boolean } | null {
  const t = doc.site.track ?? {}, s = doc.site.stats ?? {}, marketing = !!(t.gtm || t.ads || t.pixel || t.tiktok), stats = !!(t.ga || s.detail || s.base === 'consent'); return stats || marketing ? { stats, marketing, others: !!t.ga || marketing } : null
}
export const badTrack = (t: Track): string | null => {
  for (const [k, v] of Object.entries(t)) {
    if (v === undefined || v === null || v === '') continue
    const d = IDS.find(x => x.key === k); if (d) { if (typeof v !== 'string' || !d.ok.test(v)) return `${d.name}: codice non valido.`; continue }
    if (k === 'consent' ? typeof v !== 'boolean' : k === 'text' ? typeof v !== 'string' || v.length > 600 : k === 'privacy' ? typeof v !== 'string' || !/^(page:[\w-]+|\/(?!\/)[^\s"<>]*|https:\/\/[^\s"<>]+)$/.test(v) : true) return 'Google e Pixel: impostazioni non valide.'
  }
  return null
}
/** Chi ha accettato deve poter cambiare idea: serve un link a #cookie, di solito nel piè di pagina. */
export const canChange = (doc: CmsDoc) => JSON.stringify([doc.pages, doc.components]).includes('"href":"#cookie"')
