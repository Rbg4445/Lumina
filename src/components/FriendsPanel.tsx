import { useState } from 'react';
import { useStore } from '../store';
import type { Friend, FriendStatus } from '../types';
import { Icons } from './Icons';
import { Avatar } from './Avatar';
import ws from '../ws';

export function FriendsPanel() {
  const friends = useStore((s) => s.friends);
  const activeView = useStore((s) => s.activeFriendsView);
  const setActiveView = useStore((s) => s.setActiveFriendsView);
  const [searchQuery, setSearchQuery] = useState('');
  const [friendInput, setFriendInput] = useState('');
  const [addStatus, setAddStatus] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const filteredFriends = friends.filter((f) => {
    const matchesSearch = f.username.toLowerCase().includes(searchQuery.toLowerCase());
    if (!matchesSearch) return false;

    if (activeView === 'online') {
      return f.friendStatus === 'accepted' && (f.status === 'online' || f.status === 'idle' || f.status === 'dnd');
    }
    if (activeView === 'all') {
      return f.friendStatus === 'accepted';
    }
    if (activeView === 'pending') {
      return f.friendStatus === 'pending_received' || f.friendStatus === 'pending_sent';
    }
    if (activeView === 'blocked') {
      return f.friendStatus === 'blocked';
    }
    return false;
  });

  const handleAddFriend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!friendInput.trim()) return;
    ws.send('friend_request', { to: friendInput.trim() });
    setFriendInput('');
    setAddStatus({ type: 'success', message: 'Arkadaşlık isteği gönderildi!' });
    setTimeout(() => setAddStatus(null), 3000);
  };

  const handleAccept = (username: string) => {
    ws.send('friend_accept', { from: username });
  };

  const handleDecline = (username: string) => {
    ws.send('friend_remove', { uid: username });
  };

  const handleRemove = (username: string) => {
    if (confirm(`${username} adlı kullanıcıyı arkadaşlıktan çıkarmak istiyor musunuz?`)) {
      ws.send('friend_remove', { uid: username });
    }
  };

  const handleUnblock = (username: string) => {
    ws.send('unblock_user', { uid: username });
  };

  const handleStartDM = (username: string) => {
    useStore.getState().addDmPartner(username);
    useStore.getState().setActiveChannel(`dm:${username}`);
    useStore.getState().setShowFriendsPanel(false);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', flex: 1, height: '100%', background: 'var(--bg-secondary)', color: 'var(--text-normal)', fontFamily: 'system-ui, sans-serif' }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', height: 48, padding: '0 16px', borderBottom: '1px solid rgba(0,0,0,0.2)', gap: 16 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700, fontSize: 15, color: 'var(--text-normal)' }}>
          <Icons.Users size={20} />
          <span>Arkadaşlar</span>
        </div>

        <div style={{ width: 1, height: 24, background: 'rgba(255,255,255,0.1)' }} />

        {/* Tab Buttons */}
        <div style={{ display: 'flex', gap: 8 }}>
          {(['online', 'all', 'pending', 'blocked'] as const).map((view) => {
            const labelMap = { online: 'Çevrimiçi', all: 'Tümü', pending: 'Bekleyenler', blocked: 'Engellenenler' };
            const countMap = {
              online: friends.filter((f) => f.friendStatus === 'accepted' && f.status !== 'offline' && f.status !== 'invisible').length,
              all: friends.filter((f) => f.friendStatus === 'accepted').length,
              pending: friends.filter((f) => f.friendStatus === 'pending_received' || f.friendStatus === 'pending_sent').length,
              blocked: friends.filter((f) => f.friendStatus === 'blocked').length,
            };
            const count = countMap[view];
            const active = activeView === view;
            return (
              <button
                key={view}
                onClick={() => setActiveView(view)}
                style={{
                  background: active ? 'rgba(255,255,255,0.1)' : 'transparent',
                  border: 'none',
                  borderRadius: 4,
                  padding: '6px 12px',
                  color: active ? '#fff' : '#b9bbbe',
                  fontWeight: 600,
                  fontSize: 14,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6
                }}
              >
                {labelMap[view]}
                {count > 0 && (
                  <span style={{ fontSize: 10, background: '#4f545c', color: '#fff', borderRadius: 8, padding: '1px 5px', fontWeight: 700 }}>
                    {count}
                  </span>
                )}
              </button>
            );
          })}
          <button
            onClick={() => setActiveView('add')}
            style={{
              background: activeView === 'add' ? 'transparent' : '#43b581',
              border: 'none',
              borderRadius: 4,
              padding: '6px 12px',
              color: activeView === 'add' ? '#43b581' : '#fff',
              fontWeight: 600,
              fontSize: 14,
              cursor: 'pointer',
            }}
          >
            Arkadaş Ekle
          </button>
        </div>
      </div>

      {/* Main Content Area */}
      <div style={{ display: 'flex', flex: 1, overflow: 'hidden' }}>
        {activeView !== 'add' ? (
          <div style={{ display: 'flex', flexDirection: 'column', flex: 1, padding: 16, overflowY: 'auto' }}>
            {/* Search Input */}
            <div style={{ position: 'relative', marginBottom: 16 }}>
              <input
                type="text"
                placeholder="Ara"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                style={{
                  width: '100%',
                  height: 36,
                  background: 'var(--bg-primary)',
                  border: 'none',
                  borderRadius: 8,
                  padding: '0 12px',
                  color: 'var(--text-normal)',
                  fontSize: 14,
                  outline: 'none',
                }}
              />
            </div>

            {/* List */}
            {filteredFriends.length === 0 ? (
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', flex: 1, color: '#72767d', gap: 12 }}>
                <Icons.Users size={48} />
                <span style={{ fontSize: 15 }}>Burada hiç kimse yok.</span>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                {filteredFriends.map((f) => (
                  <div
                    key={f.username}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      padding: 10,
                      borderRadius: 8,
                      background: 'transparent',
                      transition: 'background 0.15s',
                      cursor: 'default',
                    }}
                    onMouseEnter={(e) => (e.currentTarget.style.background = 'rgba(255,255,255,0.05)')}
                    onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
                  >
                    <Avatar username={f.username} role={f.role} size={36} />
                    <div style={{ marginLeft: 12, flex: 1 }}>
                      <div style={{ fontWeight: 600, fontSize: 14, color: 'var(--text-normal)' }}>{f.username}</div>
                      <div style={{ fontSize: 12, color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: 4 }}>
                        {f.friendStatus === 'accepted' && (
                          <span style={{
                            width: 8, height: 8, borderRadius: '50%', display: 'inline-block', flexShrink: 0,
                            background: f.status === 'online' ? '#43b581' : f.status === 'idle' ? '#faa61a' : f.status === 'dnd' ? '#f04747' : 'var(--text-muted)'
                          }} />
                        )}
                        {f.friendStatus === 'pending_sent' && 'Giden Arkadaşlık İsteği'}
                        {f.friendStatus === 'pending_received' && 'Gelen Arkadaşlık İsteği'}
                        {f.friendStatus === 'blocked' && 'Engellendi'}
                        {f.friendStatus === 'accepted' && (f.status === 'offline' || f.status === 'invisible' ? 'Çevrimdışı' : f.customStatus || (f.status === 'online' ? 'Çevrimiçi' : f.status === 'idle' ? 'Boşta' : f.status === 'dnd' ? 'Rahatsız Etme' : f.status))}
                      </div>
                    </div>

                    {/* Action buttons */}
                    <div style={{ display: 'flex', gap: 8 }}>
                      {f.friendStatus === 'accepted' && (
                        <>
                          <button
                            onClick={() => handleStartDM(f.username)}
                            title="Mesaj Gönder"
                            style={{ background: 'var(--bg-modifier-accent)', border: 'none', borderRadius: '50%', width: 36, height: 36, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)', cursor: 'pointer' }}
                          >
                            <Icons.MessageSquare size={16} />
                          </button>
                          <button
                            onClick={() => handleRemove(f.username)}
                            title="Arkadaşlıktan Çıkar"
                            style={{ background: '#2f3136', border: 'none', borderRadius: '50%', width: 36, height: 36, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#ff4757', cursor: 'pointer' }}
                          >
                            <Icons.Trash size={16} />
                          </button>
                        </>
                      )}
                      {f.friendStatus === 'pending_received' && (
                        <>
                          <button
                            onClick={() => handleAccept(f.username)}
                            title="Kabul Et"
                            style={{ background: '#43b581', border: 'none', borderRadius: '50%', width: 36, height: 36, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', cursor: 'pointer' }}
                          >
                            <Icons.Check size={16} />
                          </button>
                          <button
                            onClick={() => handleDecline(f.username)}
                            title="Reddet"
                            style={{ background: '#ff4757', border: 'none', borderRadius: '50%', width: 36, height: 36, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', cursor: 'pointer' }}
                          >
                            <Icons.X size={16} />
                          </button>
                        </>
                      )}
                      {f.friendStatus === 'pending_sent' && (
                        <button
                          onClick={() => handleDecline(f.username)}
                          title="İptal Et"
                          style={{ background: '#2f3136', border: 'none', borderRadius: '50%', width: 36, height: 36, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#ff4757', cursor: 'pointer' }}
                        >
                          <Icons.X size={16} />
                        </button>
                      )}
                      {f.friendStatus === 'blocked' && (
                        <button
                          onClick={() => handleUnblock(f.username)}
                          title="Engeli Kaldır"
                          style={{ background: '#2f3136', border: 'none', borderRadius: '50%', width: 36, height: 36, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#43b581', cursor: 'pointer' }}
                        >
                          <Icons.Check size={16} />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', flex: 1, padding: 24, gap: 16 }}>
            <div>
              <h2 style={{ fontSize: 16, fontWeight: 700, margin: '0 0 8px 0', textTransform: 'uppercase', color: 'var(--text-normal)' }}>Arkadaş Ekle</h2>
              <p style={{ fontSize: 13, color: 'var(--text-muted)', margin: 0 }}>Arkadaş eklemek için Lumina kullanıcı adını yazın.</p>
            </div>

            <form onSubmit={handleAddFriend} style={{ display: 'flex', gap: 12 }}>
              <input
                type="text"
                placeholder="Kullanıcı adı girin..."
                value={friendInput}
                onChange={(e) => setFriendInput(e.target.value)}
                style={{
                  flex: 1,
                  height: 40,
                  background: 'var(--bg-primary)',
                  border: '1px solid var(--border)',
                  borderRadius: 8,
                  padding: '0 12px',
                  color: 'var(--text-normal)',
                  fontSize: 14,
                  outline: 'none',
                }}
              />
              <button
                type="submit"
                style={{
                  background: '#5865f2',
                  color: '#fff',
                  border: 'none',
                  borderRadius: 8,
                  padding: '0 20px',
                  fontWeight: 600,
                  cursor: 'pointer',
                  fontSize: 14,
                }}
              >
                İstek Gönder
              </button>
            </form>

            {addStatus && (
              <div style={{ fontSize: 13, color: addStatus.type === 'success' ? '#43b581' : '#ff4757', fontWeight: 600 }}>
                {addStatus.message}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
