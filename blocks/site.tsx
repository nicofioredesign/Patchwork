'use client'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useEditing } from '../cms/runtime/editing.tsx'

type A = { href: string; target?: string; rel?: string }
type Img = { src: string; alt?: string; srcSet?: string }
type Text = ReactNode
type L = { label: string; link: A }

export function SiteNav({ brand, home, links }: { brand: string; home: A; links: L[] }) {
  const [open, setOpen] = useState(false)
  return <header className="nav">
    <a className="nav-brand" {...home} data-field="brand">{brand}</a>
    <button className="nav-toggle" aria-expanded={open} aria-controls="menu" onClick={() => setOpen(!open)}>{open ? 'Chiudi' : 'Menu'}</button>
    <nav id="menu" data-open={open || undefined}>{links.map((l, i) => <a key={i} {...l.link} data-field={`links.${i}.label`}>{l.label}</a>)}</nav>
  </header>
}

export function LampHero({ title, text, cta, link, image }: { title: Text; text: Text; cta: string; link: A; image: Img }) {
  const ref = useRef<HTMLElement>(null), editing = useEditing()
  // animazione scritta a mano in GSAP: il CMS non la tocca, la ferma soltanto mentre modifichi
  useEffect(() => {
    if (editing || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    let off = () => {}, dead = false
    import('gsap').then(({ gsap }) => {
      if (dead) return
      const c = gsap.context(() => {
        gsap.timeline({ defaults: { ease: 'power4.out' } })
          .from('.hero-img', { yPercent: 14, opacity: 0, duration: 1.4 })
          .from('.hero-copy > *', { y: 40, opacity: 0, duration: 1, stagger: 0.1 }, 0.25)
      }, ref)
      off = () => c.revert()
    })
    return () => { dead = true; off() }
  }, [editing])
  return <section className="hero" ref={ref}>
    <div className="hero-copy">
      <h1 data-field="title">{title}</h1>
      <p data-field="text">{text}</p>
      <a className="pill" {...link} data-field="cta">{cta}</a>
    </div>
    {image.src && <img className="hero-img" src={image.src} alt={image.alt ?? ''} srcSet={image.srcSet} sizes="(max-width: 599px) 100vw, 50vw" width={900} height={1000} fetchPriority="high" />}
  </section>
}

export function ProductList({ title, items }: { title: Text; items: { name: string; note: Text; price: string; image: Img; link: A }[] }) {
  return <section className="products" id="lampade">
    <h2 data-field="title">{title}</h2>
    <ul>{items.map((p, i) => <li key={i}><a {...p.link}>
      {p.image?.src ? <img src={p.image.src} alt={p.image.alt ?? ''} srcSet={p.image.srcSet} sizes="(max-width: 599px) 100vw, 33vw" width={600} height={720} loading="lazy" data-field={`items.${i}.image`} /> : <span className="ph" data-field={`items.${i}.image`} />}
      <strong data-field={`items.${i}.name`}>{p.name}</strong><span data-field={`items.${i}.price`}>{p.price}</span><em data-field={`items.${i}.note`}>{p.note}</em>
    </a></li>)}</ul>
  </section>
}

export function SiteFooter({ text, note, links }: { text: Text; note: string; links: L[] }) {
  return <footer className="foot">
    <p data-field="text">{text}</p>
    <nav aria-label="Piè di pagina">{links.map((l, i) => <a key={i} {...l.link} data-field={`links.${i}.label`}>{l.label}</a>)}</nav>
    <small data-field="note">{note}</small>
  </footer>
}
