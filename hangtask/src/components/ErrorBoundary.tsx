import { Component, type ReactNode } from "react";

interface State {
  error: Error | null;
}

/** Keeps one broken view from taking the whole window down. */
export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error) {
    console.error("HangTask UI error:", error);
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="m-3 rounded-xl border border-red-400/40 bg-slate-900/90 p-4 text-sm text-slate-100 shadow-xl">
        <p className="font-semibold text-red-300">Something went wrong</p>
        <p className="mt-1 break-words text-xs text-slate-400">{this.state.error.message}</p>
        <button
          className="mt-3 rounded-lg bg-white/10 px-3 py-1.5 text-xs hover:bg-white/20"
          onClick={() => location.reload()}
        >
          Reload
        </button>
      </div>
    );
  }
}
