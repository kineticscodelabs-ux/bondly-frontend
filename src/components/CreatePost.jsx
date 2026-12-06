import React from 'react';
import { useAuth } from '../context/AuthContext';
import { mediaUrl } from '../api';
import { Image, Video, Sparkles, BookOpen } from 'lucide-react';

export default function CreatePost() {
  const { user } = useAuth();

  const openStudio = (tab = 'post') => {
    window.dispatchEvent(new CustomEvent('bondly:open-studio', { detail: { tab } }));
  };

  return (
    <div className="card create-post-card">
      <div className="create-post-top" style={{ alignItems: 'center' }}>
        <img src={mediaUrl(user?.avatar)} alt={user?.name} className="avatar-md" />
        <button
          type="button"
          onClick={() => openStudio('post')}
          style={{
            flex: 1,
            textAlign: 'left',
            background: 'var(--surface-alt)',
            border: '1px solid var(--border)',
            borderRadius: '999px',
            padding: '11px 16px',
            color: 'var(--text-muted)',
            cursor: 'pointer',
            fontSize: '0.92rem'
          }}
        >
          What&apos;s on your mind, {user?.name?.split(' ')[0] || 'there'}?
        </button>
      </div>

      <div className="create-post-actions" style={{ marginTop: '10px', paddingTop: '10px', borderTop: '1px solid var(--border)' }}>
        <div className="upload-buttons" style={{ width: '100%', justifyContent: 'space-between' }}>
          <button type="button" className="upload-chip" onClick={() => openStudio('post')}>
            <Image size={17} className="text-green" />
            <span>Post / Photos</span>
          </button>
          <button type="button" className="upload-chip" onClick={() => openStudio('vibe')}>
            <Video size={17} className="text-purple" />
            <span>Vibe</span>
          </button>
          <button type="button" className="upload-chip" onClick={() => openStudio('fragment')}>
            <Sparkles size={17} style={{ color: '#f59e0b' }} />
            <span>Fragment</span>
          </button>
          <button type="button" className="upload-chip" onClick={() => openStudio('story')}>
            <BookOpen size={17} style={{ color: '#3b82f6' }} />
            <span>Story</span>
          </button>
        </div>
      </div>
    </div>
  );
}
