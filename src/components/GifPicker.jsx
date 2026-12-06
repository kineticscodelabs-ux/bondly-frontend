import React, { useEffect, useState } from 'react';
import { apiRequest } from '../api';
import { Search, X } from 'lucide-react';

export default function GifPicker({ onSelect, onClose }) {
  const [query, setQuery] = useState('');
  const [gifs, setGifs] = useState([]);

  useEffect(() => {
    const t = setTimeout(() => {
      apiRequest(`/api/phase3/gifs?q=${encodeURIComponent(query)}`)
        .then((d) => setGifs(d.gifs || []))
        .catch(() => {});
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
