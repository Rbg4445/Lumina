import { useEffect, useState, useRef } from 'react';
import { useStore } from '../store';
import { Avatar } from './Avatar';
import { Icons } from './Icons';

interface IncomingCallModalProps {
  onAccept: (from: string) => void;
  onDecline: (from: string) => void;
}

export function IncomingCallModal({ onAccept, onDecline }: IncomingCallModalProps) {
  const incomingCall = useStore((s) => s.incomingCall);
  const [timeLeft, setTimeLeft] = useState(30);
  const ringtoneRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    if (incomingCall) {
      const audio = new Audio('/dıııd.mp3');
      audio.loop = true;
      audio.volume = 0.6;
      audio.play().catch(() => {});
      ringtoneRef.current = audio;
    }
    return () => {
      if (ringtoneRef.current) {
        ringtoneRef.current.pause();
        ringtoneRef.current = null;
      }
    };
  }, [incomingCall]);

  useEffect(() => {
    if (!incomingCall) {
      setTimeLeft(30);
      return;
    }
    setTimeLeft(30);
    const interval = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          onDecline(incomingCall.from);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [incomingCall, onDecline]);

  if (!incomingCall) return null;

  return (
    <div style={{
      position: 'fixed',
      bottom: 24,
      right: 24,
      zIndex: 9999,
      background: 'linear-gradient(135deg, #1e1f22 0%, #2b2d31 100%)',
      border: '1px solid rgba(255,255,255,0.12)',
      borderRadius: 16,
      padding: '20px 24px',
      width: 280,
      boxShadow: '0 20px 60px rgba(0,0,0,0.6)',
      display: 'flex',
      flexDirection: 'column',
      gap: 16,
      animation: 'slideInFromRight 0.3s ease',
    }}>
      {/* Ring animation pulse */}
      <div style={{
        position: 'absolute',
        top: -8,
        right: -8,
        width: 20,
        height: 20,
        borderRadius: '50%',
        background: '#57f287',
        animation: 'callPulse 1.2s ease-in-out infinite',
      }} />

      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        <div style={{ position: 'relative', flexShrink: 0 }}>
          <Avatar username={incomingCall.from} role="User" size={48} />
          <div style={{
            position: 'absolute',
            bottom: -2, right: -2,
            width: 16, height: 16,
            borderRadius: '50%',
            background: '#57f287',
            border: '2px solid #1e1f22',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: 9,
          }}><Icons.PhoneCall size={9} color="#000" /></div>
        </div>
        <div style={{ overflow: 'hidden' }}>
          <div style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 600, letterSpacing: '0.5px' }}>
            GELEN ARAMA
          </div>
          <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--text-normal)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            @{incomingCall.from}
          </div>
          <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
            Sesli arama yapıyor... ({timeLeft}s)
          </div>
        </div>
      </div>

      <div style={{ display: 'flex', gap: 10 }}>
        <button
          id="call-accept-btn"
          onClick={() => onAccept(incomingCall.from)}
          style={{
            flex: 1,
            padding: '10px 0',
            borderRadius: 10,
            border: 'none',
            background: '#57f287',
            color: '#000',
            fontWeight: 700,
            fontSize: 13,
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 6,
            transition: 'transform 0.15s, opacity 0.15s',
          }}
          onMouseEnter={(e) => (e.currentTarget.style.opacity = '0.85')}
          onMouseLeave={(e) => (e.currentTarget.style.opacity = '1')}
        >
          <Icons.PhoneCall size={14} /> Kabul
        </button>
        <button
          id="call-decline-btn"
          onClick={() => onDecline(incomingCall.from)}
          style={{
            flex: 1,
            padding: '10px 0',
            borderRadius: 10,
            border: 'none',
            background: '#ed4245',
            color: '#fff',
            fontWeight: 700,
            fontSize: 13,
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 6,
            transition: 'transform 0.15s, opacity 0.15s',
          }}
          onMouseEnter={(e) => (e.currentTarget.style.opacity = '0.85')}
          onMouseLeave={(e) => (e.currentTarget.style.opacity = '1')}
        >
          <Icons.PhoneOff size={14} /> Reddet
        </button>
      </div>

      <style>{`
        @keyframes callPulse {
          0%, 100% { transform: scale(1); opacity: 1; }
          50% { transform: scale(1.6); opacity: 0.4; }
        }
        @keyframes slideInFromRight {
          from { transform: translateX(120%); opacity: 0; }
          to { transform: translateX(0); opacity: 1; }
        }
      `}</style>
    </div>
  );
}
