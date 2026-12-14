import React, { useEffect, useState } from 'react';
import { apiRequest, mediaUrl } from '../api';
import { useAuth } from '../context/AuthContext';
import PostCard from '../components/PostCard';
import CreatePost from '../components/CreatePost';
import AvatarCoverStudioModal from '../components/AvatarCoverStudioModal';
import { MapPin, Globe, Edit3, UserPlus, UserCheck, MessageCircle, Phone, Video, Camera, X, ShieldCheck, Pin, ArrowUp, ArrowDown } from 'lucide-react';

export default function ProfilePage({ profileId, onOpenChat, onStartCall, onOpenProfile }) {
  const { user: currentUser, setUser: setCurrentUser } = useAuth();
  const targetId = profileId || currentUser?.id;
  const isOwnProfile = targetId === currentUser?.id;

  const [profile, setProfile] = useState(null);
  const [posts, setPosts] = useState([]);
  const [savedPosts, setSavedPosts] = useState([]);
  const [archivedPosts, setArchivedPosts] = useState([]);
  const [archivedStories, setArchivedStories] = useState([]);
  const [archiveFilter, setArchiveFilter] = useState('all');
  const [previewItem, setPreviewItem] = useState(null);
  const [tab, setTab] = useState('posts');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (tab === 'saved' && isOwnProfile) {
      apiRequest('/api/posts/saved')
        .then((d) => setSavedPosts(d.posts || []))
        .catch(() => {});
    }
    if (tab === 'archive' && isOwnProfile) {
      Promise.all([
        apiRequest('/api/posts/archived').catch(() => ({ posts: [] })),
        apiRequest('/api/stories/archived').catch(() => ({ stories: [] }))
      ]).then(([pData, sData]) => {
        setArchivedPosts(pData.posts || []);
        setArchivedStories(sData.stories || []);
      });
    }
  }, [tab, isOwnProfile]);

  // Edit profile modal
  const [showEdit, setShowEdit] = useState(false);
  const [editName, setEditName] = useState('');
  const [editUsername, setEditUsername] = useState('');
  const [editBio, setEditBio] = useState('');
  const [editLocation, setEditLocation] = useState('');
  const [avatarFile, setAvatarFile] = useState(null);
  const [coverFile, setCoverFile] = useState(null);
  const [saving, setSaving] = useState(false);

  // 2FA & Security modal
  const [show2FA, setShow2FA] = useState(false);
  const [twoFaEnabled, setTwoFaEnabled] = useState(false);
  const [twoFaChannel, setTwoFaChannel] = useState('whatsapp');
  const [twoFaTarget, setTwoFaTarget] = useState('');
  const [saving2FA, setSaving2FA] = useState(false);

  // Followers / Following tracker modal & Suggestions
  const [followModal, setFollowModal] = useState(null);
  const [followListLoading, setFollowListLoading] = useState(false);
  const [suggestions, setSuggestions] = useState([]);
  const [studioMode, setStudioMode] = useState(null); // null | 'avatar' | 'cover'

  const loadProfile = async () => {
    setLoading(true);
    try {
      const data = await apiRequest(`/api/users/${targetId}`);
      setProfile(data.user);
      setPosts(data.posts || []);
      apiRequest('/api/users/suggestions')
        .then((s) => setSuggestions((s.users || []).filter((u) => u.id !== targetId).slice(0, 6)))
        .catch(() => {});
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const openFollowModal = async (kind) => {
    setFollowModal({ title: kind === 'followers' ? 'Followers' : 'Following', kind, users: [] });
    setFollowListLoading(true);
    try {
      const d = await apiRequest(`/api/users/${targetId}/${kind}`);
      setFollowModal({ title: kind === 'followers' ? 'Followers' : 'Following', kind, users: d.users || [] });
    } catch {} finally {
      setFollowListLoading(false);
    }
  };

  const handleToggleFollowUser = async (uid) => {
    const flip = (list) =>
      list.map((u) => (u.id === uid ? { ...u, isFollowing: !u.isFollowing } : u));
    setFollowModal((prev) => (prev ? { ...prev, users: flip(prev.users) } : null));
    setSuggestions(flip);
    try {
      const d = await apiRequest(`/api/users/${uid}/follow`, { method: 'POST' });
      const sync = (list) =>
        list.map((u) => (u.id === uid ? { ...u, isFollowing: d.isFollowing } : u));
      setFollowModal((prev) => (prev ? { ...prev, users: sync(prev.users) } : null));
      setSuggestions(sync);
      if (isOwnProfile && d.followingCount !== undefined) {
        setProfile((prev) => (prev ? { ...prev, followingCount: d.followingCount } : prev));
      }
    } catch {
      setFollowModal((prev) => (prev ? { ...prev, users: flip(prev.users) } : null));
      setSuggestions(flip);
    }
  };

  const handlePinPost = async (postId) => {
    try {
      const d = await apiRequest(`/api/posts/${postId}/pin`, { method: 'POST' });
      setPosts((prev) => {
        const updated = prev.map((x) => (x.id === postId ? d.post : x));
        return [...updated].sort((a, b) => (b.is_pinned || 0) - (a.is_pinned || 0));
      });
    } catch (err) {
      alert(err.message);
    }
  };

  const handleMovePost = async (postId, direction) => {
    const idx = posts.findIndex((p) => p.id === postId);
    const swapIdx = idx + direction;
    if (idx < 0 || swapIdx < 0 || swapIdx >= posts.length) return;
    const next = [...posts];
    [next[idx], next[swapIdx]] = [next[swapIdx], next[idx]];
    setPosts(next);
    try {
      await apiRequest('/api/posts/reorder', {
        method: 'POST',
        body: JSON.stringify({ orderedIds: next.map((p) => p.id) })
      });
    } catch {}
  };

  useEffect(() => {
    if (targetId) loadProfile();
  }, [targetId]);

  const handleFollowToggle = async () => {
    const wasFollowing = !!profile?.isFollowing;
    const wasPending = !!profile?.hasPendingRequest;
    setProfile((prev) =>
      prev
        ? {
            ...prev,
            isFollowing: wasFollowing ? false : !prev.isPrivate,
            hasPendingRequest: wasFollowing ? false : prev.isPrivate ? !wasPending : false,
            followersCount: prev.isPrivate && !wasFollowing
              ? prev.followersCount
              : Math.max(0, (prev.followersCount || 0) + (wasFollowing ? -1 : 1))
          }
        : prev
    );
    try {
      const data = await apiRequest(`/api/users/${profile.id}/follow`, { method: 'POST' });
      setProfile((prev) => ({
        ...prev,
        isFollowing: !!data.isFollowing,
        hasPendingRequest: !!data.requested,
        followersCount: data.followersCount
      }));
    } catch (err) {
      setProfile((prev) =>
        prev
          ? {
              ...prev,
              isFollowing: wasFollowing,
              followersCount: Math.max(0, (prev.followersCount || 0) + (wasFollowing ? 1 : -1))
            }
          : prev
      );
      console.error(err);
    }
  };

  const open2FAModal = () => {
    const ch = currentUser?.two_fa_channel || 'whatsapp';
    setTwoFaEnabled(!!currentUser?.two_fa_enabled);
    setTwoFaChannel(ch);
    setTwoFaTarget(ch === 'telegram' ? currentUser?.telegram_chat_id || '' : currentUser?.phone || '');
    setShow2FA(true);
  };

  const handleSave2FA = async (e) => {
    e.preventDefault();
    setSaving2FA(true);
    try {
      const data = await apiRequest('/api/auth/messaging/2fa/toggle', {
        method: 'POST',
        body: JSON.stringify({
          enabled: twoFaEnabled,
          channel: twoFaChannel,
          target: twoFaTarget
        })
      });
      setCurrentUser(data.user);
      setProfile((prev) => ({ ...prev, ...data.user }));
      setShow2FA(false);
    } catch (err) {
      alert(err.message);
    } finally {
      setSaving2FA(false);
    }
  };
  const openEditModal = () => {
    setEditName(profile.name || '');
    setEditUsername(profile.username || '');
    setEditBio(profile.bio || '');
    setEditLocation(profile.location || '');
    setAvatarFile(null);
    setCoverFile(null);
    setShowEdit(true);
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const formData = new FormData();
      formData.append('name', editName);
      formData.append('username', editUsername);
      formData.append('bio', editBio);
      formData.append('location', editLocation);
      if (avatarFile) formData.append('avatar', avatarFile);
      if (coverFile) formData.append('cover', coverFile);

      const data = await apiRequest('/api/users/profile', {
        method: 'PUT',
        body: formData
      });
      setProfile((prev) => ({ ...prev, ...data.user }));
      if (isOwnProfile) setCurrentUser(data.user);
      setShowEdit(false);
    } catch (err) {
      alert(err.message);
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <div className="card empty-state">Loading profile...</div>;
  if (!profile) return <div className="card empty-state">User not found.</div>;

  const mediaPosts = posts.filter((p) => p.media_url);
  const regularPosts = posts.filter((p) => (p.category || 'post') === 'post');
  const fragmentPosts = posts.filter((p) => p.category === 'fragment');
  const vibePosts = posts.filter((p) => p.category === 'vibe');

  const displayedList =
    tab === 'posts'
      ? regularPosts
      : tab === 'fragments'
      ? fragmentPosts
      : tab === 'vibes'
      ? vibePosts
      : tab === 'saved'
      ? savedPosts
      : [];

  return (
    <div className="profile-page">
      <div className="card profile-header-card">
        <div className="profile-cover-wrap" style={{ position: 'relative' }}>
          <img
            src={mediaUrl(profile.cover) || 'https://images.unsplash.com/photo-1557683316-973673baf926?w=1200&q=80'}
            alt="Cover"
            className="profile-cover"
          />
          {isOwnProfile && (
            <button
              type="button"
              className="profile-cover-edit-btn"
              onClick={() => setStudioMode('cover')}
            >
              <Camera size={14} /> Edit Cover
            </button>
          )}
        </div>

        <div className="profile-info-bar">
          <div
            className={`profile-avatar-wrap ${isOwnProfile ? 'clickable' : ''}`}
            onClick={() => isOwnProfile && setStudioMode('avatar')}
            title={isOwnProfile ? 'Open Avatar Studio (Presets, Custom Builder, Crop)' : undefined}
          >
            <img src={mediaUrl(profile.avatar)} alt={profile.name} className="profile-avatar" />
            {isOwnProfile && (
              <span className="profile-avatar-cam-badge">
                <Camera size={14} />
              </span>
            )}
          </div>

          <div className="profile-details">
            <div className="profile-top-row">
              <div>
                <h2>{profile.name}</h2>
                <span className="profile-username">@{profile.username}</span>
              </div>

              <div className="profile-actions">
                {isOwnProfile ? (
                  <>
                    <button className="btn-primary btn-sm" onClick={() => setStudioMode('avatar')}>
                      <Camera size={15} /> Avatar Studio
                    </button>
                    <button className="btn-secondary" onClick={openEditModal}>
                      <Edit3 size={16} /> Edit Profile
                    </button>
                    <button className="btn-secondary" onClick={open2FAModal}>
                      <ShieldCheck size={16} /> 2FA ({currentUser?.two_fa_enabled ? 'On' : 'Off'})
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      className={profile.isFollowing || profile.hasPendingRequest ? 'btn-secondary' : 'btn-primary'}
                      onClick={handleFollowToggle}
                    >
                      {profile.isFollowing ? <UserCheck size={16} /> : <UserPlus size={16} />}
                      <span>
                        {profile.isFollowing
                          ? 'Following'
                          : profile.hasPendingRequest
                          ? 'Requested'
                          : 'Follow'}
                      </span>
                    </button>
                    <button className="btn-secondary" onClick={() => onOpenChat(profile)}>
                      <MessageCircle size={16} /> Message
                    </button>
                    <button className="icon-btn-circle" onClick={() => onStartCall(profile, 'audio')} title="Voice Call">
                      <Phone size={17} />
                    </button>
                    <button className="icon-btn-circle" onClick={() => onStartCall(profile, 'video')} title="Video Call">
                      <Video size={17} />
                    </button>
                  </>
                )}
              </div>
            </div>

            {profile.bio && <p className="profile-bio">{profile.bio}</p>}
            {profile.website && (
              <p style={{ margin: '4px 0 8px' }}>
                <a
                  href={/^https?:\/\//i.test(profile.website) ? profile.website : `https://${profile.website}`}
                  target="_blank"
                  rel="noreferrer"
                  style={{ display: 'inline-flex', alignItems: 'center', gap: 5, color: 'var(--accent)', fontWeight: 500, fontSize: 14, textDecoration: 'none' }}
                >
                  <Globe size={14} />
                  <span>{profile.website.replace(/^https?:\/\//i, '')}</span>
                </a>
              </p>
            )}

            <div className="profile-meta-row">
              {profile.location && (
                <span className="profile-location">
                  <MapPin size={14} /> {profile.location}
                </span>
              )}
              <span><strong>{posts.length}</strong> Posts</span>
              <button type="button" className="profile-stat-link" onClick={() => openFollowModal('followers')}>
                <strong>{profile.followersCount}</strong> Followers
              </button>
              <button type="button" className="profile-stat-link" onClick={() => openFollowModal('following')}>
                <strong>{profile.followingCount}</strong> Following
              </button>
            </div>
          </div>
        </div>

        {profile.canViewContent !== false && (
          <div className="profile-tabs">
            <button className={tab === 'posts' ? 'active' : ''} onClick={() => setTab('posts')}>
              Posts ({regularPosts.length})
            </button>
            <button className={tab === 'fragments' ? 'active' : ''} onClick={() => setTab('fragments')}>
              Fragments ({fragmentPosts.length})
            </button>
            <button className={tab === 'vibes' ? 'active' : ''} onClick={() => setTab('vibes')}>
              Vibes ({vibePosts.length})
            </button>
            <button className={tab === 'media' ? 'active' : ''} onClick={() => setTab('media')}>
              Media ({mediaPosts.length})
            </button>
            {isOwnProfile && (
              <>
                <button className={tab === 'saved' ? 'active' : ''} onClick={() => setTab('saved')}>
                  Saved
                </button>
                <button className={tab === 'archive' ? 'active' : ''} onClick={() => setTab('archive')}>
                  Archive
                </button>
              </>
            )}
          </div>
        )}
      </div>

      {profile.canViewContent === false ? (
        <div className="card empty-state" style={{ padding: '36px 20px', textAlign: 'center' }}>
          <div style={{ fontSize: 32, marginBottom: 8 }}>🔒</div>
          <h3 style={{ marginBottom: 6 }}>This Account is Private</h3>
          <p className="muted">
            {profile.hasPendingRequest
              ? 'Follow request sent. Once approved, you can see their posts, vibes, fragments, and stories.'
              : 'Follow this account to see their photos, videos, posts, vibes, and stories.'}
          </p>
        </div>
      ) : (
        <>

      {suggestions.length > 0 && (
        <div className="card profile-suggestions-card">
          <div className="profile-sugg-header">
            <strong>People You May Know</strong>
            <span className="muted">AI Vibe Matched</span>
          </div>
          <div className="share-peers-strip">
            {suggestions.map((u) => (
              <div key={u.id} className="profile-sugg-item">
                <img
                  src={mediaUrl(u.avatar)}
                  alt={u.name}
                  className="avatar-md clickable"
                  onClick={() => onOpenProfile?.(u.id)}
                />
                <strong className="clickable" onClick={() => onOpenProfile?.(u.id)}>{u.name.split(' ')[0]}</strong>
                {u.compatibilityScore && <small className="muted">{u.compatibilityScore}% Match</small>}
                <button
                  type="button"
                  className={u.isFollowing ? 'btn-secondary btn-sm' : 'btn-primary btn-sm'}
                  onClick={() => handleToggleFollowUser(u.id)}
                >
                  {u.isFollowing ? 'Following' : 'Follow'}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {isOwnProfile && tab !== 'media' && (
        <CreatePost
          defaultCategory={tab === 'fragments' ? 'fragment' : 'post'}
          onPostCreated={(p) => setPosts((prev) => [p, ...prev])}
        />
      )}

      {tab === 'archive' ? (
        <div className="card" style={{ padding: 16 }}>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 14 }}>
            {[
              { id: 'all', label: 'All' },
              { id: 'posts', label: 'Posts' },
              { id: 'media', label: 'Photos & Videos' },
              { id: 'vibes', label: 'Vibes' },
              { id: 'fragments', label: 'Fragments' },
              { id: 'stories', label: `Stories (${archivedStories.length})` }
            ].map((f) => (
              <button
                key={f.id}
                type="button"
                className={`filter-tab ${archiveFilter === f.id ? 'active' : ''}`}
                onClick={() => setArchiveFilter(f.id)}
              >
                {f.label}
              </button>
            ))}
          </div>

          {(archiveFilter === 'all' || archiveFilter === 'stories') && archivedStories.length > 0 && (
            <div style={{ marginBottom: 16 }}>
              <h4 style={{ marginBottom: 8 }}>Archived & Past Stories</h4>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: 10 }}>
                {archivedStories.map((st) => (
                  <div
                    key={st.id}
                    className="card"
                    style={{ padding: 8, display: 'flex', flexDirection: 'column', gap: 6, cursor: 'pointer' }}
                    onClick={() => setPreviewItem({ kind: 'story', item: st })}
                  >
                    {st.media_url ? (
                      st.media_type === 'video' ? (
                        <video src={mediaUrl(st.media_url)} muted style={{ width: '100%', height: 150, objectFit: 'cover', borderRadius: 8 }} />
                      ) : (
                        <img src={mediaUrl(st.media_url)} alt="Story" style={{ width: '100%', height: 150, objectFit: 'cover', borderRadius: 8 }} />
                      )
                    ) : (
                      <div style={{ height: 150, borderRadius: 8, padding: 10, background: st.bg_color || 'var(--accent)', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', textAlign: 'center', fontSize: 13 }}>
                        {st.text_content || 'Story'}
                      </div>
                    )}
                    <div style={{ fontSize: 11 }} className="muted">
                      {new Date(st.created_at).toLocaleDateString()} · ❤️ {st.reactions?.length || 0} · 💬 {st.replies?.length || 0}
                    </div>
                    {st.is_archived ? (
                      <button
                        type="button"
                        className="btn-secondary btn-sm"
                        onClick={async (e) => {
                          e.stopPropagation();
                          await apiRequest(`/api/stories/${st.id}/archive`, { method: 'POST' });
                          setArchivedStories((prev) => prev.map((x) => (x.id === st.id ? { ...x, is_archived: 0 } : x)));
                        }}
                      >
                        Unarchive
                      </button>
                    ) : (
                      <span className="muted" style={{ fontSize: 11 }}>Expired (24h+)</span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {archiveFilter !== 'stories' && (() => {
            const list = archivedPosts.filter((p) => {
              if (archiveFilter === 'posts') return (p.category || 'post') === 'post';
              if (archiveFilter === 'vibes') return p.category === 'vibe';
              if (archiveFilter === 'fragments') return p.category === 'fragment';
              if (archiveFilter === 'media') return !!p.media_url || (Array.isArray(p.media_urls) && p.media_urls.length > 0);
              return true;
            });
            if (list.length === 0) {
              return archiveFilter === 'all' && archivedStories.length > 0 ? null : (
                <div className="empty-state">No archived items in this category yet.</div>
              );
            }
            return (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(160px, 1fr))', gap: 10 }}>
                {list.map((p) => {
                  const thumb = p.media_url || (Array.isArray(p.media_urls) && p.media_urls[0]) || '';
                  return (
                    <div
                      key={p.id}
                      className="card"
                      style={{ padding: 8, cursor: 'pointer', display: 'flex', flexDirection: 'column', gap: 6 }}
                      onClick={() => setPreviewItem({ kind: 'post', item: p })}
                    >
                      {thumb ? (
                        p.media_type === 'video' ? (
                          <video src={mediaUrl(thumb)} muted style={{ width: '100%', height: 150, objectFit: 'cover', borderRadius: 8 }} />
                        ) : (
                          <img src={mediaUrl(thumb)} alt="Archived" style={{ width: '100%', height: 150, objectFit: 'cover', borderRadius: 8 }} />
                        )
                      ) : (
                        <div style={{ height: 150, borderRadius: 8, padding: 10, background: 'var(--bg-elev)', display: 'flex', alignItems: 'center', justifyContent: 'center', textAlign: 'center', fontSize: 13, overflow: 'hidden' }}>
                          {(p.content || 'Post').slice(0, 90)}
                        </div>
                      )}
                      <div style={{ fontSize: 11 }} className="muted">
                        {(p.category || 'post').toUpperCase()} · Tap to view
                      </div>
                    </div>
                  );
                })}
              </div>
            );
          })()}
        </div>
      ) : tab === 'saved' ? (
        savedPosts.length === 0 ? (
          <div className="card empty-state">No saved posts yet. Tap Save on any post to bookmark it here!</div>
        ) : (
          <div className="card" style={{ padding: 16 }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(160px, 1fr))', gap: 10 }}>
              {savedPosts.map((p) => {
                const thumb = p.media_url || (Array.isArray(p.media_urls) && p.media_urls[0]) || '';
                return (
                  <div
                    key={p.id}
                    className="card"
                    style={{ padding: 8, cursor: 'pointer', display: 'flex', flexDirection: 'column', gap: 6 }}
                    onClick={() => setPreviewItem({ kind: 'post', item: p })}
                  >
                    {thumb ? (
                      p.media_type === 'video' ? (
                        <video src={mediaUrl(thumb)} muted style={{ width: '100%', height: 150, objectFit: 'cover', borderRadius: 8 }} />
                      ) : (
                        <img src={mediaUrl(thumb)} alt="Saved" style={{ width: '100%', height: 150, objectFit: 'cover', borderRadius: 8 }} />
                      )
                    ) : (
                      <div style={{ height: 150, borderRadius: 8, padding: 10, background: 'var(--bg-elev)', display: 'flex', alignItems: 'center', justifyContent: 'center', textAlign: 'center', fontSize: 13, overflow: 'hidden' }}>
                        {(p.content || 'Post').slice(0, 90)}
                      </div>
                    )}
                    <div style={{ fontSize: 11 }} className="muted">
                      @{p.author?.username || 'user'} · Tap to view
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )
      ) : tab !== 'media' ? (
        displayedList.length === 0 ? (
          <div className="card empty-state">No {tab} yet.</div>
        ) : (
          displayedList.map((p) => (
            <div key={p.id} className="profile-post-wrap">
              {(isOwnProfile || p.is_pinned) && (
                <div className="profile-post-arrange-bar">
                  {!!p.is_pinned && <span className="pinned-badge">📌 Pinned</span>}
                  {isOwnProfile && (
                    <div className="arrange-btns">
                      <button type="button" className="btn-ghost btn-sm" onClick={() => handlePinPost(p.id)}>
                        <Pin size={13} /> {p.is_pinned ? 'Unpin' : 'Pin'}
                      </button>
                      <button type="button" className="icon-btn" title="Move Up" onClick={() => handleMovePost(p.id, -1)}>
                        <ArrowUp size={14} />
                      </button>
                      <button type="button" className="icon-btn" title="Move Down" onClick={() => handleMovePost(p.id, 1)}>
                        <ArrowDown size={14} />
                      </button>
                    </div>
                  )}
                </div>
              )}
              <PostCard
                post={p}
                onUpdated={(u) => setPosts((prev) => prev.map((x) => (x.id === u.id ? u : x)))}
                onDeleted={(id) => setPosts((prev) => prev.filter((x) => x.id !== id))}
                onOpenProfile={onOpenProfile}
              />
            </div>
          ))
        )
      ) : (
        <div className="card media-grid-card">
          {mediaPosts.length === 0 ? (
            <div className="empty-state">No photos or videos yet.</div>
          ) : (
            <div className="media-grid">
              {mediaPosts.map((m) =>
                m.media_type === 'video' ? (
                  <video key={m.id} src={m.media_url} controls className="media-grid-item" />
                ) : (
                  <img key={m.id} src={m.media_url} alt="Media" className="media-grid-item" />
                )
              )}
            </div>
          )}
        </div>
      )}
        </>
      )}

      {show2FA && (
        <div className="modal-overlay" onClick={() => setShow2FA(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Two-Factor Auth (WhatsApp / Telegram)</h3>
              <button className="icon-btn" onClick={() => setShow2FA(false)}>
                <X size={20} />
              </button>
            </div>
            <form onSubmit={handleSave2FA} className="modal-body">
              <div className="channel-pills">
                <button
                  type="button"
                  className={twoFaChannel === 'whatsapp' ? 'active' : ''}
                  onClick={() => {
                    setTwoFaChannel('whatsapp');
                    setTwoFaTarget(currentUser?.phone || '');
                  }}
                >
                  WhatsApp
                </button>
                <button
                  type="button"
                  className={twoFaChannel === 'telegram' ? 'active' : ''}
                  onClick={() => {
                    setTwoFaChannel('telegram');
                    setTwoFaTarget(currentUser?.telegram_chat_id || '');
                  }}
                >
                  Telegram
                </button>
              </div>
              <div className="form-group">
                <label>{twoFaChannel === 'whatsapp' ? 'WhatsApp Phone Number' : 'Telegram Chat ID'}</label>
                <input
                  value={twoFaTarget}
                  onChange={(e) => setTwoFaTarget(e.target.value)}
                  placeholder={twoFaChannel === 'whatsapp' ? '+919876543210' : '123456789'}
                />
              </div>
              <label className="checkbox-row">
                <input
                  type="checkbox"
                  checked={twoFaEnabled}
                  onChange={(e) => setTwoFaEnabled(e.target.checked)}
                />
                <span>Require {twoFaChannel} OTP on every password login</span>
              </label>
              <button type="submit" className="btn-primary btn-full" disabled={saving2FA}>
                {saving2FA ? 'Saving...' : 'Save Security Settings'}
              </button>
            </form>
          </div>
        </div>
      )}

      {showEdit && (
        <div className="modal-overlay" onClick={() => setShowEdit(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Edit Profile</h3>
              <button className="icon-btn" onClick={() => setShowEdit(false)}>
                <X size={20} />
              </button>
            </div>
            <form onSubmit={handleSaveProfile} className="modal-body">
              <div className="form-group">
                <label>Name</label>
                <input value={editName} onChange={(e) => setEditName(e.target.value)} required />
              </div>
              <div className="form-group">
                <label>Username</label>
                <input
                  value={editUsername}
                  onChange={(e) => setEditUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ''))}
                  placeholder="username"
                  required
                />
              </div>
              <div className="form-group">
                <label>Bio</label>
                <textarea rows={3} value={editBio} onChange={(e) => setEditBio(e.target.value)} />
              </div>
              <div className="form-group">
                <label>Location</label>
                <input value={editLocation} onChange={(e) => setEditLocation(e.target.value)} />
              </div>
              <div className="form-group">
                <label className="upload-label">
                  <Camera size={16} /> Update Profile Photo {avatarFile ? `(${avatarFile.name})` : ''}
                  <input type="file" accept="image/*" hidden onChange={(e) => setAvatarFile(e.target.files?.[0] || null)} />
                </label>
              </div>
              <div className="form-group">
                <label className="upload-label">
                  <Camera size={16} /> Update Cover Photo {coverFile ? `(${coverFile.name})` : ''}
                  <input type="file" accept="image/*" hidden onChange={(e) => setCoverFile(e.target.files?.[0] || null)} />
                </label>
              </div>
              <button type="submit" className="btn-primary btn-full" disabled={saving}>
                {saving ? 'Saving...' : 'Save Changes'}
              </button>
            </form>
          </div>
        </div>
      )}

      {followModal && (
        <div className="modal-overlay" onClick={() => setFollowModal(null)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>{followModal.title}</h3>
              <button className="icon-btn" onClick={() => setFollowModal(null)}>
                <X size={20} />
              </button>
            </div>
            <div className="modal-body">
              {followListLoading ? (
                <p className="muted">Loading {followModal.title.toLowerCase()}...</p>
              ) : followModal.users.length === 0 ? (
                <p className="muted">No {followModal.title.toLowerCase()} yet.</p>
              ) : (
                <div className="relation-list">
                  {followModal.users.map((u) => (
                    <div key={u.id} className="relation-row">
                      <div
                        className="relation-user clickable"
                        onClick={() => {
                          setFollowModal(null);
                          onOpenProfile?.(u.id);
                        }}
                      >
                        <img src={mediaUrl(u.avatar)} alt={u.name} className="avatar-sm" />
                        <div>
                          <strong>{u.name}</strong>
                          <span className="muted">@{u.username}</span>
                        </div>
                      </div>
                      {u.id !== currentUser?.id && (
                        <div style={{ display: 'flex', gap: 6 }}>
                          <button
                            type="button"
                            className={u.isFollowing ? 'btn-secondary btn-sm' : 'btn-primary btn-sm'}
                            onClick={() => handleToggleFollowUser(u.id)}
                          >
                            {u.isFollowing ? 'Unfollow' : 'Follow'}
                          </button>
                          {isOwnProfile && followModal.kind === 'followers' && (
                            <button
                              type="button"
                              className="btn-secondary btn-sm"
                              style={{ color: '#ef4444', borderColor: '#ef4444' }}
                              onClick={async () => {
                                try {
                                  const d = await apiRequest(`/api/users/followers/${u.id}`, { method: 'DELETE' });
                                  setFollowModal((prev) =>
                                    prev ? { ...prev, users: prev.users.filter((x) => x.id !== u.id) } : null
                                  );
                                  setProfile((prev) => (prev ? { ...prev, followersCount: d.followersCount } : prev));
                                } catch (err) {
                                  alert(err.message || 'Failed to remove follower');
                                }
                              }}
                            >
                              Remove
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
      {studioMode && (
        <AvatarCoverStudioModal
          initialMode={studioMode}
          currentUser={profile}
          onClose={() => setStudioMode(null)}
          onSaved={(updatedUser) => {
            setProfile((prev) => ({ ...prev, ...updatedUser }));
            if (isOwnProfile) setCurrentUser(updatedUser);
          }}
        />
      )}
      {previewItem && (
        <div className="modal-backdrop" onClick={() => setPreviewItem(null)} style={{ zIndex: 1200 }}>
          <div
            className="modal-card"
            onClick={(e) => e.stopPropagation()}
            style={{ maxWidth: 560, width: '94vw', maxHeight: '90vh', overflowY: 'auto', padding: 14 }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
              <strong>{previewItem.kind === 'story' ? 'Archived Story' : 'Post Preview'}</strong>
              <button type="button" className="icon-btn" onClick={() => setPreviewItem(null)}>
                <X size={18} />
              </button>
            </div>
            {previewItem.kind === 'story' ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {previewItem.item.media_url ? (
                  previewItem.item.media_type === 'video' ? (
                    <video src={mediaUrl(previewItem.item.media_url)} controls autoPlay style={{ width: '100%', maxHeight: '65vh', borderRadius: 10 }} />
                  ) : (
                    <img src={mediaUrl(previewItem.item.media_url)} alt="Story" style={{ width: '100%', maxHeight: '65vh', objectFit: 'contain', borderRadius: 10 }} />
                  )
                ) : (
                  <div style={{ minHeight: 240, borderRadius: 10, padding: 20, background: previewItem.item.bg_color || 'var(--accent)', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', textAlign: 'center', fontSize: 18 }}>
                    {previewItem.item.text_content || 'Story'}
                  </div>
                )}
                {previewItem.item.text_content && previewItem.item.media_url && (
                  <p style={{ textAlign: 'center' }}>{previewItem.item.text_content}</p>
                )}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span className="muted" style={{ fontSize: 12 }}>
                    {new Date(previewItem.item.created_at).toLocaleString()}
                  </span>
                  {previewItem.item.is_archived ? (
                    <button
                      type="button"
                      className="btn-primary btn-sm"
                      onClick={async () => {
                        await apiRequest(`/api/stories/${previewItem.item.id}/archive`, { method: 'POST' });
                        setArchivedStories((prev) => prev.map((x) => (x.id === previewItem.item.id ? { ...x, is_archived: 0 } : x)));
                        setPreviewItem(null);
                      }}
                    >
                      Unarchive Story
                    </button>
                  ) : null}
                </div>

                {previewItem.item.sticker_poll_q && (
                  <div className="card" style={{ padding: 10 }}>
                    <strong style={{ fontSize: 13 }}>📊 {previewItem.item.sticker_poll_q}</strong>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 4, marginTop: 6 }}>
                      {(previewItem.item.sticker_poll_opts || []).map((opt, idx) => {
                        const votesObj = previewItem.item.sticker_poll_votes || {};
                        const total = Object.keys(votesObj).length;
                        const count = Object.values(votesObj).filter((v) => v === idx).length;
                        const pct = total > 0 ? Math.round((count / total) * 100) : 0;
                        return (
                          <div key={opt} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12 }}>
                            <span>{opt}</span>
                            <span className="muted">{pct}% ({count})</span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div className="card" style={{ padding: 10 }}>
                  <strong style={{ fontSize: 13, display: 'block', marginBottom: 6 }}>
                    Reactions ({previewItem.item.reactions?.length || 0})
                  </strong>
                  {!previewItem.item.reactions?.length ? (
                    <p className="muted" style={{ fontSize: 12 }}>No reactions on this story.</p>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 6, maxHeight: 140, overflowY: 'auto' }}>
                      {previewItem.item.reactions.map((r) => (
                        <div key={r.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: 13 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                            <img src={mediaUrl(r.avatar)} alt={r.name} className="avatar-xs" />
                            <span>{r.name}</span>
                          </div>
                          <span>{r.type}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="card" style={{ padding: 10 }}>
                  <strong style={{ fontSize: 13, display: 'block', marginBottom: 6 }}>
                    Replies & Comments ({previewItem.item.replies?.length || 0})
                  </strong>
                  {!previewItem.item.replies?.length ? (
                    <p className="muted" style={{ fontSize: 12 }}>No replies on this story.</p>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxHeight: 160, overflowY: 'auto' }}>
                      {previewItem.item.replies.map((rep) => (
                        <div key={rep.id} style={{ display: 'flex', alignItems: 'flex-start', gap: 8, fontSize: 13 }}>
                          <img src={mediaUrl(rep.avatar)} alt={rep.name} className="avatar-xs" />
                          <div>
                            <strong>{rep.name}</strong>
                            <div style={{ fontSize: 12 }}>{rep.text}</div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <PostCard
                post={previewItem.item}
                onUpdated={(u) => {
                  setPreviewItem((prev) => (prev ? { ...prev, item: u } : null));
                  if (tab === 'archive' && !u.is_archived) {
                    setArchivedPosts((prev) => prev.filter((x) => x.id !== u.id));
                    setPosts((prev) => [u, ...prev]);
                    setPreviewItem(null);
                  } else if (tab === 'saved') {
                    setSavedPosts((prev) => (u.isSaved === false ? prev.filter((x) => x.id !== u.id) : prev.map((x) => (x.id === u.id ? u : x))));
                  } else {
                    setPosts((prev) => prev.map((x) => (x.id === u.id ? u : x)));
                  }
                }}
                onDeleted={(id) => {
                  setArchivedPosts((prev) => prev.filter((x) => x.id !== id));
                  setSavedPosts((prev) => prev.filter((x) => x.id !== id));
                  setPosts((prev) => prev.filter((x) => x.id !== id));
                  setPreviewItem(null);
                }}
                onOpenProfile={(uid) => {
                  setPreviewItem(null);
                  onOpenProfile?.(uid);
                }}
              />
            )}
          </div>
        </div>
      )}
    </div>
  );
}
