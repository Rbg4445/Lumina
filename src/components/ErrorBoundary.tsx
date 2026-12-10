import React from 'react';
import { Icons } from './Icons';

interface Props {
  children: React.ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
  checkingUpdate: boolean;
}

export class ErrorBoundary extends React.Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, error: null, checkingUpdate: false };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('[ErrorBoundary]', error, info.componentStack);
    try {
      if ((window as any).electronAPI?.send) {
        (window as any).electronAPI.send('check-for-updates');
      }
    } catch (e) {}
  }

  componentDidMount() {
    const originalError = console.error;
    console.error = (...args) => {
      if (args[0] && typeof args[0] === 'string' && args[0].includes('Warning: React.jsx: type is invalid')) {
        this.setState((prev) => ({
          error: new Error(args.join(' ') + '\n\n' + prev.error?.message)
        }));
      }
      originalError.apply(console, args);
    };
  }

  handleCheckUpdate = () => {
    this.setState({ checkingUpdate: true });
    try {
      if ((window as any).electronAPI?.send) {
        (window as any).electronAPI.send('check-for-updates');
      }
    } catch (e) {}
    setTimeout(() => {
      window.location.reload();
    }, 1500);
  };

  handleClearCacheAndReload = () => {
    try {
      localStorage.clear();
      sessionStorage.clear();
    } catch (e) {}
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          height: '100vh',
          background: '#1e1f22',
          color: '#dbdee1',
          fontFamily: 'system-ui, sans-serif',
          gap: 16,
          padding: 32,
        }}>
          <div style={{
            width: 64, height: 64, borderRadius: '50%', background: 'rgba(240,178,50,0.15)',
            display: 'flex', alignItems: 'center', justifyContent: 'center'
          }}>
            <Icons.AlertTriangle size={36} color="#f0b232" />
          </div>
          <div style={{ fontSize: 20, fontWeight: 700, color: '#f2f3f5' }}>Uygulamada Bir Hata Oluştu</div>
          <p style={{ color: '#949ba4', fontSize: 13, margin: 0, textAlign: 'center', maxWidth: 500 }}>
            Uygulama beklenmeyen bir hatayla karşılaştı. Güncellemeleri kontrol edebilir veya uygulamayı temizleyip yeniden başlatabilirsiniz.
          </p>
          <pre style={{
            background: '#111214',
            padding: 16,
            borderRadius: 8,
            fontSize: 12,
            maxWidth: 600,
            width: '100%',
            overflow: 'auto',
            color: '#ff4757',
            border: '1px solid rgba(255,71,87,0.2)'
          }}>
            {this.state.error?.message}
          </pre>

          <div style={{ display: 'flex', gap: 12, marginTop: 8 }}>
            <button
              onClick={this.handleCheckUpdate}
              disabled={this.state.checkingUpdate}
              style={{
                padding: '10px 20px',
                background: '#5865f2',
                color: '#fff',
                border: 'none',
                borderRadius: 6,
                cursor: 'pointer',
                fontSize: 14,
                fontWeight: 600,
                display: 'flex',
                alignItems: 'center',
                gap: 8
              }}
            >
              <Icons.RefreshCw size={16} />
              {this.state.checkingUpdate ? 'Kontrol Ediliyor...' : 'Güncellemeleri Kontrol Et & Yeniden Başlat'}
            </button>

            <button
              onClick={this.handleClearCacheAndReload}
              style={{
                padding: '10px 20px',
                background: 'rgba(255,255,255,0.08)',
                color: '#dbdee1',
                border: 'none',
                borderRadius: 6,
                cursor: 'pointer',
                fontSize: 14,
                fontWeight: 600,
              }}
            >
              Önbelleği Temizle & Yeniden Başlat
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
