import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import type { User, Channel, Message, VoiceParticipant, TypingUser, Server, Friend, AppNotification } from './types';

export interface ToastNotification {
  id: string;
  type: 'info' | 'success' | 'warning' | 'error';
  message: string;
}

export interface OfflinePendingMessage {
  tempId: string;
  channel: string;
  content: string;
  timestamp: number;
}

interface AppState {
  connected: boolean;
  user: User | null;
  servers: Server[];
  activeServerId: string | null;
  channels: Channel[];
  activeChannel: string | null;
  members: User[];
  showMembers: boolean;
  activeTab: 'chat' | 'settings' | 'moderation';
  messages: Record<string, Message[]>;
  voiceParticipants: Record<string, VoiceParticipant[]>;
  inVoice: boolean;
  muted: boolean;
  deafened: boolean;
  isSharingScreen: boolean;
  typingUsers: Record<string, string[]>;
  profileTarget: string | null;
  serverSettingsTarget: Server | null;
  theme: string;
  setTheme: (theme: string) => void;

  setConnected: (val: boolean) => void;
  setUser: (user: User | null) => void;
  setServers: (servers: Server[]) => void;
  setActiveServerId: (id: string | null) => void;
  setChannels: (channels: Channel[]) => void;
  setActiveChannel: (name: string) => void;
  setMembers: (members: User[]) => void;
  setShowMembers: (val: boolean) => void;
  setActiveTab: (tab: 'chat' | 'settings' | 'moderation') => void;
  setMessages: (channel: string, msgs: Message[]) => void;
  addMessage: (channel: string, msg: Message) => void;
  removeMessage: (channel: string, id: number) => void;
  editMessage: (channel: string, id: number, content: string) => void;
  addReaction: (channel: string, msgId: number, username: string, emoji: string) => void;
  removeReaction: (channel: string, msgId: number, username: string, emoji: string) => void;
  setVoiceParticipants: (channel: string, participants: VoiceParticipant[]) => void;
  setInVoice: (val: boolean) => void;
  setMuted: (val: boolean) => void;
  setDeafened: (val: boolean) => void;
  setIsSharingScreen: (val: boolean) => void;
  setProfileTarget: (username: string | null) => void;
  setServerSettingsTarget: (server: Server | null) => void;
  addTypingUser: (channel: string, username: string) => void;
  removeTypingUser: (channel: string, username: string) => void;
  dmPartners: string[];
  addDmPartner: (username: string) => void;
  removeDmPartner: (username: string) => void;

  // Toast System
  toasts: ToastNotification[];
  addToast: (message: string, type?: ToastNotification['type']) => void;
  removeToast: (id: string) => void;

  // Offline Queue System
  offlineQueue: OfflinePendingMessage[];
  enqueueOfflineMessage: (msg: OfflinePendingMessage) => void;
  dequeueOfflineMessage: (tempId: string) => void;
  clearOfflineQueue: () => void;

  // Friends system
  friends: Friend[];
  setFriends: (friends: Friend[]) => void;
  addFriend: (friend: Friend) => void;
  removeFriend: (username: string) => void;
  updateFriendStatus: (username: string, status: Friend['status']) => void;
  activeFriendsView: 'online' | 'all' | 'pending' | 'blocked' | 'add';
  setActiveFriendsView: (view: 'online' | 'all' | 'pending' | 'blocked' | 'add') => void;
  showFriendsPanel: boolean;
  setShowFriendsPanel: (val: boolean) => void;

  showSidebar: boolean;
  setShowSidebar: (val: boolean) => void;

  // Notification system
  notifications: AppNotification[];
  setNotifications: (notifs: AppNotification[]) => void;
  addNotification: (notif: AppNotification) => void;
  markNotificationRead: (id: number) => void;
  deleteNotification: (id: number) => void;

  // Unread counts state
  unreadCounts: Record<string, number>;
  incrementUnread: (channel: string) => void;
  clearUnread: (channel: string) => void;

  // Private call state
  incomingCall: { from: string } | null;
  activeCall: { with: string; startTime: number } | null;
  setIncomingCall: (call: { from: string } | null) => void;
  setActiveCall: (call: { with: string; startTime: number } | null) => void;

  voiceActions: {
    joinVoice: (micDeviceId?: string) => Promise<void>;
    leaveVoice: () => void;
    startScreenShare: (sourceId: string, resolution?: '720p' | '1080p' | '2k', fps?: 15 | 30 | 60) => Promise<void>;
    stopScreenShare: () => Promise<void>;
    setSpeakerDeviceId: (deviceId: string | undefined) => void;
    getRemoteStream?: (username: string) => MediaStream | undefined;
  } | null;
  setVoiceActions: (actions: AppState['voiceActions']) => void;
  screenShareStreams: Record<string, MediaStream>;
  setScreenShareStream: (username: string, stream: MediaStream | null) => void;
}

const DEFAULT_SERVERS: Server[] = [{ id: 'default', name: 'RBG Team Sunucusu' }];

export const useStore = create<AppState>()(
  persist(
    (set) => ({
      connected: false,
      user: null,
      servers: DEFAULT_SERVERS,
      activeServerId: 'default',
      channels: [],
      activeChannel: null,
      members: [],
      showMembers: true,
      activeTab: 'chat',
      messages: {},
      voiceParticipants: {},
      inVoice: false,
      muted: false,
      deafened: false,
      isSharingScreen: false,
      typingUsers: {},
      profileTarget: null,
      serverSettingsTarget: null,

      theme: (typeof localStorage !== 'undefined' && localStorage.getItem('rbg_theme')) || 'premium-charcoal',
      setTheme: (newTheme: string) => {
        if (typeof localStorage !== 'undefined') localStorage.setItem('rbg_theme', newTheme);
        if (typeof document !== 'undefined') document.body.className = `theme-${newTheme}`;
        if (window.electronAPI?.saveSettings) window.electronAPI.saveSettings({ app_theme: newTheme });
        set({ theme: newTheme });
      },

      toasts: [],
      addToast: (message, type = 'info') => set((s) => {
        const id = Math.random().toString(36).substring(2, 9);
        return { toasts: [...s.toasts, { id, message, type }] };
      }),
      removeToast: (id) => set((s) => ({
        toasts: s.toasts.filter((t) => t.id !== id)
      })),

      offlineQueue: [],
      enqueueOfflineMessage: (msg) => set((s) => ({
        offlineQueue: [...s.offlineQueue, msg]
      })),
      dequeueOfflineMessage: (tempId) => set((s) => ({
        offlineQueue: s.offlineQueue.filter((m) => m.tempId !== tempId)
      })),
      clearOfflineQueue: () => set({ offlineQueue: [] }),

      dmPartners: (() => {
        try {
          return JSON.parse(localStorage.getItem('dm_partners') || '[]');
        } catch {
          return [];
        }
      })(),

      friends: [],
      activeFriendsView: 'online',
      showFriendsPanel: false,
      showSidebar: false,
      notifications: [],

      setConnected: (val) => set({ connected: val }),
      setUser: (user) => set({ user }),
      setServers: (servers) => set((s) => {
        const inputList = Array.isArray(servers) ? servers : [];
        const merged = inputList.some(srv => srv.id === 'default') ? inputList : [...DEFAULT_SERVERS, ...inputList];
        const nextActiveId = s.activeServerId && merged.some(srv => srv.id === s.activeServerId) ? s.activeServerId : 'default';
        return {
          servers: merged,
          activeServerId: nextActiveId,
        };
      }),
      setActiveServerId: (id) => set({ activeServerId: id }),
      setChannels: (channels) => set((s) => ({
        channels,
        activeChannel: s.activeChannel || (channels.length > 0 ? channels[0].name : null),
      })),
      setActiveChannel: (name) => set((s) => ({
        activeChannel: name,
        activeTab: 'chat',
        // Don't null out activeServerId when opening a DM — keep server context
        showFriendsPanel: name.startsWith('dm:') ? false : s.showFriendsPanel,
        showSidebar: false,
      })),
      setMembers: (members) => set({ members }),
      setShowMembers: (val) => set({ showMembers: val }),
      setShowSidebar: (val) => set({ showSidebar: val }),
      setActiveTab: (tab) => set({ activeTab: tab }),
      setMessages: (channel, msgs) => set((s) => ({
        messages: { ...s.messages, [channel]: msgs.slice(-200) },
      })),
      addMessage: (channel, msg) => set((s) => {
        const current = s.messages[channel] || [];
        const next = current.length >= 200 ? [...current.slice(current.length - 199), msg] : [...current, msg];
        return {
          messages: {
            ...s.messages,
            [channel]: next,
          },
        };
      }),
      removeMessage: (channel, id) => set((s) => ({
        messages: {
          ...s.messages,
          [channel]: (s.messages[channel] || []).filter((m) => m.id !== id),
        },
      })),
      editMessage: (channel, id, content) => set((s) => {
        const list = s.messages[channel] || [];
        const updated = list.map((m) => m.id === id ? { ...m, content, edited: 1 } : m);
        return {
          messages: { ...s.messages, [channel]: updated },
        };
      }),
      addReaction: (channel, msgId, username, emoji) => set((s) => {
        const list = s.messages[channel] || [];
        const updated = list.map((m) => {
          if (m.id === msgId) {
            const rx = m.reactions || [];
            const exists = rx.some((r) => r.username === username && r.emoji === emoji);
            return {
              ...m,
              reactions: exists ? rx : [...rx, { username, emoji }],
            };
          }
          return m;
        });
        return {
          messages: { ...s.messages, [channel]: updated },
        };
      }),
      removeReaction: (channel, msgId, username, emoji) => set((s) => {
        const list = s.messages[channel] || [];
        const updated = list.map((m) => {
          if (m.id === msgId) {
            const rx = (m.reactions || []).filter((r) => !(r.username === username && r.emoji === emoji));
            return { ...m, reactions: rx };
          }
          return m;
        });
        return {
          messages: { ...s.messages, [channel]: updated },
        };
      }),
      setVoiceParticipants: (channel, participants) => set((s) => ({
        voiceParticipants: { ...s.voiceParticipants, [channel]: participants },
      })),
      setInVoice: (val) => set({ inVoice: val }),
      setMuted: (val) => set({ muted: val }),
      setDeafened: (val) => set({ deafened: val }),
      setIsSharingScreen: (val) => set({ isSharingScreen: val }),
      setProfileTarget: (profileTarget) => set({ profileTarget }),
      setServerSettingsTarget: (serverSettingsTarget) => set({ serverSettingsTarget }),
      addTypingUser: (channel, username) => set((s) => {
        const current = s.typingUsers[channel] || [];
        if (current.includes(username)) return s;
        return { typingUsers: { ...s.typingUsers, [channel]: [...current, username] } };
      }),
      removeTypingUser: (channel, username) => set((s) => ({
        typingUsers: {
          ...s.typingUsers,
          [channel]: (s.typingUsers[channel] || []).filter((u) => u !== username),
        },
      })),
      addDmPartner: (username) => set((s) => {
        if (s.dmPartners.includes(username)) return s;
        const next = [...s.dmPartners, username];
        try { localStorage.setItem('dm_partners', JSON.stringify(next)); } catch {}
        return { dmPartners: next };
      }),
      removeDmPartner: (username) => set((s) => {
        const next = s.dmPartners.filter((u) => u !== username);
        try { localStorage.setItem('dm_partners', JSON.stringify(next)); } catch {}
        return { dmPartners: next };
      }),

      setFriends: (friends) => set({ friends }),
      addFriend: (friend) => set((s) => {
        const exists = s.friends.some((f) => f.username === friend.username);
        if (exists) return s;
        return { friends: [...s.friends, friend] };
      }),
      removeFriend: (username) => set((s) => ({
        friends: s.friends.filter((f) => f.username !== username),
      })),
      updateFriendStatus: (username, status) => set((s) => ({
        friends: s.friends.map((f) => f.username === username ? { ...f, status } : f),
      })),
      setActiveFriendsView: (view) => set({ activeFriendsView: view }),
      setShowFriendsPanel: (val) => set({ showFriendsPanel: val }),

      setNotifications: (notifications) => set({ notifications }),
      addNotification: (notif) => set((s) => ({ notifications: [notif, ...s.notifications] })),
      markNotificationRead: (id) => set((s) => ({
        notifications: s.notifications.map((n) => n.id === id ? { ...n, read: true } : n),
      })),
      deleteNotification: (id) => set((s) => ({
        notifications: s.notifications.filter((n) => n.id !== id),
      })),

      unreadCounts: {},
      incrementUnread: (channel) => set((s) => ({
        unreadCounts: {
          ...s.unreadCounts,
          [channel]: (s.unreadCounts[channel] || 0) + 1,
        },
      })),
      clearUnread: (channel) => set((s) => ({
        unreadCounts: { ...s.unreadCounts, [channel]: 0 },
      })),

      incomingCall: null,
      activeCall: null,
      setIncomingCall: (call) => set({ incomingCall: call }),
      setActiveCall: (call) => set({ activeCall: call }),

      voiceActions: null,
      setVoiceActions: (actions) => set({ voiceActions: actions }),
      screenShareStreams: {},
      setScreenShareStream: (username, stream) => set((s) => {
        const next = { ...s.screenShareStreams };
        if (stream) {
          next[username] = stream;
        } else {
          delete next[username];
        }
        return { screenShareStreams: next };
      }),
    }),
    {
      name: 'lumina-storage',
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        user: state.user,
        friends: state.friends,
        dmPartners: state.dmPartners,
      }),
      merge: (persistedState: any, currentState) => {
        const merged = { ...currentState, ...(persistedState || {}) };
        if (!merged.servers || !Array.isArray(merged.servers) || merged.servers.length === 0 || !merged.servers.some((s: any) => s.id === 'default')) {
          merged.servers = DEFAULT_SERVERS;
        }
        if (!merged.activeServerId || !merged.servers.some((s: any) => s.id === merged.activeServerId)) {
          merged.activeServerId = 'default';
        }
        return merged;
      },
    }
  )
);

