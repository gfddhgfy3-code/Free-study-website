import { useState } from 'react';
import { ListVideo, Play } from 'lucide-react';
import type { VideoResult } from '../types';

interface VideoThumbnailProps {
  item: VideoResult;
  accentHex?: string;
}

export function VideoThumbnail({ item, accentHex = '#0F2942' }: VideoThumbnailProps) {
  const [failed, setFailed] = useState(false);

  const hasValidImage = Boolean(item.thumbnail) && !failed;
  const isPlaylist = item.kind === 'playlist';

  return (
    <div className="relative aspect-video w-full overflow-hidden rounded-lg bg-[#101828]">
      {hasValidImage ? (
        <img
          src={item.thumbnail}
          alt={item.title}
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="h-full w-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.03]"
        />
      ) : (
        <div
          className="flex h-full w-full flex-col justify-between p-4 text-white"
          style={{
            background: `linear-gradient(135deg, ${accentHex} 0%, #0F172A 100%)`,
          }}
        >
          <span className="text-xs font-medium text-white/75">
            {isPlaylist ? 'Course Playlist' : 'One-Shot Class'}
          </span>
          <p className="line-clamp-2 text-sm font-semibold leading-snug text-white">
            {item.title}
          </p>
        </div>
      )}

      {/* Subtle bottom scrim for crisp overlay legibility */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/75 via-black/30 to-transparent" />

      {/* Center play affordance on hover */}
      <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/0 transition-colors duration-200 group-hover:bg-black/25">
        <span className="flex h-11 w-11 scale-95 items-center justify-center rounded-full bg-white/95 text-[#0F2942] opacity-0 shadow-sm transition-all duration-200 group-hover:scale-100 group-hover:opacity-100">
          <Play className="ml-0.5 h-5 w-5 fill-current" />
        </span>
      </div>

      {/* Bottom-left subtle format indicator for playlists */}
      {isPlaylist && (
        <div className="absolute bottom-2.5 left-2.5 flex items-center gap-1.5 rounded bg-black/80 px-2 py-0.5 text-[11px] font-medium text-white">
          <ListVideo className="h-3.5 w-3.5" />
          <span>Playlist</span>
        </div>
      )}

      {/* Bottom-right duration / lecture count */}
      {(item.videoCountText || item.duration) && (
        <div className="absolute bottom-2.5 right-2.5 rounded bg-black/85 px-2 py-0.5 font-mono text-[11px] font-medium text-white tabular-nums">
          {isPlaylist
            ? item.videoCountText || 'Full Series'
            : item.duration}
        </div>
      )}
    </div>
  );
}
