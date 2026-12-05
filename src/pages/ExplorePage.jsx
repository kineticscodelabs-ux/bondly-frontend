import React, { useEffect, useState } from 'react';
import { apiRequest } from '../api';
import PostCard from '../components/PostCard';
import { Search, Compass, UserPlus, UserCheck, MessageCircle } from 'lucide-react';

export default function ExplorePage({ initialQuery = '', onOpenProfile, onOpenChat }) {
  const [query, setQuery] = useState(initialQuery);
  const [suggestions, setSuggestions] = useState([]);
  const [explorePosts, setExplorePosts] = useState([]);
  const [searchUsers, setSearchUsers] = useState([]);
  const [searchPosts, setSearchPosts] = useState([]);
  const [searching, setSearching] = useState(false);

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
  }, []);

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
    try {
      const data = await apiRequest(`/api/users/${userId}/follow`, { method: 'POST' });
      setSuggestions((prev) =>
        prev.map((u) => (u.id === userId ? { ...u, isFollowing: data.isFollowing } : u))
      );
    } catch (err) {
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
