import React, { useState, useEffect } from 'react';
import { useStore } from '../store';
import ws from '../ws';
import { Icons } from './Icons';

interface ChannelPermissionsModalProps {
  onClose: () => void;
  channel_id: string;
}

const PERMISSIONS = [
  { name: 'Mesaj Gönderme', flag: 1 << 0 },
  { name: 'Mesaj Silme', flag: 1 << 1 },
  { name: 'Mesaj Düzenleme', flag: 1 << 2 },
  { name: 'Kullanıcı Atma', flag: 1 << 3 },
  { name: 'Kullanıcı Susturma', flag: 1 << 4 },
  { name: 'Kullanıcı Yasaklama', flag: 1 << 5 },
  { name: 'Yasak Kaldırma', flag: 1 << 6 },
  { name: 'Uyarı Verme', flag: 1 << 7 },
  { name: 'Rolleri Yönet', flag: 1 << 8 },
  { name: 'Kanalları Yönet', flag: 1 << 9 },
  { name: 'Raporları Görüntüle', flag: 1 << 10 },
  { name: 'Raporları Çözümle', flag: 1 << 11 },
  { name: 'Sunucuyu Yönet', flag: 1 << 12 },
  { name: 'Dosya Gönderme', flag: 1 << 13 },
  { name: 'Dosya Silme', flag: 1 << 14 },
  { name: 'Günlük Görüntüleme', flag: 1 << 15 },
  { name: 'Tepki Ekleme', flag: 1 << 16 },
  { name: 'Tepki Kaldırma', flag: 1 << 17 },
  { name: 'Kanal Okuma', flag: 1 << 18 },
  { name: 'Sesli Bağlanma', flag: 1 << 19 },
  { name: 'Sesli Konuşma', flag: 1 << 20 },
  { name: 'Üyeleri Susturma', flag: 1 << 21 },
  { name: 'Üyeleri Sağırlaştırma', flag: 1 << 22 },
  { name: 'Üyeleri Taşıma', flag: 1 << 23 },
  { name: 'Davet Oluşturma', flag: 1 << 24 },
  { name: 'İsim Değiştirme', flag: 1 << 25 },
  { name: 'İsimleri Yönetme', flag: 1 << 26 },
  { name: 'Öncelikli Konuşmacı', flag: 1 << 27 },
];

export const ChannelPermissionsModal: React.FC<ChannelPermissionsModalProps> = ({ onClose, channel_id }) => {
  const activeServerId = useStore((s) => s.activeServerId);
  const [targetId, setTargetId] = useState('');
  const [targetType, setTargetType] = useState<'ROLE' | 'USER'>('ROLE');
  const [allow, setAllow] = useState(0);
  const [deny, setDeny] = useState(0);
  const [existingOverwrites, setExistingOverwrites] = useState<any[]>([]);
  const [selectedOverwrite, setSelectedOverwrite] = useState<any | null>(null);

  useEffect(() => {
    if (activeServerId) {
      ws.send('get_overwrites', { server_id: activeServerId, channel: channel_id });
      const unsub = ws.on<any>('overwrites', (d) => {
        if (Array.isArray(d.overwrites)) {
          setExistingOverwrites(d.overwrites);
        }
        unsub();
      });
    }
  }, [activeServerId, channel_id]);

  const loadOverwrite = (ow: any) => {
    setTargetId(ow.target_id);
    setTargetType(ow.type === 0 ? 'ROLE' : 'USER');
    setAllow(ow.allow);
    setDeny(ow.deny);
    setSelectedOverwrite(ow);
  };

  const setPerm = (flag: number, state: 'allow' | 'deny' | 'neutral') => {
    if (state === 'allow') {
      setAllow(allow | flag);
      setDeny(deny & ~flag);
    } else if (state === 'deny') {
      setDeny(deny | flag);
      setAllow(allow & ~flag);
    } else {
      setAllow(allow & ~flag);
      setDeny(deny & ~flag);
    }
  };

  const handleDelete = () => {
    if (selectedOverwrite) {
      ws.send('update_overwrites', {
        server_id: activeServerId,
        channel: channel_id,
        target_id: selectedOverwrite.target_id,
        target_type: selectedOverwrite.type === 0 ? 'ROLE' : 'USER',
        allow: 0,
        deny: 0,
        delete: true,
      });
      setSelectedOverwrite(null);
      setTargetId('');
      setAllow(0);
      setDeny(0);
      setExistingOverwrites(existingOverwrites.filter(o => o.id !== selectedOverwrite.id));
    }
  };

  const handleSave = () => {
    if (!targetId) {
      alert("Lütfen bir rol veya kullanıcı ID'si girin.");
      return;
    }
    ws.send('update_overwrites', {
      server_id: activeServerId,
      channel: channel_id,
      target_id: targetId,
      target_type: targetType,
      allow,
      deny,
    });
    onClose();
  };

  return (
    <div className="modal-overlay" style={{
      position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
      background: 'rgba(0,0,0,0.7)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000
    }}>
      <div className="modal-content" style={{
        background: 'var(--bg-primary)',
        width: 520,
        borderRadius: 8,
        padding: 24,
        boxShadow: '0 8px 24px rgba(0,0,0,0.4)',
        border: '1px solid var(--border)'
      }}>
        <h2 style={{ marginTop: 0, marginBottom: 20 }}>Kanal İzinleri</h2>

        {/* Existing overwrites */}
        {existingOverwrites.length > 0 && (
          <div style={{ marginBottom: 16 }}>
            <label style={{ display: 'block', marginBottom: 8, fontWeight: 'bold', fontSize: 13 }}>Mevcut İzin Tanımları</label>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {existingOverwrites.map((ow) => (
                <button
                  key={ow.id}
                  onClick={() => loadOverwrite(ow)}
                  style={{
                    padding: '4px 10px',
                    borderRadius: 4,
                    border: '1px solid var(--border)',
                    background: selectedOverwrite?.id === ow.id ? 'var(--brand)' : 'var(--bg-secondary)',
                    color: selectedOverwrite?.id === ow.id ? '#fff' : 'var(--text-normal)',
                    cursor: 'pointer',
                    fontSize: 12,
                  }}
                >
                  {ow.target_id} ({ow.type === 0 ? 'Rol' : 'Kullanıcı'})
                </button>
              ))}
            </div>
          </div>
        )}

        <div style={{ marginBottom: 16, display: 'flex', gap: 12 }}>
          <div style={{ flex: 1 }}>
            <label style={{ display: 'block', marginBottom: 8, fontWeight: 'bold' }}>Hedef Tipi</label>
            <select 
              value={targetType} 
              onChange={e => { setTargetType(e.target.value as any); setSelectedOverwrite(null); }}
              style={{ width: '100%', padding: '10px', borderRadius: 4, border: '1px solid var(--border)', background: 'var(--bg-secondary)', color: 'var(--text-normal)' }}
            >
              <option value="ROLE">Rol</option>
              <option value="USER">Kullanıcı</option>
            </select>
          </div>
          <div style={{ flex: 2 }}>
            <label style={{ display: 'block', marginBottom: 8, fontWeight: 'bold' }}>Hedef ID / Adı</label>
            <input 
              type="text" 
              placeholder={targetType === 'ROLE' ? 'Rol ID' : 'Kullanıcı Adı'}
              value={targetId} 
              onChange={e => setTargetId(e.target.value)}
              style={{ width: '100%', padding: '10px', borderRadius: 4, border: '1px solid var(--border)', background: 'var(--bg-secondary)', color: 'var(--text-normal)' }}
            />
          </div>
        </div>

        <div style={{ marginBottom: 24 }}>
          <label style={{ display: 'block', marginBottom: 8, fontWeight: 'bold' }}>İzin Ayarları</label>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxHeight: 300, overflowY: 'auto', paddingRight: 8 }}>
            {PERMISSIONS.map(p => {
              const isAllowed = (allow & p.flag) === p.flag;
              const isDenied = (deny & p.flag) === p.flag;
              
              return (
                <div key={p.flag} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '8px 10px', background: 'var(--bg-secondary)', borderRadius: 4 }}>
                  <span style={{ fontSize: 13 }}>{p.name}</span>
                  <div style={{ display: 'flex', gap: 4, background: 'var(--bg-tertiary)', borderRadius: 4, padding: 2 }}>
                    <button 
                      onClick={() => setPerm(p.flag, 'allow')}
                      style={{ 
                        width: 32, height: 32, borderRadius: 4, border: 'none', cursor: 'pointer',
                        background: isAllowed ? '#43b581' : 'transparent', color: isAllowed ? '#fff' : 'var(--text-muted)'
                      }}
                    >
                      <Icons.Check size={16} />
                    </button>
                    <button 
                      onClick={() => setPerm(p.flag, 'neutral')}
                      style={{ 
                        width: 32, height: 32, borderRadius: 4, border: 'none', cursor: 'pointer',
                        background: !isAllowed && !isDenied ? '#4f545c' : 'transparent', color: !isAllowed && !isDenied ? '#fff' : 'var(--text-muted)'
                      }}
                    >
                      <Icons.Minus size={16} />
                    </button>
                    <button 
                      onClick={() => setPerm(p.flag, 'deny')}
                      style={{ 
                        width: 32, height: 32, borderRadius: 4, border: 'none', cursor: 'pointer',
                        background: isDenied ? '#f04747' : 'transparent', color: isDenied ? '#fff' : 'var(--text-muted)'
                      }}
                    >
                      <Icons.X size={16} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12 }}>
          <button onClick={onClose} style={{ padding: '10px 16px', background: 'transparent', border: 'none', color: 'var(--text-normal)', cursor: 'pointer' }}>İptal</button>
          {selectedOverwrite && (
            <button onClick={handleDelete} style={{ padding: '10px 16px', background: '#f04747', border: 'none', color: '#fff', borderRadius: 4, cursor: 'pointer' }}>Sil</button>
          )}
          <button onClick={handleSave} style={{ padding: '10px 16px', background: 'var(--brand)', border: 'none', color: '#fff', borderRadius: 4, cursor: 'pointer', fontWeight: 'bold' }}>Kaydet</button>
        </div>
      </div>
    </div>
  );
};
