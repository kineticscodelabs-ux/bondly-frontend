import React, { useEffect, useState } from 'react';
import { apiRequest } from '../api';
import { useAuth } from '../context/AuthContext';
import StoriesBar from '../components/StoriesBar';
import CreatePost from '../components/CreatePost';
import PostCard from '../components/PostCard';
import { Flame, Clock, SlidersHorizontal } from 'lucide-react';

export default function FeedPage({ onOpenProfile, forcedCategory = null }) {
  const { socket } = useAuth();
  const [posts, setPosts] = useState([]);
  const [category, setCategory] = useState(forcedCategory || 'all');
  const [sort, setSort] = useState('latest');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setCategory(forcedCategory || 'all');
  }, [forcedCategory]);

  const loadFeed = async (cat = category, s = sort) => {
    setLoading(true);
    try {
      const data = await apiRequest(`/api/posts/feed?category=${cat}&sort=${s}`);
      setPosts(data.posts || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadFeed(category, sort);
  }, [category, sort]);

  useEffect(() => {
    if (!socket) return;
    const onNewPost = (newPost) => {
      if (category !== 'all' && newPost.category !== category) return;
      setPosts((prev) => {
        if (prev.some((p) => p.id === newPost.id)) return prev;
        return [newPost, ...prev];
      });
    };
    socket.on('post:new', onNewPost);
    return () => socket.off('post:new', onNewPost);
  }, [socket, category]);

  return (
    <div className="feed-column">
      {!forcedCategory && <StoriesBar onOpenProfile={onOpenProfile} />}

      {forcedCategory === 'fragment' && (
        <div className="card section-banner-card">
          <h2>Fragments</h2>
          <p className="muted">Quick thoughts, status updates &amp; text snippets</p>
        </div>
      )}

      <CreatePost
        defaultCategory={forcedCategory === 'fragment' ? 'fragment' : 'post'}
        onPostCreated={(post) => {
          if (category === 'all' || post.category === category) {
            setPosts((prev) => (prev.some((p) => p.id === post.id) ? prev : [post, ...prev]));
          }
        }}
      />

      <div className="card feed-filter-bar">
        {!forcedCategory && (
          <div className="filter-tabs">
            {[
              { id: 'all', label: 'All' },
              { id: 'post', label: 'Posts' },
              { id: 'fragment', label: 'Fragments' },
              { id: 'vibe', label: 'Vibes' }
            ].map((tab) => (
              <button
                key={tab.id}
                className={`filter-tab ${category === tab.id ? 'active' : ''}`}
                onClick={() => setCategory(tab.id)}
              >
                {tab.label}
              </button>
            ))}
          </div>
        )}

        <div className="sort-pills">
          <button
            className={`sort-pill ${sort === 'latest' ? 'active' : ''}`}
            onClick={() => setSort('latest')}
          >
            <Clock size={14} /> Latest
          </button>
          <button
            className={`sort-pill ${sort === 'popular' ? 'active' : ''}`}
            onClick={() => setSort('popular')}
          >
            <Flame size={14} /> Popular
          </button>
          <button
            className={`sort-pill ${sort === 'custom' ? 'active' : ''}`}
            onClick={() => setSort('custom')}
            title="Uses your Custom Feed Algorithm sliders"
          >
            <SlidersHorizontal size={14} /> Custom Mix
          </button>
        </div>
      </div>

      {loading ? (
        <div className="card empty-state">Loading...</div>
      ) : posts.length === 0 ? (
        <div className="card empty-state">
          No {category === 'all' ? 'items' : `${category}s`} yet. Create one above!
        </div>
      ) : (
        posts.map((post) => (
          <PostCard
            key={post.id}
            post={post}
            onUpdated={(updated) =>
              setPosts((prev) => prev.map((p) => (p.id === updated.id ? updated : p)))
            }
            onDeleted={(deletedId) =>
              setPosts((prev) => prev.filter((p) => p.id !== deletedId))
            }
            onOpenProfile={onOpenProfile}
          />
        ))
      )}
    </div>
  );
}
