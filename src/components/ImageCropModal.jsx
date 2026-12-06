import React, { useEffect, useRef, useState } from 'react';
import { RotateCw, FlipHorizontal, ZoomIn, Check, X } from 'lucide-react';

const QUICK_FILTERS = [
  { id: 'original', label: 'Original', brightness: 100, contrast: 100, saturate: 100, sepia: 0, grayscale: 0 },
  { id: 'vivid', label: 'Vivid', brightness: 105, contrast: 118, saturate: 138, sepia: 0, grayscale: 0 },
  { id: 'warm', label: 'Warm', brightness: 106, contrast: 105, saturate: 120, sepia: 25, grayscale: 0 },
  { id: 'bw', label: 'B&W', brightness: 105, contrast: 122, saturate: 0, sepia: 0, grayscale: 100 },
  { id: 'moody', label: 'Moody', brightness: 90, contrast: 126, saturate: 82, sepia: 10, grayscale: 0 }
];

export default function ImageCropModal({ file, mode = 'avatar', onCancel, onConfirm }) {
  const [imgUrl, setImgUrl] = useState('');
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [rotation, setRotation] = useState(0);
  const [flipX, setFlipX] = useState(false);
  const [brightness, setBrightness] = useState(100);
  const [contrast, setContrast] = useState(100);
  const [saturate, setSaturate] = useState(100);
  const [activeFilter, setActiveFilter] = useState('original');
  const [exporting, setExporting] = useState(false);

  const imgRef = useRef(null);
  const dragRef = useRef({ active: false, startX: 0, startY: 0, baseX: 0, baseY: 0 });

  useEffect(() => {
    if (!file) return;
    const url = typeof file === 'string' ? file : URL.createObjectURL(file);
    setImgUrl(url);
    return () => {
      if (typeof file !== 'string') URL.revokeObjectURL(url);
    };
  }, [file]);

  const applyQuickFilter = (f) => {
    setActiveFilter(f.id);
    setBrightness(f.brightness);
    setContrast(f.contrast);
    setSaturate(f.saturate);
  };

  const selectedFilterObj = QUICK_FILTERS.find((f) => f.id === activeFilter) || QUICK_FILTERS[0];
  const cssFilter = `brightness(${brightness}%) contrast(${contrast}%) saturate(${saturate}%) sepia(${selectedFilterObj.sepia}%) grayscale(${selectedFilterObj.grayscale}%)`;

  const onPointerDown = (e) => {
    e.currentTarget.setPointerCapture?.(e.pointerId);
    dragRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      baseX: pan.x,
      baseY: pan.y
    };
  };

  const onPointerMove = (e) => {
    if (!dragRef.current.active) return;
    setPan({
      x: dragRef.current.baseX + (e.clientX - dragRef.current.startX),
      y: dragRef.current.baseY + (e.clientY - dragRef.current.startY)
    });
  };

  const onPointerUp = () => {
    dragRef.current.active = false;
  };

  const handleSaveCrop = async () => {
    const img = imgRef.current;
    if (!img) return;
    setExporting(true);
    try {
      const outW = mode === 'avatar' ? 512 : 1200;
      const outH = mode === 'avatar' ? 512 : 420;
      const stageW = mode === 'avatar' ? 260 : 340;
      const stageH = mode === 'avatar' ? 260 : 119;

      const canvas = document.createElement('canvas');
      canvas.width = outW;
      canvas.height = outH;
      const ctx = canvas.getContext('2d');

      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 0, outW, outH);
      ctx.filter = cssFilter;

      const natW = img.naturalWidth || 512;
      const natH = img.naturalHeight || 512;
      const coverScale = Math.max(stageW / natW, stageH / natH);
      const scaleX = outW / stageW;
      const scaleY = outH / stageH;

      ctx.save();
      ctx.translate(outW / 2 + pan.x * scaleX, outH / 2 + pan.y * scaleY);
      ctx.rotate((rotation * Math.PI) / 180);
      ctx.scale((flipX ? -1 : 1) * zoom * coverScale * scaleX, zoom * coverScale * scaleY);
      ctx.drawImage(img, -natW / 2, -natH / 2, natW, natH);
      ctx.restore();

      const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.92));
      if (blob) {
        const outFile = new File([blob], `${mode}-${Date.now()}.jpg`, { type: 'image/jpeg' });
        await onConfirm(outFile);
      }
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={onCancel}>
      <div className="modal-card crop-modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3>{mode === 'avatar' ? 'Crop & Adjust Avatar' : 'Crop & Adjust Cover'}</h3>
          <button type="button" className="icon-btn" onClick={onCancel}>
            <X size={18} />
          </button>
        </div>

        <div className="modal-body crop-modal-body">
          <div
            className={`crop-stage ${mode === 'avatar' ? 'circle-stage' : 'banner-stage'}`}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
          >
            {imgUrl && (
              <img
                ref={imgRef}
                src={imgUrl}
                alt="Crop preview"
                crossOrigin="anonymous"
                draggable={false}
                style={{
                  filter: cssFilter,
                  transform: `translate(${pan.x}px, ${pan.y}px) rotate(${rotation}deg) scale(${flipX ? -zoom : zoom}, ${zoom})`
                }}
              />
            )}
          </div>
          <p className="muted" style={{ textAlign: 'center', fontSize: '0.78rem' }}>
            Drag photo to reposition · Pinch/Slide to zoom
          </p>

          <div className="crop-tools-row">
            <label className="crop-zoom-label">
              <ZoomIn size={15} />
              <input
                type="range"
                min="1"
                max="3"
                step="0.05"
                value={zoom}
                onChange={(e) => setZoom(Number(e.target.value))}
              />
            </label>
            <button type="button" className="btn-secondary btn-sm" onClick={() => setRotation((r) => (r + 90) % 360)}>
              <RotateCw size={14} /> Rotate
            </button>
            <button type="button" className="btn-secondary btn-sm" onClick={() => setFlipX((f) => !f)}>
              <FlipHorizontal size={14} /> Flip
            </button>
          </div>

          <div className="crop-filters-strip">
            {QUICK_FILTERS.map((f) => (
              <button
                key={f.id}
                type="button"
                className={`ml-mood-pill ${activeFilter === f.id ? 'active' : ''}`}
                onClick={() => applyQuickFilter(f)}
              >
                {f.label}
              </button>
            ))}
          </div>

          <div className="crop-adjust-sliders">
            <label>
              <span>Brightness ({brightness}%)</span>
              <input type="range" min="60" max="150" value={brightness} onChange={(e) => setBrightness(Number(e.target.value))} />
            </label>
            <label>
              <span>Contrast ({contrast}%)</span>
              <input type="range" min="60" max="150" value={contrast} onChange={(e) => setContrast(Number(e.target.value))} />
            </label>
            <label>
              <span>Saturation ({saturate}%)</span>
              <input type="range" min="0" max="180" value={saturate} onChange={(e) => setSaturate(Number(e.target.value))} />
            </label>
          </div>

          <div className="share-modal-actions">
            <button type="button" className="btn-ghost" onClick={onCancel}>
              Cancel
            </button>
            <button type="button" className="btn-primary" onClick={handleSaveCrop} disabled={exporting}>
              <Check size={16} /> {exporting ? 'Saving...' : 'Apply & Save'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
