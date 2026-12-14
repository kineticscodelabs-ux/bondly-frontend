import React, { useEffect, useState } from 'react';
import { apiRequest, formatTimeAgo, mediaUrl } from '../api';
import { Bell, CheckCheck, RefreshCw, UserPlus } from 'lucide-react';

export default function NotificationsPage({ notifications, onMarkRead, onMarkAllRead, onRefresh, onOpenProfile }) {
  const [followRequests, setFollowRequests] = useState([]);

  const loadFollowRequests = async () => {
    try {
      const d = await apiRequest('/api/users/follow-requests');
      setFollowRequests(d.requests || []);
    } catch {}
  };

  useEffect(() => {
    loadFollowRequests();
  }, [notifications.length]);

  const handleRespondRequest = async (requesterId, action) => {
    try {
      await apiRequest(`/api/users/follow-requests/${requesterId}/respond`, {
        method: 'POST',
        body: JSON.stringify({ action })
      });
      setFollowRequests((prev) => prev.filter((r) => r.id !== requesterId));
      onRefresh?.();
    } catch (err) {
      alert(err.message || 'Failed to respond');
    }
  };
  return (
    <div className="card notifications-page">
      <div className="notifications-header">
        <h3>
          <Bell size={19} /> Notifications
        </h3>
        <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
          {onRefresh && (
            <button type="button" className="btn-ghost btn-sm" onClick={() => { onRefresh(); loadFollowRequests(); }} title="Refresh notifications">
              <RefreshCw size={15} />
            </button>
          )}
          {notifications.some((n) => !n.is_read) && (
            <button className="btn-ghost btn-sm" onClick={onMarkAllRead}>
              <CheckCheck size={16} /> Mark all read
            </button>
          )}
        </div>
      </div>

      {followRequests.length > 0 && (
        <div className="card" style={{ marginBottom: 12, padding: 12 }}>
          <strong style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 8, fontSize: 14 }}>
            <UserPlus size={15} /> Follow Requests ({followRequests.length})
          </strong>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {followRequests.map((reqUser) => (
              <div key={reqUser.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                <div
                  style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}
                  onClick={() => onOpenProfile?.(reqUser.id)}
                >
                  <img src={mediaUrl(reqUser.avatar)} alt={reqUser.name} className="avatar-sm" />
                  <div>
                    <strong style={{ fontSize: 13 }}>{reqUser.name}</strong>
                    <div className="muted" style={{ fontSize: 11 }}>@{reqUser.username}</div>
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 6 }}>
                  <button
                    type="button"
                    className="btn-primary btn-xs"
                    onClick={() => handleRespondRequest(reqUser.id, 'accept')}
                  >
                    Accept
                  </button>
                  <button
                    type="button"
                    className="btn-secondary btn-xs"
                    onClick={() => handleRespondRequest(reqUser.id, 'reject')}
                  >
                    Reject
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {notifications.length === 0 ? (
        <div className="empty-state">You're all caught up! No notifications yet.</div>
      ) : (
        <div className="notifications-list">
          {notifications.map((n) => (
            <div
              key={n.id}
              className={`notification-item ${n.is_read ? '' : 'unread'}`}
              onClick={() => {
                onMarkRead(n.id);
                if (n.actor?.id) onOpenProfile(n.actor.id);
              }}
            >
              <img src={mediaUrl(n.actor?.avatar)} alt={n.actor?.name} className="avatar-md" />
              <div className="notification-content">
                <p>{n.message}</p>
                <span>
                  {formatTimeAgo(n.created_at)}
                  {n.priorityReason && (
                    <span className={`ml-notif-tier tier-${n.priorityTier || 'normal'}`}>
                      {' '}· {n.priorityTier === 'high' ? '🔥 ' : ''}{n.priorityReason}
                    </span>
                  )}
                </span>
              </div>
              {!n.is_read && <span className="unread-dot" />}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
