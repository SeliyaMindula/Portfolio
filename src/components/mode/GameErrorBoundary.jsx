import React from "react";

/**
 * Catches failures while loading or running 3D mode (network errors on the
 * lazy chunk, WebGL crashes) and offers the classic portfolio instead.
 */
class GameErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error) {
    // eslint-disable-next-line no-console
    console.error("3D mode failed", error);
  }

  render() {
    const { error } = this.state;
    const { children, onClassic } = this.props;
    if (!error) return children;

    const chunkFailed = /Loading chunk|ChunkLoadError|dynamically imported module/i.test(String(error?.message || error));
    return (
      <div className="fixed inset-0 z-[90] flex items-center justify-center bg-[#04060c] p-6 text-slate-100" role="alert">
        <div className="max-w-md text-center">
          <h2 className="text-xl font-semibold">3D mode could not start</h2>
          <p className="mt-2 text-sm text-slate-400">
            {chunkFailed
              ? "The 3D files did not download. Check your connection and try again."
              : "Something went wrong in the 3D renderer."}{" "}
            The classic portfolio has all the same content.
          </p>
          <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
            <button
              type="button"
              onClick={onClassic}
              className="rounded-2xl bg-gradient-to-r from-indigo-500 to-violet-500 px-6 py-3 text-sm font-semibold text-white"
            >
              Open the classic portfolio
            </button>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="rounded-2xl border border-white/15 px-6 py-3 text-sm font-medium"
            >
              Try again
            </button>
          </div>
        </div>
      </div>
    );
  }
}

export default GameErrorBoundary;
