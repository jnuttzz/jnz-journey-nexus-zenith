import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import { I18nProvider } from './i18n/i18n';
import './styles.css';

class AppErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; message: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, message: error?.message || 'Unexpected render error' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          style={{
            minHeight: '100vh',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 12,
            background: '#090f1d',
            color: '#f8fafc',
            padding: 24,
            textAlign: 'center',
          }}
        >
          <h2 style={{ color: '#fcd34d' }}>⚠️ เกิดข้อผิดพลาดชั่วคราว (HMR / Render)</h2>
          <p style={{ color: '#94a3b8', fontSize: 13 }}>{this.state.message}</p>
          <button
            className="btn btn-roll"
            onClick={() => window.location.reload()}
          >
            🔄 รีโหลดหน้าเกม
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <AppErrorBoundary>
      <I18nProvider>
        <App />
      </I18nProvider>
    </AppErrorBoundary>
  </React.StrictMode>
);
