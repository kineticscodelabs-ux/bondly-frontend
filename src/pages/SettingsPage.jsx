import React, { useEffect, useState } from 'react';
import { apiRequest, mediaUrl } from '../api';
import {
  fetchMlProfile,
  updateMlPreferences,
  resetMlProfile,
  onMlProfileUpdate
} from '../utils/telemetry';
import { useAuth } from '../context/AuthContext';
import {
  User,
  Bell,
  Lock,
  Star,
  Ban,
  EyeOff,
  MessageSquare,
  Share2,
  Type,
  Globe,
  Sun,
  Moon,
  Monitor,
  ShieldCheck,
  Search,
  LogOut,
  Camera,
  Check,
  BadgeCheck,
  Ticket,
  Copy,
  Brain,
  Database,
  RefreshCw,
  Trash2,
  Download
} from 'lucide-react';

const MENU_GROUPS = [
  {
    heading: 'Your account',
    items: [
      { id: 'security', label: 'Account & 2FA Security', icon: ShieldCheck },
      { id: 'download-data', label: 'Request & Download All Data', icon: Download }
    ]
  },
  {
    heading: 'How you use Bondly',
    items: [
      { id: 'edit-profile', label: 'Edit profile', icon: User },
      { id: 'notifications', label: 'Notifications', icon: Bell }
    ]
  },
  {
    heading: 'Who can see your content',
    items: [
      { id: 'privacy', label: 'Account privacy', icon: Lock },
      { id: 'close-friends', label: 'Close Friends', icon: Star },
      { id: 'blocked', label: 'Blocked', icon: Ban },
      { id: 'story-activity', label: 'Story & activity status', icon: EyeOff }
    ]
  },
  {
    heading: 'How others can interact',
    items: [
      { id: 'comments', label: 'Comments & hidden words', icon: MessageSquare },
      { id: 'sharing', label: 'Sharing & tags', icon: Share2 },
      { id: 'restricted', label: 'Restricted', icon: Type }
    ]
  },
  {
    heading: 'Your app and media',
    items: [
      { id: 'algorithm-dna', label: 'My Algorithm DNA & Mood', icon: Brain },
      { id: 'appearance', label: 'Language & appearance', icon: Globe }
    ]
  },
  {
    heading: 'Owner & Admin',
    items: [
      { id: 'admin-dashboard', label: 'Admin Dashboard', icon: Database }
    ]
  }
];

function ToggleRow({ title, description, checked, onChange }) {
  return (
    <div className="setting-toggle-row">
      <div>
        <strong>{title}</strong>
        {description && <p className="muted">{description}</p>}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        className={`toggle-switch ${checked ? 'on' : ''}`}
        onClick={() => onChange(!checked)}
      >
        <span className="toggle-knob" />
      </button>
    </div>
  );
}

export default function SettingsPage({ themeMode, onThemeChange, onLogout }) {
  const { user, setUser, socket } = useAuth();
  const [section, setSection] = useState('edit-profile');
  const [menuQuery, setMenuQuery] = useState('');
  const [adminSecret, setAdminSecret] = useState(() => sessionStorage.getItem('bondly_admin_secret') || '');
  const [adminStats, setAdminStats] = useState(null);
  const [adminReports, setAdminReports] = useState([]);
  const [adminLoading, setAdminLoading] = useState(false);
  const [adminErr, setAdminErr] = useState('');
  const [exportingData, setExportingData] = useState(false);
  const [exportSummary, setExportSummary] = useState(null);

  const handleExportAllData = async () => {
    setExportingData(true);
    try {
      const data = await apiRequest('/api/settings/export-all-data');
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const dateTag = new Date().toISOString().slice(0, 10);
      a.href = url;
      a.download = `bondly-all-data-${user?.username || 'user'}-${dateTag}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      setExportSummary({
        posts: (data.posts?.active?.length || 0) + (data.posts?.deleted?.length || 0),
        stories: (data.stories?.active?.length || 0) + (data.stories?.deleted?.length || 0),
        messages:
          (data.directMessagesAndMyChat?.allStoredIncludingCleared?.length || 0) +
          (data.directMessagesAndMyChat?.unsentAndDeletedForEveryone?.length || 0),
        deleted: data.deletedArchiveAll?.length || 0
      });
      showToast('Full account archive downloaded!');
    } catch (err) {
      alert(err.message || 'Failed to export data');
    } finally {
      setExportingData(false);
    }
  };

  const loadAdminStats = async (secretOverride) => {
    const key = (secretOverride ?? adminSecret).trim();
    if (!key) {
      setAdminErr('Enter ADMIN_SECRET to unlock dashboard.');
      return;
    }
    setAdminLoading(true);
    setAdminErr('');
    try {
      sessionStorage.setItem('bondly_admin_secret', key);
      const data = await apiRequest('/api/auth/messaging/admin/stats', {
        headers: { 'x-admin-key': key }
      });
      setAdminStats(data);
      const rep = await apiRequest('/api/auth/messaging/admin/reports', {
        headers: { 'x-admin-key': key }
      }).catch(() => ({ reports: [] }));
      setAdminReports(rep.reports || []);
    } catch (err) {
      setAdminStats(null);
      setAdminErr(err.message || 'Invalid admin secret');
    } finally {
      setAdminLoading(false);
    }
  };

  const handleWipeDb = async () => {
    const key = adminSecret.trim();
    if (!key) return;
    if (!window.confirm('Are you sure? This will delete ALL users, posts, stories, and messages permanently!')) return;
    setAdminLoading(true);
    try {
      await apiRequest('/api/auth/messaging/admin/wipe-all', {
        method: 'POST',
        headers: { 'x-admin-key': key }
      });
      showToast('Database wiped clean');
      await loadAdminStats(key);
    } catch (err) {
      setAdminErr(err.message || 'Failed to wipe database');
    } finally {
      setAdminLoading(false);
    }
  };
  const [settings, setSettings] = useState(null);
  const [relations, setRelations] = useState({ closeFriends: [], blocked: [], restricted: [] });
  const [mlProfile, setMlProfile] = useState(null);
  const [toast, setToast] = useState('');

  useEffect(() => {
    fetchMlProfile().then((p) => p && setMlProfile(p)).catch(() => {});
    return onMlProfileUpdate((p) => setMlProfile(p));
  }, []);

  // Edit Profile form
  const [name, setName] = useState(user?.name || '');
  const [username, setUsername] = useState(user?.username || '');
  const [website, setWebsite] = useState(user?.website || '');
  const [bio, setBio] = useState(user?.bio || '');
  const [gender, setGender] = useState(user?.gender || 'Prefer not to say');
  const [location, setLocation] = useState(user?.location || '');
  const [avatarFile, setAvatarFile] = useState(null);
  const [savingProfile, setSavingProfile] = useState(false);

  // 2FA & Password
  const [twoFaEnabled, setTwoFaEnabled] = useState(!!user?.two_fa_enabled);
  const [twoFaChannel, setTwoFaChannel] = useState(user?.two_fa_channel || 'whatsapp');
  const [twoFaTarget, setTwoFaTarget] = useState(
    (user?.two_fa_channel === 'telegram' ? user?.telegram_chat_id : user?.phone) || ''
  );
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');

  // Phase 2B: Verified Human & Golden Passes
  const [goldenPasses, setGoldenPasses] = useState([]);
  const [redeemCode, setRedeemCode] = useState('');
  const [verifyingHuman, setVerifyingHuman] = useState(false);

  useEffect(() => {
    if (section === 'security') {
      apiRequest('/api/phase2/golden-passes')
        .then((d) => setGoldenPasses(d.passes || []))
        .catch(() => {});
    }
  }, [section]);

  const handleVerifyHuman = async () => {
    setVerifyingHuman(true);
    try {
      const data = await apiRequest('/api/phase2/verify-human', {
        method: 'POST',
        body: JSON.stringify({ challenge: 'live-human-check' })
      });
      setUser(data.user);
      showToast('Verified Human badge activated!');
    } catch (err) {
      alert(err.message);
    } finally {
      setVerifyingHuman(false);
    }
  };

  const handleRedeemPass = async (e) => {
    e.preventDefault();
    if (!redeemCode.trim()) return;
    try {
      const d = await apiRequest('/api/phase2/golden-passes/redeem', {
        method: 'POST',
        body: JSON.stringify({ code: redeemCode.trim() })
      });
      setRedeemCode('');
      showToast(d.message || 'Golden Pass redeemed!');
    } catch (err) {
      alert(err.message);
    }
  };

  // Hidden words & user search for relations
  const [hiddenWords, setHiddenWords] = useState('');
  const [peopleSearch, setPeopleSearch] = useState('');
  const [peopleResults, setPeopleResults] = useState([]);

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 2200);
  };

  useEffect(() => {
    apiRequest('/api/settings')
      .then((d) => {
        setSettings(d.settings);
        setHiddenWords(d.settings?.hidden_words || '');
        setRelations(d.relations || { closeFriends: [], blocked: [], restricted: [] });
      })
      .catch(console.error);
  }, []);

  useEffect(() => {
    if (!socket) return;
    const onSettingsUpdated = (next) => {
      setSettings(next);
      onThemeChange?.(next.theme);
    };
    socket.on('settings:updated', onSettingsUpdated);
    return () => socket.off('settings:updated', onSettingsUpdated);
  }, [socket]);

  useEffect(() => {
    const q = peopleSearch.trim();
    if (!q) {
      setPeopleResults([]);
      return;
    }
    const timer = setTimeout(async () => {
      try {
        const d = await apiRequest(`/api/users/search?q=${encodeURIComponent(q)}`);
        setPeopleResults((d.users || []).filter((u) => u.id !== user?.id));
      } catch {}
    }, 220);
    return () => clearTimeout(timer);
  }, [peopleSearch]);

  const updateSetting = async (patch) => {
    try {
      setSettings((prev) => ({ ...prev, ...patch }));
      if (patch.theme) onThemeChange?.(patch.theme);
      const data = await apiRequest('/api/settings', {
        method: 'PUT',
        body: JSON.stringify(patch)
      });
      setSettings(data.settings);
      showToast('Saved');
    } catch (err) {
      alert(err.message);
    }
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const formData = new FormData();
      formData.append('name', name);
      formData.append('username', username);
      formData.append('website', website);
      formData.append('bio', bio.slice(0, 150));
      formData.append('gender', gender);
      formData.append('location', location);
      if (avatarFile) formData.append('avatar', avatarFile);

      const data = await apiRequest('/api/users/profile', {
        method: 'PUT',
        body: formData
      });
      setUser(data.user);
      setAvatarFile(null);
      showToast('Profile updated');
    } catch (err) {
      alert(err.message);
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSave2FA = async (e) => {
    e.preventDefault();
    try {
      const data = await apiRequest('/api/auth/messaging/2fa/toggle', {
        method: 'POST',
        body: JSON.stringify({ enabled: twoFaEnabled, channel: twoFaChannel, target: twoFaTarget })
      });
      setUser(data.user);
      showToast('2FA settings updated');
    } catch (err) {
      alert(err.message);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    try {
      const data = await apiRequest('/api/settings/password', {
        method: 'POST',
        body: JSON.stringify({ currentPassword, newPassword })
      });
      setCurrentPassword('');
      setNewPassword('');
      showToast(data.message || 'Password updated');
    } catch (err) {
      alert(err.message);
    }
  };

  const handleRelation = async (targetId, type, action) => {
    try {
      const data = await apiRequest('/api/settings/relations', {
        method: 'POST',
        body: JSON.stringify({ targetId, type, action })
      });
      setRelations(data.relations);
      showToast('Updated');
    } catch (err) {
      alert(err.message);
    }
  };

  const renderRelationSection = (type, title, desc, list) => (
    <div className="settings-panel-body">
      <h3>{title}</h3>
      <p className="muted">{desc}</p>
      <div className="settings-search-box">
        <Search size={16} />
        <input
          placeholder="Search people to add..."
          value={peopleSearch}
          onChange={(e) => setPeopleSearch(e.target.value)}
        />
      </div>
      {peopleResults.length > 0 && (
        <div className="relation-list">
          {peopleResults.map((u) => {
            const exists = list.some((x) => x.id === u.id);
            return (
              <div key={u.id} className="relation-row">
                <div className="relation-user">
                  <img src={mediaUrl(u.avatar)} alt={u.name} className="avatar-sm" />
                  <div>
                    <strong>{u.name}</strong>
                    <span className="muted">@{u.username}</span>
                  </div>
                </div>
                <button
                  className={exists ? 'btn-secondary btn-sm' : 'btn-primary btn-sm'}
                  onClick={() => handleRelation(u.id, type, exists ? 'remove' : 'add')}
                >
                  {exists ? 'Remove' : 'Add'}
                </button>
              </div>
            );
          })}
        </div>
      )}
      <h4 className="relation-subhead">Current List ({list.length})</h4>
      {list.length === 0 ? (
        <p className="muted">No users added yet.</p>
      ) : (
        <div className="relation-list">
          {list.map((u) => (
            <div key={u.id} className="relation-row">
              <div className="relation-user">
                <img src={mediaUrl(u.avatar)} alt={u.name} className="avatar-sm" />
                <div>
                  <strong>{u.name}</strong>
                  <span className="muted">@{u.username}</span>
                </div>
              </div>
              <button
                className="btn-secondary btn-sm"
                onClick={() => handleRelation(u.id, type, 'remove')}
              >
                Remove
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );

  return (
    <div className="card settings-layout">
      <aside className="settings-sidebar">
        <div className="settings-sidebar-header">
          <h2>Settings</h2>
          <div className="settings-search-box">
            <Search size={15} />
            <input
              placeholder="Search settings..."
              value={menuQuery}
              onChange={(e) => setMenuQuery(e.target.value)}
            />
          </div>
        </div>

        <div className="settings-nav-groups">
          {MENU_GROUPS.map((group) => {
            const items = group.items.filter((it) =>
              it.label.toLowerCase().includes(menuQuery.toLowerCase())
            );
            if (items.length === 0) return null;
            return (
              <div key={group.heading} className="settings-group">
                <span className="settings-group-title">{group.heading}</span>
                {items.map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.id}
                      className={`settings-nav-item ${section === item.id ? 'active' : ''}`}
                      onClick={() => {
                        setSection(item.id);
                        setPeopleSearch('');
                      }}
                    >
                      <Icon size={18} />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </div>
            );
          })}

          <button className="settings-nav-item danger" onClick={onLogout}>
            <LogOut size={18} />
            <span>Log out</span>
          </button>
        </div>
      </aside>

      <section className="settings-content">
        {toast && (
          <div className="settings-toast">
            <Check size={15} /> {toast}
          </div>
        )}

        {section === 'edit-profile' && (
          <form onSubmit={handleSaveProfile} className="settings-panel-body">
            <h3>Edit profile</h3>
            <div className="edit-profile-banner">
              <div className="relation-user">
                <img src={mediaUrl(user?.avatar)} alt={user?.name} className="avatar-lg" />
                <div>
                  <strong>{user?.username}</strong>
                  <span className="muted">{user?.name}</span>
                </div>
              </div>
              <label className="btn-primary btn-sm">
                <Camera size={15} /> {avatarFile ? avatarFile.name : 'Change photo'}
                <input
                  type="file"
                  accept="image/*"
                  hidden
                  onChange={(e) => setAvatarFile(e.target.files?.[0] || null)}
                />
              </label>
            </div>

            <div className="form-group">
              <label>Full Name</label>
              <input value={name} onChange={(e) => setName(e.target.value)} required />
            </div>

            <div className="form-group">
              <label>Username</label>
              <input
                value={username}
                onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ''))}
                placeholder="username"
                required
              />
            </div>

            <div className="form-group">
              <label>Website</label>
              <input
                value={website}
                onChange={(e) => setWebsite(e.target.value)}
                placeholder="https://yourwebsite.com"
              />
            </div>

            <div className="form-group">
              <div className="label-row">
                <label>Bio</label>
                <span className="muted">{bio.length} / 150</span>
              </div>
              <textarea
                rows={3}
                maxLength={150}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder="Tell people about yourself..."
              />
            </div>

            <div className="form-group">
              <label>Gender</label>
              <select
                className="select-input"
                value={gender}
                onChange={(e) => setGender(e.target.value)}
              >
                <option value="Male">Male</option>
                <option value="Female">Female</option>
                <option value="Custom">Custom</option>
                <option value="Prefer not to say">Prefer not to say</option>
              </select>
            </div>

            <div className="form-group">
              <label>Location</label>
              <input
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="City, Country"
              />
            </div>

            <button type="submit" className="btn-primary" disabled={savingProfile}>
              {savingProfile ? 'Saving...' : 'Submit'}
            </button>
          </form>
        )}

        {section === 'notifications' && settings && (
          <div className="settings-panel-body">
            <h3>Notifications</h3>
            <p className="muted">Control which real-time alerts you receive.</p>
            <ToggleRow
              title="Quiet Mode (Focus Hours)"
              description="Pause notifications and show Focus Mode status"
              checked={!!settings.quiet_mode}
              onChange={(v) => updateSetting({ quiet_mode: v })}
            />
            <ToggleRow
              title="Likes & Reactions"
              description="Notify when someone reacts to your post or story"
              checked={settings.notif_likes}
              onChange={(v) => updateSetting({ notif_likes: v })}
            />
            <ToggleRow
              title="Comments & Replies"
              description="Notify when someone comments or replies to you"
              checked={settings.notif_comments}
              onChange={(v) => updateSetting({ notif_comments: v })}
            />
            <ToggleRow
              title="New Followers"
              description="Notify when someone starts following you"
              checked={settings.notif_follows}
              onChange={(v) => updateSetting({ notif_follows: v })}
            />
            <ToggleRow
              title="Direct Messages"
              description="Notify when you receive a new chat message"
              checked={settings.notif_messages}
              onChange={(v) => updateSetting({ notif_messages: v })}
            />
          </div>
        )}

        {section === 'privacy' && settings && (
          <div className="settings-panel-body">
            <h3>Account privacy</h3>
            <ToggleRow
              title="Private account"
              description="Only approved followers can see your private updates."
              checked={settings.is_private}
              onChange={(v) => updateSetting({ is_private: v })}
            />
          </div>
        )}

        {section === 'close-friends' &&
          renderRelationSection(
            'close_friend',
            'Close Friends',
            'Share special moments with your inner circle.',
            relations.closeFriends
          )}

        {section === 'blocked' &&
          renderRelationSection(
            'blocked',
            'Blocked accounts',
            'Blocked users cannot see your posts in their feed or message you.',
            relations.blocked
          )}

        {section === 'restricted' &&
          renderRelationSection(
            'restricted',
            'Restricted accounts',
            'Limit unwanted interactions without blocking someone.',
            relations.restricted
          )}

        {section === 'story-activity' && settings && (
          <div className="settings-panel-body">
            <h3>Story &amp; activity status</h3>
            <ToggleRow
              title="Show activity status"
              description="Allow accounts you follow to see when you are online."
              checked={settings.show_activity_status}
              onChange={(v) => updateSetting({ show_activity_status: v })}
            />
            <ToggleRow
              title="Allow story replies"
              description="Let viewers send replies to your stories."
              checked={settings.allow_story_replies}
              onChange={(v) => updateSetting({ allow_story_replies: v })}
            />
            <div style={{ marginTop: 18 }}>
              {renderRelationSection(
                'hide_story',
                'Hide my story from',
                'Selected people will not see any of your stories.',
                relations.hideStory || []
              )}
            </div>
          </div>
        )}

        {section === 'comments' && settings && (
          <div className="settings-panel-body">
            <h3>Comments &amp; hidden words</h3>
            <div className="form-group">
              <label>Who can comment on your posts</label>
              <select
                className="select-input"
                value={settings.comment_audience}
                onChange={(e) => updateSetting({ comment_audience: e.target.value })}
              >
                <option value="everyone">Everyone</option>
                <option value="followers">People who follow you</option>
                <option value="none">No one</option>
              </select>
            </div>
            <div className="form-group">
              <label>Hidden words (comma-separated)</label>
              <textarea
                rows={3}
                value={hiddenWords}
                onChange={(e) => setHiddenWords(e.target.value)}
                placeholder="spam, abuse, badword"
              />
            </div>
            <button
              className="btn-primary btn-sm"
              onClick={() => updateSetting({ hidden_words: hiddenWords })}
            >
              Save Hidden Words
            </button>
          </div>
        )}

        {section === 'sharing' && settings && (
          <div className="settings-panel-body">
            <h3>Sharing &amp; tags</h3>
            <ToggleRow
              title="Allow sharing posts"
              description="Let others re-share your posts to their feed."
              checked={settings.allow_sharing}
              onChange={(v) => updateSetting({ allow_sharing: v })}
            />
            <ToggleRow
              title="Allow tags & mentions"
              description="Let people @mention you in posts and comments."
              checked={settings.allow_tags}
              onChange={(v) => updateSetting({ allow_tags: v })}
            />
          </div>
        )}

        {section === 'security' && (
          <div className="settings-panel-body">
            <h3>Account &amp; 2FA Security</h3>

            <div className="baileys-card">
              <div className="baileys-header">
                <div>
                  <strong>
                    Anti-Catfish — Verified Human{' '}
                    {user?.verified_human && <BadgeCheck size={16} className="verified-human-icon" />}
                  </strong>
                  <p className="muted">
                    {user?.verified_human
                      ? 'Your profile has the Verified Human badge.'
                      : 'Complete live human verification to earn the Verified Human badge.'}
                  </p>
                </div>
                {!user?.verified_human && (
                  <button
                    type="button"
                    className="btn-primary btn-sm"
                    onClick={handleVerifyHuman}
                    disabled={verifyingHuman}
                  >
                    {verifyingHuman ? 'Verifying...' : 'Verify Human'}
                  </button>
                )}
              </div>
            </div>

            <div className="baileys-card">
              <strong><Ticket size={15} /> Invite-Only Golden Passes</strong>
              <p className="muted">Share a Golden Pass so real friends join your Inner Circle directly.</p>
              <div className="golden-pass-grid">
                {goldenPasses.map((gp) => (
                  <button
                    key={gp.code}
                    type="button"
                    className={`golden-pass-chip ${gp.used_by ? 'used' : ''}`}
                    disabled={!!gp.used_by}
                    onClick={() => {
                      navigator.clipboard?.writeText(gp.code);
                      showToast(`Copied ${gp.code}`);
                    }}
                  >
                    <span>{gp.code}</span>
                    {!gp.used_by ? <Copy size={12} /> : <span>Used</span>}
                  </button>
                ))}
              </div>
              <form onSubmit={handleRedeemPass} className="otp-input-row">
                <input
                  placeholder="Have a Golden Pass? Enter code (e.g. BOND-XXXXXX)"
                  value={redeemCode}
                  onChange={(e) => setRedeemCode(e.target.value)}
                />
                <button type="submit" className="btn-secondary btn-sm">Redeem</button>
              </form>
            </div>

            <form onSubmit={handleSave2FA} className="settings-subform">
              <div className="channel-pills">
                <button
                  type="button"
                  className={twoFaChannel === 'whatsapp' ? 'active' : ''}
                  onClick={() => setTwoFaChannel('whatsapp')}
                >
                  WhatsApp 2FA
                </button>
                <button
                  type="button"
                  className={twoFaChannel === 'telegram' ? 'active' : ''}
                  onClick={() => setTwoFaChannel('telegram')}
                >
                  Telegram 2FA
                </button>
              </div>
              <div className="form-group">
                <label>{twoFaChannel === 'whatsapp' ? 'WhatsApp Number' : 'Telegram Chat ID'}</label>
                <input
                  value={twoFaTarget}
                  onChange={(e) => setTwoFaTarget(e.target.value)}
                  placeholder={twoFaChannel === 'whatsapp' ? '+919876543210' : '123456789'}
                />
              </div>
              <ToggleRow
                title="Enable 2FA"
                description={`Require ${twoFaChannel} OTP on password login`}
                checked={twoFaEnabled}
                onChange={setTwoFaEnabled}
              />
              <button type="submit" className="btn-primary btn-sm">
                Save 2FA Settings
              </button>
            </form>

            <hr className="settings-divider" />

            <form onSubmit={handleChangePassword} className="settings-subform">
              <h4>Change Password</h4>
              <div className="form-group">
                <label>Current Password</label>
                <input
                  type="password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  required
                />
              </div>
              <div className="form-group">
                <label>New Password</label>
                <input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  required
                />
              </div>
              <button type="submit" className="btn-secondary btn-sm">
                Update Password
              </button>
            </form>
          </div>
        )}

        {section === 'appearance' && settings && (
          <div className="settings-panel-body">
            <h3>Switch appearance &amp; language</h3>
            <p className="muted">Choose Light, Dark, or match your device System Default automatically.</p>
            <div className="appearance-grid">
              {[
                { id: 'light', label: 'Light', icon: Sun },
                { id: 'dark', label: 'Dark', icon: Moon },
                { id: 'system', label: 'System Default', icon: Monitor }
              ].map((opt) => {
                const Icon = opt.icon;
                const active = (themeMode || settings.theme) === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    className={`appearance-option ${active ? 'active' : ''}`}
                    onClick={() => updateSetting({ theme: opt.id })}
                  >
                    <Icon size={20} />
                    <span>{opt.label}</span>
                  </button>
                );
              })}
            </div>
            <div className="form-group">
              <label>Language</label>
              <select
                className="select-input"
                value={settings.language}
                onChange={(e) => updateSetting({ language: e.target.value })}
              >
                <option value="English">English</option>
                <option value="Hindi">Hindi</option>
                <option value="Hinglish">Hinglish</option>
              </select>
            </div>

            <hr className="settings-divider" />
            <h4>Custom Feed Algorithm (User-Controlled)</h4>
            <p className="muted">Use &quot;Custom Mix&quot; in Home Feed to sort by your weights.</p>
            <div className="slider-row">
              <label>Close Friends Weight: {settings.feed_weights?.closeFriends ?? 50}%</label>
              <input
                type="range"
                min="0"
                max="100"
                value={settings.feed_weights?.closeFriends ?? 50}
                onChange={(e) =>
                  updateSetting({
                    feed_weights: { ...(settings.feed_weights || {}), closeFriends: Number(e.target.value) }
                  })
                }
              />
            </div>
            <div className="slider-row">
              <label>Following Weight: {settings.feed_weights?.following ?? 30}%</label>
              <input
                type="range"
                min="0"
                max="100"
                value={settings.feed_weights?.following ?? 30}
                onChange={(e) =>
                  updateSetting({
                    feed_weights: { ...(settings.feed_weights || {}), following: Number(e.target.value) }
                  })
                }
              />
            </div>
            <div className="slider-row">
              <label>Explore Weight: {settings.feed_weights?.explore ?? 20}%</label>
              <input
                type="range"
                min="0"
                max="100"
                value={settings.feed_weights?.explore ?? 20}
                onChange={(e) =>
                  updateSetting({
                    feed_weights: { ...(settings.feed_weights || {}), explore: Number(e.target.value) }
                  })
                }
              />
            </div>
            <button
              type="button"
              className="btn-secondary btn-sm"
              onClick={async () => {
                const d = await apiRequest('/api/phase3/algorithm/reset', { method: 'POST' });
                setSettings((prev) => ({ ...prev, feed_weights: d.feed_weights }));
                showToast('Feed algorithm reset to defaults');
              }}
            >
              Reset Feed Algorithm
            </button>
          </div>
        )}

        {section === 'algorithm-dna' && (
          <div className="settings-panel-body">
            <h3>My Algorithm DNA &amp; Dopamine Controls</h3>
            <p className="muted">
              Real-time view of what Bondly&apos;s self-learning engine has inferred from your dwell time, skips, searches, and reactions.
            </p>

            {mlProfile ? (
              <>
                <div className="analytics-kpi-grid" style={{ marginTop: '12px' }}>
                  <div className="kpi-card">
                    <strong style={{ textTransform: 'capitalize' }}>{mlProfile.effectiveMood}</strong>
                    <span>Current Mood ({mlProfile.activeMood === 'auto' ? 'Auto-Inferred' : 'Manual'})</span>
                  </div>
                  <div className="kpi-card">
                    <strong>{(mlProfile.avgDwellMs / 1000).toFixed(1)}s</strong>
                    <span>Avg Dwell Time</span>
                  </div>
                  <div className="kpi-card">
                    <strong>{Math.round((mlProfile.skipRate || 0) * 100)}%</strong>
                    <span>Quick-Skip Rate</span>
                  </div>
                  <div className="kpi-card">
                    <strong>{mlProfile.totalSignals}</strong>
                    <span>Learned Signals</span>
                  </div>
                  <div className="kpi-card">
                    <strong>{mlProfile.rlHabitScore ?? 50}%</strong>
                    <span>RL Habit Stability</span>
                  </div>
                  <div className="kpi-card">
                    <strong>{mlProfile.frustrationScore ?? 0} / {mlProfile.frustrationThreshold ?? 0.72}</strong>
                    <span>Frustration / Limit</span>
                  </div>
                  <div className="kpi-card">
                    <strong style={{ textTransform: 'uppercase', fontSize: '0.85rem' }}>{mlProfile.abVariant || 'control'}</strong>
                    <span>A/B Experiment Cohort</span>
                  </div>
                </div>

                <div style={{ marginTop: '16px' }}>
                  <h4>Top Learned Interests &amp; Live Session Vector</h4>
                  {mlProfile.topTopics?.length > 0 ? (
                    <div className="ml-dna-topics">
                      {mlProfile.topTopics.map((t) => (
                        <span key={t.topic} className="ml-dna-chip">
                          #{t.topic} · {t.weight}
                        </span>
                      ))}
                      {(mlProfile.sessionTopics || []).map((t) => (
                        <span key={`sess-${t.topic}`} className="ml-dna-chip" style={{ opacity: 0.85 }}>
                          ⚡ Session: #{t.topic}
                        </span>
                      ))}
                    </div>
                  ) : (
                    <p className="muted">Scroll, watch Vibes, or react to posts — Bondly will learn your tastes automatically.</p>
                  )}
                </div>

                {mlProfile.lookalikeTopics?.length > 0 && (
                  <div style={{ marginTop: '14px' }}>
                    <h4>Lookalike Cohort Predictions</h4>
                    <p className="muted">Topics trending among users with a similar behavior vector:</p>
                    <div className="ml-dna-topics">
                      {mlProfile.lookalikeTopics.map((t) => (
                        <span key={`lk-${t.topic}`} className="ml-dna-chip">
                          🔮 #{t.topic} ({t.score})
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                <hr className="settings-divider" />
                <h4>Self-Optimizing SGD Action Weights (Model v{mlProfile.modelVersion || 1})</h4>
                <p className="muted">
                  Auto-tuned via online gradient descent on your {mlProfile.embeddingDims || 64}-dim semantic vector &amp; behavior signals:
                </p>
                {mlProfile.actionWeights && (
                  <div className="ml-dna-topics" style={{ marginBottom: '12px' }}>
                    <span className="ml-dna-chip">Watch: {mlProfile.actionWeights.wWatch}</span>
                    <span className="ml-dna-chip">DM Share: {mlProfile.actionWeights.wDmShare}</span>
                    <span className="ml-dna-chip">Comment: {mlProfile.actionWeights.wComment}</span>
                    <span className="ml-dna-chip">Like: {mlProfile.actionWeights.wLike}</span>
                    <span className="ml-dna-chip">Skip Penalty: -{mlProfile.actionWeights.wSkip}</span>
                  </div>
                )}
                <button
                  type="button"
                  className="btn-primary btn-sm"
                  style={{ marginBottom: '12px' }}
                  onClick={async () => {
                    const res = await apiRequest('/api/ml/train', { method: 'POST' });
                    if (res?.profile) setMlProfile(res.profile);
                    showToast(`SGD retrained -> Model v${res?.modelVersion || ''}`);
                  }}
                >
                  Run SGD Model Retrain
                </button>

                <hr className="settings-divider" />
                <h4>Dopamine Pacing Mode</h4>
                <p className="muted">Control how the feed balances high-energy discovery vs calm mindful content.</p>
                <div className="theme-picker-row">
                  {[
                    { id: 'balanced', label: '🛡️ Balanced (Healthy Guard)' },
                    { id: 'high_energy', label: '⚡ High Energy (Dopamine)' },
                    { id: 'calm_focus', label: '🌙 Calm & Focus' }
                  ].map((mode) => (
                    <button
                      key={mode.id}
                      type="button"
                      className={`theme-pill ${mlProfile.dopamineMode === mode.id ? 'active' : ''}`}
                      onClick={async () => {
                        const updated = await updateMlPreferences({ dopamineMode: mode.id });
                        if (updated) setMlProfile(updated);
                        showToast('Dopamine pacing updated');
                      }}
                    >
                      {mode.label}
                    </button>
                  ))}
                </div>

                <ToggleRow
                  title="Real-Time ML Personalization"
                  description="Allow Bondly to learn from dwell time, watch completion, and interactions."
                  checked={mlProfile.personalizationEnabled}
                  onChange={async (v) => {
                    const updated = await updateMlPreferences({ personalizationEnabled: v });
                    if (updated) setMlProfile(updated);
                    showToast(v ? 'Personalization enabled' : 'Personalization paused');
                  }}
                />

                <button
                  type="button"
                  className="btn-secondary btn-sm"
                  onClick={async () => {
                    const updated = await resetMlProfile();
                    if (updated) setMlProfile(updated);
                    showToast('Algorithm DNA reset');
                  }}
                >
                  Reset Learned Algorithm DNA
                </button>
              </>
            ) : (
              <p className="muted">Loading your Algorithm DNA...</p>
            )}
          </div>
        )}

        {section === 'download-data' && (
          <div className="settings-panel-body">
            <h3>Request & Download All Data</h3>
            <p className="muted">
              Download your complete Bondly history from day one to now — including your profile, posts, comments, stories,
              direct messages, My Chat / notes, group messages, connections, reactions, notifications, and even deleted or unsent items.
            </p>
            <div style={{ marginTop: 14, display: 'flex', flexDirection: 'column', gap: 12, alignItems: 'flex-start' }}>
              <button
                type="button"
                className="btn-primary"
                disabled={exportingData}
                onClick={handleExportAllData}
              >
                <Download size={16} /> {exportingData ? 'Preparing Full Archive...' : 'Download All My Data (JSON)'}
              </button>
              {exportSummary && (
                <div className="card" style={{ padding: 12, fontSize: 13 }}>
                  <strong>Archive Downloaded:</strong> {exportSummary.posts} posts, {exportSummary.stories} stories,{' '}
                  {exportSummary.messages} DMs, and {exportSummary.deleted} deleted/archived items included.
                </div>
              )}
            </div>
          </div>
        )}

        {section === 'admin-dashboard' && (
          <div className="settings-panel-body">
            <h3>Owner Admin Dashboard</h3>
            <p className="muted">
              Enter your backend <code>ADMIN_SECRET</code> to inspect live platform stats, WhatsApp gateway health, and recent signups.
            </p>
            <div style={{ display: 'flex', gap: 8, marginBottom: 14 }}>
              <input
                type="password"
                placeholder="Enter ADMIN_SECRET..."
                value={adminSecret}
                onChange={(e) => setAdminSecret(e.target.value)}
                style={{ flex: 1 }}
              />
              <button
                type="button"
                className="btn-primary btn-sm"
                disabled={adminLoading}
                onClick={() => loadAdminStats()}
              >
                <RefreshCw size={14} /> {adminLoading ? 'Loading...' : 'Load Stats'}
              </button>
            </div>

            {adminErr && <p style={{ color: '#ef4444', marginBottom: 12 }}>{adminErr}</p>}

            {adminStats && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))', gap: 10 }}>
                  <div className="card" style={{ padding: 12, textAlign: 'center' }}>
                    <strong>{adminStats.usersCount}</strong>
                    <div className="muted" style={{ fontSize: 12 }}>Users</div>
                  </div>
                  <div className="card" style={{ padding: 12, textAlign: 'center' }}>
                    <strong>{adminStats.postsCount}</strong>
                    <div className="muted" style={{ fontSize: 12 }}>Posts</div>
                  </div>
                  <div className="card" style={{ padding: 12, textAlign: 'center' }}>
                    <strong>{adminStats.storiesCount}</strong>
                    <div className="muted" style={{ fontSize: 12 }}>Stories</div>
                  </div>
                  <div className="card" style={{ padding: 12, textAlign: 'center' }}>
                    <strong>{adminStats.messagesCount}</strong>
                    <div className="muted" style={{ fontSize: 12 }}>Messages</div>
                  </div>
                  <div className="card" style={{ padding: 12, textAlign: 'center' }}>
                    <strong>{adminStats.notificationsCount}</strong>
                    <div className="muted" style={{ fontSize: 12 }}>Notifications</div>
                  </div>
                </div>

                {adminStats.whatsapp && (
                  <div className="card" style={{ padding: 12 }}>
                    <strong>WhatsApp Gateway: </strong>
                    <span style={{ color: adminStats.whatsapp.connected ? '#22c55e' : '#ef4444', fontWeight: 600 }}>
                      {adminStats.whatsapp.connected ? 'CONNECTED' : (adminStats.whatsapp.status || 'DISCONNECTED')}
                    </span>
                    {adminStats.whatsapp.lastError && (
                      <p className="muted" style={{ fontSize: 12, marginTop: 4 }}>{adminStats.whatsapp.lastError}</p>
                    )}
                  </div>
                )}

                {Array.isArray(adminStats.recentUsers) && adminStats.recentUsers.length > 0 && (
                  <div className="card" style={{ padding: 12 }}>
                    <strong style={{ display: 'block', marginBottom: 8 }}>Recent Signups</strong>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                      {adminStats.recentUsers.map((u) => (
                        <div key={u.id} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}>
                          <span>{u.name} (@{u.username})</span>
                          <span className="muted">{u.phone || 'no phone'}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div>
                  <button
                    type="button"
                    className="btn-secondary btn-sm"
                    style={{ color: '#ef4444', borderColor: '#ef4444' }}
                    disabled={adminLoading}
                    onClick={handleWipeDb}
                  >
                    <Trash2 size={14} /> Wipe All DB Data
                  </button>
                </div>

                <div className="card" style={{ padding: 12 }}>
                  <strong style={{ display: 'block', marginBottom: 8 }}>
                    Moderation Queue ({adminReports.filter((r) => r.status === 'open').length} open)
                  </strong>
                  {adminReports.length === 0 ? (
                    <p className="muted" style={{ fontSize: 13 }}>No reports submitted yet.</p>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                      {adminReports.map((rep) => (
                        <div key={rep.id} style={{ borderTop: '1px solid var(--border)', paddingTop: 8, fontSize: 13 }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                            <span>
                              <strong>@{rep.reporter_username || 'user'}</strong> reported{' '}
                              <strong>@{rep.post_author_username || 'post'}</strong>
                            </span>
                            <span className="muted">{rep.status}</span>
                          </div>
                          <div className="muted" style={{ marginBottom: 6 }}>
                            Reason: {rep.reason} {rep.post_content ? `· "${rep.post_content.slice(0, 80)}"` : ''}
                          </div>
                          {rep.status === 'open' && (
                            <div style={{ display: 'flex', gap: 8 }}>
                              <button
                                type="button"
                                className="btn-secondary btn-sm"
                                onClick={async () => {
                                  await apiRequest(`/api/auth/messaging/admin/reports/${rep.id}/resolve`, {
                                    method: 'POST',
                                    headers: { 'x-admin-key': adminSecret.trim() },
                                    body: JSON.stringify({ action: 'dismiss' })
                                  });
                                  loadAdminStats();
                                }}
                              >
                                Dismiss
                              </button>
                              <button
                                type="button"
                                className="btn-secondary btn-sm"
                                style={{ color: '#ef4444', borderColor: '#ef4444' }}
                                onClick={async () => {
                                  await apiRequest(`/api/auth/messaging/admin/reports/${rep.id}/resolve`, {
                                    method: 'POST',
                                    headers: { 'x-admin-key': adminSecret.trim() },
                                    body: JSON.stringify({ action: 'delete_post' })
                                  });
                                  loadAdminStats();
                                }}
                              >
                                Delete Post
                              </button>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
