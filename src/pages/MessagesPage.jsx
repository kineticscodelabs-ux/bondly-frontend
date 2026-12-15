import React, { useEffect, useRef, useState } from 'react';
import { apiRequest, formatTimeAgo, mediaUrl } from '../api';
import { playMessageSound } from '../utils/soundEffects';
import { useAuth } from '../context/AuthContext';
import { encryptMessage, decryptMessage, isEncryptedPayload } from '../utils/e2ee';
import GifPicker from '../components/GifPicker';
import StickerEmojiPicker from '../components/StickerEmojiPicker';
import {
  Phone,
  Video,
  Send,
  Image,
  Reply,
  Smile,
  X,
  ArrowLeft,
  Forward,
  MoreVertical,
  Edit3,
  Trash2,
  RotateCcw,
  Mic,
  Square,
  Lock,
  Sparkles,
  Ghost,
  KeyRound,
  Eye,
  Flame
} from 'lucide-react';

const MSG_EMOJIS = ['❤️', '👍', '😂', '😮', '🔥'];

export default function MessagesPage({ activeChatUser, setActiveChatUser, onStartCall, onOpenProfile }) {
  const { user, socket, onlineUserIds } = useAuth();
  const [conversations, setConversations] = useState([]);
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState('');
  const [mediaFile, setMediaFile] = useState(null);
  const [replyTo, setReplyTo] = useState(null);
  const [reactPickerId, setReactPickerId] = useState(null);
  const [menuMsgId, setMenuMsgId] = useState(null);
  const [showHeaderMenu, setShowHeaderMenu] = useState(false);
  const [editingMsgId, setEditingMsgId] = useState(null);
  const [editText, setEditText] = useState('');
  const [forwardMsg, setForwardMsg] = useState(null);
  const [peerTyping, setPeerTyping] = useState(false);

  // Phase 2: Voice Notes, E2EE Secret Chat, AI Smart Replies
  const [recording, setRecording] = useState(false);
  const mediaRecorderRef = useRef(null);
  const audioChunksRef = useRef([]);
  const [e2eeEnabled, setE2eeEnabled] = useState(false);
  const [e2eeKey, setE2eeKey] = useState('');
  const [decryptedMap, setDecryptedMap] = useState({});
  const [smartReplies, setSmartReplies] = useState([]);
  const [vanishMode, setVanishMode] = useState(false);
  const [screenshotBanner, setScreenshotBanner] = useState('');

  // Phase 3: Notes, Chat Lock, View Once, Bondly Blend
  const [notes, setNotes] = useState([]);
  const [noteInput, setNoteInput] = useState('');
  const [unlockedIds, setUnlockedIds] = useState([]);
  const [unlockCode, setUnlockCode] = useState('');
  const [hasLockedChats, setHasLockedChats] = useState(false);
  const [viewOnce, setViewOnce] = useState(false);
  const [blendVibes, setBlendVibes] = useState(null);
  const [showStickerPicker, setShowStickerPicker] = useState(false);
  const [showGifPicker, setShowGifPicker] = useState(false);

  const messagesEndRef = useRef(null);
  const chatListRef = useRef(null);
  const sendingRef = useRef(false);
  const typingTimeoutRef = useRef(null);
  const peerTypingTimeoutRef = useRef(null);

  const appendUniqueMessage = (prev, msg) => {
    if (!msg?.id) return prev;
    return prev.some((m) => m.id === msg.id) ? prev : [...prev, msg];
  };

  const loadConversations = async (unlocked = unlockedIds) => {
    try {
      const qs = unlocked.length ? `?unlocked=${unlocked.join(',')}` : '';
      const data = await apiRequest(`/api/messages/conversations${qs}`);
      setConversations(data.conversations || []);
      setHasLockedChats(!!data.hasLockedChats);
    } catch {}
  };

  const loadNotes = async () => {
    try {
      const d = await apiRequest('/api/phase3/notes');
      setNotes(d.notes || []);
    } catch {}
  };

  useEffect(() => {
    loadNotes();
  }, []);

  const handlePostNote = async (e) => {
    e.preventDefault();
    if (!noteInput.trim()) return;
    try {
      await apiRequest('/api/phase3/notes', {
        method: 'POST',
        body: JSON.stringify({ content: noteInput })
      });
      setNoteInput('');
      loadNotes();
    } catch {}
  };

  const handleUnlockChats = async (e) => {
    e.preventDefault();
    if (!unlockCode.trim()) return;
    try {
      const d = await apiRequest('/api/phase3/chat-lock/unlock', {
        method: 'POST',
        body: JSON.stringify({ secretCode: unlockCode })
      });
      setUnlockedIds(d.unlockedPeerIds || []);
      setUnlockCode('');
      loadConversations(d.unlockedPeerIds || []);
    } catch {}
  };

  const handleLockCurrentChat = async () => {
    if (!activeChatUser) return;
    const code = window.prompt('Set a Secret Code (3+ chars) to hide this chat:');
    if (!code || code.trim().length < 3) return;
    await apiRequest('/api/phase3/chat-lock', {
      method: 'POST',
      body: JSON.stringify({ peerId: activeChatUser.id, secretCode: code.trim() })
    });
    setActiveChatUser(null);
    loadConversations();
  };

  const handleOpenBlend = async () => {
    if (!activeChatUser) return;
    try {
      const d = await apiRequest(`/api/phase3/blend/${activeChatUser.id}`);
      setBlendVibes(d.vibes || []);
    } catch {}
  };

  const loadMessages = async (peerId) => {
    try {
      const data = await apiRequest(`/api/messages/${peerId}`);
      setMessages(data.messages || []);
      loadConversations();
    } catch {}
  };

  useEffect(() => {
    loadConversations();
    const onSelfUpdated = () => {
      loadConversations();
      if (activeChatUser?.id === user?.id && user?.id) {
        loadMessages(user.id);
      }
    };
    window.addEventListener('bondly:self-chat-updated', onSelfUpdated);
    return () => window.removeEventListener('bondly:self-chat-updated', onSelfUpdated);
  }, [activeChatUser?.id, user?.id]);

  useEffect(() => {
    if (activeChatUser?.id) {
      loadMessages(activeChatUser.id);
      setPeerTyping(false);
      setMenuMsgId(null);
      setEditingMsgId(null);
    }
  }, [activeChatUser?.id]);

  useEffect(() => {
    const el = chatListRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }, [messages.length, peerTyping, activeChatUser?.id]);

  // Decrypt any E2EE messages when messages or key changes
  useEffect(() => {
    let active = true;
    (async () => {
      const next = {};
      for (const m of messages) {
        if (isEncryptedPayload(m.content)) {
          next[m.id] = await decryptMessage(m.content, e2eeKey);
        }
      }
      if (active) setDecryptedMap(next);
    })();
    return () => { active = false; };
  }, [messages, e2eeKey]);

  const handleSuggestReplies = async () => {
    const lastPeerMsg = [...messages].reverse().find((m) => m.sender_id !== user.id && m.content);
    const msgText = lastPeerMsg ? (decryptedMap[lastPeerMsg.id] || lastPeerMsg.content) : '';
    try {
      const d = await apiRequest('/api/ai/smart-replies', {
        method: 'POST',
        body: JSON.stringify({ message: msgText })
      });
      setSmartReplies(d.replies || []);
    } catch {}
  };

  const toggleVoiceRecording = async () => {
    if (!activeChatUser) return;
    if (!recording) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        const mr = new MediaRecorder(stream);
        audioChunksRef.current = [];
        mr.ondataavailable = (e) => {
          if (e.data.size > 0) audioChunksRef.current.push(e.data);
        };
        mr.onstop = async () => {
          stream.getTracks().forEach((t) => t.stop());
          const blob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
          const formData = new FormData();
          formData.append('media', blob, `voice-${Date.now()}.webm`);
          formData.append('content', '🎤 Voice note');
          try {
            const data = await apiRequest(`/api/messages/${activeChatUser.id}`, {
              method: 'POST',
              body: formData
            });
            setMessages((prev) => appendUniqueMessage(prev, data.message));
            loadConversations();
          } catch (err) {
            alert(err.message);
          }
        };
        mr.start();
        mediaRecorderRef.current = mr;
        setRecording(true);
      } catch {
        alert('Microphone access is required for voice notes.');
      }
    } else {
      mediaRecorderRef.current?.stop();
      setRecording(false);
    }
  };

  useEffect(() => {
    if (!socket) return;

    const onNewMessage = (msg) => {
      if (msg.sender_id !== user?.id) {
        playMessageSound();
      }
      if (
        activeChatUser &&
        ((msg.sender_id === activeChatUser.id && msg.receiver_id === user.id) ||
          (msg.sender_id === user.id && msg.receiver_id === activeChatUser.id))
      ) {
        setMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]));
        if (msg.sender_id === activeChatUser.id) {
          clearTimeout(peerTypingTimeoutRef.current);
          setPeerTyping(false);
        }
      }
      loadConversations();
    };

    const onMessageUpdated = (updated) => {
      setMessages((prev) => prev.map((m) => (m.id === updated.id ? { ...m, ...updated } : m)));
      loadConversations();
    };

    const onMessageDeleted = ({ messageId }) => {
      setMessages((prev) => prev.filter((m) => m.id !== messageId));
      loadConversations();
    };

    const onMessageReaction = ({ messageId, reaction }) => {
      setMessages((prev) => prev.map((m) => (m.id === messageId ? { ...m, reaction } : m)));
    };

    const onTypingStart = ({ from }) => {
      if (activeChatUser?.id === from) {
        setPeerTyping(true);
        clearTimeout(peerTypingTimeoutRef.current);
        peerTypingTimeoutRef.current = setTimeout(() => {
          setPeerTyping(false);
        }, 3500);
      }
    };

    const onTypingStop = ({ from }) => {
      if (activeChatUser?.id === from) {
        clearTimeout(peerTypingTimeoutRef.current);
        setPeerTyping(false);
      }
    };

    const onVanishCleared = () => {
      setMessages((prev) => prev.filter((m) => !m.is_vanish));
    };

    const onScreenshotAlert = ({ from, byName }) => {
      if (activeChatUser?.id === from) {
        setScreenshotBanner(`⚠️ ${byName || 'User'} took a screenshot / lost focus in Vanish Mode!`);
        setTimeout(() => setScreenshotBanner(''), 4000);
      }
    };

    const onMessagesRead = ({ by }) => {
      if (activeChatUser?.id === by) {
        setMessages((prev) => prev.map((m) => (m.sender_id === user?.id ? { ...m, is_read: 1 } : m)));
      }
    };

    socket.on('message:new', onNewMessage);
    socket.on('message:updated', onMessageUpdated);
    socket.on('message:deleted', onMessageDeleted);
    socket.on('message:reaction', onMessageReaction);
    socket.on('message:read', onMessagesRead);
    socket.on('typing:start', onTypingStart);
    socket.on('typing:stop', onTypingStop);
    socket.on('message:vanish_cleared', onVanishCleared);
    socket.on('chat:screenshot_alert', onScreenshotAlert);

    return () => {
      socket.off('message:new', onNewMessage);
      socket.off('message:updated', onMessageUpdated);
      socket.off('message:deleted', onMessageDeleted);
      socket.off('message:reaction', onMessageReaction);
      socket.off('message:read', onMessagesRead);
      socket.off('typing:start', onTypingStart);
      socket.off('typing:stop', onTypingStop);
      clearTimeout(peerTypingTimeoutRef.current);
      socket.off('message:vanish_cleared', onVanishCleared);
      socket.off('chat:screenshot_alert', onScreenshotAlert);
    };
  }, [socket, activeChatUser?.id, user?.id]);

  // Vanish Mode screenshot / PrintScreen detection
  useEffect(() => {
    if (!vanishMode || !activeChatUser || !socket) return;
    const onKeyUp = (e) => {
      if (e.key === 'PrintScreen') {
        socket.emit('chat:screenshot_alert', { to: activeChatUser.id, byName: user?.name });
      }
    };
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [vanishMode, activeChatUser?.id, socket]);

  const handleTyping = (val) => {
    setText(val);
    if (!socket || !activeChatUser) return;
    clearTimeout(typingTimeoutRef.current);
    if (!val.trim()) {
      socket.emit('typing:stop', { to: activeChatUser.id });
      return;
    }
    socket.emit('typing:start', { to: activeChatUser.id });
    typingTimeoutRef.current = setTimeout(() => {
      socket.emit('typing:stop', { to: activeChatUser.id });
    }, 1200);
  };

  const handleSend = async (e) => {
    e.preventDefault();
    if (sendingRef.current) return;
    if (!activeChatUser || (!text.trim() && !mediaFile)) return;

    const draftText = text;
    const draftMedia = mediaFile;
    const draftReply = replyTo;
    const draftViewOnce = viewOnce;

    sendingRef.current = true;
    setText('');
    setMediaFile(null);
    setReplyTo(null);
    setViewOnce(false);
    setSmartReplies([]);
    socket?.emit('typing:stop', { to: activeChatUser.id });

    try {
      const formData = new FormData();
      const outgoingText =
        e2eeEnabled && e2eeKey.trim() && draftText.trim()
          ? await encryptMessage(draftText.trim(), e2eeKey.trim())
          : draftText;
      formData.append('content', outgoingText);
      if (vanishMode) formData.append('isVanish', 'true');
      if (draftViewOnce) formData.append('viewOnce', 'true');
      if (draftMedia) formData.append('media', draftMedia);
      if (draftReply) formData.append('replyToId', draftReply.id);

      const data = await apiRequest(`/api/messages/${activeChatUser.id}`, {
        method: 'POST',
        body: formData
      });
      setMessages((prev) => appendUniqueMessage(prev, data.message));
      loadConversations();
    } catch (err) {
      setText(draftText);
      if (draftMedia) setMediaFile(draftMedia);
      if (draftReply) setReplyTo(draftReply);
      alert(err.message);
    } finally {
      sendingRef.current = false;
    }
  };

  const handleReactMessage = async (messageId, emoji) => {
    setReactPickerId(null);
    try {
      await apiRequest(`/api/messages/${messageId}/react`, {
        method: 'POST',
        body: JSON.stringify({ reaction: emoji })
      });
    } catch {}
  };

  const handleSaveEdit = async (messageId) => {
    if (!editText.trim()) return;
    try {
      const data = await apiRequest(`/api/messages/${messageId}`, {
        method: 'PUT',
        body: JSON.stringify({ content: editText })
      });
      setMessages((prev) => prev.map((m) => (m.id === messageId ? data.message : m)));
      setEditingMsgId(null);
      setEditText('');
    } catch (err) {
      alert(err.message);
    }
  };

  const handleDeleteMessage = async (messageId, mode) => {
    setMenuMsgId(null);
    try {
      const data = await apiRequest(`/api/messages/${messageId}?mode=${mode}`, {
        method: 'DELETE'
      });
      if (mode === 'me' || mode === 'unsend') {
        setMessages((prev) => prev.filter((m) => m.id !== messageId));
      } else if (mode === 'everyone' && data.message) {
        setMessages((prev) => prev.map((m) => (m.id === messageId ? { ...m, ...data.message } : m)));
      }
      loadConversations();
    } catch (err) {
      alert(err.message);
    }
  };

  const handleForwardTo = async (targetUser) => {
    if (!forwardMsg) return;
    try {
      const data = await apiRequest(`/api/messages/${forwardMsg.id}/forward`, {
        method: 'POST',
        body: JSON.stringify({ targetUserId: targetUser.id })
      });
      if (activeChatUser?.id === targetUser.id && data.message) {
        setMessages((prev) => [...prev, data.message]);
      }
      setForwardMsg(null);
      loadConversations();
    } catch (err) {
      alert(err.message);
    }
  };

  const handleClearChat = async () => {
    if (!activeChatUser) return;
    if (!window.confirm(`Clear all messages with ${activeChatUser.name} for yourself?`)) return;
    try {
      await apiRequest(`/api/messages/clear/${activeChatUser.id}`, { method: 'DELETE' });
      setMessages([]);
      loadConversations();
    } catch (err) {
      alert(err.message);
    }
  };

  const isPeerOnline = activeChatUser ? onlineUserIds.includes(activeChatUser.id) : false;

  return (
    <div className={`card messages-layout ${activeChatUser ? 'chat-open' : ''}`}>
      <aside className="conversations-sidebar">
        <div className="conversations-header">
          <h3>Messages</h3>
          {hasLockedChats && (
            <form onSubmit={handleUnlockChats} className="otp-input-row" style={{ marginTop: '8px' }}>
              <input
                type="password"
                placeholder="Secret Code to unlock hidden chats"
                value={unlockCode}
                onChange={(e) => setUnlockCode(e.target.value)}
              />
              <button type="submit" className="btn-secondary btn-sm">Unlock</button>
            </form>
          )}
        </div>
        <div className="conversations-list">
          {user && (() => {
            const selfConv = conversations.find((c) => c.user.id === user.id);
            const selfUser = { id: user.id, name: `${user.name} (You)`, username: user.username, avatar: user.avatar, isSelf: true };
            const isSelected = activeChatUser?.id === user.id;
            return (
              <div
                key={`self-${user.id}`}
                className={`conversation-item ${isSelected ? 'active' : ''}`}
                onClick={() => setActiveChatUser(selfUser)}
              >
                <div className="avatar-status-wrap">
                  <img src={mediaUrl(user.avatar)} alt={user.name} className="avatar-md" />
                </div>
                <div className="conversation-meta">
                  <div className="conversation-top">
                    <strong>📝 My Chat (Saved Notes)</strong>
                    {selfConv?.lastMessage && <span>{formatTimeAgo(selfConv.lastMessage.created_at)}</span>}
                  </div>
                  <div className="conversation-bottom">
                    <p>
                      {selfConv?.lastMessage
                        ? selfConv.lastMessage.content || 'Saved file / media'
                        : 'Message yourself · Private Notes 🔒'}
                    </p>
                  </div>
                </div>
              </div>
            );
          })()}
          {conversations.filter((c) => c.user.id !== user?.id).map((c) => {
            const online = onlineUserIds.includes(c.user.id);
            const isSelected = activeChatUser?.id === c.user.id;
            return (
              <div
                key={c.user.id}
                className={`conversation-item ${isSelected ? 'active' : ''}`}
                onClick={() => setActiveChatUser(c.user)}
              >
                <div className="avatar-status-wrap">
                  <img src={mediaUrl(c.user.avatar)} alt={c.user.name} className="avatar-md" />
                  {online && <span className="online-dot" />}
                </div>
                <div className="conversation-meta">
                  <div className="conversation-top">
                    <strong>{c.user.name}</strong>
                    {c.lastMessage && <span>{formatTimeAgo(c.lastMessage.created_at)}</span>}
                  </div>
                  <div className="conversation-bottom">
                    <p>
                      {c.lastMessage
                        ? c.lastMessage.deleted_for_everyone
                          ? 'Message deleted'
                          : c.lastMessage.content?.startsWith('__BONDLY_POST__:')
                          ? '📩 Shared a post'
                          : /^https?:\/\/(.*\.gif(\?.*)?$|media[0-9]*\.giphy\.com\/)/i.test(c.lastMessage.content || '')
                          ? '🎞️ GIF'
                          : c.lastMessage.content || 'Sent media'
                        : 'Start a conversation'}
                    </p>
                    {c.unreadCount > 0 && <span className="badge-count">{c.unreadCount}</span>}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </aside>

      <section className="chat-pane">
        {!activeChatUser ? (
          <div className="empty-state chat-empty">
            Select a conversation to start chatting or make a voice/video call.
          </div>
        ) : (
          <>
            <div className="chat-header">
              <div className="chat-header-user" style={{ minWidth: 0, flex: 1 }}>
                <button className="icon-btn mobile-only" onClick={() => setActiveChatUser(null)} style={{ flexShrink: 0 }}>
                  <ArrowLeft size={19} />
                </button>
                <div
                  className="avatar-status-wrap clickable"
                  style={{ flexShrink: 0 }}
                  onClick={() => onOpenProfile(activeChatUser.id)}
                >
                  <img src={mediaUrl(activeChatUser.avatar)} alt={activeChatUser.name} className="avatar-md" />
                  {isPeerOnline && <span className="online-dot" />}
                </div>
                <div className="clickable" style={{ minWidth: 0, flex: 1 }} onClick={() => onOpenProfile(activeChatUser.id)}>
                  <h4 style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', margin: 0 }}>{activeChatUser.name}</h4>
                  <span className="chat-status" style={{ display: 'block', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {activeChatUser.id === user?.id
                      ? 'Saved Notes · Only You 🔒'
                      : peerTyping
                      ? 'Typing...'
                      : isPeerOnline
                      ? 'Active now'
                      : activeChatUser.last_seen
                      ? `Last seen ${new Date(activeChatUser.last_seen).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
                      : 'Offline'}
                  </span>
                </div>
              </div>

              <div className="chat-header-actions" style={{ position: 'relative', flexShrink: 0 }}>
                {activeChatUser.id !== user?.id && (
                  <>
                    <button
                      className="icon-btn-circle"
                      title="Voice Call"
                      onClick={() => onStartCall(activeChatUser, 'audio')}
                    >
                      <Phone size={18} />
                    </button>
                    <button
                      className="icon-btn-circle"
                      title="Video Call"
                      onClick={() => onStartCall(activeChatUser, 'video')}
                    >
                      <Video size={18} />
                    </button>
                  </>
                )}
                <button
                  className="icon-btn-circle"
                  title="Chat Options"
                  onClick={() => setShowHeaderMenu((s) => !s)}
                >
                  <MoreVertical size={18} />
                </button>

                {showHeaderMenu && (
                  <div
                    className="msg-context-menu"
                    style={{ position: 'absolute', top: 42, right: 0, zIndex: 50, minWidth: 190 }}
                  >
                    <button
                      onClick={() => {
                        setShowHeaderMenu(false);
                        handleOpenBlend();
                      }}
                    >
                      <Flame size={14} /> Bondly Blend
                    </button>
                    <button
                      onClick={() => {
                        setShowHeaderMenu(false);
                        handleLockCurrentChat();
                      }}
                    >
                      <KeyRound size={14} /> Lock Chat
                    </button>
                    <button
                      onClick={async () => {
                        setShowHeaderMenu(false);
                        const next = !vanishMode;
                        setVanishMode(next);
                        if (!next && activeChatUser) {
                          await apiRequest(`/api/messages/vanish/clear/${activeChatUser.id}`, { method: 'POST' }).catch(() => {});
                          setMessages((prev) => prev.filter((m) => !m.is_vanish));
                        }
                      }}
                    >
                      <Ghost size={14} /> {vanishMode ? 'Disable Vanish Mode' : 'Vanish Mode'}
                    </button>
                    <button
                      onClick={() => {
                        setShowHeaderMenu(false);
                        setE2eeEnabled(!e2eeEnabled);
                      }}
                    >
                      <Lock size={14} /> {e2eeEnabled ? 'Disable E2EE' : 'Enable E2EE'}
                    </button>
                    <button
                      className="danger"
                      onClick={() => {
                        setShowHeaderMenu(false);
                        handleClearChat();
                      }}
                    >
                      <Trash2 size={14} /> Clear Chat
                    </button>
                  </div>
                )}
              </div>
            </div>

            {vanishMode && (
              <div className="vanish-bar">
                <Ghost size={14} />
                <span>Vanish Mode Active — messages disappear when you turn off Vanish Mode</span>
              </div>
            )}

            {screenshotBanner && <div className="alert-error">{screenshotBanner}</div>}

            {e2eeEnabled && (
              <div className="e2ee-bar">
                <Lock size={14} />
                <span>E2EE Secret Mode</span>
                <input
                  type="password"
                  placeholder="Enter shared secret key..."
                  value={e2eeKey}
                  onChange={(e) => setE2eeKey(e.target.value)}
                />
              </div>
            )}

            <div className="chat-messages" ref={chatListRef}>
              {messages.map((m) => {
                const isMine = m.sender_id === user.id;
                const isDeletedAll = !!m.deleted_for_everyone;
                return (
                  <div key={m.id} className={`chat-msg-row ${isMine ? 'mine' : 'theirs'}`}>
                    <div className="chat-msg-wrap">
                      {m.reply_content && !isDeletedAll && (
                        <div className="msg-reply-preview">
                          Replying to: &quot;{m.reply_content.slice(0, 60)}&quot;
                        </div>
                      )}

                      <div className={`chat-bubble ${isDeletedAll ? 'deleted-bubble' : ''}`}>
                        {!!m.is_forwarded && !isDeletedAll && (
                          <span className="msg-forwarded-tag">
                            <Forward size={11} /> Forwarded
                          </span>
                        )}

                        {isDeletedAll ? (
                          <p className="deleted-text">This message was deleted</p>
                        ) : editingMsgId === m.id ? (
                          <div className="msg-edit-inline">
                            <input
                              value={editText}
                              onChange={(e) => setEditText(e.target.value)}
                              autoFocus
                            />
                            <div className="msg-edit-btns">
                              <button type="button" onClick={() => setEditingMsgId(null)}>
                                Cancel
                              </button>
                              <button type="button" onClick={() => handleSaveEdit(m.id)}>
                                Save
                              </button>
                            </div>
                          </div>
                        ) : (
                          <>
                            {m.media_url && m.media_type === 'image' && (
                              <img
                                src={mediaUrl(m.media_url)}
                                alt="Chat media"
                                className="chat-media"
                                onError={(e) => { e.currentTarget.style.display = 'none'; }}
                              />
                            )}
                            {m.media_url && m.media_type === 'file' && (
                              <a
                                href={mediaUrl(m.media_url)}
                                target="_blank"
                                rel="noopener noreferrer"
                                download
                                style={{
                                  display: 'flex',
                                  alignItems: 'center',
                                  gap: '8px',
                                  padding: '8px 12px',
                                  borderRadius: '10px',
                                  background: 'rgba(15, 23, 42, 0.2)',
                                  color: 'inherit',
                                  textDecoration: 'none',
                                  fontWeight: 600,
                                  fontSize: '0.86rem',
                                  marginBottom: '4px'
                                }}
                              >
                                <span>📄 {m.content || 'Download File'}</span>
                                <span style={{ opacity: 0.75 }}>↗</span>
                              </a>
                            )}
                            {m.media_url && m.media_type === 'sticker_video' && (
                              <video
                                src={mediaUrl(m.media_url)}
                                autoPlay
                                loop
                                muted
                                playsInline
                                className="chat-sticker-video"
                                onError={(e) => { e.currentTarget.style.display = 'none'; }}
                              />
                            )}
                            {m.media_url && m.media_type === 'video' && (
                              <video
                                src={mediaUrl(m.media_url)}
                                controls
                                className="chat-media"
                                onError={(e) => { e.currentTarget.style.display = 'none'; }}
                              />
                            )}
                            {m.media_url && m.media_type === 'audio' && (
                              <audio src={mediaUrl(m.media_url)} controls className="chat-audio" />
                            )}
                            {m.content && (() => {
                              if (m.media_type === 'call_log') {
                                try {
                                  const cl = JSON.parse(m.content);
                                  const fmtT = (ts) =>
                                    new Date(ts).toLocaleTimeString([], {
                                      hour: '2-digit',
                                      minute: '2-digit',
                                      hour12: true
                                    });
                                  const mins = Math.floor((cl.durationSec || 0) / 60);
                                  const secs = (cl.durationSec || 0) % 60;
                                  const durLabel = mins > 0 ? `${mins}m ${secs}s` : `${secs}s`;
                                  const bytes = Number(cl.bytesUsed) || 0;
                                  const dataLabel =
                                    bytes < 1024
                                      ? `${bytes} B`
                                      : bytes < 1024 * 1024
                                      ? `${(bytes / 1024).toFixed(1)} KB`
                                      : `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
                                  const title =
                                    cl.outcome === 'missed'
                                      ? `Missed ${cl.callType === 'video' ? 'Video' : 'Voice'} Call`
                                      : cl.outcome === 'declined'
                                      ? `Declined ${cl.callType === 'video' ? 'Video' : 'Voice'} Call`
                                      : `${cl.callType === 'video' ? 'Video' : 'Voice'} Call`;
                                  return (
                                    <div style={{ display: 'flex', flexDirection: 'column', gap: 3, minWidth: 190 }}>
                                      <strong>
                                        {cl.outcome === 'completed' ? (cl.callType === 'video' ? '📹' : '📞') : '📵'} {title}
                                      </strong>
                                      <span style={{ fontSize: 12, opacity: 0.9 }}>
                                        🕒 {fmtT(cl.startedAt)} – {fmtT(cl.endedAt)}
                                      </span>
                                      {cl.outcome === 'completed' && (
                                        <span style={{ fontSize: 12, opacity: 0.9 }}>
                                          ⏱️ {durLabel} · 📶 {dataLabel}
                                        </span>
                                      )}
                                    </div>
                                  );
                                } catch {}
                              }
                              if (/^https?:\/\/(.*\.gif(\?.*)?$|media[0-9]*\.giphy\.com\/)/i.test(m.content.trim())) {
                                return <img src={m.content.trim()} alt="GIF" className="chat-media" />;
                              }
                              if (m.content.startsWith('__BONDLY_POST__:')) {
                                try {
                                  const sp = JSON.parse(m.content.slice('__BONDLY_POST__:'.length));
                                  return (
                                    <div className="chat-shared-post-card">
                                      <div
                                        className="chat-shared-post-header clickable"
                                        onClick={() => sp.authorId && onOpenProfile?.(sp.authorId)}
                                      >
                                        {sp.authorAvatar && <img src={sp.authorAvatar} alt={sp.authorName} className="avatar-xs" />}
                                        <div>
                                          <strong>{sp.authorName}</strong>
                                          <span> @{sp.authorUsername} · {sp.category || 'post'}</span>
                                        </div>
                                      </div>
                                      {sp.mediaUrl && sp.mediaType === 'image' && (
                                        <img src={mediaUrl(sp.mediaUrl)} alt="Shared post" className="chat-shared-post-media" />
                                      )}
                                      {sp.mediaUrl && sp.mediaType === 'video' && (
                                        <video src={mediaUrl(sp.mediaUrl)} controls className="chat-shared-post-media" />
                                      )}
                                      {sp.content && <p className="chat-shared-post-text">{sp.content}</p>}
                                    </div>
                                  );
                                } catch {}
                              }
                              return (
                                <p>
                                  {isEncryptedPayload(m.content)
                                    ? decryptedMap[m.id] || '🔒 Decrypting...'
                                    : m.content}
                                  {m.edited_at && <span className="msg-edited-tag"> (edited)</span>}
                                </p>
                              );
                            })()}
                          </>
                        )}
                        {m.reaction && !isDeletedAll && (
                          <span className="msg-reaction-pill">{m.reaction}</span>
                        )}
                        {isMine && !isDeletedAll && activeChatUser?.id !== user?.id && (
                          <span
                            title={m.is_read ? 'Seen' : 'Sent'}
                            style={{
                              fontSize: 10,
                              marginLeft: 6,
                              color: m.is_read ? '#38bdf8' : 'inherit',
                              opacity: m.is_read ? 1 : 0.7,
                              fontWeight: 700
                            }}
                          >
                            {m.is_read ? '✓✓' : '✓'}
                          </span>
                        )}
                      </div>

                      <div className="msg-hover-actions">
                        {!isDeletedAll && (
                          <>
                            <button onClick={() => setReplyTo(m)} title="Reply">
                              <Reply size={14} />
                            </button>
                            <button
                              onClick={() => setReactPickerId(reactPickerId === m.id ? null : m.id)}
                              title="React"
                            >
                              <Smile size={14} />
                            </button>
                            <button onClick={() => setForwardMsg(m)} title="Forward">
                              <Forward size={14} />
                            </button>
                          </>
                        )}
                        <button
                          onClick={() => setMenuMsgId(menuMsgId === m.id ? null : m.id)}
                          title="More options"
                        >
                          <MoreVertical size={14} />
                        </button>
                      </div>

                      {reactPickerId === m.id && (
                        <div className="msg-emoji-picker">
                          {MSG_EMOJIS.map((em) => (
                            <button key={em} onClick={() => handleReactMessage(m.id, em)}>
                              {em}
                            </button>
                          ))}
                        </div>
                      )}

                      {menuMsgId === m.id && (
                        <div className="msg-context-menu">
                          {isMine && !isDeletedAll && m.content && (
                            <button
                              onClick={() => {
                                setEditingMsgId(m.id);
                                setEditText(m.content);
                                setMenuMsgId(null);
                              }}
                            >
                              <Edit3 size={13} /> Edit
                            </button>
                          )}
                          {isMine && !isDeletedAll && (
                            <>
                              <button onClick={() => handleDeleteMessage(m.id, 'unsend')}>
                                <RotateCcw size={13} /> Unsend
                              </button>
                              <button
                                className="danger"
                                onClick={() => handleDeleteMessage(m.id, 'everyone')}
                              >
                                <Trash2 size={13} /> Delete for Everyone
                              </button>
                            </>
                          )}
                          <button
                            className="danger"
                            onClick={() => handleDeleteMessage(m.id, 'me')}
                          >
                            <Trash2 size={13} /> Delete for Me
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
              {peerTyping && (
                <div className="typing-indicator">{activeChatUser.name} is typing...</div>
              )}
              <div ref={messagesEndRef} />
            </div>

            {replyTo && (
              <div className="chat-reply-banner">
                <span>Replying to: &quot;{replyTo.content || 'Media'}&quot;</span>
                <button className="icon-btn" onClick={() => setReplyTo(null)}>
                  <X size={15} />
                </button>
              </div>
            )}

            {mediaFile && (
              <div className="chat-reply-banner">
                <span>Attached: {mediaFile.name}</span>
                <button className="icon-btn" onClick={() => setMediaFile(null)}>
                  <X size={15} />
                </button>
              </div>
            )}

            {smartReplies.length > 0 && (
              <div className="smart-replies-bar">
                {smartReplies.map((sr) => (
                  <button
                    key={sr}
                    type="button"
                    className="smart-reply-chip"
                    onClick={() => {
                      setText(sr);
                      setSmartReplies([]);
                    }}
                  >
                    {sr}
                  </button>
                ))}
              </div>
            )}

            {showGifPicker && activeChatUser && (
              <GifPicker
                onSelect={async (g) => {
                  setShowGifPicker(false);
                  const fd = new FormData();
                  fd.append('mediaUrl', g.url);
                  fd.append('mediaType', g.mediaType || 'image');
                  fd.append('content', '');
                  const data = await apiRequest(`/api/messages/${activeChatUser.id}`, { method: 'POST', body: fd });
                  setMessages((prev) => appendUniqueMessage(prev, data.message));
                  loadConversations();
                }}
                onClose={() => setShowGifPicker(false)}
              />
            )}

            {showStickerPicker && activeChatUser && (
              <StickerEmojiPicker
                onSelectEmoji={(ch) => setText((prev) => `${prev}${ch}`)}
                onClose={() => setShowStickerPicker(false)}
              />
            )}

            <form className="chat-input-bar" onSubmit={handleSend}>
              <label className="icon-btn" title="Attach Photo, Video, or Any File">
                <Image size={20} />
                <input
                  type="file"
                  accept="*/*"
                  hidden
                  onChange={(e) => setMediaFile(e.target.files?.[0] || null)}
                />
              </label>
              <button
                type="button"
                className={`icon-btn ${showGifPicker ? 'active-icon-btn' : ''}`}
                title="GIFs, 3D Stickers & Telegram Packs"
                onClick={() => { setShowGifPicker(!showGifPicker); setShowStickerPicker(false); }}
              >
                <span style={{ fontSize: '0.72rem', fontWeight: 800 }}>GIF</span>
              </button>
              <button
                type="button"
                className={`icon-btn ${showStickerPicker ? 'active-icon-btn' : ''}`}
                title="Categorized Emoji Picker"
                onClick={() => { setShowStickerPicker(!showStickerPicker); setShowGifPicker(false); }}
              >
                <span style={{ fontSize: '1.05rem' }}>😊</span>
              </button>
              <button
                type="button"
                className={`icon-btn ${recording ? 'recording-btn' : ''}`}
                title={recording ? 'Stop & Send Voice Note' : 'Record Voice Note'}
                onClick={toggleVoiceRecording}
              >
                {recording ? <Square size={17} /> : <Mic size={19} />}
              </button>
              <button
                type="button"
                className={`icon-btn ${viewOnce ? 'active-icon-btn' : ''}`}
                title="Send as View Once"
                onClick={() => setViewOnce(!viewOnce)}
              >
                <Eye size={17} />
              </button>
              <button
                type="button"
                className="icon-btn"
                title="AI Smart Replies"
                onClick={handleSuggestReplies}
              >
                <Sparkles size={18} />
              </button>
              <input
                type="text"
                placeholder={recording ? 'Recording voice note...' : 'Type a message...'}
                value={text}
                onChange={(e) => handleTyping(e.target.value)}
                onPaste={(e) => {
                  const pastedFile = e.clipboardData?.files?.[0];
                  if (pastedFile && (pastedFile.type.startsWith('image/') || pastedFile.type.startsWith('video/'))) {
                    e.preventDefault();
                    setMediaFile(pastedFile);
                  }
                }}
              />
              <button type="submit" className="icon-btn-primary">
                <Send size={17} />
              </button>
            </form>
          </>
        )}
      </section>

      {blendVibes && (
        <div className="modal-overlay" onClick={() => setBlendVibes(null)}>
          <div className="modal-card studio-modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Bondly Blend with {activeChatUser?.name}</h3>
              <button className="icon-btn" onClick={() => setBlendVibes(null)}>
                <X size={20} />
              </button>
            </div>
            <div className="modal-body studio-body">
              {blendVibes.length === 0 ? (
                <p className="muted">No shared Vibes yet. Upload a Vibe to start your Blend!</p>
              ) : (
                blendVibes.map((v) => (
                  <div key={v.id} className="card">
                    <strong>{v.author?.name}</strong>
                    <p>{v.content}</p>
                    {v.media_url && <video src={mediaUrl(v.media_url)} controls className="preview-media" />}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {forwardMsg && (
        <div className="modal-overlay" onClick={() => setForwardMsg(null)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Forward Message To</h3>
              <button className="icon-btn" onClick={() => setForwardMsg(null)}>
                <X size={20} />
              </button>
            </div>
            <div className="modal-body">
              <div className="relation-list">
                {conversations.map((c) => (
                  <div key={c.user.id} className="relation-row">
                    <div className="relation-user">
                      <img src={mediaUrl(c.user.avatar)} alt={c.user.name} className="avatar-sm" />
                      <div>
                        <strong>{c.user.name}</strong>
                        <span className="muted">@{c.user.username}</span>
                      </div>
                    </div>
                    <button
                      type="button"
                      className="btn-primary btn-sm"
                      onClick={() => handleForwardTo(c.user)}
                    >
                      <Send size={13} /> Send
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
