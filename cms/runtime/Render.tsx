import { tr } from '../core/lingua.ts'
import { altOf } from '../core/images.ts'
import { blankEntry } from '../core/entries.ts'
import type { ReactNode } from 'react'
import type { CmsDoc, CmsNode, Field } from '../core/types.ts'
import type { Cms } from './define.ts'
import { resolveHref } from '../core/ops.ts'
import { boundProps, collectionOf, listItems, type ItemRef } from '../core/collections.ts'
import { alternates, langName } from '../core/i18n.ts'
import { contactHref, contactText, KINDS, SOCIAL } from '../core/contacts.ts'
import { searchIndex } from '../core/search.ts'
import { body } from './body.tsx'
import { plain } from '../core/rich.ts'
import { rich } from './rich.tsx'
import { SearchBox } from './Search.tsx'
import { Loop } from './Loop.tsx'
import { valori } from './valori.ts'

export interface Ctx { doc: CmsDoc; cms: Cms; edit?: boolean; /** voce della collezione mostrata qui */ item?: ItemRef; /** pagina mostrata, per il menu delle lingue */ page?: string; /** nel canvas si vedono anche le voci in bozza */ drafts?: boolean; instance?: { id: string; overrides: NonNullable<CmsNode['overrides']> }; stack?: string[] }

const linkAttrs = (doc: CmsDoc, l: any) => ({ href: resolveHref(doc, l?.href), ...(l?.newTab ? { target: '_blank' } : {}), ...(l?.newTab || l?.nofollow ? { rel: [l.newTab && 'noopener noreferrer', l.nofollow && 'nofollow'].filter(Boolean).join(' ') } : {}), ...(l?.download ? { download: true } : {}) })
/** Misure e versioni più piccole prese dalla libreria: il browser scarica solo quella che gli serve. */
export function imageAttrs(doc: CmsDoc, src: string, sizes?: string) {
  const a = doc.assets.find(x => x.url === src)
  return { width: a?.width, height: a?.height, ...(a?.variants?.length && a.width ? { srcSet: [...a.variants.map(v => `${v.url} ${v.w}w`), `${a.url} ${a.width}w`].join(', '), sizes: sizes || '100vw' } : {}) }
}

/** Per i componenti che riscrivono l'indirizzo, come next/image: style={{ objectPosition: image.focus }}. Gli altri non devono fare nulla. */
const focusOf = (doc: CmsDoc, src: string) => { const f = doc.assets.find(x => x.url === src)?.focus; return f ? { focus: `${f[0]}% ${f[1]}%` } : {} }

/** Prepara i valori per i componenti del sito: link e immagini diventano attributi, i testi formattati elementi. */
function resolve(doc: CmsDoc, v: any, f?: Field, edit?: boolean): any {
  if (f?.type === 'list' && Array.isArray(v)) return (edit ? v : v.filter(x => !blankEntry(x, f.fields))).map(x => resolveAll(doc, x, f.fields, edit))
  if (f && 'rich' in f && f.rich && typeof v === 'string') return rich(v, h => resolveHref(doc, h))
  if (Array.isArray(v)) return v.map(x => resolve(doc, x))
  if (v && typeof v === 'object') return typeof v.href === 'string' ? linkAttrs(doc, v) : typeof v.src === 'string' ? { ...v, alt: altOf(doc, v), ...imageAttrs(doc, v.src, v.sizes), ...focusOf(doc, v.src) } : Object.fromEntries(Object.entries(v).map(([k, x]) => [k, resolve(doc, x)]))
  return v
}
const resolveAll = (doc: CmsDoc, o: Record<string, any>, fields: Record<string, Field> = {}, edit?: boolean): Record<string, any> => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, resolve(doc, v, fields[k], edit)]))

/** Un video lontano non scarica nulla finché non ci si avvicina. React non conosce ancora l'attributo nei tipi. */
export const LAZY = { loading: 'lazy' } as object
/** Le classi del contenitore originale, così il CSS del sito continua a valere. */
const withCss = (base: string, css: unknown) => typeof css === 'string' && css ? `${css.replace(/[^\w\-:/[\].%#(),!@&>*+=\s]/g, '').replace(/\s+/g, ' ').trim()} ${base}` : base
const SKIP: Record<string, string> = { it: 'Vai al contenuto', en: 'Skip to content', fr: 'Aller au contenu', de: 'Zum Inhalt', es: 'Ir al contenido' }
/** Testata o piè di pagina? Lo dice il blocco (area) o il tag scelto nello studio, anche dentro un componente. */
function areaOf(ctx: Ctx, n: CmsNode, deep = 0): string | undefined {
  if (deep > 4) return
  const tag = n.type === 'component' ? '' : n.props.tag; if (tag === 'header' || tag === 'footer') return tag
  const c = n.type === 'component' ? ctx.doc.components.find(x => x.id === n.props.ref)?.root : n.children?.length === 1 ? n.children[0] : undefined
  return ctx.cms.schema.blocks.find(b => b.type === n.type)?.area ?? (c && areaOf(ctx, c, deep + 1))
}

export function RenderNode({ node, ctx }: { node: CmsNode; ctx: Ctx }): ReactNode {
  const { doc, cms, edit, instance } = ctx
  const own = instance?.overrides[node.id] ? { ...node.props, ...instance.overrides[node.id] } : node.props, def = cms.schema.blocks.find(b => b.type === node.type)
  const p = node.bind || node.lists ? { ...own, ...boundProps(doc, node, ctx.item, def?.fields, ctx.drafts) } : own
  // un testo aggiunto dallo studio parte dalle stesse classi che il codice del sito usa per quel livello
  const like = node.scale || (node.type === 'heading' ? `h${p.level ?? 2}` : node.type === 'text' ? 'p' : ''), native = like && doc.type?.find(t => t.id === like)?.css
  const base = [...(native ? [native.replace(/[^\w\-:/[\].%#(),!@&>*+=\s]/g, '')] : []), ...(node.classes ?? []).map(c => `k-${c}`), ...(node.scale ? [`t-${node.scale}`] : []), `n-${node.id}`].join(' ')
  const attrs: Record<string, any> = { ...node.attrs, className: base }
  if (edit) attrs[instance ? 'data-i' : 'data-n'] = node.id
  const kids = () => node.children?.map(c => <RenderNode key={c.id} node={c} ctx={ctx} />)
  const cls = (c: string) => ({ ...attrs, className: `${c} ${base}` })
  const r = (t: string) => rich(t, h => resolveHref(doc, h))

  // un testo svuotato non lascia un buco nella pagina; nel canvas resta cliccabile
  if (['heading', 'text', 'button', 'link'].includes(node.type) && !p.text) { if (!edit) return null; attrs['data-blank'] = def?.label }
  switch (node.type) {
    case 'section': case 'container': case 'row': case 'stack': case 'grid': {
      const Tag = (/^(div|section|header|footer|main|article|aside|nav|ul|li)$/.test(p.tag) ? p.tag : 'div') as 'div'
      const empty = edit && !instance && !node.children?.length
      if (Tag as string === 'main' && !edit) {
        const l = node.children ?? []; let a = 0, z = l.length; while (a < z && areaOf(ctx, l[a]) === 'header') a++; while (z > a && areaOf(ctx, l[z - 1]) === 'footer') z--
        // testata e piè di pagina fuori da <main>, che non disegna nulla di suo: l'impaginazione non cambia
        if (z - a < l.length) { const k = l.map(c => <RenderNode key={c.id} node={c} ctx={ctx} />); return <div {...attrs} className={withCss(base, p.css)} id={p.anchor || node.attrs?.id || undefined}>{a > 0 && <a className="c-skip" href="#contenuto">{SKIP[doc.site.lang.slice(0, 2)] ?? SKIP.en}</a>}{k.slice(0, a)}<main style={{ display: 'contents' }}><span id="contenuto" tabIndex={-1} className="c-here" />{k.slice(a, z)}</main>{k.slice(z)}</div> }
      }
      return <Tag {...attrs} className={withCss(base, p.css)} id={p.anchor || node.attrs?.id || undefined} data-empty={empty || undefined}>{kids()}</Tag>
    }
    case 'heading': {
      const Tag = `h${/^[1-6]$/.test(p.level) ? p.level : 2}` as 'h2'
      return <Tag {...cls('c-heading')}>{r(p.text)}</Tag>
    }
    case 'text': return <p {...cls('c-text')}>{r(p.text)}</p>
    case 'button': return <a {...cls('c-btn')} {...linkAttrs(doc, p.link)}>{p.text}</a>
    case 'link': return <a {...attrs} {...linkAttrs(doc, p.link)}>{p.text}</a>
    case 'linkbox': return <a {...attrs} {...linkAttrs(doc, p.link)} data-empty={(edit && !node.children?.length) || undefined}>{kids()}</a>
    case 'image': {
      if (!p.image?.src) return edit ? <div {...attrs} data-placeholder={tr('Immagine')} /> : null
      return <img {...cls('c-img')} src={p.image.src} alt={altOf(doc, p.image)} {...imageAttrs(doc, p.image.src, p.sizes || (p.priority ? '' : 'auto, 100vw'))} loading={p.priority ? 'eager' : 'lazy'} fetchPriority={p.priority ? 'high' : undefined} />
    }
    case 'video': {
      if (!p.src) return edit ? <div {...attrs} data-placeholder={tr('Video')} /> : null
      const a = doc.assets.find(x => x.url === p.src)
      const own = { poster: p.poster?.src || a?.poster, width: a?.width, height: a?.height }, src = <><source src={p.src} type={/\.webm($|\?)|^data:video\/webm/.test(p.src) ? 'video/webm' : 'video/mp4'} />{a?.fallback && <source src={a.fallback} type="video/mp4" />}</>
      if (p.autoplay && !p.controls && !edit) return <Loop {...cls('c-video')} {...own}>{src}</Loop>
      return <video {...cls('c-video')} {...own} {...LAZY} preload="metadata" playsInline controls={p.controls || !p.autoplay} {...(p.autoplay ? { autoPlay: true, muted: true, loop: true } : {})}>{src}</video>
    }
    case 'richtext': return <div {...cls('c-body')}>{body(p.text, h => resolveHref(doc, h), u => ({ ...imageAttrs(doc, u), alt: altOf(doc, { src: u }) }))}</div>
    case 'faq': return <div {...cls('c-faq')}>{(p.items ?? []).map((x: { q?: string; a?: string }, i: number) => !edit && !x.q ? null : <details key={i} open={edit || (i === 0 && p.open) || undefined}><summary><span data-field={`items.${i}.q`}>{plain(x.q ?? '')}</span></summary><div data-field={`items.${i}.a`}>{r(x.a ?? '')}</div></details>)}</div>
    case 'languages': {
      const l = alternates(doc, ctx.item ? `${ctx.item.collection.id}/${ctx.item.item.id}` : ctx.page ?? '', ctx.drafts), now = doc.site.lang
      if (!l.length) return edit ? <span {...attrs} data-placeholder={tr('Lingue: aggiungine una')} /> : null
      return <ul {...cls('c-lang')}>{l.map(a => <li key={a.code}><a href={a.path} hrefLang={a.code} lang={a.code} aria-current={a.code === now || undefined} aria-label={langName(a.code, a.code)}>{p.short ? a.code.slice(0, 2).toUpperCase() : langName(a.code, a.code)}</a></li>)}</ul>
    }
    case 'contacts': {
      const l = (doc.contacts ?? []).filter(c => contactHref(c) && (!p.show || (p.show === 'social') === SOCIAL.includes(c.kind)))
      if (!l.length) return edit ? <span {...attrs} data-placeholder={tr('Contatti: aggiungili dal pannello Contatti')} /> : null
      return <ul {...cls('c-contacts')}>{l.map(c => { const web = /^https?:/.test(contactHref(c)); return <li key={c.id}><a href={contactHref(c)} {...(web ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>{p.names ? c.label || KINDS[c.kind].label : contactText(c)}</a></li> })}</ul>
    }
    case 'search': return <div {...cls('c-search')}><SearchBox index={edit ? [] : searchIndex(doc)} placeholder={p.placeholder} empty={p.empty} /></div>
    case 'collection-list': {
      const c = collectionOf(doc, p.collection), l = c ? listItems(c, p, ctx.item?.collection === c ? ctx.item.item.id : undefined, ctx.drafts) : []
      if (!l.length || !node.children?.length) return edit ? <div {...attrs} data-empty={!node.children?.length || undefined} data-placeholder={node.children?.length ? (c ? tr(`${c.name}: ancora nessuna voce`) : tr('Scegli una collezione')) : undefined}>{!node.children?.length ? null : undefined}</div> : null
      // nel canvas si modifica la prima voce: le altre la seguono
      return <div {...attrs}>{l.map((item, i) => <div key={item.id} className="c-item" data-item={edit ? `${c!.id}/${item.id}` : undefined}>{node.children!.map(k => <RenderNode key={k.id} node={k} ctx={{ ...ctx, edit: edit && !i, item: { collection: c!, item } }} />)}</div>)}</div>
    }
    case 'divider': return <hr {...cls('c-hr')} />
    case 'embed':
      if (edit) return <div {...attrs} data-placeholder={tr(p.embed ? 'Codice: visibile in anteprima' : 'Codice')} />
      return <div {...attrs} dangerouslySetInnerHTML={{ __html: p.embed ?? '' }} />
    case 'component': {
      const c = doc.components.find(x => x.id === p.ref)
      if (!c || ctx.stack?.includes(c.id)) return edit ? <div {...attrs} data-placeholder={tr('Componente mancante')} /> : null
      return <div {...attrs}><RenderNode node={c.root} ctx={{ ...ctx, stack: [...(ctx.stack ?? []), c.id], instance: { id: node.id, overrides: node.overrides ?? {} } }} /></div>
    }
  }
  const C = cms.components[node.type]
  if (!C || (def?.plugin && !doc.plugins[def.plugin]?.on)) return edit ? <div {...attrs} data-placeholder={tr(C ? `${def!.label}: plugin spento` : `Blocco "${node.type}" non trovato nel codice`)} /> : null
  if (def?.area === 'shell') return null
  if (def?.intero) return <div {...attrs}><C v={valori(doc, cms.schema, node, ctx.item, ctx.drafts)} edit={edit} /></div>
  return <div {...attrs}><C {...resolveAll(doc, { ...def?.defaults, ...p }, def?.fields, edit)} /></div>
}
