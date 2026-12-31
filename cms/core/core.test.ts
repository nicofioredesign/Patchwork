import { contrast, hex, needed, over, readable, type RGBA } from './contrast.ts'
import type { TypeStyle } from './types.ts'
import test from 'node:test'
import assert from 'node:assert/strict'
import { applyOps, collectLinks, countInstances, find, linkState, resolveHref } from './ops.ts'
import { pageCss } from './css.ts'
import { cambiaPezzo, pezzoDi, boundProps, canFill, itemValue, listItems, mancano, matchItem, nomeDaFile, PRESETS, suggeriti, eSegnaposto, FOTO_VUOTA, inElenco, segnaposto } from './collections.ts'
import { conFoto as mettiFoto, copertina, elenchi, separa, titolo } from './elenchi.ts'
import { fondi } from './forma.ts'
import { jsonLd, ldText, llmsTxt, robotsTxt, sitemapEntries, sitemapUrls, stamp } from './visibility.ts'
import { localize, rows, wrong } from './i18n.ts'
import { plan, translate } from './translate.ts'
import { merge3 } from './merge.ts'
import { templatePage, utilityPage } from './starters.ts'
import { problem } from './check.ts'
import { hiddenBefore, motionItems } from '../runtime/motion-engine.ts'
import { barsOf, bezOf, bezText, CURVES, easeFn, nearBez } from './ease.ts'
import { guard, unsafeSvg } from './guard.ts'
import { PRIMITIVES } from './blocks.ts'
import { auditPage } from './audit.ts'
import { apply, changes, compose, expand, notes } from './publish.ts'
import { below, beside, columnsOf, columnStyles, gridOf, moveTo, repeatable, sideways } from './arrange.ts'
import { parseList, pasteList } from './paste.ts'
import { differences } from './diff.ts'
import { aBlocchi, shown } from './modules.ts'
test('moduli: Aggiungi, Navigator e Componenti solo se la pagina è fatta di blocchi', () => {
  const n = (type: string, children?: any[]) => ({ id: type + Math.random(), type, props: {}, children }), d: any = { site: { modules: {} }, components: [{ id: 'c1', name: 'Menu', root: n('guscio') }, { id: 'c2', name: 'Dati', root: n('dati-del-sito') }], pages: [{ id: 'p', title: 'Home', slug: '/', root: n('container', [n('home-page')]) }], collections: [], plugins: {} }, vede = () => ['add', 'tree', 'components'].filter(x => shown(d, x)).join()
  assert.equal(vede(), ''); d.pages.push({ id: 'u', slug: '/404', utility: 'notfound', root: n('container', [n('section', [n('heading')])]) }); assert.equal(vede(), '')
  d.components.push({ id: 'c3', name: 'Scheda', root: n('section') }); assert.equal(vede(), 'components')
  d.pages.push({ id: 'q', slug: '/nuova', root: n('container', []) }); assert.equal(vede(), 'add,tree,components'); assert.ok(aBlocchi(d.pages[2].root))
  d.site.modules = { add: false, tree: true }; assert.equal(vede(), 'tree,components'); delete d.site.modules; assert.equal(vede(), 'add,tree,components')
})
import { advise, ratioName } from './fitting.ts'
import { folderAt, folderList, loose } from './folders.ts'
import { contactHref, contactText, readContact, strayContacts, entityOf } from './contacts.ts'
import { layout, readManifest, remap, siteFiles } from './backup.ts'
import { unzip, zip } from './zip.ts'
import { altOf, gemelle, immagini, mappaAlt, pulito, scrivi, vistaOk } from './images.ts'
import type { CmsDoc } from './types.ts'

const schema = { blocks: PRIMITIVES, plugins: [] }
const base = (): CmsDoc => ({
  version: 1, rev: 1, site: { name: 'T', url: '', lang: 'it', titleTemplate: '%s', description: '' }, tokens: [], components: [], assets: [], plugins: {}, redirects: [],
  pages: [
    { id: 'home', title: 'Home', slug: '/', seo: {}, root: { id: 'r', type: 'stack', props: {}, children: [
      { id: 'a', type: 'section', props: {}, children: [{ id: 'h', type: 'heading', props: { text: 'Ciao', level: '1' } }, { id: 'b', type: 'button', props: { text: 'Vai', link: { href: 'page:chi' } } }] },
      { id: 'c', type: 'section', props: {}, children: [] }] } },
    { id: 'chi', title: 'Chi', slug: '/chi', seo: {}, root: { id: 'r2', type: 'stack', props: {}, children: [] } },
  ],
})
test('inserisce, sposta, elimina', () => {
  let d = applyOps(base(), [{ op: 'node.insert', parentId: 'c', node: { id: 'x', type: 'text', props: { text: 'n' } } }], schema)
  assert.equal(find(d, 'x')!.parent!.id, 'c')
  d = applyOps(d, [{ op: 'node.move', id: 'h', parentId: 'c', index: 0 }], schema)
  assert.deepEqual(find(d, 'c')!.node.children!.map(n => n.id), ['h', 'x'])
  d = applyOps(d, [{ op: 'node.delete', id: 'x' }], schema)
  assert.equal(find(d, 'x'), null)
})
test('spostare avanti nello stesso genitore', () => {
  const d = applyOps(base(), [{ op: 'node.move', id: 'h', parentId: 'a', index: 2 }], schema)
  assert.deepEqual(find(d, 'a')!.node.children!.map(n => n.id), ['b', 'h'])
})
test('blocca gli errori senza toccare il documento', () => {
  const d = base(), before = JSON.stringify(d)
  assert.throws(() => applyOps(d, [{ op: 'node.move', id: 'a', parentId: 'a' }], schema), /sé stesso/)
  assert.throws(() => applyOps(d, [{ op: 'node.insert', parentId: 'h', node: { id: 'q', type: 'text', props: {} } }], schema), /non può contenere/)
  assert.throws(() => applyOps(d, [{ op: 'node.update', id: 'h', props: { nope: 1 } }], schema), /non esiste/)
  assert.throws(() => applyOps(d, [{ op: 'page.update', id: 'chi', slug: '/studio' }], schema), /riservato/)
  assert.equal(JSON.stringify(d), before)
})
test('i link interni seguono la pagina e il vecchio indirizzo reindirizza', () => {
  const d = applyOps(base(), [{ op: 'page.update', id: 'chi', slug: 'Chi Siamo' }], schema)
  assert.equal(resolveHref(d, 'page:chi'), '/chi-siamo')
  assert.deepEqual(d.redirects, [{ from: '/chi', to: '/chi-siamo' }])
  const e = applyOps(d, [{ op: 'page.delete', id: 'chi' }], schema)
  assert.equal(linkState(e, 'page:chi'), 'rotto')
  assert.equal(resolveHref(e, 'javascript:alert(1)'), '#')
})
test('componenti: istanze, personalizzazioni, stacco, cicli', () => {
  let d = applyOps(base(), [{ op: 'component.create', nodeId: 'a', componentId: 'k', instanceId: 'i1', name: 'Card' }, { op: 'node.insert', parentId: 'c', node: { id: 'i2', type: 'component', props: { ref: 'k' } } }], schema)
  assert.equal(countInstances(d, 'k'), 2)
  d = applyOps(d, [{ op: 'override.set', id: 'i2', inner: 'h', props: { text: 'Altro' } }], schema)
  assert.throws(() => applyOps(d, [{ op: 'node.insert', parentId: 'a', node: { id: 'z', type: 'component', props: { ref: 'k' } } }], schema), /sé stesso/)
  assert.throws(() => applyOps(d, [{ op: 'component.delete', id: 'k' }], schema), /ancora usato/)
  d = applyOps(d, [{ op: 'component.detach', id: 'i2' }], schema)
  const copy = find(d, 'c')!.node.children![0]
  assert.equal(copy.children![0].props.text, 'Altro')
  assert.notEqual(copy.children![0].id, 'h')
})
test('sostituzioni di link e testo', () => {
  const d = applyOps(base(), [{ op: 'node.update', id: 'h', props: { text: 'Ciao [qui](https://a.it)' } }, { op: 'link.replace', from: 'https://a.it', to: 'https://b.it' }, { op: 'text.replace', from: 'Ciao', to: 'Salve' }], schema)
  assert.equal(find(d, 'h')!.node.props.text, 'Salve [qui](https://b.it)')
  assert.equal(collectLinks(d).length, 2)
})
test('il CSS non permette di uscire dalla regola', () => {
  const d = applyOps(base(), [{ op: 'node.update', id: 'h', styles: { base: { color: 'red}</style><script>' }, mobile: { 'font-size': '20px' } } }], schema)
  const css = pageCss(d, d.pages[0].root)
  assert.ok(!css.includes('</style') && !css.includes('<script'))
  assert.match(css, /max-width: 599px\)\{\.n-h\{font-size:20px\}/)
})
test('ogni ruolo cambia solo ciò che gli spetta', () => {
  const v = (id: string, x: object = {}) => ({ id, name: id, slug: id, values: { titolo: 'T' }, ...x })
  const d = applyOps({ ...base(), assets: [{ id: 'f1', name: 'a.jpg', url: '/a.jpg', type: 'image', size: 1 }] } as any, [{ op: 'collection.create', collection: { id: 'k', name: 'Blog', singular: 'Voce', slug: '/blog', fields: [{ key: 'titolo', label: 'Titolo', type: 'text' }], items: [v('uno'), v('due', { draft: true })] } }] as any, schema)
  const go = (r: any, testi: boolean, ...o: any[]) => guard(d, applyOps(d, o, schema), r, testi)
  const seo = [[{ op: 'page.update', id: 'chi', seo: { title: 'x', description: 'y', noindex: true } }], [{ op: 'page.update', id: 'chi', slug: '/chi-siamo-noi' }], [{ op: 'item.update', collection: 'k', id: 'uno', slug: 'primo' }], [{ op: 'asset.update', id: 'f1', alt: 'Una foto' }], [{ op: 'redirect.set', from: '/vecchia', to: '/' }],
    [{ op: 'site.update', site: { entity: { type: 'Person', name: 'A' }, bots: { train: false }, disallow: ['/x'], titleTemplate: '%s, A', description: 'z', image: '/a.jpg' } }], [{ op: 'asset.add', asset: { id: 'f2', name: 'b.jpg', url: '/b.jpg', type: 'image', size: 1 } }, { op: 'page.update', id: 'chi', seo: { image: '/b.jpg' } }]]
  const testo = [[{ op: 'node.update', id: 'h', props: { text: 'Nuovo' } }], [{ op: 'item.update', collection: 'k', id: 'uno', values: { titolo: 'N' } }], [{ op: 'item.create', collection: 'k', item: v('tre') }]]
  const stile = [[{ op: 'node.update', id: 'h', styles: { base: { color: 'red' } } }], [{ op: 'node.delete', id: 'h' }], [{ op: 'page.update', id: 'chi', title: 'Altro' }], [{ op: 'page.delete', id: 'chi' }], [{ op: 'site.update', site: { name: 'Altro' } }]]
  const admin = [[{ op: 'site.update', site: { url: 'https://altro.it' } }], [{ op: 'site.update', site: { track: { ga: 'G-1' } } }], [{ op: 'site.update', site: { stats: { base: 'on' } } }], [{ op: 'site.update', site: { banner: { place: 'bar' } } }], [{ op: 'node.insert', parentId: 'c', node: { id: 'em', type: 'embed', props: { embed: '<b>x</b>' } } }]]
  const prova = (nome: string, si: any[][], no: any[][], r: any, testi = false) => { for (const o of si) assert.equal(go(r, testi, ...o), null, `${nome} deve poter fare ${JSON.stringify(o)}`); for (const o of no) assert.ok(go(r, testi, ...o), `${nome} non deve poter fare ${JSON.stringify(o)}`) }
  prova('Admin', [...seo, ...testo, ...stile, ...admin], [], 'full')
  prova('Design', [...seo, ...testo, ...stile], admin, 'design')
  prova('SEO', seo, [...testo, ...stile, ...admin, [{ op: 'asset.delete', id: 'f1' }], [{ op: 'asset.update', id: 'f1', name: 'z.jpg' }], [{ op: 'item.delete', collection: 'k', id: 'uno' }], [{ op: 'site.update', site: { closed: true } }]], 'seo')
  prova('SEO con i testi', [...seo, ...testo], [...stile, ...admin, [{ op: 'node.update', id: 'h', props: { text: '[qui]{c=red a=page:chi}' } }]], 'seo', true)
  prova('Contenuti', [...testo, [{ op: 'item.update', collection: 'k', id: 'due', slug: 'secondo' }], [{ op: 'item.delete', collection: 'k', id: 'uno' }], [{ op: 'item.move', collection: 'k', id: 'due', index: 0 }]], [...stile, ...admin, seo[1], seo[2], seo[4], seo[5]], 'content')
  prova('Sola visione', [], [...seo, ...testo, ...stile, ...admin], 'view')
  // rimettere tutto il sito in un colpo passa dagli stessi controlli
  const altro = applyOps(d, stile[0] as any, schema); for (const r of ['seo', 'content', 'view'] as const) assert.ok(guard(d, altro, r)); assert.ok(guard(d, applyOps(d, admin[1] as any, schema), 'design'))
})
test('chi ha solo i contenuti non può toccare il design, da nessuna strada', () => {
  const d = base(), go = (...o: any[]) => guard(d, applyOps(d, o, schema), 'content')
  assert.equal(go({ op: 'node.update', id: 'h', props: { text: 'Nuovo' } }, { op: 'page.update', id: 'chi', seo: { title: 'x' } }), null)
  assert.ok(go({ op: 'node.update', id: 'h', styles: { base: { color: 'red' } } }))
  assert.ok(go({ op: 'node.update', id: 'h', props: { level: '2' } }))
  assert.ok(go({ op: 'node.delete', id: 'h' }))
  assert.ok(go({ op: 'page.update', id: 'chi', slug: '/x' }))
  const x = base(); x.tokens.push({ id: 't', kind: 'color', name: 'a', cssVar: '--a', value: 'red' })
  assert.ok(go({ op: 'doc.replace', doc: x }))
})
test("l'AI non inserisce HTML, nemmeno dentro un'istanza o una pagina nuova", () => {
  const d = base(), e = { id: 'e', type: 'embed', props: { embed: '<script>1</script>' } }
  assert.ok(guard(d, applyOps(d, [{ op: 'node.insert', parentId: 'c', node: e }], schema), 'ai'))
  assert.ok(guard(d, applyOps(d, [{ op: 'page.create', page: { id: 'z', title: 'Z', slug: '/z', seo: {}, root: { id: 'zz', type: 'stack', props: {}, children: [e] } } }], schema), 'ai'))
  assert.equal(guard(d, applyOps(d, [{ op: 'node.delete', id: 'b' }], schema), 'ai'), null)
})
test('riconosce gli SVG con codice', () => {
  for (const bad of ['<svg onload="x()"/>', '<svg><script>1</script></svg>', '<svg><a href="java&#115;cript:x()"/></svg>', '<svg><foreignObject/></svg>', '<svg/onload=x()>']) assert.ok(unsafeSvg(bad), bad)
  assert.ok(!unsafeSvg('<svg xmlns="http://www.w3.org/2000/svg"><path d="M0 0" fill="red"/><image href="data:image/png;base64,AA"/></svg>'))
})
import { mark, parseRich, serializeRich, type Run } from './rich.ts'
import { generateScale, SCALE_DEFAULT } from './typography.ts'
test('testo formattato: ciò che si scrive si rilegge identico', () => {
  const abc = ['a', '*', '**', '[', ']', '\\', '(', '{b}', ' ', '\n', 'è', '](x)', 'ciao'], pick = <T,>(l: T[]) => l[Math.floor(Math.random() * l.length)]
  for (let i = 0; i < 4000; i++) {
    const runs: Run[] = Array.from({ length: 1 + Math.floor(Math.random() * 5) }, () => ({ t: Array.from({ length: 1 + Math.floor(Math.random() * 4) }, () => pick(abc)).join(''), m: pick([{}, {}, { b: 1 }, { i: 1 }, { a: '/x' }, { c: '--luce', b: 1 }, { h: '#fff', z: '1.2em', a: 'page:home' }, { u: 1 }] as any[]) }))
    const s = serializeRich(runs)
    assert.equal(serializeRich(parseRich(s)), s)
    assert.equal(parseRich(s).map(r => r.t).join(''), runs.map(r => r.t).join(''), s)
  }
})
test('formatta solo la parte selezionata', () => {
  const r = mark(parseRich('Una lampada accesa'), 4, 11, { c: '--corallo' })
  assert.equal(serializeRich(r), 'Una [lampada]{c=--corallo} accesa')
  assert.equal(serializeRich(mark(r, 0, 11, { b: 1 })), '**Una **[lampada]{b c=--corallo} accesa')
  assert.equal(serializeRich(mark(r, 4, 11, { c: null })), 'Una lampada accesa')
  assert.deepEqual(parseRich('5 * 3 = 15 e 2*4'), [{ t: '5 * 3 = 15 e 2*4', m: {} }])
})
test('link nei testi formattati, scala e attributi', () => {
  let d = applyOps(base(), [{ op: 'node.update', id: 'h', props: { text: '[qui]{b a=/vecchio}' } }, { op: 'link.replace', from: '/vecchio', to: 'page:chi' }, { op: 'type.set', styles: generateScale(SCALE_DEFAULT) }], schema)
  assert.equal(find(d, 'h')!.node.props.text, '[qui]{b a=page:chi}')
  assert.ok(collectLinks(d).some(l => l.href === 'page:chi' && l.label === 'qui'))
  assert.match(pageCss(d, d.pages[0].root), /h1,\.t-h1[^{]*\{font-size:clamp\(/)
  assert.throws(() => applyOps(d, [{ op: 'node.update', id: 'h', attrs: { onclick: 'x()' } }], schema), /non è ammesso/)
  d = applyOps(d, [{ op: 'class.set', style: { id: 'k1', name: 'Card', styles: { base: { color: 'red' } } } }, { op: 'node.update', id: 'h', classes: ['k1'], scale: 'h3' }], schema)
  assert.match(pageCss(d, d.pages[0].root), /\.k-k1\{color:red\}/)
  assert.throws(() => applyOps(d, [{ op: 'type.delete', id: 'h1' }], schema))
  assert.ok(guard(d, applyOps(d, [{ op: 'node.update', id: 'h', props: { text: '[qui]{c=red a=page:chi}' } }], schema), 'content'))
  assert.equal(guard(d, applyOps(d, [{ op: 'node.update', id: 'h', props: { text: '**qui** ora' } }], schema), 'content'), null)
})
import { pageTree } from './pages.ts'
test('sottopagine: spostare o rinominare una pagina porta con sé tutto il ramo', () => {
  const page = (id: string, slug: string) => ({ op: 'page.create' as const, page: { id, title: id, slug, seo: {}, root: { id: 'r' + id, type: 'stack', props: {}, children: [] } } })
  let d = applyOps(base(), [page('serv', '/servizi'), page('logo', '/servizi/logo'), page('rest', '/servizi/logo/restyling'), page('app', '/sola/app')], schema)
  const show = (l: ReturnType<typeof pageTree>): any => l.map(n => [n.page?.id ?? n.segment + '?', ...(n.children.length ? [show(n.children)] : [])])
  assert.deepEqual(show(pageTree(d)), [['home'], ['chi'], ['serv', [['logo', [['rest']]]]], ['sola?', [['app']]]])
  d = applyOps(d, [{ op: 'page.update', id: 'serv', slug: '/cosa-faccio' }], schema)
  assert.equal(d.pages.find(p => p.id === 'rest')!.slug, '/cosa-faccio/logo/restyling'); assert.equal(d.redirects.length, 3)
  d = applyOps(d, [{ op: 'page.nest', id: 'logo', parentId: 'chi' }], schema)
  assert.equal(d.pages.find(p => p.id === 'rest')!.slug, '/chi/logo/restyling')
  // i reindirizzamenti vecchi puntano sempre all'indirizzo finale, senza catene
  assert.ok(d.redirects.every(r => d.pages.some(p => p.slug === r.to)))
  assert.throws(() => applyOps(d, [{ op: 'page.nest', id: 'chi', parentId: 'rest' }], schema), /sotto sé stessa/)
  assert.throws(() => applyOps(d, [{ op: 'page.delete', id: 'chi' }], schema), /2 sottopagine/)
  assert.equal(applyOps(d, [{ op: 'page.delete', id: 'chi', deep: true }], schema).pages.length, d.pages.length - 3)
  d = applyOps(d, [{ op: 'page.nest', id: 'logo', parentId: null, before: 'chi' }], schema)
  assert.equal(d.pages[1].id, 'logo'); assert.equal(d.pages[1].slug, '/logo')
  assert.throws(() => applyOps(d, [{ op: 'page.update', id: 'logo', slug: '/chi' }], schema), /Esiste già/)
})
test('stile di un singolo testo dentro una sezione a codice', () => {
  let d = applyOps(base(), [{ op: 'node.update', id: 'a', parts: { title: { base: { 'font-weight': '300' } }, 'items.*.name': { mobile: { 'line-height': '2' } } } }], schema)
  const css = pageCss(d, d.pages[0].root)
  assert.match(css, /\.n-a \[data-field="title"\]\{font-weight:300\}/); assert.match(css, /\.n-a \[data-field\^="items\."\]\[data-field\$="\.name"\]\{line-height:2\}/)
  assert.ok(guard(base(), d, 'content')); assert.ok(guard(base(), base(), 'view'))
  d = applyOps(d, [{ op: 'node.update', id: 'a', parts: { title: null, 'items.*.name': null } }], schema); assert.equal(find(d, 'a')!.node.parts, undefined)
  assert.throws(() => applyOps(d, [{ op: 'node.update', id: 'a', parts: { 'x"]{}': {} } }], schema))
})

test('sicurezza: il documento viene rifiutato se porta codice', () => {
  const node = (o: object) => { const d = base(); Object.assign(find(d, 'h')!.node, o); return problem(d, schema) }
  assert.equal(problem(base(), schema), null)
  assert.equal(problem(applyOps(base(), [{ op: 'component.create', nodeId: 'c', componentId: 'k', instanceId: 'i', name: 'Blocco' }], schema), schema), null)
  const evil = 'x}</style><script>1</script>'
  assert.ok(problem(applyOps(base(), [{ op: 'asset.add', asset: { id: evil, name: 'a.woff2', type: 'font', url: '/uploads/a.woff2', size: 1 } }]), schema))
  assert.throws(() => applyOps(base(), [{ op: 'component.create', nodeId: 'c', componentId: 'k', instanceId: evil, name: 'k' }]))
  const m = { id: 'm', trigger: 'load' as const, target: 'self' as const, duration: 1, delay: 0, stagger: 0, ease: 'none' }
  for (const vars of [{ innerHTML: '<img onerror=1>' }, { attr: 'x' }, { onComplete: 'x' }, { x: '<b>' }] as any[]) { assert.ok(node({ motion: [{ ...m, vars }] })); assert.ok(node({ motion: [{ ...m, vars: { x: 1 }, steps: [{ id: 's', vars, duration: 1, ease: 'none', gap: 0 }] }] })) }
  assert.equal(node({ motion: [{ ...m, vars: { x: 10, clipPath: 'inset(0%)' }, ease: '0.16,1,0.3,1' }] }), null)
  assert.ok(node({ props: { text: { a: 1 } } })); assert.ok(node({ props: { text: 'a', dangerouslySetInnerHTML: { __html: 'x' } } }))
  const url = base(); url.assets = [{ id: 'a', name: 'a', type: 'file', url: 'javascript:alert(1)', size: 1 }]; assert.ok(problem(url, schema))
})
test('sicurezza: nemmeno un documento già sporco esce dal foglio di stile', () => {
  const d = base(); d.assets = [{ id: '}</style><script>', name: 'a.woff2', type: 'font', url: '/a.woff2', size: 1 }]; find(d, 'h')!.node.id = '}</style><script>'; d.pages[0].root.children![0].children![0].styles = { base: { color: 'red' } }
  assert.ok(!pageCss(d, d.pages[0].root).includes('<'))
})
test('sicurezza: testi fatti di parentesi e svg mascherati', () => {
  const t = performance.now(); parseRich('*a*' + '['.repeat(20000)); parseRich('**'.repeat(10000) + '[a'.repeat(5000)); assert.ok(performance.now() - t < 1500)
  assert.ok(unsafeSvg('<svg xmlns:x="http://www.w3.org/2000/svg"><x:script>1</x:script></svg>'))
})
test('collezioni: voci, indirizzi, elenchi, campi collegati', () => {
  const C = () => ({ id: 'blog', name: 'Articoli', singular: 'Articolo', slug: '/blog', fields: PRESETS[0].fields, items: [] })
  let d = base(); d = applyOps(d, [{ op: 'collection.create', collection: C(), page: templatePage(d, C()) }], schema)
  for (const [name, data] of [['Uno', '2026-01-02'], ['Due', '2026-03-01'], ['Uno', '2026-02-01']]) d = applyOps(d, [{ op: 'item.create', collection: 'blog', item: { id: 'v' + data.slice(5, 7), name, slug: '', values: { data } } }], schema)
  assert.equal(problem(d, schema), null)
  assert.deepEqual(d.collections![0].items.map(i => i.slug), ['uno', 'due', 'uno-2'])
  assert.equal(matchItem(d, '/blog/due')!.item.id, 'v03'); assert.equal(matchItem(d, '/blog/boh'), null)
  d = applyOps(d, [{ op: 'item.update', collection: 'blog', id: 'v03', slug: 'Nuovo indirizzo' }, { op: 'collection.update', id: 'blog', slug: '/notizie' }], schema)
  assert.equal(matchItem(d, '/blog/due')!.moved, '/notizie/nuovo-indirizzo'); assert.equal(resolveHref(d, 'item:blog/v03'), '/notizie/nuovo-indirizzo')
  assert.deepEqual(listItems(d.collections![0], { sort: 'data', order: 'desc', limit: 2 }).map(i => i.id), ['v03', 'v02'])
  d = applyOps(d, [{ op: 'item.update', collection: 'blog', id: 'v03', draft: true }], schema); assert.equal(matchItem(d, '/notizie/nuovo-indirizzo'), null); assert.ok(!sitemapUrls(d, schema).some(u => u.includes('nuovo')))
  assert.throws(() => applyOps(d, [{ op: 'item.update', collection: 'blog', id: 'v03', values: { boh: 1 } }]))
  assert.ok(problem(applyOps(d, [{ op: 'item.update', collection: 'blog', id: 'v03', values: { copertina: { src: 'javascript:1' } } }]), schema)); assert.ok(problem(applyOps(d, [{ op: 'item.update', collection: 'blog', id: 'v03', values: { estratto: { a: 1 } } }]), schema))
  // chi ha solo i contenuti scrive le voci ma non cambia i campi né i colori dentro i testi
  assert.equal(guard(d, applyOps(d, [{ op: 'item.create', collection: 'blog', item: { id: 'n', name: 'N', slug: '', values: { testo: '## Ciao' } } }]), 'content'), null)
  assert.ok(guard(d, applyOps(d, [{ op: 'collection.update', id: 'blog', fields: [] }]), 'content')); assert.ok(guard(d, applyOps(d, [{ op: 'item.update', collection: 'blog', id: 'v01', values: { testo: '[x]{c=red}' } }]), 'content'))
})
test('pagine di utilità e tipi di pagina', () => {
  let d = base(); d = applyOps(d, [{ op: 'page.create', page: utilityPage(d, 'notfound') }, { op: 'page.create', page: utilityPage(d, 'search') }], schema)
  assert.equal(problem(d, schema), null); assert.throws(() => applyOps(d, [{ op: 'page.create', page: utilityPage(d, 'notfound') }], schema))
  assert.throws(() => applyOps(d, [{ op: 'page.update', id: d.pages.find(p => p.utility === 'notfound')!.id, slug: '/x' }]))
})
test('annulla in più persone: torna indietro solo la tua modifica', () => {
  const a = base(), mine = applyOps(a, [{ op: 'node.update', id: 'h', props: { text: 'Mio' } }]), both = applyOps(mine, [{ op: 'node.update', id: 'b', props: { text: 'Suo' } }, { op: 'node.insert', parentId: 'c', node: { id: 'z', type: 'text', props: { text: 'Nuovo' } } }])
  const u = merge3(mine, a, both); assert.equal(find(u.doc, 'h')!.node.props.text, 'Ciao'); assert.equal(find(u.doc, 'b')!.node.props.text, 'Suo'); assert.ok(find(u.doc, 'z')); assert.equal(u.clashes, 0)
  const clash = merge3(mine, a, applyOps(mine, [{ op: 'node.update', id: 'h', props: { text: 'Di un altro' } }])); assert.equal(find(clash.doc, 'h')!.node.props.text, 'Di un altro'); assert.equal(clash.clashes, 1)
  // annullare un'eliminazione e uno spostamento, mentre un altro lavora
  const del = applyOps(a, [{ op: 'node.delete', id: 'h' }]), back = merge3(del, a, applyOps(del, [{ op: 'node.update', id: 'b', props: { text: 'Suo' } }])).doc; assert.deepEqual(find(back, 'a')!.node.children!.map(n => n.id), ['h', 'b']); assert.equal(find(back, 'b')!.node.props.text, 'Suo')
  const mv = applyOps(a, [{ op: 'node.move', id: 'h', parentId: 'c' }]), mb = merge3(mv, a, applyOps(mv, [{ op: 'node.update', id: 'h', props: { text: 'Riscritto' } }])).doc; assert.equal(find(mb, 'h')!.parent!.id, 'a'); assert.equal(find(mb, 'h')!.node.props.text, 'Riscritto'); assert.equal(problem(mb, schema), null)
})
const bi = () => { let d = base(); d.site.url = 'https://x.it'; d.pages[1].root.children = [{ id: 'q', type: 'faq', props: { items: [{ q: 'Quanto costa?', a: 'Dipende. Scrivi a [noi](page:home).' }, { q: 'Quando?', a: 'Domani' }], open: true } }]; d = applyOps(d, [{ op: 'locale.set', locale: { code: 'en' } }], schema); return d }
const tr = (d: CmsDoc, entries: Record<string, string>) => applyOps(d, [{ op: 'i18n.set', locale: 'en', entries }], schema)
test('lingue: testi, indirizzi, link e testo originale cambiato', () => {
  let d = tr(bi(), { 'n.h.text': 'Hello', 'p.chi.slug': 'About Us', 'p.chi.title': 'About', 'n.q.items.0.q': 'How much?', 'n.q.items.1.q': 'When?', 'n.nonesiste.text': 'x' })
  assert.equal(d.i18n!.en['p.chi.slug'].t, 'about-us'); assert.equal(d.i18n!.en['n.nonesiste.text'], undefined); assert.equal(problem(d, schema), null)
  const en = localize(d, 'en')
  assert.equal(find(en, 'h')!.node.props.text, 'Hello'); assert.equal(en.pages[1].slug, '/en/about-us'); assert.equal(resolveHref(en, 'page:chi'), '/en/about-us'); assert.equal(resolveHref(en, '/chi#a'), '/en/about-us#a'); assert.equal(resolveHref(en, '/uploads/a.png'), '/uploads/a.png')
  assert.equal(find(d, 'h')!.node.props.text, 'Ciao', 'l\'originale non cambia')
  // riordinare un elenco non scambia le traduzioni; un testo cambiato in un elenco torna all'originale, altrove resta e si segnala
  d = applyOps(d, [{ op: 'node.update', id: 'q', props: { items: [{ q: 'Quando?', a: 'Domani' }, { q: 'Nuova?', a: 'Sì' }] } }, { op: 'node.update', id: 'h', props: { text: 'Ciao a tutti' } }], schema)
  assert.deepEqual(find(localize(d, 'en'), 'q')!.node.props.items.map((x: any) => x.q), ['When?', 'Nuova?']); assert.equal(find(localize(d, 'en'), 'h')!.node.props.text, 'Hello')
  assert.equal(rows(d, schema, 'en').flatMap(g => g.units).find(u => u.key === 'n.h.text')!.state, 'old')
  assert.throws(() => applyOps(d, [{ op: 'page.create', page: { id: 'z', title: 'Z', slug: '/en/z', seo: {}, root: { id: 'rz', type: 'stack', props: {} } } }], schema), /lingua/)
})
test('lingue: un indirizzo tradotto che cambia lascia un reindirizzamento, solo se la lingua è online', () => {
  let d = tr(bi(), { 'p.chi.slug': 'about' }); d = tr(d, { 'p.chi.slug': 'about-us' }); assert.equal(d.redirects.length, 0)
  d = applyOps(d, [{ op: 'locale.set', locale: { code: 'en', on: true } }], schema); d = tr(d, { 'p.chi.slug': 'who' })
  assert.deepEqual(d.redirects, [{ from: '/en/about-us', to: '/en/who' }]); assert.equal(problem(d, schema), null)
  assert.ok(localize(d, 'en').redirects.some(r => r.from === '/en/chi' && r.to === '/en/who'))
})
test('traduzioni: controllo di link, formattazione e permessi', () => {
  assert.equal(wrong('formattato', 'Vai **qui** [ora](page:chi)', 'Go **here** [now](page:chi)'), null)
  assert.match(wrong('formattato', 'Vai [ora](page:chi)', 'Go now')!, /manca/); assert.match(wrong('formattato', 'Vai', 'Go [x](https://male.example)')!, /in più/); assert.match(wrong('seo', '{$name}: ciao', 'hello')!, /segnaposto/); assert.ok(wrong('indirizzo', 'chi', 'Über uns'))
  const d = bi(); assert.equal(guard(d, tr(d, { 'n.h.text': 'Hello' }), 'content'), null); assert.ok(guard(d, tr(d, { 'p.chi.slug': 'about' }), 'content')); assert.ok(guard(d, tr(d, { 'n.h.text': '[Hello]{c=red}' }), 'content'))
  const bad = structuredClone(d); bad.i18n = { en: { 'n.h.text': { t: 'x', h: '"<' } } }; assert.ok(problem(bad, schema))
})
test('traduzione a passi: corregge ciò che non passa il controllo e poi rilegge', async () => {
  const d = bi(), asked: string[] = [], keys = plan(d, schema, 'en').flatMap(b => b.keys)
  const r = await translate(async (_s, u) => { asked.push(u); const l = JSON.parse(u.slice(u.lastIndexOf('\n[') + 1)) as { id: number; source: string; type: string }[]; if (u.includes('You are now the reviewer')) return '{"items":[]}'; return JSON.stringify({ items: l.map(x => ({ id: x.id, text: x.type.startsWith('URL') ? 'about' : x.source.includes('](') && asked.length === 1 ? 'no link' : `EN ${x.source}` })) }) }, d, schema, 'en', keys.filter(k => k.startsWith('n.q')))
  assert.equal(r.rejected.length, 0); assert.ok(Object.values(r.entries).some(t => t.includes('](page:home)'))); assert.ok(asked.some(a => a.includes('were rejected')) && asked.some(a => a.includes('reviewer')))
})
test('sitemap, robots, llms.txt e dati strutturati', () => {
  let d = bi(); d.site.entity = { type: 'Store', name: 'T</script>', city: 'Andria' }; d.site.bots = { training: false }
  assert.deepEqual(sitemapUrls(d, schema), ['https://x.it/', 'https://x.it/chi'])
  d = applyOps(d, [{ op: 'locale.set', locale: { code: 'en', on: true } }], schema); assert.equal(sitemapUrls(d, schema).length, 2, 'una lingua vuota non entra')
  d = tr(d, Object.fromEntries(rows(d, schema, 'en').flatMap(g => g.units).map(u => [u.key, u.kind === 'indirizzo' ? 'about' : u.text.replace(/^/, 'EN ')])))
  const l = sitemapEntries(d, schema); assert.deepEqual(l.map(e => e.url), ['https://x.it/', 'https://x.it/chi', 'https://x.it/en', 'https://x.it/en/about']); assert.deepEqual(l[1].alternates, { it: 'https://x.it/chi', en: 'https://x.it/en/about' })
  const rb = robotsTxt(d); assert.match(rb, /User-agent: GPTBot\n/); assert.ok(!rb.includes('OAI-SearchBot')); assert.match(rb, /Sitemap: https:\/\/x\.it\/sitemap\.xml/)
  const en = localize(d, 'en'), ld = jsonLd(en, schema, en.pages[1]) as any, t = ldText(ld); assert.ok(!t.includes('</script')); assert.ok(ld['@graph'].some((n: any) => n['@type'] === 'FAQPage' && n.mainEntity[0].name === 'EN Quanto costa?')); assert.ok(ld['@graph'].some((n: any) => n['@type'] === 'BreadcrumbList' && n.itemListElement.length === 2))
  assert.match(llmsTxt(d, schema), /^# T\n/); assert.match(llmsTxt(d, schema, true), /Quanto costa\?/)
  const s = stamp(null, d, 'A'), d2 = applyOps({ ...d, lastmod: s }, [{ op: 'node.update', id: 'h', props: { text: 'Nuovo' } }], schema), s2 = stamp({ ...d, lastmod: s }, d2, 'B'); assert.equal(s2.home, 'B'); assert.equal(s2.chi, 'A')
})

const ids = (a: CmsDoc, b: CmsDoc) => changes(a, b).map(c => c.id).sort()
test('pubblicazione: solo la pagina scelta va online, il resto resta in bozza', () => {
  const on = base(), d = applyOps(applyOps(on, [{ op: 'node.update', id: 'h', props: { text: 'Nuovo' } }], schema), [{ op: 'page.update', id: 'chi', title: 'Chi siamo' }], schema)
  assert.deepEqual(ids(on, d), ['p:chi', 'p:home']); const n = compose(on, d, ['p:chi'])
  assert.equal(n.pages[1].title, 'Chi siamo'); assert.equal(find(n, 'h')!.node.props.text, 'Ciao'); assert.equal(n.rev, on.rev); assert.equal(problem(n, schema), null); assert.deepEqual(ids(n, d), ['p:home'])
  assert.equal(compose(on, d, ['p:chi', 'p:home']).rev, d.rev); assert.deepEqual(compose(on, d, null), d)
})
test('vecchi indirizzi scritti a mano: si aggiungono, si tolgono e si pubblicano', () => {
  const on = base(), d = applyOps(on, [{ op: 'redirect.set', from: 'https://vecchio.it/storia/', to: '/chi' }], schema); assert.deepEqual(d.redirects, [{ from: '/storia', to: '/chi' }]); assert.equal(problem(d, schema), null)
  for (const [from, to] of [['/chi', '/'], ['/storia', '/non-c-e'], ['/', '/chi'], ['/a b', '/chi'], ['//altro.it', 'https://altro.it']]) assert.throws(() => applyOps(on, [{ op: 'redirect.set', from, to }], schema))
  assert.ok(guard(on, d, 'content')); assert.deepEqual(ids(on, d), ['redirects'])
  // pubblicando altro resta in bozza, scegliendolo va online; toglierlo è una modifica anche lei
  const e = applyOps(d, [{ op: 'page.update', id: 'home', title: 'Casa' }, { op: 'page.update', id: 'chi', title: 'Noi' }], schema); assert.deepEqual(compose(on, e, ['p:chi']).redirects, []); assert.deepEqual(compose(on, e, ['redirects']).redirects, d.redirects)
  const f = applyOps(e, [{ op: 'redirect.set', from: '/storia', to: null }], schema); assert.ok(ids(e, f).includes('redirects')); assert.deepEqual(compose(e, applyOps(f, [{ op: 'page.update', id: 'chi', title: 'Loro' }], schema), ['redirects']).redirects, []); assert.equal(compose(e, applyOps(f, [{ op: 'page.update', id: 'chi', title: 'Loro' }], schema), ['p:chi']).redirects.length, 1)
  // spostare una pagina non conta come modifica a mano, nemmeno se un vecchio indirizzo la segue
  assert.deepEqual(ids(on, applyOps(on, [{ op: 'page.update', id: 'chi', slug: '/chi-siamo' }], schema)), ['p:chi']); assert.deepEqual(ids(d, applyOps(d, [{ op: 'page.update', id: 'chi', slug: '/chi-siamo' }], schema)), ['p:chi'])
})
test('controllo: ogni avviso dice quale campo lo sistema, e gli indirizzi provvisori si vedono', () => {
  const on = base(), d = applyOps(on, [{ op: 'page.update', id: 'chi', slug: '/chi-copia' }], schema), l = auditPage(d, d.pages[1]); assert.ok(l.some(i => i.fix === 'slug')); assert.ok(l.some(i => i.fix === 'description')); assert.ok(!auditPage(on, on.pages[1]).some(i => i.fix === 'slug'))
})
test('pubblicazione: indirizzi scambiati e componenti nuovi viaggiano insieme', () => {
  const on = base(); let d = structuredClone(on); d.rev = 2; d.pages.push({ id: 'z', title: 'Z', slug: '/chi', seo: {}, root: { id: 'rz', type: 'stack', props: {}, children: [{ id: 'kk', type: 'component', props: { ref: 'k1' } }] } }); d.pages[1].slug = '/altro'; d.components = [{ id: 'k1', name: 'Scheda', root: { id: 'kr', type: 'stack', props: {}, children: [] } }] as any
  assert.deepEqual([...expand(on, d, ['p:z'])].sort(), ['k:k1', 'p:chi', 'p:z']); const n = compose(on, d, ['p:z']); assert.equal(problem(n, schema), null); assert.equal(n.components.length, 1)
  assert.match(notes(on, d, ['p:z'])[0], /Scheda/)
  // un componente eliminato non sparisce da sotto alla pagina online che lo usa
  const e = structuredClone(d); e.rev = 3; e.components = []; e.pages[2].root.children = []; const m = compose(d, e, ['k:k1']); assert.equal(problem(m, schema), null); assert.equal(m.pages[2].root.children!.length, 0)
  d = structuredClone(on); d.rev = 2; d.pages = [d.pages[0]]; d.pages[0].root.children![0].children![1].props.link = { href: '/' }; assert.equal(problem(compose(on, d, ['p:home']), schema), null)
})
test('pubblicazione: le traduzioni seguono la loro pagina e la lingua si accende da sola', () => {
  let on = tr(bi(), { 'n.h.text': 'Hello', 'p.chi.title': 'About' }); let d = applyOps(on, [{ op: 'locale.set', locale: { code: 'en', on: true } }], schema); assert.deepEqual(ids(on, d), ['langs']); on = compose(on, d, ['langs']); assert.equal(on.i18n!.en['n.h.text'].t, 'Hello')
  d = tr(on, { 'n.h.text': 'Hi', 'p.chi.title': 'About us' }); assert.deepEqual(ids(on, d), ['p:chi', 'p:home']); const n = compose(on, d, ['p:home']); assert.equal(n.i18n!.en['n.h.text'].t, 'Hi'); assert.equal(n.i18n!.en['p.chi.title'].t, 'About')
})
test('pubblicazione programmata: vale la copia di quando è stata programmata', () => {
  const on = base(), frozen = applyOps(on, [{ op: 'node.update', id: 'h', props: { text: 'Domani' } }], schema), n = apply(on, { id: 'g', at: 0, by: '', byId: '', made: 0, pick: ['p:home'], names: ['Home'] }, frozen)
  assert.equal(find(n, 'h')!.node.props.text, 'Domani'); assert.equal(n.lastmod!.home, '1970-01-01T00:00:00.000Z')
})
test('backup: zip scritto e riletto, e file rovinati scoperti', async () => {
  const enc = (s: string) => new TextEncoder().encode(s), bits: Uint8Array<ArrayBuffer>[] = []; for await (const c of zip([{ name: 'à.txt', data: enc('ciao') }, { name: 'files/b.bin', data: new Uint8Array(70000).fill(7) }])) bits.push(c)
  const z = await unzip(new Blob(bits)); assert.equal(new TextDecoder().decode(await z.get('à.txt')!.read()), 'ciao'); assert.equal((await z.get('files/b.bin')!.read()).length, 70000)
  bits[3] = bits[3].slice(); bits[3][9] = 0; await assert.rejects((await unzip(new Blob(bits))).get('files/b.bin')!.read(), /rovinato/); await assert.rejects(unzip(new Blob(['no'])), /zip valido/)
  assert.throws(() => readManifest('{}'), /non è un backup/)
})
test('backup: trova i file del sito e ne cambia l\'indirizzo senza toccare gli altri', () => {
  const d = base(), sb = 'https://a.supabase.co/storage/v1/object/public/cms/prova/a.webp'; d.assets = [{ id: 'x', name: 'x', url: '/uploads/a.webp', type: 'image' }, { id: 'y', name: 'y', url: sb, type: 'image' }] as any; d.site.description = 'https://altro.it/uploads/no.webp /uploads/a.webp2'
  const f = siteFiles(d); assert.ok(f.includes('/uploads/a.webp') && f.includes(sb) && !f.some(x => x.includes('no.webp'))); const l = layout(f); assert.equal(new Set(Object.values(l)).size, f.length)
  const n = remap(d, new Map([['/uploads/a.webp', '/uploads/z.webp']])); assert.equal(n.assets[0].url, '/uploads/z.webp'); assert.equal(n.assets[1].url, sb); assert.equal(n.site.description, d.site.description)
})
test('confronto: nuovo, modificato, spostato ed eliminato, senza ripetere i figli', () => {
  const on = base(); let d = applyOps(on, [{ op: 'node.update', id: 'h', props: { text: 'Nuovo' } }, { op: 'node.insert', parentId: 'c', node: { id: 'x', type: 'stack', props: {}, children: [{ id: 'y', type: 'text', props: { text: 'n' } }] } }], schema)
  assert.deepEqual(differences(on, d, 'home'), [{ id: 'h', what: 'modificato', in: ['contenuto'], at: 'text' }, { id: 'x', what: 'nuovo', in: [] }]); assert.deepEqual(differences(on, on, 'home'), [])
  d = applyOps(on, [{ op: 'node.move', id: 'b', parentId: 'a', index: 0 }], schema); assert.equal(differences(on, d, 'home').length, 1); assert.equal(differences(on, d, 'home')[0].what, 'spostato')
  d = applyOps(on, [{ op: 'node.delete', id: 'a' }], schema); assert.deepEqual(differences(on, d, 'home'), [{ id: 'a', what: 'eliminato', in: [] }])
})
test('punto focale: CSS senza uscire dalla regola, controllo e pubblicazione a parte', () => {
  const on = base(); on.assets = [{ id: 'i', name: 'i', url: '/uploads/a"]){}x.webp', type: 'image', size: 1 }]; const d = applyOps(on, [{ op: 'asset.update', id: 'i', focus: [20, 80] }, { op: 'page.update', id: 'chi', title: 'Z' }], schema)
  const css = pageCss(d, d.pages[0].root); assert.match(css, /object-position:20% 80%/); assert.ok(!css.includes('a"]')); assert.deepEqual(ids(on, d), ['focus', 'p:chi'])
  assert.equal(compose(on, d, ['p:chi']).assets[0].focus, undefined); assert.deepEqual(compose(on, d, ['focus']).assets[0].focus, [20, 80]); assert.equal(applyOps(d, [{ op: 'asset.update', id: 'i', focus: null }], schema).assets[0].focus, undefined)
  assert.throws(() => applyOps(on, [{ op: 'asset.update', id: 'i', focus: [1, '2%}body{'] as any }], schema)); const bad = structuredClone(d); bad.assets[0].focus = ['1', 2] as any; assert.ok(problem(bad, schema))
})
test('moduli: si adattano al sito e non cambiano ciò che va online', () => {
  const d = base(); assert.ok(shown(d, 'languages')); d.site.modules = {}; assert.ok(!shown(d, 'languages')); assert.ok(shown(d, 'pages')); const e = applyOps(d, [{ op: 'locale.set', locale: { code: 'en' } }], schema); assert.ok(shown(e, 'languages'))
  const f = applyOps(e, [{ op: 'site.update', site: { modules: { languages: false } } }], schema); assert.ok(!shown(f, 'languages')); assert.deepEqual(ids(e, f), []); assert.equal(applyOps(f, [{ op: 'site.update', site: { modules: null } }], schema).site.modules, undefined); const bad = structuredClone(f); bad.site.modules = { x: 1 } as any; assert.ok(problem(bad, schema))
})

test('aggiungi sotto: in una griglia crea la colonna, altrove basta la copia', () => {
  let d = base(); d.pages[0].root.children!.push({ id: 'g', type: 'grid', props: {}, styles: { base: { display: 'grid', 'grid-template-columns': 'repeat(3, minmax(0, 1fr))', gap: '32px' }, mobile: { gap: '16px' } }, children: ['v1', 'v2', 'v3'].map(id => ({ id, type: 'stack', props: {}, ...(id === 'v2' ? { styles: { base: { 'grid-column': 'span 2', 'padding-top': '4px' } } } : {}), children: [{ id: id + 't', type: 'text', props: { text: id } }] })) })
  const b = below(d, 'v2')!; d = applyOps(d, b.ops, schema); const g = find(d, 'g')!.node.children!, col = g[1]
  assert.deepEqual(g.map(n => n.id), ['v1', col.id, 'v3']); assert.deepEqual(col.children!.map(n => n.id), ['v2', b.id]); assert.equal(col.styles!.base!.gap, '32px'); assert.equal(col.styles!.mobile!.gap, '16px'); assert.equal(col.styles!.base!['grid-column'], 'span 2')
  assert.equal(col.children![0].styles!.base!['grid-column'], undefined); assert.equal(col.children![1].styles!.base!['padding-top'], '4px'); assert.notEqual(col.children![1].children![0].id, 'v2t'); assert.equal(problem(d, schema), null)
  assert.ok(repeatable(d, 'v1') && repeatable(d, 'v2') && repeatable(d, b.id)); assert.ok(!repeatable(d, 'a') && !repeatable(d, 'r') && !repeatable(d, 'h'))
  const c = below(d, b.id)!; assert.equal(c.ops.length, 1, 'la terza voce entra nella colonna che c\'è già'); d = applyOps(d, c.ops, schema); assert.equal(find(d, col.id)!.node.children!.length, 3); assert.equal(below(d, 'r'), null)
  const G = (t: string, c?: string) => sideways(d, { id: 'q', type: t, props: {}, styles: { base: { ...(t === 'grid' ? { display: 'grid' } : { display: 'flex' }), ...(c ? { 'grid-template-columns': c } : {}) } } }); assert.ok(G('grid', '1fr 2fr')); assert.ok(!G('grid', '1fr')); assert.ok(!G('grid', 'repeat(1, 1fr)')); assert.ok(G('row')); assert.ok(!G('stack'))
})
const voci = () => { const d = base(); d.components = [{ id: 'k', name: 'Fase', root: { id: 'kr', type: 'stack', props: {}, children: [{ id: 'kt', type: 'heading', props: { text: 'T', level: '3' } }, { id: 'kp', type: 'text', props: { text: 'P' } }] } }]; d.pages[0].root.children!.push({ id: 'g', type: 'grid', props: {}, styles: { base: { display: 'grid', 'grid-template-columns': 'repeat(3, minmax(0, 1fr))', gap: '32px' } }, children: ['v1', 'v2', 'v3'].map(id => ({ id, type: 'component', props: { ref: 'k' }, overrides: { kt: { text: id } } })) }); return d }
const kids = (d: CmsDoc, id: string) => find(d, id)!.node.children!.map(c => c.id)
test('incolla un elenco: legge righe, blocchi, fogli e tabelle', () => {
  assert.deepEqual(parseList('- Uno: primo\n- Due – secondo\n3. Tre', 2), [['Uno', 'primo'], ['Due', 'secondo'], ['Tre']]); assert.deepEqual(parseList('Uno\nprima riga\nseconda\n\nDue\naltro', 2), [['Uno', 'prima riga seconda'], ['Due', 'altro']])
  assert.deepEqual(parseList('A\tB\tC\n1\t2\t3', 2), [['A', 'B C'], ['1', '2 3']]); assert.deepEqual(parseList('| A | B |\n|---|---|\n| 1 | 2 |', 2), [['A', 'B'], ['1', '2']]); assert.deepEqual(parseList('Ore 9:30 apertura\nauto-didatta', 2), [['Ore 9:30 apertura'], ['auto-didatta']]); assert.deepEqual(parseList('Uno: x', 1), [['Uno: x']]); assert.deepEqual(parseList('  \n', 2), [])
  const d = voci(), p = pasteList(d, schema, 'v2', [['Primo', 'a'], ['Secondo'], ['Terzo', 'c']], 'sotto', true)!, n = applyOps(d, p.ops, schema), col = kids(n, 'g')[1]
  assert.deepEqual([kids(n, 'g')[0], kids(n, 'g')[2]], ['v1', 'v3']); assert.equal(kids(n, col).length, 3); assert.deepEqual(find(n, col)!.node.children!.map(c => c.overrides!.kt.text), ['Primo', 'Secondo', 'Terzo']); assert.equal(find(n, kids(n, col)[1])!.node.overrides!.kp.text, ''); assert.equal(problem(n, schema), null)
  const m = applyOps(d, pasteList(d, schema, 'v2', [['X'], ['Y']], 'accanto')!.ops, schema); assert.deepEqual(find(m, 'g')!.node.children!.map(c => c.overrides!.kt.text), ['v1', 'v2', 'X', 'Y', 'v3'])
})
test('sposta: sotto una voce affiancata, dentro una colonna, e la colonna vuota sparisce', () => {
  let d = applyOps(voci(), moveTo(voci(), 'v3', { by: 'v2', side: 'after' })!, schema); const col = kids(d, 'g')[1]; assert.deepEqual(kids(d, 'g'), ['v1', col]); assert.deepEqual(kids(d, col), ['v2', 'v3'])
  assert.equal(moveTo(d, 'v3', { parentId: col, index: 1 }), null); assert.equal(moveTo(d, 'g', { parentId: col, index: 0 }), null, 'mai dentro sé stesso')
  d = applyOps(d, moveTo(d, 'v2', { parentId: 'g', index: 0 })!, schema); assert.deepEqual(kids(d, 'g'), ['v2', 'v1', col]); d = applyOps(d, moveTo(d, 'v3', { parentId: 'g', index: 1 })!, schema); assert.deepEqual(kids(d, 'g'), ['v2', 'v3', 'v1']); assert.equal(problem(d, schema), null)
  const e = beside(applyOps(voci(), below(voci(), 'v2')!.ops, schema), 'v2')!; assert.ok(e.ops[0].op === 'node.insert' && e.ops[0].parentId === 'g' && e.ops[0].index === 2)
})
test('colonne: da computer adatta tablet e telefono, su un dispositivo cambia solo quello', () => {
  let d = voci(); const g = () => find(d, 'g')!.node, set = (n: number, v: any) => { d = applyOps(d, [{ op: 'node.update', id: 'g', styles: columnStyles(n, v) }], schema) }
  assert.equal(gridOf(d, 'v1')!.id, 'g'); assert.equal(columnsOf(g(), 'base'), 3); set(4, 'base'); assert.deepEqual((['base', 'tablet', 'landscape', 'mobile'] as const).map(x => columnsOf(g(), x)), [4, 2, 2, 1]); set(2, 'mobile'); assert.deepEqual((['base', 'tablet', 'mobile'] as const).map(x => columnsOf(g(), x)), [4, 2, 2]); g().styles!.base!['grid-template-columns'] = '2fr 1fr'; assert.equal(columnsOf(g(), 'base'), 0)
})

/* ---------- Elenchi, immagini nel layout e strumenti per l'AI ---------- */
import { addEntry, blankEntry, emptied, entryOf, moveEntry, picsIn, removeEntry, swapPics } from './entries.ts'
import { ASSISTANT, check, Draft, runSteps, TOOLS, use } from './agent.ts'
import { SCREENS } from './starters.ts'
import { readFileSync } from 'node:fs'
const withFaq = () => { const d = base(); d.pages[0].root.children!.push({ id: 'fq', type: 'faq', props: { items: [{ q: 'Uno?', a: 'Sì' }, { q: 'Due?', a: 'No' }] } }, { id: 'g', type: 'grid', props: {}, children: [{ id: 'i1', type: 'image', props: { image: { src: '/uploads/a.webp', alt: 'A' } }, styles: { base: { width: '100%' } } }, { id: 'i2', type: 'image', props: { image: { src: '/uploads/b.webp', alt: 'B' } } }, { id: 'i3', type: 'image', props: { image: { src: '', alt: '' } } }] }); return d }
const faq = (d: CmsDoc) => find(d, 'fq')!.node.props.items.map((x: any) => x.q)
test('elenchi: aggiungere, spostare e togliere una voce', () => {
  const d = withFaq(), e = entryOf(d, schema, 'fq', null, 'items.0.a')!; assert.equal(e.index, 0)
  const a = addEntry(d, schema, e), x = applyOps(d, a.ops, schema); assert.deepEqual([a.index, a.first, faq(x)], [1, 'q', ['Uno?', '', 'Due?']]); assert.deepEqual(faq(d), ['Uno?', 'Due?'])
  assert.deepEqual(faq(applyOps(d, addEntry(d, schema, entryOf(d, schema, 'fq')!).ops, schema)), ['Uno?', 'Due?', ''])
  assert.deepEqual(faq(applyOps(d, moveEntry(d, schema, e, 1)!, schema)), ['Due?', 'Uno?']); assert.equal(moveEntry(d, schema, e, 0), null); assert.deepEqual(faq(applyOps(d, removeEntry(d, schema, e), schema)), ['Due?'])
  assert.ok(blankEntry({ q: '', a: '' }, e.field.fields)); assert.ok(!blankEntry({ q: 'x', a: '' }, e.field.fields)); assert.equal(entryOf(d, schema, 'i1'), null)
})
test('immagini: lo scambio non tocca il layout, la copia senza foto lascia i segnaposto', () => {
  const d = withFaq(), g = find(d, 'g')!.node, l = picsIn(d, schema, g); assert.deepEqual(l.map(p => p.src), ['/uploads/a.webp', '/uploads/b.webp', ''])
  const x = applyOps(d, swapPics(d, schema, l[0], l[2]), schema), y = find(x, 'g')!.node.children!; assert.deepEqual(y.map(n => [n.id, n.props.image.src]), [['i1', ''], ['i2', '/uploads/b.webp'], ['i3', '/uploads/a.webp']]); assert.deepEqual(y[0].styles, g.children![0].styles)
  const c = emptied(d, schema, g); assert.equal(c.children!.length, 3); assert.ok(c.children!.every(n => !n.props.image.src)); assert.notEqual(c.id, g.id); assert.equal(g.children![0].props.image.src, '/uploads/a.webp')
  for (const s of SCREENS) { const n = s.make(); assert.ok(picsIn(applyOps(d, [{ op: 'node.insert', parentId: d.pages[0].root.id, node: n }], schema), schema, n).length >= 4) }
})
test('ogni operazione dello studio ha uno strumento per l\'AI', () => {
  const src = readFileSync(new URL('./ops.ts', import.meta.url), 'utf8'), ops = [...src.slice(0, src.indexOf('export const uid')).matchAll(/\{ op: '([\w.0-9]+)'/g)].map(m => m[1]), agent = ['agent', 'entries', 'arrange', 'paste'].map(f => readFileSync(new URL(`./${f}.ts`, import.meta.url), 'utf8')).join('')
  // sostituire tutto il sito resta vietato; file e traduzioni passano da strumenti con controlli loro
  const missing = [...new Set(ops)].filter(o => !['doc.replace', 'asset.add', 'i18n.set'].includes(o) && !agent.includes(`'${o}'`)); assert.deepEqual(missing, []); assert.ok(ops.length > 40)
  assert.equal(new Set(TOOLS.map(t => t.name)).size, TOOLS.length); for (const t of TOOLS) { assert.ok(ASSISTANT.includes(`- ${t.name}{`), t.name); assert.equal(t.input.type, 'object') }
})
test('strumenti: più passi insieme, tutti o nessuno', () => {
  const d = new Draft(withFaq(), schema), r = runSteps([{ tool: 'duplicate_page', input: { page: '/', title: 'Progetto Due', empty: true } }, { tool: 'update_page', input: { page: '$1.id', seo: { title: 'Due' } } }, { tool: 'edit_list', input: { id: 'fq', action: 'add', index: 0, item: { q: 'Tre?', a: 'Forse' } } }, { tool: 'swap_images', input: { a: { id: 'i1', path: 'image' }, b: { id: 'i2', path: 'image' } } }, { tool: 'set_columns', input: { id: 'i1', columns: 4 } }], d) as any
  const p = d.doc.pages.find(x => x.id === r[0].id)!; assert.equal(p.slug, '/progetto-due'); assert.equal(p.seo.title, 'Due'); assert.ok(picsIn(d.doc, schema, p.root).every(x => !x.src)); assert.deepEqual(faq(d.doc), ['Uno?', 'Tre?', 'Due?']); assert.match(find(d.doc, 'g')!.node.styles!.base!['grid-template-columns'], /4/)
  const before = withFaq(), k = new Draft(before, schema); assert.throws(() => runSteps([{ tool: 'edit_list', input: { id: 'fq', action: 'remove', index: 0 } }, { tool: 'remove', input: { id: 'nessuno' } }], k), /Passo 2 \(remove\)[^]*Nessun passo/); assert.deepEqual(faq(before), ['Uno?', 'Due?'])
})
test('strumenti: gli argomenti sbagliati tornano indietro con il motivo', () => {
  const d = new Draft(withFaq(), schema); assert.throws(() => use('move', {}, d), /Manca id/); assert.throws(() => use('set_columns', { id: 'i1', columns: 9 }, d), /tra 1 e 6/); assert.throws(() => use('edit_list', { id: 'fq', action: 'add', item: { boh: 1 } }, d), /"boh"/); assert.throws(() => use('publish', {}, d), /non esiste/); assert.throws(() => use('insert', { parentId: d.doc.pages[0].root.id, node: { type: 'script' } }, d), /non esiste/)
  assert.equal(check({ type: 'object', properties: {}, additionalProperties: false }, { __proto__x: 1 })?.includes('__proto__x'), true); assert.throws(() => use('set_image', { id: 'fq', path: 'image', src: '/x.webp' }, d), /Qui non c'è un'immagine/)
})

/* ---------- Font, Google e Pixel ---------- */
import { firstFonts, fontUses, fontsCss, readFontName } from './fonts.ts'
import { badTrack, canChange, readId, tracks } from './track.ts'
test('font: si sostituisce ovunque, palette e parole comprese', () => {
  let d = base(); d.fonts = [{ id: 'inter', family: 'Inter', category: 'sans', weights: [400, 700], variable: false, italic: false }, { id: 'inter-tight', family: 'Inter Tight', category: 'sans', weights: [400], variable: false, italic: false }, { id: 'suisse', family: 'Suisse', category: 'sans', weights: [600], variable: false, italic: false, faces: [{ url: '/uploads/s.woff', weight: '600', style: 'normal' }] }]
  d.tokens = [{ id: 't', kind: 'font', name: 'Titoli', cssVar: '--font-titoli', value: "'Inter', system-ui, sans-serif" }]; d.type = [{ id: 'h1', name: 'H1', styles: { base: { 'font-family': 'var(--f-inter)' } } }, { id: 'h2', name: 'H2', styles: { base: { 'font-family': 'var(--f-inter-tight)' } } }]; find(d, 'h')!.node.props.text = '[Ciao]{f=--f-inter w=600}'
  assert.deepEqual(fontUses(d, { value: 'var(--f-inter)', family: 'Inter' } as any), { roles: ['Titoli'], styles: ['H1'], places: 1 })
  d = applyOps(d, [{ op: 'font.replace', from: 'inter', to: 'suisse' }], schema); assert.equal(d.tokens[0].value, '"Suisse", sans-serif'); assert.equal(d.type![0].styles.base!['font-family'], 'var(--f-suisse)'); assert.equal(d.type![1].styles.base!['font-family'], 'var(--f-inter-tight)'); assert.equal(find(d, 'h')!.node.props.text, '[Ciao]{f=--f-suisse w=600}')
  assert.equal(problem(d, schema), null); d = applyOps(d, [{ op: 'font.delete', id: 'inter' }], schema); assert.equal(d.fonts!.length, 2); assert.throws(() => applyOps(d, [{ op: 'font.replace', from: 'suisse', to: 'boh' }], schema), /non è nel sito/)
  assert.match(fontsCss(d), /s\.woff"\) format\("woff"\)/); d.fonts![1].faces![0].weight = '600;} body{'; assert.match(problem(d, schema)!, /peso non valido/)
  assert.deepEqual(['Suisse-SemiBoldItalic.woff2', 'Inter[opsz,wght].ttf', 'Blackletter-Regular.woff2', 'SuisseBold.woff'].map(readFontName), [{ family: 'Suisse', weight: '600', italic: true }, { family: 'Inter', weight: '100 900', italic: false }, { family: 'Blackletter', weight: '400', italic: false }, { family: 'Suisse', weight: '700', italic: false }])
})
test('Google e Pixel: dal codice incollato resta solo l\'id, il resto non passa', () => {
  assert.equal(readId('google', '<meta name="google-site-verification" content="abcDEF_123-abcDEF_123-xyz" />'), 'abcDEF_123-abcDEF_123-xyz'); assert.equal(readId('ga', "gtag('config', 'G-AB12CD34EF');"), 'G-AB12CD34EF'); assert.equal(readId('pixel', "fbq('init', '1234567890123456'); fbq('track', 'PageView');"), '1234567890123456'); assert.equal(readId('gtm', "})(window,document,'script','dataLayer','GTM-ABC1234');"), 'GTM-ABC1234'); assert.equal(readId('ga', 'ciao'), null); assert.equal(readId('ga', ' '), '')
  assert.equal(badTrack({ ga: 'G-AB12CD34EF', privacy: 'page:home', consent: false, text: 'x' }), null)
  for (const t of [{ ga: "G-1';alert(1)//" }, { google: '"><script>' }, { pixel: 12 }, { privacy: 'javascript:alert(1)' }, { privacy: '//male.it' }, { boh: 'x' }, { consent: 'no' }]) assert.ok(badTrack(t as any), JSON.stringify(t))
  const d = base(); d.site.track = { ga: 'G-<x>' }; assert.ok(problem(d, schema)); d.site.track = { google: 'abcDEF_123-abcDEF_123-xyz' }; assert.equal(problem(d, schema), null); assert.equal(tracks(d.site.track), false); assert.equal(canChange(d), false)
  // chi mette questi codici riceve i dati di chi visita: né l'AI né chi modifica solo i contenuti
  for (const r of ['ai', 'content'] as const) assert.ok(guard(base(), d, r)); assert.equal(guard(base(), d, 'full'), null)
  const e = base(); e.pages[0].seo.event = 'Lead'; assert.equal(problem(e, schema), null); (e.pages[0].seo as any).event = 'x);alert(1'; assert.ok(problem(e, schema))
})

test('font: ripiego misurato, solo per i file nel sito, e due file soltanto da chiedere subito', () => {
  const d = base(), face = (weight: string, range?: string, style = 'normal') => ({ url: `/uploads/${weight.replace(' ', '-')}${style}${range ? 'r' : ''}.woff2`, weight, style, ...(range ? { range } : {}) })
  d.fonts = [{ id: 'prova', family: 'Prova', category: 'sans', weights: [400], variable: true, italic: true, faces: [face('400 700', 'U+0100-02BA'), { ...face('400 700', 'U+0000-00FF'), url: '/uploads/latino.woff2' }, face('400 700', 'U+0000-00FF', 'italic')], fit: [96.4, 98.2, 24] }]
  d.tokens = [...d.tokens.filter(t => t.kind !== 'font'), { id: 'a', name: 'Titoli', kind: 'font', cssVar: '--font-a', value: 'var(--f-prova)' }, { id: 'b', name: 'Testi', kind: 'font', cssVar: '--font-b', value: "'Prova', sans-serif" }]
  assert.deepEqual(firstFonts(d), ['/uploads/latino.woff2'])
  const css = fontsCss(d); assert.match(css, /font-family:"Prova ripiego";src:local\("Arial"\);size-adjust:96\.4%;ascent-override:98\.2%;descent-override:24%/); assert.match(css, /--f-prova:"Prova","Prova ripiego",sans-serif/)
  assert.equal(problem(d, schema), null)
  for (const fit of [[1, 2], ['1%;}body{', 1, 1], [-1, 1, 1], [9999, 1, 1]]) { d.fonts[0].fit = fit as any; assert.ok(problem(d, schema), JSON.stringify(fit)) }
  // senza file nel sito non c'è niente da misurare né da anticipare
  d.fonts[0].fit = [96, 98, 24]; d.fonts[0].faces = undefined; assert.deepEqual(firstFonts(d), []); assert.doesNotMatch(fontsCss(d), /ripiego/)
})

test('curve: uguali a quelle di GSAP, e ritoccabili con le maniglie', async () => {
  const { gsap } = await import('gsap'), { CustomEase } = await import('gsap/CustomEase'); gsap.registerPlugin(CustomEase)
  for (const [e] of [...CURVES, ['power1.in'], ['power4.inOut'], ['sine.inOut'], ['circ.out'], ['expo.inOut'], ['back.in(3)'], ['power2']]) {
    const mine = easeFn(e)!, real = gsap.parseEase(e); for (let t = 0; t <= 1.0001; t += .05) assert.ok(Math.abs(mine(Math.min(1, t)) - real(Math.min(1, t))) < .002, `${e} a ${t.toFixed(2)}: ${mine(t)} e ${real(t)}`)
  }
  const c = CustomEase.create('', '0.16,1,0.3,1') as (t: number) => number; for (let t = 0; t <= 1; t += .05) assert.ok(Math.abs(easeFn('0.16,1,0.3,1')!(t) - c(t)) < .02)
  assert.deepEqual(bezOf('cubic-bezier(.2, 1.4, .3, 1)'), [.2, 1.4, .3, 1]); assert.equal(bezText([.2, 1.4, .3, 1]), '0.2,1.4,0.3,1')
  for (const x of ['1,2,3', 'a,b,c,d', 'boh.out', 'constructor', '']) { assert.equal(bezOf(x), null); assert.equal(easeFn(x), null) }
  assert.equal(nearBez('bounce.out'), null); assert.ok(nearBez('power3.out')); assert.deepEqual(nearBez('power2.inOut'), [.65, 0, .35, 1])
  // la Bézier di partenza deve somigliare alla curva che sostituisce
  for (const e of ['power1.in', 'power2.inOut', 'power3.out', 'power4.inOut', 'sine.out', 'expo.out', 'circ.inOut', 'back.out(1.7)']) for (let t = 0; t <= 1; t += .1) assert.ok(Math.abs(easeFn(bezText(nearBez(e)!))!(t) - easeFn(e)!(t)) < .12, `${e} a ${t}`)
  assert.deepEqual(barsOf({ delay: .5, duration: 1, steps: [{ gap: -.25, duration: .5 }] }), [{ from: .5, to: 1.5 }, { from: 1.25, to: 1.75 }])
})
test('interazioni su una parte sola: selettore sicuro e controllo', () => {
  const d = base(), n = d.pages[0].root.children![0], m = { id: 'm1', trigger: 'load', target: 'self', vars: { opacity: 0 }, duration: 1, delay: 0, stagger: 0, ease: 'none' } as any
  n.motion = [{ ...m, part: 'title' }]; assert.equal(problem(d, schema), null); assert.deepEqual(hiddenBefore(motionItems([n])), [`.n-${n.id} [data-field='title']`])
  n.motion = [{ ...m, part: 'items.*.name' }]; assert.equal(problem(d, schema), null); assert.deepEqual(hiddenBefore(motionItems([n])), [`.n-${n.id} [data-field^='items.'][data-field$='.name']`])
  for (const part of ['title"]{}', '<b>', '', "a'b", 7, 'a b']) { n.motion = [{ ...m, part } as any]; assert.ok(problem(d, schema), String(part)) }
})
test('contatti: link giusti, letti dal sito, niente indirizzi pericolosi', () => {
  const h = (kind: any, value: string) => contactHref({ id: 'c', kind, value })
  assert.equal(h('phone', '+39 0883 12.34.56'), 'tel:+390883123456'); assert.equal(h('phone', '0039 333 1'), 'tel:+393331'); assert.equal(h('phone', 'ciao'), '')
  assert.equal(h('email', 'a@b.it'), 'mailto:a@b.it'); assert.equal(h('email', 'a@b'), ''); assert.equal(h('whatsapp', '+39 333 1234567'), 'https://wa.me/393331234567')
  assert.equal(h('instagram', '@orto.studio'), 'https://www.instagram.com/orto.studio'); assert.equal(h('linkedin', 'linkedin.com/in/ada'), 'https://linkedin.com/in/ada')
  for (const x of ['javascript:alert(1)', 'data:text/html,x', '//male.it', 'https://a.it/"><b>', '<b>']) for (const k of ['link', 'instagram', 'whatsapp', 'email', 'phone']) assert.ok(!/^(javascript|data|\/\/)|["<>]/i.test(h(k, x)), `${k} ${x}`)
  assert.deepEqual(readContact('https://www.instagram.com/orto/'), { kind: 'instagram', value: 'https://www.instagram.com/orto/' })
  for (const x of ['https://www.instagram.com/p/abc', 'https://www.facebook.com/sharer/sharer.php?u=x', 'https://example.it', '/chi-siamo', 'mailto:a@b.it?subject=x']) assert.equal(readContact(x), null, x)
  assert.deepEqual(strayContacts(base(), [{ href: 'tel:+390883123456', label: 'Chiama' }, { href: 'tel:0883123456', label: '0883 123456' }]), [{ contact: { kind: 'phone', value: '0883 123456' }, hrefs: ['tel:+390883123456', 'tel:0883123456'] }])
})
test('contatti: si cambiano una volta sola, nei link e nel testo', () => {
  let d = base(); const btn = () => find(d, 'b')!.node
  btn().props.link = { href: 'tel:+390883123456' }; find(d, 'h')!.node.props.text = 'Chiama 0883 123456'
  d = applyOps(d, [{ op: 'contact.set', contact: { id: 'tel', kind: 'phone', value: '0883 123456' }, hrefs: ['tel:+390883123456'] }], schema)
  assert.equal((btn().props.link as any).href, 'contact:tel'); assert.equal(resolveHref(d, 'contact:tel'), 'tel:0883123456'); assert.equal(problem(d, schema), null)
  d = applyOps(d, [{ op: 'contact.set', contact: { id: 'tel', kind: 'phone', value: '080 999888' } }], schema)
  assert.equal(resolveHref(d, 'contact:tel'), 'tel:080999888'); assert.equal(find(d, 'h')!.node.props.text, 'Chiama 080 999888'); assert.equal(contactText(d.contacts![0]), '080 999888')
  d = applyOps(d, [{ op: 'contact.set', contact: { id: 'ig', kind: 'instagram', value: '@orto' } }, { op: 'contact.move', id: 'ig', index: 0 }], schema); assert.deepEqual(d.contacts!.map(c => c.id), ['ig', 'tel'])
  assert.deepEqual([entityOf(d).phone, entityOf(d).sameAs], ['080 999888', ['https://www.instagram.com/orto']])
  const online = base(), l = changes(online, d); assert.ok(l.some(c => /ontatti/.test(JSON.stringify(c))), JSON.stringify(l)); assert.equal(compose(online, d, null).contacts!.length, 2)
  d = applyOps(d, [{ op: 'contact.delete', id: 'tel' }], schema); assert.ok(!JSON.stringify(d.pages).includes('contact:tel')); assert.equal(problem(d, schema), null)
  assert.ok(problem({ ...d, contacts: [{ id: 'x', kind: 'boh' as any, value: '1' }] }, schema)); assert.ok(problem({ ...d, contacts: [{ id: '"><', kind: 'phone', value: '1' }] }, schema))
})
test('colonne: guida scelta a mano ed elenchi delle sezioni a codice', () => {
  let d = applyOps(base(), [{ op: 'site.update', site: { grid: { base: { cols: 12, side: 60 } } } }], schema); assert.equal(problem(d, schema), null); assert.deepEqual(d.site.grid, { base: { cols: 12, side: 60 } })
  assert.equal(applyOps(d, [{ op: 'site.update', site: { grid: {} } }], schema).site.grid, undefined)
  for (const g of [{ boh: {} }, { base: { cols: -1 } }, { base: { cols: '1;}' } }, { base: { x: 1 } }, []]) assert.ok(problem({ ...d, site: { ...d.site, grid: g as any } }, schema), JSON.stringify(g))
  const n = d.pages[0].root.children![0]; n.parts = { 'items.#': { base: { 'grid-template-columns': 'repeat(2, minmax(0, 1fr))' } } }
  assert.equal(problem(d, schema), null); const css = pageCss(d, d.pages[0].root); assert.ok(css.includes('[data-field^="items.0."]') && css.includes('repeat(2'), css.slice(-600))
  n.parts = { 'items"].#': {} } as any; assert.ok(problem(d, schema))
})
test('file: cartelle e sottocartelle, senza toccare gli indirizzi', () => {
  const file = (id: string) => ({ op: 'asset.add', asset: { id, name: `${id}.webp`, url: `/uploads/${id}.webp`, type: 'image', size: 1 } }) as const, set = (id: string, name: string, parent?: string) => ({ op: 'folder.set', folder: { id, name, ...(parent ? { parent } : {}) } }) as const, run = (d: CmsDoc, ...ops: any[]) => applyOps(d, ops, schema)
  let d = run(base(), file('a'), file('b'), file('c'), set('p', 'Progetti'), set('q', 'Casa Lella', 'p'), set('r', 'Dettagli', 'q'), { op: 'asset.move', ids: ['a', 'b'], folder: 'r' })
  assert.deepEqual(folderList(d).map(n => [n.path, n.own.length, n.total, n.depth]), [['Progetti', 0, 2, 0], ['Progetti/Casa Lella', 0, 2, 1], ['Progetti/Casa Lella/Dettagli', 2, 2, 2]]); assert.equal(problem(d, schema), null); assert.equal(d.assets.find(a => a.id === 'a')!.url, '/uploads/a.webp')
  assert.throws(() => run(d, set('p', 'Progetti', 'r')), /dentro sé/); assert.throws(() => run(d, set('x', 'casa lella', 'p')), /già una cartella/); for (const n of ['', ' ', 'a/b', '<b>', 'x'.repeat(61)]) assert.throws(() => run(d, set('x', n))); assert.throws(() => run(d, { op: 'asset.move', ids: ['a'], folder: 'boh' }))
  const up = run(d, { op: 'folder.delete', id: 'q' }); assert.deepEqual(folderList(up).map(n => [n.path, n.total]), [['Progetti', 2], ['Progetti/Dettagli', 2]])
  const none = run(d, { op: 'folder.delete', id: 'r' }, { op: 'folder.delete', id: 'q' }, { op: 'folder.delete', id: 'p' }); assert.equal(none.folders, undefined); assert.equal(none.assets.length, base().assets.length + 3); assert.ok(none.assets.every(a => !a.folder))
  assert.ok(problem({ ...d, folders: [{ id: 'x', name: '<img>' }] }, schema)); assert.equal(guard(d, up, 'content'), null)
  // due persone insieme: una rinomina, l'altra elimina; e un cerchio non blocca l'albero
  assert.equal(folderList({ ...d, folders: [{ id: 'p', name: 'A', parent: 'q' }, { id: 'q', name: 'B', parent: 'p' }] }).length, 2); assert.equal(loose({ ...d, folders: [] }).length, d.assets.length)
  assert.deepEqual(folderAt(d, 'progetti/Nuova/Sotto', () => 'n').make.map(f => [f.name, f.parent]), [['Nuova', 'p'], ['Sotto', 'n']])
})
test('foto: che misure ci vogliono in un posto, senza mai rifiutare', () => {
  const a = (width: number, height: number, url = '/uploads/x.webp', focus?: [number, number]) => ({ width, height, url, focus }), s = { w: 600, h: 400 }
  assert.deepEqual([advise(s).ratio, advise(s).w, advise(s).h, advise(s).state], ['3:2', 1200, 800, undefined]); assert.equal(advise(s, a(1200, 800)).state, 'ok'); assert.equal(advise(s, a(700, 467)).state, 'soft'); assert.equal(advise(s, a(300, 200)).state, 'small')
  const cut = advise(s, a(2000, 2000)); assert.equal(cut.state, 'cut'); assert.match(cut.note!, /67%.*punto focale/); assert.ok(!/punto focale/.test(advise(s, a(2000, 2000, '/x.webp', [10, 10])).note!)); assert.equal(advise({ ...s, whole: true }, a(2000, 2000)).state, 'empty')
  const free = advise({ ...s, free: true }, a(1200, 3000)); assert.deepEqual([free.h, free.ratio, free.state], [null, '', 'ok']); assert.equal(advise(s, a(30, 20, '/x.svg')).state, 'ok')
  const big = advise({ w: 1920, h: 1080 }); assert.deepEqual([big.ratio, big.w, big.h], ['16:9', 2560, 1440]); assert.equal(advise({ w: 1920, h: 1080 }, a(2560, 1440)).state, 'ok'); assert.deepEqual([ratioName(381, 458), ratioName(1000, 750), ratioName(1000, 770), ratioName(1000, 371)], ['5:6', '4:3', 'circa 4:3', ''])
})

/* ---------- Statistiche ---------- */
import { attention, badBanner, badStats, brief, contacts, counting, daysBack, detail, digest, forms, goalCount, keyName, knownIn, only, readHit, sectionsOf, siteName, sum, type Row, type Totals, type Visit } from './stats.ts'
import { asks } from './track.ts'
const hitDoc = () => { const d = base(); d.pages[0].root.children!.push({ id: 'modulo', type: 'container', name: 'Contattaci', props: {} }); return d }
const tot = (rows: Row[]): Totals => ({ rows, days: [] }), row = (k: Row['k'], e: string, n: number, s = 0, d: Row['d'] = 'd', p = 'home'): Row => ({ p, k, e, d, n, s })
test('statistiche: dal messaggio passa solo ciò che esiste nel sito', () => {
  const d = hitDoc(), known = knownIn(d), home = d.pages[0].id, ok = { p: home, d: 'm', n: 1, t: 12, r: 'www.google.com', x: 1, s: [['h', 5, 1]], c: [['clk', 'b', 2], ['out', 'wa', 1], ['fs', 'modulo|form:1', 1]] }
  const r = readHit(ok, known)!; assert.deepEqual(r.rows.map(x => [x.k, x.e, x.n, x.s]), [['view', '', 1, 12], ['arr', 'google.com', 1, 0], ['exit', '', 1, 0], ['sec', 'h', 1, 5], ['clk', 'b', 2, 0], ['out', 'wa', 1, 0], ['fs', 'modulo|form:1', 1, 0]]); assert.equal(r.visit, null)
  for (const bad of [null, 1, [], {}, { ...ok, p: 'nessuna' }, { ...ok, p: '__proto__' }, { ...ok, d: 'x' }, { ...ok, p: home + ' x' }]) assert.equal(readHit(bad, known), null, JSON.stringify(bad))
  const evil = readHit({ ...ok, t: 1e9, r: '<script>alert(1)</script>', s: [['inventato', 9, 1], ['h', -5, 1], 'x', ['h"><img', 1, 1]], c: [['clk', 'b', 1e9], ['clk', 'b|<b>', 1], ['boh', 'b', 1], ['out', 'javascript:alert(1)', 1], ['clk', { a: 1 }, 1]] }, known)!
  assert.ok(!/script|img|javascript|inventato/.test(JSON.stringify(evil))); assert.equal(evil.rows.find(x => x.k === 'clk')!.n, 50); assert.equal(evil.rows.find(x => x.k === 'view')!.s, 3600); assert.equal(evil.rows.find(x => x.k === 'arr')!.e, 'diretto')
  assert.ok(readHit({ ...ok, s: Array(5000).fill(['h', 1, 1]), c: Array(5000).fill(['clk', 'b', 1]) }, known)!.rows.length < 200)
  const v = { n: 1, v: 'a'.repeat(16), s: 'b'.repeat(16), p: home, o: ['h', 'finta'], k: [['b', 50, 400, 1]], f: [['modulo|form:1', 'email'], ['modulo|form:1', 'ciao mondo <b>']] }
  assert.deepEqual((({ ord, pts, stop }) => [ord, pts, stop])(readHit({ ...ok, v }, known)!.visit!), [['h'], [['b', 50, 100, 1]], [['modulo|form:1', 'email']]]); assert.equal(readHit({ ...ok, v: { ...v, v: 'mario@rossi.it' } }, known)!.visit, null)
})
test('statistiche: somme, moduli, obiettivi, attenzione e nomi', () => {
  const d = hitDoc(), home = d.pages[0].id, R = (k: Row['k'], e: string, n: number, s = 0, dv: Row['d'] = 'd') => row(k, e, n, s, dv, home)
  const rows = [R('view', '', 80, 800), R('view', '', 20, 100, 'm'), R('arr', 'google.it', 60), R('sec', 'h', 50, 500), R('clk', 'b', 9), R('out', 'wa', 3), R('out', 'example.org', 4), R('fs', 'modulo|form:1', 30), R('fi', 'modulo|form:1', 10), R('fo', 'modulo|form:1', 6)]
  assert.deepEqual(forms(rows)[0], { key: 'modulo|form:1', seen: 30, started: 10, sent: 6, sure: false, outside: false }); const sure = forms([...rows, R('fk', 'modulo|form:1', 4)])[0]; assert.deepEqual([sure.sent, sure.sure], [4, true])
  const g = (on: any, target: string) => goalCount(rows, { id: 'g', name: 'x', on, target }); assert.deepEqual([g('click', 'b'), g('out', 'any'), g('out', 'example.org'), g('page', home), g('form', 'any'), g('section', 'h'), g('click', 'nessuno')], [9, 3, 4, 100, 6, 50, 0])
  assert.equal(contacts(rows), 9); assert.equal(sum(only(tot(rows), 'm').rows, 'view'), 20); const a = attention(d, schema, home, rows).find(x => x.id === 'h'); if (a) assert.deepEqual([a.reach, a.secs], [.5, 10]); assert.ok(sectionsOf(d, schema, d.pages[0]).length)
  assert.equal(keyName(d, schema, 'sparito').gone, true); assert.equal(keyName(d, schema, 'modulo|form:preventivo').name, 'Preventivo'); assert.equal(siteName('l.instagram.com'), 'Instagram'); assert.equal(siteName('google.it'), 'Google')
  const b = brief(d, schema, tot(rows), tot([R('arr', 'diretto', 30)]), 30); assert.equal(b.arrivals, 60); assert.match(b.words, /60 visite.*100% in più.*9 volte/); assert.deepEqual(Object.keys(b).sort(), ['arrivals', 'before', 'click', 'contacts', 'device', 'page', 'words']); assert.match(brief(d, schema, tot([]), tot([]), 7).words, /nessuna visita/)
})
test('statistiche con consenso: escono solo somme, mai i codici', () => {
  const v = (at: number, who: string, s: string, p: string, prev = '', n: 0 | 1 = 1): Visit => ({ at, n, v: who.repeat(16), s: s.repeat(16), p, d: 'd', prev, ref: prev ? '' : 'google.com', ord: ['h', 'b'], pts: [['b', 1, 2, 0]], stop: [['m|form:1', 'email']] })
  const l = [v(1, 'a', '1', 'home'), v(2, 'a', '1', 'chi', 'home'), v(3, 'a', '2', 'home'), v(4, 'c', '3', 'home'), v(5, 'c', '3', 'home', '', 0)], r = detail(l, [{ id: 'g', name: 'Chi', on: 'page', target: 'chi' }], 100)
  assert.deepEqual([r.views, r.people, r.back, r.visits], [4, 2, 1, 3]); assert.deepEqual(r.paths, [{ from: 'home', to: 'chi', n: 1 }]); assert.deepEqual(r.goals.g, [{ ref: 'google.com', n: 1 }]); assert.deepEqual(r.stops, [{ form: 'm|form:1', field: 'email', n: 5 }])
  const out = JSON.stringify([r, digest(hitDoc(), schema, { days: ['2026-01-01'], now: tot([]), before: tot([]), detail: r })]); assert.ok(!/a{16}|c{16}|1{16}|3{16}/.test(out))
})
test('statistiche: impostazioni, banner, permessi e pubblicazione', () => {
  const goal = { id: 'g', name: 'WhatsApp', on: 'out' as const, target: 'wa' }, d = applyOps(base(), [{ op: 'goal.set', goal }], schema); assert.equal(problem(d, schema), null); assert.deepEqual(d.site.stats, { goals: [goal] })
  assert.equal(applyOps(d, [{ op: 'goal.delete', id: 'g' }], schema).site.stats, undefined); assert.equal(asks(d), null)
  for (const s of [{ base: 'x' }, { detail: 'si' }, { days: 7 }, { goals: [{ ...goal, target: 'javascript:1' }] }, { goals: [{ ...goal, name: '' }] }, { boh: 1 }, []]) assert.ok(badStats(s as any), JSON.stringify(s))
  for (const b of [{ bg: 'red;}</style>' }, { font: 'url(x)' }, { place: 'top' }, { size: 900 }, { texts: { it: { text: 1 } } }, { texts: { it: { boh: 'x' } } }, { onclick: 'x' }]) assert.ok(badBanner(b as any), JSON.stringify(b)); assert.equal(badBanner({ bg: 'var(--carta)', accent: '#ff5a5a', button: 'round', texts: { it: { yes: 'Va bene' } } }), null)
  // l'AI gestisce gli obiettivi, non cosa si raccoglie; chi ha solo i contenuti non tocca niente
  assert.equal(guard(base(), d, 'ai'), null); for (const site of [{ stats: { detail: true } }, { stats: { base: 'off' as const } }, { banner: { place: 'bar' as const } }]) { const x = applyOps(base(), [{ op: 'site.update', site }], schema); assert.ok(guard(base(), x, 'ai'), JSON.stringify(site)); assert.ok(guard(base(), x, 'content')); assert.equal(changes(base(), x).length, 1) } assert.ok(guard(base(), d, 'content'))
  assert.equal(changes(base(), d).length, 0); assert.deepEqual(compose(base(), d, []).site.stats?.goals, [goal])
  const more = applyOps(d, [{ op: 'site.update', site: { stats: { ...d.site.stats, detail: true } } }], schema); assert.deepEqual(asks(more), { stats: true, marketing: false, others: false }); assert.equal(compose(d, more, []).site.stats?.detail, undefined)
  const k = new Draft(hitDoc(), schema); use('set_goal', { name: 'Home', on: 'page', target: '/' }, k); assert.equal(k.doc.site.stats!.goals![0].target, k.doc.pages[0].id); assert.throws(() => use('set_goal', { name: 'x', on: 'click', target: 'mai' }, k), /non trovato/); use('delete_goal', { id: k.doc.site.stats!.goals![0].id }, k); assert.equal(k.doc.site.stats, undefined)
})

test('statistiche: si parte solo dopo una scelta, e nessun giorno si perde col cambio dell\'ora', () => {
  assert.deepEqual([undefined, {}, { detail: true }, { base: 'off' as const }, { base: 'on' as const }, { base: 'consent' as const }].map(s => counting(s)), [false, false, false, false, true, true])
  assert.equal(badStats({ base: 'on' }), null); const x = applyOps(base(), [{ op: 'site.update', site: { stats: { base: 'on' } } }], schema); assert.ok(guard(base(), x, 'ai')); assert.equal(changes(base(), x).length, 1); assert.equal(asks(x), null)
  assert.match(JSON.stringify(digest(base(), schema, { days: ['2026-01-01'], now: tot([]), before: tot([]) })), /raccolta è spenta/)
  for (const t of ['2026-12-29T23:30:00Z', '2026-07-01T22:30:00Z', '2026-04-10T21:30:00Z', '2026-03-29T00:30:00Z', '2026-10-25T01:30:00Z']) { const l = daysBack(730, Date.parse(t)); assert.equal(new Set(l).size, 730, t); assert.equal(l.at(-1), new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Rome' }).format(Date.parse(t))) }
})

test('sezioni importate: gli elenchi dello studio tornano come li vuole il codice', async () => {
  const { voci, campo } = await import('../runtime/voci.ts')
  const l = [{ id: 'a', titolo: 'Uno', foto: { src: '/a.jpg', alt: '' }, link: { href: '/x' }, tag: 'uno, due', sotto: [{ testo: 'Sì' }] }, { id: 'a', titolo: 'Due', foto: { src: '' }, link: { href: '#' }, tag: '', sotto: [] }]
  const form = { id: 'id', foto: 'image', link: 'link', tag: 'words', sotto: 'texts' } as const, r = voci(l, form, 'schede', 1, ['link'])
  assert.deepEqual([r[0].foto, r[0].link, r[0].tag, r[0].sotto], ['/a.jpg', '/x', ['uno', 'due'], ['Sì']])
  // una voce copiata ha lo stesso codice interno: deve diventare unico. Un campo che poteva mancare torna a mancare
  assert.notEqual(r[0].id, r[1].id); assert.equal(r[1].link, undefined); assert.match(r[1].foto, /^data:image/)
  assert.equal(voci(l, form, 'schede', 1), r); assert.equal(campo(r[1], 'titolo'), 'schede.1.titolo'); assert.equal(campo({ titolo: 'x' }, 'titolo'), undefined)
  // il codice che legge sempre la prima voce non si rompe con l'elenco vuoto
  assert.equal(voci([], form, 'schede', 1).length, 1); assert.equal(voci(undefined, 'texts', 'x').length, 0)
  const nest = voci([{ nome: 'A', voci: [{ k: 'x', u: { href: '/k' } }] }], { voci: { list: { u: 'link' } } }, 'col'); assert.equal(nest[0].voci[0].u, '/k'); assert.equal(campo(nest[0].voci[0], 'k'), 'col.0.voci.0.k')
})
test('stili di testo: H2 non cambia le sue varianti', async () => {
  const { typeSelector } = await import('./typography.ts')
  // la seconda metà vale solo nelle sezioni scritte a codice, dove il titolo ha già una classe sua
  const s = (id: string, all?: string[]) => typeSelector(id, all).replace(/,\.t-([\w-]+)\.t-\1:where\(:not\(\[class\^="n-"\]\):not\(\[class\*=" n-"\]\)\)$/, '')
  assert.notEqual(s('h2'), typeSelector('h2')); assert.equal(s('h2'), 'h2,.t-h2'); assert.equal(s('h2', ['h2', 'h3-2']), 'h2,.t-h2')
  assert.equal(s('h2', ['h2', 'h2-2']), 'h2:where(:not([class*="t-h2-"])),.t-h2'); assert.equal(s('h2-2', ['h2', 'h2-2']), '.t-h2-2')
})
test('stili di testo: misure su desktop e su telefono', async () => {
  const { sulDispositivo } = await import('./typography.ts'), t: TypeStyle = { id: 'h1', name: 'H1', styles: { base: {} }, da: { base: { 'font-size': '120px', 'font-weight': '400' }, tablet: { 'font-size': '80px' } }, px: { base: 120, tablet: 95.9, mobile: 72 } }
  assert.deepEqual([sulDispositivo(t, 'base').px, sulDispositivo(t, 'mobile').px, sulDispositivo(t, 'mobile').peso], [120, 72, '400'])
  // cambiando il desktop il telefono tiene la misura che il codice gli dà; se il codice ne ha una sola, la segue. Una solo per il telefono non tocca il desktop
  const grande = { ...t, styles: { base: { 'font-size': '4rem' } } }, uno = { ...grande, da: { base: { 'font-size': '120px' } }, px: { base: 120 } }; assert.deepEqual([sulDispositivo(grande, 'base').px, sulDispositivo(grande, 'mobile').px, sulDispositivo(uno, 'mobile').px], [64, 72, 64])
  const { typeCss } = await import('./css.ts'), css = (x: TypeStyle) => typeCss({ ...base(), type: [x] }); assert.match(css(grande), /@media[^{]*991[^{]*\{[^@]*font-size:80px/); assert.doesNotMatch(css(uno), /@media[^{]*\{[^@]*font-size/); assert.doesNotMatch(css(t), /font-size/)
  // clamp: si adatta da sola, quindi tablet e telefono restano com'erano
  assert.match(css({ ...uno, da: { base: { 'font-size': 'clamp(64px, 8vw, 120px)' } }, px: { base: 102.4, mobile: 64 } }), /@media[^{]*991[^{]*\{[^@]*font-size:clamp\(64px, 8vw, 120px\)/)
  const m = { ...t, styles: { base: {}, mobile: { 'font-size': '40px' } } }; assert.deepEqual([sulDispositivo(m, 'base').px, sulDispositivo(m, 'mobile').px], [120, 40])
  assert.equal(sulDispositivo({ ...uno, styles: { base: { 'font-size': 'clamp(2rem, 1rem + 5vw, 6rem)' } } }, 'mobile').px, 35.5)
  assert.equal(sulDispositivo({ ...t, px: { landscape: 42 } }, 'base').via, true); assert.equal(sulDispositivo({ ...t, px: { base: 100, tablet: 0 } }, 'mobile').px, null)
})
test('titoli: più aspetti dello stesso livello si vedono, si unificano e si separano', async () => {
  const { aspetto, doppioni } = await import('./typography.ts'), { typeCss } = await import('./css.ts')
  const type: TypeStyle[] = [{ id: 'h2', name: 'H2', styles: { base: {} }, da: { base: { 'font-size': '48px' }, mobile: { 'font-size': '30px' } } }, { id: 'h2-2', name: 'H2 piccolo', styles: { base: {} }, da: { base: { 'font-size': '23px' } } }, { id: 'h2-3', name: 'H2 grande', styles: { base: { 'font-size': '90px' } }, da: { base: { 'font-size': '80px', 'font-weight': '700' }, tablet: { 'font-size': '60px' } } }]
  let d = applyOps(base(), [{ op: 'type.set', styles: type }], schema); assert.deepEqual(doppioni(d.type).map(x => x.altri.length), [2]); assert.equal(typeCss(d).includes('23px'), false) // l'importazione non cambia niente a schermo
  assert.deepEqual(aspetto(type[2]), { base: { 'font-size': '90px', 'font-weight': '700' }, tablet: { 'font-size': '60px' } })
  const u = applyOps(d, [{ op: 'type.unify', ids: ['h2-2'], to: 'h2' }], schema); assert.match(typeCss(u), /\.t-h2-2\{font-size:48px\}|\.t-h2-2[^{]*\{font-size:48px\}/); assert.match(typeCss(u), /@media[^{]*\{[^@]*\.t-h2-2[^{]*\{font-size:30px\}/); assert.equal(doppioni(u.type)[0].altri.length, 1)
  // vale l'aspetto di una variante: lo prende il livello, e con lui tutti
  const v = applyOps(u, [{ op: 'type.unify', ids: ['h2-3'], to: 'h2', look: 'h2-3' }], schema); assert.equal(v.type![0].styles.base!['font-size'], '90px'); assert.equal(doppioni(v.type).length, 0); assert.equal(typeCss(v).match(/font-size:90px/g)!.length, 3)
  const w = applyOps(v, [{ op: 'type.unify', ids: ['h2-2', 'h2-3'], to: null }], schema); assert.equal(w.type!.some(t => t.come), false)
  assert.equal(doppioni(applyOps(d, [{ op: 'type.keep', ids: ['h2-2', 'h2-3'], ok: true }], schema).type).length, 0)
  assert.throws(() => applyOps(v, [{ op: 'type.unify', ids: ['h2'], to: 'h2-2' }], schema)); assert.throws(() => applyOps(d, [{ op: 'type.unify', ids: ['h2'], to: 'h2' }], schema))
  assert.throws(() => applyOps(applyOps(d, [{ op: 'type.unify', ids: ['h2-2'], to: 'h2-3' }], schema), [{ op: 'type.delete', id: 'h2-3' }], schema))
})

test('importazione intera: i dati del codice diventano campi e tornano uguali', async () => {
  const { dato, distendi, leggi } = await import('./forma.ts')
  const progetti = { uno: { title: 'Uno', desktop: { src: '/a.avif', blur: '/a-blur.avif', w: 3 }, codice: 'x-1' }, due: { title: 'Due', desktop: { src: '/b.avif' } }, tre: { title: 'Tre', desktop: { src: '/c.avif' } } }
  const p = leggi(progetti, 'progetti')!; assert.equal(p.field.type, 'list'); assert.equal(p.value[1]._k, 'due')
  // senza modifiche torna lo stesso oggetto: le animazioni non ripartono
  assert.equal(dato({ progetti: p.value }, 'progetti', progetti), progetti)
  const v = structuredClone(p.value); v[0].title = 'Nuovo'; v[0].desktop = { src: '/z.avif', alt: '' }
  const r = dato({ progetti: v }, 'progetti', progetti); assert.equal(r.uno.title, 'Nuovo'); assert.equal(r.uno.desktop.src, '/z.avif'); assert.equal(r.uno.desktop.blur, '/z.avif'); assert.equal(r.uno.codice, 'x-1'); assert.equal(r.due, progetti.due)
  // riordinare, togliere e aggiungere voci
  const l = [{ id: 'a', t: 'x' }, { id: 'b', t: 'y' }], voci = [{ _i: 1, t: 'y' }, { _i: 0, t: 'x' }, { t: 'z' }]
  assert.deepEqual(dato({ l: voci }, 'l', l).map((x: any) => x.id), ['b', 'a', 'a-3'])
  // foto e video nello stesso elenco, con l'anteprima e il segno che li seguono
  const s = [{ src: '/a.mp4', blur: '/a.png', video: true }, { src: '/b.avif', blur: '/b.png' }], m = leggi(s, 's')!; assert.deepEqual(m.value, [{ _i: 0, src: '/a.mp4' }, { _i: 1, src: '/b.avif' }])
  assert.deepEqual(dato({ s: [{ _i: 0, src: '/n.avif' }, { _i: 1, src: '/b.avif' }] }, 's', s)[0], { src: '/n.avif', blur: '/n.avif', video: false })
  // una frase spezzata tiene i suoi spazi, il codice non diventa testo
  assert.deepEqual(dato({ w: [{ _i: 0, testo: 'Ciao' }, { _i: 1, testo: 'a tutti' }] }, 'w', ['Hello ', 'all']), ['Ciao ', 'a tutti'])
  assert.deepEqual(Object.keys(distendi({ email: 'a@b.it', ease: 'power2.out', query: '(max-width: 550px)', font: "'Inter', sans-serif", citta: 'Bari' }).fields), ['email', 'citta'])
})
const conFoto = (): CmsDoc => { const d = base(); d.assets = [{ id: 'f1', name: 'a.webp', url: '/m/a.webp', type: 'image', size: 1 }, { id: 'f2', name: 'b.webp', url: '/m/b.webp', type: 'image', size: 1 }, { id: 'f3', name: 'c.webp', url: '/m/c.webp', type: 'image', size: 1 }]
  find(d, 'c')!.node.children = [{ id: 'i1', type: 'image', props: { image: { src: '/m/a.webp', alt: '' } } }, { id: 'i2', type: 'image', props: { image: { src: '/m/a.webp', alt: 'Solo qui' } } }, { id: 'i3', type: 'image', props: { image: { src: '/m/b.webp', alt: '' } }, styles: { base: { 'background-image': 'url("/m/c.webp")' } } }]; return d }
test('testi alternativi: il file vale ovunque, il posto può averne uno suo', () => {
  let d = applyOps(conFoto(), [{ op: 'asset.update', id: 'f1', alt: 'Una sedia rossa', ai: true }], schema); const img = (id: string) => find(d, id)!.node.props.image as any
  assert.equal(altOf(d, img('i1')), 'Una sedia rossa'); assert.equal(altOf(d, img('i2')), 'Solo qui'); assert.equal(altOf(d, img('i3')), '')
  assert.deepEqual(immagini(d).map(f => f.stato), ['ai', 'manca', 'manca']); assert.deepEqual(immagini(d).map(f => f.usi.map(u => u.foto)), [[true, true], [true], [false]]); assert.equal(immagini(d)[0].usi[0].dove, 'Home')
  // correggerlo a mano lo rende riletto; decorativa spegne anche il testo del posto
  d = applyOps(d, [{ op: 'asset.update', id: 'f1', alt: 'Una sedia' }], schema); assert.equal(d.assets[0].ai, undefined); assert.equal(immagini(d)[0].stato, 'ok')
  d = applyOps(d, [{ op: 'asset.update', id: 'f1', deco: true }], schema); assert.equal(altOf(d, img('i2')), ''); assert.equal(immagini(d)[0].stato, 'deco'); assert.equal(problem(d, schema), null)
  d = applyOps(d, [{ op: 'asset.update', id: 'f1', alt: 'Di nuovo' }], schema); assert.equal(d.assets[0].deco, undefined)
  const bad = structuredClone(d); (bad.assets[0] as any).deco = 'si'; assert.ok(problem(bad, schema)); assert.throws(() => applyOps(d, [{ op: 'asset.update', id: 'f1', alt: 3 as any }], schema))
})
test('testi alternativi: pubblicazione parziale, traduzioni, codice importato', () => {
  const on = conFoto(), d = applyOps(on, [{ op: 'asset.update', id: 'f1', alt: 'Una sedia', ai: true }], schema); assert.deepEqual(changes(on, d).map(c => c.id), ['focus'])
  // il segno "da rileggere" serve solo allo studio
  assert.deepEqual(changes(d, applyOps(d, [{ op: 'asset.update', id: 'f1', ai: false }], schema)), [])
  const e = applyOps(d, [{ op: 'page.update', id: 'chi', title: 'Z' }], schema); assert.equal(compose(on, e, ['p:chi']).assets[0].alt, undefined); assert.equal(compose(on, e, ['focus']).assets[0].alt, 'Una sedia')
  const l = structuredClone(d); l.site.locales = [{ code: 'en', on: true }]; assert.ok(rows(l, schema, 'en').some(g => g.units.some(u => u.key === 'f.f1.alt')))
  const t = applyOps(l, [{ op: 'i18n.set', locale: 'en', entries: { 'f.f1.alt': 'A chair' } }], schema); assert.equal(problem(t, schema), null); assert.equal(altOf(localize(t, 'en'), { src: '/m/a.webp' }), 'A chair'); assert.equal(altOf(localize(t, 'it'), { src: '/m/a.webp' }), 'Una sedia')
  assert.equal(applyOps(t, [{ op: 'asset.delete', id: 'f1' }], schema).i18n?.en?.['f.f1.alt'], undefined)
  // una foto che per il codice è solo un indirizzo; quella che nessun campo nomina arriva comunque
  const m = applyOps(d, [{ op: 'asset.add', asset: { id: 'f4', name: 'd', url: '/m/d.webp', type: 'image', size: 1, alt: 'Dal codice' } }], schema)
  assert.deepEqual(mappaAlt(m, { l: ['/m/a.webp'] }), { '/m/d.webp': 'Dal codice', '/m/a.webp': 'Una sedia' }); assert.deepEqual(mappaAlt(m, { l: [{ src: '/m/a.webp', alt: 'Solo qui' }] })['/m/a.webp'], 'Solo qui')
})
test('la stessa foto in più misure ha un testo solo', () => {
  const f = (id: string, url: string, width?: number, height?: number) => ({ id, name: id, url, type: 'image' as const, size: 1, width, height }), d = conFoto()
  d.assets = [f('p512', '/m/p-512.webp', 512, 256), f('p', '/m/p.webp', 2048, 1024), f('l2', '/m/l@2x.png'), f('l', '/m/l.png'), f('y1', '/m/y-2023.jpg'), f('y2', '/m/y-2024.jpg'), f('q6', '/m/q-600.jpg', 600, 400), f('q8', '/m/q-800.jpg', 800, 1200)]
  assert.deepEqual([...gemelle(d.assets)].filter(([a, b]) => a !== b), [['p512', 'p'], ['l2', 'l']]); assert.deepEqual(immagini(d).map(x => x.a.id), ['p', 'l', 'y1', 'y2', 'q6', 'q8'])
  const s = conFoto(); s.assets = [f('b', '/m/p-blur.webp', 50, 25), f('p', '/m/p.webp', 2048, 1024), f('s', '/m/sola-blur.webp', 50, 25)]; assert.deepEqual(immagini(s).map(x => x.a.id), ['p', 's']); assert.deepEqual(mappaAlt(s, { x: ['/m/p-blur.webp'] }), { '/m/p-blur.webp': '' })
  const e = applyOps(d, [{ op: 'asset.update', id: 'p', alt: 'Un porto', ai: true }], schema); assert.deepEqual(e.assets.filter(a => a.alt === 'Un porto' && a.ai).map(a => a.id), ['p512', 'p'])
  e.site.locales = [{ code: 'en', on: true }]; const t = applyOps(e, [{ op: 'i18n.set', locale: 'en', entries: { 'f.p.alt': 'A harbour' } }], schema); assert.equal(altOf(localize(t, 'en'), { src: '/m/p-512.webp' }), 'A harbour')
})
test('sostituire un file ovunque', () => {
  const d = conFoto(); d.assets.push({ id: 'n', name: 'n', url: '/m/a.webp.bak', type: 'image', size: 1 }); find(d, 'h')!.node.props.text = 'Vedi /m/a.webp e /m/a.webp.bak'
  const r = applyOps(d, [{ op: 'asset.replace', id: 'f1', by: 'f2' }, { op: 'asset.replace', id: 'f3', by: 'f2' }], schema), p = (id: string) => find(r, id)!.node
  assert.deepEqual([p('i1').props.image, p('i2').props.image], [{ src: '/m/b.webp', alt: '' }, { src: '/m/b.webp', alt: '' }]); assert.equal(p('i3').styles!.base!['background-image'], 'url("/m/b.webp")'); assert.equal(p('h').props.text, 'Vedi /m/b.webp e /m/a.webp.bak')
  assert.throws(() => applyOps(d, [{ op: 'asset.replace', id: 'f1', by: 'nessuno' }], schema))
})
test('testi alternativi scritti dall\'AI', async () => {
  const d = conFoto(), v = (id: string) => ({ id, data: 'x' }), err = (status: number) => Object.assign(new Error('x'), { status }); let chieste: string[] = []
  const r = await scrivi(async (s, l) => { assert.match(s, /Italian/); chieste = l.map(x => x.testo); return JSON.stringify({ items: [{ id: 2, text: '' }, { id: 1, text: ' "Una sedia rossa." ' }] }) }, d, [v('f1'), v('f2'), v('zzz')], 'Italian (it)')
  assert.deepEqual(r, { alt: { f1: 'Una sedia rossa', f2: '' }, no: ['zzz'] }); assert.match(chieste[0], /"pages":\["Home"\]/)
  // una foto rifiutata non ferma le altre; una chiave sbagliata ferma tutto
  const s = await scrivi(async (_, l) => { if (l.length > 1 || l[0].testo.includes('b.webp')) throw err(422); return '{"items":[{"id":1,"text":"Ok"}]}' }, d, [v('f1'), v('f2')], 'it'); assert.deepEqual(s, { alt: { f1: 'Ok' }, no: ['f2'] })
  await assert.rejects(scrivi(async () => { throw err(502) }, d, [v('f1')], 'it')); assert.equal(pulito('a'.repeat(300)), null)
  assert.ok(vistaOk({ id: 'a', data: '/9j/' + 'A'.repeat(200) })); assert.ok(!vistaOk({ id: 'a', data: 'iVBO' + 'A'.repeat(200) })); assert.ok(!vistaOk({ id: 'a', data: '/9j/' + 'A'.repeat(700_000) }))
})

test('font per nome, collezione per indirizzo, manutenzione senza pagina, indicatore di Next', () => {
  const k = new Draft(base(), schema); use('add_font', { family: 'Lora' }, k); use('add_font', { family: 'Karla' }, k); use('replace_font', { from: 'Lora', to: 'Karla' }, k)
  use('create_collection', { name: 'Diario', singular: 'Voce', slug: '/diario', fields: [{ key: 'titolo', label: 'Titolo', type: 'text' }] }, k); use('save_item', { collection: 'diario', name: 'Uno' }, k); assert.equal(k.doc.collections!.find(c => c.slug === '/diario')!.items.length, 1)
  let d = base(); const p = utilityPage(d, 'closed'); d = applyOps(d, [{ op: 'page.create', page: p }, { op: 'site.update', site: { closed: true } }], schema); assert.equal(d.site.closed, true)
  assert.equal(applyOps(d, [{ op: 'page.delete', id: p.id }], schema).site.closed, undefined)
  const b = applyOps(base(), [{ op: 'site.update', site: { devBadge: true } }], schema); assert.equal(changes(base(), b).length, 0); assert.equal(compose(base(), b, new Set()).site.devBadge, true); assert.match(problem({ ...b, site: { ...b.site, devBadge: 'si' as any } }, schema)!, /Indicatore/)
})
test('galleria, elenchi di parole e di colori in una collezione', () => {
  const fields = [{ key: 'foto', label: 'Foto', type: 'gallery' as const }, { key: 'ruolo', label: 'Ruolo', type: 'text' as const, list: 'words' as const }]
  const k = { id: 'k', name: 'Lavori', singular: 'Lavoro', slug: '/lavori', fields, items: [] }; let d = applyOps(base(), [{ op: 'collection.create', collection: k, page: templatePage(base(), k) }], schema)
  d = applyOps(d, [{ op: 'item.create', collection: 'k', item: { id: 'v1', name: 'Uno', slug: '', values: { foto: [{ src: '/a.jpg', alt: 'A' }, { src: '', alt: '' }], ruolo: 'Logo, Web' } } }], schema); assert.equal(problem(d, schema), null)
  const c = d.collections!.find(x => x.id === 'k')!, r = { collection: c, item: c.items[0] }, n = (bind: any) => ({ id: 'z', type: 'x', props: {}, ...bind })
  const lista = { type: 'list' as const, label: 'P', fields: { titolo: { type: 'text' as const, label: 'T' }, pics: { type: 'list' as const, label: 'F', fields: { testo: { type: 'image' as const, label: 'I' } } } } }
  assert.deepEqual(boundProps(d, n({ lists: { p: { collection: 'k', map: { titolo: '$name', pics: 'foto' } } } }) as any, undefined, { p: lista }).p, [{ titolo: 'Uno', pics: [{ testo: { src: '/a.jpg', alt: 'A' } }] }])
  assert.equal(itemValue(d, r, 'foto', 'textarea'), '![A](/a.jpg)'); assert.ok(canFill(fields[0], 'list') && !canFill(fields[0], 'image') && !canFill(fields[0], 'text'))
  assert.match(problem({ ...d, collections: [{ ...c, items: [{ ...c.items[0], values: { foto: 'no' } }] }] }, schema)!, /galleria/); assert.match(problem({ ...d, collections: [{ ...c, items: [{ ...c.items[0], values: { foto: [{ src: 'javascript:alert(1)' }] } }] }] }, schema)!, /./)
  assert.deepEqual(fondi(['a', 'b'], 'rgb(1, 2, 3), #fff'), ['rgb(1, 2, 3)', '#fff']); assert.deepEqual(suggeriti(['Logo, Web', 'Web', ''], true), ['Web', 'Logo'])
  assert.deepEqual(mancano(fields, { foto: [], ruolo: 'x' }, [{ foto: [{ src: '/a' }] }]), ['Foto']); assert.deepEqual(mancano(fields, {}, [{ ruolo: 'x' }]), ['Ruolo']); assert.equal(nomeDaFile('mio-progetto_02.jpg'), 'Mio progetto 02')
})
test('gli elenchi scritti nelle pagine si trovano, i menu no', () => {
  const L = (fields: any, itemLabel?: string) => ({ type: 'list' as const, label: 'L', itemLabel, fields }), T = { type: 'text' as const, label: 'T' }, I = { type: 'image' as const, label: 'I' }
  const s = { ...schema, blocks: [...schema.blocks, { type: 'vetrina', label: 'V', group: 'g', fields: { menu: L({ label: T, href: { type: 'link', label: 'H' } }), passi: L({ titolo: T, testo: T }), lavori: L({ titolo: T, foto: L({ testo: I }) }, 'titolo') }, defaults: { lavori: [{ titolo: 'Uno', foto: [{ testo: { src: '/a.jpg' } }] }] } }] } as any
  const d = base(); d.pages[0].root.children!.push({ id: 'vv', type: 'vetrina', props: {} }); const l = elenchi(d, s); assert.deepEqual(l.filter(e => e.id === 'vv').map(e => e.path), ['lavori', 'passi'])
  const e = l.find(x => x.path === 'lavori')!; assert.equal(copertina(e.field.fields, e.items[0]), '/a.jpg'); assert.equal(copertina(e.field.fields, {}), ''); assert.equal(titolo(e.field, e.items[0], 0), 'Uno')
  assert.deepEqual(mettiFoto(e.field.fields, { titolo: 'Due' }, '/b.jpg'), { titolo: 'Due', foto: [{ testo: { src: '/b.jpg', alt: '' } }] })
})
test('l\'ultima voce resta se una pagina importata la mostra', () => {
  const s = { ...schema, blocks: [...schema.blocks, { type: 'casa', label: 'C', group: 'g', intero: true, fields: { l: { type: 'list' as const, label: 'L', fields: { t: { type: 'text' as const, label: 'T' } } } }, defaults: {} }] } as any
  const d = base(); d.collections = [{ id: 'k', name: 'Lavori', singular: 'Lavoro', slug: '/lavori', fields: [], items: [{ id: 'a1', name: 'A', slug: 'a', values: {} }, { id: 'b1', name: 'B', slug: 'b', values: {}, draft: true }] }]
  const via = { op: 'item.delete' as const, collection: 'k', id: 'a1' }; assert.equal(applyOps(d, [via], s).collections![0].items.length, 1)
  d.pages[0].root.children!.push({ id: 'cc', type: 'casa', props: {}, lists: { l: { collection: 'k', map: { t: '$name' } } } }); assert.throws(() => applyOps(d, [via], s), /almeno una/); assert.throws(() => applyOps(d, [{ op: 'item.update', collection: 'k', id: 'a1', draft: true }], s), /almeno una/)
  assert.equal(applyOps(d, [{ op: 'item.delete', collection: 'k', id: 'b1' }], s).collections![0].items.length, 1)
})
test('un testo della pagina modello diventa diverso per ogni voce, senza cambiare ciò che si vede', () => {
  const s = { ...schema, blocks: [...schema.blocks, { type: 'scheda', label: 'S', group: 'g', fields: { a: { type: 'text' as const, label: 'Testo' }, b: { type: 'textarea' as const, label: 'Testo' } }, defaults: { a: 'About', b: 'Un paragrafo lungo che descrive il lavoro fatto insieme.' } }] } as any
  const k = { id: 'k', name: 'Lavori', singular: 'Lavoro', slug: '/lavori', fields: [], items: [{ id: 'a1', name: 'A', slug: 'a', values: {} }, { id: 'b1', name: 'B', slug: 'b', values: {} }] }, page = templatePage(base(), k); page.root.children!.push({ id: 'sc', type: 'scheda', props: {} })
  const d = applyOps(base(), [{ op: 'collection.create', collection: k, page }], s), r = separa(d, s, d.collections![0], find(d, 'sc')!.node, 'b')!, e = applyOps(d, r.ops, s), c = e.collections![0]
  assert.equal(r.label, 'About'); assert.equal(problem(e, s), null); assert.equal(find(e, 'sc')!.node.bind!.b, 'about'); assert.deepEqual(boundProps(e, find(e, 'sc')!.node, { collection: c, item: c.items[1] }, s.blocks.at(-1).fields), { b: 'Un paragrafo lungo che descrive il lavoro fatto insieme.' }); assert.equal(separa(e, s, c, find(e, 'sc')!.node, 'b'), null)
})

test('progetto nuovo: nasce con i segnaposto, e lo studio li riconosce', () => {
  const f = (key: string, type: any, list?: any) => ({ key, label: key, type, ...(list ? { list } : {}) }) as any, altre = [{ foto: { src: '/a.jpg' }, role: 'A, B', about: 'x'.repeat(90), anno: '2026' }]
  assert.equal(segnaposto(f('role', 'text', 'words'), altre), 'role 1, role 2'); assert.equal(segnaposto(f('anno', 'text'), altre), 'anno'); assert.equal(segnaposto(f('mai', 'text'), altre), undefined)
  assert.equal(segnaposto(f('foto', 'image'), altre).src, FOTO_VUOTA); assert.equal(segnaposto(f('gal', 'gallery'), altre).length, 6)
  for (const x of [f('role', 'text', 'words'), f('about', 'text'), f('foto', 'image'), f('gal', 'gallery')]) assert.ok(eSegnaposto(x, segnaposto(x, altre)), x.key)
  assert.ok(!eSegnaposto(f('foto', 'image'), altre[0].foto)); assert.ok(!eSegnaposto(f('role', 'text', 'words'), 'A, B')); assert.ok(!eSegnaposto(f('gal', 'gallery'), undefined))
  const c = { fields: [f('category', 'text'), f('role', 'text', 'words'), f('about', 'text')], items: [{ values: altre[0] }] } as any
  assert.deepEqual(inElenco(c).map(x => x.key), ['role']); assert.deepEqual(inElenco(c, ['category', 'about']).map(x => x.key), ['category', 'role'])
})

test('contrasto: valori della norma, veli trasparenti e colore più vicino che si legge', () => {
  const n: RGBA = [0, 0, 0, 1], b: RGBA = [255, 255, 255, 1], g: RGBA = [119, 119, 119, 1]
  assert.equal(contrast(n, b), 21); assert.equal(contrast(b, b), 1)
  // il grigio #777 su bianco è il caso classico: 4,48, appena sotto; #767676 passa
  assert.ok(contrast(g, b) < 4.5 && contrast([118, 118, 118, 1], b) >= 4.5)
  assert.deepEqual(over([0, 0, 0, .5], b), [128, 128, 128, 1])
  assert.equal(needed(16, 700), 4.5); assert.equal(needed(24, 400), 3); assert.equal(needed(19, 700), 3)
  for (const [fg, bg] of [[g, b], [[80, 80, 80, 1], n], [[200, 30, 30, 1], [90, 90, 90, 1]], [b, b]] as [RGBA, RGBA][]) assert.ok(contrast(readable(fg, bg, 4.5), bg) >= 4.5, hex(fg) + hex(bg))
  assert.equal(hex(readable(g, b, 4.5)), '#767676')
})

test('elenco su più righe: si cambia una voce sola', () => {
  const v = 'Role 1, Role 2, rgb(1, 2, 3), Role 1', su = (visto: string, t: string, n = 0) => cambiaPezzo(v, pezzoDi(v, visto, n)!, t)
  assert.equal(su('ROLE 2', 'Art direction'), 'Role 1, Art direction, rgb(1, 2, 3), Role 1'); assert.equal(su('Role 1', 'Web', 1), 'Role 1, Role 2, rgb(1, 2, 3), Web')
  assert.equal(su('Role 2', ''), 'Role 1, rgb(1, 2, 3), Role 1'); assert.equal(su('Role 2', 'A, B\nC'), 'Role 1, A, B, C, rgb(1, 2, 3), Role 1'); assert.equal(su('rgb(1, 2, 3)', 'red'), 'Role 1, Role 2, red, Role 1')
  assert.equal(pezzoDi('Role 1', 'Role 1'), null); assert.equal(pezzoDi(v, v), null); assert.equal(pezzoDi('Ciao, mondo', 'Ciao,'), null)
})
test('segnaposto: anche quando ne resta uno solo, o è il nome del campo', () => {
  const f = (o: object) => ({ key: 'x', label: 'Role', type: 'text', ...o }) as any
  assert.ok(eSegnaposto(f({ list: 'words' }), 'Role 2')); assert.ok(!eSegnaposto(f({ list: 'words' }), 'Role 2, Design')); assert.ok(eSegnaposto(f({}), 'Role')); assert.ok(!eSegnaposto(f({}), 'Role one'))
})

test('lingua: dizionario, testi composti, lingua del sito e di chi usa lo studio', async () => {
  const { tr, linguaDi, lingueDi, linguaStudio, LINGUE } = await import('./lingua.ts'), { readFileSync } = await import('node:fs'), { nomeIn } = await import('../scripts/lingua.mjs' as string)
  const leggi = (l: string) => JSON.parse(readFileSync(new URL(`../lingue/${l}.json`, import.meta.url), 'utf8')) as Record<string, string>, chiavi = Object.keys(leggi('en')).sort(), seg = (s: string) => [...s.matchAll(/\{\d\}/g)].map(m => m[0]).sort().join()
  for (const l of Object.keys(LINGUE).filter(l => l !== 'it')) { const D = leggi(l); assert.deepEqual(Object.keys(D).sort(), chiavi, `${l}: stesse chiavi`); assert.deepEqual(Object.entries(D).filter(([k, v]) => !v || seg(k) !== seg(v)).map(([k]) => k), [], `${l}: stessi segnaposto`) }
  const mail = JSON.parse(readFileSync(new URL('../server/mail.json', import.meta.url), 'utf8')), auth = readFileSync(new URL('../server/auth.ts', import.meta.url), 'utf8').split('\n').filter(r => /sendMail\(|const vale = /.test(r) && !/^import/.test(r)).join('\n').replace(/throw new AuthError\([^\n]*|console\.error\([^\n]*/g, '')
  // ogni segnaposto ha il suo numero, come fa la traduzione
  const frasi = [...auth.matchAll(/'([A-Z][^'\n]+ [^'\n]+)'|`([A-Z][^`\n]+ [^`\n]+)`/g)].map(m => { let i = 0; return (m[1] ?? m[2]).replace(/\$\{[^}]+\}/g, () => `{${i++}}`) })
  assert.ok(frasi.length >= 16, String(frasi.length)); for (const l of ['en', 'fr', 'es', 'de']) for (const f of frasi) assert.ok(mail[l][f], `email in ${l}: ${f}`)
  const d = { Testo: 'Text', 'Collegato {0}': 'Connected {0}' }
  assert.equal(tr('Testo 2', d), 'Text 2'); assert.equal(tr('Collegato ChatGPT', d), 'Connected ChatGPT'); assert.equal(tr('Mai visto', d), 'Mai visto'); assert.equal(tr('Testo'), 'Testo')
  assert.equal(linguaDi(['We design brands and products for people who care', 'All of our work is on this site, with more to come from the studio']), 'en')
  assert.equal(linguaDi(['Progettiamo il sito con cura per ogni cliente', 'Una selezione dei lavori più recenti, che sono nella pagina']), 'it'); assert.equal(linguaDi(['Huy Phan', '2024']), '')
  assert.equal(linguaStudio(undefined, 'it-IT'), 'it'); assert.equal(linguaStudio('it', 'en'), 'it'); assert.equal(linguaStudio('xx', 'de-AT'), 'de'); assert.equal(linguaStudio(undefined, 'pt'), 'en')
  const it = ['Progettiamo il sito con cura', 'Una selezione dei lavori che sono nella pagina', 'Scrivi per una consulenza con lo studio', 'Lavoriamo con il cliente ogni giorno'], en = ['We design brands with care for you', 'All of our work is on this site', 'Write to us for a chat with the studio', 'More about the people and the place']
  assert.deepEqual(lingueDi([...it, 'Dal 2010, il primo della città', ...en]), ['it', 'en']); assert.deepEqual(lingueDi([...it, 'We design brands with care for you']), ['it'], 'una frase sola non fa una lingua')
  assert.equal(nomeIn('Grigio scuro 2'), 'Dark grey 2'); assert.equal(nomeIn('H1 alternativo'), 'H1 alternate'); assert.equal(nomeIn('Hm bg'), 'Hm bg'); assert.equal(nomeIn('Colore 4'), 'Color 4'); assert.equal(nomeIn('Spazio 0,125 rem'), 'Space 0.125 rem')
  assert.equal(nomeIn('Grigio scuro 2', 'fr'), 'Gris foncé 2'); assert.equal(nomeIn('Verde chiaro', 'de'), 'Hellgrün'); assert.equal(nomeIn('Raggio 0,5 rem', 'es'), 'Radio 0,5 rem'); assert.equal(nomeIn('Nero', 'it'), 'Nero')
})

test('palette: i colori quasi uguali si vedono, si uniscono, seguono e si separano', async () => {
  const { simili } = await import('./palette.ts'), t = (id: string, value: string) => ({ id, kind: 'color' as const, name: id, cssVar: '--' + id, value })
  const d0 = { ...base(), tokens: [t('a', '#c9c9c9'), t('b', '#cacaca'), t('c', '#808080'), t('d', '#ff0000'), t('e', 'rgba(201, 201, 201, 0.5)'), t('f', 'rgb(200,200,200)')] }
  assert.deepEqual(simili(d0.tokens).map(g => g.map(x => x.id)), [['a', 'b', 'f']])
  const v = (d: CmsDoc, id: string) => d.tokens.find(x => x.id === id)!.value
  const u = applyOps(d0, [{ op: 'token.unify', ids: ['b', 'f'], to: 'a' }], schema); assert.equal(v(u, 'b'), '#c9c9c9'); assert.equal(simili(u.tokens).length, 0)
  const m = applyOps(u, [{ op: 'token.set', token: { ...u.tokens[0], value: '#111111' } }], schema); assert.equal(v(m, 'f'), '#111111')
  const s = applyOps(m, [{ op: 'token.unify', ids: ['b', 'f'], to: null }], schema); assert.deepEqual([v(s, 'b'), v(s, 'f'), s.tokens.some(x => x.come || x.prima)], ['#cacaca', 'rgb(200,200,200)', false])
  // cambiato a mano: si separa
  const h = applyOps(u, [{ op: 'token.set', token: { ...u.tokens[1], value: '#00ff00' } }], schema); assert.equal(h.tokens[1].come, undefined)
  const g = applyOps(u, [{ op: 'token.unify', ids: ['a'], to: 'c' }], schema); assert.deepEqual([v(g, 'b'), g.tokens[1].come], ['#808080', 'c'])
  assert.equal(simili(applyOps(d0, [{ op: 'token.keep', ids: ['b', 'f'], ok: true }], schema).tokens).length, 0)
  assert.throws(() => applyOps(u, [{ op: 'token.delete', id: 'a' }], schema)); assert.throws(() => applyOps(u, [{ op: 'token.unify', ids: ['c'], to: 'b' }], schema)); assert.throws(() => applyOps(d0, [{ op: 'token.unify', ids: ['a'], to: 'a' }], schema))
})
