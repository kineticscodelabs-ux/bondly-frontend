let ringAudio = null;
let notifAudio = null;
let msgAudio = null;
let audioCtx = null;
let unlocked = false;

function getAudioContext() {
  if (typeof window === 'undefined') return null;
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) audioCtx = new Ctx();
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playFallbackChime(freq1 = 660, freq2 = 880) {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq1, now);
    osc.frequency.setValueAtTime(freq2, now + 0.11);
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.29);
  } catch {}
}

export function unlockAllAudio() {
  if (unlocked || typeof Audio === 'undefined') return;
  unlocked = true;
  getAudioContext();
  try {
    if (!notifAudio) notifAudio = new Audio('/All_type_notifications.mp3');
    if (!msgAudio) msgAudio = new Audio('/messages.mp3');
    if (!ringAudio) {
      ringAudio = new Audio('/call_ring.mp3');
      ringAudio.loop = true;
    }
    for (const a of [notifAudio, msgAudio, ringAudio]) {
      const prevVol = a.volume;
      a.volume = 0;
      a.play()
        .then(() => {
          a.pause();
          a.currentTime = 0;
          a.volume = prevVol || 0.8;
        })
        .catch(() => {
          a.volume = prevVol || 0.8;
        });
    }
  } catch {}
}

export function playNotificationSound() {
  if (typeof Audio === 'undefined') return;
  try {
    if (!notifAudio) notifAudio = new Audio('/All_type_notifications.mp3');
    notifAudio.volume = 0.8;
    notifAudio.currentTime = 0;
    notifAudio.play().catch(() => playFallbackChime(660, 880));
  } catch {
    playFallbackChime(660, 880);
  }
}

export function playMessageSound() {
  if (typeof Audio === 'undefined') return;
  try {
    if (!msgAudio) msgAudio = new Audio('/messages.mp3');
    msgAudio.volume = 0.85;
    msgAudio.currentTime = 0;
    msgAudio.play().catch(() => playFallbackChime(520, 740));
  } catch {
    playFallbackChime(520, 740);
  }
}

export function startCallRingtone() {
  if (typeof Audio === 'undefined') return;
  try {
    if (!ringAudio) {
      ringAudio = new Audio('/call_ring.mp3');
      ringAudio.loop = true;
      ringAudio.volume = 0.85;
    }
    if (ringAudio.paused) {
      ringAudio.currentTime = 0;
      ringAudio.play().catch(() => {});
    }
  } catch {}
}

export function stopCallRingtone() {
  try {
    if (ringAudio) {
      ringAudio.pause();
      ringAudio.currentTime = 0;
    }
  } catch {}
}
