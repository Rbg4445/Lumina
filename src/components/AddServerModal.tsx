import React from 'react';
import { useStore } from '../store';
import { config } from '../config';
import ws from '../ws';
import type { Server } from '../types';
import { Icons } from './Icons';

interface Props {
  onClose: () => void;
}

export const AddServerModal: React.FC<Props> = ({ onClose }) => {
  const user = useStore((s) => s.user);
  const setServers = useStore((s) => s.setServers);
  const servers = useStore((s) => s.servers) || [];

  const [activeTab, setActiveTab] = React.useState<'create' | 'join'>('create');
  const [name, setName] = React.useState('');
  const [description, setDescription] = React.useState('');
  const [inviteCode, setInviteCode] = React.useState('');
  const [iconFile, setIconFile] = React.useState<File | null>(null);
  const [iconPreview, setIconPreview] = React.useState<string>('');
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState('');
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  React.useEffect(() => {
    const unsubJoined = ws.on('server_joined', (d: any) => {
      setLoading(false);
      onClose();
    });
    const unsubErr = ws.on('error', (d: any) => {
      if (d.message) setError(d.message);
      setLoading(false);
    });
    return () => {
      unsubJoined();
      unsubErr();
    };
  }, [onClose]);

  const handleCreate = async () => {
    const trimmed = name.trim();
    if (!trimmed) { setError('Sunucu adı boş olamaz'); return; }
    if (!user) { setError('Giriş yapılmamış'); return; }
    setLoading(true);
    setError('');
    try {
      const serverId = String(Date.now());
      const remembered = localStorage.getItem('remembered_user');
      let adminPassword = '';
      if (remembered) {
        try { adminPassword = JSON.parse(remembered).password || ''; } catch {}
      }
      const res = await fetch(`${config.updateUrl}/api/admin/action`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          admin_username: user.username,
          admin_password: adminPassword,
          action: 'create_server',
          server_id: serverId,
          name: trimmed,
          description: description.trim(),
        }),
      });
      const data = await res.json();
      if (data.success) {
        if (iconFile) {
          try {
            await fetch(`${config.updateUrl}/upload_server_icon?server_id=${serverId}`, {
              method: 'POST',
              body: iconFile,
            });
          } catch (e) {
            console.error('Server icon upload failed:', e);
          }
        }
        onClose();
      } else {
        setError(data.error || data.message || 'Sunucu oluşturulamadı');
      }
    } catch (e) {
      setError('Bağlantı hatası');
    } finally {
      setLoading(false);
    }
  };

  const handleJoin = () => {
    const code = inviteCode.trim();
    if (!code) {
      setError('Davet kodu boş olamaz');
      return;
    }
    setLoading(true);
    setError('');
    ws.send('join_server_by_invite', { code });
  };

  return (
    <div
      className="modal-overlay"
      style={{
        position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
        background: 'rgba(0,0,0,0.7)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        zIndex: 1000,
      }}
    >
      <div
        className="modal-content"
        style={{
          background: 'var(--bg-primary)',
          width: 440,
          borderRadius: 8,
          padding: 24,
          boxShadow: '0 8px 24px rgba(0,0,0,0.4)',
          border: '1px solid var(--border)',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
          <h2 style={{ margin: 0, fontSize: 20, fontWeight: 600 }}>Sunucu Ayarları</h2>
          <button
            onClick={onClose}
            style={{
              background: 'none', border: 'none', color: 'var(--text-muted)',
              cursor: 'pointer', padding: 4, display: 'flex',
            }}
          >
            <Icons.X size={20} />
          </button>
        </div>

        {/* Tabs */}
        <div style={{ display: 'flex', borderBottom: '1px solid var(--border)', marginBottom: 20, gap: 16 }}>
          <button
            onClick={() => { setActiveTab('create'); setError(''); }}
            style={{
              background: 'none', border: 'none',
              borderBottom: activeTab === 'create' ? '2px solid var(--brand)' : '2px solid transparent',
              color: activeTab === 'create' ? 'var(--text-normal)' : 'var(--text-muted)',
              padding: '8px 4px', cursor: 'pointer', fontSize: 14, fontWeight: 600
            }}
          >
            Sunucu Oluştur
          </button>
          <button
            onClick={() => { setActiveTab('join'); setError(''); }}
            style={{
              background: 'none', border: 'none',
              borderBottom: activeTab === 'join' ? '2px solid var(--brand)' : '2px solid transparent',
              color: activeTab === 'join' ? 'var(--text-normal)' : 'var(--text-muted)',
              padding: '8px 4px', cursor: 'pointer', fontSize: 14, fontWeight: 600
            }}
          >
            Sunucuya Katıl
          </button>
        </div>

        {activeTab === 'create' ? (
          <>
            {/* Server Icon Picker */}
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', marginBottom: 16 }}>
              <input
                type="file"
                ref={fileInputRef}
                accept="image/png,image/jpeg,image/webp,image/gif"
                style={{ display: 'none' }}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) {
                    setIconFile(file);
                    setIconPreview(URL.createObjectURL(file));
                  }
                }}
              />
              <div
                onClick={() => fileInputRef.current?.click()}
                style={{
                  width: 72,
                  height: 72,
                  borderRadius: '50%',
                  border: '2px dashed var(--brand)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                  overflow: 'hidden',
                  background: 'var(--bg-secondary)',
                  position: 'relative',
                  transition: 'all 0.2s ease',
                }}
                title="Sunucu İkonu Yükle"
              >
                {iconPreview ? (
                  <img src={iconPreview} alt="Preview" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, color: 'var(--brand)' }}>
                    <Icons.Upload size={20} />
                    <span style={{ fontSize: 10, fontWeight: 700 }}>İKON SEÇ</span>
                  </div>
                )}
              </div>
            </div>

            <div style={{ marginBottom: 16 }}>
              <label style={{ display: 'block', marginBottom: 6, fontSize: 12, fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase' }}>
                Sunucu Adı
              </label>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleCreate()}
                placeholder="Sunucu adı girin"
                style={{
                  width: '100%',
                  padding: '10px 12px',
                  background: 'var(--bg-secondary)',
                  border: '1px solid var(--border)',
                  borderRadius: 4,
                  color: 'var(--text-normal)',
                  fontSize: 14,
                  outline: 'none',
                  boxSizing: 'border-box',
                }}
                autoFocus
              />
            </div>
            <div style={{ marginBottom: 16 }}>
              <label style={{ display: 'block', marginBottom: 6, fontSize: 12, fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase' }}>
                Açıklama
              </label>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Sunucu için kısa bir açıklama"
                rows={3}
                style={{
                  width: '100%',
                  padding: '10px 12px',
                  background: 'var(--bg-secondary)',
                  border: '1px solid var(--border)',
                  borderRadius: 4,
                  color: 'var(--text-normal)',
                  fontSize: 14,
                  outline: 'none',
                  boxSizing: 'border-box',
                  resize: 'vertical',
                }}
              />
            </div>
          </>
        ) : (
          <div style={{ marginBottom: 16 }}>
            <label style={{ display: 'block', marginBottom: 6, fontSize: 12, fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase' }}>
              Davet Kodu
            </label>
            <input
              value={inviteCode}
              onChange={(e) => setInviteCode(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleJoin()}
              placeholder="h7Gk2s9F"
              style={{
                width: '100%',
                padding: '10px 12px',
                background: 'var(--bg-secondary)',
                border: '1px solid var(--border)',
                borderRadius: 4,
                color: 'var(--text-normal)',
                fontSize: 14,
                outline: 'none',
                boxSizing: 'border-box',
              }}
              autoFocus
            />
          </div>
        )}

        {error && (
          <div style={{ color: '#f04747', fontSize: 13, marginBottom: 12 }}>
            {error}
          </div>
        )}

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12 }}>
          <button
            onClick={onClose}
            style={{
              padding: '10px 20px',
              background: 'transparent',
              border: 'none',
              color: 'var(--text-muted)',
              cursor: 'pointer',
              fontSize: 14,
            }}
          >
            İptal
          </button>
          <button
            onClick={activeTab === 'create' ? handleCreate : handleJoin}
            disabled={loading}
            style={{
              padding: '10px 20px',
              background: loading ? 'var(--brand-dim)' : 'var(--brand)',
              border: 'none',
              borderRadius: 4,
              color: '#fff',
              cursor: loading ? 'not-allowed' : 'pointer',
              fontWeight: 500,
              fontSize: 14,
            }}
          >
            {loading ? (activeTab === 'create' ? 'Oluşturuluyor...' : 'Katılınıyor...') : (activeTab === 'create' ? 'Oluştur' : 'Sunucuya Katıl')}
          </button>
        </div>
      </div>
    </div>
  );
};
