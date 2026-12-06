import React, { useState } from 'react';
import { apiRequest } from '../api';
import { useAuth } from '../context/AuthContext';
import { Image, Video, X, Send, Sparkles, Clock, Users, HelpCircle, Music } from 'lucide-react';
import MusicPickerModal from './MusicPickerModal';

export default function CreatePost({ onPostCreated, defaultCategory = 'fragment' }) {
  const { user } = useAuth();
  const [content, setContent] = useState('');
  const [mediaFile, setMediaFile] = useState(null);
  const [mediaPreview, setMediaPreview] = useState('');
  const [isVideo, setIsVideo] = useState(false);
  const [textCategory, setTextCategory] = useState(defaultCategory === 'post' ? 'post' : 'fragment');
  const [posting, setPosting] = useState(false);
  const [generatingAi, setGeneratingAi] = useState(false);
  const [showExtras, setShowExtras] = useState(false);
  const [scheduledFor, setScheduledFor] = useState('');
  const [collabUsername, setCollabUsername] = useState('');
  const [amaQuestion, setAmaQuestion] = useState('');
  const [showMusicPicker, setShowMusicPicker] = useState(false);
  const [selectedMusic, setSelectedMusic] = useState(null);

  const handleAiCaption = async () => {
    setGeneratingAi(true);
    try {
      const kind = isVideo ? 'vibe' : mediaFile ? 'post' : textCategory;
      const d = await apiRequest('/api/ai/caption', {
        method: 'POST',
        body: JSON.stringify({ topic: content, kind })
      });
      if (d.caption) setContent(d.caption);
    } catch {} finally {
      setGeneratingAi(false);
    }
  };

  const handleFileSelect = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setMediaFile(file);
    setIsVideo(file.type.startsWith('video/'));
    setMediaPreview(URL.createObjectURL(file));
  };

  const clearMedia = () => {
    setMediaFile(null);
    setMediaPreview('');
    setIsVideo(false);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!content.trim() && !mediaFile) return;
    setPosting(true);
    try {
      const formData = new FormData();
      formData.append('content', content);
      if (mediaFile) {
        formData.append('media', mediaFile);
      } else {
        formData.append('category', textCategory);
      }
      if (scheduledFor) {
        formData.append('scheduledAt', String(new Date(scheduledFor).getTime()));
      }
      if (collabUsername.trim()) {
        formData.append('collabUsername', collabUsername.trim());
      }
      if (amaQuestion.trim()) {
        formData.append('amaQuestion', amaQuestion.trim());
      }
      if (selectedMusic) {
        formData.append('music', JSON.stringify(selectedMusic));
      }
      const data = await apiRequest('/api/posts', {
        method: 'POST',
        body: formData
      });
      setContent('');
      setScheduledFor('');
      setCollabUsername('');
      setAmaQuestion('');
      setSelectedMusic(null);
      setShowExtras(false);
      clearMedia();
      if (data.scheduled) {
        alert('Time Capsule scheduled! It will auto-publish at your chosen date & time.');
      } else {
        onPostCreated?.(data.post);
      }
    } catch (err) {
      alert(err.message);
    } finally {
      setPosting(false);
    }
  };

  return (
    <div className="card create-post-card">
      <form onSubmit={handleSubmit}>
        <div className="create-post-top">
          <img src={user?.avatar} alt={user?.name} className="avatar-md" />
          <textarea
            rows={2}
            placeholder={`What's on your mind, ${user?.name?.split(' ')[0]}?`}
            value={content}
            onChange={(e) => setContent(e.target.value)}
          />
        </div>

        {mediaPreview && (
          <div className="media-preview-box">
            <button type="button" className="remove-media-btn" onClick={clearMedia}>
              <X size={16} />
            </button>
            {isVideo ? (
              <video src={mediaPreview} controls className="preview-media" />
            ) : (
              <img src={mediaPreview} alt="Upload preview" className="preview-media" />
            )}
          </div>
        )}

        <div className="create-post-actions">
          <div className="upload-buttons">
            <label className="upload-chip">
              <Image size={18} className="text-green" />
              <span>Photo</span>
              <input type="file" accept="image/*" hidden onChange={handleFileSelect} />
            </label>
            <label className="upload-chip">
              <Video size={18} className="text-red" />
              <span>Vibe (Video)</span>
              <input type="file" accept="video/*" hidden onChange={handleFileSelect} />
            </label>
            <button type="button" className="upload-chip" onClick={() => setShowMusicPicker(true)}>
              <Music size={18} style={{ color: '#8b5cf6' }} />
              <span>{selectedMusic ? 'Change Song' : 'Music'}</span>
            </button>
            {!mediaFile && (
              <div className="category-toggle-pill" title="Choose whether text goes to Fragments or Posts">
                <button
                  type="button"
                  className={textCategory === 'fragment' ? 'active' : ''}
                  onClick={() => setTextCategory('fragment')}
                >
                  Fragment
                </button>
                <button
                  type="button"
                  className={textCategory === 'post' ? 'active' : ''}
                  onClick={() => setTextCategory('post')}
                >
                  Post
                </button>
              </div>
            )}
          </div>
          <div className="create-post-right-btns">
            <button
              type="button"
              className="btn-ghost btn-sm"
              onClick={() => setShowExtras(!showExtras)}
              title="Time Capsule, Collab & AMA"
            >
              <Clock size={14} /> Options
            </button>
            <button
              type="button"
              className="btn-secondary btn-sm"
              onClick={handleAiCaption}
              disabled={generatingAi}
              title="Generate caption with Bondly AI Copilot"
            >
              <Sparkles size={14} />
              <span>{generatingAi ? 'Thinking...' : 'AI Caption'}</span>
            </button>
            <button
              type="submit"
              className="btn-primary btn-sm"
              disabled={posting || (!content.trim() && !mediaFile)}
            >
              <Send size={15} />
              <span>{posting ? 'Posting...' : 'Post'}</span>
            </button>
          </div>
        </div>
        {selectedMusic && (
          <div className="attached-music-chip" style={{ marginTop: '8px' }}>
            <span>🎵 {selectedMusic.title} — {selectedMusic.artist} (30s)</span>
            <button type="button" className="icon-btn" onClick={() => setSelectedMusic(null)}>
              <X size={14} />
            </button>
          </div>
        )}
        {showExtras && (
          <div className="create-extras-grid">
            <div className="form-group">
              <label><Clock size={12} /> Time Capsule (Schedule)</label>
              <input
                type="datetime-local"
                value={scheduledFor}
                onChange={(e) => setScheduledFor(e.target.value)}
              />
            </div>
            <div className="form-group">
              <label><Users size={12} /> Collab Username</label>
              <input
                type="text"
                placeholder="@priya"
                value={collabUsername}
                onChange={(e) => setCollabUsername(e.target.value)}
              />
            </div>
            <div className="form-group">
              <label><HelpCircle size={12} /> AMA / Q&amp;A Prompt</label>
              <input
                type="text"
                placeholder="Ask me anything..."
                value={amaQuestion}
                onChange={(e) => setAmaQuestion(e.target.value)}
              />
            </div>
          </div>
        )}
      </form>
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
