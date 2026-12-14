import React, { useState, useRef, useEffect } from 'react';
import { apiRequest, formatTimeAgo, mediaUrl } from '../api';
import { extractSocialEmbed } from '../utils/embedLinks';
import { trackEvent, sendMlFeedback } from '../utils/telemetry';
import { useAuth } from '../context/AuthContext';
import {
  ThumbsUp,
  MessageSquare,
  Share2,
  MoreHorizontal,
  Edit3,
  Trash2,
  Send,
  CornerDownRight,
  Copy,
  Check,
  BadgeCheck,
  MapPin,
  FlaskConical,
  Sparkles,
  EyeOff,
  Flame,
  SmilePlus,
  Music,
  Play,
  Pause,
  ChevronLeft,
  ChevronRight,
  X,
  Bookmark,
  Flag,
  Archive
} from 'lucide-react';

const REACTIONS = [
  { type: 'like', emoji: '👍', label: 'Like' },
  { type: 'love', emoji: '❤️', label: 'Love' },
  { type: 'haha', emoji: '😂', label: 'Haha' },
  { type: 'wow', emoji: '😮', label: 'Wow' },
  { type: 'sad', emoji: '😢', label: 'Sad' },
  { type: 'angry', emoji: '😡', label: 'Angry' }
];

const EMOJI_MAP = Object.fromEntries(REACTIONS.map((r) => [r.type, r.emoji]));

export default function PostCard({ post: initialPost, onUpdated, onDeleted, onOpenProfile }) {
  const { user } = useAuth();
  const [post, setPost] = useState(initialPost);
  const [showMenu, setShowMenu] = useState(false);
  const [editing, setEditing] = useState(false);
  const [editContent, setEditContent] = useState(post.content);
  const [showReactions, setShowReactions] = useState(false);
  const [showReactorsModal, setShowReactorsModal] = useState(false);
  const [showComments, setShowComments] = useState(false);
  const [commentText, setCommentText] = useState('');
  const [replyingTo, setReplyingTo] = useState(null);
  const [replyText, setReplyText] = useState('');
  const [showShareModal, setShowShareModal] = useState(false);
  const [shareCaption, setShareCaption] = useState('');
  const [copied, setCopied] = useState(false);
  const [doubleTapHeart, setDoubleTapHeart] = useState(false);
  const [dismissedByMl, setDismissedByMl] = useState(false);
  const [captionExpanded, setCaptionExpanded] = useState(false);
  const [zoomedMedia, setZoomedMedia] = useState(false);
  const [sharePeers, setSharePeers] = useState([]);
  const [sentPeerIds, setSentPeerIds] = useState([]);
  const [storyShared, setStoryShared] = useState(false);
  const [musicPlaying, setMusicPlaying] = useState(false);
  const [slideIdx, setSlideIdx] = useState(0);
  const [resolvedEmbed, setResolvedEmbed] = useState(null);
  const touchStartXRef = useRef(null);
  const longPressTimerRef = useRef(null);
  const longPressedRef = useRef(false);
  const musicAudioRef = useRef(null);

  const detectedEmbed = extractSocialEmbed(post.content);

  useEffect(() => {
    if (!detectedEmbed?.needsResolve || !detectedEmbed.originalUrl) {
      setResolvedEmbed(null);
      return;
    }
    let active = true;
    apiRequest(`/api/phase3/resolve-embed?url=${encodeURIComponent(detectedEmbed.originalUrl)}`)
      .then((d) => {
        if (active && d?.embedUrl) setResolvedEmbed(d);
      })
      .catch(() => {});
    return () => { active = false; };
  }, [detectedEmbed?.originalUrl]);

  useEffect(() => {
    return () => {
      musicAudioRef.current?.pause();
    };
  }, []);

  const togglePostMusic = () => {
    if (!post.music?.audioUrl) return;
    if (musicPlaying) {
      musicAudioRef.current?.pause();
      setMusicPlaying(false);
      return;
    }
    const start = Number(post.music.startSec || 0);
    const clipLen = Math.min(60, Number(post.music.clipDuration || 30));
    if (!musicAudioRef.current) {
      const a = new Audio(post.music.audioUrl);
      a.ontimeupdate = () => {
        if (a.currentTime >= start + clipLen) a.currentTime = start;
      };
      a.onended = () => setMusicPlaying(false);
      musicAudioRef.current = a;
    }
    if (musicAudioRef.current.currentTime < start || musicAudioRef.current.currentTime >= start + clipLen) {
      musicAudioRef.current.currentTime = start;
    }
    musicAudioRef.current.play().catch(() => {});
    setMusicPlaying(true);
  };

  const cardRef = useRef(null);
  const enterTimeRef = useRef(null);
  const maxWatchPctRef = useRef(0);
  const videoEndedCountRef = useRef(0);
  const unmuteTrackedRef = useRef(false);
  const hadTypedCommentRef = useRef(false);

  // Real-time dwell & skip telemetry via IntersectionObserver
  useEffect(() => {
    const el = cardRef.current;
    if (!el || !post?.id) return;

    const flushDwell = () => {
      if (!enterTimeRef.current) return;
      const dwellMs = Date.now() - enterTimeRef.current;
      enterTimeRef.current = null;
      if (dwellMs < 350) return; // ignore micro-scroll flickers
      trackEvent({
        event_type: dwellMs < 1000 ? 'fast_swipe' : dwellMs < 1300 ? 'skip' : 'dwell',
        entity_type: post.category || 'post',
        entity_id: post.id,
        dwell_ms: dwellMs,
        watch_pct: maxWatchPctRef.current,
        metadata: {
          creatorId: post.user_id,
          topics: post.mlMeta?.topics,
          mood: post.mlMeta?.mood
        }
      });
    };

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting && entry.intersectionRatio >= 0.5) {
            if (!enterTimeRef.current) enterTimeRef.current = Date.now();
          } else {
            flushDwell();
          }
        }
      },
      { threshold: [0.15, 0.5] }
    );

    observer.observe(el);
    return () => {
      observer.disconnect();
      flushDwell();
    };
  }, [post.id]);

  const handleLessLikeThis = async () => {
    setDismissedByMl(true);
    try {
      await sendMlFeedback({ postId: post.id, action: 'less' });
    } catch {}
  };

  const handleDoubleTapLike = () => {
    setDoubleTapHeart(true);
    setTimeout(() => setDoubleTapHeart(false), 750);
    if (!post.userReaction) {
      handleReact('love');
    }
  };

  const handleVotePoll = async (optionIndex) => {
    try {
      const data = await apiRequest(`/api/phase3/posts/${post.id}/vote`, {
        method: 'POST',
        body: JSON.stringify({ optionIndex })
      });
      setPost(data.post);
      onUpdated?.(data.post);
    } catch {}
  };

  const handlePublishTrial = async () => {
    try {
      const data = await apiRequest(`/api/phase3/posts/${post.id}/publish-trial`, { method: 'POST' });
      setPost(data.post);
      onUpdated?.(data.post);
    } catch {}
  };

  // Sync if parent updates post
  React.useEffect(() => {
    setPost(initialPost);
  }, [initialPost]);

  const isOwner = user?.id === post.user_id;

  const handleReact = async (type) => {
    setShowReactions(false);
    const prevPost = post;
    const isToggleOff = post.userReaction === type;
    // Optimistic UI update for instant mobile feedback
    setPost((p) => ({
      ...p,
      userReaction: isToggleOff ? null : type,
      totalReactions: Math.max(0, (p.totalReactions || 0) + (isToggleOff ? -1 : p.userReaction ? 0 : 1))
    }));
    try {
      const data = await apiRequest(`/api/posts/${post.id}/react`, {
        method: 'POST',
        body: JSON.stringify({ type })
      });
      setPost(data.post);
      onUpdated?.(data.post);
    } catch (err) {
      setPost(prevPost);
      alert(err.message || 'Could not update reaction');
    }
  };

  const openShareModal = async () => {
    setShowShareModal(true);
    setStoryShared(false);
    try {
      const d = await apiRequest('/api/users/suggestions');
      setSharePeers((d.users || []).slice(0, 8));
    } catch {}
  };

  const buildSharedPostPayload = () =>
    `__BONDLY_POST__:${JSON.stringify({
      id: post.id,
      authorId: post.author?.id || post.user_id,
      authorName: post.author?.name || 'Bondly User',
      authorUsername: post.author?.username || 'bondly',
      authorAvatar: post.author?.avatar || '',
      content: post.content || '',
      mediaUrl: post.media_url || (post.media_urls && post.media_urls[0]) || '',
      mediaType: post.media_type || (post.media_urls?.length ? 'image' : ''),
      category: post.category || 'post'
    })}`;

  const handleSendToBondlyUser = async (peer) => {
    try {
      const fd = new FormData();
      fd.append('content', buildSharedPostPayload());
      await apiRequest(`/api/messages/${peer.id}`, { method: 'POST', body: fd });
      setSentPeerIds((prev) => [...prev, peer.id]);
      trackEvent({
        event_type: 'dm_share',
        entity_type: post.category || 'post',
        entity_id: post.id,
        metadata: { creatorId: post.user_id, topics: post.mlMeta?.topics, mood: post.mlMeta?.mood }
      });
    } catch (err) {
      alert(err.message || 'Failed to send');
    }
  };

  const handleShareToStory = async () => {
    try {
      const fd = new FormData();
      fd.append('mediaType', 'text');
      fd.append('textContent', buildSharedPostPayload());
      fd.append('bgColor', 'linear-gradient(135deg, #4f46e5, #ec4899)');
      await apiRequest('/api/stories', { method: 'POST', body: fd });
      setStoryShared(true);
    } catch (err) {
      alert(err.message || 'Failed to share to story');
    }
  };

  const handleSaveEdit = async () => {
    try {
      const data = await apiRequest(`/api/posts/${post.id}`, {
        method: 'PUT',
        body: JSON.stringify({ content: editContent })
      });
      setPost(data.post);
      setEditing(false);
      onUpdated?.(data.post);
    } catch (err) {
      alert(err.message);
    }
  };

  const handleDelete = async () => {
    if (!window.confirm('Delete this post?')) return;
    try {
      await apiRequest(`/api/posts/${post.id}`, { method: 'DELETE' });
      onDeleted?.(post.id);
    } catch (err) {
      alert(err.message);
    }
  };

  const handleAddComment = async (e, parentId = null) => {
    e.preventDefault();
    const text = parentId ? replyText : commentText;
    if (!text.trim()) return;
    try {
      const data = await apiRequest(`/api/posts/${post.id}/comments`, {
        method: 'POST',
        body: JSON.stringify({ content: text, parentId })
      });
      setPost(data.post);
      if (parentId) {
        setReplyText('');
        setReplyingTo(null);
      } else {
        setCommentText('');
        setShowComments(true);
      }
      onUpdated?.(data.post);
    } catch (err) {
      alert(err.message);
    }
  };

  const handleDeleteComment = async (commentId) => {
    try {
      const data = await apiRequest(`/api/posts/${post.id}/comments/${commentId}`, {
        method: 'DELETE'
      });
      setPost(data.post);
      onUpdated?.(data.post);
    } catch (err) {
      alert(err.message);
    }
  };

  const handleReactComment = async (commentId) => {
    try {
      const data = await apiRequest(`/api/posts/${post.id}/comments/${commentId}/react`, {
        method: 'POST'
      });
      setPost(data.post);
      onUpdated?.(data.post);
    } catch (err) {
      console.error(err);
    }
  };

  const handleSharePost = async (e) => {
    e.preventDefault();
    try {
      await apiRequest(`/api/posts/${post.id}/share`, {
        method: 'POST',
        body: JSON.stringify({ caption: shareCaption })
      });
      setShowShareModal(false);
      setShareCaption('');
      setPost((prev) => ({ ...prev, shares_count: (prev.shares_count || 0) + 1 }));
    } catch (err) {
      alert(err.message);
    }
  };

  const handleCopyLink = () => {
    navigator.clipboard?.writeText(`${window.location.origin}/?post=${post.id}`);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const activeReactionObj = REACTIONS.find((r) => r.type === post.userReaction);
  const topEmojis = Object.keys(post.reactionCounts || {}).slice(0, 3);

  if (dismissedByMl) {
    return (
      <article className="card post-card ml-dismissed-card">
        <span className="muted">🧠 Got it — Bondly AI will show less like this.</span>
        <button type="button" className="btn-ghost btn-sm" onClick={() => setDismissedByMl(false)}>
          Show anyway
        </button>
        {showReactorsModal && (
        <div className="modal-backdrop" onClick={() => setShowReactorsModal(false)}>
          <div className="modal-card modal-sm" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Reactions ({post.totalReactions || 0})</h3>
              <button type="button" className="icon-btn" onClick={() => setShowReactorsModal(false)}>
                <X size={18} />
              </button>
            </div>
            <div className="modal-body" style={{ maxHeight: '320px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {(post.reactions || []).map((r) => (
                <div
                  key={`${r.user_id}-${r.type}`}
                  style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer' }}
                  onClick={() => {
                    setShowReactorsModal(false);
                    onOpenProfile?.(r.user_id);
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <img src={mediaUrl(r.avatar)} alt={r.name} className="avatar-sm" />
                    <strong>{r.name}</strong>
                  </div>
                  <span style={{ fontSize: '1.15rem' }}>{EMOJI_MAP[r.type] || '👍'}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </article>
    );
  }

  const openMentionedProfile = async (handle) => {
    try {
      const d = await apiRequest(`/api/users/handle/${encodeURIComponent(handle)}`);
      if (d.user?.id) onOpenProfile?.(d.user.id);
    } catch {}
  };

  const renderRichText = (txt) => {
    if (!txt) return null;
    const parts = String(txt).split(/(@[a-zA-Z0-9._]{2,30}|#[a-zA-Z0-9_]{2,40})/g);
    return parts.map((part, idx) => {
      if (part.startsWith('@') && part.length > 1) {
        const handle = part.slice(1);
        return (
          <button
            key={idx}
            type="button"
            className="btn-link-inline"
            style={{ color: 'var(--accent)', fontWeight: 600 }}
            onClick={(e) => {
              e.stopPropagation();
              openMentionedProfile(handle);
            }}
          >
            {part}
          </button>
        );
      }
      if (part.startsWith('#') && part.length > 1) {
        return (
          <button
            key={idx}
            type="button"
            className="btn-link-inline"
            style={{ color: 'var(--accent)', fontWeight: 600 }}
            onClick={(e) => {
              e.stopPropagation();
              window.dispatchEvent(new CustomEvent('bondly:search-tag', { detail: { tag: part } }));
            }}
          >
            {part}
          </button>
        );
      }
      return <React.Fragment key={idx}>{part}</React.Fragment>;
    });
  };

  return (
    <article ref={cardRef} className="card post-card">
      <div className="post-header">
        <div className="post-author" onClick={() => onOpenProfile?.(post.author?.id)}>
          <img src={post.author?.avatar} alt={post.author?.name} className="avatar-md" />
          <div>
            <h4>
              {post.author?.name}
              {!!post.author?.verified_human && (
                <BadgeCheck size={15} className="verified-human-icon" title="Verified Human" />
              )}
              {post.collabAuthor && (
                <span className="collab-badge"> × {post.collabAuthor.name}</span>
              )}
            </h4>
            <span className="post-time">
              @{post.author?.username} · {formatTimeAgo(post.created_at)}
              {post.updated_at > post.created_at + 1000 ? ' (edited)' : ''}
              <span className={`category-tag tag-${post.category || 'post'}`}>
                {post.category === 'vibe' ? 'Vibe' : post.category === 'fragment' ? 'Fragment' : 'Post'}
              </span>
              {!!post.is_trial && (
                <span className="category-tag tag-trial">
                  <FlaskConical size={11} /> Trial
                </span>
              )}
              {post.feeling && <span className="muted"> · {post.feeling}</span>}
              {post.location_tag && (
                <span className="muted">
                  {' '}· <MapPin size={11} /> {post.location_tag}
                </span>
              )}
            </span>
          </div>
        </div>

        {isOwner ? (
          <div className="post-owner-actions">
            <button
              className="icon-btn"
              title="Boost / Heat this post in ML feed"
              onClick={async () => {
                try {
                  await apiRequest(`/api/ml/boost/${post.id}`, {
                    method: 'POST',
                    body: JSON.stringify({ factor: 2.4 })
                  });
                  setPost((prev) => ({
                    ...prev,
                    mlMeta: { ...(prev.mlMeta || {}), isBoosted: true, reason: `🔥 Boosted · ${prev.mlMeta?.matchScore || 95}% Match` }
                  }));
                } catch {}
              }}
            >
              <Flame size={16} />
            </button>
            <button
              className="icon-btn"
              title="Edit Post"
              onClick={() => {
                setEditing(!editing);
                setEditContent(post.content);
              }}
            >
              <Edit3 size={16} />
            </button>
            <button
              className="icon-btn"
              title={post.is_archived ? 'Unarchive (Restore)' : 'Archive (Hide from profile)'}
              onClick={async () => {
                try {
                  const d = await apiRequest(`/api/posts/${post.id}/archive`, { method: 'POST' });
                  if (d.archived) {
                    onDeleted?.(post.id);
                  } else {
                    onUpdated?.(d.post);
                  }
                } catch (err) {
                  alert(err.message || 'Failed to update archive');
                }
              }}
            >
              <Archive size={16} />
            </button>
            <button
              className="icon-btn danger-icon"
              title="Delete Post"
              onClick={handleDelete}
            >
              <Trash2 size={16} />
            </button>
          </div>
        ) : (
          <div className="post-owner-actions">
            <button
              className="icon-btn"
              title="Not interested / Less like this"
              onClick={handleLessLikeThis}
            >
              <EyeOff size={15} />
            </button>
            <button
              className="icon-btn"
              title="Report post"
              onClick={async () => {
                const reason = window.prompt('Why are you reporting this post?', 'Spam or inappropriate content');
                if (!reason) return;
                try {
                  await apiRequest(`/api/posts/${post.id}/report`, {
                    method: 'POST',
                    body: JSON.stringify({ reason })
                  });
                  alert('Report submitted. Thank you!');
                } catch (err) {
                  alert(err.message || 'Failed to report');
                }
              }}
            >
              <Flag size={15} />
            </button>
          </div>
        )}
      </div>

      {post.mlMeta?.reason && (
        <div className={`ml-reason-pill ${post.mlMeta.doomScrollGuard ? 'guard' : ''}`}>
          <Sparkles size={12} />
          <span>{post.mlMeta.reason}</span>
        </div>
      )}

      {post.music?.audioUrl && (
        <div className={`post-music-pill ${musicPlaying ? 'playing' : ''}`} onClick={togglePostMusic}>
          {post.music.coverUrl ? (
            <img src={post.music.coverUrl} alt={post.music.title} className="post-music-cover" />
          ) : (
            <Music size={15} />
          )}
          <div className="post-music-info">
            <strong>{post.music.title}</strong>
            <span>{post.music.artist}</span>
          </div>
          <button type="button" className="icon-btn-circle">
            {musicPlaying ? <Pause size={14} /> : <Play size={14} />}
          </button>
        </div>
      )}

      {post.ama_question && (
        <div className="ama-card-box">
          <span className="ama-pill">AMA / Q&amp;A</span>
          <strong>{post.ama_question}</strong>
        </div>
      )}

      {editing ? (
        <div className="edit-post-box">
          <textarea
            rows={3}
            value={editContent}
            onChange={(e) => setEditContent(e.target.value)}
          />
          <div className="edit-post-actions">
            <button className="btn-ghost btn-sm" onClick={() => setEditing(false)}>
              Cancel
            </button>
            <button className="btn-primary btn-sm" onClick={handleSaveEdit}>
              Save
            </button>
          </div>
        </div>
      ) : (
        post.content && (
          <p className="post-content">
            {post.content.length > 180 && !captionExpanded ? (
              <>
                {renderRichText(post.content.slice(0, 180))}...{' '}
                <button
                  type="button"
                  className="btn-link-inline"
                  onClick={() => {
                    setCaptionExpanded(true);
                    trackEvent({
                      event_type: 'caption_expand',
                      entity_type: post.category || 'post',
                      entity_id: post.id,
                      metadata: { creatorId: post.user_id, topics: post.mlMeta?.topics }
                    });
                  }}
                >
                  See more
                </button>
              </>
            ) : (
              renderRichText(post.content)
            )}
          </p>
        )
      )}

      {(() => {
        const embed = resolvedEmbed || (detectedEmbed?.embedUrl ? detectedEmbed : null);
        if (!embed || post.media_url || (post.media_urls && post.media_urls.length > 0)) return null;
        return (
          <div className="post-embed-card">
            <iframe
              src={embed.embedUrl}
              title={embed.label}
              className={`post-embed-frame ${embed.provider === 'instagram' ? 'ig-frame' : 'yt-frame'}`}
              allow="autoplay; clipboard-write; encrypted-media; picture-in-picture; web-share"
              allowFullScreen
              loading="lazy"
            />
            <a
              href={embed.resolvedUrl || embed.originalUrl || detectedEmbed?.originalUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="post-embed-link"
            >
              Open on {embed.provider === 'instagram' ? 'Instagram' : 'YouTube'} ↗
            </a>
          </div>
        );
      })()}

      {post.media_urls && post.media_urls.length > 1 ? (
        <div
          className="post-carousel"
          onDoubleClick={handleDoubleTapLike}
          onTouchStart={(e) => { touchStartXRef.current = e.touches?.[0]?.clientX ?? null; }}
          onTouchEnd={(e) => {
            if (touchStartXRef.current === null) return;
            const endX = e.changedTouches?.[0]?.clientX ?? touchStartXRef.current;
            const diff = touchStartXRef.current - endX;
            touchStartXRef.current = null;
            if (diff > 40 && slideIdx < post.media_urls.length - 1) setSlideIdx((i) => i + 1);
            else if (diff < -40 && slideIdx > 0) setSlideIdx((i) => i - 1);
          }}
        >
          <div
            className="post-carousel-track"
            style={{ transform: `translateX(-${slideIdx * 100}%)` }}
          >
            {post.media_urls.map((u, idx) => (
              <div key={idx} className="post-carousel-slide">
                <img src={mediaUrl(u)} alt={`Slide ${idx + 1}`} onError={(e) => { e.currentTarget.style.display = 'none'; }} />
              </div>
            ))}
          </div>
          <span className="post-carousel-counter">
            {slideIdx + 1} / {post.media_urls.length}
          </span>
          {slideIdx > 0 && (
            <button
              type="button"
              className="post-carousel-arrow left"
              onClick={(e) => { e.stopPropagation(); setSlideIdx((i) => Math.max(0, i - 1)); }}
              aria-label="Previous photo"
            >
              <ChevronLeft size={18} />
            </button>
          )}
          {slideIdx < post.media_urls.length - 1 && (
            <button
              type="button"
              className="post-carousel-arrow right"
              onClick={(e) => { e.stopPropagation(); setSlideIdx((i) => Math.min(post.media_urls.length - 1, i + 1)); }}
              aria-label="Next photo"
            >
              <ChevronRight size={18} />
            </button>
          )}
          <div className="post-carousel-dots">
            {post.media_urls.map((_, idx) => (
              <button
                key={idx}
                type="button"
                className={`post-carousel-dot ${idx === slideIdx ? 'active' : ''}`}
                onClick={(e) => { e.stopPropagation(); setSlideIdx(idx); }}
                aria-label={`Go to slide ${idx + 1}`}
              />
            ))}
          </div>
          {doubleTapHeart && <div className="double-tap-heart">❤️</div>}
        </div>
      ) : (
        post.media_url && post.media_type === 'image' && (
          <div className="post-media-wrap" onDoubleClick={handleDoubleTapLike} style={{ position: 'relative' }}>
            <img
              src={mediaUrl(post.media_url)}
              alt="Post media"
              className={`post-media ${zoomedMedia ? 'zoomed-media' : ''}`}
              onError={(e) => { e.currentTarget.style.display = 'none'; }}
              onClick={() => {
                const next = !zoomedMedia;
                setZoomedMedia(next);
                if (next) {
                  trackEvent({
                    event_type: 'image_zoom',
                    entity_type: post.category || 'post',
                    entity_id: post.id,
                    metadata: { creatorId: post.user_id, topics: post.mlMeta?.topics }
                  });
                }
              }}
              style={{ cursor: 'zoom-in' }}
            />
            {doubleTapHeart && <div className="double-tap-heart">❤️</div>}
          </div>
        )
      )}

      {(() => {
        const embed = resolvedEmbed || (detectedEmbed?.embedUrl ? detectedEmbed : null);
        if (!embed || post.media_url || (post.media_urls && post.media_urls.length > 0)) return null;
        return (
          <div className="post-embed-card">
            <iframe
              src={embed.embedUrl}
              title={embed.label}
              className={`post-embed-frame ${embed.provider === 'instagram' ? 'ig-frame' : 'yt-frame'}`}
              allow="autoplay; clipboard-write; encrypted-media; picture-in-picture; web-share"
              allowFullScreen
              loading="lazy"
            />
            <a
              href={embed.resolvedUrl || embed.originalUrl || detectedEmbed?.originalUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="post-embed-link"
            >
              Open on {embed.provider === 'instagram' ? 'Instagram' : 'YouTube'} ↗
            </a>
          </div>
        );
      })()}

      {post.media_url && post.media_type === 'video' && (
        <div className="post-media-wrap">
          <video
            src={mediaUrl(post.media_url)}
            controls
            className="post-media"
            onVolumeChange={(e) => {
              if (!e.currentTarget.muted && !unmuteTrackedRef.current) {
                unmuteTrackedRef.current = true;
                trackEvent({
                  event_type: 'video_unmute',
                  entity_type: post.category || 'vibe',
                  entity_id: post.id,
                  metadata: { creatorId: post.user_id, topics: post.mlMeta?.topics }
                });
              }
            }}
            onTimeUpdate={(e) => {
              const v = e.currentTarget;
              if (v.duration > 0) {
                const pct = Math.round((v.currentTime / v.duration) * 100);
                if (pct > maxWatchPctRef.current) maxWatchPctRef.current = pct;
              }
            }}
            onEnded={() => {
              videoEndedCountRef.current += 1;
              maxWatchPctRef.current = 100;
              trackEvent({
                event_type: videoEndedCountRef.current > 1 ? 'vibe_replay' : 'vibe_watch',
                entity_type: post.category || 'vibe',
                entity_id: post.id,
                watch_pct: 100,
                metadata: {
                  creatorId: post.user_id,
                  topics: post.mlMeta?.topics,
                  mood: post.mlMeta?.mood
                }
              });
            }}
          />
        </div>
      )}

      {!!post.is_trial && isOwner && (
        <div className="trial-banner">
          <span>🧪 Trial Vibe — currently testing with non-followers</span>
          <button type="button" className="btn-primary btn-sm" onClick={handlePublishTrial}>
            Share to Everyone
          </button>
        </div>
      )}

      {post.poll_question && (
        <div className="poll-box" style={{ marginBottom: '12px' }}>
          <strong>📊 {post.poll_question}</strong>
          {(post.poll_options || []).map((opt, idx) => {
            const votesObj = post.poll_votes || {};
            const total = Object.keys(votesObj).length;
            const count = Object.values(votesObj).filter((v) => v === idx).length;
            const pct = total > 0 ? Math.round((count / total) * 100) : 0;
            const voted = votesObj[user?.id] === idx;
            return (
              <button
                key={opt}
                type="button"
                className={`poll-option-btn ${voted ? 'voted' : ''}`}
                onClick={() => handleVotePoll(idx)}
              >
                <span>{opt}</span>
                <span>{pct}% ({count})</span>
              </button>
            );
          })}
        </div>
      )}

      {post.sharedPost && (
        <div className="shared-post-embed" onClick={() => onOpenProfile?.(post.sharedPost.author?.id)}>
          <div className="shared-post-header">
            <img src={post.sharedPost.author?.avatar} alt={post.sharedPost.author?.name} className="avatar-xs" />
            <strong>{post.sharedPost.author?.name}</strong>
            <span>· {formatTimeAgo(post.sharedPost.created_at)}</span>
          </div>
          {post.sharedPost.content && <p>{post.sharedPost.content}</p>}
          {post.sharedPost.media_url && post.sharedPost.media_type === 'image' && (
            <img src={post.sharedPost.media_url} alt="Shared" className="shared-media" />
          )}
          {post.sharedPost.media_url && post.sharedPost.media_type === 'video' && (
            <video src={post.sharedPost.media_url} controls className="shared-media" />
          )}
        </div>
      )}

      <div className="post-stats">
        <button
          type="button"
          className="reactions-summary clickable"
          style={{ background: 'none', border: 'none', padding: 0, color: 'inherit', cursor: 'pointer' }}
          onClick={() => (post.reactions?.length > 0) && setShowReactorsModal(true)}
          title="See who reacted"
        >
          {topEmojis.map((t) => (
            <span key={t} className="reaction-badge">{EMOJI_MAP[t]}</span>
          ))}
          {post.totalReactions > 0 && (
            <span>
              {post.reactions?.[0]?.name
                ? post.totalReactions === 1
                  ? post.reactions[0].name
                  : `${post.reactions[0].name} + ${post.totalReactions - 1}`
                : post.totalReactions}
            </span>
          )}
        </button>
        <div className="post-counts-right">
          <button onClick={() => setShowComments(!showComments)}>
            {post.totalComments || 0} comments
          </button>
          <span>{post.shares_count || 0} shares</span>
        </div>
      </div>

      <div className="post-actions-bar">
        <div
          className="reaction-trigger-wrap"
          onMouseEnter={() => setShowReactions(true)}
          onMouseLeave={() => setShowReactions(false)}
        >
          {showReactions && (
            <div className="reaction-picker">
              {REACTIONS.map((r) => (
                <button
                  key={r.type}
                  type="button"
                  title={r.label}
                  onClick={() => handleReact(r.type)}
                >
                  {r.emoji}
                </button>
              ))}
            </div>
          )}
          <div className="reaction-btn-group">
            <button
              type="button"
              className={`action-btn ${post.userReaction ? 'reacted' : ''}`}
              onClick={() => {
                if (longPressedRef.current) {
                  longPressedRef.current = false;
                  return;
                }
                handleReact(post.userReaction || 'like');
              }}
              onTouchStart={() => {
                longPressedRef.current = false;
                longPressTimerRef.current = setTimeout(() => {
                  longPressedRef.current = true;
                  setShowReactions(true);
                }, 320);
              }}
              onTouchEnd={() => clearTimeout(longPressTimerRef.current)}
              onTouchMove={() => clearTimeout(longPressTimerRef.current)}
              onMouseDown={() => {
                longPressedRef.current = false;
                longPressTimerRef.current = setTimeout(() => {
                  longPressedRef.current = true;
                  setShowReactions(true);
                }, 320);
              }}
              onMouseUp={() => clearTimeout(longPressTimerRef.current)}
              onMouseLeave={() => clearTimeout(longPressTimerRef.current)}
              onContextMenu={(e) => {
                e.preventDefault();
                setShowReactions(true);
              }}
              title="Tap to Like · Hold for all reactions"
            >
              {activeReactionObj ? (
                <span>{activeReactionObj.emoji}</span>
              ) : (
                <ThumbsUp size={17} />
              )}
              <span>{activeReactionObj ? activeReactionObj.label : 'Like'}</span>
            </button>
          </div>
        </div>

        <button type="button" className="action-btn" onClick={() => setShowComments(!showComments)}>
          <MessageSquare size={17} />
          <span>Comment</span>
        </button>

        <button type="button" className="action-btn" onClick={openShareModal}>
          <Share2 size={17} />
          <span>Share</span>
        </button>

        <button
          type="button"
          className={`action-btn ${post.isSaved ? 'reacted' : ''}`}
          title={post.isSaved ? 'Remove from Saved' : 'Save post'}
          onClick={async () => {
            try {
              const d = await apiRequest(`/api/posts/${post.id}/save`, { method: 'POST' });
              setPost((prev) => ({ ...prev, isSaved: !!d.saved }));
            } catch {}
          }}
        >
          <Bookmark size={17} fill={post.isSaved ? 'currentColor' : 'none'} />
          <span>{post.isSaved ? 'Saved' : 'Save'}</span>
        </button>
      </div>

      {showComments && (
        <div className="comments-section">
          <form className="comment-input-row" onSubmit={(e) => handleAddComment(e, null)}>
            <img src={user?.avatar} alt={user?.name} className="avatar-xs" />
            <input
              type="text"
              placeholder="Write a comment..."
              value={commentText}
              onChange={(e) => {
                const val = e.target.value;
                if (val.trim().length >= 8) hadTypedCommentRef.current = true;
                if (hadTypedCommentRef.current && val.trim().length === 0) {
                  hadTypedCommentRef.current = false;
                  trackEvent({
                    event_type: 'comment_hesitation',
                    entity_type: post.category || 'post',
                    entity_id: post.id,
                    metadata: { creatorId: post.user_id, topics: post.mlMeta?.topics }
                  });
                }
                setCommentText(val);
              }}
            />
            <button type="submit" className="icon-btn-primary">
              <Send size={15} />
            </button>
          </form>

          <div className="comments-list">
            {(post.comments || []).map((c) => (
              <div key={c.id} className="comment-thread">
                <div className="comment-item">
                  <img
                    src={c.author?.avatar}
                    alt={c.author?.name}
                    className="avatar-xs clickable"
                    onClick={() => onOpenProfile?.(c.author?.id)}
                  />
                  <div className="comment-body">
                    <div className="comment-bubble">
                      <strong onClick={() => onOpenProfile?.(c.author?.id)}>{c.author?.name}</strong>
                      <p>{c.content}</p>
                    </div>
                    <div className="comment-meta">
                      <span>{formatTimeAgo(c.created_at)}</span>
                      <button
                        className={c.userReaction ? 'active' : ''}
                        onClick={() => handleReactComment(c.id)}
                      >
                        Like {c.reactionsCount > 0 ? `(${c.reactionsCount})` : ''}
                      </button>
                      <button onClick={() => setReplyingTo(replyingTo === c.id ? null : c.id)}>
                        Reply
                      </button>
                      {(c.user_id === user?.id || isOwner) && (
                        <button className="danger" onClick={() => handleDeleteComment(c.id)}>
                          Delete
                        </button>
                      )}
                    </div>

                    {replyingTo === c.id && (
                      <form className="reply-input-row" onSubmit={(e) => handleAddComment(e, c.id)}>
                        <input
                          type="text"
                          placeholder={`Reply to ${c.author?.name}...`}
                          value={replyText}
                          onChange={(e) => setReplyText(e.target.value)}
                          autoFocus
                        />
                        <button type="submit" className="icon-btn-primary">
                          <Send size={14} />
                        </button>
                      </form>
                    )}

                    {(c.replies || []).length > 0 && (
                      <div className="replies-list">
                        {c.replies.map((r) => (
                          <div key={r.id} className="comment-item reply-item">
                            <CornerDownRight size={14} className="reply-arrow" />
                            <img
                              src={r.author?.avatar}
                              alt={r.author?.name}
                              className="avatar-xs clickable"
                              onClick={() => onOpenProfile?.(r.author?.id)}
                            />
                            <div className="comment-body">
                              <div className="comment-bubble">
                                <strong onClick={() => onOpenProfile?.(r.author?.id)}>
                                  {r.author?.name}
                                </strong>
                                <p>{r.content}</p>
                              </div>
                              <div className="comment-meta">
                                <span>{formatTimeAgo(r.created_at)}</span>
                                <button
                                  className={r.userReaction ? 'active' : ''}
                                  onClick={() => handleReactComment(r.id)}
                                >
                                  Like {r.reactionsCount > 0 ? `(${r.reactionsCount})` : ''}
                                </button>
                                {(r.user_id === user?.id || isOwner) && (
                                  <button className="danger" onClick={() => handleDeleteComment(r.id)}>
                                    Delete
                                  </button>
                                )}
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {showShareModal && (() => {
        const postUrl = `${window.location.origin}/?post=${post.id}`;
        const shareText = `${post.author?.name || 'Bondly'}: ${(post.content || 'Check out this post on Bondly!').slice(0, 140)}`;
        const encodedUrl = encodeURIComponent(postUrl);
        const encodedText = encodeURIComponent(`${shareText}\n${postUrl}`);
        const encodedAiPrompt = encodeURIComponent(`Summarize or react to this social post: "${shareText}" (${postUrl})`);

        const externalPlatforms = [
          { id: 'wa', label: 'WhatsApp', icon: '💬', href: `https://wa.me/?text=${encodedText}` },
          { id: 'tg', label: 'Telegram', icon: '✈️', href: `https://t.me/share/url?url=${encodedUrl}&text=${encodeURIComponent(shareText)}` },
          { id: 'fb', label: 'Facebook', icon: '📘', href: `https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}` },
          {
            id: 'ig',
            label: 'Instagram',
            icon: '📸',
            onClick: () => {
              navigator.clipboard?.writeText(`${shareText} ${postUrl}`);
              window.open('https://www.instagram.com/', '_blank', 'noopener');
            }
          },
          { id: 'x', label: 'X / Twitter', icon: '𝕏', href: `https://twitter.com/intent/tweet?text=${encodeURIComponent(shareText)}&url=${encodedUrl}` },
          { id: 'li', label: 'LinkedIn', icon: '💼', href: `https://www.linkedin.com/sharing/share-offsite/?url=${encodedUrl}` },
          { id: 'sms', label: 'Messages / SMS', icon: '📱', href: `sms:?body=${encodedText}` },
          { id: 'mail', label: 'Email', icon: '✉️', href: `mailto:?subject=${encodeURIComponent('Shared from Bondly')}&body=${encodedText}` },
          { id: 'gemini', label: 'Gemini AI', icon: '✨', href: `https://gemini.google.com/app?q=${encodedAiPrompt}` },
          { id: 'chatgpt', label: 'ChatGPT', icon: '🤖', href: `https://chatgpt.com/?q=${encodedAiPrompt}` }
        ];

        return (
          <div className="modal-overlay" onClick={() => setShowShareModal(false)}>
            <div className="modal-card share-modal-card" onClick={(e) => e.stopPropagation()}>
              <div className="modal-header">
                <h3>Share Post</h3>
                <button className="icon-btn" onClick={() => setShowShareModal(false)}>✕</button>
              </div>
              <div className="modal-body share-modal-body">
                {sharePeers.length > 0 && (
                  <div className="share-section">
                    <strong className="share-section-title">Send to Bondly Users</strong>
                    <div className="share-peers-strip">
                      {sharePeers.map((peer) => {
                        const isSent = sentPeerIds.includes(peer.id);
                        return (
                          <button
                            key={peer.id}
                            type="button"
                            className={`share-peer-chip ${isSent ? 'sent' : ''}`}
                            onClick={() => !isSent && handleSendToBondlyUser(peer)}
                          >
                            <img src={peer.avatar} alt={peer.name} className="avatar-sm" />
                            <span>{peer.name.split(' ')[0]}</span>
                            <small>{isSent ? 'Sent ✓' : 'Send'}</small>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                <form onSubmit={handleSharePost} className="share-section">
                  <strong className="share-section-title">Share to Feed or Story</strong>
                  <textarea
                    rows={2}
                    placeholder="Say something about this post (optional)..."
                    value={shareCaption}
                    onChange={(e) => setShareCaption(e.target.value)}
                  />
                  <div className="share-modal-actions">
                    <button
                      type="button"
                      className="btn-secondary btn-sm"
                      onClick={handleShareToStory}
                      disabled={storyShared}
                    >
                      {storyShared ? 'Shared to Story ✓' : '📖 Add to Story'}
                    </button>
                    <button type="submit" className="btn-primary btn-sm">
                      🔁 Share to Feed
                    </button>
                  </div>
                </form>

                <div className="share-section">
                  <strong className="share-section-title">Cross-Platform &amp; AI Apps</strong>
                  <div className="share-platforms-grid">
                    {externalPlatforms.map((plat) =>
                      plat.href ? (
                        <a
                          key={plat.id}
                          href={plat.href}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="share-platform-btn"
                        >
                          <span className="share-plat-icon">{plat.icon}</span>
                          <span>{plat.label}</span>
                        </a>
                      ) : (
                        <button
                          key={plat.id}
                          type="button"
                          className="share-platform-btn"
                          onClick={plat.onClick}
                        >
                          <span className="share-plat-icon">{plat.icon}</span>
                          <span>{plat.label}</span>
                        </button>
                      )
                    )}
                    {typeof navigator !== 'undefined' && navigator.share && (
                      <button
                        type="button"
                        className="share-platform-btn"
                        onClick={() => navigator.share({ title: 'Bondly Post', text: shareText, url: postUrl }).catch(() => {})}
                      >
                        <span className="share-plat-icon">📤</span>
                        <span>System Share</span>
                      </button>
                    )}
                    <button type="button" className="share-platform-btn" onClick={handleCopyLink}>
                      <span className="share-plat-icon">{copied ? '✅' : '🔗'}</span>
                      <span>{copied ? 'Copied!' : 'Copy Link'}</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        );
      })()}
      {showReactorsModal && (
        <div className="modal-backdrop" onClick={() => setShowReactorsModal(false)}>
          <div className="modal-card modal-sm" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Reactions ({post.totalReactions || 0})</h3>
              <button type="button" className="icon-btn" onClick={() => setShowReactorsModal(false)}>
                <X size={18} />
              </button>
            </div>
            <div className="modal-body" style={{ maxHeight: '320px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {(post.reactions || []).map((r) => (
                <div
                  key={`${r.user_id}-${r.type}`}
                  style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer' }}
                  onClick={() => {
                    setShowReactorsModal(false);
                    onOpenProfile?.(r.user_id);
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <img src={mediaUrl(r.avatar)} alt={r.name} className="avatar-sm" />
                    <strong>{r.name}</strong>
                  </div>
                  <span style={{ fontSize: '1.15rem' }}>{EMOJI_MAP[r.type] || '👍'}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </article>
  );
}
