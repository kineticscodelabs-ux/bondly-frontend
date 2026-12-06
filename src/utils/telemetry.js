import { API_BASE, apiRequest, getToken } from '../api';

const queue = [];
const listeners = new Set();
let flushTimer = null;
let lastScrollY = typeof window !== 'undefined' ? window.scrollY : 0;
let lastScrollTime = Date.now();
let currentScrollVelocity = 0;

if (typeof window !== 'undefined') {
  window.addEventListener(
    'scroll',
    () => {
      const now = Date.now();
      const dy = Math.abs(window.scrollY - lastScrollY);
      const dt = Math.max(16, now - lastScrollTime);
      const instantVel = Math.min(8000, Math.round((dy / dt) * 1000));
      currentScrollVelocity = Math.round(currentScrollVelocity * 0.6 + instantVel * 0.4);
      lastScrollY = window.scrollY;
      lastScrollTime = now;
    },
    { passive: true }
  );

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      flushTelemetry(true);
    }
  });
}

export function getCurrentScrollVelocity() {
  if (Date.now() - lastScrollTime > 1500) return 0;
  return currentScrollVelocity;
}

export function getDeviceContext() {
  if (typeof navigator === 'undefined') return { networkType: 'wifi', deviceType: 'desktop', saveData: false, hour: 12 };
  const conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
  const eff = conn?.effectiveType || '4g';
  const saveData = Boolean(conn?.saveData);
  const networkType = eff === '4g' || !conn?.effectiveType ? 'wifi' : eff;
  const deviceType = typeof window !== 'undefined' && window.innerWidth < 768 ? 'mobile' : 'desktop';
  return { networkType, deviceType, saveData, hour: new Date().getHours() };
}

export function onMlProfileUpdate(cb) {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

export function notifyMlProfile(profile) {
  if (!profile) return;
  listeners.forEach((cb) => {
    try {
      cb(profile);
    } catch {}
  });
}

export function trackEvent(evt) {
  if (!getToken()) return;
  const ctx = getDeviceContext();
  queue.push({
    ...evt,
    scroll_velocity: evt.scroll_velocity ?? getCurrentScrollVelocity(),
    metadata: { ...(evt.metadata || {}), networkType: ctx.networkType, deviceType: ctx.deviceType },
    ts: Date.now()
  });

  const flushIntervalMs = ctx.saveData || ctx.networkType === '3g' || ctx.networkType === '2g' ? 20000 : 4500;
  if (queue.length >= 8) {
    flushTelemetry();
  } else if (!flushTimer) {
    flushTimer = setTimeout(() => flushTelemetry(), flushIntervalMs);
  }
}

export async function flushTelemetry(keepalive = false) {
  if (flushTimer) {
    clearTimeout(flushTimer);
    flushTimer = null;
  }
  if (queue.length === 0 || !getToken()) return;

  const batch = queue.splice(0, 30);
  try {
    if (keepalive) {
      fetch(`${API_BASE}/api/ml/telemetry`, {
        method: 'POST',
        keepalive: true,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${getToken()}`
        },
        body: JSON.stringify({ events: batch })
      }).catch(() => {});
      return;
    }
    const res = await apiRequest('/api/ml/telemetry', {
      method: 'POST',
      body: JSON.stringify({ events: batch })
    });
    if (res?.profile) notifyMlProfile(res.profile);
  } catch {
    // Silent fail for telemetry
  }
}

export async function fetchMlProfile() {
  const data = await apiRequest('/api/ml/profile');
  if (data?.profile) notifyMlProfile(data.profile);
  return data?.profile;
}

export async function updateMlPreferences(prefs) {
  const data = await apiRequest('/api/ml/preferences', {
    method: 'PUT',
    body: JSON.stringify(prefs)
  });
  if (data?.profile) notifyMlProfile(data.profile);
  return data?.profile;
}

export async function sendMlFeedback({ postId, action, topic }) {
  const data = await apiRequest('/api/ml/feedback', {
    method: 'POST',
    body: JSON.stringify({ postId, action, topic })
  });
  if (data?.profile) notifyMlProfile(data.profile);
  return data?.profile;
}

export async function resetMlProfile() {
  const data = await apiRequest('/api/ml/reset', { method: 'POST' });
  if (data?.profile) notifyMlProfile(data.profile);
  return data?.profile;
}
