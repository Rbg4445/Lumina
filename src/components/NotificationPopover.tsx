import React, { useState, useRef, useEffect } from 'react';
import { useStore } from '../store';
import type { AppNotification } from '../types';
import { Icons } from './Icons';
import ws from '../ws';

function formatTime(ts: number): string {
  const d = new Date(ts * 1000);
  const now = new Date();
  const diff = Math.floor((now.getTime() - d.getTime()) / 1000);
  if (diff < 60) return 'şimdi';
  if (diff < 3600) return `${Math.floor(diff / 60)}dk`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}sa`;
  return `${Math.floor(diff / 86400)}g`;
}

function formatFullDate(ts: number): string {
  const d = new Date(ts * 1000);
  return d.toLocaleString('tr-TR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
}

function notifIcon(type: AppNotification['type']): React.ReactNode {
  switch (type) {
    case 'friend_request': return <Icons.UserPlus size={16} />;
    case 'friend_accept': return <Icons.UserCheck size={16} />;
    case 'mention': return <Icons.AtSign size={16} />;
    case 'dm': return <Icons.Mail size={16} />;
    default: return <Icons.Bell size={16} />;
  }
}

function notifLabel(type: AppNotification['type']) {
  switch (type) {
    case 'friend_request': return 'Arkadaşlık İsteği';
    case 'friend_accept': return 'Arkadaşlık Kabul Edildi';
    case 'mention': return 'Bahsedildin';
    case 'dm': return 'Özel Mesaj';
    default: return 'Bildirim';
  }
}

export function NotificationPopover() {
  const [open, setOpen] = useState(false);
  const [selectedNotif, setSelectedNotif] = useState<AppNotification | null>(null);
  const popoverRef = useRef<HTMLDivElement>(null);

  const notifications = useStore((s) => s.notifications);
  const markNotificationRead = useStore((s) => s.markNotificationRead);
  const deleteNotification = useStore((s) => s.deleteNotification);
  const setActiveChannel = useStore((s) => s.setActiveChannel);
  const setActiveServerId = useStore((s) => s.setActiveServerId);
  const setShowFriendsPanel = useStore((s) => s.setShowFriendsPanel);

  const unread = notifications.filter((n) => !n.read);
  const read = notifications.filter((n) => n.read);
  const [tab, setTab] = useState<'unread' | 'read'>('unread');

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (popoverRef.current && !popoverRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    if (open) document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [open]);

  const handleMarkRead = (id: number) => {
    markNotificationRead(id);
    ws.send('notification_read', { id });
  };

  const handleDelete = (id: number) => {
    deleteNotification(id);
    ws.send('notification_delete', { id });
    if (selectedNotif?.id === id) setSelectedNotif(null);
  };

  const handleMarkAllRead = () => {
    unread.forEach((n) => handleMarkRead(n.id));
  };

  const handleNavigate = (notif: AppNotification) => {
    handleMarkRead(notif.id);
    setOpen(false);
    setSelectedNotif(null);

    if (notif.type === 'dm') {
      setActiveServerId(null);
      setActiveChannel(`dm:${notif.sender}`);
    } else if (notif.type === 'friend_request' || notif.type === 'friend_accept') {
      setActiveServerId(null);
      setShowFriendsPanel(true);
    } else if (notif.channel) {
      setActiveChannel(notif.channel);
    }
  };

  const renderItem = (notif: AppNotification, showActions: boolean) => (
    <div
      key={notif.id}
      onClick={() => {
        handleMarkRead(notif.id);
        setSelectedNotif(notif);
      }}
      style={{
        display: 'flex',
        alignItems: 'flex-start',
        gap: 10,
        padding: '10px 12px',
        borderRadius: 8,
        background: !notif.read ? 'rgba(88,101,242,0.1)' : 'rgba(255,255,255,0.02)',
        borderLeft: !notif.read ? '3px solid var(--brand, #5865f2)' : '3px solid transparent',
        marginBottom: 6,
        position: 'relative',
        cursor: 'pointer',
        transition: 'all 0.15s ease',
      }}
      onMouseEnter={(e) => (e.currentTarget.style.background = !notif.read ? 'rgba(88,101,242,0.18)' : 'rgba(255,255,255,0.05)')}
      onMouseLeave={(e) => (e.currentTarget.style.background = !notif.read ? 'rgba(88,101,242,0.1)' : 'rgba(255,255,255,0.02)')}
    >
      <div style={{ fontSize: 18, flexShrink: 0, marginTop: 2, color: 'var(--brand, #5865f2)' }}>
        {notifIcon(notif.type)}
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 2 }}>
          <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-normal, #dcddde)' }}>
            {notifLabel(notif.type)}
          </span>
          <span style={{ fontSize: 11, color: 'var(--text-muted, #72767d)', marginLeft: 'auto' }}>
            {formatTime(notif.timestamp)}
          </span>
        </div>
        <div style={{ fontSize: 13, fontWeight: 600, color: '#f2f3f5' }}>
          {notif.sender}
        </div>
        {notif.message && (
          <div style={{ fontSize: 12, color: '#b5bac1', marginTop: 2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {notif.message}
          </div>
        )}
      </div>
      {showActions && (
        <div style={{ display: 'flex', gap: 4, flexShrink: 0 }} onClick={(e) => e.stopPropagation()}>
          <button
            onClick={() => handleMarkRead(notif.id)}
            title="Okundu işaretle"
            style={{ background: 'rgba(255,255,255,0.08)', border: 'none', borderRadius: 6, padding: '6px', cursor: 'pointer', color: '#43b581', display: 'flex', alignItems: 'center' }}
          >
            <Icons.Check size={14} />
          </button>
        </div>
      )}
      {!showActions && (
        <button
          onClick={(e) => {
            e.stopPropagation();
            handleDelete(notif.id);
          }}
          title="Sil"
          style={{ background: 'rgba(255,255,255,0.05)', border: 'none', borderRadius: 6, padding: '6px', cursor: 'pointer', color: '#72767d', display: 'flex', alignItems: 'center', flexShrink: 0 }}
        >
          <Icons.X size={14} />
        </button>
      )}
    </div>
  );

  return (
    <div style={{ position: 'relative' }} ref={popoverRef}>
      <button
        onClick={() => setOpen(!open)}
        title="Bildirimler"
        style={{
          background: 'none',
          border: 'none',
          cursor: 'pointer',
          color: 'var(--text-muted, #72767d)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          position: 'relative',
          width: 32,
          height: 32,
          borderRadius: 8,
          transition: 'background 0.15s',
        }}
        onMouseEnter={(e) => (e.currentTarget.style.background = 'rgba(255,255,255,0.07)')}
        onMouseLeave={(e) => (e.currentTarget.style.background = 'none')}
      >
        <Icons.Bell size={18} />
        {unread.length > 0 && (
          <span style={{
            position: 'absolute',
            top: 2,
            right: 2,
            background: '#ff4757',
            color: '#fff',
            borderRadius: 10,
            fontSize: 9,
            fontWeight: 700,
            minWidth: 14,
            height: 14,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '0 3px',
            lineHeight: 1,
          }}>
            {unread.length > 99 ? '99+' : unread.length}
          </span>
        )}
      </button>

      {open && (
        <div style={{
          position: 'absolute',
          bottom: '110%',
          left: '50%',
          transform: 'translateX(-50%)',
          width: 360,
          background: '#2b2d31',
          border: '1px solid rgba(255,255,255,0.08)',
          borderRadius: 12,
          boxShadow: '0 8px 32px rgba(0,0,0,0.5)',
          zIndex: 9999,
          display: 'flex',
          flexDirection: 'column',
          maxHeight: 480,
          overflow: 'hidden',
        }}>
          {/* Header */}
          <div style={{ padding: '14px 16px 10px', borderBottom: '1px solid rgba(255,255,255,0.06)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div>
              <div style={{ fontSize: 15, fontWeight: 700, color: '#f2f3f5' }}>Gelen Kutusu</div>
              <div style={{ fontSize: 12, color: '#949ba4' }}>
                {unread.length} okunmamış bildirim
              </div>
            </div>
            {unread.length > 0 && (
              <button
                onClick={handleMarkAllRead}
                style={{ fontSize: 11, background: 'rgba(88,101,242,0.15)', border: 'none', borderRadius: 6, padding: '4px 8px', cursor: 'pointer', color: '#5865f2', fontWeight: 600 }}
              >
                Tümünü oku
              </button>
            )}
          </div>

          {/* Tabs */}
          <div style={{ display: 'flex', borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
            {(['unread', 'read'] as const).map((t) => (
              <button
                key={t}
                onClick={() => setTab(t)}
                style={{
                  flex: 1,
                  padding: '8px 0',
                  background: 'none',
                  border: 'none',
                  borderBottom: tab === t ? '2px solid #5865f2' : '2px solid transparent',
                  color: tab === t ? '#f2f3f5' : '#949ba4',
                  cursor: 'pointer',
                  fontSize: 12,
                  fontWeight: 600,
                  transition: 'all 0.15s',
                }}
              >
                {t === 'unread' ? `Okunmamış (${unread.length})` : `Okunmuş (${read.length})`}
              </button>
            ))}
          </div>

          {/* List Content */}
          <div style={{ overflowY: 'auto', flex: 1, padding: '8px 8px' }}>
            {tab === 'unread' && (
              unread.length === 0
                ? <div style={{ textAlign: 'center', padding: '24px 0', color: '#949ba4', fontSize: 13 }}><span style={{ display: 'inline-flex', verticalAlign: 'middle', marginRight: 4 }}><Icons.CheckCircle size={16} /></span> Tüm bildirimler okundu!</div>
                : unread.map((n) => renderItem(n, true))
            )}
            {tab === 'read' && (
              read.length === 0
                ? <div style={{ textAlign: 'center', padding: '24px 0', color: '#949ba4', fontSize: 13 }}>Okunmuş bildirim yok</div>
                : read.map((n) => renderItem(n, false))
            )}
          </div>
        </div>
      )}

      {/* Notification Message Detail Modal */}
      {selectedNotif && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0,0,0,0.7)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 10005,
          }}
          onClick={() => setSelectedNotif(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              background: '#1e1f22',
              borderRadius: 12,
              padding: 24,
              maxWidth: 440,
              width: '90%',
              boxShadow: '0 12px 36px rgba(0,0,0,0.6)',
              border: '1px solid rgba(255,255,255,0.08)',
              display: 'flex',
              flexDirection: 'column',
              gap: 16,
            }}
          >
            {/* Modal Header */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <div style={{ width: 36, height: 36, borderRadius: '50%', background: 'rgba(88,101,242,0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#5865f2' }}>
                  {notifIcon(selectedNotif.type)}
                </div>
                <div>
                  <div style={{ fontSize: 14, fontWeight: 700, color: '#f2f3f5' }}>{notifLabel(selectedNotif.type)}</div>
                  <div style={{ fontSize: 12, color: '#949ba4' }}>{formatFullDate(selectedNotif.timestamp)}</div>
                </div>
              </div>

              <button
                onClick={() => setSelectedNotif(null)}
                style={{ background: 'none', border: 'none', color: '#949ba4', cursor: 'pointer', padding: 4 }}
              >
                <Icons.X size={18} />
              </button>
            </div>

            {/* Sender */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, background: '#2b2d31', padding: '10px 14px', borderRadius: 8 }}>
              <div style={{ width: 32, height: 32, borderRadius: '50%', background: '#5865f2', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontWeight: 700 }}>
                {selectedNotif.sender?.charAt(0).toUpperCase()}
              </div>
              <div style={{ display: 'flex', flexDirection: 'column' }}>
                <span style={{ fontSize: 13, fontWeight: 700, color: '#f2f3f5' }}>{selectedNotif.sender}</span>
                {selectedNotif.channel && <span style={{ fontSize: 11, color: '#949ba4' }}>#{selectedNotif.channel}</span>}
              </div>
            </div>

            {/* Full Message Body */}
            <div style={{ fontSize: 14, color: '#dbdee1', lineHeight: 1.5, background: '#111214', padding: 14, borderRadius: 8, maxHeight: 180, overflowY: 'auto' }}>
              {selectedNotif.message || 'Detay bulunmuyor.'}
            </div>

            {/* Action Buttons */}
            <div style={{ display: 'flex', gap: 10, marginTop: 4 }}>
              <button
                onClick={() => handleNavigate(selectedNotif)}
                style={{
                  flex: 1,
                  background: '#5865f2',
                  color: '#fff',
                  border: 'none',
                  padding: '10px 16px',
                  borderRadius: 6,
                  fontSize: 13,
                  fontWeight: 600,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 6
                }}
              >
                <Icons.Send size={14} /> Sohbete Git
              </button>
              <button
                onClick={() => handleDelete(selectedNotif.id)}
                style={{
                  background: 'rgba(255,71,87,0.15)',
                  color: '#ff4757',
                  border: 'none',
                  padding: '10px 14px',
                  borderRadius: 6,
                  fontSize: 13,
                  fontWeight: 600,
                  cursor: 'pointer'
                }}
              >
                Sil
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
