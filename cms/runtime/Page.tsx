import type { Metadata } from 'next'
import { notFound, permanentRedirect } from 'next/navigation'
import { preconnect, preload } from 'react-dom'
import type { CmsDoc, CmsPage as PageT } from '../core/types.ts'
import { currentSchema, type Cms } from './define.ts'
import { pageCss, reachable } from '../core/css.ts'
import { firstFonts, fontLink } from '../core/fonts.ts'
import { fillText, itemUrl, matchItem, templateOf, type ItemRef } from '../core/collections.ts'
import { visitable } from '../core/pages.ts'
import { cleanSlug, resolveHref } from '../core/ops.ts'
import { asks } from '../core/track.ts'
import { Tracking } from './Consent.tsx'
import { Stats } from './Stats.tsx'
import { counting, sectionsOf } from '../core/stats.ts'
import { seoTitle } from '../core/audit.ts'
import { alternates, codeOf, localize, original, publicLangs, unready } from '../core/i18n.ts'
import { jsonLd, ldText } from '../core/visibility.ts'
import { getPublished } from '../server/published.ts'
import { ByLanguage } from './ByLanguage.tsx'
import { MotionRunner } from './Motion.tsx'
import { HIDE_ID, hiddenBefore, motionItems, type MotionItem } from './motion-engine.ts'
import { RenderNode } from './Render.tsx'
import { Segni } from './Segni.tsx'
import { vociVestite } from './segna.ts'

export const toSlug = (s?: string[] | string) => '/' + (Array.isArray(s) ? s.map(x => { try { return decodeURIComponent(x) } catch { return x } }).join('/') : (s ?? '').replace(/^\//, ''))

interface Found { doc: CmsDoc; page?: PageT; item?: ItemRef; moved?: string }
/** Prima la lingua (/en/…), poi le pagine, poi le voci delle collezioni. In manutenzione risponde sempre la stessa pagina. */
async function load(slug: string): Promise<Found> {
  const all = await getPublished(), doc = localize(all, codeOf(all, slug)), closed = doc.site.closed && doc.pages.find(p => p.utility === 'closed')
  if (closed) return { doc, page: closed }
  const page = doc.pages.find(p => p.slug === slug && visitable(p)); if (page) return { doc, page }
  const m = matchItem(doc, slug)
  return m ? { doc, page: m.page, item: { collection: m.collection, item: m.item }, moved: m.moved } : { doc }
}
export async function cmsStaticParams() {
  // su Cloudflare i contenuti veri stanno in D1, che durante la build non c'è: ogni pagina si genera alla prima visita e poi resta in cache
  if (process.env.CMS_TARGET === 'cloudflare') return []
  const all = await getPublished()
  return publicLangs(all).map(c => localize(all, c)).flatMap(doc => [...doc.pages.filter(visitable).map(p => p.slug), ...(doc.collections ?? []).filter(c => templateOf(doc, c.id)).flatMap(c => c.items.filter(i => !i.draft).map(i => itemUrl(doc, c, i)))]).map(s => ({ slug: s.split('/').filter(Boolean) }))
}
export async function cmsMetadata(slug: string): Promise<Metadata> {
  const { doc, page, item } = await load(slug)
  if (!page) { const p = doc.pages.find(x => x.utility === 'notfound'); return p ? { title: { absolute: seoTitle(doc, p) } } : {} }
  const fill = (t?: string) => t && item ? fillText(t, doc, item) : t, cover = item && page.seo.imageField ? item.item.values[page.seo.imageField]?.src : ''
  const title = item ? fill(page.seo.title) || doc.site.titleTemplate.replace('%s', item.item.name) : seoTitle(doc, page), description = fill(page.seo.description) || doc.site.description, image = cover || page.seo.image || doc.site.image, url = item ? itemUrl(doc, item.collection, item.item) : page.slug
  // le altre lingue si dichiarano solo quando sono tradotte davvero
  const id = item ? `${item.collection.id}/${item.item.id}` : page.id, src = original(doc), schema = currentSchema(), ready = (c: string) => !unready(src, c, schema).has(id), alt = page.kind === 'utility' && page.utility !== 'search' ? [] : alternates(doc, id).filter(a => ready(a.code)), hide = page.seo.noindex || !ready(doc.site.lang)
  return {
    // una chiave presente ma vuota cancellerebbe quella del layout: icone e verifiche del sito devono restare
    ...(/^https?:\/\//.test(doc.site.url) ? { metadataBase: new URL(doc.site.url) } : {}),
    title: { absolute: title }, description,
    alternates: { canonical: (!item && page.seo.canonical) || url, ...(alt.length > 1 && !hide ? { languages: { ...Object.fromEntries(alt.map(a => [a.code, a.path])), 'x-default': alt[0].path } } : {}) },
    ...(doc.site.track?.google || doc.site.track?.meta ? { verification: { ...(doc.site.track.google ? { google: doc.site.track.google } : {}), ...(doc.site.track.meta ? { other: { 'facebook-domain-verification': doc.site.track.meta } } : {}) } } : {}),
    ...(doc.site.favicon ? { icons: { icon: doc.site.favicon } } : {}),
    robots: hide ? { index: false, follow: true } : undefined,
    openGraph: { title, description, siteName: doc.site.name, locale: doc.site.lang, type: item ? 'article' : 'website', url, images: image ? [image] : undefined },
    twitter: { card: image ? 'summary_large_image' : 'summary' },
  }
}

/** La pagina pubblica: HTML dal server, JavaScript solo se servono animazioni o plugin. */
export async function CmsPage({ cms, slug }: { cms: Cms; slug: string }) {
  const { doc, page, item, moved } = await load(slug)
  if (moved) permanentRedirect(moved)
  if (!page) {
    const r = doc.redirects.find(x => x.from === cleanSlug(slug))
    if (r) permanentRedirect(r.to)
    notFound()
  }
  return <Body cms={cms} doc={doc} page={page} item={item} />
}
/** Per app/not-found.tsx: la pagina 404 fatta nello studio, con la risposta 404 vera. */
export async function CmsNotFound({ cms }: { cms: Cms }) {
  const all = await getPublished(), page = all.pages.find(p => p.utility === 'notfound'), show = (code: string) => { const d = localize(all, code); return <Body cms={cms} doc={d} page={d.pages.find(p => p.utility === 'notfound')!} /> }, l = publicLangs(all)
  return page ? l.length < 2 ? show('') : <ByLanguage main={show('')} others={Object.fromEntries(l.slice(1).map(c => [c, show(c)]))} /> : <main style={{ padding: '15vh 24px', textAlign: 'center' }}><h1>Pagina non trovata</h1><p><a href="/">Torna alla home</a></p></main>
}
function trackProps(doc: CmsDoc, page: PageT) {
  const { ga, gtm, ads, pixel, tiktok, consent, text, privacy } = doc.site.track ?? {}
  return { ga, gtm, ads, pixel, tiktok, ask: consent !== false, ...asks(doc)!, banner: doc.site.banner, text: original(doc) === doc ? text : '', privacy: privacy ? resolveHref(doc, privacy) : '', lang: doc.site.lang, event: page.seo.event || '' }
}
function Body({ cms, doc, page, item }: { cms: Cms; doc: CmsDoc; page: PageT; item?: ItemRef }) {
  const on = (id: string) => !!doc.plugins[id]?.on
  const st = doc.site.stats ?? {}
  const items: MotionItem[] = on('gsap') ? motionItems(reachable(doc, page.root)) : []
  const vestite = vociVestite(doc, cms.schema, page.root, item)
  const hide = hiddenBefore(items), ld = jsonLd(doc, cms.schema, page, item)
  for (const u of firstFonts(doc)) preload(u, { as: 'font', type: 'font/woff2', crossOrigin: 'anonymous' })
  if ((doc.fonts ?? []).some(f => !f.faces?.length)) preconnect('https://fonts.gstatic.com', { crossOrigin: 'anonymous' })
  return <>
    {(doc.fonts ?? []).filter(f => !f.faces?.length).map(f => <link key={f.id} rel="stylesheet" href={fontLink(f)} />)}
    <style dangerouslySetInnerHTML={{ __html: pageCss(doc, page.root) }} />
    {original(doc) !== doc && <script dangerouslySetInnerHTML={{ __html: `document.documentElement.lang=${JSON.stringify(doc.site.lang)}` }} />}
    {ld && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: ldText(ld) }} />}
    {hide.length > 0 && <script dangerouslySetInnerHTML={{ __html: `if(!matchMedia("(prefers-reduced-motion: reduce)").matches){var s=document.createElement("style");s.id="${HIDE_ID}";s.textContent="${hide.join(',')}{visibility:hidden}";document.head.appendChild(s);setTimeout(function(){s.remove()},3000)}` }} />}
    <RenderNode node={page.root} ctx={{ doc, cms, item, page: page.id }} />
    {vestite.length > 0 && <Segni voci={vestite} />}
    {items.length > 0 && <MotionRunner items={items} split={on('split')} />}
    {Object.entries(cms.effects).map(([id, Effect]) => on(id) ? <Effect key={id} {...doc.plugins[id].options} /> : null)}
    {asks(doc) && <Tracking {...trackProps(doc, page)} />}
    {(counting(st) || st.detail) && <Stats page={item ? `${item.collection.id}/${item.item.id}` : page.id} secs={sectionsOf(doc, cms.schema, page).map(x => x.id)} always={st.base === 'on'} detail={!!st.detail} />}
  </>
}
