import { useEffect, useState, useRef, useCallback } from 'react';
import ws from '../ws';
import { useStore } from '../store';
import { useLocalSettings } from '../hooks/useLocalSettings';
import { channelDisplayName } from '../utils';
import type { VoiceParticipant } from '../types';
import { Icons } from './Icons';
import { config } from '../config';

export function VoiceVideoPlayer({ stream, muted }: { stream: MediaStream; muted: boolean }) {
  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    if (videoRef.current && stream) {
      videoRef.current.srcObject = stream;
    }
  }, [stream]);

  return (
    <video
      ref={videoRef}
      autoPlay
      playsInline
      muted={muted}
      style={{
        width: '100%',
        height: '100%',
        borderRadius: 8,
        backgroundColor: '#000',
        objectFit: 'contain',
      }}
    />
  );
}

// Helper to convert file to Base64
function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = (error) => reject(error);
  });
}

const soundEmojis: Record<string, any> = {
  airhorn: <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}><Icons.Megaphone size={14} /> Korna!</span>,
  applause: <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}><Icons.Smile size={14} /> Alkış!</span>,
  tada: <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}><Icons.Trophy size={14} /> Ta-da!</span>,
  sad_trombone: <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}><Icons.HelpCircle size={14} /> Trombon...</span>,
  drumroll: <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}><Icons.Volume2 size={14} /> Bando!</span>,
  coin: <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}><Icons.Coins size={14} /> Coin!</span>,
  laser: <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}><Icons.Zap size={14} /> Lazer!</span>,
  explosion: <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}><Icons.Flame size={14} /> Patlama!</span>,
};

export function VoicePanel() {
  const activeChannel = useStore((s) => s.activeChannel);
  const rawVoiceParts = useStore((s) => activeChannel ? s.voiceParticipants[activeChannel] : undefined);
  const voiceParticipants = rawVoiceParts ?? [];
  const setVoiceParticipants = useStore((s) => s.setVoiceParticipants);
  const inVoice = useStore((s) => s.inVoice);
  const muted = useStore((s) => s.muted);
  const setMuted = useStore((s) => s.setMuted);
  const deafened = useStore((s) => s.deafened);
  const setDeafened = useStore((s) => s.setDeafened);
  const isSharingScreen = useStore((s) => s.isSharingScreen);
  const user = useStore((s) => s.user);

  const voiceActions = useStore((s) => s.voiceActions);
  const screenShareStreams = useStore((s) => s.screenShareStreams);
  const { joinVoice, leaveVoice, startScreenShare, stopScreenShare, setSpeakerDeviceId, getRemoteStream } = voiceActions || {
    joinVoice: async () => {},
    leaveVoice: () => {},
    startScreenShare: async () => {},
    stopScreenShare: async () => {},
    setSpeakerDeviceId: () => {},
    getRemoteStream: () => undefined,
  };

  // Audio device selection
  const [selectedMic, setSelectedMic] = useLocalSettings<string>('selectedMic', '');
  const [selectedSpeaker, setSelectedSpeaker] = useLocalSettings<string>('selectedSpeaker', '');
  const [audioDevices, setAudioDevices] = useState<MediaDeviceInfo[]>([]);
  const [showDeviceSelect, setShowDeviceSelect] = useState(false);
  const [noiseGateEnabled, setNoiseGateEnabled] = useState(localStorage.getItem('voice_noise_gate') !== 'false');
  const [noiseThreshold, setNoiseThreshold] = useState(parseFloat(localStorage.getItem('voice_noise_threshold') || '4'));
  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsFullscreen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  useEffect(() => {
    navigator.mediaDevices.enumerateDevices().then((devices) => {
      setAudioDevices(devices);
    });
    const handler = () => {
      navigator.mediaDevices.enumerateDevices().then((devices) => {
        setAudioDevices(devices);
      });
    };
    navigator.mediaDevices.addEventListener('devicechange', handler);
    return () => navigator.mediaDevices.removeEventListener('devicechange', handler);
  }, []);

  useEffect(() => {
    setSpeakerDeviceId(selectedSpeaker || undefined);
  }, [selectedSpeaker, setSpeakerDeviceId]);

  const [showSourcesModal, setShowSourcesModal] = useState(false);
  const [sources, setSources] = useState<{ id: string; name: string; thumbnail: string }[]>([]);

  // Premium Screen Share configurations
  const [quality, setQuality] = useState<'720p' | '1080p' | '2k'>('1080p');
  const [fps, setFps] = useState<15 | 30 | 60>(30);
  const [isExpanded, setIsExpanded] = useState(false);
  const [remoteMuted, setRemoteMuted] = useState(false);

  // Soundboard states
  const [showSoundboard, setShowSoundboard] = useState(false);
  const [visualFeedback, setVisualFeedback] = useState<{ sender: string; sound: string } | null>(null);
  const [customSounds, setCustomSounds] = useState<{ name: string; url: string }[]>([]);
  const [soundUploading, setSoundUploading] = useState(false);
  // Ses paneli ses seviyesi – Belgeler/RBG-Panel-Settings/settings.json'da kalıcı
  const [soundboardVolume, setSoundboardVolume] = useLocalSettings<number>('soundboardVolume', 40);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  
  // Track currently playing audio elements
  const activeAudiosRef = useRef<HTMLAudioElement[]>([]);

  // Update volume of all active audios when volume slider changes
  useEffect(() => {
    activeAudiosRef.current.forEach((audio) => {
      audio.volume = soundboardVolume / 100;
    });
  }, [soundboardVolume]);

  // Clean up all playing soundboard audios on unmount
  useEffect(() => {
    return () => {
      activeAudiosRef.current.forEach((audio) => {
        audio.pause();
        audio.src = '';
      });
      activeAudiosRef.current = [];
    };
  }, []);

  // 8-Bit synthesized sound generators using Web Audio API
  const playSynthesizedCoin = () => {
    try {
      const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      
      osc.type = 'square';
      const targetVal = 0.04 * (soundboardVolume / 100);
      gain.gain.value = targetVal;
      
      const now = ctx.currentTime;
      osc.frequency.setValueAtTime(523.25, now); // C5
      osc.frequency.setValueAtTime(880, now + 0.08); // A5
      
      gain.gain.setValueAtTime(targetVal, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
      
      osc.start(now);
      osc.stop(now + 0.35);
    } catch (e) {
      console.error(e);
    }
  };

  const playSynthesizedLaser = () => {
    try {
      const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      
      osc.type = 'sawtooth';
      const targetVal = 0.04 * (soundboardVolume / 100);
      gain.gain.value = targetVal;
      
      const now = ctx.currentTime;
      osc.frequency.setValueAtTime(1100, now);
      osc.frequency.exponentialRampToValueAtTime(80, now + 0.22);
      
      gain.gain.setValueAtTime(targetVal, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      
      osc.start(now);
      osc.stop(now + 0.22);
    } catch (e) {
      console.error(e);
    }
  };

  const playSynthesizedExplosion = () => {
    try {
      const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
      const bufferSize = ctx.sampleRate * 0.45;
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      
      const noise = ctx.createBufferSource();
      noise.buffer = buffer;
      
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 350;
      
      const gain = ctx.createGain();
      noise.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      
      const now = ctx.currentTime;
      const targetVal = 0.06 * (soundboardVolume / 100);
      gain.gain.setValueAtTime(targetVal, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
      
      noise.start(now);
      noise.stop(now + 0.45);
    } catch (e) {
      console.error(e);
    }
  };

  const playExternalSound = (url: string) => {
    const audio = new Audio(url);
    audio.volume = soundboardVolume / 100;
    activeAudiosRef.current.push(audio);
    audio.onended = () => {
      activeAudiosRef.current = activeAudiosRef.current.filter((a) => a !== audio);
    };
    audio.play().catch((e) => console.error('Soundboard play error:', e));
  };

  const triggerSoundLocal = (soundKey: string, customUrl?: string) => {
    if (customUrl) {
      playExternalSound(customUrl);
      return;
    }
    
    if (soundKey === 'airhorn') playExternalSound('https://raw.githubusercontent.com/zackify/discord-soundboard/master/sounds/airhorn.mp3');
    else if (soundKey === 'applause') playExternalSound('https://raw.githubusercontent.com/zackify/discord-soundboard/master/sounds/applause.mp3');
    else if (soundKey === 'tada') playExternalSound('https://raw.githubusercontent.com/zackify/discord-soundboard/master/sounds/tada.mp3');
    else if (soundKey === 'sad_trombone') playExternalSound('https://raw.githubusercontent.com/zackify/discord-soundboard/master/sounds/sad-trombone.mp3');
    else if (soundKey === 'drumroll') playExternalSound('https://raw.githubusercontent.com/zackify/discord-soundboard/master/sounds/drumroll.mp3');
    else if (soundKey === 'coin') playSynthesizedCoin();
    else if (soundKey === 'laser') playSynthesizedLaser();
    else if (soundKey === 'explosion') playSynthesizedExplosion();
  };

  useEffect(() => {
    if (!activeChannel) return;
    const unsub = ws.on<{ channel: string; participants: VoiceParticipant[] }>(
      'voice_room_update',
      (d) => {
        if (d.channel === activeChannel) setVoiceParticipants(activeChannel, d.participants || []);
      }
    );
    return unsub;
  }, [activeChannel, setVoiceParticipants]);

  // Load custom sounds from VDS (returns JSON array of filenames)
  const loadCustomSounds = async () => {
    try {
      const res = await fetch(`${config.updateUrl}/sounds/`);
      if (!res.ok) return;
      const files: string[] = await res.json();
      const sounds = files.map((f) => ({
        name: f.replace(/\.[^/.]+$/, ""),
        url: `${config.updateUrl}/sounds/${encodeURIComponent(f)}`,
      }));
      setCustomSounds(sounds);
    } catch (e) {
      // Ignore
    }
  };

  useEffect(() => {
    if (showSoundboard) {
      loadCustomSounds();
    }
  }, [showSoundboard]);

  // Handle incoming soundboard signals
  useEffect(() => {
    if (!activeChannel) return;
    const unsubSound = ws.on<{ sound: string; sender: string; channel: string }>(
      'soundboard_play',
      (d) => {
        if (d.channel === activeChannel) {
          if (d.sender !== user?.username) {
            if (d.sound.startsWith('http')) {
              triggerSoundLocal('', d.sound);
            } else {
              triggerSoundLocal(d.sound);
            }
          }
          setVisualFeedback({ sender: d.sender, sound: d.sound });
          const timer = setTimeout(() => setVisualFeedback(null), 2500);
          return () => clearTimeout(timer);
        }
      }
    );
    return unsubSound;
  }, [activeChannel, user, soundboardVolume]); // depend on soundboardVolume so triggerSoundLocal gets updated value if it is bound closures

  // Handle custom sound added event
  useEffect(() => {
    const unsubAdded = ws.on<{ name: string; url: string }>('soundboard_added', (d) => {
      const cleanName = d.name.replace(/\.[^/.]+$/, "");
      setCustomSounds((prev) => {
        if (prev.some((s) => s.url === d.url)) return prev;
        return [...prev, { name: cleanName, url: d.url }];
      });
    });
    return unsubAdded;
  }, []);

  useEffect(() => {
    if (showSourcesModal) {
      window.electronAPI?.getScreenSources().then(setSources);
    }
  }, [showSourcesModal]);

  const handleJoin = () => joinVoice(selectedMic || undefined);
  
  const handleLeave = () => {
    leaveVoice();
    setMuted(false);
    setDeafened(false);
    setIsExpanded(false);
    setShowSoundboard(false);
    
    // Stop all active soundboard audios immediately!
    activeAudiosRef.current.forEach((audio) => {
      audio.pause();
      audio.src = '';
    });
    activeAudiosRef.current = [];
  };

  const toggleMute = () => {
    ws.send('voice_room_action', {
      action: muted ? 'unmute' : 'mute',
      channel: activeChannel,
    });
    setMuted(!muted);
  };

  const toggleDeafen = () => {
    ws.send('voice_room_action', {
      action: deafened ? 'undeafen' : 'deafen',
      channel: activeChannel,
    });
    setDeafened(!deafened);
  };

  const handleScreenShareClick = () => {
    if (isSharingScreen) {
      stopScreenShare();
      setIsExpanded(false);
    } else {
      setShowSourcesModal(true);
    }
  };

  const triggerSound = (soundKey: string, customUrl?: string) => {
    if (!activeChannel) return;
    triggerSoundLocal(soundKey, customUrl);
    ws.send('soundboard_play', { sound: customUrl || soundKey, channel: activeChannel });
  };

  const handleSoundUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 5 * 1024 * 1024) {
      alert('Ses dosyası çok büyük. Maksimum 5MB yüklenebilir.');
      return;
    }

    setSoundUploading(true);
    try {
      const uploadUrl = `${config.updateUrl}/upload_sound?name=${encodeURIComponent(file.name)}`;
      const res = await fetch(uploadUrl, {
        method: 'POST',
        body: file,
      });

      if (!res.ok) {
        throw new Error('Yükleme başarısız: ' + res.statusText);
      }

      const data = await res.json();
      if (data.success) {
        alert('Ses başarıyla yüklendi ve eklendi!');
        loadCustomSounds();
        ws.send('soundboard_play', {
          sound: `${config.updateUrl}/sounds/${file.name}`,
          channel: activeChannel,
        });
      } else {
        throw new Error('Sunucu hatası');
      }
    } catch (err) {
      console.error(err);
      alert('Ses dosyası sunucuya yüklenirken hata oluştu.');
    } finally {
      setSoundUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  if (!activeChannel) {
    return (
      <div className="voice-panel">
        <div className="voice-status">Kanal seçilmedi</div>
      </div>
    );
  }

  // Find if anyone is sharing screen
  const sharingUser = voiceParticipants.find((p) => p.isSharingScreen);
  const activeStream = sharingUser
    ? (getRemoteStream ? getRemoteStream(sharingUser.username) : undefined) || screenShareStreams[sharingUser.username]
    : undefined;
  const hasVideo = activeStream && activeStream.getVideoTracks().length > 0 && activeStream.getVideoTracks()[0].readyState !== 'ended';

  return (
    <div className="voice-panel" style={{ position: 'relative' }}>
      {sharingUser && (
        <div className={`voice-video-area ${isExpanded ? 'expanded' : ''} ${isFullscreen ? 'fullscreen-mode' : ''}`}>
          {hasVideo ? (
            <>
              <VoiceVideoPlayer stream={activeStream!} muted={remoteMuted} />
              
              {/* Overlay Controls */}
              <div className="video-controls-overlay">
                <span className="video-username-badge" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <Icons.Monitor size={14} /> {sharingUser.username}'in Ekranı
                </span>
                <div className="video-action-buttons">
                  <button
                    className="video-action-btn"
                    onClick={() => setRemoteMuted(!remoteMuted)}
                    title={remoteMuted ? 'Sesi Aç' : 'Sesi Kapat'}
                    style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                  >
                    {remoteMuted ? <Icons.VolumeX size={16} /> : <Icons.Volume2 size={16} />}
                  </button>
                  <button
                    className="video-action-btn"
                    onClick={() => setIsExpanded(!isExpanded)}
                    title={isExpanded ? 'Pencereyi Küçült' : 'Tiyatro Modu (Genişlet)'}
                    style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                  >
                    {isExpanded ? <Icons.Minimize size={16} /> : <Icons.Maximize size={16} />}
                  </button>
                  <button
                    className="video-action-btn"
                    onClick={() => setIsFullscreen(!isFullscreen)}
                    title={isFullscreen ? 'Tam Ekrandan Çık (Esc)' : 'Tam Ekran'}
                    style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                  >
                    {isFullscreen ? <Icons.Minimize size={16} /> : <Icons.Maximize size={16} />}
                  </button>
                </div>
              </div>
            </>
          ) : (
            <div className="voice-video-placeholder">
              <div className="connecting-spinner" style={{ width: 36, height: 36 }} />
              <div style={{ marginTop: 8 }}>{sharingUser.username} kullanıcısının ekran paylaşımı bekleniyor...</div>
            </div>
          )}
        </div>
      )}

      {/* Expanded overlay exit handle */}
      {isExpanded && sharingUser && (
        <button
          style={{
            position: 'fixed',
            top: 64,
            right: 24,
            zIndex: 1000,
            background: 'rgba(0,0,0,0.65)',
            border: '1px solid var(--border)',
            color: '#fff',
            padding: '8px 16px',
            borderRadius: 8,
            cursor: 'pointer',
            fontSize: 13,
            fontWeight: 600,
            backdropFilter: 'blur(4px)',
            display: 'flex',
            alignItems: 'center',
            gap: 6
          }}
          onClick={() => setIsExpanded(false)}
        >
          <Icons.Minimize size={14} /> Tiyatro Modundan Çık
        </button>
      )}

      <div className="voice-status" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <Icons.Volume2 size={18} /> {inVoice ? `${channelDisplayName(activeChannel)} — Bağlısın` : `${channelDisplayName(activeChannel)}`}
      </div>
      
      <div className="voice-participants">
        {voiceParticipants.map((p) => (
          <div key={p.username} className="voice-participant">
            <div
              className={`voice-participant-avatar ${p.isSpeaking ? 'speaking' : ''}`}
              style={{ background: '#5865f2', position: 'relative' }}
            >
              {p.username[0].toUpperCase()}
              {p.isSharingScreen && (
                <div
                  style={{
                    position: 'absolute',
                    bottom: -4,
                    right: -4,
                    background: '#23a55a',
                    borderRadius: '50%',
                    width: 20,
                    height: 20,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: 10,
                    border: '2px solid var(--background-secondary)',
                  }}
                  title="Ekran Paylaşıyor"
                >
                  <Icons.Monitor size={12} color="#fff" />
                </div>
              )}
              {/* Soundboard floating bubble */}
              {visualFeedback && visualFeedback.sender === p.username && (
                <div
                  className="soundboard-bubble"
                  style={{
                    position: 'absolute',
                    top: -38,
                    left: '50%',
                    transform: 'translateX(-50%)',
                    background: 'var(--brand)',
                    color: '#fff',
                    padding: '6px 10px',
                    borderRadius: 12,
                    fontSize: 12,
                    fontWeight: 700,
                    whiteSpace: 'nowrap',
                    boxShadow: '0 4px 12px rgba(88, 101, 242, 0.4)',
                    animation: 'bubble-float 2.5s ease-out forwards',
                    zIndex: 10,
                  }}
                >
                  {visualFeedback.sound.startsWith('http') ? (
                    <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}><Icons.Music size={14} /> Özel Ses!</span>
                  ) : (
                    soundEmojis[visualFeedback.sound] || <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}><Icons.Music size={14} /> Ses!</span>
                  )}
                </div>
              )}
            </div>
            <span className="voice-participant-name">
              {p.username}
              {p.username === user?.username ? ' (sen)' : ''}
            </span>
          </div>
        ))}
        {voiceParticipants.length === 0 && (
          <div style={{ color: 'var(--text-muted)', fontSize: 15 }}>
            Kanalda kimse yok
          </div>
        )}
      </div>

      {inVoice ? (
        <>
          <div className="voice-controls">
            <button
              className={`voice-control-btn mic ${muted ? 'muted' : ''}`}
              onClick={toggleMute}
              title={muted ? 'Mikrofonu Aç' : 'Mikrofonu Kapat'}
            >
              <img
                src={muted || deafened ? "./voice-off.svg" : "./voice.svg"}
                alt="Mic"
                style={{
                  width: 22,
                  height: 22,
                  filter: muted || deafened
                    ? 'invert(37%) sepia(87%) saturate(2250%) hue-rotate(345deg) brightness(98%) contrast(92%)'
                    : 'invert(1)'
                }}
              />
            </button>
            <button
              className={`voice-control-btn deafen ${deafened ? 'deafened' : ''}`}
              onClick={toggleDeafen}
              title={deafened ? 'Sesi Aç' : 'Sesi Kapat'}
            >
              <img
                src={deafened ? "./headphones-off.svg" : "./headphones.svg"}
                alt="Deafen"
                style={{
                  width: 22,
                  height: 22,
                  filter: deafened
                    ? 'invert(37%) sepia(87%) saturate(2250%) hue-rotate(345deg) brightness(98%) contrast(92%)'
                    : 'invert(1)'
                }}
              />
            </button>
            <button
              className={`voice-control-btn screen-share ${isSharingScreen ? 'sharing' : ''}`}
              onClick={handleScreenShareClick}
              title={isSharingScreen ? 'Paylaşımı Durdur' : 'Ekran Paylaş'}
            >
              <Icons.Monitor size={20} />
            </button>
            <button
              className="voice-control-btn"
              onClick={() => setShowSoundboard(!showSoundboard)}
              title="Ses Paneli (Soundboard)"
              style={{
                background: showSoundboard ? 'var(--brand)' : '#4f545c',
                color: '#fff',
              }}
            >
              <Icons.Volume2 size={20} />
            </button>
            <button
              className="voice-control-btn"
              onClick={() => setShowDeviceSelect(!showDeviceSelect)}
              title="Ses Cihazları"
              style={{
                background: showDeviceSelect ? 'var(--brand)' : '#4f545c',
                color: '#fff',
                fontSize: 18,
              }}
            >
              <Icons.Settings size={20} />
            </button>
            <button className="voice-control-btn leave" onClick={handleLeave} title="Kanaldan Ayrıl">
              <Icons.PhoneOff size={20} />
            </button>
          </div>

          {showDeviceSelect && (
            <div style={{
              width: '100%',
              maxWidth: 380,
              background: 'var(--background-secondary)',
              border: '1px solid var(--border)',
              borderRadius: 8,
              padding: 12,
              display: 'flex',
              flexDirection: 'column',
              gap: 10,
              boxShadow: '0 8px 24px rgba(0,0,0,0.2)',
            }}>
              <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)', letterSpacing: '0.5px', textAlign: 'center' }}>
                SES CİHAZLARI
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                <span style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-muted)' }}>MİKROFON</span>
                <select
                  value={selectedMic}
                  onChange={(e) => setSelectedMic(e.target.value)}
                  style={{
                    padding: '8px 10px',
                    borderRadius: 6,
                    background: 'var(--background-primary)',
                    border: '1px solid var(--border)',
                    color: 'var(--text-normal)',
                    fontSize: 13,
                    cursor: 'pointer',
                    outline: 'none',
                    width: '100%',
                  }}
                >
                  <option value="">Varsayılan</option>
                  {audioDevices.filter((d) => d.kind === 'audioinput').map((d) => (
                    <option key={d.deviceId} value={d.deviceId}>{d.label || `Mikrofon ${d.deviceId.slice(0, 8)}`}</option>
                  ))}
                </select>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                <span style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-muted)' }}>HOPARLÖR</span>
                <select
                  value={selectedSpeaker}
                  onChange={(e) => setSelectedSpeaker(e.target.value)}
                  style={{
                    padding: '8px 10px',
                    borderRadius: 6,
                    background: 'var(--background-primary)',
                    border: '1px solid var(--border)',
                    color: 'var(--text-normal)',
                    fontSize: 13,
                    cursor: 'pointer',
                    outline: 'none',
                    width: '100%',
                  }}
                >
                  <option value="">Varsayılan</option>
                  {audioDevices.filter((d) => d.kind === 'audiooutput').map((d) => (
                    <option key={d.deviceId} value={d.deviceId}>{d.label || `Hoparlör ${d.deviceId.slice(0, 8)}`}</option>
                  ))}
                </select>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 6, borderTop: '1px solid var(--border)', paddingTop: 10 }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <span style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-muted)' }}>GÜRÜLTÜ ENGELLEME</span>
                  <label className="switch" style={{ position: 'relative', display: 'inline-block', width: 34, height: 18, cursor: 'pointer' }}>
                    <input 
                      type="checkbox" 
                      checked={noiseGateEnabled} 
                      onChange={(e) => {
                        setNoiseGateEnabled(e.target.checked);
                        localStorage.setItem('voice_noise_gate', e.target.checked ? 'true' : 'false');
                      }}
                      style={{ opacity: 0, width: 0, height: 0 }}
                    />
                    <span style={{
                      position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,
                      backgroundColor: noiseGateEnabled ? 'var(--brand)' : '#ccc',
                      borderRadius: 18, transition: '0.2s',
                    }}>
                      <span style={{
                        position: 'absolute', height: 14, width: 14, left: noiseGateEnabled ? 18 : 2, bottom: 2,
                        backgroundColor: 'white', borderRadius: '50%', transition: '0.2s'
                      }} />
                    </span>
                  </label>
                </div>
                
                {noiseGateEnabled && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 4, marginTop: 4 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10, color: 'var(--text-muted)' }}>
                      <span>MİKROFON HASSASİYETİ (THRESHOLD)</span>
                      <span style={{ fontWeight: 600 }}>{noiseThreshold} RMS</span>
                    </div>
                    <input
                      type="range"
                      min="1"
                      max="15"
                      step="0.5"
                      value={noiseThreshold}
                      onChange={(e) => {
                        const val = parseFloat(e.target.value);
                        setNoiseThreshold(val);
                        localStorage.setItem('voice_noise_threshold', String(val));
                      }}
                      style={{
                        width: '100%',
                        cursor: 'pointer',
                        accentColor: 'var(--brand)',
                        height: 4,
                      }}
                    />
                  </div>
                )}
              </div>
            </div>
          )}
        </>
      ) : (
        <button className="voice-join-btn" onClick={handleJoin}>
          Katıl
        </button>
      )}

      {/* Soundboard grid */}
      {inVoice && showSoundboard && (
        <div
          style={{
            width: '100%',
            maxWidth: 380,
            background: 'var(--background-secondary)',
            border: '1px solid var(--border)',
            borderRadius: 8,
            padding: 12,
            marginTop: 16,
            display: 'flex',
            flexDirection: 'column',
            gap: 12,
            boxShadow: '0 8px 24px rgba(0,0,0,0.2)',
          }}
        >
          <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)', letterSpacing: '0.5px', textAlign: 'center' }}>
            SES PANELİ (SOUNDBOARD)
          </div>

          {/* Soundboard volume slider */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, padding: '0 4px 8px 4px', borderBottom: '1px solid var(--border)', marginBottom: 2 }}>
            <span style={{ fontSize: 10, fontWeight: 700, color: 'var(--text-muted)' }}>SES SEVİYESİ</span>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flex: 1, justifyContent: 'flex-end' }}>
              <span style={{ fontSize: 11, color: 'var(--text-muted)' }}><Icons.Volume size={14} /></span>
              <input
                type="range"
                min="0"
                max="100"
                value={soundboardVolume}
                onChange={(e) => setSoundboardVolume(Number(e.target.value))}
                style={{
                  width: '100%',
                  maxWidth: 120,
                  cursor: 'pointer',
                  accentColor: 'var(--brand)',
                  height: 4,
                }}
              />
              <span style={{ fontSize: 10, color: 'var(--text-muted)', width: 28, textAlign: 'right', fontWeight: 600 }}>%{soundboardVolume}</span>
            </div>
          </div>
          
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 8, maxHeight: 150, overflowY: 'auto' }}>
            {/* Built-in sounds */}
            <button className="soundboard-btn" onClick={() => triggerSound('coin')} style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}><Icons.Coins size={14} /> Coin</button>
            <button className="soundboard-btn" onClick={() => triggerSound('laser')} style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}><Icons.Zap size={14} /> Lazer</button>
            <button className="soundboard-btn" onClick={() => triggerSound('explosion')} style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}><Icons.Flame size={14} /> Patlama</button>
            <button className="soundboard-btn" onClick={() => triggerSound('airhorn')} style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}><Icons.Megaphone size={14} /> Korna</button>
            <button className="soundboard-btn" onClick={() => triggerSound('applause')} style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}><Icons.Smile size={14} /> Alkış</button>
            <button className="soundboard-btn" onClick={() => triggerSound('tada')} style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}><Icons.Trophy size={14} /> Ta-da</button>
            <button className="soundboard-btn" onClick={() => triggerSound('sad_trombone')} style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}><Icons.HelpCircle size={14} /> Trombon</button>
            <button className="soundboard-btn" onClick={() => triggerSound('drumroll')} style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}><Icons.Volume2 size={14} /> Bando</button>

            {/* Custom/uploaded sounds */}
            {customSounds.map((snd) => (
              <button key={snd.url} className="soundboard-btn" onClick={() => triggerSound('', snd.url)} style={{ borderColor: 'var(--brand)', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
                <Icons.Volume2 size={14} /> {snd.name}
              </button>
            ))}
          </div>

          <div style={{ borderTop: '1px solid var(--border)', paddingTop: 8, display: 'flex', justifyContent: 'center' }}>
            <input
              type="file"
              ref={fileInputRef}
              accept="audio/*"
              onChange={handleSoundUpload}
              style={{ display: 'none' }}
            />
            <button
              onClick={() => fileInputRef.current?.click()}
              disabled={soundUploading}
              style={{
                background: 'var(--brand)',
                border: 'none',
                color: '#fff',
                padding: '6px 12px',
                borderRadius: 6,
                fontSize: 12,
                fontWeight: 600,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: 6,
                opacity: soundUploading ? 0.6 : 1,
              }}
            >
              {soundUploading ? 'Yükleniyor...' : <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}><Icons.Plus size={14} /> Kendi Sesini Ekle (Maks 5MB)</span>}
            </button>
          </div>
        </div>
      )}

      {showSourcesModal && (
        <div className="modal-backdrop" onClick={() => setShowSourcesModal(false)}>
          <div className="modal-content" style={{ maxWidth: 600, width: '90%', maxHeight: '80%', display: 'flex', flexDirection: 'column' }} onClick={(e) => e.stopPropagation()}>
            <h3 style={{ margin: '0 0 16px 0', color: 'var(--text-normal)' }}>Paylaşılacak Ekranı veya Pencereyi Seçin</h3>
            
            {/* Resolution and FPS Selectors */}
            <div style={{ display: 'flex', gap: 24, padding: '0 8px 16px 8px', borderBottom: '1px solid var(--border)', marginBottom: 16 }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6, flex: 1 }}>
                <span style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-muted)' }}>ÇÖZÜNÜRLÜK</span>
                <select
                  value={quality}
                  onChange={(e) => setQuality(e.target.value as any)}
                  style={{
                    padding: 8,
                    borderRadius: 6,
                    background: 'var(--background-secondary)',
                    border: '1px solid var(--border)',
                    color: 'var(--text-normal)',
                    fontSize: 13,
                    cursor: 'pointer',
                    outline: 'none',
                  }}
                >
                  <option value="720p">720p (HD)</option>
                  <option value="1080p">1080p (Full HD)</option>
                  <option value="2k">2K (QHD - 1440p)</option>
                </select>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 6, flex: 1 }}>
                <span style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-muted)' }}>KARE HIZI (FPS)</span>
                <select
                  value={fps}
                  onChange={(e) => setFps(Number(e.target.value) as any)}
                  style={{
                    padding: 8,
                    borderRadius: 6,
                    background: 'var(--background-secondary)',
                    border: '1px solid var(--border)',
                    color: 'var(--text-normal)',
                    fontSize: 13,
                    cursor: 'pointer',
                    outline: 'none',
                  }}
                >
                  <option value="15">15 FPS</option>
                  <option value="30">30 FPS</option>
                  <option value="60">60 FPS</option>
                </select>
              </div>
            </div>

            <div style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(130px, 1fr))',
              gap: 16,
              margin: '16px 0',
              overflowY: 'auto',
              flex: 1,
              paddingRight: 4
            }}>
              {sources.map((src) => (
                <div
                  key={src.id}
                  onClick={() => {
                    startScreenShare(src.id, quality, fps);
                    setShowSourcesModal(false);
                  }}
                  style={{
                    cursor: 'pointer',
                    border: '2px solid var(--border)',
                    borderRadius: 8,
                    padding: 8,
                    textAlign: 'center',
                    background: 'var(--background-secondary)',
                    transition: 'border-color 0.15s, transform 0.1s',
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.borderColor = 'var(--brand)';
                    e.currentTarget.style.transform = 'scale(1.03)';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.borderColor = 'var(--border)';
                    e.currentTarget.style.transform = 'scale(1)';
                  }}
                >
                  <img src={src.thumbnail} alt={src.name} style={{ width: '100%', height: 80, objectFit: 'cover', borderRadius: 4, marginBottom: 8 }} />
                  <div style={{ fontSize: 11, color: 'var(--text-normal)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={src.name}>
                    {src.name}
                  </div>
                </div>
              ))}
              {sources.length === 0 && (
                <div style={{ gridColumn: '1 / -1', textAlign: 'center', padding: 24, color: 'var(--text-muted)' }}>
                  Ekran veya pencere kaynağı bulunamadı
                </div>
              )}
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 16 }}>
              <button className="voice-join-btn" style={{ background: '#4f545c' }} onClick={() => setShowSourcesModal(false)}>İptal</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
