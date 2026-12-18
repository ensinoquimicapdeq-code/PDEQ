import { Component, type ReactNode } from 'react'

/**
 * Se uma página quebrar, mostra um aviso com "Recarregar" no lugar da tela em branco.
 * resetKey (o endereço) limpa o erro ao trocar de página.
 */
export class ErrorBoundary extends Component<{ children: ReactNode; resetKey: string }, { failed: boolean; key: string }> {
  state = { failed: false, key: this.props.resetKey }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  static getDerivedStateFromProps(props: { resetKey: string }, state: { failed: boolean; key: string }) {
    return props.resetKey !== state.key ? { failed: false, key: props.resetKey } : null
  }

  componentDidCatch(error: unknown) {
    console.error(error)
  }

  render() {
    if (!this.state.failed) return this.props.children
    return (
      <div className="page">
        <div className="empty">
          <p className="empty-title">Algo deu errado nesta página.</p>
          <div className="empty-body">
            <p>Pode ser uma versão nova do site que acabou de ser publicada. Recarregar costuma resolver.</p>
            <button type="button" className="btn btn-primary" onClick={() => window.location.reload()}>
              Recarregar
            </button>
          </div>
        </div>
      </div>
    )
  }
}
