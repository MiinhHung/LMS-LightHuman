/**
 * How the course page can play a pasted video address:
 * - `embed`: the site's own player in a frame
 * - `file`: a video file our player can open, so watching it counts as progress
 * - `link`: anything else, opened in a new tab
 */
export interface VideoLink {
  kind: 'embed' | 'file' | 'link';
  url: string;
}

const YOUTUBE_ID = /^[\w-]{11}$/;

function youtubeId(url: URL): string | null {
  const [first, second] = url.pathname.split('/').filter(Boolean);
  const id =
    url.hostname === 'youtu.be'
      ? first
      : ['embed', 'shorts', 'live'].includes(first)
        ? second
        : url.searchParams.get('v');
  return id && YOUTUBE_ID.test(id) ? id : null;
}

function driveId(url: URL): string | null {
  return (
    url.pathname.match(/\/file\/d\/([\w-]+)/)?.[1] ?? url.searchParams.get('id')
  );
}

function vimeoUrl(url: URL): string | null {
  const [, id, hash] =
    url.pathname.match(/^\/(?:video\/)?(\d+)(?:\/(\w+))?/) ?? [];
  if (!id) return null;
  // Unlisted videos carry a second code that the player needs too
  const code = hash ?? url.searchParams.get('h');
  return `https://player.vimeo.com/video/${id}${code ? `?h=${code}` : ''}`;
}

/** Null when the text is not a web address. */
export function readVideoLink(text: string): VideoLink | null {
  let url: URL;
  try {
    url = new URL(text.trim());
  } catch {
    return null;
  }
  if (!/^https?:$/.test(url.protocol)) return null;

  const host = url.hostname.replace(/^(www|m|music)\./, '');
  if (['youtube.com', 'youtu.be', 'youtube-nocookie.com'].includes(host)) {
    const id = youtubeId(new URL(url.href.replace(url.hostname, host)));
    if (id) {
      return {
        kind: 'embed',
        url: `https://www.youtube-nocookie.com/embed/${id}`,
      };
    }
  }
  if (host === 'drive.google.com') {
    const id = driveId(url);
    if (id) {
      return {
        kind: 'embed',
        url: `https://drive.google.com/file/d/${id}/preview`,
      };
    }
  }
  if (host === 'vimeo.com' || host === 'player.vimeo.com') {
    const player = vimeoUrl(url);
    if (player) return { kind: 'embed', url: player };
  }
  const isFile = /\.(mp4|m4v|webm|mov|ogg|ogv)$/i.test(url.pathname);
  return { kind: isFile ? 'file' : 'link', url: url.href };
}
