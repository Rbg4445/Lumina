import { useRef, useCallback, useEffect } from 'react';
import ws from '../ws';
import { useStore } from '../store';
import { Room, RoomEvent, Track, RemoteTrack, RemoteVideoTrack, LocalVideoTrack, RemoteTrackPublication } from 'livekit-client';

function logVoice(msg: string) {
  console.log(msg);
  if (window.electronAPI?.logVoice) {
    window.electronAPI.logVoice(msg);
  }
}

function normalizeLiveKitUrl(rawUrl: string): string {
  if (typeof window === 'undefined') return rawUrl;
  if (window.location.protocol !== 'https:') return rawUrl;
  if (rawUrl.startsWith('ws://')) {
    return `wss://${rawUrl.slice('ws://'.length)}`;
  }
  if (rawUrl.startsWith('http://')) {
    return `https://${rawUrl.slice('http://'.length)}`;
  }
  return rawUrl;
}

export function useVoiceEngine() {
  const activeChannel = useStore((s) => s.activeChannel);
  const setInVoice = useStore((s) => s.setInVoice);
  const muted = useStore((s) => s.muted);
  const deafened = useStore((s) => s.deafened);
  const isSharingScreen = useStore((s) => s.isSharingScreen);
  const setIsSharingScreen = useStore((s) => s.setIsSharingScreen);
  const user = useStore((s) => s.user);
  const setScreenShareStream = useStore((s) => s.setScreenShareStream);

  const roomRef = useRef<Room | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const localScreenTrackRef = useRef<LocalVideoTrack | null>(null);
  const remoteScreenStreamsRef = useRef<Map<string, MediaStream>>(new Map());
  const audioElementsRef = useRef<Map<string, HTMLAudioElement>>(new Map());
  const speakingIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const joinTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isSpeakingRef = useRef(false);
  const speakerDeviceIdRef = useRef<string | undefined>(undefined);
  const activeChannelRef = useRef(activeChannel);
  activeChannelRef.current = activeChannel;

  // Cleanup a participant's audio elements
  const cleanupParticipantAudio = useCallback((username: string) => {
    const audioEl = audioElementsRef.current.get(username);
    if (audioEl) {
      audioEl.pause();
      audioEl.srcObject = null;
      if (audioEl.parentNode) {
        audioEl.parentNode.removeChild(audioEl);
      }
      audioElementsRef.current.delete(username);
    }
  }, []);

  const cleanupAll = useCallback(() => {
    if (roomRef.current) {
      roomRef.current.disconnect();
      roomRef.current = null;
    }
    for (const username of audioElementsRef.current.keys()) {
      cleanupParticipantAudio(username);
    }
    audioElementsRef.current.clear();
    remoteScreenStreamsRef.current.clear();
    // Clear screen shares in store
    const state = useStore.getState();
    Object.keys(state.screenShareStreams).forEach((username) => {
      state.setScreenShareStream(username, null);
    });

    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((t) => t.stop());
      localStreamRef.current = null;
    }
    if (localScreenTrackRef.current) {
      localScreenTrackRef.current.stop();
      localScreenTrackRef.current = null;
    }
  }, [cleanupParticipantAudio]);

  // Speaking detection & Dynamic software noise gate
  const startSpeakingDetection = useCallback(() => {
    if (!localStreamRef.current || !activeChannel) return;
    const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioContextClass) return;
    // Önceki AudioContext varsa kapat
    if (audioContextRef.current) {
      audioContextRef.current.close().catch(() => {});
      audioContextRef.current = null;
    }
    const audioContext = new AudioContextClass();
    audioContextRef.current = audioContext;
    const source = audioContext.createMediaStreamSource(localStreamRef.current);
    const analyser = audioContext.createAnalyser();
    analyser.fftSize = 512;
    source.connect(analyser);
    const bufferLength = analyser.frequencyBinCount;
    const dataArray = new Uint8Array(bufferLength);
    let silenceCounter = 0;

    speakingIntervalRef.current = setInterval(() => {
      analyser.getByteFrequencyData(dataArray);
      let sum = 0;
      for (let i = 0; i < bufferLength; i++) sum += dataArray[i];
      const average = sum / bufferLength;

      // Speaking detection only — do NOT touch track.enabled here
      // LiveKit handles the actual audio stream independently
      const nowSpeaking = average > 15;

      if (nowSpeaking) {
        silenceCounter = 0;
        if (!isSpeakingRef.current) {
          isSpeakingRef.current = true;
          ws.send('speaking_state', { isSpeaking: true, channel: activeChannel });
        }
      } else {
        silenceCounter++;
        if (silenceCounter > 40 && isSpeakingRef.current) {
          isSpeakingRef.current = false;
          ws.send('speaking_state', { isSpeaking: false, channel: activeChannel });
        }
      }
    }, 20);
  }, [activeChannel]);

  const stopSpeakingDetection = useCallback(() => {
    if (speakingIntervalRef.current) {
      clearInterval(speakingIntervalRef.current);
      speakingIntervalRef.current = null;
    }
    if (audioContextRef.current) {
      audioContextRef.current.close().catch(() => {});
      audioContextRef.current = null;
    }
    if (isSpeakingRef.current) {
      isSpeakingRef.current = false;
      ws.send('speaking_state', { isSpeaking: false, channel: activeChannel });
    }
  }, [activeChannel]);

  // Apply mute/deafen to local tracks AND LiveKit published track
  useEffect(() => {
    if (!localStreamRef.current) return;
    const shouldBeEnabled = !muted && !deafened;
    const audioTracks = localStreamRef.current.getAudioTracks();
    for (const track of audioTracks) {
      track.enabled = shouldBeEnabled;
    }
    // Also mute/unmute the LiveKit published mic track
    if (roomRef.current) {
      roomRef.current.localParticipant.setMicrophoneEnabled(shouldBeEnabled).catch(() => {});
    }
  }, [muted, deafened]);

  const stopScreenShare = useCallback(async () => {
    logVoice('stopScreenShare called');
    if (localScreenTrackRef.current && roomRef.current) {
      await roomRef.current.localParticipant.unpublishTrack(localScreenTrackRef.current);
      localScreenTrackRef.current.stop();
      localScreenTrackRef.current = null;
    }
    if (user) {
      setScreenShareStream(user.username, null);
    }
    setIsSharingScreen(false);
    ws.send('screen_share_state', { isSharing: false, channel: activeChannel });
  }, [activeChannel, setIsSharingScreen, user, setScreenShareStream]);

  const startScreenShare = useCallback(async (sourceId: string, resolution: '720p' | '1080p' | '2k' = '1080p', fps: 15 | 30 | 60 = 30) => {
    logVoice(`startScreenShare initiated with sourceId: ${sourceId}, resolution: ${resolution}, fps: ${fps}`);
    
    let width = 1920;
    let height = 1080;
    if (resolution === '720p') {
      width = 1280;
      height = 720;
    } else if (resolution === '2k') {
      width = 2560;
      height = 1440;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: {
          mandatory: {
            chromeMediaSource: 'desktop',
            chromeMediaSourceId: sourceId,
            // Use ideal instead of exact min/max to avoid OverconstrainedError on
            // non-standard aspect ratios or windowed captures
            maxWidth: width,
            maxHeight: height,
            maxFrameRate: fps
          }
        } as any
      });

      logVoice('Screen capture stream created successfully');
      const videoTrack = stream.getVideoTracks()[0];
      if (!videoTrack) throw new Error('No video track found in screen stream');

      const room = roomRef.current;
      if (!room || room.state !== 'connected') {
        logVoice('ERROR: LiveKit room not connected, cannot publish screen share');
        videoTrack.stop();
        throw new Error('Ses kanalına bağlı değilsiniz. Önce ses kanalına katılın.');
      }

      const publication = await room.localParticipant.publishTrack(videoTrack, {
        name: 'screen',
        source: Track.Source.ScreenShare,
        videoEncoding: { maxBitrate: 8_000_000, maxFramerate: fps },
      });
      localScreenTrackRef.current = publication.track as LocalVideoTrack;

      if (user) {
        setScreenShareStream(user.username, new MediaStream([videoTrack]));
      }

      setIsSharingScreen(true);
      ws.send('screen_share_state', { isSharing: true, channel: activeChannel });

      videoTrack.onended = () => {
        logVoice('Screen sharing track ended by system/user banner');
        stopScreenShare();
      };
    } catch (err) {
      logVoice(`ERROR: Failed to start screen share: ${err}`);
    }
  }, [activeChannel, setIsSharingScreen, stopScreenShare, user, setScreenShareStream]);

  const getRemoteStream = useCallback((username: string) => {
    if (user && username === user.username) {
      if (localScreenTrackRef.current) {
        return new MediaStream([localScreenTrackRef.current.mediaStreamTrack]);
      }
      return undefined;
    }
    return remoteScreenStreamsRef.current.get(username);
  }, [user]);

  const joinVoice = useCallback(async (micDeviceId?: string) => {
    if (!activeChannel || !user) return;
    logVoice(`joinVoice initiated for channel: ${activeChannel}, user: ${user.username}`);
    try {
      logVoice('Requesting microphone access via getUserMedia...');
      const audioConstraints: MediaStreamConstraints['audio'] = micDeviceId
        ? {
            deviceId: { ideal: micDeviceId },
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
          }
        : {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
          };
      
      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({ audio: audioConstraints });
      } catch (firstErr) {
        logVoice(`Warning: Strict getUserMedia failed (${firstErr}). Trying fallback to simple constraints...`);
        try {
          stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        } catch (fallbackErr) {
          throw new Error(`Microphone access denied or no microphone found: ${fallbackErr}`);
        }
      }

      logVoice('Microphone access granted successfully!');
      localStreamRef.current = stream;

      if (muted || deafened) {
        stream.getAudioTracks().forEach((t) => (t.enabled = false));
      }

      // 1. Send WebSocket action to join room
      ws.send('voice_room_action', { action: 'join', channel: activeChannel });
      setInVoice(true);
      // Speaking detection will start after LiveKit room connects
    } catch (err) {
      logVoice(`ERROR: Failed to get microphone: ${err}`);
      alert(`Mikrofon hatası: ${err instanceof Error ? err.message : err}`);
    }
  }, [activeChannel, user, muted, deafened, setInVoice, startSpeakingDetection]);

  const leaveVoice = useCallback(() => {
    logVoice('leaveVoice called, cleaning up...');
    stopSpeakingDetection();
    
    setIsSharingScreen(false);
    cleanupAll();

    ws.send('voice_room_action', { action: 'leave', channel: activeChannel });
    setInVoice(false);
  }, [activeChannel, cleanupAll, setInVoice, stopSpeakingDetection, setIsSharingScreen]);

  const setSpeakerDeviceId = useCallback((deviceId: string | undefined) => {
    speakerDeviceIdRef.current = deviceId;
    // Apply sinkId to all active audio elements
    audioElementsRef.current.forEach((audioEl) => {
      if ((audioEl as any).setSinkId) {
        (audioEl as any).setSinkId(deviceId || '').catch((e: any) => console.warn(e));
      }
    });
  }, []);

  // Listen to the voice_room_token event from WebSocket server to start LiveKit connection
  useEffect(() => {
    if (!user) return;

    const unsubToken = ws.on<{ channel: string; token: string; url: string }>('voice_room_token', async (d) => {
      if (d.channel !== activeChannelRef.current) return;
      logVoice(`Received LiveKit token for room: ${d.channel}`);

      try {
        // Null out localStreamRef BEFORE cleanupAll so it doesn't .stop() the mic tracks
        const savedStream = localStreamRef.current;
        localStreamRef.current = null;
        cleanupAll(); // This now won't find/destroy our mic stream
        localStreamRef.current = savedStream; // Restore the live mic stream

        const room = new Room({
          adaptiveStream: true,
          dynacast: true,
        });
        roomRef.current = room;

        room.on(RoomEvent.TrackSubscribed, (track: RemoteTrack, publication: RemoteTrackPublication, participant) => {
          logVoice(`LiveKit track subscribed: ${track.kind} from ${participant.identity}`);
          
          if (track.kind === Track.Kind.Audio) {
            // Check if audio element already exists
            let audioEl = audioElementsRef.current.get(participant.identity);
            if (!audioEl) {
              audioEl = document.createElement('audio');
              audioEl.autoplay = true;
              audioEl.style.display = 'none';
              document.body.appendChild(audioEl);
              audioElementsRef.current.set(participant.identity, audioEl);
            }
            
            track.attach(audioEl);
            audioEl.volume = 1.0;
            audioEl.muted = useStore.getState().deafened;
            
            if (speakerDeviceIdRef.current && (audioEl as any).setSinkId) {
              (audioEl as any).setSinkId(speakerDeviceIdRef.current).catch((err: any) => {
                logVoice(`ERROR: Failed to set sink ID for ${participant.identity}: ${err}`);
              });
            }
          } else if (track.kind === Track.Kind.Video) {
            logVoice(`LiveKit screen share track subscribed from ${participant.identity}, source=${publication.source}`);
            const remoteVideoTrack = track as RemoteVideoTrack;
            const ms = new MediaStream([remoteVideoTrack.mediaStreamTrack]);
            remoteScreenStreamsRef.current.set(participant.identity, ms);
            setScreenShareStream(participant.identity, ms);
          }
        });

        room.on(RoomEvent.TrackUnsubscribed, (track, publication, participant) => {
          logVoice(`LiveKit track unsubscribed: ${track.kind} from ${participant.identity}`);
          if (track.kind === Track.Kind.Audio) {
            cleanupParticipantAudio(participant.identity);
          } else if (track.kind === Track.Kind.Video) {
            remoteScreenStreamsRef.current.delete(participant.identity);
            setScreenShareStream(participant.identity, null);
          }
        });

        room.on(RoomEvent.ParticipantDisconnected, (participant) => {
          cleanupParticipantAudio(participant.identity);
          remoteScreenStreamsRef.current.delete(participant.identity);
          setScreenShareStream(participant.identity, null);
        });

        // Connect to the room (force secure signaling when app is on HTTPS)
        const safeLiveKitUrl = normalizeLiveKitUrl(d.url);
        await room.connect(safeLiveKitUrl, d.token);
        logVoice('LiveKit room connection established successfully!');

        // Publish local mic track if we have one
        if (localStreamRef.current) {
          const audioTrack = localStreamRef.current.getAudioTracks()[0];
          if (audioTrack) {
            await room.localParticipant.publishTrack(audioTrack, {
              name: 'microphone',
            });
            logVoice('Local audio track published to LiveKit');
          } else {
            logVoice('WARNING: No audio track found in local stream');
          }
        } else {
          logVoice('WARNING: localStreamRef is null, cannot publish mic track');
        }

        // Start speaking detection AFTER room connection is established
        // This ensures AudioContext uses the live mic stream
        stopSpeakingDetection();
        setTimeout(() => startSpeakingDetection(), 200);
      } catch (err) {
        logVoice(`ERROR: Failed to connect to LiveKit room: ${err}`);
      }
    });

    return () => {
      unsubToken();
    };
  }, [user, cleanupAll, cleanupParticipantAudio, startSpeakingDetection, stopSpeakingDetection]);

  // Handle deafened status changes dynamically
  useEffect(() => {
    audioElementsRef.current.forEach((audioEl) => {
      audioEl.muted = deafened;
    });
  }, [deafened]);

  // Cleanup on unmount – fully leave voice
  useEffect(() => {
    return () => {
      if (speakingIntervalRef.current) {
        clearInterval(speakingIntervalRef.current);
        speakingIntervalRef.current = null;
      }
      if (joinTimeoutRef.current) {
        clearTimeout(joinTimeoutRef.current);
        joinTimeoutRef.current = null;
      }
      if (audioContextRef.current) {
        audioContextRef.current.close().catch(() => {});
        audioContextRef.current = null;
      }
      isSpeakingRef.current = false;
      cleanupAll();
      ws.send('voice_room_action', { action: 'leave', channel: activeChannelRef.current });
      setInVoice(false);
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cleanupAll]);

  return { joinVoice, leaveVoice, startScreenShare, stopScreenShare, getRemoteStream, setSpeakerDeviceId };
}
