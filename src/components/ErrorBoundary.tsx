import { Component, type ReactNode } from 'react'

/** Si una pantalla falla, muestra un aviso con salida en vez de dejar todo en blanco. */
export class ErrorBoundary extends Component<{ children: ReactNode; onReset: () => void }, { error: Error | null }> {
  state = { error: null as Error | null }
  static getDerivedStateFromError(error: Error) {
    return { error }
  }
  render() {
    if (!this.state.error) return this.props.children
    return (
      <div className="p-6 pt-16 text-center">
        <div className="text-4xl">😵</div>
        <h1 className="text-xl font-bold mt-2">Algo falló en esta pantalla</h1>
        <p className="text-sm text-neutral-400 mt-2">Tus datos están a salvo. Vuelve al inicio y sigue.</p>
        <pre className="text-xs text-neutral-600 mt-3 whitespace-pre-wrap">{this.state.error.message}</pre>
        <button
          type="button"
          className="mt-4 min-h-[52px] px-6 rounded-xl bg-lime-400 text-black font-bold"
          onClick={() => { this.setState({ error: null }); this.props.onReset() }}
        >
          Volver al inicio
        </button>
      </div>
    )
  }
}
