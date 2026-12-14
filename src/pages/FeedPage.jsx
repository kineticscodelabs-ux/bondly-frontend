import React, { useEffect, useState } from 'react';
import { apiRequest, mediaUrl } from '../api';
import { useAuth } from '../context/AuthContext';
import { fetchMlProfile, updateMlPreferences, onMlProfileUpdate, getDeviceContext } from '../utils/telemetry';
import StoriesBar from '../components/StoriesBar';
import CreatePost from '../components/CreatePost';
import PostCard from '../components/PostCard';
import { Flame, Clock, SlidersHorizontal, Sparkles } from 'lucide-react';

const MOOD_OPTIONS = [
  { id: 'auto', label: '✨ Auto AI' },
  { id: 'chill', label: '☕ Chill' },
  { id: 'hyped', label: '🔥 Hyped' },
  { id: 'funny', label: '😂 Funny' },
  { id: 'deep', label: '🌙 Deep' },
  { id: 'focus', label: '🎯 Focus' },
  { id: 'inspire', label: '🌟 Inspire' }
];

export default function FeedPage({ onOpenProfile, forcedCategory = null }) {
  const { socket } = useAuth();
  const [posts, setPosts] = useState([]);
  const [category, setCategory] = useState(forcedCategory || 'all');
  const [sort, setSort] = useState('for_you');
  const [mlProfile, setMlProfile] = useState(null);
  const [activeMood, setActiveMood] = useState('auto');
  const [pipelineStats, setPipelineStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [notes, setNotes] = useState([]);
  const [noteInput, setNoteInput] = useState('');
  const [noteFile, setNoteFile] = useState(null);
  const [postingNote, setPostingNote] = useState(false);

  const loadNotes = () => {
    apiRequest('/api/phase3/notes')
      .then((d) => setNotes(d.notes || []))
      .catch(() => {});
  };

  useEffect(() => {
    loadNotes();
  }, []);

  const handleShareNote = async (e) => {
    e.preventDefault();
    if ((!noteInput.trim() && !noteFile) || postingNote) return;
    setPostingNote(true);
    try {
      const fd = new FormData();
      fd.append('content', noteInput.trim());
      if (noteFile) fd.append('media', noteFile);
      const d = await apiRequest('/api/phase3/notes', {
        method: 'POST',
        body: fd
      });
      if (d.note) setNotes((prev) => [d.note, ...prev]);
      setNoteInput('');
      setNoteFile(null);
    } catch (err) {
      alert(err.message);
    } finally {
      setPostingNote(false);
    }
  };

  useEffect(() => {
    setCategory(forcedCategory || 'all');
  }, [forcedCategory]);

  useEffect(() => {
    fetchMlProfile()
      .then((p) => {
        if (p) {
          setMlProfile(p);
          setActiveMood(p.activeMood || 'auto');
        }
      })
      .catch(() => {});
    return onMlProfileUpdate((p) => {
      setMlProfile(p);
      if (p?.activeMood) setActiveMood(p.activeMood);
    });
  }, []);

  const loadFeed = async (cat = category, s = sort, mood = activeMood) => {
    setLoading(true);
    try {
      const moodParam = mood && mood !== 'auto' ? `&mood=${mood}` : '';
      const net = getDeviceContext().networkType;
      const data = await apiRequest(`/api/posts/feed?category=${cat}&sort=${s}${moodParam}&net=${net}`);
      setPosts(data.posts || []);
      if (data.ml?.pipelineStats) setPipelineStats(data.ml.pipelineStats);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadFeed(category, sort, activeMood);
  }, [category, sort, activeMood]);

  const handleMoodSelect = async (moodId) => {
    setActiveMood(moodId);
    try {
      await updateMlPreferences({ activeMood: moodId });
    } catch {}
  };

  useEffect(() => {
    if (!socket) return;
    const onNewPost = (newPost) => {
      if (category !== 'all' && newPost.category !== category) return;
      setPosts((prev) => {
        if (prev.some((p) => p.id === newPost.id)) return prev;
        return [newPost, ...prev];
      });
    };
    const onPostCreated = (e) => {
      if (e.detail) onNewPost(e.detail);
    };
    window.addEventListener('bondly:post-created', onPostCreated);
    socket.on('post:new', onNewPost);
    return () => {
      window.removeEventListener('bondly:post-created', onPostCreated);
      socket.off('post:new', onNewPost);
    };
  }, [socket, category]);

  return (
    <div className="feed-column">
      {!forcedCategory && (
        <div className="card" style={{ padding: '10px 14px', marginBottom: '12px' }}>
          <form onSubmit={handleShareNote} style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
            <input
              type="text"
              value={noteInput}
              onChange={(e) => setNoteInput(e.target.value)}
              placeholder="📝 Quick 24h Note (thought, song, link, or attach any file)..."
              maxLength={280}
              style={{
                flex: 1,
                border: '1px solid var(--border)',
                borderRadius: '999px',
                padding: '7px 14px',
                background: 'var(--surface-alt)',
                fontSize: '0.84rem'
              }}
            />
            <label
              className="btn-secondary btn-xs"
              style={{ cursor: 'pointer', whiteSpace: 'nowrap' }}
              title="Attach any file to Note"
            >
              📎 {noteFile ? noteFile.name.slice(0, 12) : 'File'}
              <input
                type="file"
                accept="*/*"
                hidden
                onChange={(e) => setNoteFile(e.target.files?.[0] || null)}
              />
            </label>
            <button type="submit" className="btn-primary btn-xs" disabled={postingNote || (!noteInput.trim() && !noteFile)}>
              {postingNote ? '...' : 'Share'}
            </button>
          </form>
          {notes.length > 0 && (
            <div style={{ display: 'flex', gap: '8px', overflowX: 'auto', marginTop: '8px', paddingBottom: '2px' }}>
              {notes.map((n) => (
                <div
                  key={n.id}
                  onClick={() => n.user_id && onOpenProfile?.(n.user_id)}
                  style={{
                    flexShrink: 0,
                    maxWidth: '240px',
                    padding: '6px 10px',
                    borderRadius: '12px',
                    background: 'var(--surface-alt)',
                    border: '1px solid var(--border)',
                    fontSize: '0.78rem',
                    cursor: 'pointer',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '4px'
                  }}
                >
                  <strong style={{ display: 'block', fontSize: '0.74rem', color: 'var(--primary)' }}>
                    {n.author_name || 'User'}
                  </strong>
                  {n.content && <span style={{ wordBreak: 'break-word' }}>{n.content}</span>}
                  {n.media_url && n.media_type === 'image' && (
                    <img
                      src={mediaUrl(n.media_url)}
                      alt={n.file_name || 'Note media'}
                      style={{ maxHeight: '90px', borderRadius: '8px', objectFit: 'cover' }}
                      onError={(e) => { e.currentTarget.style.display = 'none'; }}
                    />
                  )}
                  {n.media_url && n.media_type === 'video' && (
                    <video
                      src={mediaUrl(n.media_url)}
                      controls
                      style={{ maxHeight: '100px', borderRadius: '8px' }}
                      onClick={(e) => e.stopPropagation()}
                      onError={(e) => { e.currentTarget.style.display = 'none'; }}
                    />
                  )}
                  {n.media_url && n.media_type !== 'image' && n.media_type !== 'video' && (
                    <a
                      href={mediaUrl(n.media_url)}
                      target="_blank"
                      rel="noopener noreferrer"
                      download
                      onClick={(e) => e.stopPropagation()}
                      style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--primary)', textDecoration: 'none' }}
                    >
                      📄 {n.file_name || 'Download File'} ↗
                    </a>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
      {!forcedCategory && <StoriesBar onOpenProfile={onOpenProfile} />}

      {forcedCategory === 'fragment' && (
        <div className="card section-banner-card">
          <h2>Fragments</h2>
          <p className="muted">Quick thoughts, status updates &amp; text snippets</p>
        </div>
      )}

      <CreatePost
        defaultCategory={forcedCategory === 'fragment' ? 'fragment' : 'post'}
        onPostCreated={(post) => {
          if (category === 'all' || post.category === category) {
            setPosts((prev) => (prev.some((p) => p.id === post.id) ? prev : [post, ...prev]));
          }
        }}
      />

      <div className="card feed-filter-bar">
        {!forcedCategory && (
          <div className="filter-tabs">
            {[
              { id: 'all', label: 'All' },
              { id: 'post', label: 'Posts' },
              { id: 'fragment', label: 'Fragments' },
              { id: 'vibe', label: 'Vibes' }
            ].map((tab) => (
              <button
                key={tab.id}
                className={`filter-tab ${category === tab.id ? 'active' : ''}`}
                onClick={() => setCategory(tab.id)}
              >
                {tab.label}
              </button>
            ))}
          </div>
        )}

        <div className="sort-pills">
          <button
            className={`sort-pill ${sort === 'for_you' ? 'active' : ''}`}
            onClick={() => setSort('for_you')}
            title="Real-time ML personalized feed"
          >
            <Sparkles size={14} /> For You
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
            <Flame size={14} /> Popular
          </button>
          <button
            className={`sort-pill ${sort === 'custom' ? 'active' : ''}`}
            onClick={() => setSort('custom')}
            title="Uses your Custom Feed Algorithm sliders"
          >
            <SlidersHorizontal size={14} /> Custom Mix
          </button>
        </div>
      </div>

      <div className="card ml-mood-bar">
        <div className="ml-mood-status">
          <span className="ml-live-dot" />
          <span>
            Live Mood: <strong>{mlProfile?.effectiveMood || 'chill'}</strong>
            {pipelineStats && (
              <span className="muted"> · ⚡ 4-Stage ML ({pipelineStats.stage1Candidates}→{pipelineStats.stage3Diversified} in {pipelineStats.latencyMs}ms)</span>
            )}
            {pipelineStats?.prefrontalFatigue && (
              <span className="ml-guard-chip"> · 🧠 Cognitive Calm Active</span>
            )}
            {pipelineStats?.nearBreakingPoint && (
              <span className="ml-guard-chip"> · 🛡️ Recovery Pick</span>
            )}
            {mlProfile?.doomScrollDetected && (
              <span className="ml-guard-chip"> · 🛡️ Mindful Dopamine Guard</span>
            )}
          </span>
        </div>
        <div className="ml-mood-pills">
          {MOOD_OPTIONS.map((m) => (
            <button
              key={m.id}
              type="button"
              className={`ml-mood-pill ${activeMood === m.id ? 'active' : ''}`}
              onClick={() => handleMoodSelect(m.id)}
            >
              {m.label}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="card empty-state">Loading...</div>
      ) : posts.length === 0 ? (
        <div className="card empty-state">
          No {category === 'all' ? 'items' : `${category}s`} yet. Create one above!
        </div>
      ) : (
        posts.map((post) => (
          <PostCard
            key={post.id}
            post={post}
            onUpdated={(updated) =>
              setPosts((prev) => prev.map((p) => (p.id === updated.id ? updated : p)))
            }
            onDeleted={(deletedId) =>
              setPosts((prev) => prev.filter((p) => p.id !== deletedId))
            }
            onOpenProfile={onOpenProfile}
          />
        ))
      )}
    </div>
  );
}
