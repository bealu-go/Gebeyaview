import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
    return {
      hasError: true,
      message: error instanceof Error ? error.message : String(error),
    };
  }

  componentDidCatch(error: unknown, info: React.ErrorInfo): void {
    console.error('Terminal render error:', error, info.componentStack);
  }

  handleReload = (): void => {
    window.location.reload();
  };

  handleResetAndReload = (): void => {
    try {
      window.localStorage.removeItem('gebeya.terminal.v4');
    } catch {
      // ignore storage errors in restricted iframes
    }
    window.location.reload();
  };

  render(): React.ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }
    return (
      <div
        style={{
          minHeight: '100dvh',
          backgroundColor: '#000000',
          color: '#ebebeb',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '24px',
          fontFamily: "-apple-system, BlinkMacSystemFont, 'DM Sans', 'Plus Jakarta Sans', sans-serif",
        }}
      >
        <div
          style={{
            maxWidth: '460px',
            width: '100%',
            backgroundColor: '#121212',
            border: '1px solid rgba(255,255,255,0.12)',
            borderRadius: '10px',
            padding: '20px',
          }}
        >
          <h2 style={{ margin: '0 0 8px', fontSize: '16px', fontWeight: 700 }}>
            Terminal Recovery Mode
          </h2>
          <p style={{ margin: '0 0 12px', fontSize: '13px', color: '#8c92a4', lineHeight: 1.5 }}>
            Something unexpected interrupted the workspace view. You can reload safely or reset
            saved local state if older browser storage caused the issue.
          </p>
          {this.state.message && (
            <div
              style={{
                marginBottom: '14px',
                padding: '8px 10px',
                borderRadius: '6px',
                backgroundColor: 'rgba(242,54,69,0.12)',
                border: '1px solid rgba(242,54,69,0.3)',
                color: '#f23645',
                fontSize: '12px',
                wordBreak: 'break-word',
              }}
            >
              {this.state.message}
            </div>
          )}
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <button
              type="button"
              onClick={this.handleReload}
              style={{
                padding: '8px 14px',
                borderRadius: '6px',
                border: 'none',
                backgroundColor: '#2962ff',
                color: '#ffffff',
                fontSize: '13px',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              Reload Terminal
            </button>
            <button
              type="button"
              onClick={this.handleResetAndReload}
              style={{
                padding: '8px 14px',
                borderRadius: '6px',
                border: '1px solid rgba(255,255,255,0.18)',
                backgroundColor: 'transparent',
                color: '#d1d4dc',
                fontSize: '13px',
                fontWeight: 500,
                cursor: 'pointer',
              }}
            >
              Reset Local Workspace
            </button>
          </div>
        </div>
      </div>
    );
  }
}
