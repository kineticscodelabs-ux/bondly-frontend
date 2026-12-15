import React, { useEffect, useState } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { apiRequest } from './api';
import { notifyMlProfile, trackEvent } from './utils/telemetry';
import { playNotificationSound, playMessageSound, unlockAllAudio } from './utils/soundEffects';
import { registerPushNotifications } from './utils/pushNotifications';
import AuthPage from './pages/AuthPage';
import FeedPage from './pages/FeedPage';
import VibesPage from './pages/VibesPage';
import ExplorePage from './pages/ExplorePage';
import MessagesPage from './pages/MessagesPage';
import NotificationsPage from './pages/NotificationsPage';
import ProfilePage from './pages/ProfilePage';
import SettingsPage from './pages/SettingsPage';
import LivePage from './pages/LivePage';
import GroupsPage from './pages/GroupsPage';
import AnalyticsPage from './pages/AnalyticsPage';
import LocalHubPage from './pages/LocalHubPage';
import CreateStudioModal from './components/CreateStudioModal';
import NotesModal from './components/NotesModal';
import CallOverlay from './components/CallOverlay';
import {
  Home,
  Film,
  Sparkles,
  Compass,
  MessageCircle,
  Bell,
  User,
  Search,
  LogOut,
  Phone,
  Video,
  Menu,
  Sun,
  Moon,
  Monitor,
  Radio,
  Users,
  BarChart3,
  PlusSquare,
  Calendar,
  StickyNote,
  ArrowLeft,
  X
} from 'lucide-react';

function MainApp() {
  const { user, loading, logout, socket, onlineUserIds } = useAuth();
  const [page, setPage] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('bondly_resume_state') || '{}').page || 'feed';
    } catch {
      return 'feed';
    }
  });
  const [profileId, setProfileId] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('bondly_resume_state') || '{}').profileId || null;
    } catch {
      return null;
    }
  });
  const [searchQuery, setSearchQuery] = useState('');
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [activeChatUser, setActiveChatUser] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('bondly_resume_state') || '{}').activeChatUser || null;
    } catch {
      return null;
    }
  });

  useEffect(() => {
    try {
      const sp = new URLSearchParams(window.location.search);
      const sTitle = sp.get('share_title') || '';
      const sText = sp.get('share_text') || '';
      const sUrl = sp.get('share_url') || '';
      const combined = [sTitle, sText, sUrl].filter(Boolean).join('\n').trim();
      if (combined) {
        localStorage.setItem('bondly_post_draft', combined);
        window.history.replaceState({}, '', '/');
        setStudioTab('post');
      }
    } catch {}
    const onTagSearch = (e) => {
      const tag = e.detail?.tag || '';
      if (!tag) return;
      setSearchQuery(tag);
      setPage('explore');
    };
    window.addEventListener('bondly:search-tag', onTagSearch);
    return () => window.removeEventListener('bondly:search-tag', onTagSearch);
  }, []);

  const navStateRef = React.useRef({ page: 'feed', activeChatUser: null, studioTab: null, showNotes: false });
  const poppingRef = React.useRef(false);

  useEffect(() => {
    try {
      localStorage.setItem(
        'bondly_resume_state',
        JSON.stringify({ page, profileId, activeChatUser })
      );
    } catch {}

    const prev = navStateRef.current;
    const changed =
      prev.page !== page ||
      (prev.activeChatUser?.id || null) !== (activeChatUser?.id || null);
    navStateRef.current = { ...navStateRef.current, page, activeChatUser };
    if (changed && !poppingRef.current) {
      try {
        window.history.pushState(
          { page, profileId, activeChatId: activeChatUser?.id || null },
          ''
        );
      } catch {}
    }
    poppingRef.current = false;
  }, [page, profileId, activeChatUser]);

  useEffect(() => {
    try {
      window.history.replaceState({ page, profileId, activeChatId: activeChatUser?.id || null }, '');
    } catch {}
    const onPopState = () => {
      poppingRef.current = true;
      const cur = navStateRef.current;
      if (cur.studioTab) {
        setStudioTab(null);
        return;
      }
      if (cur.showNotes) {
        setShowNotes(false);
        return;
      }
      if (cur.page === 'messages' && cur.activeChatUser) {
        setActiveChatUser(null);
        return;
      }
      if (cur.page !== 'feed') {
        setPage('feed');
      }
    };
    window.addEventListener('popstate', onPopState);
    const onImgError = (e) => {
      const el = e.target;
      if (!el || el.tagName !== 'IMG' || el.dataset.fallbackApplied) return;
      el.dataset.fallbackApplied = '1';
      const isAvatar =
        (typeof el.className === 'string' && el.className.includes('avatar')) ||
        el.closest('.story-create-img-wrap') ||
        el.closest('.story-avatar-ring');
      if (isAvatar) {
        const seed = el.alt || 'B';
        el.src = `https://api.dicebear.com/9.x/initials/svg?seed=${encodeURIComponent(seed)}`;
      } else {
        el.style.display = 'none';
      }
    };
    document.addEventListener('error', onImgError, true);
    return () => {
      window.removeEventListener('popstate', onPopState);
      document.removeEventListener('error', onImgError, true);
    };
  }, []);
  const [notifications, setNotifications] = useState([]);
  const [unreadNotifs, setUnreadNotifs] = useState(0);
  const [contacts, setContacts] = useState([]);
  const [callState, setCallState] = useState(null);
  const [showPushBanner, setShowPushBanner] = useState(
    () =>
      typeof Notification !== 'undefined' &&
      Notification.permission === 'default' &&
      !localStorage.getItem('bondly_push_dismissed')
  );

  useEffect(() => {
    const onFirstGesture = () => unlockAllAudio();
    document.addEventListener('pointerdown', onFirstGesture, { once: true });
    document.addEventListener('keydown', onFirstGesture, { once: true });
    return () => {
      document.removeEventListener('pointerdown', onFirstGesture);
      document.removeEventListener('keydown', onFirstGesture);
    };
  }, []);

  useEffect(() => {
    if (!user) return;
    registerPushNotifications(false).then((res) => {
      if (res?.permission && res.permission !== 'default') {
        setShowPushBanner(false);
      }
    });
  }, [user?.id]);

  useEffect(() => {
    try {
      if (callState) {
        sessionStorage.setItem(
          'bondly_active_call',
          JSON.stringify({
            peer: callState.peer,
            callType: callState.callType,
            status: callState.status,
            offer: callState.offer || null,
            savedAt: Date.now()
          })
        );
      } else {
        sessionStorage.removeItem('bondly_active_call');
      }
    } catch {}
  }, [callState?.status, callState?.peer?.id, callState?.callType]);
  const [studioTab, setStudioTab] = useState(null);
  const [showNotes, setShowNotes] = useState(false);

  useEffect(() => {
    const onOpenStudio = (e) => {
      setStudioTab(e.detail?.tab || 'post');
    };
    window.addEventListener('bondly:open-studio', onOpenStudio);
    return () => window.removeEventListener('bondly:open-studio', onOpenStudio);
  }, []);
  const [themeMode, setThemeMode] = useState(() => localStorage.getItem('bondly_theme') || 'system');

  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const apply = () => {
      const resolved = themeMode === 'system' ? (mq.matches ? 'dark' : 'light') : themeMode;
      document.documentElement.setAttribute('data-theme', resolved);
      localStorage.setItem('bondly_theme', themeMode);
    };
    apply();
    mq.addEventListener?.('change', apply);
    return () => mq.removeEventListener?.('change', apply);
  }, [themeMode]);

  const handleThemeChange = (nextMode, persist = true) => {
    setThemeMode(nextMode);
    if (persist && user) {
      apiRequest('/api/settings', {
        method: 'PUT',
        body: JSON.stringify({ theme: nextMode })
      }).catch(() => {});
    }
  };

  const cycleThemeMode = () => {
    const order = ['light', 'dark', 'system'];
    const next = order[(order.indexOf(themeMode) + 1) % order.length];
    handleThemeChange(next, true);
  };

  const loadNotifications = () => {
    if (!user) return;
    apiRequest('/api/notifications')
      .then((d) => {
        setNotifications(d.notifications || []);
        setUnreadNotifs(d.unreadCount || 0);
      })
      .catch(console.error);
  };

  useEffect(() => {
    const onFirstGesture = () => unlockAllAudio();
    document.addEventListener('pointerdown', onFirstGesture, { once: true });
    document.addEventListener('keydown', onFirstGesture, { once: true });
    return () => {
      document.removeEventListener('pointerdown', onFirstGesture);
      document.removeEventListener('keydown', onFirstGesture);
    };
  }, []);

  useEffect(() => {
    if (!user) return;
    loadNotifications();
    const timer = setInterval(loadNotifications, 20000);

    apiRequest('/api/users/suggestions')
      .then((d) => setContacts(d.users || []))
      .catch(console.error);

    apiRequest('/api/settings')
      .then((d) => {
        if (d.settings?.theme) {
          setThemeMode(d.settings.theme);
        }
      })
      .catch(() => {});

    return () => clearInterval(timer);
  }, [user?.id]);

  useEffect(() => {
    if (user && page === 'notifications') {
      loadNotifications();
    }
  }, [page, user?.id]);

  useEffect(() => {
    if (!socket) return;

    const onNotif = (notif) => {
      setNotifications((prev) => (prev.some((n) => n.id === notif.id) ? prev : [notif, ...prev]));
      setUnreadNotifs((c) => c + 1);
      if (notif?.type === 'message') {
        playMessageSound();
      } else {
        playNotificationSound();
      }
    };
    socket.on('connect', loadNotifications);

    const onIncomingCall = ({ from, offer, callType, caller }) => {
      const params = new URLSearchParams(window.location.search);
      const shouldAutoAnswer =
        params.get('autoAnswer') === '1' &&
        (!params.get('callFrom') || params.get('callFrom') === from);
      if (shouldAutoAnswer) {
        window.history.replaceState({}, '', window.location.pathname);
      }

      setCallState((prev) => {
        // If we were reconnecting from a page refresh, or tapped Answer on push notification, auto-accept!
        if (shouldAutoAnswer || (prev && prev.status === 'reconnecting' && prev.peer?.id === from)) {
          return {
            status: 'incoming',
            autoAccept: true,
            callType,
            offer,
            peer: caller || prev?.peer || { id: from, name: 'User', avatar: '' }
          };
        }
        return {
          status: 'incoming',
          callType,
          offer,
          peer: caller || { id: from, name: 'User', avatar: '' }
        };
      });
    };

    const onInvited = ({ from, callType, caller }) => {
      setCallState({
        status: 'incoming',
        callType: callType || 'audio',
        offer: null,
        peer: caller || { id: from, name: 'User', avatar: '' }
      });
    };

    const onMlUpdate = (profile) => {
      notifyMlProfile(profile);
    };

    // Restore active call after page refresh
    try {
      const raw = sessionStorage.getItem('bondly_active_call');
      if (raw) {
        const saved = JSON.parse(raw);
        if (saved?.peer?.id && Date.now() - (saved.savedAt || 0) < 10 * 60 * 1000) {
          if (saved.status === 'connected' || saved.status === 'calling' || saved.status === 'reconnecting') {
            setCallState({ ...saved, status: 'reconnecting' });
            const emitRejoin = () => socket.emit('call:rejoin', { to: saved.peer.id, callType: saved.callType });
            if (socket.connected) emitRejoin();
            else socket.once('connect', emitRejoin);
          } else if (saved.status === 'incoming' && saved.offer) {
            setCallState(saved);
          }
        } else {
          sessionStorage.removeItem('bondly_active_call');
        }
      }
    } catch {}

    socket.on('notification:new', onNotif);
    socket.on('call:incoming', onIncomingCall);
    socket.on('call:invited', onInvited);
    socket.on('ml:profile_updated', onMlUpdate);

    return () => {
      socket.off('connect', loadNotifications);
      socket.off('notification:new', onNotif);
      socket.off('call:incoming', onIncomingCall);
      socket.off('call:invited', onInvited);
      socket.off('ml:profile_updated', onMlUpdate);
    };
  }, [socket]);

  if (loading) {
    return <div className="splash-loader">Loading Bondly...</div>;
  }

  if (!user) {
    return <AuthPage />;
  }

  const openProfile = (id) => {
    const targetId = id || user.id;
    if (targetId && targetId !== user.id) {
      trackEvent({ event_type: 'profile_visit', entity_type: 'user', entity_id: targetId, metadata: { creatorId: targetId } });
    }
    setProfileId(targetId);
    setPage('profile');
  };

  const openChat = (peerUser) => {
    setActiveChatUser(peerUser);
    setPage('messages');
  };

  const startCall = (peerUser, callType) => {
    setCallState({
      status: 'calling',
      callType,
      peer: peerUser
    });
  };

  const handleMarkRead = async (id) => {
    await apiRequest(`/api/notifications/${id}/read`, { method: 'PUT' });
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, is_read: 1 } : n))
    );
    setUnreadNotifs((c) => Math.max(0, c - 1));
  };

  const handleMarkAllRead = async () => {
    await apiRequest('/api/notifications/read-all', { method: 'PUT' });
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: 1 })));
    setUnreadNotifs(0);
  };

  const handleTopSearch = (e) => {
    e.preventDefault();
    setPage('explore');
  };

  return (
    <div className="app-shell">
      {showPushBanner && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '10px',
            padding: '8px 14px',
            background: 'rgba(37, 99, 235, 0.14)',
            borderBottom: '1px solid rgba(37, 99, 235, 0.3)',
            fontSize: '0.84rem'
          }}
        >
          <span>🔔 Enable notifications to receive incoming call alerts even when the app is closed.</span>
          <div style={{ display: 'flex', gap: '6px', flexShrink: 0 }}>
            <button
              type="button"
              className="btn-primary btn-xs"
              onClick={async () => {
                await registerPushNotifications(true);
                setShowPushBanner(false);
              }}
            >
              Enable
            </button>
            <button
              type="button"
              className="btn-ghost btn-xs"
              onClick={() => {
                localStorage.setItem('bondly_push_dismissed', '1');
                setShowPushBanner(false);
              }}
            >
              Later
            </button>
          </div>
        </div>
      )}
      <header className="topbar">
        <div className="topbar-left">
          {page !== 'feed' && (
            <button
              type="button"
              className="icon-btn"
              onClick={() => {
                if (page === 'messages' && activeChatUser) {
                  setActiveChatUser(null);
                } else {
                  setPage('feed');
                }
              }}
              title="Back"
              aria-label="Go back"
            >
              <ArrowLeft size={20} />
            </button>
          )}
          <button
            className="logo-btn"
            onClick={() => setPage('feed')}
          >
            <img src="/icon.png" alt="Bondly" className="ent-top-icon" />
            <span className="ent-brand-wordmark">Bondly</span>
          </button>

          <form className="topbar-search" onSubmit={handleTopSearch}>
            <Search size={16} />
            <input
              type="text"
              placeholder="Search people or posts..."
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                if (page !== 'explore' && e.target.value.trim()) {
                  setPage('explore');
                }
              }}
            />
          </form>
        </div>

        <nav className="topbar-nav">
          <button
            className={`nav-tab ${page === 'feed' ? 'active' : ''}`}
            onClick={() => setPage('feed')}
            title="Home Feed"
          >
            <Home size={20} />
          </button>
          <button
            className={`nav-tab ${page === 'vibes' ? 'active' : ''}`}
            onClick={() => setPage('vibes')}
            title="Vibes (Short Videos)"
          >
            <Film size={20} />
          </button>
          <button
            className={`nav-tab ${page === 'fragments' ? 'active' : ''}`}
            onClick={() => setPage('fragments')}
            title="Fragments"
          >
            <Sparkles size={20} />
          </button>
          <button
            className={`nav-tab ${page === 'explore' ? 'active' : ''}`}
            onClick={() => setPage('explore')}
            title="Search & Explore"
          >
            <Compass size={20} />
          </button>
          <button
            className={`nav-tab ${page === 'messages' ? 'active' : ''}`}
            onClick={() => setPage('messages')}
            title="Messages & Calls"
          >
            <MessageCircle size={20} />
          </button>
          <button
            className={`nav-tab ${page === 'notifications' ? 'active' : ''}`}
            onClick={() => { setPage('notifications'); loadNotifications(); }}
            title="Notifications"
          >
            <Bell size={20} />
            {unreadNotifs > 0 && <span className="nav-badge">{unreadNotifs}</span>}
          </button>
        </nav>

        <div className="topbar-right">
          <button
            type="button"
            className="icon-btn mobile-only"
            onClick={() => setMobileSearchOpen((s) => !s)}
            title="Search people or posts"
            aria-label="Search"
          >
            <Search size={18} />
          </button>
          <button
            type="button"
            className="icon-btn"
            onClick={() => setShowNotes(true)}
            title="24h Notes & File Drops"
            aria-label="Open Notes"
          >
            <StickyNote size={18} />
          </button>
          <button
            className="btn-primary btn-sm"
            onClick={() => setStudioTab('post')}
            title="Open Bondly Create Studio"
          >
            <PlusSquare size={17} /> <span className="hide-xs">Create</span>
          </button>
          <button
            className="icon-btn"
            onClick={cycleThemeMode}
            title={`Switch Appearance: ${themeMode}`}
          >
            {themeMode === 'dark' ? <Moon size={18} /> : themeMode === 'light' ? <Sun size={18} /> : <Monitor size={18} />}
          </button>
          <button className="user-pill" onClick={() => openProfile(user.id)}>
            <img src={user.avatar} alt={user.name} className="avatar-xs" />
            <span>{user.name.split(' ')[0]}</span>
          </button>
          <button
            className={`icon-btn topbar-hide-mobile ${page === 'settings' ? 'active-icon-btn' : ''}`}
            onClick={() => setPage('settings')}
            title="Menu & Settings"
          >
            <Menu size={20} />
          </button>
          <button className="icon-btn topbar-hide-mobile" onClick={logout} title="Log Out">
            <LogOut size={18} />
          </button>
        </div>
      </header>

      {mobileSearchOpen && (
        <form
          onSubmit={(e) => {
            handleTopSearch(e);
            setMobileSearchOpen(false);
          }}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            padding: '8px 12px',
            background: 'var(--surface)',
            borderBottom: '1px solid var(--border)'
          }}
        >
          <Search size={16} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />
          <input
            type="text"
            autoFocus
            placeholder="Search people or posts..."
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              if (page !== 'explore' && e.target.value.trim()) {
                setPage('explore');
              }
            }}
            style={{ flex: 1, minWidth: 0 }}
          />
          <button type="button" className="icon-btn" onClick={() => setMobileSearchOpen(false)}>
            <X size={16} />
          </button>
        </form>
      )}

      <div className={`app-body ${page === 'messages' || page === 'settings' || page === 'profile' ? 'full-width' : ''}`}>
        {page !== 'messages' && page !== 'settings' && page !== 'profile' && (
          <aside className="left-sidebar">
            <div className="sidebar-menu">
              <button className="sidebar-item" onClick={() => openProfile(user.id)}>
                <img src={user.avatar} alt={user.name} className="avatar-sm" />
                <span>{user.name}</span>
              </button>
              <button
                className={`sidebar-item ${page === 'feed' ? 'active' : ''}`}
                onClick={() => setPage('feed')}
              >
                <Home size={20} />
                <span>Home Feed</span>
              </button>
              <button
                className={`sidebar-item ${page === 'vibes' ? 'active' : ''}`}
                onClick={() => setPage('vibes')}
              >
                <Film size={20} />
                <span>Vibes</span>
              </button>
              <button
                className={`sidebar-item ${page === 'fragments' ? 'active' : ''}`}
                onClick={() => setPage('fragments')}
              >
                <Sparkles size={20} />
                <span>Fragments</span>
              </button>
              <button
                className={`sidebar-item ${page === 'explore' ? 'active' : ''}`}
                onClick={() => setPage('explore')}
              >
                <Compass size={20} />
                <span>Search &amp; Explore</span>
              </button>
              <button
                className={`sidebar-item ${page === 'messages' ? 'active' : ''}`}
                onClick={() => setPage('messages')}
              >
                <MessageCircle size={20} />
                <span>Messages &amp; Calls</span>
              </button>
              <button
                className={`sidebar-item ${page === 'notifications' ? 'active' : ''}`}
                onClick={() => { setPage('notifications'); loadNotifications(); }}
              >
                <Bell size={20} />
                <span>Notifications</span>
                {unreadNotifs > 0 && <span className="badge-count">{unreadNotifs}</span>}
              </button>
              <button
                className="sidebar-item"
                onClick={() => setStudioTab('post')}
              >
                <PlusSquare size={20} />
                <span>Create Studio</span>
              </button>
              <button
                className={`sidebar-item ${page === 'local' ? 'active' : ''}`}
                onClick={() => setPage('local')}
              >
                <Calendar size={20} />
                <span>Local &amp; Channels</span>
              </button>
              <button
                className={`sidebar-item ${page === 'live' ? 'active' : ''}`}
                onClick={() => setPage('live')}
              >
                <Radio size={20} />
                <span>Bondly Live</span>
              </button>
              <button
                className={`sidebar-item ${page === 'groups' ? 'active' : ''}`}
                onClick={() => setPage('groups')}
              >
                <Users size={20} />
                <span>Groups &amp; Polls</span>
              </button>
              <button
                className={`sidebar-item ${page === 'analytics' ? 'active' : ''}`}
                onClick={() => setPage('analytics')}
              >
                <BarChart3 size={20} />
                <span>Creator Analytics</span>
              </button>
              <button
                className={`sidebar-item ${page === 'profile' && profileId === user.id ? 'active' : ''}`}
                onClick={() => openProfile(user.id)}
              >
                <User size={20} />
                <span>My Profile</span>
              </button>
              <button
                className="sidebar-item"
                onClick={cycleThemeMode}
              >
                {themeMode === 'dark' ? <Moon size={20} /> : themeMode === 'light' ? <Sun size={20} /> : <Monitor size={20} />}
                <span>Appearance: {themeMode === 'system' ? 'System' : themeMode === 'dark' ? 'Dark' : 'Light'}</span>
              </button>
              <button
                className={`sidebar-item ${page === 'settings' ? 'active' : ''}`}
                onClick={() => setPage('settings')}
              >
                <Menu size={20} />
                <span>More &amp; Settings</span>
              </button>
            </div>
          </aside>
        )}

        <main className="main-content">
          {page === 'feed' && <FeedPage onOpenProfile={openProfile} />}
          {page === 'vibes' && <VibesPage onOpenProfile={openProfile} />}
          {page === 'fragments' && (
            <FeedPage onOpenProfile={openProfile} forcedCategory="fragment" />
          )}
          {page === 'explore' && (
            <ExplorePage
              initialQuery={searchQuery}
              onOpenProfile={openProfile}
              onOpenChat={openChat}
            />
          )}
          {page === 'messages' && (
            <MessagesPage
              activeChatUser={activeChatUser}
              setActiveChatUser={setActiveChatUser}
              onStartCall={startCall}
              onOpenProfile={openProfile}
            />
          )}
          {page === 'notifications' && (
            <NotificationsPage
              notifications={notifications}
              onMarkRead={handleMarkRead}
              onMarkAllRead={handleMarkAllRead}
              onRefresh={loadNotifications}
              onOpenProfile={openProfile}
            />
          )}
          {page === 'profile' && (
            <ProfilePage
              profileId={profileId}
              onOpenChat={openChat}
              onStartCall={startCall}
              onOpenProfile={openProfile}
            />
          )}
          {page === 'live' && <LivePage />}
          {page === 'groups' && <GroupsPage />}
          {page === 'analytics' && <AnalyticsPage />}
          {page === 'local' && <LocalHubPage onOpenProfile={openProfile} />}
          {page === 'settings' && (
            <SettingsPage
              themeMode={themeMode}
              onThemeChange={(theme) => handleThemeChange(theme, false)}
              onLogout={logout}
            />
          )}
        </main>

        {page !== 'messages' && page !== 'settings' && page !== 'profile' && (
          <aside className="right-sidebar">
            <div className="card contacts-card">
              <h4>Contacts &amp; Quick Call</h4>
              <div className="contacts-list">
                {contacts.map((c) => {
                  const isOnline = onlineUserIds.includes(c.id);
                  return (
                    <div key={c.id} className="contact-row">
                      <div className="contact-info" onClick={() => openProfile(c.id)}>
                        <div className="avatar-status-wrap">
                          <img src={c.avatar} alt={c.name} className="avatar-sm" />
                          {isOnline && <span className="online-dot" />}
                        </div>
                        <span>{c.name}</span>
                      </div>
                      <div className="contact-quick-actions">
                        <button className="icon-btn" onClick={() => openChat(c)} title="Message">
                          <MessageCircle size={15} />
                        </button>
                        <button className="icon-btn" onClick={() => startCall(c, 'audio')} title="Voice Call">
                          <Phone size={15} />
                        </button>
                        <button className="icon-btn" onClick={() => startCall(c, 'video')} title="Video Call">
                          <Video size={15} />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </aside>
        )}
      </div>

      {/* Mobile Bottom Navigation */}
      <nav className="mobile-bottom-nav">
        <button className={page === 'feed' ? 'active' : ''} onClick={() => setPage('feed')}>
          <Home size={20} />
          <span>Feed</span>
        </button>
        <button className={page === 'vibes' ? 'active' : ''} onClick={() => setPage('vibes')}>
          <Film size={20} />
          <span>Vibes</span>
        </button>
        <button className={page === 'explore' ? 'active' : ''} onClick={() => setPage('explore')}>
          <Compass size={20} />
          <span>Explore</span>
        </button>
        <button className={page === 'messages' ? 'active' : ''} onClick={() => setPage('messages')}>
          <MessageCircle size={20} />
          <span>Chat</span>
        </button>
        <button className={page === 'notifications' ? 'active' : ''} onClick={() => { setPage('notifications'); loadNotifications(); }}>
          <Bell size={20} />
          <span>Alerts</span>
          {unreadNotifs > 0 && <span className="mobile-badge">{unreadNotifs}</span>}
        </button>
        <button className={page === 'settings' ? 'active' : ''} onClick={() => setPage('settings')}>
          <Menu size={20} />
          <span>Menu</span>
        </button>
      </nav>

      <NotesModal
        open={showNotes}
        user={user}
        onClose={() => setShowNotes(false)}
        onOpenMyChat={() => {
          setActiveChatUser({
            id: user.id,
            name: `${user.name} (You)`,
            username: user.username,
            avatar: user.avatar,
            isSelf: true
          });
          setPage('messages');
        }}
      />
      <CallOverlay callState={callState} setCallState={setCallState} />
      <CreateStudioModal
        open={Boolean(studioTab)}
        initialTab={studioTab || 'post'}
        onClose={() => setStudioTab(null)}
        onCreated={() => {
          try { localStorage.removeItem('bondly_post_draft'); } catch {}
          setPage('feed');
        }}
        onGoLive={() => setPage('live')}
      />
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <MainApp />
    </AuthProvider>
  );
}
