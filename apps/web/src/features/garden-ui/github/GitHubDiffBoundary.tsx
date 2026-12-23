import { Component } from "react";
import type { ErrorInfo, ReactNode } from "react";

interface BoundaryProps {
  children: ReactNode;
  fallback: ReactNode;
}

export class GitHubDiffBoundary extends Component<
  BoundaryProps,
  { failed: boolean }
> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.warn("[garden:pierre]", error, info.componentStack);
  }

  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}
