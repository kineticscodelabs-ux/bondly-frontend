import React, { useEffect, useState } from 'react';
import { apiRequest, mediaUrl } from '../api';
import { useAuth } from '../context/AuthContext';
import PostCard from '../components/PostCard';
import { Megaphone, Calendar, ShoppingBag, Clock, Plus, Send, Heart } from 'lucide-react';

export default function LocalHubPage({ onOpenProfile }) {
  const { user } = useAuth();
  const [tab, setTab] = useState('channels'); // 'channels' | 'events' | 'marketplace' | 'memories'

  // Channels
  const [channels, setChannels] = useState([]);
  const [activeChannel, setActiveChannel] = useState(null);
  const [channelPosts, setChannelPosts] = useState([]);
  const [chName, setChName] = useState('');
  const [chText, setChText] = useState('');

  // Events & Marketplace
  const [events, setEvents] = useState([]);
  const [items, setItems] = useState([]);
  const [evTitle, setEvTitle] = useState('');
  const [evCity, setEvCity] = useState('');
  const [evDate, setEvDate] = useState('');
  const [itemTitle, setItemTitle] = useState('');
  const [itemPrice, setItemPrice] = useState('');
  const [itemCity, setItemCity] = useState('');

  // Memories
  const [memories, setMemories] = useState([]);

  useEffect(() => {
    apiRequest('/api/phase3/channels').then((d) => setChannels(d.channels || [])).catch(() => {});
    apiRequest('/api/phase3/local')
      .then((d) => {
        setEvents(d.events || []);
        setItems(d.items || []);
      })
      .catch(() => {});
    apiRequest('/api/phase3/memories').then((d) => setMemories(d.memories || [])).catch(() => {});
  }, []);

  useEffect(() => {
    if (!activeChannel) return;
    apiRequest(`/api/phase3/channels/${activeChannel.id}/posts`)
      .then((d) => setChannelPosts(d.posts || []))
      .catch(() => {});
  }, [activeChannel?.id]);

  const handleCreateChannel = async (e) => {
    e.preventDefault();
    if (!chName.trim()) return;
    const d = await apiRequest('/api/phase3/channels', {
      method: 'POST',
      body: JSON.stringify({ name: chName })
    });
    setChannels((prev) => [d.channel, ...prev]);
    setActiveChannel(d.channel);
    setChName('');
  };

  const handleBroadcast = async (e) => {
    e.preventDefault();
    if (!chText.trim() || !activeChannel) return;
    const d = await apiRequest(`/api/phase3/channels/${activeChannel.id}/posts`, {
      method: 'POST',
      body: JSON.stringify({ content: chText })
    });
    setChannelPosts((prev) => [d.post, ...prev]);
    setChText('');
  };

  const handleCreateEvent = async (e) => {
    e.preventDefault();
    const d = await apiRequest('/api/phase3/events', {
      method: 'POST',
      body: JSON.stringify({ title: evTitle, city: evCity, eventDate: evDate })
    });
    setEvents((prev) => [d.event, ...prev]);
    setEvTitle(''); setEvCity(''); setEvDate('');
  };

  const handleRsvp = async (id) => {
    const d = await apiRequest(`/api/phase3/events/${id}/rsvp`, { method: 'POST' });
    setEvents((prev) => prev.map((ev) => (ev.id === id ? { ...ev, attendees: d.attendees } : ev)));
  };

  const handleCreateListing = async (e) => {
    e.preventDefault();
    const d = await apiRequest('/api/phase3/marketplace', {
      method: 'POST',
      body: JSON.stringify({ title: itemTitle, price: itemPrice, city: itemCity })
    });
    setItems((prev) => [d.item, ...prev]);
    setItemTitle(''); setItemPrice(''); setItemCity('');
  };

  const handleVoteItem = async (id) => {
    const d = await apiRequest(`/api/phase3/marketplace/${id}/vote`, { method: 'POST' });
    setItems((prev) => prev.map((it) => (it.id === id ? { ...it, votes: d.votes } : it)));
  };

  return (
    <div className="local-hub-page">
      <div className="card feed-filter-bar">
        <div className="filter-tabs">
          <button className={`filter-tab ${tab === 'channels' ? 'active' : ''}`} onClick={() => setTab('channels')}>
            <Megaphone size={14} /> Channels
          </button>
          <button className={`filter-tab ${tab === 'events' ? 'active' : ''}`} onClick={() => setTab('events')}>
            <Calendar size={14} /> Local Events
          </button>
          <button className={`filter-tab ${tab === 'marketplace' ? 'active' : ''}`} onClick={() => setTab('marketplace')}>
            <ShoppingBag size={14} /> Marketplace
          </button>
          <button className={`filter-tab ${tab === 'memories' ? 'active' : ''}`} onClick={() => setTab('memories')}>
            <Clock size={14} /> Memories
          </button>
        </div>
      </div>

      {tab === 'channels' && (
        <>
          <div className="card">
            <h3>Broadcast Channels</h3>
            <form onSubmit={handleCreateChannel} className="otp-input-row" style={{ marginTop: '10px' }}>
              <input placeholder="New Channel Name..." value={chName} onChange={(e) => setChName(e.target.value)} />
              <button type="submit" className="btn-primary btn-sm"><Plus size={14} /> Create</button>
            </form>
            <div className="group-chips-row">
              {channels.map((c) => (
                <button
                  key={c.id}
                  className={`filter-tab ${activeChannel?.id === c.id ? 'active' : ''}`}
                  onClick={() => setActiveChannel(c)}
                >
                  📢 {c.name}
                </button>
              ))}
            </div>
          </div>

          {activeChannel && (
            <div className="card">
              <h4>{activeChannel.name}</h4>
              {activeChannel.creator_id === user.id && (
                <form onSubmit={handleBroadcast} className="otp-input-row" style={{ margin: '10px 0' }}>
                  <input placeholder="Send a broadcast update..." value={chText} onChange={(e) => setChText(e.target.value)} />
                  <button type="submit" className="btn-primary btn-sm"><Send size={14} /> Send</button>
                </form>
              )}
              <div className="relation-list">
                {channelPosts.map((p) => (
                  <div key={p.id} className="relation-row">
                    <div>
                      <strong>{p.author_name}</strong>
                      <p>{p.content}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}

      {tab === 'events' && (
        <>
          <div className="card">
            <h3>Create Local Event</h3>
            <form onSubmit={handleCreateEvent} className="create-extras-grid">
              <input placeholder="Event Title" value={evTitle} onChange={(e) => setEvTitle(e.target.value)} required />
              <input placeholder="City / Venue" value={evCity} onChange={(e) => setEvCity(e.target.value)} />
              <input type="date" value={evDate} onChange={(e) => setEvDate(e.target.value)} required />
              <button type="submit" className="btn-primary btn-sm">Publish Event</button>
            </form>
          </div>
          {events.map((ev) => {
            const going = ev.attendees?.includes(user.id);
            return (
              <div key={ev.id} className="card relation-row">
                <div>
                  <strong>{ev.title}</strong>
                  <p className="muted">{ev.city} · {ev.event_date} · {ev.attendees?.length || 0} going</p>
                </div>
                <button className={going ? 'btn-secondary btn-sm' : 'btn-primary btn-sm'} onClick={() => handleRsvp(ev.id)}>
                  {going ? 'Going ✓' : 'RSVP'}
                </button>
              </div>
            );
          })}
        </>
      )}

      {tab === 'marketplace' && (
        <>
          <div className="card">
            <h3>Bondly Marketplace</h3>
            <form onSubmit={handleCreateListing} className="create-extras-grid">
              <input placeholder="Item Title" value={itemTitle} onChange={(e) => setItemTitle(e.target.value)} required />
              <input placeholder="Price (e.g. ₹1500)" value={itemPrice} onChange={(e) => setItemPrice(e.target.value)} required />
              <input placeholder="City" value={itemCity} onChange={(e) => setItemCity(e.target.value)} />
              <button type="submit" className="btn-primary btn-sm">List Item</button>
            </form>
          </div>
          <div className="people-grid">
            {items.map((it) => (
              <div key={it.id} className="card person-card">
                <strong>{it.title}</strong>
                <span className="bond-score-pill">{it.price}</span>
                <span className="muted">{it.city || 'Local'} · {it.seller_name}</span>
                <button className="btn-secondary btn-sm" onClick={() => handleVoteItem(it.id)}>
                  <Heart size={13} /> Save / Vote ({it.votes?.length || 0})
                </button>
              </div>
            ))}
          </div>
        </>
      )}

      {tab === 'memories' && (
        memories.length === 0 ? (
          <div className="card empty-state">No Memories yet. Your early posts will appear here!</div>
        ) : (
          memories.map((m) => <PostCard key={m.id} post={m} onOpenProfile={onOpenProfile} />)
        )
      )}
    </div>
  );
}
