import { useState } from 'react';
import { useStore } from '../store';
import { Icons } from './Icons';
import { ServerSettingsModal } from './ServerSettingsModal';
import { InviteModal } from './InviteModal';
import { serverIconUrl } from './Avatar';
import { config } from '../config';
import ws from '../ws';

export function ServerHeader() {
  const activeServerId = useStore((s) => s.activeServerId);
  const servers = useStore((s) => s.servers);
  const user = useStore((s) => s.user);
  
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [imgError, setImgError] = useState(false);

  const currentServer = servers.find(s => s.id === activeServerId) || servers[0];

  if (!currentServer) return null;

  const MOD_ROLES = ['RBG', 'Owner', 'Admin'];
  const isAdmin = user && MOD_ROLES.includes(user.role);

  const iconUrl = currentServer.icon || serverIconUrl(currentServer.id);

  return (
    <>
      <div 
        className="sidebar-header" 
        style={{ 
          display: 'flex', 
          alignItems: 'center', 
          justifyContent: 'space-between',
          cursor: 'pointer',
          position: 'relative'
        }}
        onClick={() => setDropdownOpen(!dropdownOpen)}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, overflow: 'hidden' }}>
          {!imgError ? (
            <img
              src={iconUrl}
              alt={currentServer.name}
              onError={() => setImgError(true)}
              style={{ width: 24, height: 24, borderRadius: '50%', objectFit: 'cover', flexShrink: 0 }}
            />
          ) : (
            <span style={{ fontSize: 14, fontWeight: 'bold', color: 'var(--brand)' }}>#</span>
          )}
          <span style={{ fontWeight: 'bold', fontSize: 15, letterSpacing: '0.5px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {currentServer.name}
          </span>
        </div>
        
        {dropdownOpen ? <Icons.X size={16} /> : <Icons.ChevronDown size={16} />}

        {dropdownOpen && (
          <div 
            style={{
              position: 'absolute',
              top: '100%',
              left: 10,
              right: 10,
              background: '#111214',
              borderRadius: 8,
              border: '1px solid rgba(255,255,255,0.05)',
              padding: 8,
              zIndex: 1000,
              boxShadow: '0 8px 24px rgba(0,0,0,0.5)',
              display: 'flex',
              flexDirection: 'column',
              gap: 4
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div 
              className="channel-item"
              onClick={() => {
                setDropdownOpen(false);
                useStore.getState().setServerSettingsTarget(currentServer);
              }}
              style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}
            >
              <span>Sunucu Ayarları</span>
              <Icons.Settings size={14} style={{ opacity: 0.7 }} />
            </div>
            
            <div 
              className="channel-item"
              onClick={() => {
                setDropdownOpen(false);
                setShowInviteModal(true);
              }}
              style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', color: '#5865f2' }}
            >
              <span>İnsanları Davet Et</span>
              <Icons.UserPlus size={14} style={{ opacity: 0.7 }} />
            </div>

            <div 
              className="channel-item"
              onClick={async () => {
                setDropdownOpen(false);
                if (!confirm(`${currentServer.name} sunucusundan ayrılmak istediğinize emin misiniz?`)) return;
                try {
                  const res = await fetch(`${config.updateUrl}/api/server/leave?username=${encodeURIComponent(user?.username || '')}&server_id=${encodeURIComponent(currentServer.id)}`);
                  const data = await res.json();
                  if (data.success) {
                    const { servers, setServers, setActiveServerId } = useStore.getState();
                    const updated = servers.filter(s => s.id !== currentServer.id);
                    setServers(updated);
                    setActiveServerId(updated[0]?.id || null);
                  }
                } catch (e) {
                  console.error('Leave server failed:', e);
                }
              }}
              style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', color: '#ff4757' }}
            >
              <span>Sunucudan Ayrıl</span>
              <Icons.DoorOpen size={14} style={{ opacity: 0.7 }} />
            </div>
          </div>
        )}
      </div>

      {showInviteModal && (
        <InviteModal server={currentServer} onClose={() => setShowInviteModal(false)} />
      )}
    </>
  );
}

