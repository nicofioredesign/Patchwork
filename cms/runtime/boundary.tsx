'use client'
import { Component, type ReactNode } from 'react'

/** Contiene l'errore di un pezzo: il resto continua a funzionare. Riprova da sola quando cambia "reset". */
export class Boundary extends Component<{ children: ReactNode; reset?: unknown; fallback: (e: Error, retry: () => void) => ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null }
  static getDerivedStateFromError(error: Error) { return { error } }
  componentDidCatch(e: Error) { console.error('[cms]', e) }
  componentDidUpdate(was: { reset?: unknown }) { if (this.state.error && was.reset !== this.props.reset) this.setState({ error: null }) }
  render() { return this.state.error ? this.props.fallback(this.state.error, () => this.setState({ error: null })) : this.props.children }
}
