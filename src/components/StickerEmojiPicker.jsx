import React, { useMemo, useRef, useState } from 'react';
import { Search, X } from 'lucide-react';

const RECENT_KEY = 'bondly_recent_emojis';

const CATEGORIES = [
  { id: 'recent', name: 'Recent', icon: '🕒' },
  { id: 'smileys', name: 'Smileys & People', icon: '😀' },
  { id: 'animals', name: 'Animals & Nature', icon: '🐻' },
  { id: 'food', name: 'Food & Drink', icon: '🍔' },
  { id: 'activities', name: 'Activities', icon: '⚽' },
  { id: 'travel', name: 'Travel & Places', icon: '✈️' },
  { id: 'objects', name: 'Objects', icon: '💡' },
  { id: 'symbols', name: 'Symbols', icon: '❤️' },
  { id: 'flags', name: 'Flags', icon: '🏁' }
];

// Curated keyword-rich standard emojis + full Unicode block expansion per WhatsApp/Gboard category
const KEYWORD_EMOJIS = [
  { char: '😀', cat: 'smileys', kw: 'grin happy smile' },
  { char: '😃', cat: 'smileys', kw: 'happy smile joy' },
  { char: '😄', cat: 'smileys', kw: 'laugh happy smile' },
  { char: '😁', cat: 'smileys', kw: 'grin teeth smile' },
  { char: '😆', cat: 'smileys', kw: 'laugh haha xd' },
  { char: '😅', cat: 'smileys', kw: 'sweat nervous laugh' },
  { char: '🤣', cat: 'smileys', kw: 'rofl lol laugh crying' },
  { char: '😂', cat: 'smileys', kw: 'lol laugh tears joy funny' },
  { char: '🙂', cat: 'smileys', kw: 'slight smile ok' },
  { char: '🙃', cat: 'smileys', kw: 'upside down sarcasm' },
  { char: '😉', cat: 'smileys', kw: 'wink flirt' },
  { char: '😊', cat: 'smileys', kw: 'blush cute warm smile' },
  { char: '😇', cat: 'smileys', kw: 'angel halo innocent' },
  { char: '🥰', cat: 'smileys', kw: 'love hearts adore' },
  { char: '😍', cat: 'smileys', kw: 'heart eyes love crush' },
  { char: '🤩', cat: 'smileys', kw: 'star struck wow excited' },
  { char: '😘', cat: 'smileys', kw: 'kiss love muah' },
  { char: '😋', cat: 'smileys', kw: 'yum tasty delicious' },
  { char: '😜', cat: 'smileys', kw: 'wink tongue crazy' },
  { char: '🤪', cat: 'smileys', kw: 'zany goofy silly' },
  { char: '🤨', cat: 'smileys', kw: 'raised eyebrow sus' },
  { char: '🧐', cat: 'smileys', kw: 'monocle inspect' },
  { char: '🤓', cat: 'smileys', kw: 'nerd glasses geek' },
  { char: '😎', cat: 'smileys', kw: 'cool sunglasses swag' },
  { char: '🥳', cat: 'smileys', kw: 'party celebrate birthday' },
  { char: '😏', cat: 'smileys', kw: 'smirk' },
  { char: '😒', cat: 'smileys', kw: 'unamused annoyed' },
  { char: '😔', cat: 'smileys', kw: 'sad pensive' },
  { char: '😢', cat: 'smileys', kw: 'cry sad tear' },
  { char: '😭', cat: 'smileys', kw: 'sob crying sad' },
  { char: '😤', cat: 'smileys', kw: 'angry huff' },
  { char: '😡', cat: 'smileys', kw: 'angry mad rage' },
  { char: '🤯', cat: 'smileys', kw: 'mind blown shocked' },
  { char: '😳', cat: 'smileys', kw: 'flushed embarrassed' },
  { char: '🥺', cat: 'smileys', kw: 'pleading puppy eyes cute' },
  { char: '🥹', cat: 'smileys', kw: 'holding back tears emotional' },
  { char: '🤔', cat: 'smileys', kw: 'think hmm' },
  { char: '🫡', cat: 'smileys', kw: 'salute respect' },
  { char: '🫠', cat: 'smileys', kw: 'melting awkward' },
  { char: '🤫', cat: 'smileys', kw: 'shh secret quiet' },
  { char: '🤭', cat: 'smileys', kw: 'oops giggle' },
  { char: '😴', cat: 'smileys', kw: 'sleep tired zzz' },
  { char: '👍', cat: 'smileys', kw: 'thumbs up like yes ok' },
  { char: '👎', cat: 'smileys', kw: 'thumbs down no' },
  { char: '👏', cat: 'smileys', kw: 'clap bravo applause' },
  { char: '🙌', cat: 'smileys', kw: 'hooray hands up' },
  { char: '🫶', cat: 'smileys', kw: 'heart hands love' },
  { char: '🙏', cat: 'smileys', kw: 'namaste please pray thank you' },
  { char: '🤝', cat: 'smileys', kw: 'handshake deal' },
  { char: '💪', cat: 'smileys', kw: 'muscle strong gym power' },
  { char: '👋', cat: 'smileys', kw: 'wave hi hello bye' },
  { char: '🔥', cat: 'symbols', kw: 'fire lit hot' },
  { char: '❤️', cat: 'symbols', kw: 'red heart love' },
  { char: '🩷', cat: 'symbols', kw: 'pink heart love' },
  { char: '💔', cat: 'symbols', kw: 'broken heart sad' },
  { char: '✨', cat: 'symbols', kw: 'sparkles magic shine' },
  { char: '💯', cat: 'symbols', kw: '100 hundred real' },
  { char: '⭐', cat: 'symbols', kw: 'star favorite' },
  { char: '⚡', cat: 'symbols', kw: 'lightning zap energy' },
  { char: '✅', cat: 'symbols', kw: 'check done yes' },
  { char: '❌', cat: 'symbols', kw: 'cross no cancel' },
  { char: '☕', cat: 'food', kw: 'coffee chai tea hot' },
  { char: '🍕', cat: 'food', kw: 'pizza food' },
  { char: '🍔', cat: 'food', kw: 'burger food' },
  { char: '🍟', cat: 'food', kw: 'fries' },
  { char: '🍦', cat: 'food', kw: 'ice cream dessert' },
  { char: '🎂', cat: 'food', kw: 'cake birthday' },
  { char: '🇮🇳', cat: 'flags', kw: 'india flag bharat' },
  { char: '🇺🇸', cat: 'flags', kw: 'usa america flag' },
  { char: '🇬🇧', cat: 'flags', kw: 'uk britain flag' },
  { char: '🇨🇦', cat: 'flags', kw: 'canada flag' },
  { char: '🇦🇪', cat: 'flags', kw: 'uae dubai flag' },
  { char: '🇯🇵', cat: 'flags', kw: 'japan flag' },
  { char: '🇩🇪', cat: 'flags', kw: 'germany flag' },
  { char: '🇫🇷', cat: 'flags', kw: 'france flag' },
  { char: '🇦🇺', cat: 'flags', kw: 'australia flag' },
  { char: '🇧🇷', cat: 'flags', kw: 'brazil flag' }
];

const UNICODE_RANGES = [
  { cat: 'smileys', start: 0x1f600, end: 0x1f64f },
  { cat: 'smileys', start: 0x1f910, end: 0x1f93a },
  { cat: 'smileys', start: 0x1f440, end: 0x1f487 },
  { cat: 'animals', start: 0x1f400, end: 0x1f43f },
  { cat: 'animals', start: 0x1f330, end: 0x1f343 },
  { cat: 'animals', start: 0x1f980, end: 0x1f9ae },
  { cat: 'food', start: 0x1f344, end: 0x1f37f },
  { cat: 'food', start: 0x1f950, end: 0x1f96f },
  { cat: 'food', start: 0x1f9c0, end: 0x1f9cb },
  { cat: 'activities', start: 0x1f380, end: 0x1f3d3 },
  { cat: 'activities', start: 0x1f93c, end: 0x1f94f },
  { cat: 'travel', start: 0x1f680, end: 0x1f6c5 },
  { cat: 'travel', start: 0x1f300, end: 0x1f320 },
  { cat: 'travel', start: 0x1f3d4, end: 0x1f3f0 },
  { cat: 'objects', start: 0x1f488, end: 0x1f4ff },
  { cat: 'objects', start: 0x1f509, end: 0x1f52e },
  { cat: 'objects', start: 0x1f9e0, end: 0x1f9ff },
  { cat: 'symbols', start: 0x2600, end: 0x27bf }
];

function buildAllStandardEmojis() {
  const seen = new Set();
  const list = [];
  for (const item of KEYWORD_EMOJIS) {
    seen.add(item.char);
    list.push(item);
  }
  const rx = /\p{Emoji_Presentation}/u;
  for (const r of UNICODE_RANGES) {
    for (let cp = r.start; cp <= r.end; cp++) {
      const ch = String.fromCodePoint(cp);
      if (!seen.has(ch) && rx.test(ch)) {
        seen.add(ch);
        list.push({ char: ch, cat: r.cat, kw: r.cat });
      }
    }
  }
  return list;
}

const ROW_HEIGHT = 42;
const COLS = 8;
const VIEWPORT_HEIGHT = 230;

export default function StickerEmojiPicker({ onSelectEmoji, onClose }) {
  const [cat, setCat] = useState('smileys');
  const [query, setQuery] = useState('');
  const [scrollTop, setScrollTop] = useState(0);
  const [recent, setRecent] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(RECENT_KEY) || '[]');
      return Array.isArray(saved) ? saved : [];
    } catch {
      return [];
    }
  });
  const scrollRef = useRef(null);

  const allEmojis = useMemo(() => buildAllStandardEmojis(), []);

  const displayedEmojis = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (q) {
      return allEmojis.filter((e) => e.kw.includes(q) || e.cat.includes(q) || e.char === q);
    }
    if (cat === 'recent') {
      return recent.length > 0
        ? recent.map((ch) => ({ char: ch, cat: 'recent', kw: '' }))
        : allEmojis.slice(0, 24);
    }
    return allEmojis.filter((e) => e.cat === cat);
  }, [allEmojis, cat, query, recent]);

  const handlePick = (ch) => {
    const nextRecent = [ch, ...recent.filter((x) => x !== ch)].slice(0, 24);
    setRecent(nextRecent);
    try {
      localStorage.setItem(RECENT_KEY, JSON.stringify(nextRecent));
    } catch {}
    onSelectEmoji?.(ch);
  };

  const totalRows = Math.ceil(displayedEmojis.length / COLS);
  const startRow = Math.max(0, Math.floor(scrollTop / ROW_HEIGHT) - 2);
  const endRow = Math.min(totalRows - 1, Math.ceil((scrollTop + VIEWPORT_HEIGHT) / ROW_HEIGHT) + 2);

  const visibleRows = [];
  for (let r = startRow; r <= endRow; r++) {
    const rowItems = [];
    for (let c = 0; c < COLS; c++) {
      const idx = r * COLS + c;
      if (idx < displayedEmojis.length) rowItems.push(displayedEmojis[idx]);
    }
    visibleRows.push({ rowIndex: r, items: rowItems });
  }

  return (
    <div className="gif-picker-card sticker-picker-card">
      <div className="gif-picker-head">
        <div className="settings-search-box" style={{ flex: 1 }}>
          <Search size={14} />
          <input
            placeholder="Search emojis (laugh, heart, fire, coffee, india)..."
            value={query}
            onChange={(e) => { setQuery(e.target.value); setScrollTop(0); }}
          />
        </div>
        {onClose && (
          <button type="button" className="icon-btn" onClick={onClose}>
            <X size={16} />
          </button>
        )}
      </div>

      <div className="ml-mood-pills" style={{ marginBottom: '8px' }}>
        {CATEGORIES.map((c) => (
          <button
            key={c.id}
            type="button"
            title={c.name}
            className={`ml-mood-pill ${!query && cat === c.id ? 'active' : ''}`}
            onClick={() => {
              setQuery('');
              setCat(c.id);
              setScrollTop(0);
              if (scrollRef.current) scrollRef.current.scrollTop = 0;
            }}
          >
            {c.icon}
          </button>
        ))}
      </div>

      <div
        ref={scrollRef}
        className="sticker-virtual-viewport"
        style={{ height: `${VIEWPORT_HEIGHT}px` }}
        onScroll={(e) => setScrollTop(e.currentTarget.scrollTop)}
      >
        <div style={{ height: `${Math.max(ROW_HEIGHT, totalRows * ROW_HEIGHT)}px`, position: 'relative' }}>
          {visibleRows.map((row) => (
            <div
              key={row.rowIndex}
              style={{
                position: 'absolute',
                top: `${row.rowIndex * ROW_HEIGHT}px`,
                left: 0,
                right: 0,
                display: 'grid',
                gridTemplateColumns: `repeat(${COLS}, 1fr)`,
                gap: '4px',
                height: `${ROW_HEIGHT - 4}px`
              }}
            >
              {row.items.map((e, i) => (
                <button
                  key={`${row.rowIndex}-${i}`}
                  type="button"
                  className="emoji-cell-btn"
                  onClick={() => handlePick(e.char)}
                >
                  {e.char}
                </button>
              ))}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
