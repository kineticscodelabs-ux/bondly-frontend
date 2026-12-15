import React, { useEffect, useRef, useState } from 'react';
import { apiRequest } from '../api';
import { extractSocialEmbed } from '../utils/embedLinks';
import { INSTAGRAM_FILTERS, buildFilterString, bakeFilteredImage } from '../utils/imageFilters';
import GifPicker from './GifPicker';
import MusicPickerModal from './MusicPickerModal';
import {
  X,
  Image,
  Video,
  Sparkles,
  FileText,
  Clock,
  MapPin,
  Smile,
  BarChart2,
  FlaskConical,
  Radio,
  Star,
  Link2,
  Music,
  SlidersHorizontal
} from 'lucide-react';

const FEELINGS = ['', '💻 Building', '🎧 Listening to music', '✈️ Traveling', '☕ Coffee time', '🔥 Feeling hyped', '🌙 Late night thoughts'];

const STORY_GRADIENTS = [
  'linear-gradient(135deg, #6366f1, #ec4899)',
  'linear-gradient(135deg, #0ea5e9, #10b981)',
  'linear-gradient(135deg, #f59e0b, #ef4444)',
  'linear-gradient(135deg, #111827, #374151)'
];

const STORY_FONTS = [
  { id: 'modern', label: 'Modern' },
  { id: 'neon', label: 'Neon' },
  { id: 'typewriter', label: 'Typewriter' },
  { id: 'serif', label: 'Bold Serif' }
];

const MUSIC_TAGS = ['', '🎧 Lo-Fi Chill', '🔥 Party Beats', '🎹 Acoustic', '🚀 Deep Focus'];

export default function CreateStudioModal({ open, onClose, onCreated, onGoLive, initialTab = 'post' }) {
  const [tab, setTab] = useState(initialTab); // 'post' | 'fragment' | 'vibe' | 'story'

  useEffect(() => {
    if (open && initialTab) {
      setTab(initialTab);
    }
    if (open) {
      try {
        const draft = localStorage.getItem('bondly_post_draft');
        if (draft && !content) setContent(draft);
      } catch {}
    }
  }, [open, initialTab]);
  const [content, setContent] = useState('');
  const [files, setFiles] = useState([]);
  const [previews, setPreviews] = useState([]);

  // Instagram Filters & Adjustments
  const [filterId, setFilterId] = useState('none');
  const [adj, setAdj] = useState({ brightness: 100, contrast: 100, saturate: 100 });
  const [showAdj, setShowAdj] = useState(false);

  // GIF Picker
  const [showGifs, setShowGifs] = useState(false);
  const [selectedGif, setSelectedGif] = useState(null);

  // Post extras
  const [feeling, setFeeling] = useState('');
  const [locationTag, setLocationTag] = useState('');
  const [pollQ, setPollQ] = useState('');
  const [pollOpts, setPollOpts] = useState('');
  const [collabUsername, setCollabUsername] = useState('');
  const [amaQuestion, setAmaQuestion] = useState('');
  const [scheduledFor, setScheduledFor] = useState('');
  const [isTrial, setIsTrial] = useState(false);

  // Story & Post Audience
  const [storyBg, setStoryBg] = useState(STORY_GRADIENTS[0]);
  const [storyAudience, setStoryAudience] = useState('public');
  const [audienceUsers, setAudienceUsers] = useState([]);
  const [audienceQuery, setAudienceQuery] = useState('');
  const [audienceResults, setAudienceResults] = useState([]);
  const [storyFont, setStoryFont] = useState('modern');

  useEffect(() => {
    if (storyAudience !== 'exclude' && storyAudience !== 'only') return;
    const q = audienceQuery.trim();
    const timer = setTimeout(async () => {
      try {
        const d = await apiRequest(q ? `/api/users/search?q=${encodeURIComponent(q)}` : '/api/users/suggestions');
        setAudienceResults(d.users || []);
      } catch {}
    }, 200);
    return () => clearTimeout(timer);
  }, [storyAudience, audienceQuery]);
  const [musicTag, setMusicTag] = useState('');
  const [storyPollQ, setStoryPollQ] = useState('');
  const [storyPollOpts, setStoryPollOpts] = useState('');
  const [countdownLabel, setCountdownLabel] = useState('');
  const [linkUrl, setLinkUrl] = useState('');

  // Music Picker (30s clip)
  const [showMusicPicker, setShowMusicPicker] = useState(false);
  const [selectedMusic, setSelectedMusic] = useState(null);
  const [studioResolvedEmbed, setStudioResolvedEmbed] = useState(null);

  const studioDetectedEmbed = extractSocialEmbed(content);
  useEffect(() => {
    if (!studioDetectedEmbed?.needsResolve || !studioDetectedEmbed.originalUrl) {
      setStudioResolvedEmbed(null);
      return;
    }
    let active = true;
    apiRequest(`/api/phase3/resolve-embed?url=${encodeURIComponent(studioDetectedEmbed.originalUrl)}`)
      .then((d) => {
        if (active && d?.embedUrl) setStudioResolvedEmbed(d);
      })
      .catch(() => { });
    return () => { active = false; };
  }, [studioDetectedEmbed?.originalUrl]);

  // Story drag & resize layout (x%, y%, textSize, stickerScale)
  const [storyLayout, setStoryLayout] = useState({
    textX: 50,
    textY: 50,
    textSize: 20,
    stickerX: 50,
    stickerY: 78,
    stickerScale: 1,
    musicX: 50,
    musicY: 14
  });
  const [editingStoryText, setEditingStoryText] = useState(false);
  const storyCanvasRef = useRef(null);
  const dragKindRef = useRef(null);

  const handleStoryPointerMove = (e) => {
    if (!dragKindRef.current || !storyCanvasRef.current) return;
    const rect = storyCanvasRef.current.getBoundingClientRect();
    const x = Math.max(8, Math.min(92, ((e.clientX - rect.left) / rect.width) * 100));
    const y = Math.max(8, Math.min(92, ((e.clientY - rect.top) / rect.height) * 100));
    const kind = dragKindRef.current;
    setStoryLayout((prev) => {
      if (kind === 'text') return { ...prev, textX: Math.round(x), textY: Math.round(y) };
      if (kind === 'sticker') return { ...prev, stickerX: Math.round(x), stickerY: Math.round(y) };
      if (kind === 'music') return { ...prev, musicX: Math.round(x), musicY: Math.round(y) };
      return prev;
    });
  };

  const [submitting, setSubmitting] = useState(false);
  const [aiBusy, setAiBusy] = useState(false);

  if (!open) return null;

  const resetAll = () => {
    setContent('');
    setFiles([]);
    setPreviews([]);
    setFilterId('none');
    setAdj({ brightness: 100, contrast: 100, saturate: 100 });
    setSelectedGif(null);
    setShowGifs(false);
    setFeeling('');
    setLocationTag('');
    setPollQ('');
    setPollOpts('');
    setCollabUsername('');
    setAmaQuestion('');
    setScheduledFor('');
    setSelectedMusic(null);
    setShowMusicPicker(false);
    setIsTrial(false);
    setStoryFont('modern');
    setMusicTag('');
    setStoryPollQ('');
    setStoryPollOpts('');
    setCountdownLabel('');
    setLinkUrl('');
  };

  const handleFiles = (e) => {
    const list = Array.from(e.target.files || []).slice(0, 6);
    setFiles(list);
    setSelectedGif(null);
    setPreviews(list.map((f) => ({ url: URL.createObjectURL(f), type: f.type })));
  };

  const handleAiCaption = async () => {
    setAiBusy(true);
    try {
      const d = await apiRequest('/api/ai/caption', {
        method: 'POST',
        body: JSON.stringify({ topic: content, kind: tab === 'story' ? 'post' : tab })
      });
      if (d.caption) setContent(d.caption);
    } catch { } finally {
      setAiBusy(false);
    }
  };

  const activeFilterCss = buildFilterString(filterId, adj);
  const submittingRef = useRef(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submittingRef.current || submitting) return;
    submittingRef.current = true;
    setSubmitting(true);
    try {
      if (tab === 'story') {
        const storyFiles = files.length > 0 ? files.slice(0, 4) : [null];
        for (let idx = 0; idx < storyFiles.length; idx++) {
          const f = storyFiles[idx];
          const fd = new FormData();
          if (f) {
            const baked = f.type.startsWith('image/') ? await bakeFilteredImage(f, activeFilterCss) : f;
            fd.append('media', baked);
          }
          const storyTxt = musicTag ? `${content} (${musicTag})`.trim() : content;
          fd.append('textContent', storyTxt);
          fd.append('bgColor', storyBg);
          fd.append('audience', storyAudience);
          fd.append('audienceUsers', JSON.stringify(audienceUsers.map((u) => u.id)));
          if (idx === 0) {
            if (storyPollQ.trim() && storyPollOpts.trim()) {
              fd.append('stickerPollQ', storyPollQ.trim());
              fd.append('stickerPollOpts', storyPollOpts.trim());
            }
            if (countdownLabel.trim()) {
              fd.append('countdownLabel', countdownLabel.trim());
              fd.append('countdownAt', String(Date.now() + 86400000));
            }
            if (linkUrl.trim()) fd.append('linkUrl', linkUrl.trim());
          }
          if (selectedMusic) fd.append('music', JSON.stringify(selectedMusic));
          fd.append('layout', JSON.stringify(storyLayout));
          await apiRequest('/api/stories', { method: 'POST', body: fd });
        }
        resetAll();
        window.dispatchEvent(new CustomEvent('bondly:story-created'));
        onCreated?.('story');
        onClose();
        return;
      }

      const fd = new FormData();
      const finalContent = selectedGif
        ? `${content}\n${selectedGif.url}`.trim()
        : content;
      fd.append('content', finalContent);

      if (tab === 'fragment') {
        fd.append('category', 'fragment');
      } else if (tab === 'vibe') {
        if (files[0]) fd.append('media', files[0]);
        if (isTrial) fd.append('isTrial', 'true');
      } else {
        if (files.length > 1) {
          for (const f of files) {
            const baked = await bakeFilteredImage(f, activeFilterCss);
            fd.append('mediaFiles', baked);
          }
        } else if (files[0]) {
          const baked = await bakeFilteredImage(files[0], activeFilterCss);
          fd.append('media', baked);
        }
        fd.append('category', 'post');
      }

      if (feeling) fd.append('feeling', feeling);
      if (locationTag.trim()) fd.append('locationTag', locationTag.trim());
      if (pollQ.trim() && pollOpts.trim()) {
        fd.append('pollQuestion', pollQ.trim());
        fd.append('pollOptions', JSON.stringify(pollOpts.split(',').map((s) => s.trim()).filter(Boolean)));
      }
      if (collabUsername.trim()) fd.append('collabUsername', collabUsername.trim());
      if (amaQuestion.trim()) fd.append('amaQuestion', amaQuestion.trim());
      if (scheduledFor) fd.append('scheduledAt', String(new Date(scheduledFor).getTime()));
      if (selectedMusic) fd.append('music', JSON.stringify(selectedMusic));
      fd.append('audience', storyAudience);
      fd.append('audienceUsers', JSON.stringify(audienceUsers.map((u) => u.id)));

      const d = await apiRequest('/api/posts', { method: 'POST', body: fd });
      resetAll();
      if (d.scheduled) alert('Time Capsule scheduled!');
      else {
        window.dispatchEvent(new CustomEvent('bondly:post-created', { detail: d.post }));
        onCreated?.(d.post);
      }
      onClose();
    } catch (err) {
      alert(err.message);
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-card studio-modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3>Bondly Create Studio</h3>
          <button className="icon-btn" onClick={onClose}>
            <X size={20} />
          </button>
        </div>

        <div className="studio-tabs">
          <button type="button" className={tab === 'post' ? 'active' : ''} onClick={() => { setTab('post'); setFiles([]); setPreviews([]); }}>
            <Image size={15} /> Post
          </button>
          <button type="button" className={tab === 'fragment' ? 'active' : ''} onClick={() => { setTab('fragment'); setFiles([]); setPreviews([]); }}>
            <FileText size={15} /> Fragment
          </button>
          <button type="button" className={tab === 'vibe' ? 'active' : ''} onClick={() => { setTab('vibe'); setFiles([]); setPreviews([]); }}>
            <Video size={15} /> Vibe
          </button>
          <button type="button" className={tab === 'story' ? 'active' : ''} onClick={() => { setTab('story'); setFiles([]); setPreviews([]); }}>
            <Sparkles size={15} /> Story
          </button>
          <button type="button" onClick={() => { onClose(); onGoLive?.(); }}>
            <Radio size={15} /> Live
          </button>
        </div>

        <form onSubmit={handleSubmit} className="modal-body studio-body">
          <div className="studio-caption-wrap">
            <textarea
              rows={3}
              className={tab === 'story' ? `story-font-${storyFont}` : ''}
              placeholder={
                tab === 'fragment'
                  ? 'Write a quick thought or quote...'
                  : tab === 'story'
                    ? 'Story text or caption...'
                    : 'Write a caption...'
              }
              value={content}
              onChange={(e) => {
                const val = e.target.value;
                setContent(val);
                try {
                  if (val) localStorage.setItem('bondly_post_draft', val);
                  else localStorage.removeItem('bondly_post_draft');
                } catch {}
              }}
            />
            <div className="create-post-right-btns">
              {tab === 'post' && (
                <button type="button" className="btn-secondary btn-sm" onClick={() => setShowGifs(!showGifs)}>
                  GIF
                </button>
              )}
              <button type="button" className="btn-secondary btn-sm" onClick={handleAiCaption} disabled={aiBusy}>
                <Sparkles size={14} /> {aiBusy ? 'Generating...' : 'AI Caption'}
              </button>
            </div>
          </div>

          {showGifs && (
            <GifPicker
              onSelect={(g) => {
                setSelectedGif(g);
                setShowGifs(false);
              }}
              onClose={() => setShowGifs(false)}
            />
          )}

          {selectedGif && (
            <div className="media-preview-box">
              <button type="button" className="remove-media-btn" onClick={() => setSelectedGif(null)}>
                <X size={15} />
              </button>
              <img src={selectedGif.url} alt={selectedGif.title} className="preview-media" />
            </div>
          )}

          {(tab === 'post' || tab === 'story') && previews.length > 0 && (
            <>
              <div className={`studio-preview-grid count-${Math.min(previews.length, 4)}`}>
                {previews.map((p, i) =>
                  p.type.startsWith('video/') ? (
                    <video key={i} src={p.url} controls className="preview-media" />
                  ) : (
                    <img key={i} src={p.url} alt="" style={{ filter: activeFilterCss }} />
                  )
                )}
              </div>

              {previews.some((p) => p.type.startsWith('image/')) && (
                <>
                  <div className="filter-chips-row">
                    {INSTAGRAM_FILTERS.map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        className={`filter-tab ${filterId === f.id ? 'active' : ''}`}
                        onClick={() => setFilterId(f.id)}
                      >
                        {f.label}
                      </button>
                    ))}
                    <button
                      type="button"
                      className={`filter-tab ${showAdj ? 'active' : ''}`}
                      onClick={() => setShowAdj(!showAdj)}
                    >
                      <SlidersHorizontal size={12} /> Tune
                    </button>
                  </div>

                  {showAdj && (
                    <div className="create-extras-grid">
                      <div className="slider-row">
                        <label>Brightness: {adj.brightness}%</label>
                        <input type="range" min="60" max="150" value={adj.brightness} onChange={(e) => setAdj({ ...adj, brightness: Number(e.target.value) })} />
                      </div>
                      <div className="slider-row">
                        <label>Contrast: {adj.contrast}%</label>
                        <input type="range" min="60" max="150" value={adj.contrast} onChange={(e) => setAdj({ ...adj, contrast: Number(e.target.value) })} />
                      </div>
                      <div className="slider-row">
                        <label>Saturation: {adj.saturate}%</label>
                        <input type="range" min="0" max="180" value={adj.saturate} onChange={(e) => setAdj({ ...adj, saturate: Number(e.target.value) })} />
                      </div>
                    </div>
                  )}
                </>
              )}
            </>
          )}

          {tab === 'post' && (
            <>
              <label className="upload-label">
                <Image size={16} /> Select 1–6 Photos (Instagram Filters + Collage Grid)
                <input type="file" accept="image/*" multiple hidden onChange={handleFiles} />
              </label>

              <div className="create-extras-grid">
                <div className="form-group">
                  <label><Smile size={12} /> Feeling</label>
                  <select className="select-input" value={feeling} onChange={(e) => setFeeling(e.target.value)}>
                    {FEELINGS.map((f) => <option key={f} value={f}>{f || 'None'}</option>)}
                  </select>
                </div>
                <div className="form-group">
                  <label><MapPin size={12} /> Location</label>
                  <input placeholder="City / Place" value={locationTag} onChange={(e) => setLocationTag(e.target.value)} />
                </div>
                <div className="form-group">
                  <label><BarChart2 size={12} /> Poll Question</label>
                  <input placeholder="Optional poll..." value={pollQ} onChange={(e) => setPollQ(e.target.value)} />
                </div>
                <div className="form-group">
                  <label>Poll Options (comma)</label>
                  <input placeholder="Option A, Option B" value={pollOpts} onChange={(e) => setPollOpts(e.target.value)} />
                </div>
                <div className="form-group">
                  <label>Collab @username</label>
                  <input placeholder="@friend" value={collabUsername} onChange={(e) => setCollabUsername(e.target.value)} />
                </div>
                <div className="form-group">
                  <label><Clock size={12} /> Time Capsule</label>
                  <input type="datetime-local" value={scheduledFor} onChange={(e) => setScheduledFor(e.target.value)} />
                </div>
              </div>
            </>
          )}

          {tab === 'fragment' && (
            <div className="create-extras-grid">
              <div className="form-group">
                <label>AMA / Q&amp;A Box</label>
                <input placeholder="Ask me anything..." value={amaQuestion} onChange={(e) => setAmaQuestion(e.target.value)} />
              </div>
              <div className="form-group">
                <label><Clock size={12} /> Time Capsule</label>
                <input type="datetime-local" value={scheduledFor} onChange={(e) => setScheduledFor(e.target.value)} />
              </div>
            </div>
          )}

          {tab === 'vibe' && (
            <>
              <label className="upload-label">
                <Video size={16} /> {files[0] ? files[0].name : 'Choose Short Video (MP4 / WebM)'}
                <input type="file" accept="video/*" hidden onChange={handleFiles} />
              </label>
              {previews[0] && <video src={previews[0].url} controls className="preview-media" />}
              <label className="checkbox-row">
                <input type="checkbox" checked={isTrial} onChange={(e) => setIsTrial(e.target.checked)} />
                <span><FlaskConical size={14} /> <strong>Trial Vibe</strong> (Test with non-followers first)</span>
              </label>
            </>
          )}

          {tab === 'story' && (
            <>
              <label className="upload-label">
                <Image size={16} /> {files.length > 0 ? `${files.length} file(s) selected` : 'Add 1–4 Photos / Video to Story (with Filters)'}
                <input type="file" accept="image/*,video/*" multiple hidden onChange={handleFiles} />
              </label>
              <div className="gradient-picker">
                {STORY_GRADIENTS.map((g) => (
                  <button
                    key={g}
                    type="button"
                    className={`gradient-dot ${storyBg === g ? 'selected' : ''}`}
                    style={{ background: g }}
                    onClick={() => setStoryBg(g)}
                  />
                ))}
              </div>
              <div className="filter-chips-row">
                {STORY_FONTS.map((sf) => (
                  <button
                    key={sf.id}
                    type="button"
                    className={`filter-tab ${storyFont === sf.id ? 'active' : ''}`}
                    onClick={() => setStoryFont(sf.id)}
                  >
                    {sf.label}
                  </button>
                ))}
              </div>
              <div className="channel-pills">
                <button type="button" className={storyAudience === 'public' ? 'active' : ''} onClick={() => setStoryAudience('public')}>
                  Public Story
                </button>
                <button type="button" className={storyAudience === 'close_friends' ? 'active' : ''} onClick={() => setStoryAudience('close_friends')}>
                  <Star size={13} /> Close Friends
                </button>
              </div>
              <div className="create-extras-grid">
                <div className="form-group">
                  <label><Music size={12} /> Music / Mood</label>
                  <select className="select-input" value={musicTag} onChange={(e) => setMusicTag(e.target.value)}>
                    {MUSIC_TAGS.map((m) => <option key={m} value={m}>{m || 'None'}</option>)}
                  </select>
                </div>
                <div className="form-group">
                  <label>Poll Sticker Q</label>
                  <input placeholder="Rate this?" value={storyPollQ} onChange={(e) => setStoryPollQ(e.target.value)} />
                </div>
                <div className="form-group">
                  <label>Poll Options</label>
                  <input placeholder="Fire 🔥, Cool 😎" value={storyPollOpts} onChange={(e) => setStoryPollOpts(e.target.value)} />
                </div>
                <div className="form-group">
                  <label>Countdown Label</label>
                  <input placeholder="Launch / Birthday" value={countdownLabel} onChange={(e) => setCountdownLabel(e.target.value)} />
                </div>
                <div className="form-group">
                  <label><Link2 size={12} /> Link Sticker URL</label>
                  <input placeholder="https://..." value={linkUrl} onChange={(e) => setLinkUrl(e.target.value)} />
                </div>
              </div>
            </>
          )}

          <div style={{ marginBottom: '12px' }}>
            {selectedMusic ? (
              <div className="attached-music-chip">
                <span>🎵 {selectedMusic.title} — {selectedMusic.artist} (30s)</span>
                <button type="button" className="icon-btn" onClick={() => setSelectedMusic(null)}>
                  <X size={14} />
                </button>
              </div>
            ) : (
              <button type="button" className="btn-secondary btn-sm" onClick={() => setShowMusicPicker(true)}>
                <Music size={14} /> Add Song / 30s Music Clip
              </button>
            )}
          </div>

          {/* Live Visual Preview Card */}
          <div className="studio-live-preview-wrap">
            <span className="studio-preview-badge">👁️ Live {tab.charAt(0).toUpperCase() + tab.slice(1)} Preview</span>
            {tab === 'story' ? (
              <>
                <div
                  ref={storyCanvasRef}
                  className="studio-story-live-card"
                  style={{ background: previews[0] ? '#0f172a' : storyBg, position: 'relative', overflow: 'hidden', touchAction: 'none' }}
                  onPointerMove={handleStoryPointerMove}
                  onPointerUp={() => { dragKindRef.current = null; }}
                  onPointerCancel={() => { dragKindRef.current = null; }}
                  onPointerLeave={() => { dragKindRef.current = null; }}
                >
                  {previews[0]?.type?.startsWith('image/') && (
                    <img src={previews[0].url} alt="Story preview" className="studio-story-live-media" style={{ filter: activeFilterCss }} />
                  )}
                  {previews[0]?.type?.startsWith('video/') && (
                    <video src={previews[0].url} className="studio-story-live-media" muted autoPlay loop />
                  )}
                  {selectedMusic && (
                    <div
                      className="studio-story-live-music"
                      style={{
                        position: 'absolute',
                        left: `${storyLayout.musicX}%`,
                        top: `${storyLayout.musicY}%`,
                        transform: 'translate(-50%, -50%)',
                        cursor: 'grab',
                        touchAction: 'none',
                        userSelect: 'none'
                      }}
                      onPointerDown={(e) => { e.stopPropagation(); dragKindRef.current = 'music'; }}
                    >
                      🎵 {selectedMusic.title} — {selectedMusic.artist}
                    </div>
                  )}

                  {editingStoryText ? (
                    <textarea
                      autoFocus
                      value={content}
                      onChange={(e) => setContent(e.target.value)}
                      onBlur={() => setEditingStoryText(false)}
                      placeholder="Type story text..."
                      style={{
                        position: 'absolute',
                        left: `${storyLayout.textX}%`,
                        top: `${storyLayout.textY}%`,
                        transform: 'translate(-50%, -50%)',
                        width: '84%',
                        background: 'rgba(0,0,0,0.55)',
                        color: '#fff',
                        border: '1px solid rgba(255,255,255,0.4)',
                        borderRadius: '10px',
                        padding: '8px',
                        textAlign: 'center',
                        fontSize: `${storyLayout.textSize}px`,
                        zIndex: 5
                      }}
                    />
                  ) : (
                    <p
                      className={`studio-story-live-text story-font-${storyFont}`}
                      style={{
                        position: 'absolute',
                        left: `${storyLayout.textX}%`,
                        top: `${storyLayout.textY}%`,
                        transform: 'translate(-50%, -50%)',
                        fontSize: `${storyLayout.textSize}px`,
                        width: '84%',
                        margin: 0,
                        cursor: 'grab',
                        touchAction: 'none',
                        userSelect: 'none',
                        zIndex: 4
                      }}
                      onPointerDown={(e) => { e.stopPropagation(); dragKindRef.current = 'text'; }}
                      onDoubleClick={() => setEditingStoryText(true)}
                      onClick={() => { if (!content) setEditingStoryText(true); }}
                      title="Drag to move · Tap/Double-tap to edit"
                    >
                      {content || (previews.length ? 'Tap to add text...' : 'Tap to write Story text...')}
                    </p>
                  )}

                  {storyPollQ.trim() && (
                    <div
                      className="studio-story-live-sticker"
                      style={{
                        position: 'absolute',
                        left: `${storyLayout.stickerX}%`,
                        top: `${storyLayout.stickerY}%`,
                        transform: `translate(-50%, -50%) scale(${storyLayout.stickerScale})`,
                        cursor: 'grab',
                        touchAction: 'none',
                        userSelect: 'none',
                        zIndex: 4
                      }}
                      onPointerDown={(e) => { e.stopPropagation(); dragKindRef.current = 'sticker'; }}
                    >
                      📊 {storyPollQ}
                    </div>
                  )}
                  {previews.length > 1 && (
                    <span className="studio-story-slide-count">+{previews.length - 1} more slide(s)</span>
                  )}
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', marginTop: '8px', fontSize: '0.78rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span style={{ minWidth: '72px' }}>Text Size</span>
                    <input
                      type="range"
                      min="14"
                      max="40"
                      value={storyLayout.textSize}
                      onChange={(e) => setStoryLayout((p) => ({ ...p, textSize: Number(e.target.value) }))}
                      style={{ flex: 1 }}
                    />
                    <button type="button" className="btn-ghost btn-xs" onClick={() => setEditingStoryText((v) => !v)}>
                      {editingStoryText ? 'Done' : 'Edit Text'}
                    </button>
                  </div>
                  {storyPollQ.trim() && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <span style={{ minWidth: '72px' }}>Sticker Size</span>
                      <input
                        type="range"
                        min="0.7"
                        max="1.4"
                        step="0.05"
                        value={storyLayout.stickerScale}
                        onChange={(e) => setStoryLayout((p) => ({ ...p, stickerScale: Number(e.target.value) }))}
                        style={{ flex: 1 }}
                      />
                    </div>
                  )}
                  <span className="muted-text" style={{ fontSize: '0.72rem' }}>
                    Tip: Drag text, music, or sticker anywhere on the preview to position it.
                  </span>
                </div>
              </>
            ) : (
              <div className="studio-post-live-card">
                <div className="studio-post-live-meta">
                  <span className={`category-tag tag-${tab}`}>{tab}</span>
                  {feeling && <span>{feeling}</span>}
                  {locationTag && <span>· 📍 {locationTag}</span>}
                </div>
                {selectedMusic && (
                  <div className="post-music-pill" style={{ marginBottom: '6px' }}>
                    <Music size={13} /> <strong>{selectedMusic.title}</strong> · <span>{selectedMusic.artist}</span>
                  </div>
                )}
                <p className="studio-post-live-text">{content || 'Your caption preview...'}</p>
                {(() => {
                  const detectedEmbed = studioResolvedEmbed || (studioDetectedEmbed?.embedUrl ? studioDetectedEmbed : null);
                  if (!detectedEmbed || previews.length > 0) return null;
                  return (
                    <div className="post-embed-card" style={{ margin: '8px 0 0' }}>
                      <div style={{ padding: '6px 10px', fontSize: '0.76rem', fontWeight: 600, color: 'var(--primary)' }}>
                        🔗 {detectedEmbed.label} Embed Detected
                      </div>
                      <iframe
                        src={detectedEmbed.embedUrl}
                        title={detectedEmbed.label}
                        className={`post-embed-frame ${detectedEmbed.provider === 'instagram' ? 'ig-frame' : 'yt-frame'}`}
                        loading="lazy"
                      />
                    </div>
                  );
                })()}
                {previews.length > 0 && (
                  <div className={`studio-preview-grid count-${Math.min(previews.length, 4)}`} style={{ marginTop: '6px' }}>
                    {previews.map((p, idx) =>
                      p.type.startsWith('video/') ? (
                        <video key={idx} src={p.url} className="preview-media" muted />
                      ) : (
                        <img key={idx} src={p.url} alt="" style={{ filter: activeFilterCss }} />
                      )
                    )}
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="card" style={{ padding: '10px 12px', marginTop: 8 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
              <strong style={{ fontSize: 13 }}>Audience &amp; Privacy</strong>
              <select
                className="select-input"
                value={storyAudience}
                onChange={(e) => setStoryAudience(e.target.value)}
                style={{ width: 'auto', minWidth: 180 }}
              >
                <option value="public">🌍 Everyone (Public)</option>
                <option value="followers">👥 My Followers</option>
                <option value="close_friends">⭐ Close Friends</option>
                <option value="exclude">🚫 Exclude People...</option>
                <option value="only">🔒 Only Share With...</option>
              </select>
            </div>

            {(storyAudience === 'exclude' || storyAudience === 'only') && (
              <div style={{ marginTop: 8 }}>
                <input
                  type="text"
                  placeholder={storyAudience === 'exclude' ? 'Search people to hide from...' : 'Search people to share only with...'}
                  value={audienceQuery}
                  onChange={(e) => setAudienceQuery(e.target.value)}
                  style={{ width: '100%', marginBottom: 6 }}
                />
                {audienceUsers.length > 0 && (
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 6 }}>
                    {audienceUsers.map((u) => (
                      <button
                        key={u.id}
                        type="button"
                        className="btn-secondary btn-xs"
                        onClick={() => setAudienceUsers((prev) => prev.filter((x) => x.id !== u.id))}
                      >
                        @{u.username} ×
                      </button>
                    ))}
                  </div>
                )}
                {audienceResults.length > 0 && (
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', maxHeight: 90, overflowY: 'auto' }}>
                    {audienceResults.slice(0, 8).map((u) => {
                      const picked = audienceUsers.some((x) => x.id === u.id);
                      return (
                        <button
                          key={u.id}
                          type="button"
                          className={picked ? 'btn-primary btn-xs' : 'btn-ghost btn-xs'}
                          onClick={() =>
                            setAudienceUsers((prev) =>
                              picked ? prev.filter((x) => x.id !== u.id) : [...prev, u]
                            )
                          }
                        >
                          {picked ? '✓ ' : '+ '}{u.name} (@{u.username})
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>

          <button type="submit" className="btn-primary btn-full" disabled={submitting}>
            {submitting ? 'Publishing...' : `Publish ${tab.charAt(0).toUpperCase() + tab.slice(1)}`}
          </button>
        </form>
      </div>
      {showMusicPicker && (
        <MusicPickerModal
          onClose={() => setShowMusicPicker(false)}
          onSelect={(track) => {
            setSelectedMusic(track);
            setShowMusicPicker(false);
          }}
        />
      )}
    </div>
  );
}
