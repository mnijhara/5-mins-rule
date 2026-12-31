import React from 'react';

interface ErrorBoundaryState {
  failed: boolean;
}

/**
 * Last line of defence: a render crash (including a lazy chunk that no
 * longer exists after a redeploy) shows a recoverable screen instead of a
 * blank page. No error details are shown — they can contain local content.
 */
export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { failed: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { failed: true };
  }

  componentDidCatch(): void {
    // Deliberately no logging of the error: messages can embed transcript
    // or story-bank content, and this app promises local-only data.
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0B0C0E] px-4 text-[#F5F5F4]">
        <div role="alert" className="max-w-md space-y-4 text-center">
          <h1 className="text-xl font-semibold">VoiceMirror hit a snag</h1>
          <p className="text-sm text-[#9CA3AF]">
            Something failed while loading this view — often a new version was
            deployed while this tab was open. Your takes stay stored in this
            browser; reloading should pick up the current version.
          </p>
          <div className="flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="rounded-lg bg-[#FACC15] px-4 py-2 text-sm font-semibold text-[#0B0C0E] hover:bg-[#FDE047]"
            >
              Reload VoiceMirror
            </button>
            <a
              href="/"
              className="rounded-lg border border-zinc-700 px-4 py-2 text-sm font-medium text-zinc-200 hover:border-zinc-500"
            >
              Go to home page
            </a>
          </div>
        </div>
      </div>
    );
  }
}
