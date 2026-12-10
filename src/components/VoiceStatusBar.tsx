import React from 'react';
import { useStore } from '../store';
import { Icons } from './Icons';
import { channelDisplayName } from '../utils';

export const VoiceStatusBar: React.FC = () => {
  const inVoice = useStore((s) => s.inVoice);
  const activeChannel = useStore((s) => s.activeChannel);
  const muted = useStore((s) => s.muted);
  const setMuted = useStore((s) => s.setMuted);
  const deafened = useStore((s) => s.deafened);
  const setDeafened = useStore((s) => s.setDeafened);
  const voiceActions = useStore((s) => s.voiceActions);

  if (!inVoice) return null;

  const displayChannel = activeChannel ? channelDisplayName(activeChannel) : 'Sesli Kanal';

  const handleDisconnect = () => {
    voiceActions?.leaveVoice?.();
  };

  const handleToggleMute = () => {
    setMuted(!muted);
  };

  const handleToggleDeafen = () => {
    setDeafened(!deafened);
    if (!deafened) {
      setMuted(true);
    }
  };

  return (
    <div className="voice-status-bar" style={{
      background: 'rgba(16, 185, 129, 0.08)',
      borderTop: '1px solid rgba(16, 185, 129, 0.2)',
      borderBottom: '1px solid var(--border)',
      padding: '8px 12px',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      flexShrink: 0
    }}>
      <div style={{ display: 'flex', flexDirection: 'column', flex: 1, overflow: 'hidden' }}>
        <div style={{ fontSize: '12px', fontWeight: 700, color: '#10b981', display: 'flex', alignItems: 'center', gap: '6px' }}>
          <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#10b981', display: 'inline-block' }} />
          Sesli Bağlandı
        </div>
        <div style={{ fontSize: '11px', color: 'var(--text-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', marginTop: '2px' }}>
          {displayChannel}
        </div>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: '4px', flexShrink: 0 }}>
        <button 
          onClick={handleDisconnect}
          title="Bağlantıyı Kes"
          style={{
            width: '28px',
            height: '28px',
            borderRadius: '4px',
            border: 'none',
            background: 'rgba(239, 68, 68, 0.15)',
            color: '#ef4444',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            transition: 'all 0.15s ease'
          }}
        >
          <Icons.PhoneOff size={14} />
        </button>
      </div>
    </div>
  );
};
