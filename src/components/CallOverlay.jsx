import React, { useEffect, useRef, useState } from 'react';
import {
  Phone,
  PhoneOff,
  Video,
  VideoOff,
  Mic,
  MicOff,
  MonitorUp,
  Volume2,
  VolumeX,
  Hand,
  UserPlus,
  RefreshCw,
  Sparkles,
  PictureInPicture2,
  X
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../api';
import { startCallRingtone, stopCallRingtone } from '../utils/soundEffects';

const DEFAULT_ICE = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' }
  ]
};

const CALL_REACTIONS = ['❤️', '🔥', '😂', '👏'];

export default function CallOverlay({ callState, setCallState }) {
  const { user, socket } = useAuth();
  const [muted, setMuted] = useState(false);
  const [speakerOn, setSpeakerOn] = useState(true);
  const [camOff, setCamOff] = useState(false);
  const [facingMode, setFacingMode] = useState('user');
  const [videoFilter, setVideoFilter] = useState('none'); // 'none' | 'blur' | 'warm'
  const [sharingScreen, setSharingScreen] = useState(false);
  const [handRaised, setHandRaised] = useState(false);
  const [peerHandRaised, setPeerHandRaised] = useState(false);
  const [showAddPeople, setShowAddPeople] = useState(false);
  const [peopleList, setPeopleList] = useState([]);
  const [invitedPeers, setInvitedPeers] = useState([]);
  const [floatingReactions, setFloatingReactions] = useState([]);
  const [seconds, setSeconds] = useState(0);
  const [bytesUsed, setBytesUsed] = useState(0);
  const [mediaWarning, setMediaWarning] = useState('');
  const [audioBlocked, setAudioBlocked] = useState(false);

  const bytesUsedRef = useRef(0);
  const callStartedAtRef = useRef(0);
  const ringStartedAtRef = useRef(0);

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
    stopCallRingtone();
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
    bytesUsedRef.current = 0;
    callStartedAtRef.current = 0;
    ringStartedAtRef.current = 0;
    setSeconds(0);
    setBytesUsed(0);
    setMuted(false);
    setSpeakerOn(true);
    setCamOff(false);
    setHandRaised(false);
    setPeerHandRaised(false);
    setShowAddPeople(false);
    setInvitedPeers([]);
    setFloatingReactions([]);
    setMediaWarning('');
  };

  const getMediaStream = async (callType, camFacing = facingMode) => {
    const audioConstraints = {
      echoCancellation: true,
      noiseSuppression: true,
      autoGainControl: true
    };
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: audioConstraints,
        video: callType === 'video' ? { facingMode: camFacing, width: { ideal: 640 }, height: { ideal: 480 } } : false
      });
      localStreamRef.current = stream;
      if (localVideoRef.current) {
        localVideoRef.current.srcObject = stream;
        localVideoRef.current.play?.().catch(() => {});
      }
      return stream;
    } catch {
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
    const isConnectedVideo = callState?.callType === 'video' && callState?.status === 'connected';
    if (remoteAudioRef.current) {
      const audioTracks = rs.getAudioTracks();
      remoteAudioRef.current.srcObject = audioTracks.length > 0 ? new MediaStream(audioTracks) : rs;
      remoteAudioRef.current.muted = isConnectedVideo || !speakerOn;
      if (!isConnectedVideo && speakerOn) {
        remoteAudioRef.current
          .play?.()
          .then(() => setAudioBlocked(false))
          .catch(() => setAudioBlocked(true));
      }
    }
    if (remoteVideoRef.current) {
      remoteVideoRef.current.srcObject = rs;
      remoteVideoRef.current.muted = !speakerOn;
      remoteVideoRef.current
        .play?.()
        .then(() => setAudioBlocked(false))
        .catch(() => setAudioBlocked(true));
    }
  };

  const createPeerConnection = (peerId) => {
    if (pcRef.current) {
      pcRef.current.close();
      pcRef.current = null;
    }
    const pc = new RTCPeerConnection(iceConfigRef.current);
    pcRef.current = pc;
    remoteStreamRef.current = new MediaStream();
    attachRemoteMedia();
    let iceRestarted = false;

    pc.onicecandidate = (e) => {
      if (e.candidate && socket) {
        socket.emit('call:ice-candidate', { to: peerId, candidate: e.candidate });
      }
    };

    pc.oniceconnectionstatechange = () => {
      if (pc.iceConnectionState === 'connected' || pc.iceConnectionState === 'completed') {
        setMediaWarning('');
      } else if (pc.iceConnectionState === 'failed') {
        if (!iceRestarted) {
          iceRestarted = true;
          pc.restartIce?.();
          setMediaWarning('Reconnecting mobile network...');
        } else {
          setMediaWarning('Connection failed on mobile NAT — check network or TURN server.');
        }
      }
    };

    pc.ontrack = (e) => {
      if (!remoteStreamRef.current) {
        remoteStreamRef.current = new MediaStream();
      }
      if (e.track && !remoteStreamRef.current.getTracks().some((t) => t.id === e.track.id)) {
        remoteStreamRef.current.addTrack(e.track);
      }
      if (e.streams && e.streams[0]) {
        for (const t of e.streams[0].getTracks()) {
          if (!remoteStreamRef.current.getTracks().some((x) => x.id === t.id)) {
            remoteStreamRef.current.addTrack(t);
          }
        }
      }
      attachRemoteMedia();
    };

    return pc;
  };

  const initiateOffer = async (peerId, callType) => {
    try {
      await ensureIceServers();
      const pc = createPeerConnection(peerId);
      const stream = localStreamRef.current || (await getMediaStream(callType));

      if (stream) {
        stream.getTracks().forEach((track) => pc.addTrack(track, stream));
      } else {
        pc.addTransceiver('audio', { direction: 'recvonly' });
        if (callType === 'video') {
          pc.addTransceiver('video', { direction: 'recvonly' });
        }
      }

      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);

      socket?.emit('call:offer', {
        to: peerId,
        offer,
        callType,
        caller: { id: user.id, name: user.name, avatar: user.avatar }
      });
    } catch (err) {
      setMediaWarning(err?.message || 'Could not start call');
    }
  };

  // Outgoing call initiation
  useEffect(() => {
    if (!callState || callState.status !== 'calling' || !socket) return;
    initiateOffer(callState.peer.id, callState.callType);
  }, [callState?.status, callState?.peer?.id]);

  // Auto-accept when reconnecting after page refresh
  useEffect(() => {
    if (callState?.status === 'incoming' && callState?.autoAccept && callState?.offer) {
      acceptIncoming();
    }
  }, [callState?.status, callState?.autoAccept]);

  const spawnReaction = (emoji, fromName) => {
    const id = `${Date.now()}-${Math.random()}`;
    setFloatingReactions((prev) => [...prev.slice(-8), { id, emoji, fromName }]);
    setTimeout(() => {
      setFloatingReactions((prev) => prev.filter((r) => r.id !== id));
    }, 2200);
  };

  // Socket signaling listeners
  useEffect(() => {
    if (!socket) return;

    const onAnswered = async ({ answer }) => {
      if (!pcRef.current) return;
      try {
        if (pcRef.current.signalingState === 'have-local-offer') {
          await pcRef.current.setRemoteDescription(new RTCSessionDescription(answer));
        }
        for (const c of pendingCandidates.current) {
          await pcRef.current.addIceCandidate(new RTCIceCandidate(c)).catch(() => {});
        }
        pendingCandidates.current = [];
        setCallState((prev) => (prev ? { ...prev, status: 'connected' } : null));
      } catch (err) {
        setMediaWarning(err?.message || 'Failed to connect call');
      }
    };

    const onIceCandidate = async ({ candidate }) => {
      if (!candidate) return;
      if (pcRef.current && pcRef.current.remoteDescription) {
        await pcRef.current.addIceCandidate(new RTCIceCandidate(candidate)).catch(() => {});
      } else {
        pendingCandidates.current.push(candidate);
      }
    };

    const onPeerRejoined = async ({ from, callType }) => {
      if (callState?.peer?.id === from) {
        setMediaWarning('Peer refreshed — reconnecting audio/video...');
        await initiateOffer(from, callType || callState.callType);
        setMediaWarning('');
      }
    };

    const onRaiseHand = ({ from, raised }) => {
      if (callState?.peer?.id === from) setPeerHandRaised(raised);
    };

    const onCallReaction = ({ emoji, name }) => {
      spawnReaction(emoji, name);
    };

    const onEndedOrRejected = () => {
      cleanup();
      setCallState(null);
    };

    socket.on('call:answered', onAnswered);
    socket.on('call:ice-candidate', onIceCandidate);
    socket.on('call:peer-rejoined', onPeerRejoined);
    socket.on('call:raise-hand', onRaiseHand);
    socket.on('call:reaction', onCallReaction);
    socket.on('call:rejected', onEndedOrRejected);
    socket.on('call:ended', onEndedOrRejected);

    return () => {
      socket.off('call:answered', onAnswered);
      socket.off('call:ice-candidate', onIceCandidate);
      socket.off('call:peer-rejoined', onPeerRejoined);
      socket.off('call:raise-hand', onRaiseHand);
      socket.off('call:reaction', onCallReaction);
      socket.off('call:rejected', onEndedOrRejected);
      socket.off('call:ended', onEndedOrRejected);
    };
  }, [socket, callState?.peer?.id, callState?.callType]);

  // Attach local & remote streams whenever video/audio elements mount on status change
  useEffect(() => {
    if (localVideoRef.current && localStreamRef.current) {
      localVideoRef.current.srcObject = localStreamRef.current;
      localVideoRef.current.play?.().catch(() => {});
    }
    attachRemoteMedia();
  }, [callState?.status, callState?.callType, speakerOn]);

  // Call ringtone for incoming / calling states
  useEffect(() => {
    if (callState?.status === 'incoming' || callState?.status === 'calling') {
      startCallRingtone();
    } else {
      stopCallRingtone();
    }
    return () => stopCallRingtone();
  }, [callState?.status]);

  // Call timer + real-time WebRTC data usage tracker
  useEffect(() => {
    if (callState?.status === 'calling' || callState?.status === 'incoming') {
      if (!ringStartedAtRef.current) ringStartedAtRef.current = Date.now();
    }
    if (callState?.status !== 'connected') return;
    if (!callStartedAtRef.current) callStartedAtRef.current = Date.now();
    const interval = setInterval(async () => {
      setSeconds((s) => s + 1);
      if (pcRef.current) {
        try {
          const stats = await pcRef.current.getStats();
          let total = 0;
          stats.forEach((rep) => {
            if (rep.type === 'inbound-rtp' && typeof rep.bytesReceived === 'number') {
              total += rep.bytesReceived;
            }
            if (rep.type === 'outbound-rtp' && typeof rep.bytesSent === 'number') {
              total += rep.bytesSent;
            }
          });
          if (total > 0) {
            bytesUsedRef.current = total;
            setBytesUsed(total);
          }
        } catch {}
      }
    }, 1000);
    return () => clearInterval(interval);
  }, [callState?.status]);

  const sendCallLog = (outcome) => {
    if (!callState?.peer?.id) return;
    apiRequest(`/api/messages/${callState.peer.id}/call-log`, {
      method: 'POST',
      body: JSON.stringify({
        callType: callState.callType || 'audio',
        outcome,
        startedAt: callStartedAtRef.current || ringStartedAtRef.current || Date.now(),
        endedAt: Date.now(),
        durationSec: seconds,
        bytesUsed: bytesUsedRef.current
      })
    }).catch(() => {});
  };

  if (!callState) return null;

  const acceptIncoming = async () => {
    try {
      if (remoteAudioRef.current) {
        if (!remoteStreamRef.current) remoteStreamRef.current = new MediaStream();
        remoteAudioRef.current.srcObject = remoteStreamRef.current;
        remoteAudioRef.current.muted = !speakerOn;
        remoteAudioRef.current.play?.().catch(() => {});
      }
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

      if (callState.offer) {
        await pc.setRemoteDescription(new RTCSessionDescription(callState.offer));
        for (const c of pendingCandidates.current) {
          await pc.addIceCandidate(new RTCIceCandidate(c)).catch(() => {});
        }
        pendingCandidates.current = [];

        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        socket.emit('call:answer', { to: callState.peer.id, answer });
        setCallState((prev) => ({ ...prev, status: 'connected', autoAccept: false }));
      } else {
        // Invited to call without offer yet — notify host we're ready
        socket.emit('call:rejoin', { to: callState.peer.id, callType: callState.callType });
        setCallState((prev) => ({ ...prev, status: 'reconnecting' }));
      }
    } catch (err) {
      setMediaWarning(err?.message || 'Failed to accept call');
    }
  };

  const rejectIncoming = () => {
    sendCallLog('declined');
    socket?.emit('call:reject', { to: callState.peer.id });
    cleanup();
    setCallState(null);
  };

  const endCall = () => {
    sendCallLog(callState.status === 'connected' ? 'completed' : 'missed');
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

  const toggleSpeaker = () => {
    const next = !speakerOn;
    setSpeakerOn(next);
    if (remoteAudioRef.current) {
      remoteAudioRef.current.muted = !next;
      if (next) remoteAudioRef.current.play?.().catch(() => {});
    }
  };

  const toggleRaiseHand = () => {
    const next = !handRaised;
    setHandRaised(next);
    socket?.emit('call:raise-hand', {
      to: callState.peer.id,
      raised: next,
      name: user.name
    });
  };

  const openAddPeople = async () => {
    setShowAddPeople(true);
    try {
      const d = await apiRequest('/api/users/suggestions');
      setPeopleList((d.users || []).filter((u) => u.id !== callState.peer.id && u.id !== user.id));
    } catch {}
  };

  const invitePerson = (person) => {
    socket?.emit('call:invite', {
      to: person.id,
      callType: callState.callType,
      caller: { id: user.id, name: user.name, avatar: user.avatar }
    });
    setInvitedPeers((prev) => (prev.some((p) => p.id === person.id) ? prev : [...prev, person]));
  };

  const toggleCam = () => {
    const next = !camOff;
    setCamOff(next);
    localStreamRef.current?.getVideoTracks().forEach((t) => {
      t.enabled = !next;
    });
  };

  const switchCamera = async () => {
    if (!pcRef.current) return;
    const nextFacing = facingMode === 'user' ? 'environment' : 'user';
    setFacingMode(nextFacing);
    setMediaWarning('');
    try {
      // Stop existing camera track FIRST so mobile hardware releases the sensor
      localStreamRef.current?.getVideoTracks().forEach((t) => {
        t.stop();
        localStreamRef.current.removeTrack(t);
      });

      let newStream = null;
      try {
        newStream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { exact: nextFacing }, width: { ideal: 640 }, height: { ideal: 480 } },
          audio: false
        });
      } catch {
        newStream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: nextFacing, width: { ideal: 640 }, height: { ideal: 480 } },
          audio: false
        });
      }

      const newTrack = newStream.getVideoTracks()[0];
      const sender = pcRef.current.getSenders().find((s) => s.track?.kind === 'video');
      if (sender && newTrack) {
        await sender.replaceTrack(newTrack);
      }
      if (newTrack && localStreamRef.current) {
        localStreamRef.current.addTrack(newTrack);
      }
      if (localVideoRef.current && localStreamRef.current) {
        localVideoRef.current.srcObject = localStreamRef.current;
        localVideoRef.current.play?.().catch(() => {});
      }
    } catch {
      setMediaWarning('Unable to switch camera on this device.');
    }
  };

  const toggleVideoFilter = () => {
    setVideoFilter((prev) => (prev === 'none' ? 'blur' : prev === 'blur' ? 'warm' : 'none'));
  };

  const togglePiP = async () => {
    try {
      if (document.pictureInPictureElement) {
        await document.exitPictureInPicture();
      } else if (remoteVideoRef.current?.requestPictureInPicture) {
        await remoteVideoRef.current.requestPictureInPicture();
      }
    } catch {}
  };

  const sendVideoReaction = (emoji) => {
    spawnReaction(emoji, 'You');
    socket?.emit('call:reaction', {
      to: callState.peer.id,
      emoji,
      name: user.name
    });
  };

  const toggleScreenShare = async () => {
    if (!pcRef.current) return;
    const sender =
      pcRef.current.getSenders().find((s) => s.track?.kind === 'video') ||
      pcRef.current.getTransceivers().find((t) => t.receiver?.track?.kind === 'video')?.sender;
    if (!sender) {
      setMediaWarning('Screen sharing is only available during a Video Call.');
      return;
    }

    if (!sharingScreen) {
      if (typeof navigator.mediaDevices?.getDisplayMedia !== 'function') {
        setMediaWarning('Screen sharing is not supported in this mobile WebView/APK. Use Chrome on Android 12+ or Desktop.');
        return;
      }
      try {
        const screenStream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false });
        const screenTrack = screenStream.getVideoTracks()[0];
        await sender.replaceTrack(screenTrack);
        if (localVideoRef.current) localVideoRef.current.srcObject = screenStream;
        setSharingScreen(true);
        setMediaWarning('');
        screenTrack.onended = async () => {
          const camTrack = localStreamRef.current?.getVideoTracks()[0];
          if (camTrack) await sender.replaceTrack(camTrack);
          if (localVideoRef.current && localStreamRef.current) {
            localVideoRef.current.srcObject = localStreamRef.current;
          }
          setSharingScreen(false);
        };
      } catch (err) {
        setMediaWarning(err?.message || 'Screen share permission denied or unsupported on this mobile device.');
      }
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

  const formatBytes = (b) => {
    if (!b || b < 1024) return `${b || 0} B`;
    if (b < 1024 * 1024) return `${(b / 1024).toFixed(1)} KB`;
    return `${(b / (1024 * 1024)).toFixed(2)} MB`;
  };

  return (
    <div className="call-overlay">
      <div className="call-card" onClick={() => { if (audioBlocked) attachRemoteMedia(); }}>
        <audio ref={remoteAudioRef} autoPlay playsInline />
        {audioBlocked && (
          <button
            type="button"
            className="btn-primary btn-sm"
            style={{ marginBottom: '8px', alignSelf: 'center' }}
            onClick={(e) => { e.stopPropagation(); attachRemoteMedia(); }}
          >
            🔊 Tap to Enable Voice / Audio
          </button>
        )}

        {(handRaised || peerHandRaised) && (
          <div className="call-hand-banner">
            ✋ {peerHandRaised ? `${callState.peer.name} raised their hand` : 'You raised your hand'}
          </div>
        )}

        {invitedPeers.length > 0 && (
          <div className="call-invited-row">
            {invitedPeers.map((p) => (
              <span key={p.id} className="call-invited-chip">Invited: {p.name}</span>
            ))}
          </div>
        )}

        {callState.callType === 'video' && callState.status === 'connected' ? (
          <div className="video-stage">
            <div
              style={{
                position: 'absolute',
                top: 12,
                left: 12,
                zIndex: 10,
                background: 'rgba(0,0,0,0.6)',
                color: '#fff',
                padding: '4px 10px',
                borderRadius: 999,
                fontSize: 12,
                fontWeight: 600
              }}
            >
              ⏱️ {formatDuration(seconds)} · 📶 {formatBytes(bytesUsed)}
            </div>
            <video ref={remoteVideoRef} autoPlay playsInline muted={!speakerOn} className="remote-video" />
            <video
              ref={localVideoRef}
              autoPlay
              playsInline
              muted
              className={`local-video filter-${videoFilter}`}
            />
            <div className="call-floating-reactions">
              {floatingReactions.map((r) => (
                <span key={r.id} className="call-float-emoji">{r.emoji}</span>
              ))}
            </div>
            <div className="call-video-reaction-bar">
              {CALL_REACTIONS.map((emoji) => (
                <button key={emoji} type="button" onClick={() => sendVideoReaction(emoji)}>
                  {emoji}
                </button>
              ))}
            </div>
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
                : callState.status === 'reconnecting'
                ? 'Reconnecting call...'
                : `${formatDuration(seconds)} · 📶 ${formatBytes(bytesUsed)}`}
            </p>
          </div>
        )}

        {mediaWarning && <p className="call-warning">{mediaWarning}</p>}

        {showAddPeople && (
          <div className="call-add-people-box">
            <div className="call-add-header">
              <strong>Add People to Call</strong>
              <button type="button" className="icon-btn" onClick={() => setShowAddPeople(false)}>
                <X size={16} />
              </button>
            </div>
            <div className="call-add-list">
              {peopleList.slice(0, 6).map((p) => (
                <div key={p.id} className="call-add-row">
                  <span>{p.name}</span>
                  <button type="button" className="btn-primary btn-sm" onClick={() => invitePerson(p)}>
                    Invite
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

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
              <button className={`call-btn ${!speakerOn ? 'active' : ''}`} onClick={toggleSpeaker} title="Speaker On/Off">
                {speakerOn ? <Volume2 size={20} /> : <VolumeX size={20} />}
              </button>
              <button className={`call-btn ${muted ? 'active' : ''}`} onClick={toggleMute} title="Mute Mic">
                {muted ? <MicOff size={20} /> : <Mic size={20} />}
              </button>
              <button className={`call-btn ${handRaised ? 'active' : ''}`} onClick={toggleRaiseHand} title="Raise Hand">
                <Hand size={20} />
              </button>
              <button className="call-btn" onClick={openAddPeople} title="Add People">
                <UserPlus size={20} />
              </button>
              {callState.callType === 'video' && (
                <>
                  <button className={`call-btn ${camOff ? 'active' : ''}`} onClick={toggleCam} title="Camera On/Off">
                    {camOff ? <VideoOff size={20} /> : <Video size={20} />}
                  </button>
                  <button className="call-btn" onClick={switchCamera} title="Switch Front/Rear Camera">
                    <RefreshCw size={20} />
                  </button>
                  <button className={`call-btn ${videoFilter !== 'none' ? 'active' : ''}`} onClick={toggleVideoFilter} title="Video Filter / Blur">
                    <Sparkles size={20} />
                  </button>
                  <button className="call-btn" onClick={togglePiP} title="Picture-in-Picture">
                    <PictureInPicture2 size={20} />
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
              <button className="call-btn decline" onClick={endCall} title="End Call">
                <PhoneOff size={22} />
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
