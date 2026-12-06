let ringAudio = null;

function playOneShot(src, volume = 0.75) {
  if (typeof Audio === 'undefined') return;
  try {
    const audio = new Audio(src);
    audio.volume = volume;
    audio.play().catch(() => {});
  } catch {}
}

export function playNotificationSound() {
  playOneShot('/All_type_notifications.mp3', 0.7);
}

export function playMessageSound() {
  playOneShot('/messages.mp3', 0.8);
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
