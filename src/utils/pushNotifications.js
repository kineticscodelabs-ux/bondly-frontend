import { apiRequest } from '../api';

function urlBase64ToUint8Array(base64String) {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export async function registerPushNotifications(promptUser = false) {
  if (
    typeof window === 'undefined' ||
    !('serviceWorker' in navigator) ||
    !('PushManager' in window) ||
    !('Notification' in window)
  ) {
    return { supported: false, permission: 'unsupported' };
  }

  let permission = Notification.permission;
  if (permission === 'default' && promptUser) {
    permission = await Notification.requestPermission();
  }
  if (permission !== 'granted') {
    return { supported: true, permission };
  }

  try {
    const reg = await navigator.serviceWorker.ready;
    const { publicKey } = await apiRequest('/api/push/vapid-public-key');
    if (!publicKey) return { supported: true, permission, subscribed: false };

    let sub = await reg.pushManager.getSubscription();
    if (!sub) {
      sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(publicKey)
      });
    }

    await apiRequest('/api/push/subscribe', {
      method: 'POST',
      body: JSON.stringify(sub.toJSON())
    });
    return { supported: true, permission, subscribed: true };
  } catch (err) {
    return { supported: true, permission, subscribed: false, error: err.message };
  }
}
