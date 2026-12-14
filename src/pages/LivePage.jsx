import React, { useEffect, useRef, useState } from 'react';
import { apiRequest, mediaUrl } from '../api';
import { useAuth } from '../context/AuthContext';
import { Radio, Users, Send, Heart, X, Tv } from 'lucide-react';

export default function LivePage() {
  const { user, socket } = useAuth();
  const [modeTab, setModeTab] = useState('live'); // 'live' | 'covibe'
  const [streams, setStreams] = useState([]);

  // Co-Vibe Watch Together state
  const [coRoomId, setCoRoomId] = useState('bondly-room-1');
  const [coVideoUrl, setCoVideoUrl] = useState('https://www.w3schools.com/html/mov_bbb.mp4');
  const [coJoined, setCoJoined] = useState(false);
  const coVideoRef = useRef(null);
  const [activeStream, setActiveStream] = useState(null);
  const [viewerCount, setViewerCount] = useState(1);
  const [comments, setComments] = useState([]);
  const [floatingEmojis, setFloatingEmojis] = useState([]);
  const [commentText, setCommentText] = useState('');

  // Go Live form
  const [title, setTitle] = useState('');
  const [audience, setAudience] = useState('public');
  const [starting, setStarting] = useState(false);

  const videoRef = useRef(null);
  const localStreamRef = useRef(null);
  const livePeersRef = useRef(new Map());
  const watcherPcRef = useRef(null);

  const RTC_CFG = {
    iceServers: [
      { urls: 'stun:stun.l.google.com:19302' },
      { urls: 'stun:stun1.l.google.com:19302' }
    ]
  };

  const loadStreams = async () => {
    try {
      const d = await apiRequest('/api/live');
      setStreams(d.streams || []);
    } catch {}
  };

  useEffect(() => {
    loadStreams();
  }, []);

  useEffect(() => {
    if (!socket) return;
    const onStarted = (s) => {
      setStreams((prev) => (prev.some((x) => x.id === s.id) ? prev : [s, ...prev]));
    };
    const onEnded = ({ streamId }) => {
      setStreams((prev) => prev.filter((x) => x.id !== streamId));
      if (activeStream?.id === streamId) {
        stopLocalMedia();
        setActiveStream(null);
      }
    };
    const onViewers = ({ streamId, count }) => {
      if (activeStream?.id === streamId) setViewerCount(count);
    };
    const onComment = (c) => {
      setComments((prev) => [...prev.slice(-40), c]);
    };
    const onReaction = (r) => {
      setFloatingEmojis((prev) => [...prev.slice(-12), r]);
      setTimeout(() => {
        setFloatingEmojis((prev) => prev.filter((x) => x.id !== r.id));
      }, 2000);
    };
    const onCoVibeSync = ({ videoUrl, currentTime, playing }) => {
      if (videoUrl) setCoVideoUrl(videoUrl);
      const vid = coVideoRef.current;
      if (vid) {
        if (Math.abs(vid.currentTime - (currentTime || 0)) > 1.2) {
          vid.currentTime = currentTime || 0;
        }
        if (playing) vid.play().catch(() => {});
        else vid.pause();
      }
    };

    const onWatcherJoin = async ({ streamId, watcherId }) => {
      if (!activeStream || activeStream.id !== streamId || activeStream.host_id !== user?.id) return;
      if (!localStreamRef.current) return;
      try {
        livePeersRef.current.get(watcherId)?.close();
        const pc = new RTCPeerConnection(RTC_CFG);
        livePeersRef.current.set(watcherId, pc);
        localStreamRef.current.getTracks().forEach((t) => pc.addTrack(t, localStreamRef.current));
        pc.onicecandidate = (ev) => {
          if (ev.candidate) {
            socket.emit('live:ice', { to: watcherId, streamId, candidate: ev.candidate });
          }
        };
        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);
        socket.emit('live:offer', { to: watcherId, streamId, offer });
      } catch {}
    };

    const onLiveOffer = async ({ from, streamId, offer }) => {
      if (!activeStream || activeStream.id !== streamId) return;
      try {
        watcherPcRef.current?.close();
        const pc = new RTCPeerConnection(RTC_CFG);
        watcherPcRef.current = pc;
        pc.ontrack = (ev) => {
          if (videoRef.current && ev.streams?.[0]) {
            videoRef.current.srcObject = ev.streams[0];
            videoRef.current.play().catch(() => {});
          }
        };
        pc.onicecandidate = (ev) => {
          if (ev.candidate) {
            socket.emit('live:ice', { to: from, streamId, candidate: ev.candidate });
          }
        };
        await pc.setRemoteDescription(new RTCSessionDescription(offer));
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        socket.emit('live:answer', { to: from, streamId, answer });
      } catch {}
    };

    const onLiveAnswer = async ({ from, answer }) => {
      const pc = livePeersRef.current.get(from);
      if (pc) {
        await pc.setRemoteDescription(new RTCSessionDescription(answer)).catch(() => {});
      }
    };

    const onLiveIce = async ({ from, candidate }) => {
      const pc = livePeersRef.current.get(from) || watcherPcRef.current;
      if (pc && candidate) {
        await pc.addIceCandidate(new RTCIceCandidate(candidate)).catch(() => {});
      }
    };

    socket.on('live:started', onStarted);
    socket.on('live:ended', onEnded);
    socket.on('live:viewers', onViewers);
    socket.on('live:comment', onComment);
    socket.on('live:reaction', onReaction);
    socket.on('covibe:sync', onCoVibeSync);
    socket.on('live:watcher-join', onWatcherJoin);
    socket.on('live:offer', onLiveOffer);
    socket.on('live:answer', onLiveAnswer);
    socket.on('live:ice', onLiveIce);
    return () => {
      socket.off('live:started', onStarted);
      socket.off('live:ended', onEnded);
      socket.off('live:viewers', onViewers);
      socket.off('live:comment', onComment);
      socket.off('live:reaction', onReaction);
      socket.off('covibe:sync', onCoVibeSync);
      socket.off('live:watcher-join', onWatcherJoin);
      socket.off('live:offer', onLiveOffer);
      socket.off('live:answer', onLiveAnswer);
      socket.off('live:ice', onLiveIce);
    };
  }, [socket, activeStream?.id, user?.id]);

  const stopLocalMedia = () => {
    livePeersRef.current.forEach((pc) => pc.close());
    livePeersRef.current.clear();
    watcherPcRef.current?.close();
    watcherPcRef.current = null;
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((t) => t.stop());
      localStreamRef.current = null;
    }
  };

  const handleStartLive = async (e) => {
    e.preventDefault();
    setStarting(true);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true }).catch(() => null);
      localStreamRef.current = stream;

      const d = await apiRequest('/api/live/start', {
        method: 'POST',
        body: JSON.stringify({ title: title || `${user.name} is Live!`, audience })
      });
      setActiveStream(d.stream);
      setComments([]);
      setViewerCount(1);
      socket?.emit('live:join', { streamId: d.stream.id });
      setTimeout(() => {
        if (videoRef.current && localStreamRef.current) {
          videoRef.current.srcObject = localStreamRef.current;
        }
      }, 100);
    } catch (err) {
      alert(err.message);
    } finally {
      setStarting(false);
    }
  };

  const handleJoinStream = (s) => {
    setActiveStream(s);
    setComments([]);
    socket?.emit('live:join', { streamId: s.id });
    if (s.host_id && s.host_id !== user?.id) {
      socket?.emit('live:watcher-join', { streamId: s.id, hostId: s.host_id });
    }
  };

  const handleLeaveOrEnd = async () => {
    if (!activeStream) return;
    if (activeStream.host_id === user.id) {
      await apiRequest(`/api/live/${activeStream.id}/end`, { method: 'POST' }).catch(() => {});
      stopLocalMedia();
    } else {
      socket?.emit('live:leave', { streamId: activeStream.id });
      stopLocalMedia();
    }
    setActiveStream(null);
    loadStreams();
  };

  const sendLiveComment = (e) => {
    e.preventDefault();
    if (!commentText.trim() || !activeStream) return;
    socket?.emit('live:comment', {
      streamId: activeStream.id,
      author: user.name,
      text: commentText
    });
    setCommentText('');
  };

  const joinCoVibe = () => {
    if (!coRoomId.trim()) return;
    socket?.emit('covibe:join', { roomId: coRoomId.trim() });
    setCoJoined(true);
  };

  const emitCoVibeSync = (playing) => {
    if (!coJoined) return;
    socket?.emit('covibe:sync', {
      roomId: coRoomId.trim(),
      videoUrl: coVideoUrl,
      currentTime: coVideoRef.current?.currentTime || 0,
      playing
    });
  };

  return (
    <div className="live-page">
      <div className="card feed-filter-bar" style={{ marginBottom: '14px' }}>
        <div className="filter-tabs">
          <button
            className={`filter-tab ${modeTab === 'live' ? 'active' : ''}`}
            onClick={() => setModeTab('live')}
          >
            <Radio size={14} /> Bondly Live
          </button>
          <button
            className={`filter-tab ${modeTab === 'covibe' ? 'active' : ''}`}
            onClick={() => setModeTab('covibe')}
          >
            <Tv size={14} /> Watch Together (Co-Vibe)
          </button>
        </div>
      </div>

      {modeTab === 'covibe' ? (
        <div className="card">
          <h3>Watch Together — Co-Vibe Room</h3>
          <p className="muted" style={{ marginBottom: '12px' }}>
            Enter the same Room ID as your friend to sync Play, Pause &amp; Seek in real time.
          </p>
          <div className="live-start-form" style={{ marginBottom: '12px' }}>
            <input
              placeholder="Room ID (e.g. friday-chill)"
              value={coRoomId}
              onChange={(e) => setCoRoomId(e.target.value)}
            />
            <input
              placeholder="Video URL (.mp4 / Cloudinary Vibe URL)"
              value={coVideoUrl}
              onChange={(e) => setCoVideoUrl(e.target.value)}
            />
            <button type="button" className="btn-primary btn-sm" onClick={joinCoVibe}>
              {coJoined ? 'Synced Room Active' : 'Join Room'}
            </button>
          </div>
          <video
            ref={coVideoRef}
            src={coVideoUrl}
            controls
            className="preview-media"
            onPlay={() => emitCoVibeSync(true)}
            onPause={() => emitCoVibeSync(false)}
            onSeeked={() => emitCoVibeSync(!coVideoRef.current?.paused)}
          />
        </div>
      ) : !activeStream ? (
        <>
          <div className="card">
            <div className="vibes-title-wrap" style={{ marginBottom: '12px' }}>
              <span className="vibes-icon-badge">
                <Radio size={20} />
              </span>
              <div>
                <h2>Bondly Live</h2>
                <p className="muted">Broadcast live to your followers or Close Friends in real time</p>
              </div>
            </div>

            <form onSubmit={handleStartLive} className="live-start-form">
              <input
                placeholder="What is your live stream about?"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
              <select
                className="select-input"
                value={audience}
                onChange={(e) => setAudience(e.target.value)}
              >
                <option value="public">Public</option>
                <option value="close_friends">Close Friends Only</option>
              </select>
              <button type="submit" className="btn-primary" disabled={starting}>
                <Radio size={16} /> {starting ? 'Starting...' : 'Go Live Now'}
              </button>
            </form>
          </div>

          <div className="card">
            <h3 className="section-title">Active Live Streams ({streams.length})</h3>
            {streams.length === 0 ? (
              <p className="muted">No one is live right now. Be the first to Go Live!</p>
            ) : (
              <div className="relation-list">
                {streams.map((s) => (
                  <div key={s.id} className="relation-row">
                    <div className="relation-user">
                      <img src={mediaUrl(s.host_avatar)} alt={s.host_name} className="avatar-md" />
                      <div>
                        <strong>{s.title}</strong>
                        <span className="muted">
                          {s.host_name} · <span className="live-pill">LIVE</span>
                        </span>
                      </div>
                    </div>
                    <button className="btn-primary btn-sm" onClick={() => handleJoinStream(s)}>
                      Watch Live
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      ) : (
        <div className="card live-stage-card">
          <div className="live-stage-header">
            <div className="relation-user">
              <span className="live-pill">LIVE</span>
              <strong>{activeStream.title}</strong>
              <span className="muted">
                <Users size={14} /> {viewerCount}
              </span>
            </div>
            <button className="btn-secondary btn-sm" onClick={handleLeaveOrEnd}>
              <X size={15} /> {activeStream.host_id === user.id ? 'End Live' : 'Leave'}
            </button>
          </div>

          <div className="live-video-box">
            {activeStream.host_id === user.id ? (
              <video ref={videoRef} autoPlay muted playsInline className="live-video-el" />
            ) : (
              <div className="live-viewer-placeholder">
                <img src={mediaUrl(activeStream.host_avatar)} alt={activeStream.host_name} className="avatar-lg" />
                <h3>{activeStream.host_name} is broadcasting live</h3>
                <p className="muted">Live chat &amp; reactions are active below</p>
              </div>
            )}

            <div className="floating-reactions">
              {floatingEmojis.map((f) => (
                <span key={f.id} className="float-emoji">{f.emoji}</span>
              ))}
            </div>
          </div>

          <div className="live-chat-box">
            {comments.map((c) => (
              <div key={c.id} className="live-comment-line">
                <strong>{c.author}:</strong> <span>{c.text}</span>
              </div>
            ))}
          </div>

          <div className="live-footer-controls">
            <form onSubmit={sendLiveComment} className="live-comment-form">
              <input
                placeholder="Say something live..."
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
              />
              <button type="submit" className="icon-btn-primary">
                <Send size={15} />
              </button>
            </form>
            <button
              type="button"
              className="icon-btn-circle"
              onClick={() => socket?.emit('live:reaction', { streamId: activeStream.id, emoji: '❤️' })}
            >
              <Heart size={18} className="text-red" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
