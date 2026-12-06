import React, { useEffect, useState } from 'react';
import { apiRequest } from '../api';
import PostCard from '../components/PostCard';
import { Search, Compass, UserPlus, UserCheck, MessageCircle, MapPin, HeartHandshake, BadgeCheck } from 'lucide-react';

export default function ExplorePage({ initialQuery = '', onOpenProfile, onOpenChat }) {
  const [query, setQuery] = useState(initialQuery);
  const [suggestions, setSuggestions] = useState([]);
  const [explorePosts, setExplorePosts] = useState([]);
  const [searchUsers, setSearchUsers] = useState([]);
  const [searchPosts, setSearchPosts] = useState([]);
  const [searching, setSearching] = useState(false);

  // Phase 2B: Nearby Radar & Inner Circle Bond Scores
  const [radarCity, setRadarCity] = useState('');
  const [radarOptIn, setRadarOptIn] = useState(false);
  const [radarUsers, setRadarUsers] = useState([]);
  const [bonds, setBonds] = useState([]);

  useEffect(() => {
    setQuery(initialQuery);
  }, [initialQuery]);

  useEffect(() => {
    apiRequest('/api/users/suggestions')
      .then((d) => setSuggestions(d.users || []))
      .catch(console.error);
    apiRequest('/api/posts/explore')
      .then((d) => setExplorePosts(d.posts || []))
      .catch(console.error);
    apiRequest('/api/phase2/radar')
      .then((d) => {
        setRadarOptIn(!!d.optIn);
        setRadarCity(d.city || '');
        setRadarUsers(d.users || []);
      })
      .catch(() => {});
    apiRequest('/api/phase2/bond-scores')
      .then((d) => setBonds((d.bonds || []).slice(0, 6)))
      .catch(() => {});
  }, []);

  const handleSaveRadar = async (e) => {
    e.preventDefault();
    try {
      await apiRequest('/api/phase2/radar', {
        method: 'POST',
        body: JSON.stringify({ optIn: true, city: radarCity })
      });
      setRadarOptIn(true);
      const d = await apiRequest(`/api/phase2/radar?city=${encodeURIComponent(radarCity)}`);
      setRadarUsers(d.users || []);
    } catch {}
  };

  useEffect(() => {
    const q = query.trim();
    if (!q) {
      setSearchUsers([]);
      setSearchPosts([]);
      return;
    }
    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const data = await apiRequest(`/api/users/search?q=${encodeURIComponent(q)}`);
        setSearchUsers(data.users || []);
        setSearchPosts(data.posts || []);
      } catch (err) {
        console.error(err);
      } finally {
        setSearching(false);
      }
    }, 250);
    return () => clearTimeout(timer);
  }, [query]);

  const toggleFollow = async (userId) => {
    const flip = (list) =>
      list.map((u) => (u.id === userId ? { ...u, isFollowing: !u.isFollowing } : u));
    setSuggestions(flip);
    setSearchUsers(flip);
    try {
      const data = await apiRequest(`/api/users/${userId}/follow`, { method: 'POST' });
      const sync = (list) =>
        list.map((u) => (u.id === userId ? { ...u, isFollowing: data.isFollowing } : u));
      setSuggestions(sync);
      setSearchUsers(sync);
    } catch (err) {
      setSuggestions(flip);
      setSearchUsers(flip);
      console.error(err);
    }
  };

  const isSearchMode = query.trim().length > 0;
  const displayedPosts = isSearchMode ? searchPosts : explorePosts;

  return (
    <div className="explore-page">
      <div className="card explore-search-card">
        <div className="explore-search-input">
          <Search size={18} />
          <input
            type="text"
            placeholder="Search people, posts, topics..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
      </div>

      {isSearchMode ? (
        <>
          <div className="card">
            <h3 className="section-title">People matching "{query}"</h3>
            {searching ? (
              <p className="muted">Searching...</p>
            ) : searchUsers.length === 0 ? (
              <p className="muted">No users found.</p>
            ) : (
              <div className="people-grid">
                {searchUsers.map((u) => (
                  <div key={u.id} className="person-card">
                    <img
                      src={u.avatar}
                      alt={u.name}
                      className="avatar-lg clickable"
                      onClick={() => onOpenProfile(u.id)}
                    />
                    <strong onClick={() => onOpenProfile(u.id)} className="clickable">{u.name}</strong>
                    <span className="muted">@{u.username}</span>
                    {u.compatibilityScore && (
                      <span className="ml-compat-badge">✨ {u.compatibilityScore}% Vibe · {u.matchReason}</span>
                    )}
                    <button className="btn-secondary btn-sm" onClick={() => onOpenChat(u)}>
                      <MessageCircle size={14} /> Message
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      ) : (
        <>
          <div className="card">
            <h3 className="section-title">
              <MapPin size={18} /> Nearby Radar (Opt-In City Discovery)
            </h3>
            <form onSubmit={handleSaveRadar} className="radar-form">
              <input
                placeholder="Enter your city / area (e.g. Mumbai)"
                value={radarCity}
                onChange={(e) => setRadarCity(e.target.value)}
              />
              <button type="submit" className="btn-primary btn-sm">
                {radarOptIn ? 'Update Area' : 'Opt-In & Scan'}
              </button>
            </form>
            {radarUsers.length > 0 && (
              <div className="people-grid" style={{ marginTop: '12px' }}>
                {radarUsers.map((u) => (
                  <div key={u.id} className="person-card">
                    <img src={u.avatar} alt={u.name} className="avatar-md clickable" onClick={() => onOpenProfile(u.id)} />
                    <strong className="clickable" onClick={() => onOpenProfile(u.id)}>
                      {u.name} {u.verified_human && <BadgeCheck size={14} className="verified-human-icon" />}
                    </strong>
                    <span className="muted">{u.city || 'Nearby'}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {bonds.length > 0 && (
            <div className="card">
              <h3 className="section-title">
                <HeartHandshake size={18} /> Inner Circle — Bond Scores
              </h3>
              <div className="relation-list">
                {bonds.map((b) => (
                  <div key={b.user.id} className="relation-row">
                    <div className="relation-user clickable" onClick={() => onOpenProfile(b.user.id)}>
                      <img src={b.user.avatar} alt={b.user.name} className="avatar-sm" />
                      <div>
                        <strong>{b.user.name}</strong>
                        <span className="muted">{b.interactions} interactions</span>
                      </div>
                    </div>
                    <span className="bond-score-pill">
                      {b.level} ({b.score} pts)
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="card">
            <h3 className="section-title">
              <Compass size={18} /> Discover People
            </h3>
          <div className="people-grid">
            {suggestions.map((u) => (
              <div key={u.id} className="person-card">
                <img
                  src={u.avatar}
                  alt={u.name}
                  className="avatar-lg clickable"
                  onClick={() => onOpenProfile(u.id)}
                />
                <strong onClick={() => onOpenProfile(u.id)} className="clickable">{u.name}</strong>
                <span className="muted">@{u.username}</span>
                {u.compatibilityScore && (
                  <span className="ml-compat-badge">✨ {u.compatibilityScore}% Vibe · {u.matchReason}</span>
                )}
                <div className="person-card-actions">
                  <button
                    className={u.isFollowing ? 'btn-secondary btn-sm' : 'btn-primary btn-sm'}
                    onClick={() => toggleFollow(u.id)}
                  >
                    {u.isFollowing ? <UserCheck size={14} /> : <UserPlus size={14} />}
                    <span>{u.isFollowing ? 'Following' : 'Follow'}</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
          </div>
        </>
      )}

      <h3 className="feed-section-heading">
        {isSearchMode ? `Posts matching "${query}"` : 'Trending & Explore Posts'}
      </h3>

      {displayedPosts.length === 0 ? (
        <div className="card empty-state">No posts to show.</div>
      ) : (
        displayedPosts.map((post) => (
          <PostCard
            key={post.id}
            post={post}
            onOpenProfile={onOpenProfile}
            onUpdated={(u) => {
              setExplorePosts((prev) => prev.map((p) => (p.id === u.id ? u : p)));
              setSearchPosts((prev) => prev.map((p) => (p.id === u.id ? u : p)));
            }}
            onDeleted={(id) => {
              setExplorePosts((prev) => prev.filter((p) => p.id !== id));
              setSearchPosts((prev) => prev.filter((p) => p.id !== id));
            }}
          />
        ))
      )}
    </div>
  );
}
