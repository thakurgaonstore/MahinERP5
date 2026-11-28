import React from 'react';

class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error("ErrorBoundary caught an error:", error, errorInfo);

    // Auto-recover from Vite chunk load failures after new deployments
    const errMsg = String(error?.message || '').toLowerCase();
    const isChunkError = 
      errMsg.includes('failed to fetch dynamically imported module') ||
      errMsg.includes('chunkloaderror') ||
      errMsg.includes('importing a module script failed') ||
      errMsg.includes('error loading dynamically imported module');

    if (isChunkError) {
      const now = Date.now();
      const lastReload = parseInt(sessionStorage.getItem('last_chunk_reload_ts') || '0', 10);
      // Auto reload if not reloaded within the last 15 seconds to prevent reload loops
      if (now - lastReload > 15000) {
        sessionStorage.setItem('last_chunk_reload_ts', String(now));
        console.warn("New app version detected, automatically reloading latest assets...");
        window.location.reload();
      }
    }
  }

  handleReload = () => {
    try {
      sessionStorage.removeItem('last_chunk_reload_ts');
    } catch (e) {}
    window.location.reload();
  };

  handleGoHome = () => {
    try {
      sessionStorage.removeItem('last_chunk_reload_ts');
    } catch (e) {}
    window.location.href = '/';
  };

  render() {
    if (this.state.hasError) {
      const errMsg = String(this.state.error?.message || '');
      const isChunkError = 
        errMsg.toLowerCase().includes('failed to fetch') || 
        errMsg.toLowerCase().includes('dynamically imported');

      return (
        <div style={{
          minHeight: '100vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: 'linear-gradient(135deg, #f8fafc 0%, #e2e8f0 100%)',
          padding: '20px',
          fontFamily: "'Hind Siliguri', 'Segoe UI', Tahoma, sans-serif"
        }}>
          <div style={{
            background: '#ffffff',
            maxWidth: '480px',
            width: '100%',
            borderRadius: '16px',
            padding: '32px 28px',
            boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 8px 10px -6px rgba(0, 0, 0, 0.1)',
            textAlign: 'center',
            border: '1px solid #e2e8f0'
          }}>
            <div style={{
              width: '64px',
              height: '64px',
              borderRadius: '50%',
              background: '#eff6ff',
              color: '#2563eb',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '32px',
              margin: '0 auto 16px auto'
            }}>
              {isChunkError ? '🔄' : '⚠️'}
            </div>

            <h2 style={{ fontSize: '20px', fontWeight: 700, color: '#0f172a', margin: '0 0 8px 0' }}>
              {isChunkError ? 'সিস্টেমে নতুন আপডেট এসেছে' : 'সাময়িক লোডিং সমস্যা হয়েছে'}
            </h2>

            <p style={{ fontSize: '14px', color: '#64748b', lineHeight: 1.6, margin: '0 0 24px 0' }}>
              {isChunkError 
                ? 'সিস্টেমের নতুন সংস্করণ প্রকাশিত হয়েছে। নতুন ফিচারগুলো সক্রিয় করতে একবার পেজটি রিলোড করুন।'
                : 'পেজের তথ্য লোড করার সময় একটি সাময়িক সমস্যা হয়েছে। পেজটি পুনরায় রিফ্রেশ করলে ঠিক হয়ে যাবে।'
              }
            </p>

            <div style={{ display: 'flex', gap: '12px', justifyContent: 'center' }}>
              <button
                type="button"
                onClick={this.handleReload}
                style={{
                  background: 'linear-gradient(135deg, #0284c7, #2563eb)',
                  color: '#ffffff',
                  border: 'none',
                  borderRadius: '10px',
                  padding: '10px 20px',
                  fontSize: '14px',
                  fontWeight: 600,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px'
                }}
              >
                <span>🔄</span> পেজ রিলোড করুন
              </button>

              <button
                type="button"
                onClick={this.handleGoHome}
                style={{
                  background: '#f1f5f9',
                  color: '#334155',
                  border: '1px solid #cbd5e1',
                  borderRadius: '10px',
                  padding: '10px 18px',
                  fontSize: '14px',
                  fontWeight: 600,
                  cursor: 'pointer'
                }}
              >
                হোমে যান
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;

