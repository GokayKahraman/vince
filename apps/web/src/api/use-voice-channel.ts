import { useCallback, useEffect, useRef, useState } from 'react';
import { useSocketStore } from '@/store/use-socket-store';

export interface VoiceParticipant {
  userId: string;
  username: string;
  stream?: MediaStream;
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
  const [error, setError] = useState<string | null>(null);
  const [isJoining, setIsJoining] = useState(false);

  const localStreamRef = useRef<MediaStream | null>(null);
  const peersRef = useRef<Map<string, RTCPeerConnection>>(new Map());
  const pendingCandidatesRef = useRef<Map<string, RTCIceCandidateInit[]>>(new Map());

  const createPeerConnection = useCallback(
    (userId: string, channelId: string) => {
      const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });
      const localStream = localStreamRef.current;
      if (localStream) {
        localStream.getTracks().forEach((track) => pc.addTrack(track, localStream));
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
        setParticipants((prev) =>
          prev.map((p) =>
            p.userId === userId ? { ...p, stream } : p
          )
        );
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
      joinChannel(channelId);
      socket.emit('voice:join', { channelId });
      setIsJoined(true);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Mikrofon erişimi alınamadı.'
      );
    } finally {
      setIsJoining(false);
    }
  }, [channelId, myUserId, socket, joinChannel]);

  const leave = useCallback(() => {
    if (!channelId || !socket?.connected) return;
    localStreamRef.current?.getTracks().forEach((t) => t.stop());
    localStreamRef.current = null;
    peersRef.current.forEach((pc) => pc.close());
    peersRef.current.clear();
    pendingCandidatesRef.current.clear();
    socket.emit('voice:leave', { channelId });
    leaveChannel(channelId);
    setParticipants([]);
    setIsJoined(false);
    setError(null);
  }, [channelId, socket, leaveChannel]);

  const toggleMute = useCallback(() => {
    if (!localStreamRef.current) return;
    localStreamRef.current.getAudioTracks().forEach((t) => {
      t.enabled = isMuted;
    });
    setIsMuted((m) => !m);
  }, [isMuted]);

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
      const pc = createPeerConnection(payload.userId, channelId);
      peersRef.current.set(payload.userId, pc);
      pc.createOffer()
        .then((offer) => pc.setLocalDescription(offer))
        .then(() => {
          socket.emit('voice:signal', {
            channelId,
            toUserId: payload.userId,
            signal: { type: 'offer', sdp: pc.localDescription?.sdp },
          });
        })
        .catch((err) => console.error('offer to new user', err));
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
      signal: { type: string; sdp?: RTCSessionDescriptionInit; candidate?: RTCIceCandidateInit };
    }) => {
      if (payload.channelId !== channelId || payload.fromUserId === myUserId) return;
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
    isJoining,
    error,
    join,
    leave,
    toggleMute,
  };
}
