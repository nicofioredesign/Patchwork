'use client'
import { useEffect, useState } from 'react'
import { usePathname } from 'next/navigation'

interface Props { ga?: string; gtm?: string; ads?: string; pixel?: string; tiktok?: string; /** chiede il consenso prima di caricare qualunque cosa */ ask: boolean; text?: string; privacy: string; lang: string; event: string }
const KEY = 'cms-consenso', HALF_YEAR = 180 * 864e5
const WORDS: Record<string, [text: string, yes: string, no: string, more: string]> = {
  it: ['Usiamo cookie di statistica e marketing, anche di terze parti, solo se accetti. Puoi cambiare idea quando vuoi.', 'Accetta', 'Rifiuta', 'Informativa'],
  en: ['We use analytics and marketing cookies, including third-party ones, only if you accept. You can change your mind at any time.', 'Accept', 'Decline', 'Privacy policy'],
  fr: ["Nous utilisons des cookies de mesure et de marketing, y compris de tiers, uniquement si vous acceptez. Vous pouvez changer d'avis à tout moment.", 'Accepter', 'Refuser', 'Confidentialité'],
  de: ['Wir verwenden Statistik- und Marketing-Cookies, auch von Dritten, nur mit Ihrer Zustimmung. Sie können Ihre Wahl jederzeit ändern.', 'Annehmen', 'Ablehnen', 'Datenschutz'],
  es: ['Usamos cookies de estadística y marketing, también de terceros, solo si aceptas. Puedes cambiar de opinión cuando quieras.', 'Aceptar', 'Rechazar', 'Privacidad'],
}
const GA_EVENT: Record<string, string> = { ViewContent: 'view_item', Lead: 'generate_lead', Contact: 'contact', CompleteRegistration: 'sign_up', Purchase: 'purchase' }
const w = () => window as any
const script = (src: string) => { if (document.querySelector(`script[src="${src}"]`)) return; const s = document.createElement('script'); s.async = true; s.src = src; document.head.append(s) }

function start({ ga, gtm, ads, pixel, tiktok }: Props) {
  if (w().__cmsTrack) return; w().__cmsTrack = true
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
const read = () => { try { const v = JSON.parse(localStorage.getItem(KEY) ?? 'null'); return v && Date.now() - v.at < HALF_YEAR ? v.yes as boolean : null } catch { return null } }

/** Carica Google e i Pixel solo dopo il sì. Senza risposta, o con un no, dalla pagina non parte nessuna richiesta. */
export function Tracking(p: Props) {
  const path = usePathname(), [yes, setYes] = useState<boolean | null>(null), [open, setOpen] = useState(false)
  useEffect(() => {
    const now = p.ask ? read() : true; setYes(now); setOpen(now === null)
    // un link a #cookie, dovunque sia, riapre la scelta
    const again = (e: MouseEvent) => { if (p.ask && (e.target as Element).closest?.('a[href$="#cookie"]')) { e.preventDefault(); setOpen(true) } }
    document.addEventListener('click', again); return () => document.removeEventListener('click', again)
  }, [p.ask])
  useEffect(() => {
    if (!yes) return
    const first = !w().__cmsTrack; start(p)
    if (p.pixel) { w().fbq('track', 'PageView'); if (p.event) w().fbq('track', p.event) }
    if (p.tiktok) { w().ttq.page(); if (p.event) w().ttq.track(p.event === 'Lead' ? 'SubmitForm' : p.event === 'Purchase' ? 'CompletePayment' : p.event) }
    // la prima visita la conta già Google da sé
    if ((p.ga || p.ads) && !first) w().gtag('event', 'page_view', { page_path: path })
    if (p.event && (p.ga || p.ads)) w().gtag('event', GA_EVENT[p.event]); if (p.event && p.gtm) w().dataLayer.push({ event: GA_EVENT[p.event] })
  }, [yes, path])
  const say = (v: boolean) => { try { localStorage.setItem(KEY, JSON.stringify({ yes: v, at: Date.now() })) } catch { /* vale per questa pagina */ } setOpen(false); const was = yes; setYes(v); if (was && !v) { forget(); location.reload() } }
  if (!open) return null
  const t = WORDS[p.lang.slice(0, 2)] ?? WORDS.en, btn = { font: 'inherit', fontWeight: 600, padding: '10px 18px', borderRadius: 8, border: '1px solid #1a1a1a', background: '#fff', color: '#1a1a1a', cursor: 'pointer', flex: '1 1 120px' } as const
  return <div role="region" aria-label="Cookie" style={{ position: 'fixed', zIndex: 2147483000, left: 16, right: 16, bottom: 16, maxWidth: 460, padding: 18, borderRadius: 12, background: '#fff', color: '#1a1a1a', border: '1px solid #0002', boxShadow: '0 12px 40px #0003', fontSize: 15, lineHeight: 1.45 }}>
    <p style={{ margin: '0 0 14px', color: 'inherit', font: 'inherit' }}>{p.text || t[0]}{p.privacy && <> <a href={p.privacy} style={{ color: 'inherit', textDecoration: 'underline' }}>{t[3]}</a></>}</p>
    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}><button type="button" style={btn} onClick={() => say(false)}>{t[2]}</button><button type="button" style={btn} onClick={() => say(true)}>{t[1]}</button></div>
  </div>
}
/** Chi ritira il consenso non si porta dietro i cookie già scritti da questo dominio. */
function forget() {
  const d = location.hostname.split('.').map((_, i, l) => l.slice(i).join('.')).filter(x => x.includes('.'))
  for (const c of document.cookie.split('; ')) { const n = c.split('=')[0]; if (/^(_ga|_gid|_gcl|_fbp|_fbc|_ttp|_tt_)/.test(n)) for (const x of ['', ...d.map(y => `; domain=.${y}`)]) document.cookie = `${n}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/${x}` }
}
