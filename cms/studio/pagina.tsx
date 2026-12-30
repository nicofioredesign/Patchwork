import type { ReactNode } from 'react'
import type { CmsPage } from '../core/types.ts'
import { aBlocchi, shown } from '../core/modules.ts'
import { errori, PageActions, PageAddress, Tree, UtilitySettings, VecchiQui } from './left.tsx'
import { Page as Seo } from './seo.tsx'
import { studio, useStudio } from './state.ts'

/** La colonna di destra quando non hai scelto niente: la pagina stessa. Nome, indirizzo e come appare su Google. */
export function PaginaQui({ p, testa, resto }: { p: CmsPage; testa?: ReactNode; /** i testi della pagina, sezione per sezione */ resto?: ReactNode }) {
  const { doc, lock } = useStudio(), manca = errori(doc!, p), c = p.kind === 'collection' ? doc!.collections?.find(x => x.id === p.collection) : undefined
  // una pagina a codice non ha il Navigator: i suoi pezzi sono qui, con un clic la pagina ci arriva
  const parti = !shown(doc!, 'tree') && !aBlocchi(p.root)
  return <aside className="right qui pag"><div className="scroll" key={p.id}>{testa}<header className="sel-h"><strong>{c?.name ?? p.title}</strong><small>{c ? `${c.slug}/…` : p.utility ? '' : p.slug}</small></header>
    {manca.length > 0 && <div className="sec">{manca.map((t, i) => <p key={i} className="issue-t" data-l="errore">{t}</p>)}</div>}
    {c ? <div className="sec"><p className="help">Ogni voce ha il suo indirizzo: entra nella voce per cambiarlo.</p></div> : lock ? <div className="sec"><p className="help">Nome e indirizzo li cambia chi ha l'accesso completo.</p></div> : <div className="sec pag-a" key={p.slug}>{p.utility ? <UtilitySettings p={p} /> : <PageAddress p={p} />}</div>}
    {p.utility !== 'notfound' && p.utility !== 'closed' && <><h4 className="prop-h">Su Google{c && ', per tutte le voci'}</h4><Seo breve /></>}
    {!c && !p.utility && !lock && <VecchiQui p={p} />}
    {parti ? <details className="fgroup vq-x"><summary>Parti della pagina</summary><Tree piatta /></details> : resto && <details className="fgroup vq-x"><summary>Testi della pagina</summary>{resto}</details>}
    {!c && !p.utility && !lock && <div className="sec pag-z"><PageActions key={p.id} p={p} /></div>}
    <div className="sec"><p className="help">Per cambiare un testo, cliccalo nella pagina.{studio.s.lock ? '' : ' Per lo stile, sceglilo e apri Stile.'}</p></div></div></aside>
}
