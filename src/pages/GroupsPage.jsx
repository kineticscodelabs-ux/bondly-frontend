import React, { useEffect, useState } from 'react';
import { apiRequest, mediaUrl } from '../api';
import { trackEvent } from '../utils/telemetry';
import { useAuth } from '../context/AuthContext';
import { Users, Plus, Send, BarChart2, X } from 'lucide-react';

export default function GroupsPage() {
  const { user, socket } = useAuth();
  const [groups, setGroups] = useState([]);
  const [activeGroup, setActiveGroup] = useState(null);
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState('');

  // Create group modal
  const [showCreate, setShowCreate] = useState(false);
  const [gName, setGName] = useState('');
  const [gDesc, setGDesc] = useState('');

  // Create poll modal
  const [showPoll, setShowPoll] = useState(false);
  const [pollQ, setPollQ] = useState('');
  const [pollOpts, setPollOpts] = useState('');

  const loadGroups = async () => {
    try {
      const d = await apiRequest('/api/groups');
      setGroups(d.groups || []);
    } catch {}
  };

  useEffect(() => {
    loadGroups();
  }, []);

  useEffect(() => {
    if (!activeGroup) return;
    apiRequest(`/api/groups/${activeGroup.id}/messages`)
      .then((d) => setMessages(d.messages || []))
      .catch(() => {});
    socket?.emit('group:join', { groupId: activeGroup.id });
    return () => {
      socket?.emit('group:leave', { groupId: activeGroup.id });
    };
  }, [activeGroup?.id, socket]);

  useEffect(() => {
    if (!socket) return;
    const onMsg = (msg) => {
      if (activeGroup && msg.group_id === activeGroup.id) {
        setMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]));
      }
    };
    const onPoll = ({ messageId, poll_votes }) => {
      setMessages((prev) =>
        prev.map((m) => (m.id === messageId ? { ...m, poll_votes } : m))
      );
    };
    socket.on('group:message', onMsg);
    socket.on('group:poll_update', onPoll);
    return () => {
      socket.off('group:message', onMsg);
      socket.off('group:poll_update', onPoll);
    };
  }, [socket, activeGroup?.id]);

  const handleCreateGroup = async (e) => {
    e.preventDefault();
    try {
      const d = await apiRequest('/api/groups', {
        method: 'POST',
        body: JSON.stringify({ name: gName, description: gDesc })
      });
      setGroups((prev) => [d.group, ...prev]);
      setActiveGroup(d.group);
      setShowCreate(false);
      setGName('');
      setGDesc('');
    } catch (err) {
      alert(err.message);
    }
  };

  const handleSend = async (e) => {
    e.preventDefault();
    if (!text.trim() || !activeGroup) return;
    try {
      const d = await apiRequest(`/api/groups/${activeGroup.id}/messages`, {
        method: 'POST',
        body: JSON.stringify({ content: text })
      });
      setMessages((prev) => (prev.some((m) => m.id === d.message.id) ? prev : [...prev, d.message]));
      setText('');
    } catch (err) {
      alert(err.message);
    }
  };

  const handleCreatePoll = async (e) => {
    e.preventDefault();
    const opts = pollOpts.split(',').map((s) => s.trim()).filter(Boolean);
    if (!pollQ.trim() || opts.length < 2 || !activeGroup) return;
    try {
      const d = await apiRequest(`/api/groups/${activeGroup.id}/messages`, {
        method: 'POST',
        body: JSON.stringify({ pollQuestion: pollQ, pollOptions: opts })
      });
      setMessages((prev) => (prev.some((m) => m.id === d.message.id) ? prev : [...prev, d.message]));
      setShowPoll(false);
      setPollQ('');
      setPollOpts('');
    } catch (err) {
      alert(err.message);
    }
  };

  const handleVote = async (messageId, optionIndex) => {
    if (!activeGroup) return;
    try {
      const d = await apiRequest(`/api/groups/${activeGroup.id}/polls/${messageId}/vote`, {
        method: 'POST',
        body: JSON.stringify({ optionIndex })
      });
      setMessages((prev) =>
        prev.map((m) => (m.id === messageId ? { ...m, poll_votes: d.poll_votes } : m))
      );
    } catch {}
  };

  return (
    <div className="groups-page">
      <div className="card">
        <div className="vibes-header-top">
          <div className="vibes-title-wrap">
            <span className="vibes-icon-badge">
              <Users size={20} />
            </span>
            <div>
              <h2>Groups &amp; Rooms</h2>
              <p className="muted">Community rooms, group chats &amp; live polls</p>
            </div>
          </div>
          <button className="btn-primary btn-sm" onClick={() => setShowCreate(true)}>
            <Plus size={15} /> New Group
          </button>
        </div>

        <div className="group-chips-row">
          {groups.map((g) => (
            <button
              key={g.id}
              className={`filter-tab ${activeGroup?.id === g.id ? 'active' : ''}`}
              onClick={() => {
                setActiveGroup(g);
                trackEvent({
                  event_type: 'group_join',
                  entity_type: 'group',
                  entity_id: g.id,
                  metadata: { text: `${g.name} ${g.description || ''}`, topics: g.topics, mood: g.mood }
                });
              }}
            >
              {g.name} ({g.memberCount})
            </button>
          ))}
        </div>
      </div>

      {activeGroup ? (
        <div className="card group-chat-card">
          <div className="chat-header">
            <div>
              <h4>{activeGroup.name}</h4>
              <span className="muted">
                {activeGroup.description || 'Community Room'}
                {activeGroup.matchReason && <span className="ml-inline-tag"> · ✨ {activeGroup.matchReason}</span>}
              </span>
            </div>
            <button className="btn-secondary btn-sm" onClick={() => setShowPoll(true)}>
              <BarChart2 size={14} /> Create Poll
            </button>
          </div>

          <div className="chat-messages" style={{ minHeight: '300px', maxHeight: '420px' }}>
            {messages.map((m) => {
              const isMine = m.sender_id === user.id;
              const votesObj = m.poll_votes || {};
              const totalVotes = Object.keys(votesObj).length;
              return (
                <div key={m.id} className={`chat-msg-row ${isMine ? 'mine' : 'theirs'}`}>
                  <div className="chat-msg-wrap">
                    {!isMine && (
                      <span className="muted" style={{ fontSize: '0.74rem', marginBottom: '2px', display: 'block' }}>
                        {m.sender_name}
                      </span>
                    )}
                    <div className="chat-bubble">
                      {m.poll_question ? (
                        <div className="poll-box">
                          <strong>📊 {m.poll_question}</strong>
                          {(m.poll_options || []).map((opt, idx) => {
                            const count = Object.values(votesObj).filter((v) => v === idx).length;
                            const pct = totalVotes > 0 ? Math.round((count / totalVotes) * 100) : 0;
                            const myVote = votesObj[user.id] === idx;
                            return (
                              <button
                                key={opt}
                                type="button"
                                className={`poll-option-btn ${myVote ? 'voted' : ''}`}
                                onClick={() => handleVote(m.id, idx)}
                              >
                                <span>{opt}</span>
                                <span>{pct}% ({count})</span>
                              </button>
                            );
                          })}
                        </div>
                      ) : (
                        <p>{m.content}</p>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <form className="chat-input-bar" onSubmit={handleSend}>
            <input
              placeholder={`Message ${activeGroup.name}...`}
              value={text}
              onChange={(e) => setText(e.target.value)}
            />
            <button type="submit" className="icon-btn-primary">
              <Send size={16} />
            </button>
          </form>
        </div>
      ) : (
        <div className="card empty-state">Select or create a group above to start chatting!</div>
      )}

      {showCreate && (
        <div className="modal-overlay" onClick={() => setShowCreate(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Create Community Group</h3>
              <button className="icon-btn" onClick={() => setShowCreate(false)}><X size={20} /></button>
            </div>
            <form onSubmit={handleCreateGroup} className="modal-body">
              <input placeholder="Group Name" value={gName} onChange={(e) => setGName(e.target.value)} required />
              <textarea rows={2} placeholder="Description (optional)" value={gDesc} onChange={(e) => setGDesc(e.target.value)} />
              <button type="submit" className="btn-primary btn-full">Create Group</button>
            </form>
          </div>
        </div>
      )}

      {showPoll && (
        <div className="modal-overlay" onClick={() => setShowPoll(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Create Live Poll</h3>
              <button className="icon-btn" onClick={() => setShowPoll(false)}><X size={20} /></button>
            </div>
            <form onSubmit={handleCreatePoll} className="modal-body">
              <input placeholder="Poll Question" value={pollQ} onChange={(e) => setPollQ(e.target.value)} required />
              <input placeholder="Options (comma-separated: Yes, No, Maybe)" value={pollOpts} onChange={(e) => setPollOpts(e.target.value)} required />
              <button type="submit" className="btn-primary btn-full">Post Poll</button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
