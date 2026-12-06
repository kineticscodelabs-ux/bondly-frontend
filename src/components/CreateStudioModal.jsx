import React, { useState } from 'react';
import { apiRequest } from '../api';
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
  Link2
} from 'lucide-react';

const FILTERS = [
  { id: 'none', label: 'Normal', css: 'none' },
  { id: 'vivid', label: 'Vivid', css: 'saturate(1.45) contrast(1.08)' },
  { id: 'warm', label: 'Warm', css: 'sepia(0.28) saturate(1.25)' },
  { id: 'bw', label: 'B&W', css: 'grayscale(1) contrast(1.15)' },
  { id: 'vintage', label: 'Vintage', css: 'sepia(0.45) contrast(0.95) brightness(0.96)' },
  { id: 'cinema', label: 'Cinema', css: 'contrast(1.22) saturate(0.88) brightness(0.95)' }
];

const FEELINGS = ['', '💻 Building', '🎧 Listening to music', '✈️ Traveling', '☕ Coffee time', '🔥 Feeling hyped', '🌙 Late night thoughts'];

const STORY_GRADIENTS = [
  'linear-gradient(135deg, #6366f1, #ec4899)',
  'linear-gradient(135deg, #0ea5e9, #10b981)',
  'linear-gradient(135deg, #f59e0b, #ef4444)',
  'linear-gradient(135deg, #111827, #374151)'
];

export default function CreateStudioModal({ open, onClose, onCreated, onGoLive }) {
  const [tab, setTab] = useState('post'); // 'post' | 'fragment' | 'vibe' | 'story'
  const [content, setContent] = useState('');
  const [files, setFiles] = useState([]);
  const [previews, setPreviews] = useState([]);
  const [filterId, setFilterId] = useState('none');

  // Post extras
  const [feeling, setFeeling] = useState('');
  const [locationTag, setLocationTag] = useState('');
  const [pollQ, setPollQ] = useState('');
  const [pollOpts, setPollOpts] = useState('');
  const [collabUsername, setCollabUsername] = useState('');
  const [amaQuestion, setAmaQuestion] = useState('');
  const [scheduledFor, setScheduledFor] = useState('');
  const [isTrial, setIsTrial] = useState(false);

  // Story extras
  const [storyBg, setStoryBg] = useState(STORY_GRADIENTS[0]);
  const [storyAudience, setStoryAudience] = useState('public');
  const [storyPollQ, setStoryPollQ] = useState('');
  const [storyPollOpts, setStoryPollOpts] = useState('');
  const [countdownLabel, setCountdownLabel] = useState('');
  const [linkUrl, setLinkUrl] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [aiBusy, setAiBusy] = useState(false);

  if (!open) return null;

  const resetAll = () => {
    setContent('');
    setFiles([]);
    setPreviews([]);
    setFilterId('none');
    setFeeling('');
    setLocationTag('');
    setPollQ('');
    setPollOpts('');
    setCollabUsername('');
    setAmaQuestion('');
    setScheduledFor('');
    setIsTrial(false);
    setStoryPollQ('');
    setStoryPollOpts('');
    setCountdownLabel('');
    setLinkUrl('');
  };

  const handleFiles = (e) => {
    const list = Array.from(e.target.files || []).slice(0, 6);
    setFiles(list);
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
    } catch {} finally {
      setAiBusy(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      if (tab === 'story') {
        const fd = new FormData();
        if (files[0]) fd.append('media', files[0]);
        fd.append('textContent', content);
        fd.append('bgColor', storyBg);
        fd.append('audience', storyAudience);
        if (storyPollQ.trim() && storyPollOpts.trim()) {
          fd.append('stickerPollQ', storyPollQ.trim());
          fd.append('stickerPollOpts', storyPollOpts.trim());
        }
        if (countdownLabel.trim()) {
          fd.append('countdownLabel', countdownLabel.trim());
          fd.append('countdownAt', String(Date.now() + 86400000));
        }
        if (linkUrl.trim()) fd.append('linkUrl', linkUrl.trim());
        await apiRequest('/api/stories', { method: 'POST', body: fd });
        resetAll();
        onCreated?.('story');
        onClose();
        return;
      }

      const fd = new FormData();
      fd.append('content', content);
      if (tab === 'fragment') {
        fd.append('category', 'fragment');
      } else if (tab === 'vibe') {
        if (files[0]) fd.append('media', files[0]);
        if (isTrial) fd.append('isTrial', 'true');
      } else {
        if (files.length > 1) {
          files.forEach((f) => fd.append('mediaFiles', f));
        } else if (files[0]) {
          fd.append('media', files[0]);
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

      const d = await apiRequest('/api/posts', { method: 'POST', body: fd });
      resetAll();
      if (d.scheduled) alert('Time Capsule scheduled!');
      else onCreated?.(d.post);
      onClose();
    } catch (err) {
      alert(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const activeFilterCss = FILTERS.find((f) => f.id === filterId)?.css || 'none';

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
              placeholder={
                tab === 'fragment'
                  ? 'Write a quick thought or quote...'
                  : tab === 'story'
                  ? 'Story text or caption...'
                  : 'Write a caption...'
              }
              value={content}
              onChange={(e) => setContent(e.target.value)}
            />
            <button type="button" className="btn-secondary btn-sm" onClick={handleAiCaption} disabled={aiBusy}>
              <Sparkles size={14} /> {aiBusy ? 'Generating...' : 'AI Caption'}
            </button>
          </div>

          {tab === 'post' && (
            <>
              <label className="upload-label">
                <Image size={16} /> Select 1–6 Photos (Auto Collage Grid)
                <input type="file" accept="image/*" multiple hidden onChange={handleFiles} />
              </label>

              {previews.length > 0 && (
                <>
                  <div className={`studio-preview-grid count-${Math.min(previews.length, 4)}`}>
                    {previews.map((p, i) => (
                      <img key={i} src={p.url} alt="" style={{ filter: activeFilterCss }} />
                    ))}
                  </div>
                  <div className="filter-chips-row">
                    {FILTERS.map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        className={`filter-tab ${filterId === f.id ? 'active' : ''}`}
                        onClick={() => setFilterId(f.id)}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>
                </>
              )}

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
                <span><FlaskConical size={14} /> <strong>Trial Vibe</strong> (Show to non-followers first to test reach)</span>
              </label>
            </>
          )}

          {tab === 'story' && (
            <>
              <label className="upload-label">
                <Image size={16} /> {files[0] ? files[0].name : 'Optional Photo/Video (or use Gradient)'}
                <input type="file" accept="image/*,video/*" hidden onChange={handleFiles} />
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

          <button type="submit" className="btn-primary btn-full" disabled={submitting}>
            {submitting ? 'Publishing...' : `Publish ${tab.charAt(0).toUpperCase() + tab.slice(1)}`}
          </button>
        </form>
      </div>
    </div>
  );
}
