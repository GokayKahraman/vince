import { useCallback, useEffect, useRef, useState } from 'react';
import { useSocketStore } from '@/store/use-socket-store';

export interface VoiceParticipant {
  userId: string;
  username: string;
  stream?: MediaStream;
  videoStream?: MediaStream;
  cameraStream?: MediaStream;
}

const ICE_SERVERS: RTCIceServer[] = [
  { urls: 'stun:stun.l.google.com:19302' },
];

export function useVoiceChannel(channelId: string | undefined, myUserId: string | undefined) {
  const socket = useSocketStore((s) => s.socket);
  const joinChannel = useSocketStore((s) => s.joinChannel);
  const leaveChannel = useSocketStore((s) => s.leaveChannel);

  const [participants, setParticipants] = useState<VoiceParticipant[]>([]);
  const [isJoined, setIsJoined] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [isDeafened, setIsDeafened] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isJoining, setIsJoining] = useState(false);

  const localStreamRef = useRef<MediaStream | null>(null);
  const cameraStreamRef = useRef<MediaStream | null>(null);
  const cameraSendersRef = useRef<Map<string, RTCRtpSender[]>>(new Map());
  const remoteCameraStreamIdsRef = useRef<Map<string, string>>(new Map());
  const peersRef = useRef<Map<string, RTCPeerConnection>>(new Map());
  const pendingCandidatesRef = useRef<Map<string, RTCIceCandidateInit[]>>(new Map());
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const speakingIntervalRef = useRef<number | null>(null);
  const isSpeakingRef = useRef(false);

  const emitVoiceStatus = useCallback(
    (next: { isMuted?: boolean; isDeafened?: boolean; isSpeaking?: boolean; isCameraOn?: boolean }) => {
      if (!channelId || !socket?.connected) return;
      socket.emit('voice:status', { channelId, ...next });
    },
    [channelId, socket]
  );

  const createPeerConnection = useCallback(
    (userId: string, channelId: string) => {
      const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });
      const localStream = localStreamRef.current;
      if (localStream) {
        localStream.getTracks().forEach((track) => pc.addTrack(track, localStream));
      }

      const cameraStream = cameraStreamRef.current;
      if (cameraStream) {
        const senders: RTCRtpSender[] = [];
        cameraStream.getTracks().forEach((track) => {
          senders.push(pc.addTrack(track, cameraStream));
        });
        cameraSendersRef.current.set(userId, senders);
        if (socket?.connected) {
          socket.emit('voice:signal', {
            channelId,
            toUserId: userId,
            signal: { type: 'camera-info', streamId: cameraStream.id },
          });
        }
      }

      pc.onicecandidate = (e) => {
        if (e.candidate && socket?.connected) {
          socket.emit('voice:signal', {
            channelId,
            toUserId: userId,
            signal: { type: 'candidate', candidate: e.candidate },
          });
        }
      };

      pc.ontrack = (e) => {
        const stream = e.streams[0];
        if (!stream) return;
        if (e.track.kind === 'video') {
          const isCamera = remoteCameraStreamIdsRef.current.get(userId) === stream.id;
          setParticipants((prev) =>
            prev.map((p) =>
              p.userId === userId
                ? isCamera
                  ? { ...p, cameraStream: stream }
                  : { ...p, videoStream: stream }
                : p
            )
          );
        } else {
          setParticipants((prev) =>
            prev.map((p) => (p.userId === userId ? { ...p, stream } : p))
          );
        }
      };

      pc.oniceconnectionstatechange = () => {
        if (pc.iceConnectionState === 'failed' || pc.iceConnectionState === 'disconnected') {
          pc.close();
          peersRef.current.delete(userId);
        }
      };

      return pc;
    },
    [socket]
  );

  const join = useCallback(async () => {
    if (!channelId || !myUserId || !socket?.connected) {
      setError('Bağlantı hazır değil.');
      return;
    }
    setError(null);
    setIsJoining(true);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      localStreamRef.current = stream;
      setIsMuted(false);
      setIsDeafened(false);
      isSpeakingRef.current = false;
      joinChannel(channelId);
      socket.emit('voice:join', { channelId });
      setIsJoined(true);
      emitVoiceStatus({ isMuted: false, isDeafened: false, isSpeaking: false });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Mikrofon erişimi alınamadı.'
      );
    } finally {
      setIsJoining(false);
    }
  }, [channelId, myUserId, socket, joinChannel, emitVoiceStatus]);

  const leave = useCallback(() => {
    if (!channelId || !socket?.connected) {
      return;
    }
    localStreamRef.current?.getTracks().forEach((t) => t.stop());
    localStreamRef.current = null;
    cameraStreamRef.current?.getTracks().forEach((t) => t.stop());
    cameraStreamRef.current = null;
    cameraSendersRef.current.clear();
    remoteCameraStreamIdsRef.current.clear();
    peersRef.current.forEach((pc) => pc.close());
    peersRef.current.clear();
    pendingCandidatesRef.current.clear();
    socket.emit('voice:leave', { channelId });
    leaveChannel(channelId);
    setParticipants([]);
    setIsJoined(false);
    setIsMuted(false);
    setIsDeafened(false);
    isSpeakingRef.current = false;
    emitVoiceStatus({ isSpeaking: false, isMuted: false, isDeafened: false, isCameraOn: false });
    setError(null);
  }, [channelId, socket, leaveChannel, emitVoiceStatus]);

  const toggleMute = useCallback(() => {
    if (!localStreamRef.current) return;
    setIsMuted((prevMuted) => {
      const nextMuted = !prevMuted;
      localStreamRef.current?.getAudioTracks().forEach((t) => {
        t.enabled = !nextMuted;
      });
      if (nextMuted && isSpeakingRef.current) {
        isSpeakingRef.current = false;
        emitVoiceStatus({ isSpeaking: false });
      }
      if (!nextMuted && isDeafened) {
        setIsDeafened(false);
        emitVoiceStatus({ isMuted: false, isDeafened: false });
      } else {
        emitVoiceStatus({ isMuted: nextMuted });
      }
      return nextMuted;
    });
  }, [emitVoiceStatus, isDeafened]);

  const toggleDeafen = useCallback(() => {
    setIsDeafened((prev) => {
      const next = !prev;
      if (next) {
        localStreamRef.current?.getAudioTracks().forEach((t) => {
          t.enabled = false;
        });
        setIsMuted(true);
        if (isSpeakingRef.current) {
          isSpeakingRef.current = false;
        }
        emitVoiceStatus({ isDeafened: true, isMuted: true, isSpeaking: false });
        return true;
      }
      emitVoiceStatus({ isDeafened: false });
      return false;
    });
  }, [emitVoiceStatus]);

  const startCamera = useCallback(
    async (stream: MediaStream) => {
      if (!channelId || !socket?.connected) return;
      cameraStreamRef.current = stream;

      for (const [peerId, pc] of peersRef.current.entries()) {
        socket.emit('voice:signal', {
          channelId,
          toUserId: peerId,
          signal: { type: 'camera-info', streamId: stream.id },
        });

        const senders: RTCRtpSender[] = [];
        for (const track of stream.getTracks()) {
          senders.push(pc.addTrack(track, stream));
        }
        cameraSendersRef.current.set(peerId, senders);

        try {
          const offer = await pc.createOffer();
          await pc.setLocalDescription(offer);
          socket.emit('voice:signal', {
            channelId,
            toUserId: peerId,
            signal: { type: 'offer', sdp: offer.sdp },
          });
        } catch (err) {
          console.error('Camera renegotiation error for peer', peerId, err);
        }
      }

      emitVoiceStatus({ isCameraOn: true });
    },
    [channelId, socket, emitVoiceStatus],
  );

  const stopCamera = useCallback(() => {
    cameraStreamRef.current?.getTracks().forEach((t) => t.stop());
    cameraStreamRef.current = null;

    for (const [peerId, senders] of cameraSendersRef.current.entries()) {
      const pc = peersRef.current.get(peerId);
      if (pc) {
        senders.forEach((sender) => {
          try { pc.removeTrack(sender); } catch { /* peer may be closed */ }
        });
      }
    }
    cameraSendersRef.current.clear();

    if (channelId && socket?.connected) {
      emitVoiceStatus({ isCameraOn: false });
    }
  }, [channelId, socket, emitVoiceStatus]);

  useEffect(() => {
    if (!isJoined || !channelId || isMuted || isDeafened) {
      if (isSpeakingRef.current) {
        isSpeakingRef.current = false;
        emitVoiceStatus({ isSpeaking: false });
      }
      if (speakingIntervalRef.current) {
        window.clearInterval(speakingIntervalRef.current);
        speakingIntervalRef.current = null;
      }
      analyserRef.current?.disconnect();
      analyserRef.current = null;
      audioContextRef.current?.close().catch(() => {});
      audioContextRef.current = null;
      return;
    }

    const stream = localStreamRef.current;
    if (!stream) return;
    const track = stream.getAudioTracks()[0];
    if (!track) return;

    const audioContext = new AudioContext();
    const source = audioContext.createMediaStreamSource(new MediaStream([track]));
    const analyser = audioContext.createAnalyser();
    analyser.fftSize = 1024;
    source.connect(analyser);
    const data = new Uint8Array(analyser.frequencyBinCount);

    audioContextRef.current = audioContext;
    analyserRef.current = analyser;

    speakingIntervalRef.current = window.setInterval(() => {
      analyser.getByteTimeDomainData(data);
      let sum = 0;
      for (let i = 0; i < data.length; i += 1) {
        const centered = (data[i] - 128) / 128;
        sum += centered * centered;
      }
      const rms = Math.sqrt(sum / data.length);
      const nowSpeaking = rms > 0.03;
      if (nowSpeaking !== isSpeakingRef.current) {
        isSpeakingRef.current = nowSpeaking;
        emitVoiceStatus({ isSpeaking: nowSpeaking });
      }
    }, 200);

    return () => {
      if (speakingIntervalRef.current) {
        window.clearInterval(speakingIntervalRef.current);
        speakingIntervalRef.current = null;
      }
      analyser.disconnect();
      source.disconnect();
      audioContext.close().catch(() => {});
      analyserRef.current = null;
      audioContextRef.current = null;
    };
  }, [isJoined, channelId, isMuted, isDeafened, emitVoiceStatus]);

  useEffect(() => {
    if (!socket || !channelId || !myUserId) return;

    const onVoiceMembers = (payload: {
      channelId: string;
      members: { userId: string; username: string }[];
    }) => {
      if (payload.channelId !== channelId) return;
      const others = payload.members.filter((m) => m.userId !== myUserId);
      setParticipants(
        others.map((m) => ({ userId: m.userId, username: m.username }))
      );
      others.forEach(async (m) => {
        if (peersRef.current.has(m.userId)) return;
        const pc = createPeerConnection(m.userId, channelId);
        peersRef.current.set(m.userId, pc);
        try {
          const offer = await pc.createOffer();
          await pc.setLocalDescription(offer);
          socket.emit('voice:signal', {
            channelId,
            toUserId: m.userId,
            signal: { type: 'offer', sdp: offer.sdp },
          });
        } catch (err) {
          console.error('createOffer error', err);
        }
      });
    };

    const onVoiceJoined = (payload: {
      channelId: string;
      userId: string;
      username: string;
    }) => {
      if (payload.channelId !== channelId || payload.userId === myUserId) return;
      setParticipants((prev) => {
        const existing = prev.find((p) => p.userId === payload.userId);
        if (existing)
          return prev.map((p) =>
            p.userId === payload.userId
              ? { ...p, username: payload.username }
              : p
          );
        return [...prev, { userId: payload.userId, username: payload.username }];
      });
      // Existing members should not create a second offer here.
      // The joiner already handles offers via voice:members flow.
    };

    const onVoiceLeft = (payload: { channelId: string; userId: string }) => {
      if (payload.channelId !== channelId) return;
      const pc = peersRef.current.get(payload.userId);
      if (pc) {
        pc.close();
        peersRef.current.delete(payload.userId);
      }
      pendingCandidatesRef.current.delete(payload.userId);
      setParticipants((prev) => prev.filter((p) => p.userId !== payload.userId));
    };

    const onVoiceSignal = async (payload: {
      channelId: string;
      fromUserId: string;
      signal: { type: string; sdp?: string; candidate?: RTCIceCandidateInit; streamId?: string };
    }) => {
      if (payload.channelId !== channelId || payload.fromUserId === myUserId) return;

      if (payload.signal.type === 'camera-info' && payload.signal.streamId) {
        remoteCameraStreamIdsRef.current.set(payload.fromUserId, payload.signal.streamId);
        return;
      }

      let pc = peersRef.current.get(payload.fromUserId);
      if (!pc && payload.signal.type === 'offer') {
        pc = createPeerConnection(payload.fromUserId, channelId);
        peersRef.current.set(payload.fromUserId, pc);
        setParticipants((prev) => {
          if (prev.some((p) => p.userId === payload.fromUserId)) return prev;
          return [...prev, { userId: payload.fromUserId, username: '...' }];
        });
      }
      if (!pc) return;

      if (payload.signal.type === 'offer' && payload.signal.sdp) {
        await pc.setRemoteDescription(
          new RTCSessionDescription({ type: 'offer', sdp: payload.signal.sdp })
        );
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        socket.emit('voice:signal', {
          channelId,
          toUserId: payload.fromUserId,
          signal: { type: 'answer', sdp: answer.sdp },
        });
        const pending = pendingCandidatesRef.current.get(payload.fromUserId);
        if (pending?.length) {
          for (const c of pending) {
            await pc.addIceCandidate(new RTCIceCandidate(c));
          }
          pendingCandidatesRef.current.delete(payload.fromUserId);
        }
      } else if (payload.signal.type === 'answer' && payload.signal.sdp) {
        await pc.setRemoteDescription(
          new RTCSessionDescription({ type: 'answer', sdp: payload.signal.sdp })
        );
        const pending = pendingCandidatesRef.current.get(payload.fromUserId);
        if (pending?.length) {
          for (const c of pending) {
            await pc.addIceCandidate(new RTCIceCandidate(c));
          }
          pendingCandidatesRef.current.delete(payload.fromUserId);
        }
      } else if (payload.signal.type === 'candidate' && payload.signal.candidate) {
        if (pc.remoteDescription) {
          await pc.addIceCandidate(new RTCIceCandidate(payload.signal.candidate));
        } else {
          const pending = pendingCandidatesRef.current.get(payload.fromUserId) ?? [];
          pending.push(payload.signal.candidate);
          pendingCandidatesRef.current.set(payload.fromUserId, pending);
        }
      }
    };

    socket.on('voice:members', onVoiceMembers);
    socket.on('voice:joined', onVoiceJoined);
    socket.on('voice:left', onVoiceLeft);
    socket.on('voice:signal', onVoiceSignal);

    return () => {
      socket.off('voice:members', onVoiceMembers);
      socket.off('voice:joined', onVoiceJoined);
      socket.off('voice:left', onVoiceLeft);
      socket.off('voice:signal', onVoiceSignal);
    };
  }, [socket, channelId, myUserId, createPeerConnection]);

  useEffect(() => {
    return () => {
      leave();
    };
  }, [channelId]);

  return {
    participants,
    isJoined,
    isMuted,
    isDeafened,
    isJoining,
    error,
    join,
    leave,
    toggleMute,
    toggleDeafen,
    startCamera,
    stopCamera,
    peersRef,
    localStreamRef,
    cameraStreamRef,
  };
}
