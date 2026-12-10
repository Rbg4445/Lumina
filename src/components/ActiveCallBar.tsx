import { useState, useEffect } from 'react';
import { useStore } from '../store';
import { Avatar } from './Avatar';
import { Icons } from './Icons';

interface ActiveCallBarProps {
  onEnd: () => void;
  onToggleMute: () => boolean;
}

export function ActiveCallBar({ onEnd, onToggleMute }: ActiveCallBarProps) {
  const activeCall = useStore((s) => s.activeCall);
  const [elapsed, setElapsed] = useState('00:00');
  const [isMuted, setIsMuted] = useState(false);

  useEffect(() => {
    if (!activeCall) return;
    const interval = setInterval(() => {
      const secs = Math.floor((Date.now() - activeCall.startTime) / 1000);
      const m = Math.floor(secs / 60).toString().padStart(2, '0');
      const s = (secs % 60).toString().padStart(2, '0');
      setElapsed(`${m}:${s}`);
    }, 1000);
    return () => clearInterval(interval);
  }, [activeCall]);

  if (!activeCall) return null;

  return (
    <div style={{
      position: 'fixed',
      bottom: 0,
      left: '50%',
      transform: 'translateX(-50%)',
      zIndex: 9998,
      background: 'linear-gradient(90deg, #1a1c1e 0%, #232428 100%)',
      border: '1px solid rgba(87,242,135,0.25)',
      borderBottom: 'none',
      borderRadius: '16px 16px 0 0',
      padding: '12px 24px',
      display: 'flex',
      alignItems: 'center',
      gap: 20,
      boxShadow: '0 -8px 32px rgba(0,0,0,0.5)',
      minWidth: 340,
    }}>
      {/* Green pulse dot */}
      <div style={{
        width: 10, height: 10,
        borderRadius: '50%',
        background: '#57f287',
        animation: 'activePulse 2s ease-in-out infinite',
        flexShrink: 0,
      }} />

      <div style={{ display: 'flex', alignItems: 'center', gap: 10, flex: 1 }}>
        <Avatar username={activeCall.with} role="User" size={28} />
        <div>
          <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-normal)' }}>
            @{activeCall.with}
          </div>
          <div style={{ fontSize: 11, color: '#57f287', fontWeight: 600, display: 'flex', alignItems: 'center', gap: 4 }}>
            <Icons.PhoneCall size={12} /> Sesli Arama • {elapsed}
          </div>
        </div>
      </div>

      <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
        {/* Mute button */}
        <button
          id="active-call-mute-btn"
          title={isMuted ? 'Mikrofon Aç' : 'Sesi Kapat'}
          onClick={() => {
            const nowMuted = onToggleMute();
            setIsMuted(nowMuted);
          }}
          style={{
            width: 36, height: 36,
            borderRadius: '50%',
            border: 'none',
            background: isMuted ? '#ed4245' : 'rgba(255,255,255,0.1)',
            color: '#fff',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            transition: 'background 0.2s',
          }}
        >
          {isMuted ? <Icons.MicOff size={16} /> : <Icons.Mic size={16} />}
        </button>

        {/* End call button */}
        <button
          id="active-call-end-btn"
          title="Aramayı Bitir"
          onClick={onEnd}
          style={{
            padding: '8px 18px',
            borderRadius: 20,
            border: 'none',
            background: '#ed4245',
            color: '#fff',
            fontWeight: 700,
            fontSize: 13,
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            gap: 6,
            transition: 'opacity 0.15s',
          }}
          onMouseEnter={(e) => (e.currentTarget.style.opacity = '0.8')}
          onMouseLeave={(e) => (e.currentTarget.style.opacity = '1')}
        >
          <Icons.PhoneOff size={14} /> Bitir
        </button>
      </div>

      <style>{`
        @keyframes activePulse {
          0%, 100% { opacity: 1; transform: scale(1); }
          50% { opacity: 0.5; transform: scale(1.3); }
        }
      `}</style>
    </div>
  );
}
