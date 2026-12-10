import { useState, useEffect } from 'react';
import ws from '../ws';
import { useStore } from '../store';
import { config } from '../config';

export function LoginScreen() {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(false);

  const setUser = useStore((s) => s.setUser);

  useEffect(() => {
    const remembered = localStorage.getItem('remembered_user');
    if (!remembered) return;

    try {
      const { username: rUname, password: rPassword } = JSON.parse(remembered);
      if (!rUname || !rPassword) return;

      const attemptLogin = () => {
        setLoading(true);
        ws.send('login', { username: rUname, password: rPassword });
      };

      if (ws.isConnected()) {
        attemptLogin();
      } else {
        const unsub = ws.on('connected', () => {
          attemptLogin();
          unsub();
        });
        return unsub;
      }
    } catch (e) {
      localStorage.removeItem('remembered_user');
    }
  }, []);

  useEffect(() => {
    const unsub1 = ws.on<{ success: boolean; username?: string; role?: string; error?: string }>('login_response', (d) => {
      setLoading(false);
      if (d.success) {
        const userData = { username: d.username!, role: d.role! as never, status: (d as any).status || 'online' };
        ws.setCurrentUser(userData);
        setUser(userData);
        // Flush any queued messages now that we're authenticated
        ws.setAuthenticated();
        const initialServerId = useStore.getState().activeServerId || 'default';
        ws.send('get_channels', { server_id: initialServerId });
        // Immediately broadcast saved status to server friends
        ws.send('user_status_update', { status: (d as any).status || 'online' });
      } else {
        localStorage.removeItem('remembered_user');
        setError(d.error || 'Giriş başarısız.');
      }
    });
    const unsub2 = ws.on<{ success: boolean; error?: string }>('register_response', (d) => {
      setLoading(false);
      if (d.success) {
        setSuccess('Kayıt başarılı! Admin onayı bekleniyor...');
        setMode('login');
      } else {
        setError(d.error || 'Kayıt başarısız.');
      }
    });
    return () => { unsub1(); unsub2(); };
  }, [setUser]);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    if (!username.trim() || !password.trim()) {
      setError('Kullanıcı adı ve şifre gerekli.');
      return;
    }
    setLoading(true);
    if (mode === 'login') {
      localStorage.setItem('remembered_user', JSON.stringify({ username: username.trim(), password }));
      ws.send('login', { username: username.trim(), password });
    } else {
      ws.send('register', { username: username.trim(), password });
    }
  };

  return (
    <div className="login-screen">
      <div className="login-card">
        <div className="login-logo">
          <img className="login-logo-icon" src="/icon.png" alt="Lumina" />
          <div>
            <div className="login-title">
              {mode === 'login' ? 'Lumina\'ya hoş geldin!' : 'Yeni hesap oluştur'}
            </div>
            <div className="login-subtitle">
              {mode === 'login' ? 'Lumina Yönetim Paneline giriş yap.' : 'Admin onayı gerektirir.'}
            </div>
          </div>
        </div>
        <form onSubmit={submit} className="login-form">
          <div className="form-group">
            <label className="form-label">Kullanıcı Adı</label>
            <input
              className="form-input"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              autoComplete="username"
              placeholder="kullanıcı adı"
            />
          </div>
          <div className="form-group">
            <label className="form-label">Şifre</label>
            <input
              className="form-input"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              placeholder="şifre"
            />
          </div>
          {error && <div className="error-msg">{error}</div>}
          {success && <div className="success-msg">{success}</div>}
          <button className="btn-primary" disabled={loading}>
            {loading ? 'Lütfen bekleyin...' : mode === 'login' ? 'Giriş Yap' : 'Kayıt Ol'}
          </button>
        </form>
        <div className="login-switch">
          {mode === 'login' ? (
            <span onClick={() => { setMode('register'); setError(''); }}>
              Hesabın yok mu? Kayıt ol
            </span>
          ) : (
            <span onClick={() => { setMode('login'); setError(''); }}>
              Zaten hesabın var mı? Giriş yap
            </span>
          )}
        </div>
        <div className="login-version">v{config.version}</div>
      </div>
    </div>
  );
}
