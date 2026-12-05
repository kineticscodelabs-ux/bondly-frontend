import React, { useEffect, useRef, useState } from 'react';
import { apiRequest, formatTimeAgo, mediaUrl } from '../api';
import { useAuth } from '../context/AuthContext';
import { Phone, Video, Send, Image, Reply, Smile, X, ArrowLeft } from 'lucide-react';

const MSG_EMOJIS = ['❤️', '👍', '😂', '😮', '🔥'];

export default function MessagesPage({ activeChatUser, setActiveChatUser, onStartCall, onOpenProfile }) {
  const { user, socket, onlineUserIds } = useAuth();
  const [conversations, setConversations] = useState([]);
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState('');
  const [mediaFile, setMediaFile] = useState(null);
  const [replyTo, setReplyTo] = useState(null);
  const [reactPickerId, setReactPickerId] = useState(null);
  const [peerTyping, setPeerTyping] = useState(false);
  const messagesEndRef = useRef(null);
  const typingTimeoutRef = useRef(null);

  const loadConversations = async () => {
    try {
      const data = await apiRequest('/api/messages/conversations');
      setConversations(data.conversations || []);
    } catch (err) {
      console.error(err);
    }
  };

  const loadMessages = async (peerId) => {
    try {
      const data = await apiRequest(`/api/messages/${peerId}`);
      setMessages(data.messages || []);
      loadConversations();
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    loadConversations();
  }, []);

  useEffect(() => {
    if (activeChatUser?.id) {
      loadMessages(activeChatUser.id);
      setPeerTyping(false);
    }
  }, [activeChatUser?.id]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, peerTyping]);

  useEffect(() => {
    if (!socket) return;

    const onNewMessage = (msg) => {
      if (
        activeChatUser &&
        ((msg.sender_id === activeChatUser.id && msg.receiver_id === user.id) ||
          (msg.sender_id === user.id && msg.receiver_id === activeChatUser.id))
      ) {
        setMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]));
      }
      loadConversations();
    };

    const onMessageReaction = ({ messageId, reaction }) => {
      setMessages((prev) =>
        prev.map((m) => (m.id === messageId ? { ...m, reaction } : m))
      );
    };

    const onTypingStart = ({ from }) => {
      if (activeChatUser?.id === from) setPeerTyping(true);
    };

    const onTypingStop = ({ from }) => {
      if (activeChatUser?.id === from) setPeerTyping(false);
    };

    socket.on('message:new', onNewMessage);
    socket.on('message:reaction', onMessageReaction);
    socket.on('typing:start', onTypingStart);
    socket.on('typing:stop', onTypingStop);

    return () => {
      socket.off('message:new', onNewMessage);
      socket.off('message:reaction', onMessageReaction);
      socket.off('typing:start', onTypingStart);
      socket.off('typing:stop', onTypingStop);
    };
  }, [socket, activeChatUser?.id, user?.id]);

  const handleTyping = (val) => {
    setText(val);
    if (!socket || !activeChatUser) return;
    socket.emit('typing:start', { to: activeChatUser.id });
    clearTimeout(typingTimeoutRef.current);
    typingTimeoutRef.current = setTimeout(() => {
      socket.emit('typing:stop', { to: activeChatUser.id });
    }, 1200);
  };

  const handleSend = async (e) => {
    e.preventDefault();
    if (!activeChatUser || (!text.trim() && !mediaFile)) return;
    try {
      const formData = new FormData();
      formData.append('content', text);
      if (mediaFile) formData.append('media', mediaFile);
      if (replyTo) formData.append('replyToId', replyTo.id);

      const data = await apiRequest(`/api/messages/${activeChatUser.id}`, {
        method: 'POST',
        body: formData
      });
      setMessages((prev) => [...prev, data.message]);
      setText('');
      setMediaFile(null);
      setReplyTo(null);
      socket?.emit('typing:stop', { to: activeChatUser.id });
      loadConversations();
    } catch (err) {
      alert(err.message);
    }
  };

  const handleReactMessage = async (messageId, emoji) => {
    setReactPickerId(null);
    try {
      await apiRequest(`/api/messages/${messageId}/react`, {
        method: 'POST',
        body: JSON.stringify({ reaction: emoji })
      });
    } catch (err) {
      console.error(err);
    }
  };

  const isPeerOnline = activeChatUser ? onlineUserIds.includes(activeChatUser.id) : false;

  return (
    <div className={`card messages-layout ${activeChatUser ? 'chat-open' : ''}`}>
      <aside className="conversations-sidebar">
        <div className="conversations-header">
          <h3>Messages</h3>
        </div>
        <div className="conversations-list">
          {conversations.map((c) => {
            const online = onlineUserIds.includes(c.user.id);
            const isSelected = activeChatUser?.id === c.user.id;
            return (
              <div
                key={c.user.id}
                className={`conversation-item ${isSelected ? 'active' : ''}`}
                onClick={() => setActiveChatUser(c.user)}
              >
                <div className="avatar-status-wrap">
                  <img src={c.user.avatar} alt={c.user.name} className="avatar-md" />
                  {online && <span className="online-dot" />}
                </div>
                <div className="conversation-meta">
                  <div className="conversation-top">
                    <strong>{c.user.name}</strong>
                    {c.lastMessage && (
                      <span>{formatTimeAgo(c.lastMessage.created_at)}</span>
                    )}
                  </div>
                  <div className="conversation-bottom">
                    <p>
                      {c.lastMessage
                        ? c.lastMessage.content || 'Sent media'
                        : 'Start a conversation'}
                    </p>
                    {c.unreadCount > 0 && (
                      <span className="badge-count">{c.unreadCount}</span>
                    )}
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
              <div className="chat-header-user">
                <button
                  className="icon-btn mobile-only"
                  onClick={() => setActiveChatUser(null)}
                >
                  <ArrowLeft size={19} />
                </button>
                <div
                  className="avatar-status-wrap clickable"
                  onClick={() => onOpenProfile(activeChatUser.id)}
                >
                  <img src={activeChatUser.avatar} alt={activeChatUser.name} className="avatar-md" />
                  {isPeerOnline && <span className="online-dot" />}
                </div>
                <div className="clickable" onClick={() => onOpenProfile(activeChatUser.id)}>
                  <h4>{activeChatUser.name}</h4>
                  <span className="chat-status">
                    {peerTyping ? 'Typing...' : isPeerOnline ? 'Active now' : 'Offline'}
                  </span>
                </div>
              </div>

              <div className="chat-header-actions">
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
              </div>
            </div>

            <div className="chat-messages">
              {messages.map((m) => {
                const isMine = m.sender_id === user.id;
                return (
                  <div key={m.id} className={`chat-msg-row ${isMine ? 'mine' : 'theirs'}`}>
                    <div className="chat-msg-wrap">
                      {m.reply_content && (
                        <div className="msg-reply-preview">
                          Replying to: "{m.reply_content.slice(0, 60)}"
                        </div>
                      )}
                      <div className="chat-bubble">
                        {m.media_url && m.media_type === 'image' && (
                          <img src={mediaUrl(m.media_url)} alt="Chat media" className="chat-media" />
                        )}
                        {m.media_url && m.media_type === 'video' && (
                          <video src={mediaUrl(m.media_url)} controls className="chat-media" />
                        )}
                        {m.content && <p>{m.content}</p>}
                        {m.reaction && <span className="msg-reaction-pill">{m.reaction}</span>}
                      </div>
                      <div className="msg-hover-actions">
                        <button onClick={() => setReplyTo(m)} title="Reply">
                          <Reply size={14} />
                        </button>
                        <button
                          onClick={() =>
                            setReactPickerId(reactPickerId === m.id ? null : m.id)
                          }
                          title="React"
                        >
                          <Smile size={14} />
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
                <span>Replying to: "{replyTo.content || 'Media'}"</span>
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

            <form className="chat-input-bar" onSubmit={handleSend}>
              <label className="icon-btn" title="Attach Photo or Video">
                <Image size={20} />
                <input
                  type="file"
                  accept="image/*,video/*"
                  hidden
                  onChange={(e) => setMediaFile(e.target.files?.[0] || null)}
                />
              </label>
              <input
                type="text"
                placeholder="Type a message..."
                value={text}
                onChange={(e) => handleTyping(e.target.value)}
              />
              <button type="submit" className="icon-btn-primary">
                <Send size={17} />
              </button>
            </form>
          </>
        )}
      </section>
    </div>
  );
}
