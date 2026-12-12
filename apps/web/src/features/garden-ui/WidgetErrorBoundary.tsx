import { Component, type ReactNode } from "react";

type Props = { children: ReactNode; resetKey?: string };
type State = { failed: boolean; resetKey?: string };

export class WidgetErrorBoundary extends Component<Props, State> {
  state: State = { failed: false, resetKey: this.props.resetKey };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  static getDerivedStateFromProps(props: Props, state: State) {
    return props.resetKey === state.resetKey
      ? null
      : { failed: false, resetKey: props.resetKey };
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div role="alert" className="rounded-xl border border-border p-4 text-sm">
        <p>Não foi possível carregar este componente.</p>
        <div className="mt-2 flex flex-wrap gap-3">
          <button
            type="button"
            className="underline"
            onClick={() => this.setState({ failed: false })}
          >
            Tentar novamente
          </button>
          <button
            type="button"
            className="underline"
            onClick={() => window.location.reload()}
          >
            Recarregar página
          </button>
        </div>
      </div>
    );
  }
}
