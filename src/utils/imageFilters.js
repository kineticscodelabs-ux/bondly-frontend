export const INSTAGRAM_FILTERS = [
  { id: 'none', label: 'Normal', css: '' },
  { id: 'clarendon', label: 'Clarendon', css: 'contrast(1.2) saturate(1.35)' },
  { id: 'juno', label: 'Juno', css: 'sepia(0.15) contrast(1.15) saturate(1.5)' },
  { id: 'lark', label: 'Lark', css: 'brightness(1.08) contrast(0.92) saturate(1.2)' },
  { id: 'gingham', label: 'Gingham', css: 'brightness(1.05) sepia(0.22) contrast(0.9)' },
  { id: 'moon', label: 'Moon (B&W)', css: 'grayscale(1) contrast(1.2) brightness(1.05)' },
  { id: 'lofi', label: 'Lo-Fi', css: 'saturate(1.4) contrast(1.3)' },
  { id: 'warm', label: 'Warm', css: 'sepia(0.32) saturate(1.28)' },
  { id: 'vintage', label: 'Vintage', css: 'sepia(0.45) contrast(0.95) brightness(0.94)' },
  { id: 'cinema', label: 'Cinema', css: 'contrast(1.25) saturate(0.85) brightness(0.94)' }
];

export function buildFilterString(filterId, adj = { brightness: 100, contrast: 100, saturate: 100 }) {
  const base = INSTAGRAM_FILTERS.find((f) => f.id === filterId)?.css || '';
  const adjStr = `brightness(${adj.brightness / 100}) contrast(${adj.contrast / 100}) saturate(${adj.saturate / 100})`;
  return `${base} ${adjStr}`.trim();
}

export async function bakeFilteredImage(file, filterString) {
  if (!file || !file.type.startsWith('image/')) return file;
  if (!filterString || filterString === 'brightness(1) contrast(1) saturate(1)') return file;

  return new Promise((resolve) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = img.naturalWidth || img.width;
      canvas.height = img.naturalHeight || img.height;
      const ctx = canvas.getContext('2d');
      ctx.filter = filterString;
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      canvas.toBlob(
        (blob) => {
          if (!blob) return resolve(file);
          resolve(new File([blob], file.name.replace(/\.[^.]+$/, '.jpg'), { type: 'image/jpeg' }));
        },
        'image/jpeg',
        0.92
      );
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(file);
    };
    img.src = url;
  });
}
