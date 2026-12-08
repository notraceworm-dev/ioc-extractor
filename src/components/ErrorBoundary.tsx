import { Component, type ErrorInfo, type ReactNode } from "react";
import { AlertTriangle, RotateCcw } from "lucide-react";

interface Props {
  children: ReactNode;
}

interface State {
  error: Error | null;
}

/** Recoverable error boundary: the whole app is replaced, not the browser tab. */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error("IOC Extractor crashed:", error, info.componentStack);
  }

  render(): ReactNode {
    if (this.state.error) {
      return (
        <div className="mx-auto flex min-h-screen max-w-2xl items-center px-6">
          <div className="card w-full" role="alert">
            <h1 className="mb-2 flex items-center gap-2 text-lg font-semibold text-sev-critical">
              <AlertTriangle size={20} aria-hidden="true" />
              Something went wrong
            </h1>
            <p className="mb-4 text-sm text-muted">
              The interface hit an unexpected error. Your pasted text was never uploaded anywhere,
              and nothing was lost on a server. You can reset the view and keep working.
            </p>
            <p className="codeblock mb-4 text-xs text-muted">{this.state.error.message}</p>
            <div className="flex gap-2">
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => this.setState({ error: null })}
              >
                <RotateCcw size={16} aria-hidden="true" />
                Try again
              </button>
              <button type="button" className="btn" onClick={() => window.location.reload()}>
                Reload the app
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
