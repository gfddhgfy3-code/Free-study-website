export type ExamId = 'railway' | 'police' | 'ssc' | 'army';

export type ContentFilter = 'all' | 'video' | 'playlist';

export type SortMode = 'relevance' | 'long' | 'date';

export interface ChapterItem {
  id: string;
  title: string;
  hindiTitle?: string;
  query: string;
  playlistQuery?: string;
}

export interface SubjectItem {
  id: string;
  title: string;
  hindiTitle?: string;
  chapters: ChapterItem[];
}

export interface ExamTrack {
  id: ExamId;
  name: string;
  subtitle: string;
  shortDesc: string;
  examsList: string;
  image: string;
  accentHex: string;
  accentBgClass: string;
  accentTextClass: string;
  subjects: SubjectItem[];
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

export interface SavedEntry extends VideoResult {
  savedAt: number;
  examLabel?: string;
  chapterLabel?: string;
}

export interface HistoryEntry extends VideoResult {
  watchedAt: number;
  examLabel?: string;
  chapterLabel?: string;
}

export interface ActivePlayerContext {
  item: VideoResult;
  examLabel?: string;
  chapterLabel?: string;
  relatedItems: VideoResult[];
}
