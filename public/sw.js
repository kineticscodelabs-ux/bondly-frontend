const CACHE_NAME = 'bondly-pwa-v1';

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(['/', '/index.html', '/icon.png', '/logo.png']).catch(() => {}))
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET' || event.request.url.includes('/api/')) return;
  event.respondWith(
    fetch(event.request).catch(() => caches.match(event.request))
  );
});

self.addEventListener('push', (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { body: event.data?.text() || 'New Bondly notification' };
  }

  if (data.type === 'incoming_call') {
    const label = data.callType === 'video' ? 'Video' : 'Voice';
    event.waitUntil(
      self.registration.showNotification(`Incoming ${label} Call`, {
        body: `${data.callerName || 'Someone'} is calling you on Bondly`,
        icon: '/icon.png',
        badge: '/icon.png',
        tag: `bondly-call-${data.callerId || 'incoming'}`,
        renotify: true,
        requireInteraction: true,
        vibrate: [300, 150, 300, 150, 300],
        data: {
          url: `/?callFrom=${encodeURIComponent(data.callerId || '')}&autoAnswer=1`
        },
        actions: [
          { action: 'answer', title: 'Answer' },
          { action: 'decline', title: 'Dismiss' }
        ]
      })
    );
    return;
  }

  event.waitUntil(
    self.registration.showNotification(data.title || 'Bondly', {
      body: data.body || 'You have a new update',
      icon: '/icon.png',
      badge: '/icon.png',
      data: { url: data.url || '/' }
    })
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  if (event.action === 'decline') return;

  const targetUrl = event.notification.data?.url || '/';
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientsList) => {
      for (const client of clientsList) {
        if ('focus' in client) {
          client.focus();
          client.navigate?.(targetUrl).catch(() => {});
          return;
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
    })
  );
});
