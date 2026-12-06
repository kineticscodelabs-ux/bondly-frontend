import React, { useEffect, useState } from 'react';
import { apiRequest, mediaUrl } from '../api';
import { trackEvent, getDeviceContext } from '../utils/telemetry';
import { useAuth } from '../context/AuthContext';
import PostCard from '../components/PostCard';
import { Film, Upload, X, Flame, Clock, Sparkles, Maximize2, List } from 'lucide-react';

export default function VibesPage({ onOpenProfile }) {
  const { socket } = useAuth();
  const [vibes, setVibes] = useState([]);
  const [sort, setSort] = useState('for_you');
  const [viewMode, setViewMode] = useState('feed');
  const [activeReelIdx, setActiveReelIdx] = useState(0);
  const [loading, setLoading] = useState(true);

  const [showUpload, setShowUpload] = useState(false);
  const [videoFile, setVideoFile] = useState(null);
  const [videoPreview, setVideoPreview] = useState('');
  const [caption, setCaption] = useState('');
  const [uploading, setUploading] = useState(false);

  const loadVibes = async (currentSort = sort) => {
    setLoading(true);
    try {
      const data = await apiRequest(`/api/posts/feed?category=vibe&sort=${currentSort}`);
      setVibes(data.posts || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadVibes(sort);
  }, [sort]);

  useEffect(() => {
    if (!socket) return;
    const onNewPost = (post) => {
      if (post.category === 'vibe' || post.media_type === 'video') {
        setVibes((prev) => (prev.some((v) => v.id === post.id) ? prev : [post, ...prev]));
      }
    };
    socket.on('post:new', onNewPost);
    return () => socket.off('post:new', onNewPost);
  }, [socket]);

  const handleUploadVibe = async (e) => {
    e.preventDefault();
    if (!videoFile) return;
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('media', videoFile);
      formData.append('content', caption);
      const data = await apiRequest('/api/posts', {
        method: 'POST',
        body: formData
      });
      setVibes((prev) => [data.post, ...prev]);
      setShowUpload(false);
      setVideoFile(null);
      setVideoPreview('');
      setCaption('');
    } catch (err) {
      alert(err.message);
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="vibes-page">
      <div className="card vibes-header-card">
        <div className="vibes-header-top">
          <div className="vibes-title-wrap">
            <span className="vibes-icon-badge">
              <Film size={20} />
            </span>
            <div>
              <h2>Vibes</h2>
              <p className="muted">Short videos &amp; moments on Bondly</p>
            </div>
          </div>

          <button className="btn-primary btn-sm" onClick={() => setShowUpload(true)}>
            <Upload size={15} /> Upload Vibe
          </button>
        </div>

        <div className="sort-pills">
          <button
            className={`sort-pill ${sort === 'for_you' ? 'active' : ''}`}
            onClick={() => setSort('for_you')}
          >
            <Sparkles size={14} /> For You (AI)
          </button>
          <button
            className={`sort-pill ${sort === 'latest' ? 'active' : ''}`}
            onClick={() => setSort('latest')}
          >
            <Clock size={14} /> Latest
          </button>
          <button
            className={`sort-pill ${sort === 'popular' ? 'active' : ''}`}
            onClick={() => setSort('popular')}
          >
            <Flame size={14} /> Most Popular
          </button>
          <button
            className={`sort-pill ${viewMode === 'reels' ? 'active' : ''}`}
            onClick={() => setViewMode(viewMode === 'reels' ? 'feed' : 'reels')}
            title="Zero-stopping-cues vertical autoplay mode"
          >
            {viewMode === 'reels' ? <List size={14} /> : <Maximize2 size={14} />}
            {viewMode === 'reels' ? 'Card View' : 'Immersive Reels'}
          </button>
        </div>
      </div>

      {/* Network-adaptive pre-fetching: 3 full videos on Wi-Fi, 1 metadata-only on cellular/Save-Data */}
      <div style={{ display: 'none' }} aria-hidden="true">
        {(() => {
          const ctx = getDeviceContext();
          const lowBandwidth = ctx.saveData || ctx.networkType === '3g' || ctx.networkType === '2g';
          const count = lowBandwidth ? 1 : 3;
          const preloadMode = lowBandwidth ? 'metadata' : 'auto';
          return vibes.slice(activeReelIdx + 1, activeReelIdx + 1 + count).map((v) =>
            v.media_url ? <video key={`pre-${v.id}`} src={mediaUrl(v.media_url)} preload={preloadMode} muted /> : null
          );
        })()}
      </div>

      {loading ? (
        <div className="card empty-state">Loading Vibes...</div>
      ) : vibes.length === 0 ? (
        <div className="card empty-state">
          No Vibes yet! Upload the first short video to get started.
        </div>
      ) : viewMode === 'reels' ? (
        <div
          className="reels-snap-container"
          onScroll={(e) => {
            const el = e.currentTarget;
            const idx = Math.round(el.scrollTop / Math.max(1, el.clientHeight));
            if (idx !== activeReelIdx) setActiveReelIdx(idx);
          }}
        >
          {vibes.map((vibe) => (
            <div key={vibe.id} className="reel-snap-slide">
              {vibe.media_url ? (
                <video
                  src={mediaUrl(vibe.media_url)}
                  autoPlay
                  loop
                  muted
                  playsInline
                  controls
                  className="reel-snap-video"
                  onVolumeChange={(e) => {
                    if (!e.currentTarget.muted) {
                      trackEvent({
                        event_type: 'video_unmute',
                        entity_type: 'vibe',
                        entity_id: vibe.id,
                        metadata: { creatorId: vibe.user_id, topics: vibe.mlMeta?.topics }
                      });
                    }
                  }}
                />
              ) : (
                <div className="reel-text-fallback">{vibe.content}</div>
              )}
              <div className="reel-snap-overlay">
                <strong className="clickable" onClick={() => onOpenProfile?.(vibe.author?.id)}>
                  @{vibe.author?.username || 'creator'}
                </strong>
                {vibe.mlMeta?.reason && <span className="reel-ml-chip">✨ {vibe.mlMeta.reason}</span>}
                {vibe.content && <p>{vibe.content}</p>}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="vibes-feed">
          {vibes.map((vibe) => (
            <div key={vibe.id} className="vibe-card-wrap">
              <PostCard
                post={vibe}
                onOpenProfile={onOpenProfile}
                onUpdated={(u) => setVibes((prev) => prev.map((x) => (x.id === u.id ? u : x)))}
                onDeleted={(id) => setVibes((prev) => prev.filter((x) => x.id !== id))}
              />
            </div>
          ))}
        </div>
      )}

      {showUpload && (
        <div className="modal-overlay" onClick={() => setShowUpload(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Upload a Vibe</h3>
              <button className="icon-btn" onClick={() => setShowUpload(false)}>
                <X size={20} />
              </button>
            </div>
            <form onSubmit={handleUploadVibe} className="modal-body">
              <label className="upload-label">
                <Film size={18} />
                <span>{videoFile ? videoFile.name : 'Choose a video file (MP4 / WebM)'}</span>
                <input
                  type="file"
                  accept="video/*"
                  hidden
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) {
                      setVideoFile(f);
                      setVideoPreview(URL.createObjectURL(f));
                    }
                  }}
                />
              </label>

              {videoPreview && (
                <video src={videoPreview} controls className="preview-media" />
              )}

              <textarea
                rows={2}
                placeholder="Write a caption for your Vibe..."
                value={caption}
                onChange={(e) => setCaption(e.target.value)}
              />

              <button
                type="submit"
                className="btn-primary btn-full"
                disabled={uploading || !videoFile}
              >
                {uploading ? 'Uploading Vibe...' : 'Post Vibe'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
