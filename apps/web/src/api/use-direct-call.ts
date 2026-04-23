import { useCallback, useEffect, useRef, useState } from 'react';
import { useSocketStore } from '@/store/use-socket-store';

type CallMode = 'audio' | 'video';

interface IncomingCall {
  callId: string;
  conversationId: string;
  fromUserId: string;
  mode: CallMode;
}

interface ActiveCall {
  callId: string;
  conversationId: string;
  peerUserId: string;
  mode: CallMode;
}

const ICE_SERVERS: RTCIceServer[] = [{ urls: 'stun:stun.l.google.com:19302' }];

export function useDirectCall(conversationId: string | undefined, peerUserId: string | undefined) {
  const socket = useSocketStore((s) => s.socket);

  const [incomingCall, setIncomingCall] = useState<IncomingCall | null>(null);
  const [activeCall, setActiveCall] = useState<ActiveCall | null>(null);
  const [ringingCallId, setRingingCallId] = useState<string | null>(null);
  const [statusText, setStatusText] = useState<string | null>(null);

  const localStreamRef = useRef<MediaStream | null>(null);
  const remoteStreamRef = useRef<MediaStream | null>(null);
  const pcRef = useRef<RTCPeerConnection | null>(null);

  const cleanupPeer = useCallback(() => {
    pcRef.current?.close();
    pcRef.current = null;
    remoteStreamRef.current = null;
  }, []);

  const stopLocal = useCallback(() => {
    localStreamRef.current?.getTracks().forEach((t) => t.stop());
    localStreamRef.current = null;
  }, []);

  const createPeer = useCallback(
    (callId: string, toUserId: string) => {
      const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });
      const remote = new MediaStream();
      remoteStreamRef.current = remote;

      pc.ontrack = (event) => {
        event.streams[0]?.getTracks().forEach((track) => remote.addTrack(track));
      };
      pc.onicecandidate = (event) => {
        if (!event.candidate || !socket?.connected) return;
        socket.emit('call:signal', {
          callId,
          toUserId,
          signal: { type: 'candidate', candidate: event.candidate },
        });
      };
      pcRef.current = pc;
      return pc;
    },
    [socket],
  );

  const addLocalTracks = useCallback(() => {
    const pc = pcRef.current;
    const stream = localStreamRef.current;
    if (!pc || !stream) return;
    stream.getTracks().forEach((track) => pc.addTrack(track, stream));
  }, []);

  const startCall = useCallback(
    async (mode: CallMode) => {
      if (!socket?.connected || !conversationId || !peerUserId) return;
      setStatusText(mode === 'video' ? 'Goruntulu arama baslatiliyor...' : 'Sesli arama baslatiliyor...');
      try {
        localStreamRef.current = await navigator.mediaDevices.getUserMedia({
          audio: true,
          video: mode === 'video',
        });
      } catch (err) {
        setStatusText(err instanceof Error ? err.message : 'Mikrofon/kamera erisimi alinamadi');
        return;
      }
      socket.emit('call:invite', { conversationId, toUserId: peerUserId, mode });
    },
    [conversationId, peerUserId, socket],
  );

  const acceptIncoming = useCallback(async () => {
    if (!socket?.connected || !incomingCall) return;
    try {
      localStreamRef.current = await navigator.mediaDevices.getUserMedia({
        audio: true,
        video: incomingCall.mode === 'video',
      });
      setActiveCall({
        callId: incomingCall.callId,
        conversationId: incomingCall.conversationId,
        peerUserId: incomingCall.fromUserId,
        mode: incomingCall.mode,
      });
      setStatusText('Arama baglandi');
      socket.emit('call:accept', { callId: incomingCall.callId });
      setIncomingCall(null);
    } catch (err) {
      setStatusText(err instanceof Error ? err.message : 'Arama kabul edilemedi');
    }
  }, [incomingCall, socket]);

  const rejectIncoming = useCallback(() => {
    if (!socket?.connected || !incomingCall) return;
    socket.emit('call:reject', { callId: incomingCall.callId });
    setIncomingCall(null);
  }, [incomingCall, socket]);

  const endCall = useCallback(() => {
    if (!socket?.connected) return;
    const callId = activeCall?.callId ?? ringingCallId ?? incomingCall?.callId;
    if (callId) {
      socket.emit('call:end', { callId, reason: 'ended' });
    }
    setStatusText('Arama sonlandi');
    setRingingCallId(null);
    setIncomingCall(null);
    setActiveCall(null);
    cleanupPeer();
    stopLocal();
  }, [activeCall?.callId, cleanupPeer, incomingCall?.callId, ringingCallId, socket, stopLocal]);

  useEffect(() => {
    if (!socket) return;

    const onIncoming = (payload: IncomingCall) => {
      if (conversationId && payload.conversationId !== conversationId) return;
      setIncomingCall(payload);
      setStatusText('Gelen arama');
    };
    const onRinging = (payload: { callId: string }) => {
      setRingingCallId(payload.callId);
      setStatusText('Karsi taraf cagliyor...');
    };
    const onAccepted = async (payload: {
      callId: string;
      conversationId: string;
      byUserId: string;
      mode: CallMode;
    }) => {
      if (conversationId && payload.conversationId !== conversationId) return;
      const remoteUserId = peerUserId ?? payload.byUserId;
      setActiveCall({
        callId: payload.callId,
        conversationId: payload.conversationId,
        peerUserId: remoteUserId,
        mode: payload.mode,
      });
      setRingingCallId(null);
      setStatusText('Arama baglandi');

      const pc = createPeer(payload.callId, remoteUserId);
      addLocalTracks();
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      socket.emit('call:signal', {
        callId: payload.callId,
        toUserId: remoteUserId,
        signal: { type: 'offer', sdp: offer.sdp },
      });
    };
    const onRejected = () => {
      setRingingCallId(null);
      setStatusText('Arama reddedildi');
      cleanupPeer();
      stopLocal();
    };
    const onEnded = () => {
      setRingingCallId(null);
      setIncomingCall(null);
      setActiveCall(null);
      setStatusText('Arama sonlandi');
      cleanupPeer();
      stopLocal();
    };
    const onSignal = async (payload: {
      callId: string;
      fromUserId: string;
      signal: { type: string; sdp?: string; candidate?: RTCIceCandidateInit };
    }) => {
      if (!activeCall || payload.callId !== activeCall.callId) return;
      let pc = pcRef.current;
      if (!pc) {
        pc = createPeer(activeCall.callId, payload.fromUserId);
        addLocalTracks();
      }
      if (payload.signal.type === 'offer' && payload.signal.sdp) {
        await pc.setRemoteDescription(new RTCSessionDescription({ type: 'offer', sdp: payload.signal.sdp }));
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        socket.emit('call:signal', {
          callId: activeCall.callId,
          toUserId: payload.fromUserId,
          signal: { type: 'answer', sdp: answer.sdp },
        });
      } else if (payload.signal.type === 'answer' && payload.signal.sdp) {
        await pc.setRemoteDescription(new RTCSessionDescription({ type: 'answer', sdp: payload.signal.sdp }));
      } else if (payload.signal.type === 'candidate' && payload.signal.candidate) {
        await pc.addIceCandidate(new RTCIceCandidate(payload.signal.candidate));
      }
    };

    socket.on('call:incoming', onIncoming);
    socket.on('call:ringing', onRinging);
    socket.on('call:accepted', onAccepted);
    socket.on('call:rejected', onRejected);
    socket.on('call:ended', onEnded);
    socket.on('call:signal', onSignal);

    return () => {
      socket.off('call:incoming', onIncoming);
      socket.off('call:ringing', onRinging);
      socket.off('call:accepted', onAccepted);
      socket.off('call:rejected', onRejected);
      socket.off('call:ended', onEnded);
      socket.off('call:signal', onSignal);
    };
  }, [activeCall, addLocalTracks, cleanupPeer, conversationId, createPeer, peerUserId, socket, stopLocal]);

  useEffect(() => {
    return () => {
      cleanupPeer();
      stopLocal();
    };
  }, [cleanupPeer, stopLocal]);

  return {
    incomingCall,
    activeCall,
    ringingCallId,
    statusText,
    localStreamRef,
    remoteStreamRef,
    startCall,
    acceptIncoming,
    rejectIncoming,
    endCall,
  };
}
