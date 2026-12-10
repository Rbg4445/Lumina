import { useState, useRef, useEffect } from 'react';
import { roleColor, avatarUrl, bannerUrl } from './Avatar';
import { useStore } from '../store';
import { config } from '../config';
import ws from '../ws';
import { useLocalSettings } from '../hooks/useLocalSettings';

export function SettingsPanel() {
  const user = useStore((s) => s.user);
  const theme = useStore((s) => s.theme);
  const setTheme = useStore((s) => s.setTheme);
  const [displayName, setDisplayName] = useState('');
  const [bio, setBio] = useState('');
  const [customStatus, setCustomStatus] = useState('');
  const [games, setGames] = useState('');
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [uploadingBanner, setUploadingBanner] = useState(false);
  const [avatarKey, setAvatarKey] = useState(0);
  const [bannerKey, setBannerKey] = useState(0);
  const avatarInputRef = useRef<HTMLInputElement>(null);
  const bannerInputRef = useRef<HTMLInputElement>(null);
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => { isMountedRef.current = false; };
  }, []);

  // Password change states
  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [pwdMessage, setPwdMessage] = useState('');
  const [pwdError, setPwdError] = useState(false);
  const [changingPwd, setChangingPwd] = useState(false);

  // Autostart state
  const [autostartEnabled, setAutostartEnabled] = useState(false);

  useEffect(() => {
    window.electronAPI?.getAutostart?.().then((val) => {
      if (typeof val === 'boolean') setAutostartEnabled(val);
    });
  }, []);

  if (!user) return null;

  useEffect(() => {
    const unsub = ws.on<{
      username: string;
      display_name: string;
      bio: string;
      custom_status: string;
      games: string;
    }>('profile_data', (d) => {
      if (d.username === user.username) {
        setDisplayName(d.display_name || '');
        setBio(d.bio || '');
        setCustomStatus(d.custom_status || '');
        setGames(d.games || '');
      }
    });
    ws.send('get_profile', { username: user.username });
    return unsub;
  }, [user.username]);

  const saveProfile = () => {
    setSaving(true);
    ws.send('update_profile', {
      display_name: displayName.trim(),
      bio: bio.trim(),
      custom_status: customStatus.trim(),
      games: games.trim(),
    });
    const timeout = setTimeout(() => {
      if (!isMountedRef.current) return;
      setSaving(false);
      setMessage('Profil güncellenemedi: Sunucu yanıt vermedi.');
      setTimeout(() => { if (isMountedRef.current) setMessage(''); }, 4000);
    }, 10000);
    const unsub = ws.once('profile_updated', () => {
      clearTimeout(timeout);
      if (!isMountedRef.current) return;
      setMessage('Profil başarıyla güncellendi.');
      setSaving(false);
      setTimeout(() => { if (isMountedRef.current) setMessage(''); }, 3000);
    });
    // Cleanup if component unmounts before server responds
    return () => { clearTimeout(timeout); unsub(); };
  };

  const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingAvatar(true);
    try {
      const resp = await fetch(`${config.updateUrl}/upload_avatar?username=${encodeURIComponent(user.username)}`, {
        method: 'POST', body: file,
      });
      const data = await resp.json() as { success: boolean };
      if (data.success) {
        setAvatarKey((k) => k + 1);
        setMessage('Profil fotoğrafı güncellendi.');
        setTimeout(() => setMessage(''), 3000);
      }
    } catch (err) {
      console.error('Avatar upload failed:', err);
    }
    setUploadingAvatar(false);
  };

  const handleBannerChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingBanner(true);
    try {
      const resp = await fetch(`${config.updateUrl}/upload_banner?username=${encodeURIComponent(user.username)}`, {
        method: 'POST', body: file,
      });
      const data = await resp.json() as { success: boolean };
      if (data.success) {
        setBannerKey((k) => k + 1);
        setMessage('Profil bannerı güncellendi.');
        setTimeout(() => setMessage(''), 3000);
      }
    } catch (err) {
      console.error('Banner upload failed:', err);
    }
    setUploadingBanner(false);
  };

  const changePassword = (e: React.FormEvent) => {
    e.preventDefault();
    if (!oldPassword || !newPassword) return;
    setChangingPwd(true);
    setPwdMessage('');
    setPwdError(false);

    ws.send('change_password', { old_password: oldPassword, new_password: newPassword });
    
    let resolved = false;
    const timeout = setTimeout(() => {
      if (!resolved) {
        resolved = true;
        setChangingPwd(false);
        setPwdError(true);
        setPwdMessage('Şifre değiştirilemedi: Sunucu yanıt vermedi.');
      }
    }, 10000);
    
    const unsubSuccess = ws.once<{ success?: boolean }>('password_changed', (d) => {
      if (resolved) return;
      resolved = true;
      clearTimeout(timeout);
      setChangingPwd(false);
      setOldPassword('');
      setNewPassword('');
      setPwdError(false);
      setPwdMessage('Şifreniz başarıyla güncellendi.');
      setTimeout(() => setPwdMessage(''), 4000);
    });

    const unsubError = ws.once<{ message: string }>('error', (d) => {
      if (resolved) return;
      resolved = true;
      clearTimeout(timeout);
      setChangingPwd(false);
      setPwdError(true);
      setPwdMessage(`Hata: ${d.message}`);
    });
  };

  return (
    <div className="settings-panel">
      <div className="settings-section">
        <h3>Profil Görünümü</h3>

        {/* Banner Preview & Upload */}
        <div style={{ position: 'relative', borderRadius: 12, overflow: 'hidden', border: '1px solid var(--border)', marginBottom: 8 }}>
          <div
            style={{
              height: 120,
              backgroundImage: `url(${bannerUrl(user.username)}?k=${bannerKey})`,
              backgroundSize: 'cover',
              backgroundPosition: 'center',
              backgroundColor: '#0c2233',
            }}
          />
          <div style={{ position: 'absolute', top: 12, right: 12 }}>
            <button className="settings-save-btn" onClick={() => bannerInputRef.current?.click()} disabled={uploadingBanner}>
              {uploadingBanner ? 'Yükleniyor...' : 'Banner Değiştir'}
            </button>
            <input
              ref={bannerInputRef}
              type="file" accept="image/*"
              style={{ display: 'none' }}
              onChange={handleBannerChange}
            />
          </div>
        </div>

        {/* Avatar Preview & Upload */}
        <div className="settings-row" style={{ alignItems: 'center', gap: 16 }}>
          <div className="settings-avatar-preview">
            <img
              key={avatarKey}
              src={`${avatarUrl(user.username)}?k=${avatarKey}`}
              alt={user.username}
              onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
              style={{ width: 80, height: 80, borderRadius: '50%', objectFit: 'cover' }}
            />
          </div>
          <div>
            <button className="settings-save-btn" onClick={() => avatarInputRef.current?.click()} disabled={uploadingAvatar}>
              {uploadingAvatar ? 'Yükleniyor...' : 'Fotoğraf Değiştir'}
            </button>
            <input
              ref={avatarInputRef}
              type="file" accept="image/*"
              style={{ display: 'none' }}
              onChange={handleAvatarChange}
            />
          </div>
        </div>
      </div>

      <div className="settings-section">
        <h3>Profil Bilgileri</h3>
        
        {/* Username (Locked) */}
        <div className="settings-row">
          <div>
            <div className="settings-row-label">{user.username}</div>
            <div className="settings-row-value">Kullanıcı Adı (Değiştirilemez)</div>
          </div>
        </div>

        {/* Display Name / Takma Ad */}
        <div className="settings-row" style={{ flexDirection: 'column', alignItems: 'stretch', gap: 6 }}>
          <div className="settings-row-label">Takma Adı (Görünen İsim)</div>
          <input
            type="text"
            className="settings-input"
            placeholder="Görünen takma adınızı girin..."
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
          />
        </div>

        {/* Custom Status / Özel Durum */}
        <div className="settings-row" style={{ flexDirection: 'column', alignItems: 'stretch', gap: 6 }}>
          <div className="settings-row-label">Özel Durum Mesajı</div>
          <input
            type="text"
            className="settings-input"
            placeholder="Örn: yoğurtçu, itinayla yoğurt yapılır..."
            value={customStatus}
            onChange={(e) => setCustomStatus(e.target.value)}
          />
        </div>

        {/* Bio / Biyografi */}
        <div className="settings-row" style={{ flexDirection: 'column', alignItems: 'stretch', gap: 6 }}>
          <div className="settings-row-label">Biyografi</div>
          <textarea
            className="settings-input"
            placeholder="Kendinizden bahsedin..."
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            rows={3}
          />
        </div>

        {/* Games Collection / Oyun Koleksiyonu */}
        <div className="settings-row" style={{ flexDirection: 'column', alignItems: 'stretch', gap: 6 }}>
          <div className="settings-row-label">Oyun Koleksiyonu (Virgülle ayırın)</div>
          <input
            type="text"
            className="settings-input"
            placeholder="Örn: Assetto Corsa, MW3, Ride 5"
            value={games}
            onChange={(e) => setGames(e.target.value)}
          />
        </div>

        {message && <div style={{ color: 'var(--text-positive)', fontSize: 13, marginTop: 4 }}>{message}</div>}
        <button className="settings-save-btn" onClick={saveProfile} disabled={saving}>
          {saving ? 'Kaydediliyor...' : 'Değişiklikleri Kaydet'}
        </button>
      </div>

      {/* Arayüz Temaları Section */}
      <div className="settings-section">
        <h3>Arayüz Teması</h3>
        <p style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 12 }}>
          Lumina'nın tüm görünümünü değiştirecek premium bir arayüz teması seçin.
        </p>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: 10, marginBottom: 16 }}>
          {[
            { id: 'premium-charcoal', name: 'Premium Charcoal', desc: 'Klasik Gümüş & Kömür', bg: '#15171c', border: '#ffffff', brand: '#ffffff' },
            { id: 'neon-dark', name: 'Neon Dark', desc: 'Turkuaz & Neon Yeşil', bg: '#0c101b', border: '#00ffcc', brand: '#00ffcc' },
            { id: 'cyberpunk', name: 'Cyberpunk', desc: 'Neon Pembe & Cyber', bg: '#150522', border: '#ff0055', brand: '#ff0055' },
            { id: 'rgb-wave', name: 'RGB Wave', desc: 'Renk Değiştiren RGB', bg: '#111118', border: '#7f00ff', brand: '#ff007f' },
            { id: 'glassmorphism', name: 'Glassmorphism', desc: 'Buzlu Cam & Canlı', bg: 'rgba(15, 20, 32, 0.65)', border: 'rgba(255,255,255,0.15)', brand: '#7000ff' }
          ].map((t) => (
            <div
              key={t.id}
              onClick={() => setTheme(t.id)}
              style={{
                background: 'var(--bg-secondary)',
                border: theme === t.id ? `2px solid ${t.brand}` : '1.5px solid var(--border)',
                borderRadius: 10,
                padding: '12px 10px',
                cursor: 'pointer',
                display: 'flex',
                flexDirection: 'column',
                gap: 6,
                position: 'relative',
                overflow: 'hidden',
                transition: 'all 0.2s ease',
                boxShadow: theme === t.id ? `0 0 12px ${t.brand}30` : 'none',
              }}
              className="theme-card-option"
            >
              {/* Color previews */}
              <div style={{ display: 'flex', gap: 4, height: 16, alignItems: 'center' }}>
                <div style={{ width: 12, height: 12, borderRadius: '50%', background: t.bg, border: '1px solid rgba(255,255,255,0.1)' }} />
                <div style={{ width: 12, height: 12, borderRadius: '50%', background: t.brand }} />
              </div>
              <div>
                <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-normal)' }}>{t.name}</div>
                <div style={{ fontSize: 10, color: 'var(--text-muted)', marginTop: 2 }}>{t.desc}</div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Password Change Section */}
      <div className="settings-section">
        <h3>Şifre Değiştir</h3>
        <form onSubmit={changePassword} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div className="settings-row" style={{ flexDirection: 'column', alignItems: 'stretch', gap: 6 }}>
            <div className="settings-row-label">Mevcut Şifre</div>
            <input
              type="password"
              className="settings-input"
              value={oldPassword}
              onChange={(e) => setOldPassword(e.target.value)}
              placeholder="••••••••"
              required
            />
          </div>
          <div className="settings-row" style={{ flexDirection: 'column', alignItems: 'stretch', gap: 6 }}>
            <div className="settings-row-label">Yeni Şifre</div>
            <input
              type="password"
              className="settings-input"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="••••••••"
              required
            />
          </div>
          {pwdMessage && (
            <div style={{ color: pwdError ? 'var(--text-danger)' : 'var(--text-positive)', fontSize: 13 }}>
              {pwdMessage}
            </div>
          )}
          <button className="settings-save-btn" type="submit" disabled={changingPwd || !oldPassword || !newPassword}>
            {changingPwd ? 'Değiştiriliyor...' : 'Şifreyi Güncelle'}
          </button>
        </form>
      </div>

      {/* App Info Section */}
      <div className="settings-section" style={{ marginTop: 12 }}>
        <h3>Uygulama Bilgileri</h3>
        <div className="settings-row">
          <div>
            <div className="settings-row-label">v{config.version}</div>
            <div className="settings-row-value">Sürüm</div>
          </div>
        </div>
        <div className="settings-row">
          <button
            className="settings-save-btn"
            onClick={() => window.electronAPI?.checkForUpdates()}
            style={{ width: '100%' }}
          >
            Güncellemeleri Denetle
          </button>
        </div>

        <div className="settings-row" style={{ alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <div className="settings-row-label">Bilgisayarla Başlat</div>
            <div className="settings-row-value" style={{ fontSize: 11 }}>Windows açılınca Lumina otomatik başlar</div>
          </div>
          <label style={{ position: 'relative', display: 'inline-block', width: 42, height: 22, cursor: 'pointer', flexShrink: 0 }}>
            <input
              type="checkbox"
              checked={autostartEnabled}
              onChange={async (e) => {
                const val = e.target.checked;
                setAutostartEnabled(val);
                await window.electronAPI?.setAutostart?.(val);
              }}
              style={{ opacity: 0, width: 0, height: 0 }}
            />
            <span style={{
              position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,
              backgroundColor: autostartEnabled ? 'var(--brand)' : '#4f545c',
              borderRadius: 22, transition: '0.2s',
            }}>
              <span style={{
                position: 'absolute', height: 18, width: 18,
                left: autostartEnabled ? 22 : 2, bottom: 2,
                backgroundColor: 'white', borderRadius: '50%', transition: '0.2s',
              }} />
            </span>
          </label>
        </div>
      </div>
    </div>
  );
}
