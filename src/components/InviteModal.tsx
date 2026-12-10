import React, { useState, useEffect } from 'react';
import { useStore } from '../store';
import type { Server } from '../types';
import { Icons } from './Icons';
import ws from '../ws';
import { serverIconUrl } from './Avatar';

interface InviteModalProps {
  server: Server;
  channelName?: string;
  onClose: () => void;
}

const DURATION_OPTIONS = [
  { label: '30 Dakika', value: 1800 },
  { label: '1 Saat', value: 3600 },
  { label: '6 Saat', value: 21600 },
  { label: '12 Saat', value: 43200 },
  { label: '1 Gün', value: 86400 },
  { label: '7 Gün', value: 604800 },
  { label: 'Asla (Süresiz)', value: 0 },
];

const MAX_USES_OPTIONS = [
  { label: 'Sınırsız', value: 0 },
  { label: '1 Kullanım', value: 1 },
  { label: '5 Kullanım', value: 5 },
  { label: '10 Kullanım', value: 10 },
  { label: '25 Kullanım', value: 25 },
  { label: '50 Kullanım', value: 50 },
  { label: '100 Kullanım', value: 100 },
];

export function InviteModal({ server, channelName, onClose }: InviteModalProps) {
  const user = useStore((s) => s.user);
  const friendsList = useStore((s) => s.friends) || [];

  const [inviteCode, setInviteCode] = useState('');
  const [copied, setCopied] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [invitedFriends, setInvitedFriends] = useState<string[]>([]);
  const [showSettings, setShowSettings] = useState(false);

  const [durationSec, setDurationSec] = useState(604800); // Default 7 days
  const [maxUses, setMaxUses] = useState(0); // Default unlimited
  const [generating, setGenerating] = useState(false);

  useEffect(() => {
    generateInvite(604800, 0);
  }, [server.id]);

  const generateInvite = (dur: number, maxU: number) => {
    setGenerating(true);
    ws.send('create_invite', {
      server_id: server.id,
      duration_sec: dur,
      max_uses: maxU,
    });

    const unsub = ws.on<any>('invite_created', (d) => {
      if (d.code) {
        setInviteCode(d.code);
      }
      setGenerating(false);
      unsub();
    });
  };

  const inviteLink = inviteCode ? `https://rbgprojects.xyz/invite/${inviteCode}` : 'Bağlantı üretiliyor...';

  const handleCopy = () => {
    if (!inviteCode) return;
    navigator.clipboard.writeText(inviteLink);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleInviteFriend = (friendName: string) => {
    if (invitedFriends.includes(friendName)) return;

    ws.send('send_notification', {
      recipient: friendName,
      type: 'dm',
      message: `${user?.username || 'Bir kullanıcı'} seni ${server.name} sunucusuna davet etti! Katılmak için bağlantı: ${inviteLink}`,
    });

    setInvitedFriends([...invitedFriends, friendName]);
  };

  const filteredFriends = friendsList.filter((f: any) =>
    f.username.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(0,0,0,0.75)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 10010,
        fontFamily: 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'
      }}
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          background: '#313338',
          borderRadius: 14,
          maxWidth: 460,
          width: '90%',
          overflow: 'hidden',
          boxShadow: '0 16px 48px rgba(0,0,0,0.6)',
          border: '1px solid rgba(255,255,255,0.06)',
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        {/* Modal Header */}
        <div style={{ padding: '20px 24px 12px', position: 'relative' }}>
          <button
            onClick={onClose}
            style={{
              position: 'absolute',
              top: 18,
              right: 20,
              background: 'none',
              border: 'none',
              color: '#949ba4',
              cursor: 'pointer',
            }}
          >
            <Icons.X size={20} />
          </button>

          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 4 }}>
            <img
              src={serverIconUrl(server.id)}
              alt={server.name}
              style={{ width: 28, height: 28, borderRadius: '50%', objectFit: 'cover' }}
              onError={(e) => { (e.target as HTMLElement).style.display = 'none'; }}
            />
            <h3 style={{ fontSize: 16, fontWeight: 700, color: '#f2f3f5', margin: 0 }}>
              Arkadaşlarını {server.name} Sunucusuna Davet Et
            </h3>
          </div>

          {channelName && (
            <div style={{ fontSize: 12, color: '#b5bac1', display: 'flex', alignItems: 'center', gap: 4, marginTop: 4 }}>
              <Icons.Hash size={14} color="#949ba4" /> <span>{channelName}</span>
            </div>
          )}
        </div>

        {/* Quick Friend Invite Search & List */}
        <div style={{ padding: '0 24px 16px' }}>
          <div style={{ position: 'relative', marginBottom: 12 }}>
            <input
              type="text"
              placeholder="Arkadaş ara..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              style={{
                width: '100%',
                background: '#1e1f22',
                border: 'none',
                padding: '10px 12px 10px 36px',
                borderRadius: 6,
                color: '#dbdee1',
                fontSize: 13,
                outline: 'none',
              }}
            />
            <div style={{ position: 'absolute', left: 10, top: 10, color: '#949ba4' }}>
              <Icons.Search size={16} />
            </div>
          </div>

          <div style={{ maxHeight: 180, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 6, paddingRight: 4 }}>
            {filteredFriends.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '16px 0', color: '#949ba4', fontSize: 13 }}>
                Arkadaş bulunamadı.
              </div>
            ) : (
              filteredFriends.map((f: any) => {
                const isInvited = invitedFriends.includes(f.username);
                const isOnline = f.status === 'online';

                return (
                  <div
                    key={f.username}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '8px 10px',
                      borderRadius: 8,
                      background: '#2b2d31',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <div style={{ position: 'relative' }}>
                        <div style={{
                          width: 32, height: 32, borderRadius: '50%', background: '#5865f2',
                          display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontWeight: 700, fontSize: 13
                        }}>
                          {f.username.charAt(0).toUpperCase()}
                        </div>
                        <span style={{
                          position: 'absolute', bottom: -1, right: -1, width: 10, height: 10, borderRadius: '50%',
                          background: isOnline ? '#23a55a' : '#80848e', border: '2px solid #2b2d31'
                        }} />
                      </div>

                      <div style={{ display: 'flex', flexDirection: 'column' }}>
                        <span style={{ fontSize: 13, fontWeight: 600, color: '#f2f3f5' }}>{f.username}</span>
                        <span style={{ fontSize: 11, color: '#949ba4' }}>{isOnline ? 'Çevrim İçi' : 'Çevrim Dışı'}</span>
                      </div>
                    </div>

                    <button
                      onClick={() => handleInviteFriend(f.username)}
                      disabled={isInvited}
                      style={{
                        background: isInvited ? 'rgba(35,165,90,0.15)' : 'none',
                        border: isInvited ? '1px solid #23a55a' : '1px solid #5865f2',
                        color: isInvited ? '#23a55a' : '#5865f2',
                        padding: '6px 14px',
                        borderRadius: 4,
                        fontSize: 12,
                        fontWeight: 600,
                        cursor: isInvited ? 'default' : 'pointer',
                        transition: 'all 0.15s ease',
                      }}
                    >
                      {isInvited ? 'Davet Edildi ✓' : 'Davet Et'}
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </div>

        <div style={{ height: 1, background: 'rgba(255,255,255,0.06)' }} />

        {/* Invite Link Box */}
        <div style={{ padding: 24, background: '#2b2d31' }}>
          <label style={{ fontSize: 11, fontWeight: 700, color: '#b5bac1', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
            VEYA SUNUCU DAVET BAĞLANTISINI GÖNDER
          </label>

          <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
            <input
              type="text"
              readOnly
              value={inviteLink}
              style={{
                flex: 1,
                background: '#1e1f22',
                border: 'none',
                padding: '10px 12px',
                borderRadius: 4,
                color: '#dbdee1',
                fontSize: 14,
                outline: 'none',
                fontWeight: 500,
              }}
            />
            <button
              onClick={handleCopy}
              disabled={generating}
              style={{
                background: copied ? '#23a55a' : '#5865f2',
                color: '#fff',
                border: 'none',
                padding: '10px 18px',
                borderRadius: 4,
                fontSize: 13,
                fontWeight: 600,
                cursor: 'pointer',
                transition: 'background 0.15s ease',
                flexShrink: 0,
              }}
            >
              {copied ? 'Kopyalandı ✓' : 'Kopyala'}
            </button>
          </div>

          {/* Toggle Invite Expiration & Limits Settings */}
          <div style={{ marginTop: 12, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span style={{ fontSize: 11, color: '#949ba4' }}>
              Bağlantın {durationSec === 0 ? 'hiçbir zaman' : DURATION_OPTIONS.find(d => d.value === durationSec)?.label.toLowerCase()} sonra sona erecek.
            </span>

            <span
              onClick={() => setShowSettings(!showSettings)}
              style={{ fontSize: 12, color: '#5865f2', fontWeight: 600, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 4 }}
            >
              <Icons.Settings size={12} /> {showSettings ? 'Gizle' : 'Ayarlar'}
            </span>
          </div>

          {/* Expiration Settings Panel */}
          {showSettings && (
            <div style={{ marginTop: 16, paddingTop: 16, borderTop: '1px solid rgba(255,255,255,0.06)', display: 'flex', flexDirection: 'column', gap: 14 }}>
              {/* Duration Options */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                <label style={{ fontSize: 11, fontWeight: 700, color: '#b5bac1', textTransform: 'uppercase' }}>
                  SON KULLANMA TARIHİ (GEÇERLİLİK SÜRESİ)
                </label>
                <select
                  value={durationSec}
                  onChange={(e) => setDurationSec(Number(e.target.value))}
                  style={{
                    background: '#1e1f22',
                    border: 'none',
                    padding: '8px 10px',
                    borderRadius: 4,
                    color: '#dbdee1',
                    fontSize: 13,
                    outline: 'none',
                    cursor: 'pointer'
                  }}
                >
                  {DURATION_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              {/* Max Uses Options */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                <label style={{ fontSize: 11, fontWeight: 700, color: '#b5bac1', textTransform: 'uppercase' }}>
                  MAKSİMUM KULLANIM SAYISI
                </label>
                <select
                  value={maxUses}
                  onChange={(e) => setMaxUses(Number(e.target.value))}
                  style={{
                    background: '#1e1f22',
                    border: 'none',
                    padding: '8px 10px',
                    borderRadius: 4,
                    color: '#dbdee1',
                    fontSize: 13,
                    outline: 'none',
                    cursor: 'pointer'
                  }}
                >
                  {MAX_USES_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              {/* Generate Button */}
              <button
                onClick={() => generateInvite(durationSec, maxUses)}
                disabled={generating}
                style={{
                  background: '#5865f2',
                  color: '#fff',
                  border: 'none',
                  padding: '10px 16px',
                  borderRadius: 4,
                  fontSize: 13,
                  fontWeight: 600,
                  cursor: 'pointer',
                  marginTop: 4,
                }}
              >
                {generating ? 'Yeni Bağlantı Oluşturuluyor...' : 'Yeni Bağlantı Oluştur'}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
