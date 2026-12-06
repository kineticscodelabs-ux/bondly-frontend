import React, { useEffect, useRef, useState } from 'react';
import { Music, Search, Play, Pause, Scissors, Check, X } from 'lucide-react';

const formatSec = (s) => {
  const sec = Math.max(0, Math.floor(s || 0));
  const m = Math.floor(sec / 60);
  const rem = (sec % 60).toString().padStart(2, '0');
  return `${m}:${rem}`;
};

const DURATION_OPTIONS = [15, 30, 45, 60];

export default function MusicPickerModal({ onClose, onSelect }) {
  const [source, setSource] = useState('audius'); // default to full songs so user can trim anywhere
  const [query, setQuery] = useState('lofi chill');
  const [tracks, setTracks] = useState([]);
  const [loading, setLoading] = useState(false);
  const [selected, setSelected] = useState(null);
  const [startSec, setStartSec] = useState(0);
  const [clipDuration, setClipDuration] = useState(30);
  const [currentPlaySec, setCurrentPlaySec] = useState(0);
  const [playingId, setPlayingId] = useState(null);
  const [lyrics, setLyrics] = useState('');

  const audioRef = useRef(null);
  const startSecRef = useRef(0);
  const clipDurationRef = useRef(30);

  const searchTracks = async (q = query, src = source) => {
    const clean = q.trim() || (src === 'itunes' ? 'arijit singh' : 'lofi chill');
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

  const applySeek = (audio, target) => {
    if (!audio || target <= 0) return;
    try {
      audio.currentTime = target;
    } catch {}
  };

  const togglePlayTrack = (track, customStart = 0) => {
    if (playingId === track.id) {
      stopAudio();
      return;
    }
    stopAudio();
    startSecRef.current = customStart;

    const audio = new Audio(track.audioUrl);
    audio.preload = 'auto';

    const seekOnReady = () => {
      applySeek(audio, startSecRef.current);
    };
    audio.addEventListener('loadedmetadata', seekOnReady, { once: true });
    audio.addEventListener('canplay', seekOnReady, { once: true });

    audio.ontimeupdate = () => {
      setCurrentPlaySec(Math.floor(audio.currentTime));
      const s = startSecRef.current;
      const len = clipDurationRef.current;
      if (audio.currentTime >= s + len) {
        applySeek(audio, s);
      }
    };
    audio.onended = () => setPlayingId(null);
    audio.play().catch(() => {});
    audioRef.current = audio;
    setPlayingId(track.id);
  };

  const handlePickTrack = async (track) => {
    setSelected(track);
    const defaultStart = track.durationSec > 60 ? 30 : 0;
    const defaultDur = Math.min(30, track.durationSec);
    setStartSec(defaultStart);
    startSecRef.current = defaultStart;
    setClipDuration(defaultDur);
    clipDurationRef.current = defaultDur;
    setCurrentPlaySec(defaultStart);
    setLyrics('');
    togglePlayTrack(track, defaultStart);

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
    if (!selected) return;
    const maxS = Math.max(0, selected.durationSec - Math.min(15, clipDuration));
    const next = Math.max(0, Math.min(maxS, Number(val)));
    setStartSec(next);
    startSecRef.current = next;
    setCurrentPlaySec(next);
    if (audioRef.current) {
      applySeek(audioRef.current, next);
      if (playingId !== selected.id) {
        audioRef.current.play?.().catch(() => {});
        setPlayingId(selected.id);
      }
    }
  };

  const handleDurationChange = (dur) => {
    if (!selected) return;
    const clamped = Math.min(dur, selected.durationSec);
    setClipDuration(clamped);
    clipDurationRef.current = clamped;
    if (startSec + clamped > selected.durationSec) {
      const adjusted = Math.max(0, selected.durationSec - clamped);
      setStartSec(adjusted);
      startSecRef.current = adjusted;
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
      clipDuration: Math.min(clipDuration, selected.durationSec - startSec),
      source: selected.source,
      lyrics
    });
  };

  const maxStart = selected ? Math.max(0, selected.durationSec - Math.min(15, clipDuration)) : 0;
  const endSec = selected ? Math.min(selected.durationSec, startSec + clipDuration) : 0;
  const winLeftPct = selected && selected.durationSec > 0 ? (startSec / selected.durationSec) * 100 : 0;
  const winWidthPct = selected && selected.durationSec > 0 ? ((endSec - startSec) / selected.durationSec) * 100 : 100;

  return (
    <div className="modal-overlay" onClick={() => { stopAudio(); onClose(); }}>
      <div className="modal-card music-modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3><Music size={18} /> Add Music (0–60s Clip)</h3>
          <button type="button" className="icon-btn" onClick={() => { stopAudio(); onClose(); }}>
            <X size={18} />
          </button>
        </div>

        <div className="modal-body">
          <div className="filter-tabs" style={{ marginBottom: '10px' }}>
            <button
              type="button"
              className={`filter-tab ${source === 'audius' ? 'active' : ''}`}
              onClick={() => { stopAudio(); setSource('audius'); setQuery('lofi chill'); }}
            >
              ✂️ Full Songs (Trim Anywhere)
            </button>
            <button
              type="button"
              className={`filter-tab ${source === 'itunes' ? 'active' : ''}`}
              onClick={() => { stopAudio(); setSource('itunes'); setQuery('arijit singh'); }}
            >
              🎵 Famous Songs (30s)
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
                  <Scissors size={14} /> Selected Window:{' '}
                  <strong>{formatSec(startSec)} – {formatSec(endSec)}</strong> ({endSec - startSec}s)
                </span>
                <span className="muted">
                  ▶ {formatSec(currentPlaySec)} / {formatSec(selected.durationSec)}
                </span>
              </div>

              {/* Visual Full-Song Timeline showing selected window */}
              <div className="music-timeline-track">
                <div
                  className="music-timeline-window"
                  style={{ left: `${winLeftPct}%`, width: `${Math.max(4, winWidthPct)}%` }}
                />
              </div>

              {maxStart > 0 && (
                <input
                  type="range"
                  min="0"
                  max={maxStart}
                  step="1"
                  value={startSec}
                  onChange={(e) => handleStartSecChange(e.target.value)}
                  className="music-trim-slider"
                />
              )}

              <div className="music-trimmer-controls">
                <div className="ml-mood-pills">
                  <span className="muted" style={{ fontSize: '0.74rem', alignSelf: 'center' }}>Length:</span>
                  {DURATION_OPTIONS.filter((d) => d <= selected.durationSec || d === 15).map((d) => (
                    <button
                      key={d}
                      type="button"
                      className={`ml-mood-pill ${clipDuration === d ? 'active' : ''}`}
                      onClick={() => handleDurationChange(d)}
                    >
                      {d}s
                    </button>
                  ))}
                </div>

                {maxStart > 0 && (
                  <div className="ml-mood-pills">
                    <button type="button" className="ml-mood-pill" onClick={() => handleStartSecChange(startSec - 15)}>
                      -15s
                    </button>
                    <button type="button" className="ml-mood-pill" onClick={() => handleStartSecChange(startSec + 15)}>
                      +15s
                    </button>
                    <button type="button" className="ml-mood-pill" onClick={() => handleStartSecChange(Math.floor(selected.durationSec * 0.35))}>
                      Chorus
                    </button>
                    <button type="button" className="ml-mood-pill" onClick={() => handleStartSecChange(Math.floor(selected.durationSec * 0.6))}>
                      Drop
                    </button>
                  </div>
                )}
              </div>

              {lyrics && <p className="music-lyrics-preview">🎤 {lyrics}</p>}
              <button type="button" className="btn-primary btn-full" onClick={handleConfirm}>
                <Check size={16} /> Attach &quot;{selected.title}&quot; ({formatSec(startSec)}–{formatSec(endSec)})
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
