'use client'
import { useEffect, useState } from 'react'
import { usePathname } from 'next/navigation'
import type { Banner } from '../core/types.ts'
import { BannerView } from './Banner.tsx'
import { choice, choose, type Choice } from './consent.ts'

export interface Props { ga?: string; gtm?: string; ads?: string; pixel?: string; tiktok?: string; /** false = il consenso lo chiede già un altro servizio */ ask: boolean; /** cosa c'è da chiedere */ stats: boolean; marketing: boolean; others: boolean; banner?: Banner; text?: string; privacy: string; lang: string; event: string }
const GA_EVENT: Record<string, string> = { ViewContent: 'view_item', Lead: 'generate_lead', Contact: 'contact', CompleteRegistration: 'sign_up', Purchase: 'purchase' }
const w = () => window as any
const script = (src: string) => { if (document.querySelector(`script[src="${src}"]`)) return; const s = document.createElement('script'); s.async = true; s.src = src; document.head.append(s) }

/** Google Analytics è statistica; Tag Manager, Ads e i Pixel sono marketing: Tag Manager può contenere qualunque cosa. */
function start({ ga, gtm, ads, pixel, tiktok }: Partial<Props>) {
  const done = w().__cmsTrack ??= {}, first = (k: string, v?: string) => v && !done[k] ? (done[k] = true, v) : ''; ga = first('ga', ga); gtm = first('gtm', gtm); ads = first('ads', ads); pixel = first('pixel', pixel); tiktok = first('tiktok', tiktok)
  w().dataLayer ??= []; w().gtag ??= function () { w().dataLayer.push(arguments) }
  if (gtm) { w().dataLayer.push({ 'gtm.start': Date.now(), event: 'gtm.js' }); script(`https://www.googletagmanager.com/gtm.js?id=${gtm}`) }
  const tags = [ga, ads].filter(Boolean) as string[]
  if (tags.length) { w().gtag('js', new Date()); for (const t of tags) w().gtag('config', t); script(`https://www.googletagmanager.com/gtag/js?id=${tags[0]}`) }
  if (pixel) {
    if (!w().fbq) { const f: any = function (...a: unknown[]) { f.callMethod ? f.callMethod(...a) : f.queue.push(a) }; f.push = f; f.loaded = true; f.version = '2.0'; f.queue = []; w().fbq = f; w()._fbq ??= f }
    script('https://connect.facebook.net/en_US/fbevents.js'); w().fbq('init', pixel)
  }
  if (tiktok) {
    const q: any = w().ttq = w().ttq ?? []; w().TiktokAnalyticsObject = 'ttq'
    if (!q.methods) { q.methods = ['page', 'track', 'identify', 'ready']; for (const m of q.methods) q[m] = (...a: unknown[]) => q.push([m, ...a]); q._i = { [tiktok]: [] }; q._t = { [tiktok]: Date.now() }; q._o = { [tiktok]: {} } }
    script(`https://analytics.tiktok.com/i18n/pixel/events.js?sdkid=${tiktok}&lib=ttq`)
  }
}
/** Chiede il consenso e carica Google e i Pixel solo dopo il sì, ciascuno per la sua parte. Senza risposta, o con un no, dalla pagina non parte nessuna richiesta. */
export function Tracking(p: Props) {
  const path = usePathname(), [now, setNow] = useState<Choice | null>(null), [open, setOpen] = useState(false), [again, setAgain] = useState(false)
  useEffect(() => {
    const c = p.ask ? choice() : { stats: true, ads: true }; setNow(c); setOpen(p.ask && !c)
    // un link a #cookie, dovunque sia, riapre la scelta
    const click = (e: MouseEvent) => { if (p.ask && (e.target as Element).closest?.('a[href$="#cookie"]')) { e.preventDefault(); setAgain(true); setOpen(true) } }
    document.addEventListener('click', click); return () => document.removeEventListener('click', click)
  }, [p.ask])
  useEffect(() => {
    if (!now) return
    const ga = now.stats ? p.ga : '', mk = now.ads, had = w().__cmsTrack?.[ga ? 'ga' : 'ads']; start({ ga, ...(mk ? { gtm: p.gtm, ads: p.ads, pixel: p.pixel, tiktok: p.tiktok } : {}) })
    if (mk && p.pixel) { w().fbq('track', 'PageView'); if (p.event) w().fbq('track', p.event) }
    if (mk && p.tiktok) { w().ttq.page(); if (p.event) w().ttq.track(p.event === 'Lead' ? 'SubmitForm' : p.event === 'Purchase' ? 'CompletePayment' : p.event) }
    const tag = ga || (mk && p.ads)
    // la prima visita la conta già Google da sé
    if (tag && had) w().gtag('event', 'page_view', { page_path: path })
    if (p.event && tag) w().gtag('event', GA_EVENT[p.event]); if (p.event && mk && p.gtm) w().dataLayer.push({ event: GA_EVENT[p.event] })
  }, [now, path])
  const say = (c: Choice) => { const was = now; choose(c); setOpen(false); setNow(c); if (was && ((was.stats && !c.stats && p.ga) || (was.ads && !c.ads))) { forget(); location.reload() } }
  return open ? <BannerView b={p.banner} lang={p.lang} privacy={p.privacy} legacy={p.text} stats={p.stats} marketing={p.marketing} others={p.others} now={now} focus={again} onSay={say} /> : null
}
/** Chi ritira il consenso non si porta dietro i cookie già scritti da questo dominio. */
function forget() {
  const d = location.hostname.split('.').map((_, i, l) => l.slice(i).join('.')).filter(x => x.includes('.'))
  for (const c of document.cookie.split('; ')) { const n = c.split('=')[0]; if (/^(_ga|_gid|_gcl|_fbp|_fbc|_ttp|_tt_)/.test(n)) for (const x of ['', ...d.map(y => `; domain=.${y}`)]) document.cookie = `${n}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/${x}` }
}
