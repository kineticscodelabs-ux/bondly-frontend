import React, { useEffect, useRef, useState } from 'react';
import { Music, Search, Play, Pause, Scissors, Check, X } from 'lucide-react';

const formatSec = (s) => {
  const sec = Math.max(0, Math.floor(s || 0));
  const m = Math.floor(sec / 60);
  const rem = (sec % 60).toString().padStart(2, '0');
  return `${m}:${rem}`;
};

export default function MusicPickerModal({ onClose, onSelect }) {
  const [source, setSource] = useState('itunes'); // 'itunes' | 'audius'
  const [query, setQuery] = useState('arijit singh');
  const [tracks, setTracks] = useState([]);
  const [loading, setLoading] = useState(false);
  const [selected, setSelected] = useState(null);
  const [startSec, setStartSec] = useState(0);
  const [currentPlaySec, setCurrentPlaySec] = useState(0);
  const [playingId, setPlayingId] = useState(null);
  const [lyrics, setLyrics] = useState('');
  const audioRef = useRef(null);
  const startSecRef = useRef(0);

  const searchTracks = async (q = query, src = source) => {
    const clean = q.trim() || (src === 'itunes' ? 'trending hindi' : 'lofi chill');
    setLoading(true);
    try {
      if (src === 'itunes') {
        const res = await fetch(
          `https://itunes.apple.com/search?term=${encodeURIComponent(clean)}&media=music&limit=15`
        );
        const data = await res.json();
        const mapped = (data.results || [])
          .filter((t) => t.previewUrl)
          .map((t) => ({
            id: String(t.trackId),
            title: t.trackName,
            artist: t.artistName,
            coverUrl: t.artworkUrl100 || '',
            audioUrl: t.previewUrl,
            durationSec: 30,
            source: 'itunes'
          }));
        setTracks(mapped);
      } else {
        const res = await fetch(
          `https://discoveryprovider.audius.co/v1/tracks/search?query=${encodeURIComponent(clean)}&app_name=Bondly`
        );
        const data = await res.json();
        const mapped = (data.data || []).slice(0, 15).map((t) => ({
          id: String(t.id),
          title: t.title,
          artist: t.user?.name || t.user?.handle || 'Audius Artist',
          coverUrl: t.artwork?.['150x150'] || t.artwork?.['480x480'] || '',
          audioUrl: `https://discoveryprovider.audius.co/v1/tracks/${t.id}/stream?app_name=Bondly`,
          durationSec: Math.max(30, Number(t.duration || 180)),
          source: 'audius'
        }));
        setTracks(mapped);
      }
    } catch {
      setTracks([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    searchTracks(source === 'itunes' ? 'arijit singh' : 'lofi chill', source);
    return () => {
      audioRef.current?.pause();
    };
  }, [source]);

  const stopAudio = () => {
    if (audioRef.current) {
      audioRef.current.pause();
    }
    setPlayingId(null);
  };

  const togglePlayTrack = (track, customStart = 0) => {
    if (playingId === track.id) {
      stopAudio();
      return;
    }
    stopAudio();
    startSecRef.current = customStart;
    const audio = new Audio(track.audioUrl);
    audio.addEventListener('loadedmetadata', () => {
      const target = startSecRef.current;
      if (target > 0 && (!audio.duration || target < audio.duration)) {
        audio.currentTime = target;
      }
    });
    audio.ontimeupdate = () => {
      setCurrentPlaySec(Math.floor(audio.currentTime));
      const s = startSecRef.current;
      if (audio.currentTime >= s + 30) {
        audio.currentTime = s;
      }
    };
    audio.onended = () => setPlayingId(null);
    audio.play().catch(() => {});
    audioRef.current = audio;
    setPlayingId(track.id);
  };

  const handlePickTrack = async (track) => {
    setSelected(track);
    setStartSec(0);
    startSecRef.current = 0;
    setCurrentPlaySec(0);
    setLyrics('');
    togglePlayTrack(track, 0);
    // Optional LrcLib lyrics lookup
    try {
      const lRes = await fetch(
        `https://lrclib.net/api/search?q=${encodeURIComponent(`${track.title} ${track.artist}`)}`
      );
      const lData = await lRes.json();
      const first = Array.isArray(lData) ? lData[0] : null;
      if (first?.plainLyrics) {
        setLyrics(first.plainLyrics.split('\n').slice(0, 4).join('\n'));
      }
    } catch {}
  };

  const handleStartSecChange = (val) => {
    const maxS = selected ? Math.max(0, selected.durationSec - 15) : 0;
    const next = Math.max(0, Math.min(maxS, Number(val)));
    setStartSec(next);
    startSecRef.current = next;
    setCurrentPlaySec(next);
    if (audioRef.current && selected) {
      try {
        audioRef.current.currentTime = next;
      } catch {}
      if (playingId !== selected.id) {
        audioRef.current.play?.().catch(() => {});
        setPlayingId(selected.id);
      }
    }
  };

  const handleConfirm = () => {
    if (!selected) return;
    stopAudio();
    onSelect({
      title: selected.title,
      artist: selected.artist,
      coverUrl: selected.coverUrl,
      audioUrl: selected.audioUrl,
      startSec,
      clipDuration: Math.min(30, selected.durationSec - startSec),
      source: selected.source,
      lyrics
    });
  };

  const maxStart = selected ? Math.max(0, selected.durationSec - 15) : 0;

  return (
    <div className="modal-overlay" onClick={() => { stopAudio(); onClose(); }}>
      <div className="modal-card music-modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3><Music size={18} /> Add Music (30s Clip)</h3>
          <button type="button" className="icon-btn" onClick={() => { stopAudio(); onClose(); }}>
            <X size={18} />
          </button>
        </div>

        <div className="modal-body">
          <div className="filter-tabs" style={{ marginBottom: '10px' }}>
            <button
              type="button"
              className={`filter-tab ${source === 'itunes' ? 'active' : ''}`}
              onClick={() => { stopAudio(); setSource('itunes'); setQuery('arijit singh'); }}
            >
              🎵 Famous Songs (30s)
            </button>
            <button
              type="button"
              className={`filter-tab ${source === 'audius' ? 'active' : ''}`}
              onClick={() => { stopAudio(); setSource('audius'); setQuery('lofi chill'); }}
            >
              ✂️ Full Songs + 30s Trimmer
            </button>
          </div>

          <form
            className="music-search-row"
            onSubmit={(e) => {
              e.preventDefault();
              searchTracks(query, source);
            }}
          >
            <Search size={16} />
            <input
              placeholder={source === 'itunes' ? 'Search Bollywood, Punjabi, Pop...' : 'Search full tracks (Lo-fi, Chill, Beats)...'}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            <button type="submit" className="btn-primary btn-sm">Search</button>
          </form>

          <div className="music-tracks-list">
            {loading ? (
              <p className="muted" style={{ padding: '16px', textAlign: 'center' }}>Searching tracks...</p>
            ) : tracks.length === 0 ? (
              <p className="muted" style={{ padding: '16px', textAlign: 'center' }}>No tracks found. Try another search.</p>
            ) : (
              tracks.map((t) => {
                const isSelected = selected?.id === t.id;
                const isPlaying = playingId === t.id;
                return (
                  <div
                    key={t.id}
                    className={`music-track-row ${isSelected ? 'selected' : ''}`}
                    onClick={() => handlePickTrack(t)}
                  >
                    <img
                      src={t.coverUrl || 'https://api.dicebear.com/9.x/shapes/svg?seed=music'}
                      alt={t.title}
                      className="music-track-cover"
                    />
                    <div className="music-track-meta">
                      <strong>{t.title}</strong>
                      <span className="muted">{t.artist} · {formatSec(t.durationSec)}</span>
                    </div>
                    <button
                      type="button"
                      className="icon-btn-circle"
                      onClick={(e) => {
                        e.stopPropagation();
                        togglePlayTrack(t, isSelected ? startSec : 0);
                      }}
                    >
                      {isPlaying ? <Pause size={15} /> : <Play size={15} />}
                    </button>
                  </div>
                );
              })
            )}
          </div>

          {selected && (
            <div className="music-trimmer-box">
              <div className="music-trimmer-header">
                <span>
                  <Scissors size={14} /> Trim 30s Clip:{' '}
                  <strong>{formatSec(startSec)} – {formatSec(Math.min(selected.durationSec, startSec + 30))}</strong>
                </span>
                <span className="muted">
                  Playing {formatSec(currentPlaySec)} / {formatSec(selected.durationSec)}
                </span>
              </div>
              {maxStart > 0 && (
                <>
                  <input
                    type="range"
                    min="0"
                    max={maxStart}
                    step="1"
                    value={startSec}
                    onChange={(e) => handleStartSecChange(e.target.value)}
                    className="music-trim-slider"
                  />
                  <div className="ml-mood-pills">
                    <button type="button" className="ml-mood-pill" onClick={() => handleStartSecChange(startSec - 15)}>
                      -15s
                    </button>
                    <button type="button" className="ml-mood-pill" onClick={() => handleStartSecChange(startSec + 15)}>
                      +15s
                    </button>
                    {[0, 30, 60, 90].filter((t) => t <= maxStart).map((t) => (
                      <button
                        key={t}
                        type="button"
                        className={`ml-mood-pill ${startSec === t ? 'active' : ''}`}
                        onClick={() => handleStartSecChange(t)}
                      >
                        {formatSec(t)}
                      </button>
                    ))}
                  </div>
                </>
              )}
              {lyrics && <p className="music-lyrics-preview">🎤 {lyrics}</p>}
              <button type="button" className="btn-primary btn-full" onClick={handleConfirm}>
                <Check size={16} /> Attach &quot;{selected.title}&quot; ({formatSec(startSec)}–{formatSec(Math.min(selected.durationSec, startSec + 30))})
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
