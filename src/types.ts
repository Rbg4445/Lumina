export interface User {
  username: string;
  role: Role;
  status?: 'online' | 'idle' | 'dnd' | 'offline' | 'invisible';
  customStatus?: string;
}

export interface Server {
  id: string;
  name: string;
  icon?: string;
  icon_url?: string;
  description?: string;
  owner?: string;
}

export type Role = 'RBG' | 'Owner' | 'Admin' | 'Mod' | 'User';

export interface Channel {
  name: string;
  type: 'text' | 'voice';
  category?: string;
  position?: number;
}

export interface Message {
  id: number;
  sender: string;
  role: Role;
  content: string;
  timestamp: number;
  channel: string;
  reply_to_id?: number;
  reply_sender?: string;
  reply_content?: string;
  file_url?: string;
  file_name?: string;
  reactions?: { username: string; emoji: string }[];
  edited?: number;
}

export interface VoiceParticipant {
  username: string;
  isSpeaking: boolean;
  isSharingScreen?: boolean;
}

export interface TypingUser {
  username: string;
  channel: string;
}

// --- Arkadaş Sistemi ---
export type FriendStatus = 'accepted' | 'pending_sent' | 'pending_received' | 'blocked';

export interface Friend {
  username: string;
  role: Role;
  status?: 'online' | 'idle' | 'dnd' | 'offline' | 'invisible';
  customStatus?: string;
  friendStatus: FriendStatus;
}

// --- Bildirim Sistemi ---
export type NotificationType = 'dm' | 'mention' | 'friend_request' | 'friend_accept';

export interface AppNotification {
  id: number;
  type: NotificationType;
  sender: string;
  message?: string;
  channel?: string;
  timestamp: number;
  read: boolean;
}

export interface WSMessage {
  type: string;
  payload?: Record<string, unknown>;
}

export type EventCallback<T = unknown> = (data: T) => void;

export interface ElectronAPI {
  minimize: () => void;
  maximize: () => void;
  close: () => void;
  onMaximized: (cb: (val: boolean) => void) => () => void;
  onUpdateDownloaded: (cb: () => void) => () => void;
  onUpdateStatus?: (cb: (data: { text: string; percent: number | null }) => void) => () => void;
  applyUpdate: () => void;
  logVoice: (msg: string) => void;
  getScreenSources: () => Promise<{ id: string; name: string; thumbnail: string }[]>;
  loadSettings: () => Promise<Record<string, unknown>>;
  saveSettings: (data: Record<string, unknown>) => Promise<boolean>;
  showNotification: (title: string, body: string) => void;
  checkForUpdates: () => void;
  getAutostart: () => Promise<boolean>;
  setAutostart: (enable: boolean) => Promise<void>;
}

declare global {
  interface Window {
    electronAPI?: ElectronAPI;
  }
}
