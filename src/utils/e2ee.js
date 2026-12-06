const PREFIX = 'E2EE::';

async function deriveKey(passphrase) {
  const enc = new TextEncoder();
  const baseKey = await crypto.subtle.importKey(
    'raw',
    enc.encode(passphrase),
    'PBKDF2',
    false,
    ['deriveKey']
  );
  return crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: enc.encode('bondly_e2ee_salt_v1'),
      iterations: 50000,
      hash: 'SHA-256'
    },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

export async function encryptMessage(plainText, passphrase) {
  if (!plainText || !passphrase) return plainText;
  const key = await deriveKey(passphrase);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encoded = new TextEncoder().encode(plainText);
  const cipher = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, encoded);

  const combined = new Uint8Array(iv.length + cipher.byteLength);
  combined.set(iv, 0);
  combined.set(new Uint8Array(cipher), iv.length);
  const b64 = btoa(String.fromCharCode(...combined));
  return `${PREFIX}${b64}`;
}

export async function decryptMessage(payload, passphrase) {
  if (!payload || !payload.startsWith(PREFIX)) return payload;
  if (!passphrase) return '🔒 Encrypted message (enter chat key to decrypt)';
  try {
    const raw = Uint8Array.from(atob(payload.slice(PREFIX.length)), (c) => c.charCodeAt(0));
    const iv = raw.slice(0, 12);
    const data = raw.slice(12);
    const key = await deriveKey(passphrase);
    const plainBuf = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, data);
    return new TextDecoder().decode(plainBuf);
  } catch {
    return '🔒 Encrypted message (wrong key)';
  }
}

export function isEncryptedPayload(text) {
  return typeof text === 'string' && text.startsWith(PREFIX);
}
