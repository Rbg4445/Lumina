import { useEffect, useState } from 'react';
import ws from './ws';
import { useStore } from './store';
import { Titlebar } from './components/Titlebar';
import { LoginScreen } from './components/LoginScreen';
import { ChatPanel } from './components/ChatPanel';
import { VoicePanel } from './components/VoicePanel';
import { SettingsPanel } from './components/SettingsPanel';
import { ModerationPanel } from './components/ModerationPanel';
import { MembersPanel } from './components/MembersPanel';
import { UserProfileModal } from './components/UserProfileModal';
import { Avatar, roleColor } from './components/Avatar';
import { ConnectionStatus } from './components/ConnectionStatus';
import { IncomingCallModal } from './components/IncomingCallModal';
import { ActiveCallBar } from './components/ActiveCallBar';
import { ServerBar } from './components/ServerBar';
import { useNotificationSound } from './hooks/useNotificationSound';
import { usePrivateCall } from './hooks/usePrivateCall';
import type { User, Channel, Role, Friend, AppNotification } from './types';
import { Icons } from './components/Icons';
import { NotificationPopover } from './components/NotificationPopover';
import { FriendsPanel } from './components/FriendsPanel';
import { MemberContextMenu } from './components/MemberContextMenu';
import { config } from './config';
import { channelDisplayName } from './utils';
import type { Server } from './types';
import { ServerHeader } from './components/ServerHeader';
import { ServerSettingsModal } from './components/ServerSettingsModal';
import { ToastContainer } from './components/ToastContainer';
import { VoiceStatusBar } from './components/VoiceStatusBar';
import { UserControlPanel } from './components/UserControlPanel';

const MOD_ROLES = ['RBG', 'Owner', 'Admin'];

function hasModPermission(role: string) {
  return MOD_ROLES.includes(role);
}

const WindIcon = ({ size = 18, color = 'currentColor' }: { size?: number; color?: string }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" style={{ marginRight: '8px', flexShrink: 0 }}>
    <path d="M3 8H5M7 5.85714V5.5C7 4.11929 8.11929 3 9.5 3C10.8807 3 12 4.11929 12 5.5C12 6.88071 10.8807 8 9.5 8H8" stroke={color} strokeWidth="1.5" strokeLinecap="round"/>
    <path d="M4 14H5M15 17V17.5C15 19.433 16.567 21 18.5 21C20.433 21 22 19.433 22 17.5C22 15.567 20.433 14 18.5 14H9" stroke={color} strokeWidth="1.5" strokeLinecap="round"/>
    <path d="M2 11H8M15 8V7.5C15 5.567 16.567 4 18.5 4C20.433 4 22 5.567 22 7.5C22 9.433 20.433 11 18.5 11H12.25" stroke={color} strokeWidth="1.5" strokeLinecap="round"/>
  </svg>
);

import { useVoiceEngine } from './hooks/useVoiceEngine';
import { useLocalSettings } from './hooks/useLocalSettings';

export default function App() {
  const [isOffline, setIsOffline] = useState(!navigator.onLine);
  const offlineQueue = useStore((s) => s.offlineQueue);
  const clearOfflineQueue = useStore((s) => s.clearOfflineQueue);
  const addToast = useStore((s) => s.addToast);
  
  useEffect(() => {
    const handleOnline = () => {
      setIsOffline(false);
      addToast('İnternet bağlantısı sağlandı.', 'success');
    };
    const handleOffline = () => {
      setIsOffline(true);
      addToast('İnternet bağlantısı kesildi - Çevrimdışı moddasınız.', 'warning');
    };
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [addToast]);

  useEffect(() => {
    if (!isOffline && offlineQueue.length > 0) {
      offlineQueue.forEach((msg) => {
        if (msg.channel.startsWith('dm:')) {
          ws.send('private_msg', { to: msg.channel.replace('dm:', ''), content: msg.content });
        } else {
          ws.send('send_message', { channel: msg.channel, content: msg.content });
        }
      });
      addToast(`${offlineQueue.length} adet çevrimdışı mesaj gönderildi.`, 'success');
      clearOfflineQueue();
    }
  }, [isOffline, offlineQueue, clearOfflineQueue, addToast]);

  const theme = useStore((s) => s.theme);
  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.body.className = `theme-${theme || 'premium-charcoal'}`;
    }
  }, [theme]);

  const [updateDownloaded, setUpdateDownloaded] = useState(false);
  const [updateProgress, setUpdateProgress] = useState<{ text: string; percent: number | null } | null>(null);
  const [collapsedCategories, setCollapsedCategories] = useState<Record<string, boolean>>({});
  const [showCreateChannelModal, setShowCreateChannelModal] = useState(false);
  const [createChannelDefaultCategory, setCreateChannelDefaultCategory] = useState('Kanallar');
  const [newChannelName, setNewChannelName] = useState('');
  const [newChannelType, setNewChannelType] = useState<'text' | 'voice'>('text');
  const [newChannelDesc, setNewChannelDesc] = useState('');
  const [newChannelPos, setNewChannelPos] = useState(0);
  const connected = useStore((s) => s.connected);
  const setConnected = useStore((s) => s.setConnected);
  const user = useStore((s) => s.user);
  const setUser = useStore((s) => s.setUser);
  const channels = useStore((s) => s.channels);
  const setChannels = useStore((s) => s.setChannels);
  const activeChannel = useStore((s) => s.activeChannel);
  const setActiveChannel = useStore((s) => s.setActiveChannel);
  const members = useStore((s) => s.members);
  const setMembers = useStore((s) => s.setMembers);
  const showMembers = useStore((s) => s.showMembers);
  const setShowMembers = useStore((s) => s.setShowMembers);
  const activeTab = useStore((s) => s.activeTab);
  const setActiveTab = useStore((s) => s.setActiveTab);
  const profileTarget = useStore((s) => s.profileTarget);
  const setProfileTarget = useStore((s) => s.setProfileTarget);
  const serverSettingsTarget = useStore((s) => s.serverSettingsTarget);
  const setServerSettingsTarget = useStore((s) => s.setServerSettingsTarget);
  const muted = useStore((s) => s.muted);
  const setMuted = useStore((s) => s.setMuted);
  const deafened = useStore((s) => s.deafened);
  const setDeafened = useStore((s) => s.setDeafened);
  const unreadCounts = useStore((s) => s.unreadCounts);

  const activeServerId = useStore((s) => s.activeServerId);
  const showFriendsPanel = useStore((s) => s.showFriendsPanel);
  const setShowFriendsPanel = useStore((s) => s.setShowFriendsPanel);
  const showSidebar = useStore((s) => s.showSidebar);
  const setShowSidebar = useStore((s) => s.setShowSidebar);
  const setFriends = useStore((s) => s.setFriends);
  const setNotifications = useStore((s) => s.setNotifications);
  const addNotification = useStore((s) => s.addNotification);
  const addFriend = useStore((s) => s.addFriend);
  const removeFriend = useStore((s) => s.removeFriend);
  const updateFriendStatus = useStore((s) => s.updateFriendStatus);

  const [contextMenu, setContextMenu] = useState<{ x: number; y: number; username: string; role: Role } | null>(null);

  const dmPartners = useStore((s) => s.dmPartners);
  const playNotification = useNotificationSound();
  const { startCall, acceptCall, declineCall, endCall, toggleMute } = usePrivateCall();
  
  // Persist voice connection globally
  const voice = useVoiceEngine();
  const setVoiceActions = useStore((s) => s.setVoiceActions);
  
  useEffect(() => {
    setVoiceActions(voice);
  }, [voice, setVoiceActions]);

  // Clear unread count when switching to a channel
  useEffect(() => {
    if (activeChannel) {
      useStore.getState().clearUnread(activeChannel);
    }
  }, [activeChannel]);

  useEffect(() => {
    ws.connect();
    const unsub1 = ws.on('connected', () => {
      setConnected(true);
      const remembered = localStorage.getItem('remembered_user');
      if (remembered) {
        try {
          const { username: rUname, password: rPassword } = JSON.parse(remembered);
          if (rUname && rPassword) {
            ws.send('login', { username: rUname, password: rPassword });
          }
        } catch (e) {}
      }
    });
    const unsub2 = ws.on('disconnected', () => {
      setConnected(false);
    });
    const unsub3 = ws.on<{ channels: Channel[] }>('channel_list', (d) => {
      const newChannels = d.channels || [];
      setChannels(newChannels);
      const currentActive = useStore.getState().activeChannel;
      const showFriends = useStore.getState().showFriendsPanel;
      const isDm = currentActive ? currentActive.startsWith('dm:') : false;
      if (!showFriends && !isDm && newChannels.length > 0) {
        if (!currentActive || !newChannels.some(c => c.name === currentActive)) {
          useStore.getState().setActiveChannel(newChannels[0].name);
        }
      }
    });
    const unsub4 = ws.on<{ users: User[] }>('online_users', (d) => {
      // Deduplicate by username to prevent double entries
      const seen = new Set<string>();
      const unique = (d.users || []).filter(u => {
        if (seen.has(u.username)) return false;
        seen.add(u.username);
        return true;
      });
      setMembers(unique);
    });
    const unsub5 = ws.on<{ sender: string; content: string; channel: string } & Record<string, unknown>>('new_message', (d) => {
      const currentActive = useStore.getState().activeChannel;
      // Add message to the correct channel store so ChatPanel renders it
      if (d.channel && d.channel !== currentActive) {
        // Message is for a different channel — add to store but increment unread
        useStore.getState().addMessage(d.channel, {
          id: (d.id as number) || Date.now(),
          sender: d.sender,
          role: (d.role as any) || 'User',
          content: d.content,
          timestamp: (d.timestamp as number) || Math.floor(Date.now() / 1000),
          channel: d.channel,
          file_url: d.file_url as string | undefined,
          file_name: d.file_name as string | undefined,
        });
        useStore.getState().incrementUnread(d.channel);
      }
      // System announcement — replace alert() with toast
      if (d.content.startsWith('[DUYURU]') && d.sender !== user?.username) {
        playNotification();
        addToast(`📢 ${d.content.replace('[DUYURU]', '').trim()}`, 'info');
      }
      if (document.hidden && d.sender !== user?.username) {
        const isMention = user?.username && d.content.includes(`@${user.username}`);
        if (isMention) {
          playNotification();
          if (window.electronAPI?.showNotification) {
            window.electronAPI.showNotification(`[Bahsedildin] ${d.sender}`, d.content.slice(0, 100));
          }
        }
      }
    });
    const unsubPrivate = ws.on<any>('private_msg', (msg) => {
      const otherUser = msg.sender === user?.username ? msg.to : msg.sender;
      useStore.getState().addDmPartner(otherUser);
      useStore.getState().addMessage('dm:' + otherUser, {
        id: msg.id,
        sender: msg.sender,
        role: msg.role,
        content: msg.content,
        timestamp: msg.timestamp,
        channel: 'dm:' + otherUser,
        file_url: msg.file_url,
        file_name: msg.file_name
      });
      if (msg.sender !== user?.username) {
        // Increment unread count if DM is from other user and not currently focused
        if (useStore.getState().activeChannel !== 'dm:' + otherUser) {
          useStore.getState().incrementUnread('dm:' + otherUser);
        }
        playNotification();
        if (window.electronAPI?.showNotification) {
          window.electronAPI.showNotification(`[Özel Mesaj] @${msg.sender}`, msg.content.slice(0, 100));
        }
      }
    });
    const unsubDmHistory = ws.on<{ with_user: string; messages: any[] }>('dm_history', (d) => {
      const mapped = d.messages.map((m) => ({
        id: m.id,
        sender: m.sender,
        role: 'User' as any,
        content: m.content,
        timestamp: m.timestamp,
        channel: 'dm:' + d.with_user,
        file_url: m.file_url,
        file_name: m.file_name
      }));
      useStore.getState().setMessages('dm:' + d.with_user, mapped);
    });

    const unsub6 = ws.on<{ friends: Friend[] }>('friend_list', (d) => {
      setFriends(d.friends || []);
    });

    const unsub7 = ws.on<{ friend: Friend }>('friend_update', (d) => {
      addFriend(d.friend);
    });

    const unsub8 = ws.on<{ username: string }>('friend_remove', (d) => {
      removeFriend(d.username);
    });

    const unsub9 = ws.on<{ username: string; status: Friend['status'] }>('presence_update', (d) => {
      updateFriendStatus(d.username, d.status);
      const { members, setMembers } = useStore.getState();
      const updatedMembers = members.map(m => m.username === d.username ? { ...m, status: d.status as any } : m);
      setMembers(updatedMembers);
    });

    const unsub10 = ws.on<{ notifications: AppNotification[] }>('notification_list', (d) => {
      setNotifications(d.notifications || []);
    });

    const unsub11 = ws.on<{ notification: AppNotification }>('notification_new', (d) => {
      addNotification(d.notification);
      playNotification();
      if (window.electronAPI?.showNotification) {
        window.electronAPI.showNotification(`[Lumina] ${d.notification.sender}`, d.notification.message || 'Yeni bildirim');
      }
    });

    const unsub12 = ws.on<{ server_id: string; name: string }>('server_settings_updated', (d) => {
      const { servers, setServers } = useStore.getState();
      const updated = servers.map(s => s.id === d.server_id ? { ...s, name: d.name } : s);
      setServers(updated);
    });

    const unsubJoined = ws.on<{ server_id: string; name: string }>('server_joined', (d) => {
      const { servers, setServers } = useStore.getState();
      if (!servers.some(s => s.id === d.server_id)) {
        const newServer = { id: d.server_id, name: d.name };
        setServers([...servers, newServer]);
      }
    });

    const unsubDeleted = ws.on<{ server_id: string }>('server_deleted', (d) => {
      const { servers, setServers, activeServerId, setActiveServerId } = useStore.getState();
      const updated = servers.filter(s => s.id !== d.server_id);
      setServers(updated);
      if (activeServerId === d.server_id) {
        setActiveServerId(updated[0]?.id || null);
      }
    });

    const unsubKicked = ws.on<{ server_id: string }>('kicked_from_server', (d) => {
      const { servers, setServers, activeServerId, setActiveServerId } = useStore.getState();
      const updated = servers.filter(s => s.id !== d.server_id);
      setServers(updated);
      if (activeServerId === d.server_id) {
        setActiveServerId(updated[0]?.id || null);
      }
    });

    return () => { 
      unsub1(); unsub2(); unsub3(); unsub4(); unsub5();
      unsubPrivate(); unsubDmHistory();
      unsub6(); unsub7(); unsub8(); unsub9(); unsub10(); unsub11(); unsub12();
      unsubJoined(); unsubDeleted(); unsubKicked();
    };
  }, [setConnected, setUser, setChannels, setMembers, playNotification, user?.username]);

  // Fetch server list when user logs in
  const setServers = useStore((s) => s.setServers);
  useEffect(() => {
    if (!user?.username) return;
    const fetchServers = (url: string) =>
      fetch(url)
        .then((r) => r.json())
        .then((d) => {
          if (d.servers && d.servers.length > 0) setServers(d.servers as Server[]);
        })
        .catch(() => {});
    fetchServers(`${config.updateUrl}/api/servers?username=${encodeURIComponent(user.username)}`);
  }, [user?.username, setServers]);

  // Fetch channels when switching servers
  useEffect(() => {
    if (!user || !activeServerId) return;
    ws.send('get_channels', { server_id: activeServerId });
  }, [activeServerId, user]);

  useEffect(() => {
    if (window.electronAPI?.onUpdateDownloaded) {
      const unsub = window.electronAPI.onUpdateDownloaded(() => {
        setUpdateDownloaded(true);
      });
      const unsubStatus = window.electronAPI.onUpdateStatus?.((data) => {
        if (data.text.includes('başlatılıyor') || data.text.includes('uygulama başlatılıyor')) {
          setUpdateProgress(null);
        } else {
          setUpdateProgress(data);
        }
      });
      return () => {
        if (typeof unsub === 'function') unsub();
        if (typeof unsubStatus === 'function') unsubStatus();
      };
    }
  }, []);

  useEffect(() => {
    const easterEggs = [
      { code: 'catdance', url: 'https://www.youtube.com/watch?v=J---aiyznGQ&list=RDJ---aiyznGQ&start_radio=1' },
      { code: 'rickastley', url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ' },
      { code: 'arthurmorgan', url: 'https://www.youtube.com/watch?v=ZqL6dx58Zj4&lc=Ugy5zRFCs6JQIDRL9Nx4AaABAg' },
      { code: 'amongus', url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ' },
      { code: 'freeshi', url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ' },
      { code: 'tryagain', url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ' },
    ];
    const indices = new Array(easterEggs.length).fill(0);
    const handler = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      for (let i = 0; i < easterEggs.length; i++) {
        const egg = easterEggs[i];
        if (key === egg.code[indices[i]]) {
          indices[i]++;
          if (indices[i] === egg.code.length) {
            indices[i] = 0;
            window.open(egg.url, '_blank');
          }
        } else {
          indices[i] = 0;
        }
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  const renderUpdateBanner = () => {
    if (!updateDownloaded) return null;
    return (
      <div className="update-banner" onClick={() => window.electronAPI?.applyUpdate()} style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}>
        <Icons.Download size={14} /> Yeni bir güncelleme indirildi! Uygulamayı yeniden başlatıp kurmak için buraya tıklayın.
      </div>
    );
  };

  const renderUpdateProgressModal = () => {
    if (!updateProgress) return null;
    return (
      <div
        style={{
          position: 'fixed',
          inset: 0,
          background: 'rgba(0, 0, 0, 0.75)',
          backdropFilter: 'blur(20px)',
          zIndex: 9999,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          color: '#fff',
          fontFamily: 'system-ui, sans-serif',
        }}
      >
        <style>{`
          @keyframes pulse {
            0% { transform: scale(0.6); opacity: 1; }
            50% { transform: scale(1.1); opacity: 0.4; }
            100% { transform: scale(1.4); opacity: 0; }
          }
        `}</style>
        <div
          style={{
            background: '#1e1f22',
            padding: '32px 48px',
            borderRadius: 24,
            border: '1px solid rgba(255, 255, 255, 0.1)',
            boxShadow: '0 20px 50px rgba(0,0,0,0.5)',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 20,
            width: 420,
            textAlign: 'center',
          }}
        >
          <div style={{ position: 'relative', width: 60, height: 60, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <div
              style={{
                position: 'absolute',
                width: '100%',
                height: '100%',
                border: '2px solid var(--border-brand)',
                borderRadius: '50%',
                animation: 'pulse 1.8s infinite ease-in-out',
              }}
            />
            <Icons.Rocket size={28} color="var(--brand)" />
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <span style={{ fontSize: 18, fontWeight: 700 }}>Lumina Güncelleniyor</span>
            <span style={{ fontSize: 13, color: '#aaa' }}>{updateProgress.text}</span>
          </div>

          {updateProgress.percent != null && (
            <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div style={{ width: '100%', height: 6, background: '#2f3136', borderRadius: 3, overflow: 'hidden' }}>
                <div
                  style={{
                    width: `${updateProgress.percent}%`,
                    height: '100%',
                    background: 'linear-gradient(90deg, #fff, #9ca3af)',
                    borderRadius: 3,
                    transition: 'width 0.2s ease',
                  }}
                />
              </div>
              <span style={{ fontSize: 12, fontWeight: 600, color: '#aaa', alignSelf: 'flex-end' }}>
                %{updateProgress.percent}
              </span>
            </div>
          )}
        </div>
      </div>
    );
  };

  const renderCreateChannelModal = () => {
    if (!showCreateChannelModal) return null;
    return (
      <div
        style={{
          position: 'fixed',
          inset: 0,
          background: 'rgba(0,0,0,0.6)',
          backdropFilter: 'blur(10px)',
          zIndex: 10000,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontFamily: 'system-ui, sans-serif'
        }}
        onClick={() => setShowCreateChannelModal(false)}
      >
        <div
          style={{
            background: '#1e1f22',
            borderRadius: 16,
            border: '1px solid rgba(255,255,255,0.1)',
            padding: 24,
            width: 400,
            display: 'flex',
            flexDirection: 'column',
            gap: 16,
            boxShadow: '0 10px 40px rgba(0,0,0,0.5)'
          }}
          onClick={(e) => e.stopPropagation()}
        >
          <h2 style={{ margin: 0, fontSize: 18, color: '#fff', fontWeight: 700 }}>Yeni Kanal Oluştur</h2>
          
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <label style={{ fontSize: 12, color: '#aaa', fontWeight: 600 }}>KANAL ADI</label>
            <input
              type="text"
              placeholder="yeni-kanal"
              value={newChannelName}
              onChange={(e) => setNewChannelName(e.target.value.toLowerCase().replace(/\s+/g, '-'))}
              style={{
                background: '#111214',
                border: 'none',
                borderRadius: 8,
                padding: '10px 12px',
                color: '#fff',
                outline: 'none',
                fontSize: 14
              }}
            />
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <label style={{ fontSize: 12, color: '#aaa', fontWeight: 600 }}>KANAL TÜRÜ</label>
            <select
              value={newChannelType}
              onChange={(e) => setNewChannelType(e.target.value as any)}
              style={{
                background: '#111214',
                border: 'none',
                borderRadius: 8,
                padding: '10px 12px',
                color: '#fff',
                outline: 'none',
                fontSize: 14
              }}
            >
              <option value="text">Metin Kanalı</option>
              <option value="voice">Ses Kanalı</option>
            </select>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <label style={{ fontSize: 12, color: '#aaa', fontWeight: 600 }}>KATEGORİ</label>
            <input
              type="text"
              placeholder="Kanallar"
              value={createChannelDefaultCategory}
              onChange={(e) => setCreateChannelDefaultCategory(e.target.value)}
              style={{
                background: '#111214',
                border: 'none',
                borderRadius: 8,
                padding: '10px 12px',
                color: '#fff',
                outline: 'none',
                fontSize: 14
              }}
            />
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <label style={{ fontSize: 12, color: '#aaa', fontWeight: 600 }}>SIRA (POSITION)</label>
            <input
              type="number"
              value={newChannelPos}
              onChange={(e) => setNewChannelPos(parseInt(e.target.value) || 0)}
              style={{
                background: '#111214',
                border: 'none',
                borderRadius: 8,
                padding: '10px 12px',
                color: '#fff',
                outline: 'none',
                fontSize: 14
              }}
            />
          </div>

          <div style={{ display: 'flex', gap: 12, marginTop: 8, justifyContent: 'flex-end' }}>
            <button
              onClick={() => setShowCreateChannelModal(false)}
              style={{
                background: 'transparent',
                border: 'none',
                color: '#fff',
                padding: '8px 16px',
                borderRadius: 8,
                cursor: 'pointer',
                fontSize: 14
              }}
            >
              İptal
            </button>
            <button
              onClick={() => {
                if (!newChannelName.trim()) return;
                ws.send('create_channel', {
                  name: newChannelName.trim(),
                  type: newChannelType,
                  description: newChannelDesc,
                  category: createChannelDefaultCategory.trim(),
                  position: newChannelPos
                });
                setShowCreateChannelModal(false);
                setNewChannelName('');
                setNewChannelDesc('');
                setNewChannelType('text');
                setNewChannelPos(0);
                setCreateChannelDefaultCategory('Kanallar');
              }}
              style={{
                background: '#5865f2',
                border: 'none',
                color: '#fff',
                padding: '8px 16px',
                borderRadius: 8,
                cursor: 'pointer',
                fontSize: 14,
                fontWeight: 600
              }}
            >
              Kanal Oluştur
            </button>
          </div>
        </div>
      </div>
    );
  };

  const logout = () => {
    localStorage.removeItem('remembered_user');
    setUser(null);
    ws.setCurrentUser(null);
  };

  const handleStatusChange = (status: 'online' | 'idle' | 'dnd' | 'invisible') => {
    if (user) {
      const nextUser = { ...user, status };
      setUser(nextUser);
      ws.send('user_status_update', { status });
    }
  };

  const activeChannelObj = channels.find((c) => c.name === activeChannel);
  const isVoice = activeChannelObj?.type === 'voice';

  // Group channels by category
  const groupedChannels: Record<string, Channel[]> = {};
  channels.forEach((c) => {
    const cat = c.category || 'Kanallar';
    if (!groupedChannels[cat]) groupedChannels[cat] = [];
    groupedChannels[cat].push(c);
  });

  if (!user) {
    return (
      <div id="root">
        <Titlebar />
        {isOffline && (
          <div style={{ background: '#f04747', color: '#fff', textAlign: 'center', padding: '6px', fontSize: '13px', fontWeight: 'bold', zIndex: 100 }}>
            İnternet Bağlantısı Yok - Çevrimdışı Mod
          </div>
        )}
        {renderUpdateBanner()}
        <div className="app">
          {!connected && <ConnectionStatus />}
          {connected && <LoginScreen />}
        </div>
      </div>
    );
  }

  return (
    <div id="root">
      <Titlebar />
      {isOffline && (
        <div style={{ background: '#f04747', color: '#fff', textAlign: 'center', padding: '6px', fontSize: '13px', fontWeight: 'bold', zIndex: 100 }}>
          İnternet Bağlantısı Yok - Çevrimdışı Mod
        </div>
      )}
      {renderUpdateBanner()}
      <div className="app">
        <ServerBar />
        {showSidebar && (
          <div 
            className="mobile-backdrop" 
            onClick={() => setShowSidebar(false)} 
            style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.5)', zIndex: 40 }}
          />
        )}
        <div className={`sidebar ${showSidebar ? 'mobile-open' : ''}`}>
          <ServerHeader />

          <div style={{ flex: 1, overflowY: 'auto', overflowX: 'hidden', padding: '0 0 8px 0' }}>
            {activeServerId !== null ? (
              <>
                {Object.entries(groupedChannels).map(([category, items]) => {
                  const isCollapsed = collapsedCategories[category];
                  return (
                    <div key={category} className="channel-section" style={{ marginTop: 12 }}>
                      <div
                        className="channel-section-label"
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          cursor: 'pointer',
                          userSelect: 'none',
                          paddingRight: 8,
                        }}
                        onClick={() => setCollapsedCategories({ ...collapsedCategories, [category]: !isCollapsed })}
                      >
                        <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                          <span style={{ 
                            fontSize: 8, 
                            display: 'inline-block',
                            transform: isCollapsed ? 'rotate(-90deg)' : 'rotate(0deg)', 
                            transition: 'transform 0.15s ease' 
                          }}>▼</span>
                          {category.toUpperCase()}
                        </span>
                        {hasModPermission(user.role) && (
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              setCreateChannelDefaultCategory(category);
                              setShowCreateChannelModal(true);
                            }}
                            style={{
                              background: 'none',
                              border: 'none',
                              color: 'var(--text-muted)',
                              cursor: 'pointer',
                              fontSize: 16,
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              padding: 0,
                            }}
                            title="Kanal Oluştur"
                          >
                            +
                          </button>
                        )}
                      </div>
                      {!isCollapsed &&
                        items.map((c) => {
                          const isActive = activeChannel === c.name;
                          const unread = unreadCounts[c.name] || 0;
                          return (
                            <div
                              key={c.name}
                              className={`channel-item ${isActive ? 'active' : ''}`}
                              onClick={() => { setShowFriendsPanel(false); setActiveChannel(c.name); setShowSidebar(false); }}
                              style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingRight: 8 }}
                            >
                              <div style={{ display: 'flex', alignItems: 'center', flex: 1, overflow: 'hidden' }}>
                                {c.type === 'voice' ? (
                                  <Icons.Volume2 size={14} style={{ marginRight: 8, color: 'var(--text-muted)' }} />
                                ) : (
                                  <Icons.Hash size={14} style={{ marginRight: 8, color: 'var(--text-muted)' }} />
                                )}
                                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{channelDisplayName(c.name)}</span>
                                {unread > 0 && (
                                  <span style={{
                                    marginLeft: 6,
                                    background: '#ff4757',
                                    color: '#fff',
                                    borderRadius: 10,
                                    fontSize: 10,
                                    padding: '2px 6px',
                                    fontWeight: 700,
                                    lineHeight: 1
                                  }}>
                                    {unread}
                                  </span>
                                )}
                              </div>
                              {hasModPermission(user.role) && channelDisplayName(c.name) !== 'genel-sohbet' && channelDisplayName(c.name) !== 'sesli-oda' && (
                                <button
                                  className="delete-channel-btn"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    // Use inline non-blocking confirm instead of browser confirm()
                                    const confirmed = window.confirm(`${channelDisplayName(c.name)} kanalını silmek istediğinize emin misiniz?`);
                                    if (confirmed) {
                                      ws.send('delete_channel', { name: c.name });
                                      // If we deleted the active channel, switch to first available
                                      if (useStore.getState().activeChannel === c.name) {
                                        const remaining = channels.filter(ch => ch.name !== c.name);
                                        if (remaining.length > 0) useStore.getState().setActiveChannel(remaining[0].name);
                                      }
                                    }
                                  }}
                                  style={{
                                    background: 'none',
                                    border: 'none',
                                    color: 'var(--text-muted)',
                                    cursor: 'pointer',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    padding: 4,
                                  }}
                                  title="Kanalı Sil"
                                >
                                  <Icons.Trash size={12} />
                                </button>
                              )}
                            </div>
                          );
                        })}
                    </div>
                  );
                })}

                {hasModPermission(user.role) && (
                  <div className="channel-section" style={{ marginTop: 16 }}>
                    <div className="channel-section-label">YÖNETİM</div>
                    <div
                      className={`channel-item ${activeTab === 'moderation' ? 'active' : ''}`}
                      onClick={() => { setActiveTab('moderation'); setShowSidebar(false); }}
                      style={{ display: 'flex', alignItems: 'center' }}
                    >
                      <Icons.Shield size={14} style={{ marginRight: 8, color: 'var(--text-muted)' }} /> Yetkili Panel
                    </div>
                  </div>
                )}
              </>
            ) : (
              <>
                <div
                  className={`channel-item ${showFriendsPanel ? 'active' : ''}`}
                  onClick={() => {
                    setShowFriendsPanel(true);
                    setActiveChannel('');
                    setShowSidebar(false);
                  }}
                  style={{ display: 'flex', alignItems: 'center', marginTop: 12, marginBottom: 8 }}
                >
                  <Icons.Users size={16} style={{ marginRight: 8, color: 'var(--text-muted)' }} />
                  <span>Arkadaşlar</span>
                </div>

                {dmPartners.length > 0 && (
                  <div className="channel-section" style={{ marginTop: 12 }}>
                    <div className="channel-section-label">Direkt Mesajlar</div>
                    {dmPartners.map((partner) => {
                      const unread = unreadCounts[`dm:${partner}`] || 0;
                      const isActive = !showFriendsPanel && activeChannel === `dm:${partner}`;
                      return (
                        <div
                          key={partner}
                          className={`channel-item ${isActive ? 'active' : ''}`}
                          onClick={() => {
                            setShowFriendsPanel(false);
                            setActiveTab('chat');
                            setActiveChannel(`dm:${partner}`);
                            setShowSidebar(false);
                          }}
                          style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', overflow: 'hidden', flex: 1 }}>
                            <Icons.User size={14} style={{ marginRight: 8, color: 'var(--text-muted)' }} />
                            <span style={{ textOverflow: 'ellipsis', overflow: 'hidden', whiteSpace: 'nowrap' }}>{partner}</span>
                            {unread > 0 && (
                              <span style={{
                                marginLeft: 6,
                                background: '#ff4757',
                                color: '#fff',
                                borderRadius: 10,
                                fontSize: 10,
                                padding: '2px 6px',
                                fontWeight: 700,
                                lineHeight: 1
                              }}>
                                {unread}
                              </span>
                            )}
                          </div>
                          <span 
                            className="reply-cancel" 
                            onClick={(e) => { 
                              e.stopPropagation(); 
                              useStore.getState().removeDmPartner(partner);
                              if (activeChannel === `dm:${partner}`) {
                                setActiveChannel(channels[0]?.name || 'genel-sohbet');
                              }
                            }} 
                            style={{ marginLeft: 'auto', opacity: 0.6, fontSize: 11, cursor: 'pointer', display: 'flex', alignItems: 'center' }}
                            title="Kapat"
                          >
                            <Icons.X size={11} />
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </>
            )}
          </div>

          {/* Voice Status Bar — Discord-style voice connection panel */}
          <VoiceStatusBar />

          {/* User Control Panel — Discord-style bottom user panel */}
          <UserControlPanel />
        </div>

        {activeTab === 'settings' ? (
          <div className="main-content">
            <div className="channel-header" style={{ display: 'flex', alignItems: 'center' }}>
              <Icons.Settings size={18} style={{ marginRight: 8, color: 'var(--brand)' }} />
              <span className="channel-header-name">Ayarlar</span>
            </div>
            <SettingsPanel />
          </div>
        ) : activeTab === 'moderation' ? (
          <div className="main-content">
            <div className="channel-header" style={{ display: 'flex', alignItems: 'center' }}>
              <Icons.Shield size={18} style={{ marginRight: 8, color: 'var(--brand)' }} />
              <span className="channel-header-name">Yetkili Panel</span>
            </div>
            <ModerationPanel />
          </div>
        ) : (
          <div className="main-content" style={{ display: 'flex', flexDirection: 'column', flex: 1, height: '100%', overflow: 'hidden' }}>
            {showFriendsPanel ? (
              <FriendsPanel />
            ) : (
              <>
                <div
                  className="channel-header"
                  onClick={() => setShowMembers(!showMembers)}
                  style={{ cursor: 'pointer' }}
                >
                  <span className="channel-header-prefix" style={{ display: 'flex', alignItems: 'center', marginRight: 8 }}>
                    {isVoice ? (
                      <Icons.Volume2 size={18} style={{ color: 'var(--brand)' }} />
                    ) : activeChannel?.startsWith('dm:') ? (
                      <Icons.User size={18} style={{ color: 'var(--brand)' }} />
                    ) : (
                      <Icons.Hash size={18} style={{ color: 'var(--text-muted)' }} />
                    )}
                  </span>
                  <span className="channel-header-name">
                    {activeChannel?.startsWith('dm:') ? `@${activeChannel.substring(3)}` : channelDisplayName(activeChannel || '')}
                  </span>
                  <span
                    style={{
                      marginLeft: 'auto',
                      color: 'var(--text-muted)',
                      fontSize: 13,
                      display: 'flex',
                      alignItems: 'center',
                      gap: 6
                    }}
                  >
                    <Icons.Users size={16} /> {[...new Set(members.filter(m => m.status !== 'offline' && m.status !== 'invisible').map(m => m.username))].length}
                  </span>
                </div>
                <div style={{ display: 'flex', flex: 1, overflow: 'hidden' }}>
                  {isVoice ? <VoicePanel /> : <ChatPanel />}
                  {showMembers && (
                    <MembersPanel 
                      members={members.filter(m => m.username === user?.username || (m.status !== 'offline' && m.status !== 'invisible'))} 
                      onMemberContextMenu={(e, member) => setContextMenu({ x: e.clientX, y: e.clientY, username: member.username, role: member.role })} 
                    />
                  )}
                </div>
              </>
            )}
          </div>
        )}
      </div>
      {profileTarget && (
        <UserProfileModal
          username={profileTarget}
          onClose={() => setProfileTarget(null)}
          onStartCall={(username) => {
            setProfileTarget(null);
            startCall(username);
          }}
        />
      )}
      <IncomingCallModal
        onAccept={(from) => acceptCall(from)}
        onDecline={(from) => declineCall(from)}
      />
      <ActiveCallBar
        onEnd={endCall}
        onToggleMute={toggleMute}
      />
      {renderUpdateProgressModal()}
      {renderCreateChannelModal()}

      {contextMenu && (
        <MemberContextMenu
          x={contextMenu.x}
          y={contextMenu.y}
          username={contextMenu.username}
          role={contextMenu.role}
          onClose={() => setContextMenu(null)}
        />
      )}

      {serverSettingsTarget && (
        <ServerSettingsModal
          server={serverSettingsTarget}
          onClose={() => setServerSettingsTarget(null)}
        />
      )}
      <ToastContainer />
    </div>
  );
}
