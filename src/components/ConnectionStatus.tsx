import { useStore } from '../store';

export function ConnectionStatus() {
  const connected = useStore((s) => s.connected);

  if (connected) return null;

  return (
    <div
      style={{
        position: 'fixed',
        top: '50%',
        left: '50%',
        transform: 'translate(-50%, -50%)',
        zIndex: 9999,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 16,
      }}
    >
      <div className="connecting-spinner" />
      <div>Sunucuya bağlanılıyor...</div>
      <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>
        {connected ? 'Bağlandı' : 'Bağlantı kesildi, yeniden bağlanıyor...'}
      </div>
    </div>
  );
}
