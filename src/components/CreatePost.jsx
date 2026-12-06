import React, { useState } from 'react';
import { apiRequest } from '../api';
import { useAuth } from '../context/AuthContext';
import { Image, Video, X, Send, Sparkles } from 'lucide-react';

export default function CreatePost({ onPostCreated, defaultCategory = 'fragment' }) {
  const { user } = useAuth();
  const [content, setContent] = useState('');
  const [mediaFile, setMediaFile] = useState(null);
  const [mediaPreview, setMediaPreview] = useState('');
  const [isVideo, setIsVideo] = useState(false);
  const [textCategory, setTextCategory] = useState(defaultCategory === 'post' ? 'post' : 'fragment');
  const [posting, setPosting] = useState(false);
  const [generatingAi, setGeneratingAi] = useState(false);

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
      const data = await apiRequest('/api/posts', {
        method: 'POST',
        body: formData
      });
      setContent('');
      clearMedia();
      onPostCreated?.(data.post);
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
      </form>
    </div>
  );
}
