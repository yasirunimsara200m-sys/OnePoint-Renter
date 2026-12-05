export const DEFAULT_VEHICLE_FALLBACK_IMAGE =
  'https://images.unsplash.com/photo-1558981403-c5f9899a28bc?auto=format&fit=crop&w=800&q=80';

/**
 * Normalizes any pasted photo link (direct URL, Google Images redirect,
 * Google Drive share link, Dropbox share link, Imgur page link, data URL,
 * or protocol-less domain) into a direct renderable image URL.
 */
export function normalizeImageUrl(rawUrl: string): string {
  if (!rawUrl) return '';
  let url = rawUrl.trim();
  if (!url) return '';

  // Allow base64 data URLs and blob/local paths directly
  if (url.startsWith('data:image/') || url.startsWith('blob:') || url.startsWith('/')) {
    return url;
  }

  // Handle protocol-relative URLs (//example.com/img.jpg)
  if (url.startsWith('//')) {
    url = `https:${url}`;
  } else if (!/^https?:\/\//i.test(url)) {
    url = `https://${url}`;
  }

  try {
    const parsed = new URL(url);

    // 1. Google Images search result URL (?imgurl=...)
    if (
      parsed.hostname.includes('google.') &&
      parsed.pathname.includes('/imgres') &&
      parsed.searchParams.get('imgurl')
    ) {
      return normalizeImageUrl(parsed.searchParams.get('imgurl') || '');
    }

    // 2. Google Drive sharing links -> direct googleusercontent image URL
    if (parsed.hostname.includes('drive.google.com')) {
      const fileMatch = parsed.pathname.match(/\/file\/d\/([^/]+)/);
      const idParam = parsed.searchParams.get('id');
      const fileId = fileMatch?.[1] || idParam;
      if (fileId) {
        return `https://lh3.googleusercontent.com/d/${fileId}`;
      }
    }

    // 3. Dropbox share links (?dl=0 -> ?raw=1)
    if (parsed.hostname.includes('dropbox.com')) {
      parsed.searchParams.delete('dl');
      parsed.searchParams.set('raw', '1');
      return parsed.toString();
    }

    // 4. Imgur page link (https://imgur.com/xyz -> https://i.imgur.com/xyz.jpg)
    if (
      (parsed.hostname === 'imgur.com' || parsed.hostname === 'www.imgur.com') &&
      !parsed.pathname.startsWith('/a/') &&
      !parsed.pathname.startsWith('/gallery/')
    ) {
      const id = parsed.pathname.replace(/^\/+/, '').split('/')[0];
      if (id && !id.includes('.')) {
        return `https://i.imgur.com/${id}.jpg`;
      }
    }

    return parsed.toString();
  } catch {
    return url;
  }
}

export function isExternalHttpUrl(url: string): boolean {
  return /^https?:\/\//i.test(url.trim());
}

export function getProxiedImageUrl(url: string): string {
  return `/api/image-proxy?url=${encodeURIComponent(url)}`;
}
