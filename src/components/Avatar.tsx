import { useState } from 'react';
import { useStore } from '../store';
import { config } from '../config';
import type { Role } from '../types';

const COLORS = ['#5865f2','#eb459e','#fee75c','#57f287','#ed4245','#00b0f4','#f5a623','#9b59b6'];

function hashColor(username: string): string {
  let h = 0;
  for (let i = 0; i < username.length; i++) h = (h * 31 + username.charCodeAt(i)) >>> 0;
  return COLORS[h % COLORS.length];
}

export function avatarUrl(username: string) {
  return `${config.updateUrl}/avatars/${encodeURIComponent(username)}.png`;
}

export function bannerUrl(username: string) {
  return `${config.updateUrl}/banners/${encodeURIComponent(username)}.png`;
}

export function serverIconUrl(serverId: string) {
  return `${config.updateUrl}/server_icons/${encodeURIComponent(serverId)}.png`;
}

interface AvatarProps {
  username: string;
  role?: Role;
  size?: number;
  showStatus?: boolean;
}

export function Avatar({ username, role = 'User', size = 40, showStatus = true }: AvatarProps) {
  const [imgError, setImgError] = useState(false);
  const url = avatarUrl(username);

  // Fetch status from store
  const members = useStore((s) => s.members);
  const currentUser = useStore((s) => s.user);
  
  const member = members.find((m) => m.username === username);
  const status = (currentUser && currentUser.username === username)
    ? (currentUser.status || 'online')
    : (member?.status || 'offline');

  const statusColors = {
    online: '#3ba55d',
    idle: '#faa81a',
    dnd: '#ed4245',
    offline: '#747f8d',
    invisible: '#747f8d',
  };

  const dotSize = Math.max(10, size * 0.28);
  const dotColor = statusColors[status] || statusColors.online;

  return (
    <div style={{ position: 'relative', width: size, height: size, flexShrink: 0 }}>
      <div
        className={`msg-avatar avatar-${role}`}
        style={{
          width: '100%',
          height: '100%',
          fontSize: size * 0.4,
          background: imgError ? hashColor(username) : undefined,
          overflow: 'hidden',
          borderRadius: '50%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {!imgError ? (
          <img
            src={url}
            alt={username}
            onError={() => setImgError(true)}
            style={{ width: '100%', height: '100%', objectFit: 'cover' }}
          />
        ) : (
          (username || '?')[0].toUpperCase()
        )}
      </div>
      {showStatus && (
        <div
          style={{
            position: 'absolute',
            bottom: -2,
            right: -2,
            width: dotSize,
            height: dotSize,
            borderRadius: '50%',
            backgroundColor: dotColor,
            border: '2px solid #1e1f22', // Matches app dark background
            zIndex: 2,
          }}
          title={status === 'online' ? 'Çevrimiçi' : status === 'idle' ? 'Boşta' : status === 'dnd' ? 'Rahatsız Etmeyin' : 'Çevrimdışı'}
        />
      )}
    </div>
  );
}

export function roleColor(role: Role): string {
  const map: Record<Role, string> = {
    RBG: '#f5a623',
    Owner: '#cc44cc',
    Admin: '#f04747',
    Mod: '#43b581',
    User: '#949ba4',
  };
  return map[role] || '#949ba4';
}

export function formatTime(ts: number): string {
  return new Date(ts * 1000).toLocaleTimeString('tr-TR', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatDate(ts: number): string {
  const d = new Date(ts * 1000);
  const now = new Date();
  const diff = Math.floor((now.getTime() - d.getTime()) / 86400000);
  if (diff === 0) return 'Bugün ' + formatTime(ts);
  if (diff === 1) return 'Dün ' + formatTime(ts);
  return d.toLocaleDateString('tr-TR') + ' ' + formatTime(ts);
}
