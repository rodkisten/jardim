import { Component, type ReactNode } from 'react';

export class WidgetErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div role="alert" className="rounded-xl border border-border p-4 text-sm">
        <p>Não foi possível carregar este componente.</p>
        <button type="button" className="mt-2 underline" onClick={() => this.setState({ failed: false })}>
          Tentar novamente
        </button>
      </div>
    );
  }
}
