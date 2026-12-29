import { useCallback, useEffect, useState } from 'react';
import type { HistoryEntry, SavedEntry, VideoResult } from '../types';

const STORAGE_KEY = 'parikshapath_study_state_v1';

interface PersistedState {
  completedChapters: string[];
  completedVideos: string[];
  savedItems: SavedEntry[];
  history: HistoryEntry[];
  notes: Record<string, string>;
}

const DEFAULT_STATE: PersistedState = {
  completedChapters: [],
  completedVideos: [],
  savedItems: [],
  history: [],
  notes: {},
};

function loadInitialState(): PersistedState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_STATE;
    const parsed = JSON.parse(raw) as Partial<PersistedState>;
    return {
      completedChapters: Array.isArray(parsed.completedChapters) ? parsed.completedChapters : [],
      completedVideos: Array.isArray(parsed.completedVideos) ? parsed.completedVideos : [],
      savedItems: Array.isArray(parsed.savedItems) ? parsed.savedItems : [],
      history: Array.isArray(parsed.history) ? parsed.history : [],
      notes: parsed.notes && typeof parsed.notes === 'object' ? parsed.notes : {},
    };
  } catch {
    return DEFAULT_STATE;
  }
}

export function useStudyStorage() {
  const [state, setState] = useState<PersistedState>(loadInitialState);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors gracefully
    }
  }, [state]);

  const toggleChapterDone = useCallback((chapterKey: string) => {
    setState((prev) => {
      const exists = prev.completedChapters.includes(chapterKey);
      return {
        ...prev,
        completedChapters: exists
          ? prev.completedChapters.filter((k) => k !== chapterKey)
          : [...prev.completedChapters, chapterKey],
      };
    });
  }, []);

  const toggleVideoDone = useCallback((videoId: string) => {
    setState((prev) => {
      const exists = prev.completedVideos.includes(videoId);
      return {
        ...prev,
        completedVideos: exists
          ? prev.completedVideos.filter((k) => k !== videoId)
          : [...prev.completedVideos, videoId],
      };
    });
  }, []);

  const toggleSaved = useCallback(
    (item: VideoResult, examLabel?: string, chapterLabel?: string) => {
      setState((prev) => {
        const exists = prev.savedItems.some((s) => s.id === item.id);
        if (exists) {
          return {
            ...prev,
            savedItems: prev.savedItems.filter((s) => s.id !== item.id),
          };
        }
        const entry: SavedEntry = {
          ...item,
          savedAt: Date.now(),
          examLabel,
          chapterLabel,
        };
        return {
          ...prev,
          savedItems: [entry, ...prev.savedItems].slice(0, 60),
        };
      });
    },
    []
  );

  const recordHistory = useCallback(
    (item: VideoResult, examLabel?: string, chapterLabel?: string) => {
      setState((prev) => {
        const filtered = prev.history.filter((h) => h.id !== item.id);
        const entry: HistoryEntry = {
          ...item,
          watchedAt: Date.now(),
          examLabel,
          chapterLabel,
        };
        return {
          ...prev,
          history: [entry, ...filtered].slice(0, 30),
        };
      });
    },
    []
  );

  const updateNote = useCallback((itemId: string, text: string) => {
    setState((prev) => {
      const nextNotes = { ...prev.notes };
      if (!text.trim()) {
        delete nextNotes[itemId];
      } else {
        nextNotes[itemId] = text;
      }
      return { ...prev, notes: nextNotes };
    });
  }, []);

  const clearHistory = useCallback(() => {
    setState((prev) => ({ ...prev, history: [] }));
  }, []);

  return {
    completedChapters: state.completedChapters,
    completedVideos: state.completedVideos,
    savedItems: state.savedItems,
    history: state.history,
    notes: state.notes,
    toggleChapterDone,
    toggleVideoDone,
    toggleSaved,
    recordHistory,
    updateNote,
    clearHistory,
  };
}
