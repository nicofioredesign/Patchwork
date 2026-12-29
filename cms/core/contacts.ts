import type { CmsDoc, Contact } from './types.ts'

export type Kind = Contact['kind']
/** hint = esempio da scrivere; host = come riconoscere un link già nel sito; at = indirizzo a cui manca solo il nome del profilo. */
export const KINDS: Record<Kind, { label: string; hint: string; host?: RegExp; at?: string }> = {
  phone: { label: 'Telefono', hint: '+39 0883 123456' }, email: { label: 'Email', hint: 'nome@dominio.it' },
  whatsapp: { label: 'WhatsApp', hint: '+39 333 1234567', host: /^(www\.)?(wa\.me|api\.whatsapp\.com)$/ }, address: { label: 'Indirizzo', hint: 'Via Roma 1, 76123 Andria', host: /^(maps\.app\.goo\.gl|goo\.gl|maps\.google\.[a-z.]+)$/ },
  instagram: { label: 'Instagram', hint: '@nome', host: /(^|\.)instagram\.com$/, at: 'https://www.instagram.com/' }, facebook: { label: 'Facebook', hint: 'nome della pagina', host: /(^|\.)(facebook\.com|fb\.com)$/, at: 'https://www.facebook.com/' },
  linkedin: { label: 'LinkedIn', hint: 'https://linkedin.com/in/…', host: /(^|\.)linkedin\.com$/, at: 'https://www.linkedin.com/in/' }, tiktok: { label: 'TikTok', hint: '@nome', host: /(^|\.)tiktok\.com$/, at: 'https://www.tiktok.com/@' },
  youtube: { label: 'YouTube', hint: '@nome', host: /(^|\.)(youtube\.com|youtu\.be)$/, at: 'https://www.youtube.com/@' }, behance: { label: 'Behance', hint: 'nome', host: /(^|\.)behance\.net$/, at: 'https://www.behance.net/' },
  x: { label: 'X', hint: '@nome', host: /^(www\.)?(x|twitter)\.com$/, at: 'https://x.com/' }, link: { label: 'Altro link', hint: 'https://' },
}
export const SOCIAL: Kind[] = ['instagram', 'facebook', 'linkedin', 'tiktok', 'youtube', 'behance', 'x']
const digits = (v: string) => (v.trim().startsWith('+') || v.trim().startsWith('00') ? '+' : '') + v.replace(/^\s*00/, '').replace(/\D/g, '')
/** Dove porta. '' se il valore non basta per farne un link. */
export function contactHref(c: Contact): string {
  const v = c.value.trim(), url = /^https?:\/\/[^\s"<>]+$/i.test(v) ? v : ''
  if (c.kind === 'phone') return digits(v).length > 3 ? `tel:${digits(v)}` : ''
  if (c.kind === 'email') return /^[^\s@/<>"]+@[^\s@/<>"]+\.[a-z]{2,}$/i.test(v) ? `mailto:${v}` : ''
  if (c.kind === 'whatsapp') return url || (digits(v).length > 5 ? `https://wa.me/${digits(v).replace('+', '')}` : '')
  if (c.kind === 'address') return url || (v ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(v)}` : '')
  const at = KINDS[c.kind].at; if (url || !at) return url
  const bare = v.replace(/^@/, ''); if (/^[\w-]+(\.[\w-]+)*\.[a-z]{2,}\/\S+$/i.test(v)) return `https://${v}`
  return /^[\w.-]{1,80}$/.test(bare) ? at + bare : ''
}
/** Cosa si legge nella pagina: il numero, l'indirizzo, oppure il nome per i social. */
export const contactText = (c: Contact) => ['phone', 'email', 'whatsapp', 'address'].includes(c.kind) && !/^https?:/.test(c.value) ? c.value : c.label || KINDS[c.kind].label
export const contactOf = (doc: CmsDoc, href: string) => href.startsWith('contact:') ? doc.contacts?.find(c => c.id === href.slice(8)) : undefined

/** Un link già nel sito, letto come contatto. */
export function readContact(href: string): Pick<Contact, 'kind' | 'value'> | null {
  if (/^tel:/i.test(href)) { const v = decode(href.slice(4)); return digits(v).length > 3 ? { kind: 'phone', value: v } : null }
  if (/^mailto:/i.test(href)) { const v = decode(href.slice(7).split('?')[0]); return v.includes('@') && !href.includes('?') ? { kind: 'email', value: v } : null }
  let u: URL; try { u = new URL(href) } catch { return null }
  if (!/^https?:$/.test(u.protocol)) return null
  if (KINDS.whatsapp.host!.test(u.hostname)) { const n = u.pathname.replace(/\D/g, '') || (u.searchParams.get('phone') ?? '').replace(/\D/g, ''); return n && !u.searchParams.get('text') ? { kind: 'whatsapp', value: `+${n}` } : null }
  if (KINDS.address.host!.test(u.hostname) || (/(^|\.)google\.[a-z.]+$/.test(u.hostname) && u.pathname.startsWith('/maps'))) return { kind: 'address', value: href }
  // un post, un video o un pulsante "condividi" non è un profilo
  const parts = u.pathname.split('/').filter(Boolean); if (!parts.length || parts.length > 2 || /^(p|reel|reels|watch|status|share|sharer|sharer\.php|intent|shareArticle|gallery|explore|hashtag)$/i.test(parts[0]) || u.hostname.endsWith('youtu.be')) return null
  if (parts.length === 2 && !/^(in|company|school|channel|c|user|people|pages)$/i.test(parts[0])) return null
  const kind = SOCIAL.find(k => KINDS[k].host!.test(u.hostname)); return kind ? { kind, value: href } : null
}
const decode = (s: string) => { try { return decodeURIComponent(s) } catch { return s } }
export const sameContact = (a: Pick<Contact, 'kind' | 'value'>, b: Pick<Contact, 'kind' | 'value'>) => a.kind === b.kind && norm(a) === norm(b)
const norm = (c: Pick<Contact, 'kind' | 'value'>) => contactHref({ id: '', ...c }).toLowerCase().replace(/^https?:\/\/(www\.|it\.)?/, '').replace(/^tel:(\+39)?/, 'tel:').replace(/\/$/, '')
/** I contatti che il sito ha già nei link ma non ancora nell'elenco. */
export function strayContacts(doc: CmsDoc, links: { href: string; label: string }[]): { contact: Omit<Contact, 'id'>; hrefs: string[] }[] {
  const out: { contact: Omit<Contact, 'id'>; hrefs: string[] }[] = []
  for (const l of links) {
    const c = readContact(l.href); if (!c) continue
    // "+39 0883 123456" scritto nella pagina è più leggibile del numero attaccato dentro il link
    const seen = c.kind === 'phone' && digits(l.label).replace(/^\+39/, '') === digits(c.value).replace(/^\+39/, '') ? { ...c, value: l.label.trim() } : c, old = out.find(x => sameContact(x.contact, c))
    if (old) { if (!old.hrefs.includes(l.href)) old.hrefs.push(l.href); if (seen !== c) old.contact.value = seen.value } else out.push({ contact: seen, hrefs: [l.href] })
  }
  return out
}
/** Chi siete, completato con l'elenco dei contatti: si scrivono una volta sola. */
export function entityOf(doc: CmsDoc) {
  const e = doc.site.entity ?? {}, l = doc.contacts ?? [], first = (k: Kind) => l.find(c => c.kind === k && contactHref(c))?.value, soc = l.filter(c => SOCIAL.includes(c.kind)).map(contactHref).filter(Boolean)
  return { ...e, email: e.email || first('email'), phone: e.phone || first('phone'), sameAs: [...new Set([...(e.sameAs ?? []), ...soc])] }
}
