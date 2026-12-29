import express, { type Request, type Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';

// Basic in-memory cache (15 minutes TTL) so chapter switching feels instant
interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}
const CACHE_TTL_MS = 15 * 60 * 1000;
const MAX_CACHE_ENTRIES = 250;
const cache = new Map<string, CacheEntry<unknown>>();

function getCached<T>(key: string): T | null {
  const entry = cache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    cache.delete(key);
    return null;
  }
  return entry.value as T;
}

function setCached<T>(key: string, value: T): void {
  if (cache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = cache.keys().next().value;
    if (oldestKey) cache.delete(oldestKey);
  }
  cache.set(key, { value, expiresAt: Date.now() + CACHE_TTL_MS });
}

export interface VideoResult {
  id: string;
  kind: 'video' | 'playlist';
  videoId?: string;
  playlistId?: string;
  title: string;
  channel: string;
  duration?: string;
  views?: string;
  publishedText?: string;
  videoCountText?: string;
  videoCount?: number;
  thumbnail: string;
  isLive?: boolean;
}

export interface PlaylistItem {
  videoId: string;
  title: string;
  channel: string;
  duration: string;
  index: number;
  thumbnail: string;
}

const YT_HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
  'Accept-Language': 'en-IN,en;q=0.9,hi;q=0.8',
  Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
};

function extractInitialData(html: string): Record<string, any> | null {
  const marker = 'var ytInitialData = ';
  const start = html.indexOf(marker);
  if (start === -1) return null;
  const jsonStart = start + marker.length;
  const end = html.indexOf(';</script>', jsonStart);
  if (end === -1) return null;
  try {
    return JSON.parse(html.slice(jsonStart, end));
  } catch {
    return null;
  }
}

function parseDurationToSeconds(duration?: string): number {
  if (!duration) return 0;
  const parts = duration.split(':').map((p) => Number(p));
  if (parts.some((n) => Number.isNaN(n))) return 0;
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  return parts[0] || 0;
}

function parseVideoCount(text?: string): number | undefined {
  if (!text) return undefined;
  const cleaned = text.replace(/,/g, '');
  const match = cleaned.match(/(\d+)/);
  return match ? Number(match[1]) : undefined;
}

function cleanThumbnailUrl(url: string | undefined, fallbackVideoId?: string): string {
  if (fallbackVideoId && /^[a-zA-Z0-9_-]{11}$/.test(fallbackVideoId)) {
    return `https://i.ytimg.com/vi/${fallbackVideoId}/hqdefault.jpg`;
  }
  if (url && url.startsWith('https://i.ytimg.com/')) {
    return url;
  }
  return '';
}

function parseVideoRenderer(vr: any): VideoResult | null {
  const videoId = vr?.videoId;
  if (!videoId || typeof videoId !== 'string' || !/^[a-zA-Z0-9_-]{11}$/.test(videoId)) {
    return null;
  }

  const title =
    vr?.title?.runs?.map((r: any) => r?.text ?? '').join('') ||
    vr?.title?.simpleText ||
    '';
  if (!title) return null;

  const channel =
    vr?.ownerText?.runs?.[0]?.text ||
    vr?.shortBylineText?.runs?.[0]?.text ||
    vr?.longBylineText?.runs?.[0]?.text ||
    'Educational Channel';

  const duration =
    vr?.lengthText?.simpleText ||
    vr?.thumbnailOverlays?.find((o: any) => o?.thumbnailOverlayTimeStatusRenderer)
      ?.thumbnailOverlayTimeStatusRenderer?.text?.simpleText ||
    '';

  const isLive =
    duration.toUpperCase() === 'LIVE' ||
    Boolean(
      vr?.badges?.some(
        (b: any) => b?.metadataBadgeRenderer?.style === 'BADGE_STYLE_TYPE_LIVE_NOW'
      )
    );

  // Skip YouTube Shorts (vertical micro-videos < 90s when searching classes)
  const durationSeconds = parseDurationToSeconds(duration);
  if (!isLive && durationSeconds > 0 && durationSeconds < 90) {
    return null;
  }

  const views =
    vr?.shortViewCountText?.simpleText ||
    vr?.viewCountText?.simpleText ||
    vr?.viewCountText?.runs?.map((r: any) => r?.text ?? '').join('') ||
    undefined;

  const publishedText = vr?.publishedTimeText?.simpleText || undefined;

  return {
    id: `vid_${videoId}`,
    kind: 'video',
    videoId,
    title: title.trim(),
    channel: channel.trim(),
    duration: isLive ? 'LIVE' : duration || undefined,
    views,
    publishedText,
    thumbnail: cleanThumbnailUrl(vr?.thumbnail?.thumbnails?.at(-1)?.url, videoId),
    isLive,
  };
}

function parseLockupPlaylist(lv: any): VideoResult | null {
  const playlistId = lv?.contentId;
  if (!playlistId || typeof playlistId !== 'string' || !playlistId.startsWith('PL')) {
    return null;
  }
  const title = lv?.metadata?.lockupMetadataViewModel?.title?.content || '';
  if (!title) return null;

  const metadataRows =
    lv?.metadata?.lockupMetadataViewModel?.metadata?.contentMetadataViewModel
      ?.metadataRows || [];

  let channel = 'Educational Channel';
  const firstRowParts = metadataRows?.[0]?.metadataParts;
  if (Array.isArray(firstRowParts) && firstRowParts[0]?.text?.content) {
    channel = String(firstRowParts[0].text.content).trim();
  }

  const overlays =
    lv?.contentImage?.collectionThumbnailViewModel?.primaryThumbnail
      ?.thumbnailViewModel?.overlays || [];
  let videoCountText: string | undefined;
  for (const overlay of overlays) {
    const badges = overlay?.thumbnailOverlayBadgeViewModel?.thumbnailBadges;
    if (Array.isArray(badges)) {
      const badgeText = badges.find((b: any) => b?.thumbnailBadgeViewModel?.text)
        ?.thumbnailBadgeViewModel?.text;
      if (badgeText) {
        videoCountText = String(badgeText);
        break;
      }
    }
  }

  const thumbUrl =
    lv?.contentImage?.collectionThumbnailViewModel?.primaryThumbnail
      ?.thumbnailViewModel?.image?.sources?.[0]?.url;
  const thumbVideoMatch =
    typeof thumbUrl === 'string' ? thumbUrl.match(/\/vi\/([a-zA-Z0-9_-]{11})\//) : null;
  const fallbackVideoId = thumbVideoMatch ? thumbVideoMatch[1] : undefined;

  return {
    id: `pl_${playlistId}`,
    kind: 'playlist',
    playlistId,
    title: title.trim(),
    channel,
    videoCountText,
    videoCount: parseVideoCount(videoCountText),
    thumbnail: cleanThumbnailUrl(thumbUrl, fallbackVideoId),
  };
}

function parsePlaylistRenderer(pr: any): VideoResult | null {
  const playlistId = pr?.playlistId;
  if (!playlistId || typeof playlistId !== 'string' || !playlistId.startsWith('PL')) {
    return null;
  }
  const title = pr?.title?.simpleText || pr?.title?.runs?.[0]?.text || '';
  if (!title) return null;
  const channel =
    pr?.shortBylineText?.runs?.[0]?.text ||
    pr?.longBylineText?.runs?.[0]?.text ||
    'Educational Channel';
  const videoCount = Number(pr?.videoCount) || undefined;
  const videoCountText = videoCount ? `${videoCount} videos` : undefined;
  const thumbUrl = pr?.thumbnails?.[0]?.thumbnails?.at(-1)?.url;
  const thumbVideoMatch =
    typeof thumbUrl === 'string' ? thumbUrl.match(/\/vi\/([a-zA-Z0-9_-]{11})\//) : null;

  return {
    id: `pl_${playlistId}`,
    kind: 'playlist',
    playlistId,
    title: title.trim(),
    channel: channel.trim(),
    videoCountText,
    videoCount,
    thumbnail: cleanThumbnailUrl(thumbUrl, thumbVideoMatch?.[1]),
  };
}

async function fetchYouTubeSearch(
  query: string,
  kind: 'video' | 'playlist',
  options: { longOnly?: boolean; sortByDate?: boolean } = {}
): Promise<VideoResult[]> {
  // YouTube search filter protobuf tokens (sp=)
  // EgIQAQ== -> Videos only
  // EgIYAg== -> Videos > 20 minutes
  // EgIQAw== -> Playlists only
  // CAISAhAB -> Sort by upload date (Videos)
  let sp = 'EgIQAQ%3D%3D';
  if (kind === 'playlist') {
    sp = 'EgIQAw%3D%3D';
  } else if (options.longOnly) {
    sp = 'EgIYAg%3D%3D';
  } else if (options.sortByDate) {
    sp = 'CAISAhAB';
  }

  const url = `https://www.youtube.com/results?search_query=${encodeURIComponent(
    query
  )}&sp=${sp}`;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12000);

  try {
    const response = await fetch(url, {
      headers: YT_HEADERS,
      signal: controller.signal,
    });
    if (!response.ok) {
      throw new Error(`Upstream search returned ${response.status}`);
    }
    const html = await response.text();
    const data = extractInitialData(html);
    if (!data) return [];

    const sections =
      data?.contents?.twoColumnSearchResultsRenderer?.primaryContents
        ?.sectionListRenderer?.contents || [];

    const results: VideoResult[] = [];
    const seen = new Set<string>();

    for (const section of sections) {
      const items = section?.itemSectionRenderer?.contents || [];
      for (const item of items) {
        let parsed: VideoResult | null = null;
        if (kind === 'video' && item?.videoRenderer) {
          parsed = parseVideoRenderer(item.videoRenderer);
        } else if (kind === 'playlist') {
          if (item?.lockupViewModel) {
            parsed = parseLockupPlaylist(item.lockupViewModel);
          } else if (item?.playlistRenderer) {
            parsed = parsePlaylistRenderer(item.playlistRenderer);
          }
        }
        if (parsed && !seen.has(parsed.id)) {
          seen.add(parsed.id);
          results.push(parsed);
        }
      }
    }

    return results;
  } finally {
    clearTimeout(timeout);
  }
}

app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ status: 'ok' });
});

const VIDEO_PAGE_SUFFIXES: string[][] = [
  ['', 'full chapter marathon'],
  ['PYQ previous year questions', 'practice set'],
  ['basic to advance complete class', 'short tricks'],
  ['revision marathon class', 'important questions'],
  ['hindi medium class', 'solved paper'],
  ['top questions mock test', 'complete course'],
];

const PLAYLIST_PAGE_SUFFIXES: string[] = [
  '',
  'complete course playlist',
  'chapter wise full playlist',
  'free batch playlist',
  'PYQ marathon playlist',
  'basic to advance playlist',
];

function stripNoiseModifiers(query: string): string {
  return query
    .replace(/\b(one shot marathon|one shot|marathon|complete chapter|complete class|complete|playlist)\b/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function mergeUniqueResults(lists: VideoResult[][]): VideoResult[] {
  const seen = new Set<string>();
  const merged: VideoResult[] = [];
  for (const list of lists) {
    for (const item of list) {
      if (!seen.has(item.id)) {
        seen.add(item.id);
        merged.push(item);
      }
    }
  }
  return merged;
}

app.get('/api/youtube/search', async (req: Request, res: Response) => {
  const rawQuery = String(req.query.q ?? '').trim();
  const typeParam = String(req.query.type ?? 'all').toLowerCase();
  const durationParam = String(req.query.duration ?? 'any').toLowerCase();
  const sortParam = String(req.query.sort ?? 'relevance').toLowerCase();
  const rawPage = Number(req.query.page ?? 1);
  const page = Number.isFinite(rawPage) ? Math.min(Math.max(Math.floor(rawPage), 1), 6) : 1;

  if (!rawQuery || rawQuery.length > 200) {
    res.status(400).json({ error: 'Please provide a valid search query (1-200 characters).' });
    return;
  }

  const normalizedType =
    typeParam === 'video' || typeParam === 'playlist' ? typeParam : 'all';
  const longOnly = durationParam === 'long';
  const sortByDate = sortParam === 'date';

  const cacheKey = `search:v2:p${page}:${normalizedType}:${durationParam}:${sortParam}:${rawQuery.toLowerCase()}`;
  const cached = getCached<{ items: VideoResult[]; page: number; hasMore: boolean }>(cacheKey);
  if (cached) {
    res.json(cached);
    return;
  }

  try {
    const coreQuery = stripNoiseModifiers(rawQuery) || rawQuery;
    const suffixes = VIDEO_PAGE_SUFFIXES[page - 1] ?? VIDEO_PAGE_SUFFIXES[0];
    const plSuffix = PLAYLIST_PAGE_SUFFIXES[page - 1] ?? 'playlist';

    let items: VideoResult[] = [];

    if (normalizedType === 'all') {
      const qVideoA = page === 1 ? rawQuery : `${coreQuery} ${suffixes[0]}`.trim();
      const qVideoB = `${coreQuery} ${suffixes[1]}`.trim();
      const qPlaylist = `${coreQuery} ${plSuffix || 'playlist'}`.trim();

      const [videosA, videosB, playlists] = await Promise.all([
        fetchYouTubeSearch(qVideoA, 'video', { longOnly, sortByDate }),
        fetchYouTubeSearch(qVideoB, 'video', { longOnly, sortByDate }),
        fetchYouTubeSearch(qPlaylist, 'playlist'),
      ]);

      const combinedVideos = mergeUniqueResults([videosA, videosB]);
      const topPlaylists = playlists.slice(0, page === 1 ? 8 : 6);
      const topVideos = combinedVideos.slice(0, page === 1 ? 28 : 22);

      // Interleave playlists cleanly alongside videos
      const interleaved: VideoResult[] = [];
      let vIdx = 0;
      let pIdx = 0;
      while (vIdx < topVideos.length || pIdx < topPlaylists.length) {
        for (let k = 0; k < 5 && vIdx < topVideos.length; k++) {
          interleaved.push(topVideos[vIdx++]);
        }
        if (pIdx < topPlaylists.length) {
          interleaved.push(topPlaylists[pIdx++]);
        }
        if (vIdx >= topVideos.length && pIdx < topPlaylists.length) {
          interleaved.push(topPlaylists[pIdx++]);
        }
      }
      items = interleaved;
    } else if (normalizedType === 'playlist') {
      const plA = page === 1 ? rawQuery : `${coreQuery} ${plSuffix}`.trim();
      const plB =
        page === 1
          ? `${coreQuery} complete course playlist`
          : `${coreQuery} ${PLAYLIST_PAGE_SUFFIXES[page % PLAYLIST_PAGE_SUFFIXES.length]}`.trim();
      const [resA, resB] = await Promise.all([
        fetchYouTubeSearch(plA, 'playlist'),
        fetchYouTubeSearch(plB, 'playlist'),
      ]);
      items = mergeUniqueResults([resA, resB]).slice(0, 30);
    } else {
      const qVideoA = page === 1 ? rawQuery : `${coreQuery} ${suffixes[0]}`.trim();
      const qVideoB = `${coreQuery} ${suffixes[1]}`.trim();
      const [resA, resB] = await Promise.all([
        fetchYouTubeSearch(qVideoA, 'video', { longOnly, sortByDate }),
        fetchYouTubeSearch(qVideoB, 'video', { longOnly, sortByDate }),
      ]);
      items = mergeUniqueResults([resA, resB]).slice(0, 34);
    }

    const payload = {
      items,
      page,
      hasMore: page < VIDEO_PAGE_SUFFIXES.length && items.length >= 6,
    };
    setCached(cacheKey, payload);
    res.json(payload);
  } catch (err) {
    console.error('Search error:', err instanceof Error ? err.message : err);
    res.status(502).json({
      error: 'Unable to fetch classes right now. Please try again in a moment.',
    });
  }
});

app.get('/api/youtube/playlist/:playlistId', async (req: Request, res: Response) => {
  const playlistId = String(req.params.playlistId ?? '').trim();
  if (!/^PL[a-zA-Z0-9_-]{10,60}$/.test(playlistId)) {
    res.status(400).json({ error: 'Invalid playlist identifier.' });
    return;
  }

  const cacheKey = `playlist:${playlistId}`;
  const cached = getCached<{
    playlistId: string;
    title: string;
    channel: string;
    totalVideos: number;
    items: PlaylistItem[];
  }>(cacheKey);
  if (cached) {
    res.json(cached);
    return;
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12000);

  try {
    const response = await fetch(`https://www.youtube.com/playlist?list=${encodeURIComponent(playlistId)}`, {
      headers: YT_HEADERS,
      signal: controller.signal,
    });
    if (!response.ok) {
      throw new Error(`Playlist fetch returned ${response.status}`);
    }
    const html = await response.text();
    const data = extractInitialData(html);
    if (!data) {
      res.status(404).json({ error: 'Playlist details could not be loaded.' });
      return;
    }

    const headerTitle =
      data?.header?.pageHeaderRenderer?.pageTitle ||
      data?.header?.playlistHeaderRenderer?.title?.simpleText ||
      data?.metadata?.playlistMetadataRenderer?.title ||
      'Course Playlist';

    const headerChannel =
      data?.header?.playlistHeaderRenderer?.ownerText?.runs?.[0]?.text ||
      data?.header?.pageHeaderRenderer?.content?.pageHeaderViewModel?.metadata
        ?.contentMetadataViewModel?.metadataRows?.[0]?.metadataParts?.[0]?.text?.content ||
      'Educational Channel';

    const itemSectionContents =
      data?.contents?.twoColumnBrowseResultsRenderer?.tabs?.[0]?.tabRenderer?.content
        ?.sectionListRenderer?.contents?.[0]?.itemSectionRenderer?.contents || [];

    const classicContents =
      itemSectionContents?.[0]?.playlistVideoListRenderer?.contents || [];

    const items: PlaylistItem[] = [];
    const seenIds = new Set<string>();
    let idx = 1;

    // 1. Classic playlistVideoListRenderer format
    for (const entry of classicContents) {
      const v = entry?.playlistVideoRenderer;
      if (!v?.videoId || !/^[a-zA-Z0-9_-]{11}$/.test(v.videoId)) continue;
      if (seenIds.has(v.videoId)) continue;
      seenIds.add(v.videoId);
      const title =
        v?.title?.runs?.map((r: any) => r?.text ?? '').join('') ||
        v?.title?.simpleText ||
        `Lecture ${idx}`;
      items.push({
        videoId: v.videoId,
        title: title.trim(),
        channel: v?.shortBylineText?.runs?.[0]?.text || headerChannel,
        duration: v?.lengthText?.simpleText || '',
        index: idx++,
        thumbnail: cleanThumbnailUrl(v?.thumbnail?.thumbnails?.at(-1)?.url, v.videoId),
      });
    }

    // 2. Newer YouTube course playlist lockupViewModel format
    if (items.length === 0) {
      for (const entry of itemSectionContents) {
        const lv = entry?.lockupViewModel;
        const vid = lv?.contentId;
        if (!vid || typeof vid !== 'string' || !/^[a-zA-Z0-9_-]{11}$/.test(vid)) continue;
        if (seenIds.has(vid)) continue;
        seenIds.add(vid);
        const title =
          lv?.metadata?.lockupMetadataViewModel?.title?.content || `Lecture ${idx}`;
        const overlays = lv?.contentImage?.thumbnailViewModel?.overlays || [];
        let duration = '';
        for (const ov of overlays) {
          const badge =
            ov?.thumbnailBottomOverlayViewModel?.badges?.find(
              (b: any) => b?.thumbnailBadgeViewModel?.text
            )?.thumbnailBadgeViewModel?.text ||
            ov?.thumbnailOverlayBadgeViewModel?.thumbnailBadges?.find(
              (b: any) => b?.thumbnailBadgeViewModel?.text
            )?.thumbnailBadgeViewModel?.text;
          if (badge) {
            duration = String(badge);
            break;
          }
        }
        items.push({
          videoId: vid,
          title: String(title).trim(),
          channel: String(headerChannel).replace(/^by\s+/i, '').trim(),
          duration,
          index: idx++,
          thumbnail: cleanThumbnailUrl(undefined, vid),
        });
      }
    }

    const payload = {
      playlistId,
      title: String(headerTitle).trim(),
      channel: String(headerChannel).replace(/^by\s+/i, '').trim(),
      totalVideos: items.length,
      items,
    };

    setCached(cacheKey, payload);
    res.json(payload);
  } catch (err) {
    console.error('Playlist error:', err instanceof Error ? err.message : err);
    res.status(502).json({ error: 'Unable to load playlist lectures right now.' });
  } finally {
    clearTimeout(timeout);
  }
});

async function startServer() {
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`ParikshaPath server listening on http://localhost:${PORT}`);
  });
}

startServer();
