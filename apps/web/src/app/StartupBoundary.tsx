import { Component, type ReactNode } from 'react';

export class StartupBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <main role="alert" className="p-6">
        <h1>Não foi possível abrir o Jardim</h1>
        <p>Suas memórias locais foram preservadas.</p>
        <button onClick={() => location.reload()}>Tentar novamente</button>
      </main>
    );
  }
}
