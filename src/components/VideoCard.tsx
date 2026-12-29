import { Bookmark, Check } from 'lucide-react';
import type { VideoResult } from '../types';
import { VideoThumbnail } from './VideoThumbnail';

interface VideoCardProps {
  item: VideoResult;
  accentHex: string;
  isSaved: boolean;
  isCompleted: boolean;
  onPlay: (item: VideoResult) => void;
  onToggleSave: (item: VideoResult) => void;
}

export function VideoCard({
  item,
  accentHex,
  isSaved,
  isCompleted,
  onPlay,
  onToggleSave,
}: VideoCardProps) {
  const metaParts: string[] = [item.channel];
  if (item.kind === 'playlist') {
    metaParts.push(item.videoCountText || 'Complete playlist');
  } else {
    if (item.views) metaParts.push(item.views);
    if (item.publishedText) metaParts.push(item.publishedText);
  }

  return (
    <article className="group flex flex-col">
      <button
        type="button"
        onClick={() => onPlay(item)}
        className="w-full text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F2942] focus-visible:ring-offset-2 rounded-lg"
        aria-label={`Play ${item.title}`}
      >
        <VideoThumbnail item={item} accentHex={accentHex} />
      </button>

      <div className="mt-3 flex items-start justify-between gap-3">
        <button
          type="button"
          onClick={() => onPlay(item)}
          className="min-w-0 flex-1 text-left focus-visible:outline-none"
        >
          <h3 className="line-clamp-2 text-[15px] font-semibold leading-snug text-[#101828] transition-colors duration-150 group-hover:text-[#0F2942]">
            {item.title}
          </h3>
        </button>

        <button
          type="button"
          onClick={() => onToggleSave(item)}
          aria-label={isSaved ? 'Remove from saved' : 'Save for later'}
          title={isSaved ? 'Saved' : 'Save for later'}
          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-md border transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F2942] ${
            isSaved
              ? 'border-[#0F2942] bg-[#0F2942] text-white'
              : 'border-[#E4E7EC] bg-white text-[#475467] hover:border-[#0F2942]/40 hover:text-[#101828]'
          }`}
        >
          <Bookmark className={`h-3.5 w-3.5 ${isSaved ? 'fill-current' : ''}`} />
        </button>
      </div>

      {/* Quiet unboxed metadata row separated by middots */}
      <div className="mt-1.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[12.5px] leading-relaxed text-[#475467]">
        {metaParts.map((part, idx) => (
          <span key={idx} className="inline-flex items-center gap-1.5">
            {idx > 0 && (
              <span aria-hidden="true" className="text-[#98A2B3]">
                ·
              </span>
            )}
            <span className={idx === 0 ? 'font-medium text-[#344054]' : ''}>{part}</span>
          </span>
        ))}
        {isCompleted && (
          <span className="inline-flex items-center gap-1 font-medium text-[#065F46]">
            <span aria-hidden="true" className="text-[#98A2B3]">
              ·
            </span>
            <Check className="h-3.5 w-3.5" />
            Watched
          </span>
        )}
      </div>
    </article>
  );
}
