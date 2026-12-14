import React, { useEffect, useState } from 'react';
import { apiRequest, formatTimeAgo, mediaUrl } from '../api';
import { X, Paperclip, Send, StickyNote, Trash2, Lock } from 'lucide-react';

export default function NotesModal({ open, onClose, user, onOpenMyChat }) {
  const [notes, setNotes] = useState([]);
  const [noteInput, setNoteInput] = useState('');
  const [noteFiles, setNoteFiles] = useState([]);
  const [loading, setLoading] = useState(false);
  const [posting, setPosting] = useState(false);

  const loadSelfChatNotes = () => {
    if (!user?.id) return;
    setLoading(true);
    apiRequest(`/api/messages/${user.id}`)
      .then((d) => setNotes([...(d.messages || [])].reverse()))
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    if (open && user?.id) loadSelfChatNotes();
  }, [open, user?.id]);

  if (!open) return null;

  const handleShareNote = async (e) => {
    e.preventDefault();
    if (!user?.id || (!noteInput.trim() && noteFiles.length === 0) || posting) return;
    setPosting(true);
    try {
      const created = [];
      if (noteFiles.length === 0) {
        const fd = new FormData();
        fd.append('content', noteInput.trim());
        const d = await apiRequest(`/api/messages/${user.id}`, { method: 'POST', body: fd });
        if (d.message) created.push(d.message);
      } else {
        for (let i = 0; i < noteFiles.length; i++) {
          const fd = new FormData();
          fd.append('content', i === 0 ? noteInput.trim() : '');
          fd.append('media', noteFiles[i]);
          const d = await apiRequest(`/api/messages/${user.id}`, { method: 'POST', body: fd });
          if (d.message) created.push(d.message);
        }
      }
      if (created.length > 0) {
        setNotes((prev) => [...created.reverse(), ...prev]);
        window.dispatchEvent(new CustomEvent('bondly:self-chat-updated'));
      }
      setNoteInput('');
      setNoteFiles([]);
    } catch (err) {
      alert(err.message || 'Failed to save note');
    } finally {
      setPosting(false);
    }
  };

  const handleDeleteNote = async (msgId) => {
    try {
      await apiRequest(`/api/messages/${msgId}?mode=unsend`, { method: 'DELETE' });
      setNotes((prev) => prev.filter((n) => n.id !== msgId));
      window.dispatchEvent(new CustomEvent('bondly:self-chat-updated'));
    } catch (err) {
      alert(err.message || 'Failed to delete note');
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '540px' }}>
        <div className="modal-header">
          <h3 style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <StickyNote size={19} /> My Notes &amp; Chat
            <span style={{ fontSize: '0.72rem', padding: '2px 8px', borderRadius: '999px', background: 'var(--primary-soft)', color: 'var(--primary)', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
              <Lock size={11} /> Only Me
            </span>
          </h3>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            {onOpenMyChat && (
              <button
                type="button"
                className="btn-secondary btn-xs"
                onClick={() => {
                  onClose?.();
                  onOpenMyChat();
                }}
              >
                Open Full Chat
              </button>
            )}
            <button type="button" className="icon-btn" onClick={onClose}>
              <X size={20} />
            </button>
          </div>
        </div>

        <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <form onSubmit={handleShareNote} style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <textarea
              rows={2}
              value={noteInput}
              onChange={(e) => setNoteInput(e.target.value)}
              placeholder="Message yourself — save notes, links, or multiple files..."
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
                <Send size={14} /> {posting ? 'Saving...' : 'Save to My Chat'}
              </button>
            </div>
          </form>

          <div style={{ maxHeight: '340px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {loading && notes.length === 0 ? (
              <div className="muted-text" style={{ textAlign: 'center', padding: '16px' }}>Loading your notes...</div>
            ) : notes.length === 0 ? (
              <div className="muted-text" style={{ textAlign: 'center', padding: '16px' }}>No saved messages yet. Message yourself here or in Messages → My Chat!</div>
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
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <span className="muted-text" style={{ fontSize: '0.74rem' }}>{formatTimeAgo(n.created_at)}</span>
                    <button
                      type="button"
                      className="icon-btn"
                      title="Delete"
                      style={{ color: '#ef4444' }}
                      onClick={() => handleDeleteNote(n.id)}
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                  {n.content && n.media_type !== 'file' && (
                    <p style={{ margin: 0, fontSize: '0.88rem', wordBreak: 'break-word' }}>{n.content}</p>
                  )}
                  {n.media_url && n.media_type === 'image' && (
                    <img
                      src={mediaUrl(n.media_url)}
                      alt="Saved media"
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
                  {n.media_url && n.media_type === 'file' && (
                    <a
                      href={mediaUrl(n.media_url)}
                      target="_blank"
                      rel="noopener noreferrer"
                      download
                      style={{ fontSize: '0.84rem', fontWeight: 600, color: 'var(--primary)', textDecoration: 'none' }}
                    >
                      📄 {n.content || 'Download File'} ↗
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
