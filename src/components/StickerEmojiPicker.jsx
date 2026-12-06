import React, { useMemo, useRef, useState } from 'react';
import { Search, X } from 'lucide-react';

const EMOJI_CATEGORIES = [
  { id: 'all', name: 'All Emojis', icon: '🌐' },
  { id: 'smileys', name: 'Smileys', icon: '😀', range: [0x1f600, 0x1f64f] },
  { id: 'animals', name: 'Animals', icon: '🦁', range: [0x1f400, 0x1f43f] },
  { id: 'food', name: 'Food', icon: '🍕', range: [0x1f344, 0x1f37f] },
  { id: 'travel', name: 'Travel', icon: '✈️', range: [0x1f680, 0x1f6bf] },
  { id: 'activities', name: 'Activities', icon: '⚽', range: [0x1f380, 0x1f3d3] },
  { id: 'objects', name: 'Objects', icon: '💡', range: [0x1f488, 0x1f4ff] },
  { id: 'symbols', name: 'Symbols', icon: '✨', range: [0x2600, 0x27bf] }
];

function buildCategorizedEmojis() {
  const list = [];
  const rx = /\p{Emoji_Presentation}/u;
  for (const cat of EMOJI_CATEGORIES) {
    if (!cat.range) continue;
    for (let cp = cat.range[0]; cp <= cat.range[1]; cp++) {
      const ch = String.fromCodePoint(cp);
      if (rx.test(ch)) {
        list.push({
          char: ch,
          category: cat.id,
          hex: `U+${cp.toString(16).toUpperCase()}`
        });
      }
    }
  }
  return list;
}

const ROW_HEIGHT = 44;
const COLS = 8;
const VIEWPORT_HEIGHT = 240;

export default function StickerEmojiPicker({ onSelectEmoji, onClose }) {
  const [cat, setCat] = useState('all');
  const [query, setQuery] = useState('');
  const [scrollTop, setScrollTop] = useState(0);
  const scrollRef = useRef(null);

  const allEmojis = useMemo(() => buildCategorizedEmojis(), []);

  const filteredEmojis = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allEmojis.filter((e) => {
      if (cat !== 'all' && e.category !== cat) return false;
      if (q && !e.category.includes(q) && !e.hex.toLowerCase().includes(q) && e.char !== q) return false;
      return true;
    });
  }, [allEmojis, cat, query]);

  const totalRows = Math.ceil(filteredEmojis.length / COLS);
  const startRow = Math.max(0, Math.floor(scrollTop / ROW_HEIGHT) - 2);
  const endRow = Math.min(totalRows - 1, Math.ceil((scrollTop + VIEWPORT_HEIGHT) / ROW_HEIGHT) + 2);

  const visibleRows = [];
  for (let r = startRow; r <= endRow; r++) {
    const rowItems = [];
    for (let c = 0; c < COLS; c++) {
      const idx = r * COLS + c;
      if (idx < filteredEmojis.length) rowItems.push(filteredEmojis[idx]);
    }
    visibleRows.push({ rowIndex: r, items: rowItems });
  }

  return (
    <div className="gif-picker-card sticker-picker-card">
      <div className="gif-picker-head">
        <div className="settings-search-box" style={{ flex: 1 }}>
          <Search size={14} />
          <input
            placeholder="Filter emojis by category (smileys, food, travel)..."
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
        {EMOJI_CATEGORIES.map((c) => (
          <button
            key={c.id}
            type="button"
            className={`ml-mood-pill ${cat === c.id ? 'active' : ''}`}
            onClick={() => {
              setCat(c.id);
              setScrollTop(0);
              if (scrollRef.current) scrollRef.current.scrollTop = 0;
            }}
          >
            {c.icon} {c.name}
          </button>
        ))}
      </div>

      <div
        ref={scrollRef}
        className="sticker-virtual-viewport"
        style={{ height: `${VIEWPORT_HEIGHT}px` }}
        onScroll={(e) => setScrollTop(e.currentTarget.scrollTop)}
      >
        <div style={{ height: `${totalRows * ROW_HEIGHT}px`, position: 'relative' }}>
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
                  title={`${e.category} · ${e.hex}`}
                  onClick={() => onSelectEmoji?.(e.char)}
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
