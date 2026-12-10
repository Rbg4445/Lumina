import { useState, useEffect, useRef, useCallback } from 'react';
import ws from '../ws';
import { useStore } from '../store';
import { Avatar, roleColor, formatTime, formatDate } from './Avatar';
import { useFileDrop } from '../hooks/useFileDrop';
import { Icons } from './Icons';
import { StickerPicker } from './StickerPicker';
import { config } from '../config';
import { channelDisplayName } from '../utils';
import type { Message } from '../types';
import { MediaPlayerLightbox, type LightboxMedia } from './MediaPlayerLightbox';
import { CustomAudioPlayer } from './CustomAudioPlayer';

const STICKER_LIST = [
  { name: 'fire', src: '/stickers/fire.svg' },
  { name: 'heart', src: '/stickers/heart.svg' },
  { name: 'kiss', src: '/stickers/kiss.svg' },
  { name: 'laugh', src: '/stickers/laugh.svg' },
  { name: 'party', src: '/stickers/party.svg' },
  { name: 'pray', src: '/stickers/pray.svg' },
  { name: 'thumbsup', src: '/stickers/thumbsup.svg' },
  { name: 'wave', src: '/stickers/wave.svg' },
];

export function ChatPanel() {
  const activeChannel = useStore((s) => s.activeChannel);
  const rawMessages = useStore((s) => activeChannel ? s.messages[activeChannel] : undefined);
  const messages = rawMessages ?? [];
  const setMessages = useStore((s) => s.setMessages);
  const addMessage = useStore((s) => s.addMessage);
  const removeMessage = useStore((s) => s.removeMessage);
  const editMessage = useStore((s) => s.editMessage);
  const addReaction = useStore((s) => s.addReaction);
  const removeReaction = useStore((s) => s.removeReaction);
  const typingUsers = useStore((s) => activeChannel ? s.typingUsers[activeChannel] : undefined);
  const addTypingUser = useStore((s) => s.addTypingUser);
  const removeTypingUser = useStore((s) => s.removeTypingUser);
  const user = useStore((s) => s.user);
  const setProfileTarget = useStore((s) => s.setProfileTarget);

  const [input, setInput] = useState('');
  const [replyTo, setReplyTo] = useState<{ id: number; sender: string; content: string } | null>(null);
  const [uploading, setUploading] = useState(false);
  const [showEmoji, setShowEmoji] = useState(false);
  const [showStickers, setShowStickers] = useState(false);
  const [editingMessageId, setEditingMessageId] = useState<number | null>(null);
  const [editInput, setEditInput] = useState('');
  const endRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const typingTimer = useRef<number | undefined>(undefined);
  const emojiRef = useRef<HTMLDivElement>(null);
  const typingTimersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());
  const isAtBottomRef = useRef(true);
  const scrollAreaRef = useRef<HTMLDivElement>(null);
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => { isMountedRef.current = false; };
  }, []);

  // Lightbox media player states
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  const getMediaList = (): LightboxMedia[] => {
    return (messages || [])
      .filter((msg) => msg.file_url && (isImageFile(msg.file_name) || isVideoFile(msg.file_name)))
      .map((msg) => ({
        url: msg.file_url!,
        name: msg.file_name || 'Medya',
        type: isImageFile(msg.file_name) ? 'image' : 'video',
      }));
  };

  const handleOpenLightbox = (url: string) => {
    const list = getMediaList();
    const idx = list.findIndex((m) => m.url === url);
    if (idx !== -1) {
      setLightboxIndex(idx);
    }
  };

  const typing = useRef(false);

  const handleTyping = useCallback(() => {
    if (!activeChannel || !user) return;
    if (!typing.current) {
      typing.current = true;
      ws.send('typing_status', { is_typing: true, channel: activeChannel });
    }
    clearTimeout(typingTimer.current);
    typingTimer.current = setTimeout(() => {
      typing.current = false;
      ws.send('typing_status', { is_typing: false, channel: activeChannel });
    }, 2000);
  }, [activeChannel, user]);

  const handleFiles = useCallback(
    async (files: File[]) => {
      if (!activeChannel || files.length === 0) return;
      setUploading(true);
      for (const file of files) {
        try {
          const resp = await fetch(`${config.updateUrl}/upload_file?name=${encodeURIComponent(file.name)}`, {
            method: 'POST', body: file,
          });
          const data = await resp.json() as { success: boolean; url?: string };
          if (data.success && data.url) {
            if (activeChannel.startsWith('dm:')) {
              const partner = activeChannel.substring(3);
              ws.send('private_msg', {
                to: partner, content: '',
                file_url: data.url, file_name: file.name,
                reply_to_id: undefined,
              });
            } else {
              ws.send('chat_message', {
                content: '', channel: activeChannel,
                file_url: data.url, file_name: file.name,
                reply_to_id: undefined,
              });
            }
          }
        } catch (err) {
          console.error('File upload failed:', err);
        }
      }
      setUploading(false);
    },
    [activeChannel]
  );

  const { isDragging } = useFileDrop({ onFiles: handleFiles });

  useEffect(() => {
    if (!activeChannel) return;
    
    const isDm = activeChannel.startsWith('dm:');
    const dmPartner = isDm ? activeChannel.substring(3) : '';

    let unsub1: () => void;
    let unsub2: () => void;
    let unsub3: () => void;
    let unsub4: () => void;

    if (isDm) {
      unsub1 = ws.on<{ with_user: string; messages: any[] }>('dm_history', (d) => {
        if (d.with_user === dmPartner) {
          const mapped = d.messages.map((m) => ({
            id: m.id,
            sender: m.sender,
            role: 'User' as any,
            content: m.content,
            timestamp: m.timestamp,
            channel: activeChannel,
            file_url: m.file_url,
            file_name: m.file_name
          }));
          setMessages(activeChannel, mapped);
        }
      });
      unsub2 = () => {};
      unsub3 = () => {};
      unsub4 = () => {};

      ws.send('get_dm_history', { with_user: dmPartner });
    } else {
      unsub1 = ws.on<{ channel: string; messages: Message[] }>('message_history', (d) => {
        if (d.channel === activeChannel) setMessages(activeChannel, d.messages || []);
      });
      unsub2 = ws.on<{ channel: string } & Message>('new_message', (d) => {
        if (d.channel === activeChannel) addMessage(activeChannel, d);
      });
      unsub3 = ws.on<{ message_id?: number; id?: number; channel?: string }>('message_deleted', (d) => {
        const msgId = d.message_id ?? d.id;
        if (msgId) removeMessage(activeChannel, msgId);
      });
      unsub4 = ws.on<{ username: string; is_typing: boolean; channel?: string }>('typing_status', (d) => {
        if (d.username === user?.username) return;
        if (d.is_typing) {
          addTypingUser(activeChannel, d.username);
          // Clear any existing timer for this user
          const existing = typingTimersRef.current.get(d.username);
          if (existing) clearTimeout(existing);
          // Set new timer and store reference to avoid leaks
          const timer = setTimeout(() => {
            if (isMountedRef.current) removeTypingUser(activeChannel, d.username);
            typingTimersRef.current.delete(d.username);
          }, 4000);
          typingTimersRef.current.set(d.username, timer);
        } else {
          const existing = typingTimersRef.current.get(d.username);
          if (existing) { clearTimeout(existing); typingTimersRef.current.delete(d.username); }
          removeTypingUser(activeChannel, d.username);
        }
      });

      ws.send('switch_channel', { channel: activeChannel });
    }

    const unsub5 = ws.on<{ message_id: number; username: string; emoji: string; channel: string }>('reaction_added', (d) => {
      if (d.channel === activeChannel) addReaction(activeChannel, d.message_id, d.username, d.emoji);
    });
    const unsub6 = ws.on<{ message_id: number; username: string; emoji: string; channel: string }>('reaction_removed', (d) => {
      if (d.channel === activeChannel) removeReaction(activeChannel, d.message_id, d.username, d.emoji);
    });
    const unsub7 = ws.on<{ message_id: number; new_content: string; channel: string }>('message_edited', (d) => {
      if (d.channel === activeChannel) editMessage(activeChannel, d.message_id, d.new_content);
    });

    return () => { unsub1(); unsub2(); unsub3(); unsub4(); unsub5(); unsub6(); unsub7(); };
  }, [activeChannel, setMessages, addMessage, removeMessage, editMessage, addReaction, removeReaction, addTypingUser, removeTypingUser, user]);



  useEffect(() => {
    // Smart scroll: only snap to bottom if user is already at bottom
    const el = scrollAreaRef.current;
    if (!el) return;
    if (isAtBottomRef.current) {
      el.scrollTop = el.scrollHeight;
    }
  }, [messages]);

  // Track whether user is at the bottom
  const handleScroll = () => {
    const el = scrollAreaRef.current;
    if (!el) return;
    const threshold = 80;
    isAtBottomRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < threshold;
  };

  // When switching channels, always scroll to bottom
  useEffect(() => {
    isAtBottomRef.current = true;
    const el = scrollAreaRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [activeChannel]);

  // Cleanup typing timers on unmount / channel change
  useEffect(() => {
    return () => {
      typingTimersRef.current.forEach(timer => clearTimeout(timer));
      typingTimersRef.current.clear();
    };
  }, [activeChannel]);

  useEffect(() => {
    if (activeChannel) setShowEmoji(false);
  }, [activeChannel]);

  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      const target = e.target as Node;
      if (emojiRef.current && !emojiRef.current.contains(target)) {
        setShowEmoji(false);
      }
    };
    if (showEmoji) document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, [showEmoji]);

  useEffect(() => {
    if (showStickers) setShowEmoji(false);
  }, [showStickers]);

  useEffect(() => {
    if (showEmoji) setShowStickers(false);
  }, [showEmoji]);

  const send = useCallback(() => {
    const text = input.trim();
    if (!text || !activeChannel) return;
    
    if (activeChannel.startsWith('dm:')) {
      const partner = activeChannel.substring(3);
      const timeNow = Math.floor(Date.now() / 1000);
      const tempMsg = {
        id: Date.now(),
        sender: user?.username || '',
        role: user?.role || ('User' as any),
        content: text,
        timestamp: timeNow,
        channel: activeChannel,
        reply_to_id: replyTo ? replyTo.id : undefined,
        reply_sender: replyTo ? replyTo.sender : undefined,
        reply_content: replyTo ? replyTo.content : undefined
      };
      ws.send('private_msg', { to: partner, content: text, reply_to_id: replyTo ? replyTo.id : undefined });
      useStore.getState().addDmPartner(partner);
      useStore.getState().addMessage(activeChannel, tempMsg);
    } else {
      ws.send('chat_message', { content: text, channel: activeChannel, reply_to_id: replyTo ? replyTo.id : undefined });
    }
    
    setInput('');
    setReplyTo(null);
    inputRef.current?.focus();
  }, [input, activeChannel, replyTo, user]);

  const toggleReaction = useCallback((msgId: number, emoji: string, currentReactions?: { username: string; emoji: string }[]) => {
    const rx = currentReactions || [];
    const hasReacted = rx.some((r) => r.username === user?.username && r.emoji === emoji);
    if (hasReacted) {
      ws.send('remove_reaction', { message_id: msgId, emoji, channel: activeChannel });
    } else {
      ws.send('add_reaction', { message_id: msgId, emoji, channel: activeChannel });
    }
  }, [activeChannel, user]);

  const handleKey = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      send();
    }
  };

  const pickFile = () => fileInputRef.current?.click();

  const handleFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length > 0) handleFiles(files);
    e.target.value = '';
  };



  const sendSticker = useCallback((url: string, name: string) => {
    if (!activeChannel) return;
    if (activeChannel.startsWith('dm:')) {
      const partner = activeChannel.substring(3);
      ws.send('private_msg', {
        to: partner, content: '',
        file_url: url, file_name: name,
        reply_to_id: replyTo ? replyTo.id : undefined,
      });
    } else {
      ws.send('chat_message', {
        content: '', channel: activeChannel,
        file_url: url, file_name: name,
        reply_to_id: replyTo ? replyTo.id : undefined,
      });
    }
    setReplyTo(null);
    setShowStickers(false);
  }, [activeChannel, replyTo]);

  const grouped: (Message & { isNew: boolean; showDateDivider: boolean; dateLabel: string })[] = (messages || []).reduce(
    (acc: (Message & { isNew: boolean; showDateDivider: boolean; dateLabel: string })[], msg, i) => {
      const prev = (messages || [])[i - 1];
      const isNew = !prev || prev.sender !== msg.sender || msg.timestamp - prev.timestamp > 420;
      
      // Date divider logic
      let showDateDivider = false;
      let dateLabel = '';
      if (i === 0 || !prev) {
        showDateDivider = true;
      } else {
        const prevDate = new Date(prev.timestamp * 1000);
        const currDate = new Date(msg.timestamp * 1000);
        if (prevDate.toDateString() !== currDate.toDateString()) {
          showDateDivider = true;
        }
      }
      if (showDateDivider) {
        const d = new Date(msg.timestamp * 1000);
        const today = new Date();
        const yesterday = new Date(today);
        yesterday.setDate(yesterday.getDate() - 1);
        if (d.toDateString() === today.toDateString()) {
          dateLabel = 'Bugün';
        } else if (d.toDateString() === yesterday.toDateString()) {
          dateLabel = 'Dün';
        } else {
          dateLabel = d.toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' });
        }
      }
      
      acc.push({ ...msg, isNew, showDateDivider, dateLabel });
      return acc;
    },
    []
  );

  const typingList = (typingUsers || []).filter((u) => u !== user?.username);

  if (!activeChannel) {
    return (
      <div className="connecting-screen">
        <div style={{ fontSize: 15, color: 'var(--text-muted)' }}>Kanal seçilmedi</div>
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', flex: 1, overflow: 'hidden', position: 'relative' }}>
      {isDragging && (
        <div
          style={{
            position: 'absolute',
            inset: 12,
            zIndex: 100,
            background: 'rgba(255, 255, 255, 0.03)',
            backdropFilter: 'blur(8px)',
            border: '2px dashed rgba(255, 255, 255, 0.3)',
            borderRadius: 12,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 12,
            color: '#fff',
            pointerEvents: 'none',
            boxShadow: '0 8px 32px rgba(0, 0, 0, 0.4)',
          }}
        >
          <Icons.Folder size={40} color="var(--brand)" />
          <span style={{ fontSize: 18, fontWeight: 600, letterSpacing: '0.5px' }}>Dosyaları Sohbet Odasına Bırakın</span>
          <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>Görsel, ses ve diğer tüm formatlar desteklenir</span>
        </div>
      )}

      <div className="chat-area" ref={scrollAreaRef} onScroll={handleScroll}>
        <div style={{ marginTop: 'auto' }} />
        {grouped.map((msg, idx) => {
          const dateDivider = msg.showDateDivider ? (
            <div className="date-divider" key={`date-${msg.id}-${idx}`}>
              <div className="date-divider-text">{msg.dateLabel}</div>
            </div>
          ) : null;

          if (msg.sender === '[Sistem]') {
            return (
              <>
                {dateDivider}
                <div key={msg.id} className="system-msg">
                  <div className="system-msg-inner" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <Icons.Megaphone size={14} color="var(--brand)" /> {msg.content}
                  </div>
                </div>
              </>
            );
          }
          return (
            <>
              {dateDivider}
              <div
                key={msg.id}
                className={`msg-group ${msg.isNew ? 'first-in-group' : ''}`}
              >
              <div className="msg-group-actions">
                {[
                  { id: '👍', icon: <Icons.ThumbsUp size={14} /> },
                  { id: '❤️', icon: <Icons.Heart size={14} /> },
                  { id: '🔥', icon: <Icons.Flame size={14} /> },
                  { id: '😂', icon: <Icons.Smile size={14} /> }
                ].map(({ id, icon }) => {
                  const reacted = (msg.reactions || []).some((r) => r.username === user?.username && r.emoji === id);
                  return (
                    <button
                      key={id}
                      className="msg-reply-btn"
                      onClick={() => toggleReaction(msg.id, id, msg.reactions)}
                      style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', opacity: reacted ? 1 : 0.45, filter: reacted ? 'none' : 'grayscale(100%)' }}
                      title={`${id} tepkisi bırak`}
                    >
                      {icon}
                    </button>
                  );
                })}
                <button className="msg-reply-btn" onClick={() => setReplyTo({ id: msg.id, sender: msg.sender, content: msg.content })} title="Alıntı yap" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Icons.Check size={12} />
                </button>
                {msg.sender === user?.username && (
                  <button className="msg-reply-btn" onClick={() => { setEditingMessageId(msg.id); setEditInput(msg.content); }} title="Düzenle" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <Icons.Edit size={12} />
                  </button>
                )}
                {(msg.sender === user?.username || user?.role === 'RBG' || user?.role === 'Owner' || user?.role === 'Admin') && (
                  <button className="msg-reply-btn" onClick={() => ws.send('delete_message', { message_id: msg.id, channel: activeChannel })} title="Sil" style={{ color: 'var(--text-danger)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <Icons.Trash size={12} />
                  </button>
                )}
              </div>
              {msg.isNew ? (
                <Avatar username={msg.sender} role={msg.role} />
              ) : (
                <div className="msg-avatar-spacer">
                   <span className="msg-time-small">{formatTime(msg.timestamp)}</span>
                </div>
              )}
              <div className="msg-body">
                {msg.isNew && (
                  <div className="msg-header">
                    <span className="msg-username" style={{ color: roleColor(msg.role) }} onClick={() => setProfileTarget(msg.sender)}>{msg.sender}</span>
                    <span className="msg-time">{formatDate(msg.timestamp)}</span>
                  </div>
                )}
                {msg.reply_to_id !== undefined && msg.reply_to_id > 0 ? (
                  <div className="msg-reply-quote" onClick={() => setReplyTo({ id: msg.reply_to_id!, sender: msg.reply_sender || '', content: msg.reply_content || '' })}>
                    <strong>@{msg.reply_sender}</strong>: {msg.reply_content}
                  </div>
                ) : null}
                {msg.file_url ? (
                  <div>
                    {!isImageFile(msg.file_name) && !isVideoFile(msg.file_name) && !isAudioFile(msg.file_name) && !isStickerFile(msg.file_name) && (
                      <div className="msg-file">
                        <a href={msg.file_url} target="_blank" rel="noopener noreferrer" download={msg.file_name} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                          <Icons.File size={14} /> {msg.file_name || 'Dosya'}
                        </a>
                      </div>
                    )}
                    {isImageFile(msg.file_name) && (
                      <img src={msg.file_url} alt={msg.file_name}
                        className="msg-image-preview"
                        loading="lazy"
                        onClick={() => handleOpenLightbox(msg.file_url!)}
                      />
                    )}
                    {isVideoFile(msg.file_name) && (
                      <div style={{ position: 'relative', display: 'inline-block', cursor: 'pointer' }} onClick={() => handleOpenLightbox(msg.file_url!)}>
                        <video preload="metadata" className="msg-video-preview">
                          <source src={msg.file_url} />
                        </video>
                        <div style={{
                          position: 'absolute', inset: '8px 0 0 0', display: 'flex', alignItems: 'center', justifyContent: 'center',
                          background: 'rgba(0,0,0,0.15)', borderRadius: 10
                        }}>
                          <div style={{
                            width: 48, height: 48, borderRadius: '50%', background: 'rgba(10,15,25,0.85)', border: '1px solid rgba(255,255,255,0.2)',
                            display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--brand)',
                            boxShadow: 'var(--shadow-md)'
                          }}>
                            <Icons.Play size={24} />
                          </div>
                        </div>
                      </div>
                    )}
                    {isAudioFile(msg.file_name) && (
                      <CustomAudioPlayer src={msg.file_url!} fileName={msg.file_name!} />
                    )}
                    {isStickerFile(msg.file_name) && (
                      <div className="msg-sticker">
                        <img src={msg.file_url} alt="çıkartma" />
                      </div>
                    )}
                  </div>
                ) : null}
                {editingMessageId === msg.id ? (
                  <div style={{ marginTop: 4 }}>
                    <textarea
                      value={editInput}
                      onChange={(e) => setEditInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && !e.shiftKey) {
                          e.preventDefault();
                          if (editInput.trim() && editInput.trim() !== msg.content) {
                            ws.send('edit_message', { message_id: msg.id, new_content: editInput.trim(), channel: activeChannel });
                          }
                          setEditingMessageId(null);
                        } else if (e.key === 'Escape') {
                          setEditingMessageId(null);
                        }
                      }}
                      className="chat-input"
                      style={{ minHeight: 36, padding: '6px 10px', fontSize: 14, resize: 'none' }}
                      autoFocus
                    />
                    <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 4 }}>
                      İptal etmek için <span style={{ color: 'var(--brand)', cursor: 'pointer' }} onClick={() => setEditingMessageId(null)}>Esc</span>, kaydetmek için <span style={{ color: 'var(--brand)', cursor: 'pointer' }} onClick={() => {
                        if (editInput.trim() && editInput.trim() !== msg.content) {
                          ws.send('edit_message', { message_id: msg.id, new_content: editInput.trim(), channel: activeChannel });
                        }
                        setEditingMessageId(null);
                      }}>Enter</span> tuşuna basın.
                    </div>
                  </div>
                ) : (
                  <div className="msg-text" style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
                    {parseMarkdown(msg.content)}
                    {msg.edited === 1 && (
                      <span style={{ fontSize: 10, color: 'var(--text-muted)', userSelect: 'none' }} title="Bu mesaj düzenlendi.">(düzenlendi)</span>
                    )}
                  </div>
                )}
                {msg.reactions && msg.reactions.length > 0 && (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 6, alignItems: 'center' }}>
                    {Object.entries(
                      msg.reactions.reduce((acc, curr) => {
                        acc[curr.emoji] = (acc[curr.emoji] || 0) + 1;
                        return acc;
                      }, {} as Record<string, number>)
                    ).map(([emoji, count]) => {
                      const userReacted = msg.reactions!.some((r) => r.username === user?.username && r.emoji === emoji);
                      const usersList = msg.reactions!.filter((r) => r.emoji === emoji).map((r) => r.username).join(', ');
                      return (
                        <div
                          key={emoji}
                          onClick={() => toggleReaction(msg.id, emoji, msg.reactions)}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: 4,
                            background: userReacted ? 'rgba(88,101,242,0.12)' : 'rgba(255,255,255,0.03)',
                            border: `1px solid ${userReacted ? '#5865f2' : 'rgba(255,255,255,0.08)'}`,
                            padding: '2px 6px',
                            borderRadius: 6,
                            fontSize: 12,
                            cursor: 'pointer',
                            userSelect: 'none',
                            transition: 'all 0.12s ease',
                          }}
                          title={usersList}
                        >
                          <span style={{ display: 'flex', alignItems: 'center' }}>
                            {emoji === '👍' ? <Icons.ThumbsUp size={14} /> :
                             emoji === '❤️' ? <Icons.Heart size={14} /> :
                             emoji === '🔥' ? <Icons.Flame size={14} /> :
                             emoji === '😂' ? <Icons.Smile size={14} /> :
                             emoji}
                          </span>
                          <span style={{ fontWeight: 600, color: userReacted ? '#fff' : 'var(--text-muted)' }}>{count}</span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
            </>
          );
        })}

        {typingList.length > 0 && (
          <div className="typing-indicator">
            <span className="typing-dots">
              <span className="typing-dot"></span>
              <span className="typing-dot"></span>
              <span className="typing-dot"></span>
            </span>
            <span style={{ color: 'var(--text-muted)', fontSize: 13, marginLeft: 4 }}>
              {typingList.length === 1 
                ? <><strong style={{ color: 'var(--text-normal)' }}>{typingList[0]}</strong> yazıyor...</>
                : <><strong style={{ color: 'var(--text-normal)' }}>{typingList.join(', ')}</strong> yazıyor...</>
              }
            </span>
          </div>
        )}

        <div ref={endRef} />
      </div>

      {replyTo && (
        <div className="reply-bar">
          <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}><Icons.Reply size={14} /> <strong>@{replyTo.sender}</strong>: {replyTo.content.slice(0, 60)}</span>
          <span className="reply-cancel" onClick={() => setReplyTo(null)} style={{ display: 'flex', alignItems: 'center' }}><Icons.X size={14} /></span>
        </div>
      )}

      <div className="chat-input-area">
        <div className="chat-input-box" style={{ position: 'relative' }}>
          <textarea
            ref={inputRef}
            className="chat-input"
            placeholder={
              activeChannel.startsWith('dm:')
                ? `@${activeChannel.substring(3)} kullanıcısına mesaj gönder`
                : `#${channelDisplayName(activeChannel)} kanalına mesaj gönder`
            }
            value={input}
            onChange={(e) => { setInput(e.target.value); handleTyping(); }}
            onKeyDown={handleKey}
            rows={1}
          />
          <button className="send-btn" onClick={() => setShowEmoji(!showEmoji)} title="Sticker ekle" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <Icons.Smile size={20} />
          </button>
          <button className="send-btn" onClick={() => setShowStickers(!showStickers)} title="Gelişmiş Çıkartma" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <Icons.Image size={20} />
          </button>
          <button className="send-btn" onClick={pickFile} title="Dosya ekle" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <Icons.File size={20} />
          </button>
          <button className="send-btn" onClick={send} title="Gönder" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <Icons.Play size={20} />
          </button>
        </div>

        {showEmoji && (
          <div ref={emojiRef} className="emoji-picker" style={{ padding: 8, display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            {STICKER_LIST.map((sticker) => (
              <img 
                key={sticker.name} 
                src={sticker.src} 
                alt={sticker.name} 
                className="emoji-item" 
                style={{ width: 28, height: 28, cursor: 'pointer' }}
                onClick={() => sendSticker(sticker.src, sticker.name + '.svg')}
              />
            ))}
          </div>
        )}

        {showStickers && (
          <StickerPicker
            onSelect={sendSticker}
            onClose={() => setShowStickers(false)}
          />
        )}

        {uploading && (
          <div className="connecting-spinner" style={{ width: 20, height: 20, marginTop: 8 }} />
        )}
      </div>

      <input ref={fileInputRef} type="file" multiple style={{ display: 'none' }} onChange={handleFileInput} />

      {lightboxIndex !== null && (
        <MediaPlayerLightbox
          mediaList={getMediaList()}
          currentIndex={lightboxIndex}
          onClose={() => setLightboxIndex(null)}
          onNavigate={(idx) => setLightboxIndex(idx)}
        />
      )}
    </div>
  );
}

const IMAGE_EXTS = ['.jpg', '.jpeg', '.png', '.gif', '.webp'];
const STICKER_EXTS = ['.svg'];
const VIDEO_EXTS = ['.mp4', '.webm', '.mov', '.avi', '.mkv'];
const AUDIO_EXTS = ['.mp3', '.wav', '.ogg', '.m4a'];

function isImageFile(name?: string) {
  if (!name) return false;
  const ext = name.toLowerCase().slice(name.lastIndexOf('.'));
  return IMAGE_EXTS.includes(ext);
}
function isStickerFile(name?: string) {
  if (!name) return false;
  const ext = name.toLowerCase().slice(name.lastIndexOf('.'));
  return STICKER_EXTS.includes(ext);
}
function isVideoFile(name?: string) {
  if (!name) return false;
  const ext = name.toLowerCase().slice(name.lastIndexOf('.'));
  return VIDEO_EXTS.includes(ext);
}
function isAudioFile(name?: string) {
  if (!name) return false;
  const ext = name.toLowerCase().slice(name.lastIndexOf('.'));
  return AUDIO_EXTS.includes(ext);
}

function parseMarkdown(text: string) {
  let html = text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

  // Multi-line code blocks: ```lang\ncode\n```
  html = html.replace(/```(\w*)\n([\s\S]*?)\n```/g, (_, lang, code) => {
    return `<pre style="background: #111214; padding: 12px; border-radius: 8px; border: 1px solid rgba(255,255,255,0.08); overflow-x: auto; margin: 6px 0; font-family: Consolas, monospace; font-size: 13px; color: #e3e6eb; text-align: left;"><code class="language-${lang}">${code}</code></pre>`;
  });

  // Inline code: `code`
  html = html.replace(/`([^`]+)`/g, '<code style="background: #111214; padding: 2px 6px; border-radius: 4px; font-family: Consolas, monospace; font-size: 13px; color: #ff79c6;">$1</code>');

  // Bold: **text**
  html = html.replace(/\*\*([^*]+)\*\*/g, '<strong style="font-weight: 700; color: #fff;">$1</strong>');

  // Italic: *text*
  html = html.replace(/\*([^*]+)\*/g, '<em style="font-style: italic;">$1</em>');

  // Spoiler: ||text||
  html = html.replace(/\|\|([^|]+)\|\|/g, '<span class="spoiler" onclick="this.classList.toggle(\'revealed\')" style="background: #1e1f22; color: transparent; padding: 0 4px; border-radius: 3px; cursor: pointer; transition: all 0.1s;">$1</span>');

  // Strikethrough: ~~text~~
  html = html.replace(/~~([^~]+)~~/g, '<del style="text-decoration: line-through; color: var(--text-muted);">$1</del>');

  // Markdown links: [text](url)
  html = html.replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer" style="color: #00b0f4; text-decoration: none;">$1</a>');
  
  // Convert raw URLs
  html = html.replace(/([^"']|^)(https?:\/\/[^\s<]+)/g, '$1<a href="$2" target="_blank" rel="noopener noreferrer" style="color: #00b0f4; text-decoration: none;">$2</a>');

  return <div dangerouslySetInnerHTML={{ __html: html }} />;
}


