import { Component, type ErrorInfo, type ReactNode } from "react";

interface Props {
  label: string;
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

/**
 * Isolates heavy optional studio panels (3D shell, roof generator) so a failed
 * chunk fetch or WebGL throw never crashes the rest of Plan Studio.
 */
export class StudioErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, message: "" };

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error?.message || "Unexpected rendering error.",
    };
  }

  componentDidCatch(_error: Error, _info: ErrorInfo) {
    // Error is displayed inline inside the panel alert; no console spam.
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          role="alert"
          data-testid="studio-panel-error"
          className="mt-3 rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-foreground"
        >
          <p className="font-semibold">
            {this.props.label} could not be displayed right now.
          </p>
          <p className="mt-1 text-muted-foreground">
            Your drawing and measurements are safe. {this.state.message}
          </p>
          <button
            type="button"
            onClick={() => this.setState({ hasError: false, message: "" })}
            className="mt-2 rounded border border-border bg-background px-2.5 py-1 text-xs font-medium hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            Try again
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
