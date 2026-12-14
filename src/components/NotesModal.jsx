import React, { useEffect, useState } from 'react';
import { apiRequest, formatTimeAgo, mediaUrl } from '../api';
import { X, Paperclip, Send, StickyNote } from 'lucide-react';

export default function NotesModal({ open, onClose, onOpenProfile }) {
  const [notes, setNotes] = useState([]);
  const [noteInput, setNoteInput] = useState('');
  const [noteFile, setNoteFile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [posting, setPosting] = useState(false);

  const loadNotes = () => {
    setLoading(true);
    apiRequest('/api/phase3/notes')
      .then((d) => setNotes(d.notes || []))
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    if (open) loadNotes();
  }, [open]);

  if (!open) return null;

  const handleShareNote = async (e) => {
    e.preventDefault();
    if ((!noteInput.trim() && !noteFile) || posting) return;
    setPosting(true);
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
      alert(err.message || 'Failed to share note');
    } finally {
      setPosting(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '520px' }}>
        <div className="modal-header">
          <h3 style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <StickyNote size={19} /> 24h Notes &amp; Drops
          </h3>
          <button type="button" className="icon-btn" onClick={onClose}>
            <X size={20} />
          </button>
        </div>

        <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <form onSubmit={handleShareNote} style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <textarea
              rows={2}
              value={noteInput}
              onChange={(e) => setNoteInput(e.target.value)}
              placeholder="Share a 24h Note (thought, song, link, or attach any file)..."
              maxLength={280}
            />
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
              <label className="btn-secondary btn-sm" style={{ cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                <Paperclip size={15} />
                <span>{noteFile ? noteFile.name.slice(0, 20) : 'Attach Any File'}</span>
                <input
                  type="file"
                  accept="*/*"
                  hidden
                  onChange={(e) => setNoteFile(e.target.files?.[0] || null)}
                />
              </label>
              <button type="submit" className="btn-primary btn-sm" disabled={posting || (!noteInput.trim() && !noteFile)}>
                <Send size={14} /> {posting ? 'Sharing...' : 'Share Note'}
              </button>
            </div>
          </form>

          <div style={{ maxHeight: '340px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {loading && notes.length === 0 ? (
              <div className="muted-text" style={{ textAlign: 'center', padding: '16px' }}>Loading notes...</div>
            ) : notes.length === 0 ? (
              <div className="muted-text" style={{ textAlign: 'center', padding: '16px' }}>No active 24h notes yet. Be the first to share!</div>
            ) : (
              notes.map((n) => (
                <div
                  key={n.id}
                  style={{
                    padding: '10px 12px',
                    borderRadius: '12px',
                    background: 'var(--surface-alt)',
                    border: '1px solid var(--border)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '6px'
                  }}
                >
                  <div
                    style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer' }}
                    onClick={() => {
                      onClose?.();
                      n.user_id && onOpenProfile?.(n.user_id);
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <img src={mediaUrl(n.author_avatar)} alt={n.author_name} className="avatar-xs" />
                      <strong style={{ fontSize: '0.86rem' }}>{n.author_name || 'User'}</strong>
                    </div>
                    <span className="muted-text" style={{ fontSize: '0.74rem' }}>{formatTimeAgo(n.created_at)}</span>
                  </div>
                  {n.content && <p style={{ margin: 0, fontSize: '0.88rem', wordBreak: 'break-word' }}>{n.content}</p>}
                  {n.media_url && n.media_type === 'image' && (
                    <img
                      src={mediaUrl(n.media_url)}
                      alt={n.file_name || 'Note media'}
                      style={{ maxHeight: '220px', borderRadius: '10px', objectFit: 'contain', width: '100%' }}
                      onError={(e) => { e.currentTarget.style.display = 'none'; }}
                    />
                  )}
                  {n.media_url && n.media_type === 'video' && (
                    <video
                      src={mediaUrl(n.media_url)}
                      controls
                      style={{ maxHeight: '220px', borderRadius: '10px', width: '100%' }}
                      onError={(e) => { e.currentTarget.style.display = 'none'; }}
                    />
                  )}
                  {n.media_url && n.media_type !== 'image' && n.media_type !== 'video' && (
                    <a
                      href={mediaUrl(n.media_url)}
                      target="_blank"
                      rel="noopener noreferrer"
                      download
                      style={{ fontSize: '0.84rem', fontWeight: 600, color: 'var(--primary)', textDecoration: 'none' }}
                    >
                      📄 {n.file_name || 'Download File'} ↗
                    </a>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
