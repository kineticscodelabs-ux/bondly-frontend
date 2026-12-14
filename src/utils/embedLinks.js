export function extractSocialEmbed(text) {
  if (!text || typeof text !== 'string') return null;

  // Match Instagram Post / Reel / TV URLs (including /<user>/reel/<code> and /share/reel/<code>)
  const igMatch = text.match(
    /https?:\/\/(?:www\.|m\.)?instagram\.com\/(?:(?:share\/)|(?:[A-Za-z0-9._]+\/))?(p|reel|reels|tv)\/([A-Za-z0-9_-]+)/i
  );
  if (igMatch) {
    const kind = igMatch[1].toLowerCase() === 'p' ? 'p' : 'reel';
    const code = igMatch[2];
    return {
      provider: 'instagram',
      label: kind === 'reel' ? 'Instagram Reel' : 'Instagram Post',
      originalUrl: igMatch[0],
      embedUrl: `https://www.instagram.com/${kind}/${code}/embed/`
    };
  }

  // Match opaque Instagram /share/<code> short links (resolved via backend redirect lookup)
  const igShareMatch = text.match(/https?:\/\/(?:www\.|m\.)?instagram\.com\/share\/([A-Za-z0-9_-]+)/i);
  if (igShareMatch) {
    return {
      provider: 'instagram',
      label: 'Instagram Share',
      originalUrl: igShareMatch[0],
      embedUrl: null,
      needsResolve: true
    };
  }

  // Match YouTube Watch, Shorts, Live, and youtu.be URLs
  const ytMatch = text.match(
    /https?:\/\/(?:www\.|m\.)?(?:youtube\.com\/(?:watch\?v=|shorts\/|live\/)|youtu\.be\/)([A-Za-z0-9_-]{6,})/i
  );
  if (ytMatch) {
    const videoId = ytMatch[1];
    return {
      provider: 'youtube',
      label: text.includes('/shorts/') ? 'YouTube Shorts' : 'YouTube Video',
      originalUrl: ytMatch[0],
      embedUrl: `https://www.youtube.com/embed/${videoId}`
    };
  }

  return null;
}
