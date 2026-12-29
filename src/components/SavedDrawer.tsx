import { useState } from 'react';
import { Bookmark, Clock, Play, Trash2, X } from 'lucide-react';
import { EXAM_TRACKS, getTotalChapters } from '../data/syllabus';
import type { HistoryEntry, SavedEntry, VideoResult } from '../types';

interface SavedDrawerProps {
  open: boolean;
  onClose: () => void;
  savedItems: SavedEntry[];
  history: HistoryEntry[];
  completedChapters: string[];
  onPlayItem: (item: VideoResult, examLabel?: string, chapterLabel?: string) => void;
  onRemoveSaved: (item: VideoResult) => void;
  onClearHistory: () => void;
}

export function SavedDrawer({
  open,
  onClose,
  savedItems,
  history,
  completedChapters,
  onPlayItem,
  onRemoveSaved,
  onClearHistory,
}: SavedDrawerProps) {
  const [tab, setTab] = useState<'saved' | 'history' | 'progress'>('saved');

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label="Saved classes and study progress">
      <button
        type="button"
        aria-label="Close saved drawer"
        onClick={onClose}
        className="fixed inset-0 bg-[#0F172A]/40 backdrop-blur-[1px]"
      />
      <div className="relative z-10 flex h-full w-full max-w-md flex-col bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-[#E4E7EC] px-5 py-4">
          <h2 className="font-display text-base font-semibold text-[#101828]">
            Study Shelf
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close drawer"
            className="flex h-8 w-8 items-center justify-center rounded-md text-[#475467] hover:bg-[#F2F4F7] hover:text-[#101828]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Segmented tabs */}
        <div className="border-b border-[#E4E7EC] px-5 py-3">
          <div className="grid grid-cols-3 gap-1 rounded-lg bg-[#F2F4F7] p-1">
            {(
              [
                { id: 'saved', label: `Saved (${savedItems.length})` },
                { id: 'history', label: `Recent (${history.length})` },
                { id: 'progress', label: 'Progress' },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`rounded-md py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  tab === t.id
                    ? 'bg-white text-[#101828] shadow-sm'
                    : 'text-[#475467] hover:text-[#101828]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4 thin-scroll">
          {tab === 'saved' && (
            savedItems.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-16 text-center">
                <Bookmark className="h-7 w-7 text-[#98A2B3]" />
                <p className="mt-3 text-sm font-medium text-[#101828]">No saved classes yet</p>
                <p className="mt-1 max-w-xs text-xs leading-relaxed text-[#475467]">
                  Bookmark any one-shot class or playlist to keep it ready for quick revision.
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-[#EAECF0]">
                {savedItems.map((entry) => (
                  <li key={entry.id} className="flex items-start gap-3 py-3.5 first:pt-0">
                    <button
                      type="button"
                      onClick={() => {
                        onPlayItem(entry, entry.examLabel, entry.chapterLabel);
                        onClose();
                      }}
                      className="flex min-w-0 flex-1 items-start gap-3 text-left group"
                    >
                      <div className="relative aspect-video w-24 shrink-0 overflow-hidden rounded-md bg-[#101828]">
                        {entry.thumbnail ? (
                          <img
                            src={entry.thumbnail}
                            alt={entry.title}
                            referrerPolicy="no-referrer"
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center text-white/60">
                            <Play className="h-4 w-4" />
                          </div>
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="line-clamp-2 text-[13px] font-semibold leading-snug text-[#101828] group-hover:text-[#0F2942]">
                          {entry.title}
                        </p>
                        <p className="mt-1 text-xs text-[#475467]">
                          {entry.channel}
                          {entry.chapterLabel ? ` · ${entry.chapterLabel}` : ''}
                        </p>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => onRemoveSaved(entry)}
                      aria-label="Remove saved item"
                      className="flex h-7 w-7 shrink-0 items-center justify-center rounded text-[#667085] hover:bg-[#F2F4F7] hover:text-[#991B1B]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            )
          )}

          {tab === 'history' && (
            history.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-16 text-center">
                <Clock className="h-7 w-7 text-[#98A2B3]" />
                <p className="mt-3 text-sm font-medium text-[#101828]">No watch history yet</p>
                <p className="mt-1 max-w-xs text-xs leading-relaxed text-[#475467]">
                  Videos and playlists you play appear here so you can continue anytime.
                </p>
              </div>
            ) : (
              <div>
                <div className="mb-3 flex justify-end">
                  <button
                    type="button"
                    onClick={onClearHistory}
                    className="text-xs font-medium text-[#475467] hover:text-[#991B1B]"
                  >
                    Clear history
                  </button>
                </div>
                <ul className="divide-y divide-[#EAECF0]">
                  {history.map((entry) => (
                    <li key={entry.id} className="py-3 first:pt-0">
                      <button
                        type="button"
                        onClick={() => {
                          onPlayItem(entry, entry.examLabel, entry.chapterLabel);
                          onClose();
                        }}
                        className="flex w-full items-start gap-3 text-left group"
                      >
                        <div className="relative aspect-video w-24 shrink-0 overflow-hidden rounded-md bg-[#101828]">
                          {entry.thumbnail ? (
                            <img
                              src={entry.thumbnail}
                              alt={entry.title}
                              referrerPolicy="no-referrer"
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <div className="flex h-full w-full items-center justify-center text-white/60">
                              <Play className="h-4 w-4" />
                            </div>
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="line-clamp-2 text-[13px] font-semibold leading-snug text-[#101828] group-hover:text-[#0F2942]">
                            {entry.title}
                          </p>
                          <p className="mt-1 text-xs text-[#475467]">
                            {entry.channel}
                            {entry.examLabel ? ` · ${entry.examLabel}` : ''}
                          </p>
                        </div>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )
          )}

          {tab === 'progress' && (
            <div className="space-y-6">
              <p className="text-xs leading-relaxed text-[#475467]">
                Track chapter completion across all four competitive exams. Everything is saved privately in your browser.
              </p>
              <div className="space-y-5">
                {EXAM_TRACKS.map((exam) => {
                  const total = getTotalChapters(exam);
                  const done = completedChapters.filter((k) =>
                    k.startsWith(`${exam.id}:`)
                  ).length;
                  const pct = total > 0 ? Math.round((done / total) * 100) : 0;
                  return (
                    <div key={exam.id} className="space-y-2">
                      <div className="flex items-baseline justify-between">
                        <div>
                          <p className="text-sm font-semibold text-[#101828]">{exam.name}</p>
                          <p className="text-xs text-[#475467]">{exam.subtitle}</p>
                        </div>
                        <span className="font-mono text-xs font-medium text-[#101828] tabular-nums">
                          {done}/{total} ({pct}%)
                        </span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-[#EAECF0]">
                        <div
                          className="h-full rounded-full transition-all duration-300"
                          style={{ width: `${pct}%`, backgroundColor: exam.accentHex }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
