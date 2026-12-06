import React, { useEffect, useState } from 'react';
import { apiRequest, mediaUrl } from '../api';
import { Search, X, Plus } from 'lucide-react';

const FALLBACK_GIFS = [
  { id: 'fg1', title: 'Happy Dance', url: 'https://media.giphy.com/media/l0MYt5jPR6QX5pnqM/giphy.gif', mediaType: 'image' },
  { id: 'fg2', title: 'Heart Love', url: 'https://media.giphy.com/media/26BRv0ThflsHCqDrG/giphy.gif', mediaType: 'image' },
  { id: 'fg3', title: 'Fire Lit', url: 'https://media.giphy.com/media/3o7abB06u9bNzA8lu8/giphy.gif', mediaType: 'image' },
  { id: 'fg4', title: 'Laughing LOL', url: 'https://media.giphy.com/media/ZqlvCTNHpqrio/giphy.gif', mediaType: 'image' },
  { id: 'fg5', title: 'Mind Blown', url: 'https://media.giphy.com/media/xT0xeJpnrWC4XWblEk/giphy.gif', mediaType: 'image' },
  { id: 'fg6', title: 'Clapping', url: 'https://media.giphy.com/media/l3q2XhfQ8oCkm1Ts4/giphy.gif', mediaType: 'image' },
  { id: 'fg7', title: 'Thumbs Up', url: 'https://media.giphy.com/media/111ebonMs90YLu/giphy.gif', mediaType: 'image' },
  { id: 'fg8', title: 'Sad Cry', url: 'https://media.giphy.com/media/d2lcHJTG5Tscg/giphy.gif', mediaType: 'image' }
];

export default function GifPicker({ onSelect, onClose, initialTab = 'gifs' }) {
  const [tab, setTab] = useState(initialTab);
  const [query, setQuery] = useState('');
  const [gifs, setGifs] = useState(FALLBACK_GIFS);
  const [stickers, setStickers] = useState([]);
  const [tgPacks, setTgPacks] = useState([]);
  const [activePackName, setActivePackName] = useState('');
  const [tgConfigured, setTgConfigured] = useState(true);
  const [customPackInput, setCustomPackInput] = useState('');
  const [tgError, setTgError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (tab !== 'gifs' && tab !== 'stickers') return;
    setLoading(true);
    const t = setTimeout(() => {
      const endpoint =
        tab === 'gifs'
          ? `/api/phase3/gifs?q=${encodeURIComponent(query)}`
          : `/api/phase3/stickers?q=${encodeURIComponent(query)}`;

      apiRequest(endpoint)
        .then((d) => {
          if (tab === 'gifs') {
            setGifs(Array.isArray(d.gifs) && d.gifs.length > 0 ? d.gifs : FALLBACK_GIFS);
          } else {
            setStickers(Array.isArray(d.stickers) ? d.stickers : []);
          }
        })
        .catch(() => {
          if (tab === 'gifs') setGifs(FALLBACK_GIFS);
        })
        .finally(() => setLoading(false));
    }, 200);
    return () => clearTimeout(t);
  }, [query, tab]);

  useEffect(() => {
    if (tab !== 'telegram' || tgPacks.length > 0) return;
    setLoading(true);
    setTgError('');
    apiRequest('/api/phase3/telegram-stickers')
      .then((d) => {
        setTgConfigured(d.configured !== false);
        const list = Array.isArray(d.packs) ? d.packs : [];
        setTgPacks(list);
        if (list.length > 0 && !activePackName) {
          setActivePackName(list[0].name);
        }
      })
      .catch((err) => setTgError(err.message || 'Could not load Telegram packs'))
      .finally(() => setLoading(false));
  }, [tab]);

  const handleLoadCustomPack = async (e) => {
    e.preventDefault();
    const val = customPackInput.trim();
    if (!val) return;
    setTgError('');
    setLoading(true);
    try {
      const d = await apiRequest(`/api/phase3/telegram-pack?name=${encodeURIComponent(val)}`);
      if (d.pack) {
        setTgPacks((prev) => {
          const exists = prev.some((p) => p.name === d.pack.name);
          return exists ? prev : [d.pack, ...prev];
        });
        setActivePackName(d.pack.name);
        setCustomPackInput('');
      }
    } catch (err) {
      setTgError(err.message || 'Pack not found');
    } finally {
      setLoading(false);
    }
  };

  const activeTgPack = tgPacks.find((p) => p.name === activePackName) || tgPacks[0];

  return (
    <div className="gif-picker-card">
      <div className="gif-picker-tabs">
        <button
          type="button"
          className={`gif-picker-tab ${tab === 'gifs' ? 'active' : ''}`}
          onClick={() => setTab('gifs')}
        >
          GIFs
        </button>
        <button
          type="button"
          className={`gif-picker-tab ${tab === 'stickers' ? 'active' : ''}`}
          onClick={() => setTab('stickers')}
        >
          3D Stickers
        </button>
        <button
          type="button"
          className={`gif-picker-tab ${tab === 'telegram' ? 'active' : ''}`}
          onClick={() => setTab('telegram')}
        >
          Telegram
        </button>
        {onClose && (
          <button type="button" className="icon-btn" style={{ marginLeft: 'auto' }} onClick={onClose}>
            <X size={16} />
          </button>
        )}
      </div>

      {tab !== 'telegram' ? (
        <>
          <div className="gif-picker-head">
            <div className="settings-search-box" style={{ flex: 1 }}>
              <Search size={14} />
              <input
                placeholder={
                  tab === 'gifs'
                    ? 'Search GIFs (happy, love, fire, lol)...'
                    : 'Search 3D & animated stickers...'
                }
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>
          </div>
          <div className={tab === 'stickers' ? 'gif-grid sticker-grid' : 'gif-grid'}>
            {loading && (tab === 'gifs' ? gifs.length === 0 : stickers.length === 0) ? (
              <div className="muted-text" style={{ gridColumn: '1 / -1', padding: '14px', textAlign: 'center' }}>
                Loading...
              </div>
            ) : (
              (tab === 'gifs' ? gifs : stickers).map((g) => (
                <button
                  key={g.id}
                  type="button"
                  className="gif-item-btn"
                  onClick={() => onSelect({ ...g, mediaType: g.mediaType || 'image' })}
                  title={g.title}
                >
                  <img src={mediaUrl(g.url)} alt={g.title} loading="lazy" />
                </button>
              ))
            )}
          </div>
        </>
      ) : (
        <div className="telegram-picker-body">
          <form className="gif-picker-head" onSubmit={handleLoadCustomPack}>
            <div className="settings-search-box" style={{ flex: 1 }}>
              <Search size={14} />
              <input
                placeholder="Optional: paste t.me/addstickers/PackName"
                value={customPackInput}
                onChange={(e) => setCustomPackInput(e.target.value)}
              />
            </div>
            <button type="submit" className="btn-secondary btn-xs" title="Load Pack">
              <Plus size={14} />
            </button>
          </form>

          {tgError && (
            <div className="muted-text" style={{ color: '#f87171', fontSize: '0.78rem', padding: '4px 2px' }}>
              {tgError}
            </div>
          )}

          {!tgConfigured ? (
            <div className="muted-text" style={{ padding: '16px', textAlign: 'center', fontSize: '0.84rem' }}>
              Telegram Bot Token configured nahi hai — server par TELEGRAM_BOT_TOKEN set karein, ya 3D Stickers tab use karein.
            </div>
          ) : loading && tgPacks.length === 0 ? (
            <div className="muted-text" style={{ padding: '18px', textAlign: 'center' }}>
              Loading Telegram 3D packs...
            </div>
          ) : tgPacks.length === 0 ? (
            <div className="muted-text" style={{ padding: '16px', textAlign: 'center', fontSize: '0.84rem' }}>
              No packs loaded yet. Try pasting a t.me/addstickers/... link above.
            </div>
          ) : (
            <>
              <div className="telegram-pack-pills">
                {tgPacks.map((pack) => (
                  <button
                    key={pack.name}
                    type="button"
                    className={`ml-mood-pill ${activeTgPack?.name === pack.name ? 'active' : ''}`}
                    onClick={() => setActivePackName(pack.name)}
                    title={pack.title}
                  >
                    {pack.title}
                  </button>
                ))}
              </div>
              <div className="gif-grid sticker-grid">
                {(activeTgPack?.stickers || []).map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    className="gif-item-btn"
                    onClick={() =>
                      onSelect({
                        id: s.id,
                        title: `${activeTgPack.title} ${s.emoji}`,
                        url: s.url,
                        mediaType: s.mediaType || 'image'
                      })
                    }
                    title={s.emoji}
                  >
                    {s.mediaType === 'sticker_video' ? (
                      <video
                        src={mediaUrl(s.url)}
                        autoPlay
                        loop
                        muted
                        playsInline
                        style={{ width: '100%', height: '100%', objectFit: 'contain' }}
                      />
                    ) : (
                      <img src={mediaUrl(s.url)} alt={s.emoji} loading="lazy" />
                    )}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
