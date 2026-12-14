import React, { useMemo, useState } from 'react';
import { X, Upload, Trash2, Shuffle, Sparkles, Sliders, Image as ImageIcon } from 'lucide-react';
import ImageCropModal from './ImageCropModal';
import { apiRequest } from '../api';

const MOOD_PRESET_GROUPS = [
  {
    id: 'chill',
    label: '☕ Chill (5)',
    items: [
      { label: 'Coffee Vibe', url: 'https://api.dicebear.com/9.x/avataaars/svg?seed=ChillCoffee&backgroundColor=b6e3f4&clothing=collarAndSweater&eyes=happy&mouth=smile' },
      { label: 'Headphones', url: 'https://api.dicebear.com/9.x/adventurer/svg?seed=ChillBeats&backgroundColor=c0aede' },
      { label: 'Sunset Smile', url: 'https://api.dicebear.com/9.x/lorelei/svg?seed=SunsetChill&backgroundColor=ffd5dc' },
      { label: 'Cool Shades', url: 'https://api.dicebear.com/9.x/avataaars/svg?seed=ChillShades&backgroundColor=d1d4f9&accessories=sunglasses&clothing=hoodie' },
      { label: 'Lo-fi Cozy', url: 'https://api.dicebear.com/9.x/notionists/svg?seed=LofiCozy&backgroundColor=ffdfbf' }
    ]
  },
  {
    id: 'hyped',
    label: '🔥 Hyped (5)',
    items: [
      { label: 'Party Energy', url: 'https://api.dicebear.com/9.x/avataaars/svg?seed=HypedParty&backgroundColor=ffdfbf&eyes=hearts&mouth=smile&clothing=graphicShirt' },
      { label: 'Wink & Grin', url: 'https://api.dicebear.com/9.x/avataaars/svg?seed=HypedWink&backgroundColor=ffd5dc&eyes=wink&mouth=twinkle&clothing=hoodie' },
      { label: 'Rockstar', url: 'https://api.dicebear.com/9.x/adventurer/svg?seed=RockstarHype&backgroundColor=ffdfbf' },
      { label: 'Fire Aura', url: 'https://api.dicebear.com/9.x/lorelei/svg?seed=FireHype&backgroundColor=ffd5dc' },
      { label: 'Hype Squad', url: 'https://api.dicebear.com/9.x/notionists/svg?seed=HypeSquad&backgroundColor=b6e3f4' }
    ]
  },
  {
    id: 'funny',
    label: '😂 Funny (5)',
    items: [
      { label: 'Tongue Out', url: 'https://api.dicebear.com/9.x/avataaars/svg?seed=FunnyTongue&backgroundColor=ffdfbf&mouth=tongue&eyes=winkWacky' },
      { label: 'Silly Grin', url: 'https://api.dicebear.com/9.x/avataaars/svg?seed=FunnySilly&backgroundColor=c0aede&eyes=squint&mouth=smile' },
      { label: 'Goofy Specs', url: 'https://api.dicebear.com/9.x/avataaars/svg?seed=GoofySpecs&backgroundColor=b6e3f4&accessories=round&mouth=screamOpen' },
      { label: 'Meme Shock', url: 'https://api.dicebear.com/9.x/adventurer/svg?seed=MemeShock&backgroundColor=ffd5dc' },
      { label: 'Smirk Mode', url: 'https://api.dicebear.com/9.x/notionists/svg?seed=SmirkFunny&backgroundColor=d1d4f9' }
    ]
  },
  {
    id: 'deep',
    label: '🌙 Deep (5)',
    items: [
      { label: 'Midnight', url: 'https://api.dicebear.com/9.x/avataaars/svg?seed=DeepMidnight&backgroundColor=1e1b4b&clothing=hoodie&eyes=default&mouth=serious' },
      { label: 'Monochrome', url: 'https://api.dicebear.com/9.x/notionists/svg?seed=DeepMono&backgroundColor=e2e8f0' },
      { label: 'Calm Gaze', url: 'https://api.dicebear.com/9.x/lorelei/svg?seed=DeepCalm&backgroundColor=c0aede' },
      { label: 'Poet Vibe', url: 'https://api.dicebear.com/9.x/adventurer/svg?seed=DeepPoet&backgroundColor=d1d4f9' },
      { label: 'Stargazer', url: 'https://api.dicebear.com/9.x/avataaars/svg?seed=Stargazer&backgroundColor=0f172a&clothing=collarAndSweater&mouth=default' }
    ]
  },
  {
    id: 'focus',
    label: '🎯 Focus (5)',
    items: [
      { label: 'Coder Specs', url: 'https://api.dicebear.com/9.x/avataaars/svg?seed=FocusCoder&backgroundColor=d1d4f9&accessories=prescription02&clothing=blazerAndShirt' },
      { label: 'Determined', url: 'https://api.dicebear.com/9.x/avataaars/svg?seed=FocusSharp&backgroundColor=b6e3f4&eyes=default&mouth=serious&clothing=shirtCrewNeck' },
      { label: 'Minimalist', url: 'https://api.dicebear.com/9.x/notionists/svg?seed=FocusMinimal&backgroundColor=f1f5f9' },
      { label: 'Builder', url: 'https://api.dicebear.com/9.x/adventurer/svg?seed=FocusBuilder&backgroundColor=b6e3f4' },
      { label: 'Studio Pro', url: 'https://api.dicebear.com/9.x/lorelei/svg?seed=FocusPro&backgroundColor=d1d4f9' }
    ]
  },
  {
    id: 'inspire',
    label: '🌟 Inspire (5)',
    items: [
      { label: 'Warm Smile', url: 'https://api.dicebear.com/9.x/avataaars/svg?seed=InspireWarm&backgroundColor=ffdfbf&eyes=happy&mouth=smile&clothing=collarAndSweater' },
      { label: 'Golden Glow', url: 'https://api.dicebear.com/9.x/lorelei/svg?seed=InspireGlow&backgroundColor=ffdfbf' },
      { label: 'Creator', url: 'https://api.dicebear.com/9.x/adventurer/svg?seed=InspireCreator&backgroundColor=ffd5dc' },
      { label: 'Dreamer', url: 'https://api.dicebear.com/9.x/notionists/svg?seed=InspireDream&backgroundColor=c0aede' },
      { label: 'Confident', url: 'https://api.dicebear.com/9.x/avataaars/svg?seed=InspireConf&backgroundColor=b6e3f4&clothing=blazerAndSweater&mouth=twinkle' }
    ]
  },
  {
    id: 'fashion',
    label: '👗 Fashion (5)',
    items: [
      { label: 'Streetwear', url: 'https://api.dicebear.com/9.x/avataaars/svg?seed=FashionStreet&backgroundColor=ffd5dc&clothing=hoodie&accessories=wayfarers&top=shortCurly' },
      { label: 'Runway Blazer', url: 'https://api.dicebear.com/9.x/avataaars/svg?seed=FashionBlazer&backgroundColor=e2e8f0&clothing=blazerAndShirt&accessories=sunglasses&top=bob' },
      { label: 'Vintage Kurt', url: 'https://api.dicebear.com/9.x/avataaars/svg?seed=FashionRetro&backgroundColor=ffdfbf&clothing=collarAndSweater&accessories=kurt&top=bigHair' },
      { label: 'Chic Editorial', url: 'https://api.dicebear.com/9.x/lorelei/svg?seed=FashionChic&backgroundColor=ffd5dc' },
      { label: 'Urban Drip', url: 'https://api.dicebear.com/9.x/adventurer/svg?seed=FashionUrban&backgroundColor=c0aede' }
    ]
  }
];

const COVER_PRESETS = [
  { label: 'Mountain Dawn', url: 'https://images.unsplash.com/photo-1506744038136-46273834b3fb?w=1200&q=80' },
  { label: 'Starry Peaks', url: 'https://images.unsplash.com/photo-1519681393784-d120267933ba?w=1200&q=80' },
  { label: 'Misty Forest', url: 'https://images.unsplash.com/photo-1470071459604-3b5ec3a7fe05?w=1200&q=80' },
  { label: 'Ocean Sunset', url: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=1200&q=80' },
  { label: 'Fashion Studio', url: 'https://images.unsplash.com/photo-1558769132-cb1aea458c5e?w=1200&q=80' },
  { label: 'Neon City', url: 'https://images.unsplash.com/photo-1514565131-fce0801e5785?w=1200&q=80' },
  { label: 'Minimal Abstract', url: 'https://images.unsplash.com/photo-1557683316-973673baf926?w=1200&q=80' },
  { label: 'Lo-fi Desk', url: 'https://images.unsplash.com/photo-1498050108023-c5249f4df085?w=1200&q=80' }
];

const SKIN_TONES = ['ffdbb4', 'edb98a', 'd08b5b', 'ae5d29', '614335', 'f8d25c'];
const HAIR_COLORS = ['2c1b18', '4a312c', 'a55728', 'd6b370', 'ec4899', '6366f1'];
const BG_COLORS = ['b6e3f4', 'c0aede', 'd1d4f9', 'ffd5dc', 'ffdfbf', '0f172a'];
const TOPS = ['shortFlat', 'shortCurly', 'bob', 'curvy', 'dreads', 'bigHair', 'frizzle', 'winterHat1'];
const CLOTHING = ['hoodie', 'blazerAndShirt', 'blazerAndSweater', 'collarAndSweater', 'graphicShirt', 'shirtCrewNeck'];
const ACCESSORIES = ['none', 'sunglasses', 'wayfarers', 'prescription02', 'round', 'kurt'];
const EYES = ['default', 'happy', 'wink', 'hearts', 'surprised', 'squint'];
const MOUTHS = ['smile', 'twinkle', 'default', 'serious', 'tongue'];

export default function AvatarCoverStudioModal({ initialMode = 'avatar', currentUser, onClose, onSaved }) {
  const [mode, setMode] = useState(initialMode); // 'avatar' | 'cover'
  const [avatarTab, setAvatarTab] = useState('presets'); // 'presets' | 'builder' | 'upload'
  const [moodGroup, setMoodGroup] = useState('chill');
  const [saving, setSaving] = useState(false);
  const [cropFile, setCropFile] = useState(null);

  // Real-Time Custom Avatar Builder state
  const [seed, setSeed] = useState(currentUser?.username || 'bondly');
  const [skinColor, setSkinColor] = useState('edb98a');
  const [hairColor, setHairColor] = useState('2c1b18');
  const [bgColor, setBgColor] = useState('d1d4f9');
  const [top, setTop] = useState('shortFlat');
  const [clothing, setClothing] = useState('hoodie');
  const [accessories, setAccessories] = useState('wayfarers');
  const [eyes, setEyes] = useState('happy');
  const [mouth, setMouth] = useState('smile');

  const customAvatarUrl = useMemo(() => {
    const params = new URLSearchParams({
      seed,
      skinColor,
      hairColor,
      backgroundColor: bgColor,
      top,
      clothing,
      eyes,
      mouth
    });
    if (accessories && accessories !== 'none') {
      params.set('accessories', accessories);
      params.set('accessoriesProbability', '100');
    } else {
      params.set('accessoriesProbability', '0');
    }
    return `https://api.dicebear.com/9.x/avataaars/svg?${params.toString()}`;
  }, [seed, skinColor, hairColor, bgColor, top, clothing, accessories, eyes, mouth]);

  const randomizeBuilder = () => {
    const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
    setSeed(`bondly-${Math.floor(Math.random() * 9999)}`);
    setSkinColor(pick(SKIN_TONES));
    setHairColor(pick(HAIR_COLORS));
    setBgColor(pick(BG_COLORS));
    setTop(pick(TOPS));
    setClothing(pick(CLOTHING));
    setAccessories(pick(ACCESSORIES));
    setEyes(pick(EYES));
    setMouth(pick(MOUTHS));
  };

  const submitProfileUpdate = async (fields) => {
    setSaving(true);
    try {
      const fd = new FormData();
      Object.entries(fields).forEach(([k, v]) => {
        if (v !== undefined && v !== null) fd.append(k, v);
      });
      const data = await apiRequest('/api/users/profile', {
        method: 'PUT',
        body: fd
      });
      onSaved?.(data.user);
      onClose?.();
    } catch (err) {
      alert(err.message || 'Failed to update');
    } finally {
      setSaving(false);
    }
  };

  const activeGroupObj = MOOD_PRESET_GROUPS.find((g) => g.id === moodGroup) || MOOD_PRESET_GROUPS[0];

  if (cropFile) {
    return (
      <ImageCropModal
        file={cropFile}
        mode={mode}
        onCancel={() => setCropFile(null)}
        onConfirm={async (croppedFile) => {
          await submitProfileUpdate(mode === 'avatar' ? { avatar: croppedFile } : { cover: croppedFile });
          setCropFile(null);
        }}
      />
    );
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-card studio-modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3>Avatar &amp; Cover Studio</h3>
          <button type="button" className="icon-btn" onClick={onClose}>
            <X size={20} />
          </button>
        </div>

        <div className="modal-body">
          <div className="filter-tabs" style={{ marginBottom: '12px' }}>
            <button
              type="button"
              className={`filter-tab ${mode === 'avatar' ? 'active' : ''}`}
              onClick={() => setMode('avatar')}
            >
              Profile Avatar
            </button>
            <button
              type="button"
              className={`filter-tab ${mode === 'cover' ? 'active' : ''}`}
              onClick={() => setMode('cover')}
            >
              Cover Banner
            </button>
          </div>

          {mode === 'avatar' ? (
            <>
              <div className="sort-pills" style={{ marginBottom: '12px' }}>
                <button
                  type="button"
                  className={`sort-pill ${avatarTab === 'presets' ? 'active' : ''}`}
                  onClick={() => setAvatarTab('presets')}
                >
                  <Sparkles size={14} /> Mood &amp; Fashion Presets
                </button>
                <button
                  type="button"
                  className={`sort-pill ${avatarTab === 'builder' ? 'active' : ''}`}
                  onClick={() => setAvatarTab('builder')}
                >
                  <Sliders size={14} /> Real-Time Builder
                </button>
                <button
                  type="button"
                  className={`sort-pill ${avatarTab === 'upload' ? 'active' : ''}`}
                  onClick={() => setAvatarTab('upload')}
                >
                  <Upload size={14} /> Upload / Crop / Remove
                </button>
              </div>

              {avatarTab === 'presets' && (
                <div>
                  <div className="ml-mood-pills" style={{ marginBottom: '12px' }}>
                    {MOOD_PRESET_GROUPS.map((g) => (
                      <button
                        key={g.id}
                        type="button"
                        className={`ml-mood-pill ${moodGroup === g.id ? 'active' : ''}`}
                        onClick={() => setMoodGroup(g.id)}
                      >
                        {g.label}
                      </button>
                    ))}
                  </div>
                  <div className="preset-avatar-grid">
                    {activeGroupObj.items.map((item) => (
                      <button
                        key={item.label}
                        type="button"
                        className="preset-avatar-card"
                        disabled={saving}
                        onClick={() => submitProfileUpdate({ avatarUrl: item.url })}
                      >
                        <img src={item.url} alt={item.label} />
                        <span>{item.label}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {avatarTab === 'builder' && (
                <div className="avatar-builder-wrap">
                  <div className="avatar-builder-preview">
                    <img src={customAvatarUrl} alt="Custom Avatar" className="builder-live-img" />
                    <div style={{ display: 'flex', gap: '8px', marginTop: '10px' }}>
                      <button type="button" className="btn-secondary btn-sm" onClick={randomizeBuilder}>
                        <Shuffle size={14} /> Surprise Me
                      </button>
                      <button
                        type="button"
                        className="btn-primary btn-sm"
                        disabled={saving}
                        onClick={() => submitProfileUpdate({ avatarUrl: customAvatarUrl })}
                      >
                        {saving ? 'Saving...' : 'Use This Avatar'}
                      </button>
                    </div>
                  </div>

                  <div className="avatar-builder-controls">
                    <div className="builder-row">
                      <span>Skin Tone</span>
                      <div className="swatch-row">
                        {SKIN_TONES.map((c) => (
                          <button
                            key={c}
                            type="button"
                            className={`swatch-dot ${skinColor === c ? 'active' : ''}`}
                            style={{ background: `#${c}` }}
                            onClick={() => setSkinColor(c)}
                          />
                        ))}
                      </div>
                    </div>

                    <div className="builder-row">
                      <span>Hair Color</span>
                      <div className="swatch-row">
                        {HAIR_COLORS.map((c) => (
                          <button
                            key={c}
                            type="button"
                            className={`swatch-dot ${hairColor === c ? 'active' : ''}`}
                            style={{ background: `#${c}` }}
                            onClick={() => setHairColor(c)}
                          />
                        ))}
                      </div>
                    </div>

                    <div className="builder-row">
                      <span>Backdrop</span>
                      <div className="swatch-row">
                        {BG_COLORS.map((c) => (
                          <button
                            key={c}
                            type="button"
                            className={`swatch-dot ${bgColor === c ? 'active' : ''}`}
                            style={{ background: `#${c}` }}
                            onClick={() => setBgColor(c)}
                          />
                        ))}
                      </div>
                    </div>

                    <div className="builder-select-grid">
                      <label>
                        Hairstyle
                        <select value={top} onChange={(e) => setTop(e.target.value)}>
                          {TOPS.map((t) => <option key={t} value={t}>{t}</option>)}
                        </select>
                      </label>
                      <label>
                        Fashion Outfit
                        <select value={clothing} onChange={(e) => setClothing(e.target.value)}>
                          {CLOTHING.map((c) => <option key={c} value={c}>{c}</option>)}
                        </select>
                      </label>
                      <label>
                        Eyewear / Style
                        <select value={accessories} onChange={(e) => setAccessories(e.target.value)}>
                          {ACCESSORIES.map((a) => <option key={a} value={a}>{a}</option>)}
                        </select>
                      </label>
                      <label>
                        Expression
                        <select value={eyes} onChange={(e) => setEyes(e.target.value)}>
                          {EYES.map((ey) => <option key={ey} value={ey}>{ey}</option>)}
                        </select>
                      </label>
                      <label>
                        Mouth
                        <select value={mouth} onChange={(e) => setMouth(e.target.value)}>
                          {MOUTHS.map((m) => <option key={m} value={m}>{m}</option>)}
                        </select>
                      </label>
                    </div>
                  </div>
                </div>
              )}

              {avatarTab === 'upload' && (
                <div className="upload-manage-box">
                  <label className="upload-label">
                    <Upload size={18} />
                    <span>Upload Photo to Crop, Zoom &amp; Filter</span>
                    <input
                      type="file"
                      accept="image/*"
                      hidden
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) setCropFile(f);
                      }}
                    />
                  </label>
                  <button
                    type="button"
                    className="btn-secondary btn-full"
                    style={{ color: '#ef4444' }}
                    disabled={saving}
                    onClick={() => submitProfileUpdate({ removeAvatar: 'true' })}
                  >
                    <Trash2 size={16} /> Remove Current Profile Picture
                  </button>
                </div>
              )}
            </>
          ) : (
            <div className="cover-studio-body">
              <div className="upload-manage-box" style={{ marginBottom: '12px' }}>
                <label className="upload-label">
                  <ImageIcon size={18} />
                  <span>Upload Cover Photo (Crop, Zoom &amp; Adjust)</span>
                  <input
                    type="file"
                    accept="image/*"
                    hidden
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) submitProfileUpdate({ cover: f });
                    }}
                  />
                </label>
                <label className="btn-secondary btn-full" style={{ cursor: 'pointer', textAlign: 'center' }}>
                  <Upload size={16} /> Upload &amp; Crop Cover
                  <input
                    type="file"
                    accept="image/*"
                    hidden
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) setCropFile(f);
                    }}
                  />
                </label>
                <button
                  type="button"
                  className="btn-secondary btn-full"
                  style={{ color: '#ef4444' }}
                  disabled={saving}
                  onClick={() => submitProfileUpdate({ removeCover: 'true' })}
                >
                  <Trash2 size={16} /> Remove Cover Photo
                </button>
              </div>

              <h4 style={{ marginBottom: '8px' }}>Curated Mood &amp; Fashion Cover Presets</h4>
              <div className="cover-presets-grid">
                {COVER_PRESETS.map((c) => (
                  <button
                    key={c.label}
                    type="button"
                    className="cover-preset-card"
                    disabled={saving}
                    onClick={() => submitProfileUpdate({ coverUrl: c.url })}
                  >
                    <img src={c.url} alt={c.label} />
                    <span>{c.label}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
