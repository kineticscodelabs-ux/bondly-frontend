export const TOTAL_STICKERS = 20000;

export const STICKER_CATEGORIES = [
  { id: 'all', name: 'All (20K)', icon: '✨' },
  { id: 'smileys', name: 'Smileys', icon: '😀' },
  { id: 'animals', name: 'Animals', icon: '🦁' },
  { id: 'food', name: 'Food', icon: '☕' },
  { id: 'travel', name: 'Travel', icon: '🚀' },
  { id: 'activities', name: 'Vibes', icon: '🎧' },
  { id: 'objects', name: 'Objects', icon: '💡' },
  { id: 'symbols', name: 'Symbols', icon: '🔥' }
];

const TWEMOJI_BASE = 'https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/svg';

// Curated Twemoji codepoints grouped by category (100% open-source & cross-device consistent)
const CATEGORY_CODEPOINTS = {
  smileys: ['1f602', '1f60d', '1f60e', '1f973', '1f92f', '1f61c', '1f60a', '1f62d', '1f914', '1f60f', '1f97a', '1f64c', '1f44f', '1f91d', '1f4aa'],
  animals: ['1f981', '1f43c', '1f98a', '1f431', '1f436', '1f984', '1f427', '1f98b', '1f422', '1f41d'],
  food: ['2615', '1f355', '1f354', '1f36b', '1f370', '1f9cb', '1f37f', '1f35f', '1f369', '1f349'],
  travel: ['1f680', '2708', '1f30d', '1f3d6', '1f305', '1f319', '1f697', '1f3d4', '1f5fd', '1f6f8'],
  activities: ['1f3a7', '1f3b5', '1f3ae', '26bd', '1f3c6', '1f3a8', '1f3ac', '1f3a4', '1f3b8', '1f389'],
  objects: ['1f4a1', '1f4bb', '1f4f8', '1f48e', '1f451', '1f525', '1f4b8', '1f381', '1f4da', '1f511'],
  symbols: ['1f525', '2764', '2728', '1f4af', '26a1', '1f4ab', '1f31f', '1f49c', '1f6a8', '1f308']
};

const BONDLY_CAPTIONS = [
  'Vibe Check',
  'Scene Set Hai',
  'Chai Time',
  'Full Power',
  'Real Ones',
  'Late Night',
  'No Cap',
  'Mast!',
  'Sorted',
  'Op!',
  'Mood',
  'Love It',
  'Big W',
  'Chill Karo',
  'Let’s Go',
  'Sahi Hai',
  'Pure Gold',
  'On Fire',
  'Same Vibe',
  'Legendary'
];

const BONDLY_GRADIENTS = [
  'linear-gradient(135deg, #6366f1, #ec4899)',
  'linear-gradient(135deg, #0ea5e9, #10b981)',
  'linear-gradient(135deg, #f59e0b, #ef4444)',
  'linear-gradient(135deg, #8b5cf6, #3b82f6)',
  'linear-gradient(135deg, #0f172a, #4f46e5)',
  'linear-gradient(135deg, #ec4899, #f43f5e)',
  'linear-gradient(135deg, #14b8a6, #6366f1)',
  'linear-gradient(135deg, #111827, #374151)'
];

const CAT_KEYS = Object.keys(CATEGORY_CODEPOINTS);

// Deterministic O(1) sticker synthesis from stickerId (Zero Cloud Storage)
export function getStickerById(stickerId) {
  const id = Math.max(0, Math.min(TOTAL_STICKERS - 1, Number(stickerId) || 0));
  const catIdx = id % CAT_KEYS.length;
  const category = CAT_KEYS[catIdx];
  const cps = CATEGORY_CODEPOINTS[category];
  const cp = cps[Math.floor(id / CAT_KEYS.length) % cps.length];
  const caption = BONDLY_CAPTIONS[Math.floor(id / 11) % BONDLY_CAPTIONS.length];
  const gradient = BONDLY_GRADIENTS[Math.floor(id / 7) % BONDLY_GRADIENTS.length];
  const variant = (id % 3) + 1;

  return {
    id,
    category,
    codepoint: cp,
    twemojiUrl: `${TWEMOJI_BASE}/${cp}.svg`,
    caption,
    gradient,
    variant
  };
}

export function encodeStickerToken(stickerId) {
  return `__BONDLY_STICKER__:${Number(stickerId)}`;
}

export function parseStickerToken(content) {
  if (typeof content !== 'string' || !content.startsWith('__BONDLY_STICKER__:')) return null;
  const id = Number(content.slice('__BONDLY_STICKER__:'.length).trim());
  if (Number.isNaN(id)) return null;
  return getStickerById(id);
}
