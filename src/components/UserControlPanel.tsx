import React from 'react';
import { useStore } from '../store';
import { Avatar } from './Avatar';
import { Icons } from './Icons';

export const UserControlPanel: React.FC = () => {
  const user = useStore((s) => s.user);
  const muted = useStore((s) => s.muted);
  const setMuted = useStore((s) => s.setMuted);
  const deafened = useStore((s) => s.deafened);
  const setDeafened = useStore((s) => s.setDeafened);
  const setActiveTab = useStore((s) => s.setActiveTab);
  const setProfileTarget = useStore((s) => s.setProfileTarget);

  if (!user) return null;

  const wasMutedBeforeDeafen = React.useRef(false);

  const handleToggleMute = () => {
    setMuted(!muted);
  };

  const handleToggleDeafen = () => {
    if (!deafened) {
      // About to deafen: save current mute state, then force mute
      wasMutedBeforeDeafen.current = muted;
      setDeafened(true);
      setMuted(true);
    } else {
      // About to undeafen: restore previous mute state
      setDeafened(false);
      setMuted(wasMutedBeforeDeafen.current);
    }
  };

  const handleOpenSettings = () => {
    setActiveTab('settings');
  };

  const handleAvatarClick = () => {
    setProfileTarget(user.username);
  };

  return (
    <div className="user-control-panel" style={{
      height: '54px',
      background: 'var(--bg-tertiary, #1e1f22)',
      display: 'flex',
      alignItems: 'center',
      padding: '0 8px',
      gap: '8px',
      flexShrink: 0,
      borderTop: '1px solid var(--border)',
      boxSizing: 'border-box'
    }}>
      {/* Avatar */}
      <div onClick={handleAvatarClick} style={{ cursor: 'pointer', flexShrink: 0, display: 'flex', alignItems: 'center' }}>
        <Avatar username={user.username} role={user.role} size={32} showStatus />
      </div>

      {/* User info */}
      <div 
        className="user-control-info" 
        onClick={handleAvatarClick}
        style={{
          flex: 1,
          minWidth: 0,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          cursor: 'pointer',
          padding: '2px 4px',
          borderRadius: '4px',
          overflow: 'hidden'
        }}
      >
        <div style={{
          fontSize: '13px',
          fontWeight: 700,
          color: 'var(--text-normal, #f2f3f5)',
          whiteSpace: 'nowrap',
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          lineHeight: '1.2'
        }}>
          {user.username}
        </div>
        <div style={{
          fontSize: '11px',
          color: 'var(--text-muted, #949ba4)',
          whiteSpace: 'nowrap',
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          lineHeight: '1.2',
          marginTop: '2px'
        }}>
          {user.customStatus || 'Çevrimiçi'}
        </div>
      </div>

      {/* Control buttons */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '2px', flexShrink: 0 }}>
        {/* Microphone */}
        <button 
          className={`icon-btn ${muted ? 'muted' : ''}`}
          onClick={handleToggleMute}
          title={muted ? 'Mikrofonu Aç' : 'Mikrofonu Kapat'}
          style={{
            width: '30px',
            height: '30px',
            borderRadius: '4px',
            border: 'none',
            background: muted ? 'rgba(239, 68, 68, 0.15)' : 'transparent',
            color: muted ? '#ef4444' : 'var(--text-muted)',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            transition: 'all 0.15s ease'
          }}
        >
          {muted ? <Icons.MicOff size={16} /> : <Icons.Mic size={16} />}
        </button>

        {/* Headphones/Deafen */}
        <button 
          className={`icon-btn ${deafened ? 'muted' : ''}`}
          onClick={handleToggleDeafen}
          title={deafened ? 'Sağır Modunu Kapat' : 'Sağır Modu'}
          style={{
            width: '30px',
            height: '30px',
            borderRadius: '4px',
            border: 'none',
            background: deafened ? 'rgba(239, 68, 68, 0.15)' : 'transparent',
            color: deafened ? '#ef4444' : 'var(--text-muted)',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            transition: 'all 0.15s ease'
          }}
        >
          {deafened ? <Icons.HeadphonesOff size={16} /> : <Icons.Headphones size={16} />}
        </button>

        {/* Settings */}
        <button 
          className="icon-btn"
          onClick={handleOpenSettings}
          title="Kullanıcı Ayarları"
          style={{
            width: '30px',
            height: '30px',
            borderRadius: '4px',
            border: 'none',
            background: 'transparent',
            color: 'var(--text-muted)',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            transition: 'all 0.15s ease'
          }}
        >
          <Icons.Settings size={16} />
        </button>
      </div>
    </div>
  );
};
