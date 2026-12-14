import React, { useEffect, useRef, useState } from 'react';
import { apiRequest, formatTimeAgo, mediaUrl } from '../api';
import { useAuth } from '../context/AuthContext';
import { Plus, X, ChevronLeft, ChevronRight, Send, Trash2, Archive, Share2, Image, Type, Music, Play, Pause, Volume2, VolumeX } from 'lucide-react';

const GRADIENTS = [
  'linear-gradient(135deg, #6366f1, #ec4899)',
  'linear-gradient(135deg, #0ea5e9, #10b981)',
  'linear-gradient(135deg, #f59e0b, #ef4444)',
  'linear-gradient(135deg, #8b5cf6, #3b82f6)',
  'linear-gradient(135deg, #111827, #374151)'
];

const STORY_EMOJIS = ['❤️', '🔥', '😂', '😮', '👏'];

export default function StoriesBar({ onOpenProfile }) {
  const { user, socket } = useAuth();
  const [storyGroups, setStoryGroups] = useState([]);
  const [activeGroupIdx, setActiveGroupIdx] = useState(null);
  const [activeStoryIdx, setActiveStoryIdx] = useState(0);
  const [replyText, setReplyText] = useState('');
  const [feedbackMsg, setFeedbackMsg] = useState('');
  const [storyMuted, setStoryMuted] = useState(false);
  const [storyMusicPlaying, setStoryMusicPlaying] = useState(false);
  const [showActivity, setShowActivity] = useState(false);
  const [showShareStory, setShowShareStory] = useState(false);
  const [sharePeers, setSharePeers] = useState([]);
  const storyAudioRef = useRef(null);
  const storyVideoRef = useRef(null);

  // Create story modal state
  const [showCreate, setShowCreate] = useState(false);
  const [storyMode, setStoryMode] = useState('text');
  const [textContent, setTextContent] = useState('');
  const [bgColor, setBgColor] = useState(GRADIENTS[0]);
  const [mediaFile, setMediaFile] = useState(null);
  const [mediaPreview, setMediaPreview] = useState('');
  const [uploading, setUploading] = useState(false);

  const loadStories = async () => {
    try {
      const data = await apiRequest('/api/stories');
      setStoryGroups(data.storyGroups || []);
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    loadStories();
    const onStoryCreated = () => loadStories();
    window.addEventListener('bondly:story-created', onStoryCreated);
    return () => window.removeEventListener('bondly:story-created', onStoryCreated);
  }, []);

  useEffect(() => {
    if (!socket) return;
    const onSocketStory = () => loadStories();
    socket.on('story:new', onSocketStory);
    return () => socket.off('story:new', onSocketStory);
  }, [socket]);

  const currentGroup = activeGroupIdx !== null ? storyGroups[activeGroupIdx] : null;
  const currentStory = currentGroup ? currentGroup.stories[activeStoryIdx] : null;
  const storyDurationMs = currentStory?.music?.audioUrl
    ? Math.max(6000, Math.min(60000, Number(currentStory.music.clipDuration || 30) * 1000))
    : 6000;

  useEffect(() => {
    if (!currentStory || currentStory.media_type === 'video') return;
    const timer = setTimeout(() => {
      handleNextStory();
    }, storyDurationMs);
    return () => clearTimeout(timer);
  }, [activeGroupIdx, activeStoryIdx, storyGroups, storyDurationMs]);

  // Auto-play and cleanly stop story music when story changes or viewer closes
  useEffect(() => {
    if (storyAudioRef.current) {
      storyAudioRef.current.pause();
      storyAudioRef.current = null;
    }
    setStoryMusicPlaying(false);

    if (!currentStory?.music?.audioUrl) return;
    const start = Number(currentStory.music.startSec || 0);
    const clipLen = Math.min(60, Number(currentStory.music.clipDuration || 30));
    const audio = new Audio(currentStory.music.audioUrl);
    audio.muted = storyMuted;

    audio.addEventListener('loadedmetadata', () => {
      if (start > 0 && audio.duration > start) {
        audio.currentTime = start;
      }
    });
    audio.ontimeupdate = () => {
      if (audio.currentTime >= start + clipLen) {
        audio.currentTime = start;
      }
    };
    audio.onended = () => setStoryMusicPlaying(false);
    audio.play().then(() => setStoryMusicPlaying(true)).catch(() => {
      audio.muted = true;
      setStoryMuted(true);
      audio.play().then(() => setStoryMusicPlaying(true)).catch(() => {});
    });
    storyAudioRef.current = audio;

    return () => {
      audio.pause();
      if (storyAudioRef.current === audio) storyAudioRef.current = null;
    };
  }, [currentStory?.id]);

  const handleNextStory = () => {
    if (!currentGroup) return;
    if (activeStoryIdx < currentGroup.stories.length - 1) {
      setActiveStoryIdx(activeStoryIdx + 1);
    } else if (activeGroupIdx < storyGroups.length - 1) {
      setActiveGroupIdx(activeGroupIdx + 1);
      setActiveStoryIdx(0);
    } else {
      setActiveGroupIdx(null);
      setActiveStoryIdx(0);
    }
  };

  const handlePrevStory = () => {
    if (!currentGroup) return;
    if (activeStoryIdx > 0) {
      setActiveStoryIdx(activeStoryIdx - 1);
    } else if (activeGroupIdx > 0) {
      const prevGroup = storyGroups[activeGroupIdx - 1];
      setActiveGroupIdx(activeGroupIdx - 1);
      setActiveStoryIdx(prevGroup.stories.length - 1);
    }
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setMediaFile(file);
    setMediaPreview(URL.createObjectURL(file));
    setStoryMode('media');
  };

  const handleCreateStory = async (e) => {
    e.preventDefault();
    setUploading(true);
    try {
      const formData = new FormData();
      if (storyMode === 'media' && mediaFile) {
        formData.append('media', mediaFile);
        formData.append('textContent', textContent);
      } else {
        formData.append('textContent', textContent);
        formData.append('bgColor', bgColor);
      }
      await apiRequest('/api/stories', { method: 'POST', body: formData });
      setShowCreate(false);
      setTextContent('');
      setMediaFile(null);
      setMediaPreview('');
      await loadStories();
    } catch (err) {
      alert(err.message);
    } finally {
      setUploading(false);
    }
  };

  const toggleStoryMute = (e) => {
    e?.stopPropagation?.();
    const next = !storyMuted;
    setStoryMuted(next);
    if (storyAudioRef.current) {
      storyAudioRef.current.muted = next;
      if (!next) {
        storyAudioRef.current.play().then(() => setStoryMusicPlaying(true)).catch(() => {});
      }
    }
    if (storyVideoRef.current) {
      storyVideoRef.current.muted = next;
      if (!next) {
        storyVideoRef.current.play().catch(() => {});
      }
    }
  };

  const handleReactStory = async (emoji) => {
    if (!currentStory) return;
    try {
      await apiRequest(`/api/stories/${currentStory.id}/react`, {
        method: 'POST',
        body: JSON.stringify({ type: emoji })
      });
      setFeedbackMsg(`Reacted ${emoji}`);
      setTimeout(() => setFeedbackMsg(''), 1800);
      loadStories();
    } catch (err) {
      alert(err.message || 'Failed to react to story');
    }
  };

  const handleReplyStory = async (e) => {
    e.preventDefault();
    if (!replyText.trim() || !currentStory) return;
    try {
      await apiRequest(`/api/stories/${currentStory.id}/reply`, {
        method: 'POST',
        body: JSON.stringify({ content: replyText })
      });
      setReplyText('');
      setFeedbackMsg('Reply sent!');
      setTimeout(() => setFeedbackMsg(''), 2000);
      loadStories();
    } catch (err) {
      alert(err.message);
    }
  };

  const handleArchiveStory = async () => {
    if (!currentStory) return;
    try {
      await apiRequest(`/api/stories/${currentStory.id}/archive`, { method: 'POST' });
      setActiveGroupIdx(null);
      setActiveStoryIdx(0);
      loadStories();
    } catch (err) {
      alert(err.message);
    }
  };

  const handleDeleteStory = async () => {
    if (!currentStory) return;
    try {
      await apiRequest(`/api/stories/${currentStory.id}`, { method: 'DELETE' });
      setActiveGroupIdx(null);
      setActiveStoryIdx(0);
      loadStories();
    } catch (err) {
      alert(err.message);
    }
  };

  return (
    <>
      <div className="stories-bar">
        <button
          className="story-card story-create-card"
          onClick={() => window.dispatchEvent(new CustomEvent('bondly:open-studio', { detail: { tab: 'story' } }))}
        >
          <div className="story-create-img-wrap">
            <img src={user?.avatar} alt={user?.name} />
            <div className="story-create-plus">
              <Plus size={18} />
            </div>
          </div>
          <span>Create Story</span>
        </button>

        {storyGroups.map((group, idx) => {
          const latest = group.stories[group.stories.length - 1];
          return (
            <button
              key={group.user.id}
              className="story-card"
              onClick={() => {
                setActiveGroupIdx(idx);
                setActiveStoryIdx(0);
              }}
            >
              <div
                className="story-preview-bg"
                style={
                  latest.media_type === 'text'
                    ? { background: latest.bg_color }
                    : undefined
                }
              >
                {latest.media_type === 'image' && (
                  <img src={mediaUrl(latest.media_url)} alt={group.user.name} className="story-thumb" />
                )}
                {latest.media_type === 'video' && (
                  <video src={mediaUrl(latest.media_url)} className="story-thumb" muted />
                )}
                {latest.media_type === 'text' && (() => {
                  if (latest.text_content?.startsWith('__BONDLY_POST__:')) {
                    try {
                      const sp = JSON.parse(latest.text_content.slice('__BONDLY_POST__:'.length));
                      if (sp.mediaUrl && sp.mediaType === 'image') {
                        return <img src={mediaUrl(sp.mediaUrl)} alt={sp.authorName} className="story-thumb" />;
                      }
                      return <p className="story-thumb-text">🔁 {sp.authorName}: {sp.content.slice(0, 40)}</p>;
                    } catch {}
                  }
                  return <p className="story-thumb-text">{latest.text_content}</p>;
                })()}
              </div>
              <div
                className="story-avatar-ring"
                style={latest.audience === 'close_friends' ? { borderColor: '#22c55e' } : undefined}
              >
                <img src={group.user.avatar} alt={group.user.name} />
              </div>
              <span className="story-author-name">{group.user.name}</span>
            </button>
          );
        })}
      </div>

      {/* Create Story Modal */}
      {showCreate && (
        <div className="modal-overlay" onClick={() => setShowCreate(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Create Story</h3>
              <button className="icon-btn" onClick={() => setShowCreate(false)}>
                <X size={20} />
              </button>
            </div>
            <div className="story-mode-tabs">
              <button
                type="button"
                className={storyMode === 'text' ? 'active' : ''}
                onClick={() => setStoryMode('text')}
              >
                <Type size={16} /> Text Story
              </button>
              <label className={storyMode === 'media' ? 'active' : ''}>
                <Image size={16} /> Photo / Video
                <input type="file" accept="image/*,video/*" hidden onChange={handleFileChange} />
              </label>
            </div>

            <form onSubmit={handleCreateStory} className="modal-body">
              {storyMode === 'text' ? (
                <>
                  <div className="story-text-preview" style={{ background: bgColor }}>
                    <textarea
                      placeholder="Write something for your story..."
                      value={textContent}
                      onChange={(e) => setTextContent(e.target.value)}
                      maxLength={200}
                    />
                  </div>
                  <div className="gradient-picker">
                    {GRADIENTS.map((g) => (
                      <button
                        key={g}
                        type="button"
                        className={`gradient-dot ${bgColor === g ? 'selected' : ''}`}
                        style={{ background: g }}
                        onClick={() => setBgColor(g)}
                      />
                    ))}
                  </div>
                </>
              ) : (
                <div className="story-media-upload">
                  {mediaPreview ? (
                    mediaFile?.type.startsWith('video/') ? (
                      <video src={mediaPreview} controls className="preview-media" />
                    ) : (
                      <img src={mediaPreview} alt="Preview" className="preview-media" />
                    )
                  ) : (
                    <p className="muted">Select a photo or video above.</p>
                  )}
                  <input
                    type="text"
                    placeholder="Add a caption (optional)..."
                    value={textContent}
                    onChange={(e) => setTextContent(e.target.value)}
                  />
                </div>
              )}

              <button type="submit" className="btn-primary btn-full" disabled={uploading}>
                {uploading ? 'Sharing Story...' : 'Share to Story'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Story Viewer Modal */}
      {currentGroup && currentStory && (
        <div className="story-viewer-overlay" onClick={() => setActiveGroupIdx(null)}>
          <div className="story-viewer-box" onClick={(e) => e.stopPropagation()}>
            <div className="story-progress-bars">
              {currentGroup.stories.map((s, i) => (
                <div key={s.id} className="story-progress-track">
                  <div
                    className={`story-progress-fill ${
                      i < activeStoryIdx ? 'done' : i === activeStoryIdx ? 'active' : ''
                    }`}
                    style={i === activeStoryIdx ? { transitionDuration: `${storyDurationMs}ms` } : undefined}
                  />
                </div>
              ))}
            </div>

            <div className="story-viewer-header">
              <div
                className="story-viewer-user"
                onClick={() => {
                  setActiveGroupIdx(null);
                  onOpenProfile(currentGroup.user.id);
                }}
              >
                <img src={currentGroup.user.avatar} alt={currentGroup.user.name} />
                <div>
                  <strong>{currentGroup.user.name}</strong>
                  <span>{formatTimeAgo(currentStory.created_at)}</span>
                </div>
              </div>
              <div className="story-viewer-actions" style={{ zIndex: 25 }} onClick={(e) => e.stopPropagation()}>
                <button
                  type="button"
                  className="icon-btn-dark"
                  onClick={toggleStoryMute}
                  title={storyMuted ? 'Unmute Sound' : 'Mute Sound'}
                >
                  {storyMuted ? <VolumeX size={18} /> : <Volume2 size={18} />}
                </button>
                <button
                  type="button"
                  className="icon-btn-dark"
                  title="Share Story"
                  onClick={async () => {
                    setShowShareStory(true);
                    try {
                      const d = await apiRequest('/api/users/suggestions');
                      setSharePeers(d.users || []);
                    } catch {}
                  }}
                >
                  <Share2 size={18} />
                </button>
                {currentStory.user_id === user?.id && (
                  <>
                    <button className="icon-btn-dark" onClick={handleArchiveStory} title="Archive Story">
                      <Archive size={18} />
                    </button>
                    <button className="icon-btn-dark" onClick={handleDeleteStory} title="Delete Story">
                      <Trash2 size={18} />
                    </button>
                  </>
                )}
                <button className="icon-btn-dark" onClick={() => setActiveGroupIdx(null)}>
                  <X size={20} />
                </button>
              </div>
            </div>

            {currentStory.music?.audioUrl && (
              <div
                className={`story-music-pill ${storyMusicPlaying ? 'playing' : ''}`}
                onClick={() => {
                  if (storyMusicPlaying) {
                    storyAudioRef.current?.pause();
                    setStoryMusicPlaying(false);
                  } else {
                    const start = Number(currentStory.music.startSec || 0);
                    if (!storyAudioRef.current || storyAudioRef.current.src !== currentStory.music.audioUrl) {
                      storyAudioRef.current?.pause();
                      const a = new Audio(currentStory.music.audioUrl);
                      a.ontimeupdate = () => {
                        if (a.currentTime >= start + 30) a.currentTime = start;
                      };
                      a.onended = () => setStoryMusicPlaying(false);
                      storyAudioRef.current = a;
                    }
                    storyAudioRef.current.currentTime = start;
                    storyAudioRef.current.play().catch(() => {});
                    setStoryMusicPlaying(true);
                  }
                }}
              >
                <Music size={14} />
                <span>{currentStory.music.title} — {currentStory.music.artist}</span>
                {storyMusicPlaying ? <Pause size={14} /> : <Play size={14} />}
              </div>
            )}

            <div
              className="story-viewer-content"
              style={
                currentStory.media_type === 'text'
                  ? { background: currentStory.bg_color }
                  : undefined
              }
            >
              <button className="story-nav-btn left" onClick={handlePrevStory}>
                <ChevronLeft size={26} />
              </button>

              {currentStory.media_type === 'image' && (
                <img src={mediaUrl(currentStory.media_url)} alt="Story" className="story-full-media" />
              )}
              {currentStory.media_type === 'video' && (
                <video
                  ref={storyVideoRef}
                  src={mediaUrl(currentStory.media_url)}
                  controls
                  autoPlay
                  muted={storyMuted}
                  playsInline
                  className="story-full-media"
                />
              )}
              {currentStory.media_type === 'text' && (() => {
                if (currentStory.text_content?.startsWith('__BONDLY_POST__:')) {
                  try {
                    const sp = JSON.parse(currentStory.text_content.slice('__BONDLY_POST__:'.length));
                    return (
                      <div className="story-shared-post-card" onClick={(e) => e.stopPropagation()}>
                        <div className="story-shared-post-header">
                          {sp.authorAvatar && <img src={sp.authorAvatar} alt={sp.authorName} className="avatar-sm" />}
                          <div>
                            <strong>{sp.authorName}</strong>
                            <span> @{sp.authorUsername}</span>
                          </div>
                        </div>
                        {sp.mediaUrl && sp.mediaType === 'image' && (
                          <img src={mediaUrl(sp.mediaUrl)} alt="Shared post" className="story-shared-post-media" />
                        )}
                        {sp.mediaUrl && sp.mediaType === 'video' && (
                          <video src={mediaUrl(sp.mediaUrl)} controls autoPlay className="story-shared-post-media" />
                        )}
                        {sp.content && <p className="story-shared-post-text">{sp.content}</p>}
                      </div>
                    );
                  } catch {}
                }
                return (
                  <p
                    className="story-full-text"
                    style={
                      currentStory.layout
                        ? {
                            position: 'absolute',
                            left: `${currentStory.layout.textX ?? 50}%`,
                            top: `${currentStory.layout.textY ?? 50}%`,
                            transform: 'translate(-50%, -50%)',
                            fontSize: `${currentStory.layout.textSize ?? 20}px`,
                            width: '86%',
                            margin: 0
                          }
                        : undefined
                    }
                  >
                    {currentStory.text_content}
                  </p>
                );
              })()}
              {currentStory.media_type !== 'text' && currentStory.text_content && (
                <div
                  className="story-caption-overlay"
                  style={
                    currentStory.layout
                      ? {
                          left: `${currentStory.layout.textX ?? 50}%`,
                          top: `${currentStory.layout.textY ?? 50}%`,
                          bottom: 'auto',
                          transform: 'translate(-50%, -50%)',
                          fontSize: `${currentStory.layout.textSize ?? 18}px`
                        }
                      : undefined
                  }
                >
                  {currentStory.text_content}
                </div>
              )}

              {/* Interactive Story Stickers */}
              <div
                className="story-stickers-overlay"
                style={
                  currentStory.layout
                    ? {
                        left: `${currentStory.layout.stickerX ?? 50}%`,
                        top: `${currentStory.layout.stickerY ?? 75}%`,
                        bottom: 'auto',
                        transform: `translate(-50%, -50%) scale(${currentStory.layout.stickerScale ?? 1})`
                      }
                    : undefined
                }
              >
                {currentStory.sticker_poll_q && (
                  <div className="story-sticker-card">
                    <strong>📊 {currentStory.sticker_poll_q}</strong>
                    <div className="story-sticker-poll-opts">
                      {(currentStory.sticker_poll_opts || []).map((opt, idx) => {
                        const votesObj = currentStory.sticker_poll_votes || {};
                        const count = Object.values(votesObj).filter((v) => v === idx).length;
                        return (
                          <button
                            key={opt}
                            type="button"
                            onClick={async () => {
                              await apiRequest(`/api/phase3/stories/${currentStory.id}/vote`, {
                                method: 'POST',
                                body: JSON.stringify({ optionIndex: idx })
                              }).catch(() => {});
                              setFeedbackMsg(`Voted: ${opt}`);
                              loadStories();
                            }}
                          >
                            {opt} ({count})
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {currentStory.countdown_label && (
                  <div className="story-sticker-pill">
                    ⏳ {currentStory.countdown_label} · 24h Countdown
                  </div>
                )}

                {currentStory.link_url && (
                  <a
                    href={currentStory.link_url}
                    target="_blank"
                    rel="noreferrer"
                    className="story-sticker-pill"
                  >
                    🔗 {currentStory.link_url.replace(/^https?:\/\//, '').slice(0, 28)}
                  </a>
                )}

                <div className="story-emoji-slider-wrap">
                  <span>Rate Vibe 🔥</span>
                  <input
                    type="range"
                    min="0"
                    max="100"
                    defaultValue="80"
                    onMouseUp={async (e) => {
                      const val = e.target.value;
                      await apiRequest(`/api/phase3/stories/${currentStory.id}/slider`, {
                        method: 'POST',
                        body: JSON.stringify({ value: val })
                      }).catch(() => {});
                      setFeedbackMsg(`Rated ${val}% 🔥`);
                    }}
                  />
                </div>
              </div>

              <button className="story-nav-btn right" onClick={handleNextStory}>
                <ChevronRight size={26} />
              </button>
            </div>

            {feedbackMsg && <div className="story-feedback-pill">{feedbackMsg}</div>}

            {(currentStory.user_id === user?.id || currentStory.reactions?.length > 0 || currentStory.replies?.length > 0) && (
              <button
                type="button"
                className="story-stats-strip"
                style={{
                  position: 'relative',
                  zIndex: 25,
                  cursor: 'pointer',
                  border: 'none',
                  width: 'fit-content',
                  margin: '0 auto 6px'
                }}
                onClick={(e) => {
                  e.stopPropagation();
                  setShowActivity((s) => !s);
                }}
              >
                <span>❤️ {currentStory.reactions?.length || 0}</span>
                <span>💬 {currentStory.replies?.length || 0}</span>
                <span style={{ opacity: 0.85, fontSize: 11 }}>· Tap to view activity</span>
              </button>
            )}

            {showActivity && (
              <div
                onClick={(e) => e.stopPropagation()}
                style={{
                  position: 'absolute',
                  left: 12,
                  right: 12,
                  bottom: 84,
                  maxHeight: '55vh',
                  overflowY: 'auto',
                  background: 'var(--bg-card, #111827)',
                  color: 'var(--text, #fff)',
                  borderRadius: 14,
                  padding: 14,
                  zIndex: 40,
                  boxShadow: '0 12px 32px rgba(0,0,0,0.45)',
                  border: '1px solid var(--border, rgba(255,255,255,0.12))'
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                  <strong>Story Activity</strong>
                  <button type="button" className="icon-btn" onClick={() => setShowActivity(false)}>
                    <X size={16} />
                  </button>
                </div>

                {currentStory.sticker_poll_q && (
                  <div style={{ marginBottom: 12, paddingBottom: 8, borderBottom: '1px solid var(--border, rgba(255,255,255,0.1))' }}>
                    <strong style={{ fontSize: 13 }}>📊 {currentStory.sticker_poll_q}</strong>
                    {(currentStory.sticker_poll_opts || []).map((opt, idx) => {
                      const votesObj = currentStory.sticker_poll_votes || {};
                      const total = Object.keys(votesObj).length;
                      const count = Object.values(votesObj).filter((v) => v === idx).length;
                      const pct = total > 0 ? Math.round((count / total) * 100) : 0;
                      return (
                        <div key={opt} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginTop: 4 }}>
                          <span>{opt}</span>
                          <span className="muted">{pct}% ({count})</span>
                        </div>
                      );
                    })}
                  </div>
                )}

                <div style={{ marginBottom: 12 }}>
                  <strong style={{ fontSize: 13, display: 'block', marginBottom: 6 }}>
                    Reactions ({currentStory.reactions?.length || 0})
                  </strong>
                  {!currentStory.reactions?.length ? (
                    <p className="muted" style={{ fontSize: 12 }}>No reactions yet.</p>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                      {currentStory.reactions.map((r) => (
                        <div key={r.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: 13 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                            <img src={mediaUrl(r.avatar)} alt={r.name} className="avatar-xs" />
                            <span>{r.name}</span>
                          </div>
                          <span>{r.type}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div>
                  <strong style={{ fontSize: 13, display: 'block', marginBottom: 6 }}>
                    Replies & Comments ({currentStory.replies?.length || 0})
                  </strong>
                  {!currentStory.replies?.length ? (
                    <p className="muted" style={{ fontSize: 12 }}>No replies yet.</p>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                      {currentStory.replies.map((rep) => (
                        <div key={rep.id} style={{ display: 'flex', alignItems: 'flex-start', gap: 8, fontSize: 13 }}>
                          <img src={mediaUrl(rep.avatar)} alt={rep.name} className="avatar-xs" />
                          <div>
                            <strong>{rep.name}</strong>
                            <div style={{ fontSize: 12 }}>{rep.text}</div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            <div className="story-viewer-footer" style={{ position: 'relative', zIndex: 25 }}>
              <div className="story-emoji-bar">
                {STORY_EMOJIS.map((emoji) => (
                  <button key={emoji} type="button" onClick={() => handleReactStory(emoji)}>
                    {emoji}
                  </button>
                ))}
              </div>
              <form className="story-reply-form" onSubmit={handleReplyStory}>
                <input
                  type="text"
                  placeholder={`Reply to ${currentGroup.user.name}...`}
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                />
                <button type="submit" className="icon-btn-primary">
                  <Send size={16} />
                </button>
              </form>
            </div>

            {showShareStory && (
              <div
                onClick={(e) => e.stopPropagation()}
                style={{
                  position: 'absolute',
                  left: 12,
                  right: 12,
                  bottom: 84,
                  maxHeight: '50vh',
                  overflowY: 'auto',
                  background: 'var(--bg-card, #111827)',
                  color: 'var(--text, #fff)',
                  borderRadius: 14,
                  padding: 14,
                  zIndex: 45,
                  boxShadow: '0 12px 32px rgba(0,0,0,0.45)',
                  border: '1px solid var(--border, rgba(255,255,255,0.12))'
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                  <strong>Share Story to Chat</strong>
                  <button type="button" className="icon-btn" onClick={() => setShowShareStory(false)}>
                    <X size={16} />
                  </button>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <button
                    type="button"
                    className="btn-secondary btn-sm"
                    onClick={async () => {
                      const payload = `Shared ${currentGroup.user.name}'s story: ${currentStory.text_content || currentStory.media_url || ''}`.trim();
                      const fd = new FormData();
                      fd.append('content', payload);
                      await apiRequest(`/api/messages/${user.id}`, { method: 'POST', body: fd });
                      setShowShareStory(false);
                      setFeedbackMsg('Saved to My Chat!');
                    }}
                  >
                    Send to My Chat (You)
                  </button>
                  {sharePeers.map((peer) => (
                    <div key={peer.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: 13 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <img src={mediaUrl(peer.avatar)} alt={peer.name} className="avatar-xs" />
                        <span>{peer.name}</span>
                      </div>
                      <button
                        type="button"
                        className="btn-primary btn-xs"
                        onClick={async () => {
                          const payload = `Shared ${currentGroup.user.name}'s story: ${currentStory.text_content || currentStory.media_url || ''}`.trim();
                          const fd = new FormData();
                          fd.append('content', payload);
                          await apiRequest(`/api/messages/${peer.id}`, { method: 'POST', body: fd });
                          setShowShareStory(false);
                          setFeedbackMsg(`Shared to ${peer.name}!`);
                        }}
                      >
                        Send
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
