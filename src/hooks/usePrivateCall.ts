import { useRef, useCallback, useEffect } from 'react';
import ws from '../ws';
import { useStore } from '../store';

const ICE_SERVERS = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ],
};

export function usePrivateCall() {
  const user = useStore((s) => s.user);
  const setIncomingCall = useStore((s) => s.setIncomingCall);
  const setActiveCall = useStore((s) => s.setActiveCall);

  const pcRef = useRef<RTCPeerConnection | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const remoteAudioRef = useRef<HTMLAudioElement | null>(null);
  const callPartnerRef = useRef<string | null>(null);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const outgoingRingtoneRef = useRef<HTMLAudioElement | null>(null);

  const cleanup = useCallback(() => {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
    if (pcRef.current) {
      pcRef.current.close();
      pcRef.current = null;
    }
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((t) => t.stop());
      localStreamRef.current = null;
    }
    if (remoteAudioRef.current) {
      remoteAudioRef.current.srcObject = null;
      try { document.body.removeChild(remoteAudioRef.current); } catch (_) {}
      remoteAudioRef.current = null;
    }
    if (outgoingRingtoneRef.current) {
      outgoingRingtoneRef.current.pause();
      outgoingRingtoneRef.current = null;
    }
    callPartnerRef.current = null;
  }, []);

  const createPC = useCallback((partner: string): RTCPeerConnection => {
    // Önceki bağlantı varsa kapat
    if (pcRef.current) {
      pcRef.current.close();
      pcRef.current = null;
    }
    const pc = new RTCPeerConnection(ICE_SERVERS);
    pcRef.current = pc;

    pc.onicecandidate = (event) => {
      if (event.candidate) {
        ws.send('call_signal_ice', {
          to: partner,
          candidate: event.candidate.toJSON(),
        });
      }
    };

    pc.ontrack = (event) => {
      if (!remoteAudioRef.current) {
        remoteAudioRef.current = new Audio();
        remoteAudioRef.current.autoplay = true;
        remoteAudioRef.current.style.display = 'none';
        document.body.appendChild(remoteAudioRef.current);
      }
      remoteAudioRef.current.srcObject = event.streams[0];
      remoteAudioRef.current.play().catch(() => {});
    };

    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'failed' || pc.connectionState === 'disconnected') {
        endCall();
      }
    };

    return pc;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const getMic = useCallback(async (): Promise<MediaStream> => {
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
      },
    });
    localStreamRef.current = stream;
    return stream;
  }, []);

  // Start an outgoing call — only sends the request, waits for accept
  const startCall = useCallback(async (partner: string) => {
    if (pcRef.current || !user) return;
    callPartnerRef.current = partner;
    ws.send('call_request', { to: partner });

    const audio = new Audio('/dıııd.mp3');
    audio.loop = true;
    audio.volume = 0.6;
    audio.play().catch(() => {});
    outgoingRingtoneRef.current = audio;

    // Auto-cancel after 30s if not answered
    timeoutRef.current = setTimeout(() => {
      cleanup();
      useStore.getState().setActiveCall(null);
    }, 30000);
  }, [user, cleanup]);

  // Called when remote accepts — we create WebRTC offer
  const onCallAccepted = useCallback(async (partner: string) => {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
    if (outgoingRingtoneRef.current) {
      outgoingRingtoneRef.current.pause();
      outgoingRingtoneRef.current = null;
    }
    callPartnerRef.current = partner;
    const stream = await getMic();
    const pc = createPC(partner);
    stream.getTracks().forEach((t) => pc.addTransceiver(t, { direction: 'sendrecv' }));

    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);
    ws.send('call_signal_offer', { to: partner, sdp: offer.sdp });

    useStore.getState().setActiveCall({ with: partner, startTime: Date.now() });
  }, [getMic, createPC]);

  // Accept an incoming call
  const acceptCall = useCallback(async (from: string) => {
    // Zaten aktif bir görüşme varsa ikinci kez oluşturma
    if (pcRef.current) return;
    setIncomingCall(null);
    callPartnerRef.current = from;
    ws.send('call_accept', { to: from });

    const stream = await getMic();
    const pc = createPC(from);
    stream.getTracks().forEach((t) => pc.addTransceiver(t, { direction: 'sendrecv' }));

    useStore.getState().setActiveCall({ with: from, startTime: Date.now() });
  }, [getMic, createPC, setIncomingCall]);

  // Decline incoming call
  const declineCall = useCallback((from: string) => {
    setIncomingCall(null);
    ws.send('call_decline', { to: from });
  }, [setIncomingCall]);

  // End active call
  const endCall = useCallback(() => {
    const partner = callPartnerRef.current || useStore.getState().activeCall?.with;
    if (partner) {
      ws.send('call_end', { to: partner });
    }
    useStore.getState().setActiveCall(null);
    useStore.getState().setIncomingCall(null);
    cleanup();
  }, [cleanup]);

  // Toggle microphone mute — returns new isMuted state
  const toggleMute = useCallback((): boolean => {
    if (localStreamRef.current) {
      const track = localStreamRef.current.getAudioTracks()[0];
      if (track) {
        track.enabled = !track.enabled;
        return !track.enabled; // true = muted
      }
    }
    return false;
  }, []);

  // Global WS listeners
  useEffect(() => {
    if (!user) return;

    const unsubRequest = ws.on<{ from: string }>('call_request', (d) => {
      useStore.getState().setIncomingCall({ from: d.from });
      timeoutRef.current = setTimeout(() => {
        useStore.getState().setIncomingCall(null);
      }, 30000);
    });

    const unsubAccept = ws.on<{ from: string }>('call_accept', (d) => {
      onCallAccepted(d.from);
    });

    const unsubDecline = ws.on<{ from: string }>('call_decline', () => {
      cleanup();
      useStore.getState().setActiveCall(null);
    });

    const unsubEnd = ws.on<{ from: string }>('call_end', () => {
      cleanup();
      useStore.getState().setActiveCall(null);
    });

    const unsubOffer = ws.on<{ from: string; sdp: string }>('call_signal_offer', async (d) => {
      const pc = pcRef.current;
      if (!pc) return;
      await pc.setRemoteDescription(new RTCSessionDescription({ type: 'offer', sdp: d.sdp }));
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      ws.send('call_signal_answer', { to: d.from, sdp: answer.sdp });
    });

    const unsubAnswer = ws.on<{ from: string; sdp: string }>('call_signal_answer', async (d) => {
      const pc = pcRef.current;
      if (!pc) return;
      await pc.setRemoteDescription(new RTCSessionDescription({ type: 'answer', sdp: d.sdp }));
    });

    const unsubIce = ws.on<{ from: string; candidate: RTCIceCandidateInit }>('call_signal_ice', async (d) => {
      const pc = pcRef.current;
      if (!pc) return;
      try {
        await pc.addIceCandidate(new RTCIceCandidate(d.candidate));
      } catch (e) {
        console.warn('ICE candidate error', e);
      }
    });

    return () => {
      unsubRequest();
      unsubAccept();
      unsubDecline();
      unsubEnd();
      unsubOffer();
      unsubAnswer();
      unsubIce();
    };
  }, [user, onCallAccepted, cleanup]);

  return { startCall, acceptCall, declineCall, endCall, toggleMute };
}
