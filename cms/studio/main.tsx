import { createRoot } from 'react-dom/client'
import { dropdowns } from './dropdown.ts'
import { httpAdapter } from './adapter.ts'
import { Boundary } from '../runtime/boundary.tsx'
import { App, Oops } from './app.tsx'
import { initStudio } from './state.ts'
import './studio.css'

initStudio(httpAdapter())
dropdowns()
// chi usa la tastiera vede dove si trova; al primo clic il contorno sparisce
addEventListener('keydown', e => { if (e.key === 'Tab') document.documentElement.dataset.tasti = '' }, true)
addEventListener('pointerdown', () => { delete document.documentElement.dataset.tasti }, true)
createRoot(document.getElementById('root')!).render(<Boundary fallback={(e, again) => <main className="door"><div className="gate"><div className="gate-c"><Oops e={e} again={again} /></div></div></main>}><App /></Boundary>)
