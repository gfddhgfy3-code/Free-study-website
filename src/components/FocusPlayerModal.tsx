import { useEffect, useMemo, useState } from 'react';
import {
  Bookmark,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ListVideo,
  Loader2,
  NotebookPen,
  Play,
  X,
} from 'lucide-react';
import type { ActivePlayerContext, PlaylistItem, VideoResult } from '../types';

interface FocusPlayerModalProps {
  context: ActivePlayerContext | null;
  onClose: () => void;
  isSaved: (id: string) => boolean;
  onToggleSave: (item: VideoResult, examLabel?: string, chapterLabel?: string) => void;
  completedVideos: string[];
  onToggleVideoDone: (videoId: string) => void;
  notes: Record<string, string>;
  onUpdateNote: (itemId: string, text: string) => void;
  onSelectRelated: (item: VideoResult) => void;
}

export function FocusPlayerModal({
  context,
  onClose,
  isSaved,
  onToggleSave,
  completedVideos,
  onToggleVideoDone,
  notes,
  onUpdateNote,
  onSelectRelated,
}: FocusPlayerModalProps) {
  const [playlistItems, setPlaylistItems] = useState<PlaylistItem[]>([]);
  const [playlistTitle, setPlaylistTitle] = useState<string>('');
  const [playlistLoading, setPlaylistLoading] = useState(false);
  const [playlistError, setPlaylistError] = useState(false);
  const [activeLectureIdx, setActiveLectureIdx] = useState(0);
  const [activeTab, setActiveTab] = useState<'queue' | 'notes'>('queue');

  const item = context?.item ?? null;
  const isPlaylist = item?.kind === 'playlist' && Boolean(item.playlistId);

  // Lock body scroll and listen for Escape key while player is open
  useEffect(() => {
    if (!context) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [context, onClose]);

  // Fetch playlist lectures when opening a playlist
  useEffect(() => {
    if (!item || item.kind !== 'playlist' || !item.playlistId) {
      setPlaylistItems([]);
      setPlaylistTitle('');
      setPlaylistError(false);
      setActiveLectureIdx(0);
      return;
    }

    let cancelled = false;
    setPlaylistLoading(true);
    setPlaylistError(false);
    setActiveLectureIdx(0);

    fetch(`/api/youtube/playlist/${encodeURIComponent(item.playlistId)}`)
      .then((res) => {
        if (!res.ok) throw new Error('Failed to load playlist');
        return res.json();
      })
      .then((data) => {
        if (cancelled) return;
        const list = Array.isArray(data?.items) ? data.items : [];
        setPlaylistItems(list);
        setPlaylistTitle(data?.title || item.title);
      })
      .catch(() => {
        if (cancelled) return;
        setPlaylistError(true);
      })
      .finally(() => {
        if (!cancelled) setPlaylistLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [item]);

  const activeLecture = isPlaylist ? playlistItems[activeLectureIdx] ?? null : null;

  const currentVideoId = activeLecture?.videoId || item?.videoId || '';
  const currentTitle = activeLecture?.title || item?.title || '';
  const currentChannel = activeLecture?.channel || item?.channel || '';
  const noteKey = currentVideoId ? `vid_${currentVideoId}` : item?.id || '';

  const embedSrc = useMemo(() => {
    if (!item) return '';
    // Privacy-enhanced embedded playback only — zero outbound links
    const params = 'rel=0&modestbranding=1&iv_load_policy=3&playsinline=1&autoplay=1';
    if (activeLecture?.videoId) {
      return `https://www.youtube-nocookie.com/embed/${encodeURIComponent(
        activeLecture.videoId
      )}?${params}`;
    }
    if (isPlaylist && item.playlistId && (playlistError || (!playlistLoading && playlistItems.length === 0))) {
      return `https://www.youtube-nocookie.com/embed/videoseries?list=${encodeURIComponent(
        item.playlistId
      )}&${params}`;
    }
    if (item.videoId) {
      return `https://www.youtube-nocookie.com/embed/${encodeURIComponent(item.videoId)}?${params}`;
    }
    return '';
  }, [item, activeLecture, isPlaylist, playlistError, playlistLoading, playlistItems.length]);

  if (!context || !item) return null;

  const saved = isSaved(item.id);
  const doneKey = currentVideoId || item.id;
  const isDone = completedVideos.includes(doneKey);

  const completedInPlaylist = playlistItems.filter((p) =>
    completedVideos.includes(p.videoId)
  ).length;

  const canPrev = isPlaylist && activeLectureIdx > 0;
  const canNext = isPlaylist && activeLectureIdx < playlistItems.length - 1;

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col bg-[#0B1220]/95 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={currentTitle}
    >
      {/* Top Focus Header — zero outbound links */}
      <div className="flex items-center justify-between gap-4 border-b border-white/10 px-4 py-3 sm:px-6">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-300">
            {context.examLabel && <span>{context.examLabel}</span>}
            {context.chapterLabel && (
              <>
                <span aria-hidden="true" className="text-slate-500">
                  ·
                </span>
                <span>{context.chapterLabel}</span>
              </>
            )}
            <span aria-hidden="true" className="text-slate-500">
              ·
            </span>
            <span>{isPlaylist ? playlistTitle || 'Course Playlist' : 'One-Shot Video'}</span>
          </div>
          <h2 className="truncate font-display text-sm font-semibold text-white sm:text-base">
            {currentTitle}
          </h2>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3.5 text-xs font-medium text-white transition-colors hover:bg-white/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white whitespace-nowrap"
        >
          <X className="h-4 w-4" />
          <span>Close Player</span>
        </button>
      </div>

      {/* Main Two-Zone Study Stage */}
      <div className="mx-auto grid w-full max-w-[1440px] flex-1 grid-cols-1 gap-6 overflow-y-auto px-4 py-5 sm:px-6 lg:grid-cols-12 lg:overflow-hidden">
        {/* Left: Embedded Video Stage (8/12) */}
        <div className="flex flex-col lg:col-span-8 lg:overflow-y-auto lg:pr-1 dark-scroll">
          <div className="relative aspect-video w-full overflow-hidden rounded-xl bg-black ring-1 ring-white/10">
            {embedSrc ? (
              <iframe
                key={embedSrc}
                src={embedSrc}
                title={currentTitle}
                className="h-full w-full border-0"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                allowFullScreen
                referrerPolicy="strict-origin-when-cross-origin"
              />
            ) : (
              <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-slate-300">
                <Loader2 className="h-6 w-6 animate-spin" />
                <p className="text-sm">Loading lecture player...</p>
              </div>
            )}
          </div>

          {/* Below-Player Controls & Metadata */}
          <div className="mt-4 flex flex-col gap-4 border-b border-white/10 pb-5 sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0 flex-1">
              <h3 className="font-display text-lg font-semibold leading-snug text-white">
                {currentTitle}
              </h3>
              <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm text-slate-300">
                <span className="font-medium text-white/90">{currentChannel}</span>
                {activeLecture?.duration && (
                  <>
                    <span aria-hidden="true" className="text-slate-500">
                      ·
                    </span>
                    <span className="font-mono text-xs tabular-nums">
                      {activeLecture.duration}
                    </span>
                  </>
                )}
                {!isPlaylist && item.duration && (
                  <>
                    <span aria-hidden="true" className="text-slate-500">
                      ·
                    </span>
                    <span className="font-mono text-xs tabular-nums">{item.duration}</span>
                  </>
                )}
                {isPlaylist && playlistItems.length > 0 && (
                  <>
                    <span aria-hidden="true" className="text-slate-500">
                      ·
                    </span>
                    <span className="tabular-nums">
                      Lecture {activeLectureIdx + 1} of {playlistItems.length}
                    </span>
                  </>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {isPlaylist && playlistItems.length > 1 && (
                <div className="flex items-center gap-1 rounded-lg bg-white/5 p-1 ring-1 ring-white/10">
                  <button
                    type="button"
                    disabled={!canPrev}
                    onClick={() => setActiveLectureIdx((i) => Math.max(0, i - 1))}
                    aria-label="Previous lecture"
                    className="flex h-8 w-8 items-center justify-center rounded-md text-white transition-colors hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-35"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    disabled={!canNext}
                    onClick={() =>
                      setActiveLectureIdx((i) => Math.min(playlistItems.length - 1, i + 1))
                    }
                    aria-label="Next lecture"
                    className="flex h-8 w-8 items-center justify-center rounded-md text-white transition-colors hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-35"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              )}

              <button
                type="button"
                onClick={() => onToggleVideoDone(doneKey)}
                className={`inline-flex h-10 items-center gap-1.5 rounded-lg px-4 text-xs font-medium transition-colors whitespace-nowrap ${
                  isDone
                    ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                    : 'bg-white/10 text-white hover:bg-white/20'
                }`}
              >
                <CheckCircle2 className="h-4 w-4" />
                <span>{isDone ? 'Watched' : 'Mark Watched'}</span>
              </button>

              <button
                type="button"
                onClick={() => onToggleSave(item, context.examLabel, context.chapterLabel)}
                className={`inline-flex h-10 items-center gap-1.5 rounded-lg px-4 text-xs font-medium transition-colors whitespace-nowrap ${
                  saved
                    ? 'bg-white text-[#0F2942]'
                    : 'border border-white/15 bg-transparent text-white hover:bg-white/10'
                }`}
              >
                <Bookmark className={`h-4 w-4 ${saved ? 'fill-current' : ''}`} />
                <span>{saved ? 'Saved' : 'Save'}</span>
              </button>
            </div>
          </div>

          {/* Personal Quick Notes Panel (desktop below player, also accessible on right tab) */}
          <div className="mt-4 hidden lg:block">
            <label
              htmlFor="player-notes"
              className="mb-2 flex items-center gap-2 text-xs font-medium text-slate-300"
            >
              <NotebookPen className="h-3.5 w-3.5" />
              <span>Personal Study Notes (auto-saved on this device)</span>
            </label>
            <textarea
              id="player-notes"
              rows={3}
              value={notes[noteKey] ?? ''}
              onChange={(e) => onUpdateNote(noteKey, e.target.value)}
              placeholder="Write important formulas, tricks, timestamps (e.g. 24:10 short trick), or revision points..."
              className="w-full rounded-lg border border-white/15 bg-white/5 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-400 focus:border-white/40 focus:outline-none"
            />
          </div>
        </div>

        {/* Right: Playlist Lecture Queue OR Related Classes (4/12) */}
        <aside className="flex flex-col rounded-xl border border-white/10 bg-[#111A2C] lg:col-span-4 lg:overflow-hidden">
          <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setActiveTab('queue')}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  activeTab === 'queue'
                    ? 'bg-white text-[#0F2942]'
                    : 'text-slate-300 hover:bg-white/10 hover:text-white'
                }`}
              >
                {isPlaylist ? `Lectures (${playlistItems.length})` : 'More in Chapter'}
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('notes')}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors lg:hidden whitespace-nowrap ${
                  activeTab === 'notes'
                    ? 'bg-white text-[#0F2942]'
                    : 'text-slate-300 hover:bg-white/10 hover:text-white'
                }`}
              >
                Notes
              </button>
            </div>
            {isPlaylist && playlistItems.length > 0 && activeTab === 'queue' && (
              <span className="font-mono text-[11px] text-slate-300 tabular-nums">
                {completedInPlaylist}/{playlistItems.length} done
              </span>
            )}
          </div>

          {activeTab === 'notes' ? (
            <div className="flex flex-1 flex-col p-4">
              <label
                htmlFor="mobile-player-notes"
                className="mb-2 text-xs font-medium text-slate-300"
              >
                Personal Study Notes (auto-saved)
              </label>
              <textarea
                id="mobile-player-notes"
                rows={8}
                value={notes[noteKey] ?? ''}
                onChange={(e) => onUpdateNote(noteKey, e.target.value)}
                placeholder="Write formulas, tricks, or revision points..."
                className="w-full flex-1 rounded-lg border border-white/15 bg-white/5 px-3 py-2.5 text-sm text-white placeholder:text-slate-400 focus:border-white/40 focus:outline-none"
              />
            </div>
          ) : (
            <div className="flex-1 overflow-y-auto p-2 dark-scroll max-h-[420px] lg:max-h-none">
              {isPlaylist ? (
                playlistLoading ? (
                  <div className="flex flex-col items-center justify-center gap-2 py-12 text-slate-300">
                    <Loader2 className="h-5 w-5 animate-spin" />
                    <p className="text-xs">Loading chapter playlist...</p>
                  </div>
                ) : playlistError || playlistItems.length === 0 ? (
                  <div className="flex flex-col items-center justify-center gap-2 px-4 py-10 text-center text-slate-300">
                    <ListVideo className="h-6 w-6 text-slate-400" />
                    <p className="text-sm font-medium text-white">
                      Playlist loaded inside the player
                    </p>
                    <p className="text-xs leading-relaxed text-slate-400">
                      Use the playlist menu icon inside the video screen to jump between lectures.
                    </p>
                  </div>
                ) : (
                  <ul className="space-y-1">
                    {playlistItems.map((lec, idx) => {
                      const active = idx === activeLectureIdx;
                      const lecDone = completedVideos.includes(lec.videoId);
                      return (
                        <li key={`${lec.videoId}-${idx}`}>
                          <div
                            className={`flex items-start gap-2.5 rounded-lg p-2.5 transition-colors ${
                              active
                                ? 'bg-white/15 text-white'
                                : 'text-slate-200 hover:bg-white/5'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => setActiveLectureIdx(idx)}
                              className="flex min-w-0 flex-1 items-start gap-2.5 text-left"
                            >
                              <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center font-mono text-[11px] text-slate-400 tabular-nums">
                                {active ? (
                                  <Play className="h-3.5 w-3.5 fill-current text-white" />
                                ) : (
                                  String(lec.index).padStart(2, '0')
                                )}
                              </span>
                              <span className="min-w-0 flex-1">
                                <span
                                  className={`line-clamp-2 block text-[13px] leading-snug ${
                                    active ? 'font-semibold text-white' : 'font-medium'
                                  }`}
                                >
                                  {lec.title}
                                </span>
                                <span className="mt-0.5 block font-mono text-[11px] text-slate-400 tabular-nums">
                                  {lec.duration || 'Lecture'}
                                </span>
                              </span>
                            </button>
                            <button
                              type="button"
                              onClick={() => onToggleVideoDone(lec.videoId)}
                              aria-label={
                                lecDone ? 'Mark lecture unwatched' : 'Mark lecture watched'
                              }
                              className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md border transition-colors ${
                                lecDone
                                  ? 'border-emerald-500 bg-emerald-600 text-white'
                                  : 'border-white/15 text-slate-400 hover:border-white/40 hover:text-white'
                              }`}
                            >
                              <Check className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )
              ) : context.relatedItems.length === 0 ? (
                <p className="px-4 py-10 text-center text-xs text-slate-400">
                  No additional classes in this chapter.
                </p>
              ) : (
                <ul className="space-y-1">
                  {context.relatedItems
                    .filter((r) => r.id !== item.id)
                    .slice(0, 14)
                    .map((rel) => (
                      <li key={rel.id}>
                        <button
                          type="button"
                          onClick={() => onSelectRelated(rel)}
                          className="flex w-full items-start gap-3 rounded-lg p-2 text-left transition-colors hover:bg-white/5"
                        >
                          <div className="relative aspect-video w-28 shrink-0 overflow-hidden rounded-md bg-black">
                            {rel.thumbnail ? (
                              <img
                                src={rel.thumbnail}
                                alt={rel.title}
                                referrerPolicy="no-referrer"
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <div className="flex h-full w-full items-center justify-center text-slate-500">
                                <Play className="h-4 w-4" />
                              </div>
                            )}
                            {(rel.duration || rel.videoCountText) && (
                              <span className="absolute bottom-1 right-1 rounded bg-black/85 px-1 py-0.5 font-mono text-[10px] text-white tabular-nums">
                                {rel.kind === 'playlist'
                                  ? rel.videoCountText || 'List'
                                  : rel.duration}
                              </span>
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="line-clamp-2 text-[13px] font-medium leading-snug text-slate-100">
                              {rel.title}
                            </p>
                            <p className="mt-0.5 truncate text-[11.5px] text-slate-400">
                              {rel.channel}
                            </p>
                          </div>
                        </button>
                      </li>
                    ))}
                </ul>
              )}
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
