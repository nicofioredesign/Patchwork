import type { ReactNode } from 'react'
import type { CmsPage } from '../core/types.ts'
import { aBlocchi, shown } from '../core/modules.ts'
import { errori, PageActions, PageAddress, Tree, UtilitySettings, VecchiQui } from './left.tsx'
import { Row, Txt } from './fields.tsx'
import { Page as Seo } from './seo.tsx'
import { cura, studio, useStudio } from './state.ts'

/** La colonna di destra quando non hai scelto niente: la pagina stessa. Nome, indirizzo e come appare su Google. */
export function PaginaQui({ p, testa, resto }: { p: CmsPage; testa?: ReactNode; /** i testi della pagina, sezione per sezione */ resto?: ReactNode }) {
  const { doc, lock } = useStudio(), libero = cura(studio.s), ref = studio.itemRef(), manca = errori(doc!, p), c = p.kind === 'collection' ? doc!.collections?.find(x => x.id === p.collection) : undefined
  // una pagina a codice non ha il Navigator: i suoi pezzi sono qui, con un clic la pagina ci arriva
  const parti = !shown(doc!, 'tree') && !aBlocchi(p.root)
  return <aside className="right qui pag"><div className="scroll" key={p.id}>{testa}<header className="sel-h"><strong>{c?.name ?? p.title}</strong><small>{c ? `${c.slug}/…` : p.utility ? '' : p.slug}</small></header>
    {manca.length > 0 && <div className="sec">{manca.map((t, i) => <p key={i} className="issue-t" data-l="errore">{t}</p>)}</div>}
    {c ? libero && ref ? <div className="sec pag-a" key={ref.item.id + ref.item.slug}><Row label={`Indirizzo di ${ref.item.name}`} stack help={ref.item.draft ? undefined : 'Se lo cambi, quello vecchio reindirizza al nuovo.'}><Txt label="Indirizzo della voce" commit value={ref.item.slug} onChange={slug => slug.trim() && studio.run([{ op: 'item.update', collection: c.id, id: ref.item.id, slug }])} /></Row></div> : <div className="sec"><p className="help">{libero ? 'Ogni voce ha il suo indirizzo: entra nella voce per cambiarlo.' : 'Gli indirizzi li cambia chi ha il ruolo SEO, Design o Admin.'}</p></div> : !libero ? <div className="sec"><p className="help">Nome e indirizzo li cambia chi ha il ruolo SEO, Design o Admin.</p></div> : <div className="sec pag-a" key={p.slug}>{p.utility ? lock ? <p className="help">È una pagina di servizio.</p> : <UtilitySettings p={p} /> : <PageAddress p={p} />}</div>}
    {p.utility !== 'notfound' && p.utility !== 'closed' && <><h4 className="prop-h">Su Google{c && ', per tutte le voci'}</h4><Seo breve /></>}
    {!c && !p.utility && libero && <VecchiQui p={p} />}
    {parti ? <details className="fgroup vq-x"><summary>Parti della pagina</summary><Tree piatta /></details> : resto && <details className="fgroup vq-x"><summary>Testi della pagina</summary>{resto}</details>}
    {!c && !p.utility && !lock && <div className="sec pag-z"><PageActions key={p.id} p={p} /></div>}
    <div className="sec"><p className="help">Per cambiare un testo, cliccalo nella pagina.{studio.s.lock ? '' : ' Per lo stile, sceglilo e apri Stile.'}</p></div></div></aside>
}
