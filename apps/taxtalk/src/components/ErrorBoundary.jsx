import React from 'react';

// Last-resort safety net. Without this, any exception thrown while rendering
// (e.g. an undefined variable) unmounts the whole React tree and the user is
// left on a blank white page with no clue what happened.
export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    // Visible in the browser console / Vercel logs if a client reports it
    console.error('TaxTalk UI crash:', error, info?.componentStack);
  }

  render() {
    if (!this.state.error) return this.props.children;
    const msg = String(this.state.error?.message || this.state.error);
    return (
      <div style={{ minHeight: '100dvh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24, background: '#f8fafc', fontFamily: 'system-ui, -apple-system, sans-serif' }}>
        <div style={{ maxWidth: 380, textAlign: 'center' }}>
          <div style={{ fontSize: 36, marginBottom: 8 }}>⚠️</div>
          <div style={{ fontWeight: 700, fontSize: 18, marginBottom: 6, color: '#0f172a' }}>Something went wrong</div>
          <div style={{ fontSize: 14, color: '#475569', marginBottom: 16, lineHeight: 1.5 }}>
            Please reload the page and continue. If this keeps happening, send a screenshot of this screen to your CA at RB Shah &amp; Associates.
          </div>
          <button
            onClick={() => window.location.reload()}
            style={{ background: '#1a56e8', color: '#fff', border: 'none', borderRadius: 10, padding: '11px 22px', fontSize: 14, fontWeight: 600, cursor: 'pointer' }}
          >
            Reload
          </button>
          <div style={{ marginTop: 16, fontSize: 11, color: '#94a3b8', wordBreak: 'break-word' }}>
            {msg} · {typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : 'dev'}
          </div>
        </div>
      </div>
    );
  }
}
