import { BISCOTTO, lingua, LINGUE } from '../core/lingua.ts'
import { studio } from './state.ts'

const scelta = () => document.cookie.match(new RegExp(`(?:^|; )${BISCOTTO}=([a-z]{2})`))?.[1] ?? ''
const metti = async (l: string) => { await studio.flush(); document.cookie = `${BISCOTTO}=${l}; Path=/; Max-Age=${l ? 31536000 : 0}; SameSite=Lax${location.protocol === 'https:' ? '; Secure' : ''}`; location.reload() }
/** La lingua di Patchwork per chi lo usa. Senza scelta segue il sito. */
export function Lingua({ door }: { /** nella pagina d'accesso */ door?: boolean }) {
  const sel = <select aria-label="Lingua di Patchwork" value={scelta() || (door ? lingua() : '')} onChange={e => metti(e.target.value)}>{!door && <option value="">Come il sito</option>}{Object.entries(LINGUE).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
  return door ? <div className="door-l">{sel}</div> : <div className="sec form"><h3>Lingua di Patchwork</h3>{sel}<p className="help">Menu e messaggi, per te su questo browser. Non cambia il sito.</p></div>
}
