import React, { useMemo, useRef, useState } from 'react';
import { Search, X } from 'lucide-react';
import {
  TOTAL_STICKERS,
  STICKER_CATEGORIES,
  getStickerById,
  encodeStickerToken
} from '../utils/stickerEngine';

const EMOJI_CATEGORIES = [
  { id: 'all', name: 'All Emojis', icon: '🌐' },
  { id: 'smileys', name: 'Smileys', icon: '😀', range: [0x1f600, 0x1f64f] },
  { id: 'animals', name: 'Animals', icon: '🦁', range: [0x1f400, 0x1f43f] },
  { id: 'food', name: 'Food', icon: '🍕', range: [0x1f344, 0x1f37f] },
  { id: 'travel', name: 'Travel', icon: '✈️', range: [0x1f680, 0x1f6bf] },
  { id: 'activities', name: 'Activities', icon: '⚽', range: [0x1f380, 0x1f3d3] },
  { id: 'symbols', name: 'Symbols', icon: '✨', range: [0x2600, 0x27bf] }
];

function buildUnicodeEmojis() {
  const list = [];
  const rx = /\p{Emoji_Presentation}/u;
  for (const cat of EMOJI_CATEGORIES) {
    if (!cat.range) continue;
    for (let cp = cat.range[0]; cp <= cat.range[1]; cp++) {
      const ch = String.fromCodePoint(cp);
      if (rx.test(ch)) list.push({ char: ch, category: cat.id });
    }
  }
  return list;
}

const ROW_HEIGHT = 94;
const COLS = 4;
const VIEWPORT_HEIGHT = 260;

export default function StickerEmojiPicker({ onSelectSticker, onSelectEmoji, onClose }) {
  const [mode, setMode] = useState('stickers'); // 'stickers' | 'emojis'
  const [cat, setCat] = useState('all');
  const [query, setQuery] = useState('');
  const [scrollTop, setScrollTop] = useState(0);
  const scrollRef = useRef(null);

  const unicodeEmojis = useMemo(() => buildUnicodeEmojis(), []);

  const filteredStickerIds = useMemo(() => {
    const q = query.trim().toLowerCase();
    const ids = [];
    const step = cat === 'all' ? 1 : 7;
    const start = cat === 'all' ? 0 : Math.max(0, STICKER_CATEGORIES.findIndex((c) => c.id === cat) - 1);
    for (let i = start; i < TOTAL_STICKERS; i += step) {
      if (q) {
        const st = getStickerById(i);
        if (!st.caption.toLowerCase().includes(q) && !st.category.includes(q)) continue;
      }
      ids.push(i);
      if (q && ids.length >= 200) break;
    }
    return ids;
  }, [cat, query]);

  const filteredEmojis = useMemo(() => {
    if (cat === 'all') return unicodeEmojis;
    return unicodeEmojis.filter((e) => e.category === cat);
  }, [unicodeEmojis, cat]);

  // Virtualized window for 20,000 stickers
  const totalRows = Math.ceil(filteredStickerIds.length / COLS);
  const startRow = Math.max(0, Math.floor(scrollTop / ROW_HEIGHT) - 2);
  const endRow = Math.min(totalRows - 1, Math.ceil((scrollTop + VIEWPORT_HEIGHT) / ROW_HEIGHT) + 2);

  const visibleRows = [];
  for (let r = startRow; r <= endRow; r++) {
    const rowItems = [];
    for (let c = 0; c < COLS; c++) {
      const idx = r * COLS + c;
      if (idx < filteredStickerIds.length) {
        rowItems.push(getStickerById(filteredStickerIds[idx]));
      }
    }
    visibleRows.push({ rowIndex: r, items: rowItems });
  }

  return (
    <div className="gif-picker-card sticker-picker-card">
      <div className="gif-picker-head">
        <div className="filter-tabs" style={{ flex: 1 }}>
          <button
            type="button"
            className={`filter-tab ${mode === 'stickers' ? 'active' : ''}`}
            onClick={() => { setMode('stickers'); setScrollTop(0); }}
          >
            ✨ Stickers (20K)
          </button>
          <button
            type="button"
            className={`filter-tab ${mode === 'emojis' ? 'active' : ''}`}
            onClick={() => { setMode('emojis'); setScrollTop(0); }}
          >
            😀 Emojis
          </button>
        </div>
        {onClose && (
          <button type="button" className="icon-btn" onClick={onClose}>
            <X size={16} />
          </button>
        )}
      </div>

      {mode === 'stickers' && (
        <div className="settings-search-box" style={{ marginBottom: '8px' }}>
          <Search size={14} />
          <input
            placeholder="Search captions (Vibe, Chai, Power, Mast)..."
            value={query}
            onChange={(e) => { setQuery(e.target.value); setScrollTop(0); }}
          />
        </div>
      )}

      <div className="ml-mood-pills" style={{ marginBottom: '8px' }}>
        {(mode === 'stickers' ? STICKER_CATEGORIES : EMOJI_CATEGORIES).map((c) => (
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

      {mode === 'stickers' ? (
        <div
          ref={scrollRef}
          className="sticker-virtual-viewport"
          onScroll={(e) => setScrollTop(e.currentTarget.scrollTop)}
        >
          <div style={{ height: `${totalRows * ROW_HEIGHT}px`, position: 'relative' }}>
            {visibleRows.map((row) => (
              <div
                key={row.rowIndex}
                className="sticker-virtual-row"
                style={{ top: `${row.rowIndex * ROW_HEIGHT}px` }}
              >
                {row.items.map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    className="bondly-sticker-tile"
                    style={{ background: st.gradient }}
                    onClick={() => onSelectSticker?.(encodeStickerToken(st.id), st)}
                    title={`#${st.id} · ${st.caption}`}
                  >
                    <img src={st.twemojiUrl} alt={st.caption} loading="lazy" />
                    <span>{st.caption}</span>
                  </button>
                ))}
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="emoji-explorer-grid">
          {filteredEmojis.map((e, i) => (
            <button
              key={i}
              type="button"
              className="emoji-cell-btn"
              onClick={() => onSelectEmoji?.(e.char)}
            >
              {e.char}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
