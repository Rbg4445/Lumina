import React, { useEffect, useRef } from 'react';
import { useStore } from '../store';
import type { User, Role } from '../types';
import ws from '../ws';

interface MemberContextMenuProps {
  x: number;
  y: number;
  username: string;
  role: Role;
  onClose: () => void;
}

export function MemberContextMenu({ x, y, username, role, onClose }: MemberContextMenuProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const currentUser = useStore((s) => s.user);
  const friends = useStore((s) => s.friends);

  const targetFriend = friends.find((f) => f.username === username);
  const isFriend = targetFriend?.friendStatus === 'accepted';
  const isBlocked = targetFriend?.friendStatus === 'blocked';

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        onClose();
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [onClose]);

  const handleStartDM = () => {
    useStore.getState().addDmPartner(username);
    useStore.getState().setActiveChannel(`dm:${username}`);
    useStore.getState().setShowFriendsPanel(false);
    onClose();
  };

  const handleAddFriend = () => {
    ws.send('friend_request', { to: username });
    onClose();
  };

  const handleRemoveFriend = () => {
    if (confirm(`${username} adlı kullanıcıyı arkadaşlıktan çıkarmak istiyor musunuz?`)) {
      ws.send('friend_remove', { uid: username });
    }
    onClose();
  };

  const handleBlock = () => {
    if (confirm(`${username} adlı kullanıcıyı engellemek istiyor musunuz?`)) {
      ws.send('block_user', { uid: username });
    }
    onClose();
  };

  const handleUnblock = () => {
    ws.send('unblock_user', { uid: username });
    onClose();
  };

  const handleCopyId = () => {
    navigator.clipboard.writeText(username);
    onClose();
  };

  const handleKick = () => {
    if (confirm(`${username} adlı kullanıcıyı sunucudan atmak istiyor musunuz?`)) {
      ws.send('kick_user', { username });
    }
    onClose();
  };

  const isSelf = currentUser?.username === username;
  const isCurrentUserMod = currentUser && ['RBG', 'Owner', 'Admin'].includes(currentUser.role);
  const isTargetMod = ['RBG', 'Owner', 'Admin'].includes(role);

  return (
    <div
      ref={containerRef}
      style={{
        position: 'fixed',
        left: x,
        top: y,
        zIndex: 11000,
        background: '#18191c',
        borderRadius: 8,
        padding: '6px 4px',
        width: 180,
        boxShadow: '0 8px 16px rgba(0,0,0,0.4)',
        border: '1px solid rgba(255,255,255,0.05)',
        fontFamily: 'system-ui, sans-serif',
      }}
    >
      <style>{`
        .context-menu-item {
          padding: 8px 10px;
          font-size: 13px;
          font-weight: 600;
          color: #b9bbbe;
          border-radius: 4px;
          cursor: pointer;
          user-select: none;
          transition: background 0.15s, color 0.15s;
        }
        .context-menu-item:hover {
          background: #5865f2;
          color: #fff;
        }
        .context-menu-item.danger:hover {
          background: #d83c3e;
          color: #fff;
        }
        .context-menu-separator {
          height: 1px;
          background: rgba(255,255,255,0.06);
          margin: 4px 0;
        }
      `}</style>

      <div className="context-menu-item" onClick={() => { useStore.getState().setProfileTarget(username); onClose(); }}>
        Profil
      </div>

      {!isSelf && (
        <>
          <div className="context-menu-item" onClick={handleStartDM}>
            Mesaj Gönder
          </div>

          <div className="context-menu-separator" />

          {isFriend ? (
            <div className="context-menu-item danger" onClick={handleRemoveFriend}>
              Arkadaşlıktan Çıkar
            </div>
          ) : (
            <div className="context-menu-item" onClick={handleAddFriend} style={{ display: isBlocked ? 'none' : 'block' }}>
              Arkadaş Ekle
            </div>
          )}

          {isBlocked ? (
            <div className="context-menu-item" onClick={handleUnblock}>
              Engeli Kaldır
            </div>
          ) : (
            <div className="context-menu-item danger" onClick={handleBlock}>
              Engelle
            </div>
          )}
        </>
      )}

      <div className="context-menu-separator" />

      {isCurrentUserMod && !isSelf && !isTargetMod && (
        <>
          <div className="context-menu-item danger" onClick={handleKick}>
            Sunucudan At
          </div>
          <div className="context-menu-separator" />
        </>
      )}

      <div className="context-menu-item" onClick={handleCopyId}>
        Kullanıcı Adı Kopyala
      </div>
    </div>
  );
}
