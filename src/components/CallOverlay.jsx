import React, { useEffect, useRef, useState } from 'react';
import { Phone, PhoneOff, Video, VideoOff, Mic, MicOff, MonitorUp } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../api';

const DEFAULT_ICE = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' }
  ]
};

export default function CallOverlay({ callState, setCallState }) {
  const { user, socket } = useAuth();
  const [muted, setMuted] = useState(false);
  const [camOff, setCamOff] = useState(false);
  const [sharingScreen, setSharingScreen] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [mediaWarning, setMediaWarning] = useState('');
  const iceConfigRef = useRef(DEFAULT_ICE);
  const iceLoadedRef = useRef(false);

  const ensureIceServers = async () => {
    if (iceLoadedRef.current) return iceConfigRef.current;
    try {
      const d = await apiRequest('/api/analytics/ice-servers');
      if (Array.isArray(d.iceServers) && d.iceServers.length > 0) {
        iceConfigRef.current = { iceServers: d.iceServers };
      }
      iceLoadedRef.current = true;
    } catch {}
    return iceConfigRef.current;
  };

  useEffect(() => {
    ensureIceServers();
  }, []);

  const pcRef = useRef(null);
  const localStreamRef = useRef(null);
  const remoteStreamRef = useRef(null);
  const localVideoRef = useRef(null);
  const remoteVideoRef = useRef(null);
  const remoteAudioRef = useRef(null);
  const pendingCandidates = useRef([]);

  const cleanup = () => {
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((t) => t.stop());
      localStreamRef.current = null;
    }
    remoteStreamRef.current = null;
    if (pcRef.current) {
      pcRef.current.close();
      pcRef.current = null;
    }
    pendingCandidates.current = [];
    setSeconds(0);
    setMuted(false);
    setCamOff(false);
    setMediaWarning('');
  };

  const getMediaStream = async (callType) => {
    const audioConstraints = {
      echoCancellation: true,
      noiseSuppression: true,
      autoGainControl: true
    };
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: audioConstraints,
        video: callType === 'video' ? { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } } : false
      });
      localStreamRef.current = stream;
      if (localVideoRef.current) {
        localVideoRef.current.srcObject = stream;
        localVideoRef.current.play?.().catch(() => {});
      }
      return stream;
    } catch (err) {
      if (callType === 'video') {
        try {
          const audioOnly = await navigator.mediaDevices.getUserMedia({ audio: audioConstraints, video: false });
          localStreamRef.current = audioOnly;
          setMediaWarning('Camera unavailable on this device — continuing with voice only.');
          return audioOnly;
        } catch {}
      }
      setMediaWarning('Microphone/camera permission denied or unavailable.');
      return null;
    }
  };

  const attachRemoteMedia = () => {
    const rs = remoteStreamRef.current;
    if (!rs) return;
    if (remoteAudioRef.current) {
      remoteAudioRef.current.srcObject = rs;
      remoteAudioRef.current.play?.().catch(() => {});
    }
    if (remoteVideoRef.current) {
      remoteVideoRef.current.srcObject = rs;
      remoteVideoRef.current.play?.().catch(() => {});
    }
  };

  const createPeerConnection = (peerId) => {
    const pc = new RTCPeerConnection(iceConfigRef.current);
    pcRef.current = pc;

    pc.onicecandidate = (e) => {
      if (e.candidate && socket) {
        socket.emit('call:ice-candidate', { to: peerId, candidate: e.candidate });
      }
    };

    pc.oniceconnectionstatechange = () => {
      if (pc.iceConnectionState === 'failed') {
        setMediaWarning('Connection failed on mobile NAT — configure TURN server credentials for cellular relay.');
      }
    };

    pc.ontrack = (e) => {
      if (e.streams && e.streams[0]) {
        remoteStreamRef.current = e.streams[0];
      } else {
        if (!remoteStreamRef.current) remoteStreamRef.current = new MediaStream();
        remoteStreamRef.current.addTrack(e.track);
      }
      attachRemoteMedia();
    };

    return pc;
  };

  // Outgoing call initiation
  useEffect(() => {
    if (!callState || callState.status !== 'calling' || !socket) return;

    let active = true;
    (async () => {
      await ensureIceServers();
      if (!active) return;
      const pc = createPeerConnection(callState.peer.id);
      const stream = await getMediaStream(callState.callType);
      if (!active) return;

      if (stream) {
        stream.getTracks().forEach((track) => pc.addTrack(track, stream));
      } else {
        pc.addTransceiver('audio', { direction: 'recvonly' });
        if (callState.callType === 'video') {
          pc.addTransceiver('video', { direction: 'recvonly' });
        }
      }

      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);

      socket.emit('call:offer', {
        to: callState.peer.id,
        offer,
        callType: callState.callType,
        caller: { id: user.id, name: user.name, avatar: user.avatar }
      });
    })();

    return () => {
      active = false;
    };
  }, [callState?.status, callState?.peer?.id]);

  // Socket signaling listeners
  useEffect(() => {
    if (!socket) return;

    const onAnswered = async ({ answer }) => {
      if (!pcRef.current) return;
      await pcRef.current.setRemoteDescription(new RTCSessionDescription(answer));
      for (const c of pendingCandidates.current) {
        await pcRef.current.addIceCandidate(new RTCIceCandidate(c)).catch(() => {});
      }
      pendingCandidates.current = [];
      setCallState((prev) => (prev ? { ...prev, status: 'connected' } : null));
    };

    const onIceCandidate = async ({ candidate }) => {
      if (!candidate) return;
      if (pcRef.current && pcRef.current.remoteDescription) {
        await pcRef.current.addIceCandidate(new RTCIceCandidate(candidate)).catch(() => {});
      } else {
        pendingCandidates.current.push(candidate);
      }
    };

    const onEndedOrRejected = () => {
      cleanup();
      setCallState(null);
    };

    socket.on('call:answered', onAnswered);
    socket.on('call:ice-candidate', onIceCandidate);
    socket.on('call:rejected', onEndedOrRejected);
    socket.on('call:ended', onEndedOrRejected);

    return () => {
      socket.off('call:answered', onAnswered);
      socket.off('call:ice-candidate', onIceCandidate);
      socket.off('call:rejected', onEndedOrRejected);
      socket.off('call:ended', onEndedOrRejected);
    };
  }, [socket]);

  // Attach local & remote streams whenever video/audio elements mount on status change
  useEffect(() => {
    if (localVideoRef.current && localStreamRef.current) {
      localVideoRef.current.srcObject = localStreamRef.current;
      localVideoRef.current.play?.().catch(() => {});
    }
    attachRemoteMedia();
  }, [callState?.status, callState?.callType]);

  // Call timer
  useEffect(() => {
    if (callState?.status !== 'connected') return;
    const interval = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(interval);
  }, [callState?.status]);

  if (!callState) return null;

  const acceptIncoming = async () => {
    // Unlock mobile audio playback during user gesture
    remoteAudioRef.current?.play?.().catch(() => {});
    await ensureIceServers();
    const pc = createPeerConnection(callState.peer.id);
    const stream = await getMediaStream(callState.callType);
    if (stream) {
      stream.getTracks().forEach((track) => pc.addTrack(track, stream));
    } else {
      pc.addTransceiver('audio', { direction: 'recvonly' });
      if (callState.callType === 'video') {
        pc.addTransceiver('video', { direction: 'recvonly' });
      }
    }

    await pc.setRemoteDescription(new RTCSessionDescription(callState.offer));
    for (const c of pendingCandidates.current) {
      await pc.addIceCandidate(new RTCIceCandidate(c)).catch(() => {});
    }
    pendingCandidates.current = [];

    const answer = await pc.createAnswer();
    await pc.setLocalDescription(answer);
    socket.emit('call:answer', { to: callState.peer.id, answer });
    setCallState((prev) => ({ ...prev, status: 'connected' }));
  };

  const rejectIncoming = () => {
    socket?.emit('call:reject', { to: callState.peer.id });
    cleanup();
    setCallState(null);
  };

  const endCall = () => {
    socket?.emit('call:end', { to: callState.peer.id });
    cleanup();
    setCallState(null);
  };

  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    localStreamRef.current?.getAudioTracks().forEach((t) => {
      t.enabled = !next;
    });
  };

  const toggleCam = () => {
    const next = !camOff;
    setCamOff(next);
    localStreamRef.current?.getVideoTracks().forEach((t) => {
      t.enabled = !next;
    });
  };

  const toggleScreenShare = async () => {
    if (!pcRef.current) return;
    const sender = pcRef.current.getSenders().find((s) => s.track?.kind === 'video');
    if (!sender) return;

    if (!sharingScreen) {
      try {
        const screenStream = await navigator.mediaDevices.getDisplayMedia({ video: true });
        const screenTrack = screenStream.getVideoTracks()[0];
        await sender.replaceTrack(screenTrack);
        if (localVideoRef.current) localVideoRef.current.srcObject = screenStream;
        setSharingScreen(true);
        screenTrack.onended = async () => {
          const camTrack = localStreamRef.current?.getVideoTracks()[0];
          if (camTrack) await sender.replaceTrack(camTrack);
          if (localVideoRef.current && localStreamRef.current) {
            localVideoRef.current.srcObject = localStreamRef.current;
          }
          setSharingScreen(false);
        };
      } catch {}
    } else {
      const camTrack = localStreamRef.current?.getVideoTracks()[0];
      if (camTrack) await sender.replaceTrack(camTrack);
      if (localVideoRef.current && localStreamRef.current) {
        localVideoRef.current.srcObject = localStreamRef.current;
      }
      setSharingScreen(false);
    }
  };

  const formatDuration = (s) => {
    const m = Math.floor(s / 60).toString().padStart(2, '0');
    const sec = (s % 60).toString().padStart(2, '0');
    return `${m}:${sec}`;
  };

  return (
    <div className="call-overlay">
      <div className="call-card">
        <audio ref={remoteAudioRef} autoPlay playsInline />

        {callState.callType === 'video' && callState.status === 'connected' ? (
          <div className="video-stage">
            <video ref={remoteVideoRef} autoPlay playsInline muted className="remote-video" />
            <video ref={localVideoRef} autoPlay playsInline muted className="local-video" />
          </div>
        ) : (
          <div className="audio-stage">
            <img src={callState.peer.avatar} alt={callState.peer.name} className="call-avatar" />
            <h2>{callState.peer.name}</h2>
            <p className="call-status-text">
              {callState.status === 'incoming'
                ? `Incoming ${callState.callType === 'video' ? 'Video' : 'Voice'} Call...`
                : callState.status === 'calling'
                ? `Calling (${callState.callType})...`
                : formatDuration(seconds)}
            </p>
          </div>
        )}

        {mediaWarning && <p className="call-warning">{mediaWarning}</p>}

        <div className="call-controls">
          {callState.status === 'incoming' ? (
            <>
              <button className="call-btn accept" onClick={acceptIncoming}>
                <Phone size={22} />
                <span>Accept</span>
              </button>
              <button className="call-btn decline" onClick={rejectIncoming}>
                <PhoneOff size={22} />
                <span>Decline</span>
              </button>
            </>
          ) : (
            <>
              <button className={`call-btn ${muted ? 'active' : ''}`} onClick={toggleMute}>
                {muted ? <MicOff size={20} /> : <Mic size={20} />}
              </button>
              {callState.callType === 'video' && (
                <>
                  <button className={`call-btn ${camOff ? 'active' : ''}`} onClick={toggleCam}>
                    {camOff ? <VideoOff size={20} /> : <Video size={20} />}
                  </button>
                  <button
                    className={`call-btn ${sharingScreen ? 'active' : ''}`}
                    onClick={toggleScreenShare}
                    title="Share Screen"
                  >
                    <MonitorUp size={20} />
                  </button>
                </>
              )}
              <button className="call-btn decline" onClick={endCall}>
                <PhoneOff size={22} />
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
