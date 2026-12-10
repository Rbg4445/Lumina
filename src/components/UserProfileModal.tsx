import { useEffect, useState, useRef } from 'react';
import ws from '../ws';
import { Avatar, roleColor, bannerUrl, avatarUrl } from './Avatar';
import type { Role } from '../types';
import { useStore } from '../store';
import { Icons } from './Icons';

interface ProfileData {
  username: string;
  display_name: string;
  role: string;
  avatar_id: number;
  bio: string;
  custom_status: string;
  games: string;
}

interface UserProfileModalProps {
  username: string;
  onClose: () => void;
  onStartCall?: (username: string) => void;
}

export function UserProfileModal({ username, onClose, onStartCall }: UserProfileModalProps) {
  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [bannerError, setBannerError] = useState(false);
  const [quickMsg, setQuickMsg] = useState('');
  const [showEmoji, setShowEmoji] = useState(false);
  const emojiRef = useRef<HTMLDivElement>(null);

  const COMMON_EMOJIS = ['😀','😁','😂','🤣','😊','😇','🙂','😍','🥰','😘','😎','🤩','😢','😭','😤','😡','🥺','😳','🤔','🤗','👍','👎','👏','🙌','💪','🔥','❤️','💔','💀','☠️','🎉','🎊','✨','⭐','🌙','☀️','🌈','🌊','🍕','🍺','🚀','💯','✅','❌','‼️','❓'];

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (emojiRef.current && !emojiRef.current.contains(e.target as Node)) {
        setShowEmoji(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    if (showEmoji) setShowEmoji(false);
  }, [username]);

  const members = useStore((s) => s.members);
  const voiceParticipants = useStore((s) => s.voiceParticipants);
  const activeChannel = useStore((s) => s.activeChannel);
  const setActiveChannel = useStore((s) => s.setActiveChannel);

  // Check if online
  const member = members.find((m) => m.username === username);
  const isOnline = !!member && member.status !== 'offline' && member.status !== 'invisible';

  // Find target's voice channel and screen share state
  let inVoiceChannel = '';
  let isSharingScreen = false;
  for (const [chName, plist] of Object.entries(voiceParticipants)) {
    const p = plist.find((x) => x.username === username);
    if (p) {
      inVoiceChannel = chName;
      if (p.isSharingScreen) {
        isSharingScreen = true;
      }
      break;
    }
  }

  useEffect(() => {
    const unsub = ws.on<ProfileData>('profile_data', (d) => {
      if (d.username === username) setProfile(d);
    });
    ws.send('get_profile', { username });
    return unsub;
  }, [username]);

  const handleQuickMsgSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickMsg.trim()) return;
    ws.send('private_msg', { to: username, content: quickMsg.trim() });
    useStore.getState().addDmPartner(username);
    setQuickMsg('');
    onClose();
  };

  const insertEmoji = (emoji: string) => {
    setQuickMsg((prev) => prev + emoji);
    setShowEmoji(false);
  };

  const handleVoiceJoin = () => {
    if (inVoiceChannel) {
      setActiveChannel(inVoiceChannel);
      onClose();
    } else {
      alert(`${username} şu anda aktif bir ses kanalında bulunmuyor.`);
    }
  };

  // Split games list
  const gamesList = profile?.games
    ? profile.games.split(',').map((g) => g.trim()).filter(Boolean)
    : [];

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="profile-modal" onClick={(e) => e.stopPropagation()}>
        {profile ? (
          <>
            {/* Banner Container */}
            <div
              className={`profile-banner-container ${bannerError ? 'default-banner' : ''}`}
              style={
                !bannerError
                  ? { backgroundImage: `url(${bannerUrl(profile.username)})` }
                  : undefined
              }
            >
              {!bannerError && (
                <img
                  src={bannerUrl(profile.username)}
                  alt=""
                  style={{ display: 'none' }}
                  onError={() => setBannerError(true)}
                />
              )}
            </div>

            {/* Avatar & Status Area */}
            <div className="profile-modal-avatar-area">
              <div className="profile-modal-avatar-wrapper">
                <Avatar username={profile.username} role={profile.role as Role} size={82} />
                <div className={`profile-status-badge ${isOnline ? 'online' : 'offline'}`} />
              </div>
            </div>

            {/* Profile Info */}
            <div className="profile-modal-info-section">
              <div className="profile-modal-display-name">
                {profile.display_name || profile.username}
              </div>
              <div className="profile-modal-user-tag">
                @{profile.username} •
                <span className={`role-${profile.role}`} style={{ fontWeight: 700 }}>
                  {profile.role}
                </span>
              </div>

              {/* Custom Badges */}
              <div className="profile-badge-row">
                <div className="profile-badge-item role-badge">
                  <Icons.Shield size={14} /> {profile.role} Ekibi
                </div>
                {(profile.username === 'resul' || profile.role === 'Owner' || profile.role === 'RBG') && (
                  <div className="profile-badge-item" style={{ borderColor: '#f1c40f', color: '#f1c40f' }}>
                    <Icons.Trophy size={14} /> 1907
                  </div>
                )}
                <div className="profile-badge-item" style={{ borderColor: '#9b59b6', color: '#9b59b6' }}>
                  <Icons.Zap size={14} /> Beta
                </div>
                {isOnline && (
                  <div className="profile-badge-item" style={{ borderColor: 'var(--text-positive)', color: 'var(--text-positive)' }}>
                    <Icons.Circle size={14} style={{color:'#43b581'}} /> Çevrimiçi
                  </div>
                )}
              </div>

              {/* Custom Status Pill */}
              {profile.custom_status && (
                <div className="profile-custom-status-pill">
                  <span><Icons.Flame size={14} /></span> {profile.custom_status}
                </div>
              )}
            </div>

            {/* Action Bar inside Profile */}
            <div className="profile-mutual-stats" style={{ display: 'flex', gap: 10, justifyContent: 'center', margin: '8px 24px' }}>
              {profile.username !== useStore.getState().user?.username && (
                <>
                  <button
                    className="profile-action-btn-primary"
                    style={{ flex: 1, padding: '10px 12px', fontSize: 12, background: 'var(--text-link)', border: 'none', borderRadius: 6, color: '#fff', fontWeight: 600, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}
                    onClick={() => {
                      useStore.getState().addDmPartner(profile.username);
                      useStore.getState().setActiveTab('chat');
                      useStore.getState().setActiveChannel(`dm:${profile.username}`);
                      onClose();
                    }}
                  >
                    <Icons.MessageSquare size={16} /> Mesaj Gönder
                  </button>
                  <button
                    className="profile-action-btn-primary"
                    id={`call-btn-${profile.username}`}
                    style={{ flex: 1, padding: '10px 12px', fontSize: 12, background: '#57f287', border: 'none', borderRadius: 6, color: '#000', fontWeight: 700, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}
                    onClick={() => {
                      onStartCall?.(profile.username);
                      onClose();
                    }}
                  >
                    <Icons.PhoneCall size={16} /> Ara
                  </button>
                </>
              )}
            </div>

            {/* Scrollable Body Details */}
            <div className="profile-modal-scroll-body">
              {/* Biography Section */}
              <div>
                <div className="profile-modal-section-title">Hakkımda</div>
                <div className="profile-modal-bio" style={{ fontSize: 13, color: 'var(--text-normal)' }}>
                  {profile.bio || 'Henüz bir biyografi yazılmamış.'}
                </div>
              </div>

              {/* Game Collection Section */}
              {gamesList.length > 0 && (
                <div>
                  <div className="profile-modal-section-title">Oyun Koleksiyonu</div>
                  <div className="profile-games-grid">
                    {gamesList.map((game, i) => (
                      <span key={i} className="profile-game-tag">
                        {game}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Live Screen Share / Stream Card (Mocked visual matches image exactly) */}
              {isSharingScreen && (
                <div>
                  <div className="profile-modal-section-title">Yayın Yapıyor</div>
                  <div className="profile-stream-card">
                    <div className="profile-stream-badge">YAYINDA</div>
                    <div className="profile-stream-video-placeholder">
                      <span style={{ fontSize: 24, display: 'flex' }}><Icons.Monitor size={24} /></span>
                      <div style={{ fontWeight: 700 }}>Ekran Paylaşımı Aktif</div>
                      <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                        {inVoiceChannel} Kanalı
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Footer Quick Actions */}
            <div className="profile-modal-footer">
              <button className="profile-action-btn-primary" onClick={handleVoiceJoin}>
                {inVoiceChannel ? 'Sesli Sohbeti Aç' : 'Ses Kanalına Katıl'}
              </button>

              <form onSubmit={handleQuickMsgSubmit} className="profile-footer-input-wrapper">
                <input
                  type="text"
                  className="profile-footer-input"
                  placeholder={`Quick message @${profile.display_name || profile.username}...`}
                  value={quickMsg}
                  onChange={(e) => setQuickMsg(e.target.value)}
                />
                <span className="profile-footer-input-emoji" onClick={() => setShowEmoji(!showEmoji)}><Icons.Smile size={24} /></span>
                {showEmoji && (
                  <div ref={emojiRef} style={{
                    position: 'absolute', bottom: '100%', right: 0, marginBottom: 4,
                    background: '#1e1f22', borderRadius: 8, padding: 8,
                    border: '1px solid rgba(255,255,255,0.06)',
                    display: 'grid', gridTemplateColumns: 'repeat(8, 1fr)', gap: 4,
                    maxHeight: 200, overflowY: 'auto', zIndex: 10,
                    boxShadow: '0 8px 24px rgba(0,0,0,0.5)',
                  }}>
                    {COMMON_EMOJIS.map((emoji) => (
                      <span key={emoji} onClick={() => insertEmoji(emoji)} style={{
                        cursor: 'pointer', fontSize: 20, padding: 4, textAlign: 'center',
                        borderRadius: 4, transition: 'background 0.1s',
                      }}
                        onMouseEnter={(e) => (e.currentTarget.style.background = 'rgba(255,255,255,0.08)')}
                        onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
                      >
                        {emoji}
                      </span>
                    ))}
                  </div>
                )}
              </form>
            </div>
          </>
        ) : (
          <div className="profile-modal-loading">Yükleniyor...</div>
        )}
      </div>
    </div>
  );
}
