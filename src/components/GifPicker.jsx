import React, { useEffect, useState } from 'react';
import { apiRequest } from '../api';
import { Search, X } from 'lucide-react';

const FALLBACK_GIFS = [
  { id: 'fg1', title: 'Happy Dance', url: 'https://media.giphy.com/media/l0MYt5jPR6QX5pnqM/giphy.gif' },
  { id: 'fg2', title: 'Heart Love', url: 'https://media.giphy.com/media/26BRv0ThflsHCqDrG/giphy.gif' },
  { id: 'fg3', title: 'Fire Lit', url: 'https://media.giphy.com/media/3o7abB06u9bNzA8lu8/giphy.gif' },
  { id: 'fg4', title: 'Laughing LOL', url: 'https://media.giphy.com/media/ZqlvCTNHpqrio/giphy.gif' },
  { id: 'fg5', title: 'Mind Blown', url: 'https://media.giphy.com/media/xT0xeJpnrWC4XWblEk/giphy.gif' },
  { id: 'fg6', title: 'Clapping', url: 'https://media.giphy.com/media/l3q2XhfQ8oCkm1Ts4/giphy.gif' },
  { id: 'fg7', title: 'Thumbs Up', url: 'https://media.giphy.com/media/111ebonMs90YLu/giphy.gif' },
  { id: 'fg8', title: 'Sad Cry', url: 'https://media.giphy.com/media/d2lcHJTG5Tscg/giphy.gif' }
];

export default function GifPicker({ onSelect, onClose }) {
  const [query, setQuery] = useState('');
  const [gifs, setGifs] = useState(FALLBACK_GIFS);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setLoading(true);
    const t = setTimeout(() => {
      apiRequest(`/api/phase3/gifs?q=${encodeURIComponent(query)}`)
        .then((d) => {
          if (Array.isArray(d.gifs) && d.gifs.length > 0) {
            setGifs(d.gifs);
          } else {
            setGifs(FALLBACK_GIFS);
          }
        })
        .catch(() => setGifs(FALLBACK_GIFS))
        .finally(() => setLoading(false));
    }, 200);
    return () => clearTimeout(t);
  }, [query]);

  return (
    <div className="gif-picker-card">
      <div className="gif-picker-head">
        <div className="settings-search-box" style={{ flex: 1 }}>
          <Search size={14} />
          <input
            placeholder="Search GIFs (happy, love, fire, lol)..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        {onClose && (
          <button type="button" className="icon-btn" onClick={onClose}>
            <X size={16} />
          </button>
        )}
      </div>
      <div className="gif-grid">
        {gifs.map((g) => (
          <button
            key={g.id}
            type="button"
            className="gif-item-btn"
            onClick={() => onSelect(g)}
            title={g.title}
          >
            <img src={g.url} alt={g.title} />
          </button>
        ))}
      </div>
    </div>
  );
}
