import React, { useEffect, useState } from 'react';
import { apiRequest, formatTimeAgo, mediaUrl } from '../api';
import { X, Paperclip, Send, StickyNote, Trash2, Lock } from 'lucide-react';

export default function NotesModal({ open, onClose, onOpenProfile }) {
  const [notes, setNotes] = useState([]);
  const [noteInput, setNoteInput] = useState('');
  const [noteFiles, setNoteFiles] = useState([]);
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
    if ((!noteInput.trim() && noteFiles.length === 0) || posting) return;
    setPosting(true);
    try {
      const fd = new FormData();
      fd.append('content', noteInput.trim());
      for (const f of noteFiles) {
        fd.append('mediaFiles', f);
      }
      const d = await apiRequest('/api/phase3/notes', {
        method: 'POST',
        body: fd
      });
      if (d.note) setNotes((prev) => [d.note, ...prev]);
      setNoteInput('');
      setNoteFiles([]);
    } catch (err) {
      alert(err.message || 'Failed to save note');
    } finally {
      setPosting(false);
    }
  };

  const handleDeleteNote = async (noteId) => {
    try {
      await apiRequest(`/api/phase3/notes/${noteId}`, { method: 'DELETE' });
      setNotes((prev) => prev.filter((n) => n.id !== noteId));
    } catch (err) {
      alert(err.message || 'Failed to delete note');
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '540px' }}>
        <div className="modal-header">
          <h3 style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <StickyNote size={19} /> Notes &amp; Drops
            <span style={{ fontSize: '0.72rem', padding: '2px 8px', borderRadius: '999px', background: 'var(--primary-soft)', color: 'var(--primary)', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
              <Lock size={11} /> Only Me
            </span>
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
              placeholder="Save a private 24h Note (text, links, or attach multiple files)..."
              maxLength={280}
            />
            {noteFiles.length > 0 && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                {noteFiles.map((f, idx) => (
                  <span
                    key={`${f.name}-${idx}`}
                    style={{
                      fontSize: '0.75rem',
                      padding: '3px 8px',
                      borderRadius: '999px',
                      background: 'var(--surface-alt)',
                      border: '1px solid var(--border)',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '6px'
                    }}
                  >
                    📎 {f.name.slice(0, 18)}
                    <button
                      type="button"
                      onClick={() => setNoteFiles((prev) => prev.filter((_, i) => i !== idx))}
                      style={{ border: 'none', background: 'none', color: '#ef4444', cursor: 'pointer', padding: 0, fontWeight: 700 }}
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            )}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
              <label className="btn-secondary btn-sm" style={{ cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                <Paperclip size={15} />
                <span>{noteFiles.length > 0 ? `Add More (${noteFiles.length}/10)` : 'Attach Files'}</span>
                <input
                  type="file"
                  accept="*/*"
                  multiple
                  hidden
                  onChange={(e) => {
                    const picked = Array.from(e.target.files || []);
                    if (picked.length > 0) {
                      setNoteFiles((prev) => [...prev, ...picked].slice(0, 10));
                    }
                    e.target.value = '';
                  }}
                />
              </label>
              <button type="submit" className="btn-primary btn-sm" disabled={posting || (!noteInput.trim() && noteFiles.length === 0)}>
                <Send size={14} /> {posting ? 'Saving...' : 'Save Note'}
              </button>
            </div>
          </form>

          <div style={{ maxHeight: '340px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {loading && notes.length === 0 ? (
              <div className="muted-text" style={{ textAlign: 'center', padding: '16px' }}>Loading your private notes...</div>
            ) : notes.length === 0 ? (
              <div className="muted-text" style={{ textAlign: 'center', padding: '16px' }}>No private notes yet. Only you can see what you save here!</div>
            ) : (
              notes.map((n) => {
                const attachments = Array.isArray(n.files) && n.files.length > 0
                  ? n.files
                  : n.media_url
                  ? [{ url: n.media_url, mediaType: n.media_type, fileName: n.file_name }]
                  : [];
                return (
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
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                      <div
                        style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer' }}
                        onClick={() => {
                          onClose?.();
                          n.user_id && onOpenProfile?.(n.user_id);
                        }}
                      >
                        <img src={mediaUrl(n.author_avatar)} alt={n.author_name} className="avatar-xs" />
                        <strong style={{ fontSize: '0.86rem' }}>{n.author_name || 'You'}</strong>
                        <span className="muted-text" style={{ fontSize: '0.74rem' }}>· {formatTimeAgo(n.created_at)}</span>
                      </div>
                      <button
                        type="button"
                        className="icon-btn"
                        title="Delete Note"
                        style={{ color: '#ef4444' }}
                        onClick={() => handleDeleteNote(n.id)}
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                    {n.content && <p style={{ margin: 0, fontSize: '0.88rem', wordBreak: 'break-word' }}>{n.content}</p>}
                    {attachments.map((att, idx) =>
                      att.mediaType === 'image' ? (
                        <img
                          key={idx}
                          src={mediaUrl(att.url)}
                          alt={att.fileName || 'Note media'}
                          style={{ maxHeight: '220px', borderRadius: '10px', objectFit: 'contain', width: '100%' }}
                          onError={(e) => { e.currentTarget.style.display = 'none'; }}
                        />
                      ) : att.mediaType === 'video' ? (
                        <video
                          key={idx}
                          src={mediaUrl(att.url)}
                          controls
                          style={{ maxHeight: '220px', borderRadius: '10px', width: '100%' }}
                          onError={(e) => { e.currentTarget.style.display = 'none'; }}
                        />
                      ) : (
                        <a
                          key={idx}
                          href={mediaUrl(att.url)}
                          target="_blank"
                          rel="noopener noreferrer"
                          download
                          style={{ fontSize: '0.84rem', fontWeight: 600, color: 'var(--primary)', textDecoration: 'none' }}
                        >
                          📄 {att.fileName || 'Download File'} ↗
                        </a>
                      )
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
