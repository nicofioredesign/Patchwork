import { createRoot } from 'react-dom/client'
import { dropdowns } from './dropdown.ts'
import { httpAdapter } from './adapter.ts'
import { Boundary } from '../runtime/boundary.tsx'
import { App, Oops } from './app.tsx'
import { initStudio } from './state.ts'
import './studio.css'

initStudio(httpAdapter())
dropdowns()
createRoot(document.getElementById('root')!).render(<Boundary fallback={(e, again) => <main className="door"><div className="gate"><Oops e={e} again={again} /></div></main>}><App /></Boundary>)
