import React from 'react';
import { RefreshCw, Home } from 'lucide-react';

/**
 * Prevents route or chunk-load failures from leaving users on a blank screen.
 */
export default class RouteErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      message: error?.message || 'Unable to load this view cleanly.',
    };
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <section className="max-w-xl mx-auto px-4 py-16 text-center space-y-5">
        <div className="bg-white border border-slate-200 rounded-3xl p-8 shadow-elevated space-y-4">
          <h2 className="font-display text-2xl font-extrabold text-slate-900">
            Page Refresh Needed
          </h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            A newer version of WheresMyHostel.com was deployed or a module failed to load. Please
            refresh once to continue.
          </p>
          <p className="text-xs text-slate-400 break-words">{this.state.message}</p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-emerald-700 text-white font-bold text-sm transition"
            >
              <RefreshCw className="w-4 h-4" />
              <span>Reload Page</span>
            </button>
            {this.props.onResetHome && (
              <button
                type="button"
                onClick={() => {
                  this.setState({ hasError: false, message: '' });
                  this.props.onResetHome();
                }}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-sm transition"
              >
                <Home className="w-4 h-4" />
                <span>Home Search</span>
              </button>
            )}
          </div>
        </div>
      </section>
    );
  }
}
