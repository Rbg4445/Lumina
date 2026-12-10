import React, { useState } from 'react';
import ws from '../ws';
import { useStore } from '../store';
import { Icons } from './Icons';
import { AddServerModal } from './AddServerModal';
import { serverIconUrl } from './Avatar';

function ServerIconItem({ server, isActive, onClick }: { server: any; isActive: boolean; onClick: () => void }) {
  const [imgError, setImgError] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const iconUrl = server.icon || serverIconUrl(server.id);
  const unreadCounts = useStore((s) => s.unreadCounts);
  const channels = useStore((s) => s.channels);
  const activeServerId = useStore((s) => s.activeServerId);
  
  // Calculate total unread for this server's channels
  // Channels are keyed by name (e.g. 'genel-sohbet'), not by server_id prefix
  const serverChannelNames = new Set(
    server.id === activeServerId 
      ? channels.map(c => c.name)
      : [] // For non-active servers, we don't have channel list loaded
  );
  
  // Sum unreads for this server's channels (only when it's the active server)
  // For other servers, show unread dot if any messages arrived while on different server
  const totalUnread = Object.entries(unreadCounts)
    .filter(([key]) => !key.startsWith('dm:') && serverChannelNames.has(key))
    .reduce((sum, [, count]) => sum + count, 0);
  const hasUnread = totalUnread > 0;

  // Determine pill state
  let pillClass = 'server-pill server-pill--hidden';
  if (isActive) pillClass = 'server-pill server-pill--active';
  else if (isHovered) pillClass = 'server-pill server-pill--hover';
  else if (hasUnread) pillClass = 'server-pill server-pill--unread';

  return (
    <div 
      className="server-icon-wrapper"
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      {/* Pill indicator */}
      <div className={pillClass} />
      
      {/* Server icon with morphing */}
      <div 
        className={`server-icon ${isActive ? 'active' : ''}`}
        onClick={onClick}
        title={server.name}
      >
        {!imgError ? (
          <img
            src={iconUrl}
            alt={server.name}
            onError={() => setImgError(true)}
            style={{ width: '100%', height: '100%', borderRadius: 'inherit', objectFit: 'cover' }}
          />
        ) : (
          <span style={{ fontWeight: 600, fontSize: '18px', lineHeight: 1 }}>
            {server.name.charAt(0).toUpperCase()}
          </span>
        )}
      </div>

      {/* Notification badge */}
      {totalUnread > 0 && (
        <div className="server-badge">{totalUnread > 99 ? '99+' : totalUnread}</div>
      )}
    </div>
  );
}

export const ServerBar: React.FC = () => {
  const activeServerId = useStore((s) => s.activeServerId);
  const setActiveServerId = useStore((s) => s.setActiveServerId);
  const setShowFriendsPanel = useStore((s) => s.setShowFriendsPanel);
  const servers = useStore((s) => s.servers) || [];
  const [isHomeHovered, setIsHomeHovered] = useState(false);
  const [showAddServerModal, setShowAddServerModal] = React.useState(false);
  const [isAddHovered, setIsAddHovered] = useState(false);

  const isHome = !activeServerId;

  // Home pill state
  let homePillClass = 'server-pill server-pill--hidden';
  if (isHome) homePillClass = 'server-pill server-pill--active';
  else if (isHomeHovered) homePillClass = 'server-pill server-pill--hover';

  return (
    <div className="server-bar">
      {/* Home Button (DMs) */}
      <div 
        className="server-icon-wrapper"
        onMouseEnter={() => setIsHomeHovered(true)}
        onMouseLeave={() => setIsHomeHovered(false)}
      >
        <div className={homePillClass} />
        <div 
          className={`server-icon server-icon--home ${isHome ? 'active' : ''}`}
          onClick={() => { 
            setActiveServerId(null); 
            setShowFriendsPanel(true); 
            useStore.getState().setShowSidebar(true); 
          }}
          title="Direkt Mesajlar & Arkadaşlar"
        >
          <Icons.MessageSquare size={28} />
        </div>
      </div>

      {/* Separator */}
      <div className="server-bar-separator" />

      {/* Server List */}
      <div style={{ flex: 1, overflowY: 'auto', overflowX: 'hidden', width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px', scrollbarWidth: 'none' }}>
        {servers.map(server => (
          <ServerIconItem
            key={server.id}
            server={server}
            isActive={activeServerId === server.id}
            onClick={() => { 
              setActiveServerId(server.id); 
              setShowFriendsPanel(false); 
              useStore.getState().setShowSidebar(true); 
              ws.send('get_channels', { server_id: server.id });
            }}
          />
        ))}
      </div>

      {/* Add Server Button */}
      <div 
        className="server-icon-wrapper"
        style={{ marginTop: '8px' }}
        onMouseEnter={() => setIsAddHovered(true)}
        onMouseLeave={() => setIsAddHovered(false)}
      >
        <div className={`server-pill ${isAddHovered ? 'server-pill--hover' : 'server-pill--hidden'}`} />
        <div 
          className="server-icon server-icon--add"
          onClick={() => setShowAddServerModal(true)}
          title="Sunucu Ekle"
        >
          <Icons.Plus size={24} />
        </div>
      </div>

      {/* Add Server Modal */}
      {showAddServerModal && (
        <AddServerModal onClose={() => setShowAddServerModal(false)} />
      )}
    </div>
  );
};
