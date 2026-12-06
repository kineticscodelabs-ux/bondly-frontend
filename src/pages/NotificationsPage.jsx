import React from 'react';
import { formatTimeAgo } from '../api';
import { Bell, CheckCheck } from 'lucide-react';

export default function NotificationsPage({ notifications, onMarkRead, onMarkAllRead, onOpenProfile }) {
  return (
    <div className="card notifications-page">
      <div className="notifications-header">
        <h3>
          <Bell size={19} /> Notifications
        </h3>
        {notifications.some((n) => !n.is_read) && (
          <button className="btn-ghost btn-sm" onClick={onMarkAllRead}>
            <CheckCheck size={16} /> Mark all read
          </button>
        )}
      </div>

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
              <img src={n.actor?.avatar} alt={n.actor?.name} className="avatar-md" />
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
