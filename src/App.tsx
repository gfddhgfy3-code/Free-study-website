import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bookmark,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronRight,
  Loader2,
  Menu,
  Play,
  Plus,
  RotateCcw,
  Search,
  X,
} from 'lucide-react';
import { EXAM_TRACKS, HERO_IMAGE, getExamById, getTotalChapters } from './data/syllabus';
import { useStudyStorage } from './hooks/useStudyStorage';
import { FocusPlayerModal } from './components/FocusPlayerModal';
import { SavedDrawer } from './components/SavedDrawer';
import { VideoCard } from './components/VideoCard';
import type {
  ActivePlayerContext,
  ContentFilter,
  ExamId,
  SortMode,
  VideoResult,
} from './types';

type TeacherPreset = 'all' | 'aditya-ranjan' | 'abhinay-sharma' | 'rwa-reasoning';

function buildSearchQuery(
  examName: string,
  subjectTitle: string,
  chapterQuery: string,
  contentFilter: ContentFilter,
  customSearch: string,
  teacherPreset: TeacherPreset
): string {
  if (customSearch.trim()) {
    return contentFilter === 'playlist' && !/playlist/i.test(customSearch)
      ? `${customSearch.trim()} playlist`
      : customSearch.trim();
  }
  const cleanedBase = chapterQuery
    .replace(/one shot marathon|one shot|marathon/gi, '')
    .trim();

  if (teacherPreset === 'aditya-ranjan') {
    const core = cleanedBase.replace(/aditya ranjan sir|rankers gurukul|vidyagram|abhinay maths|abhinay sharma|rojgar with ankit/gi, '').trim();
    if (contentFilter === 'playlist') {
      return `Aditya Ranjan Sir ${core} playlist`;
    }
    return `Aditya Ranjan Sir ${core} complete one shot Rankers Gurukul Vidyagram`;
  }

  if (teacherPreset === 'abhinay-sharma') {
    const core = cleanedBase.replace(/aditya ranjan sir|rankers gurukul|vidyagram|abhinay maths|abhinay sharma|rojgar with ankit/gi, '').trim();
    if (contentFilter === 'playlist') {
      return `Abhinay Maths Abhinay Sharma ${core} playlist`;
    }
    return `Abhinay Maths Abhinay Sharma ${core} short tricks complete one shot`;
  }

  if (teacherPreset === 'rwa-reasoning') {
    const core = cleanedBase.replace(/rojgar with ankit|rwa/gi, '').trim();
    if (contentFilter === 'playlist') {
      return `Rojgar with Ankit ${core} playlist`;
    }
    return `Rojgar with Ankit ${core} complete playlist`;
  }

  if (contentFilter === 'playlist') {
    return `${examName} ${subjectTitle} ${cleanedBase} playlist`;
  }
  return chapterQuery;
}

export default function App() {
  const [selectedExamId, setSelectedExamId] = useState<ExamId>('ssc');
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>('maths');
  const [selectedChapterId, setSelectedChapterId] = useState<string>('percentage');

  const [contentFilter, setContentFilter] = useState<ContentFilter>('all');
  const [sortMode, setSortMode] = useState<SortMode>('relevance');
  const [channelFilter, setChannelFilter] = useState<string>('all');
  const [teacherPreset, setTeacherPreset] = useState<TeacherPreset>('all');

  const [searchInput, setSearchInput] = useState('');
  const [activeCustomSearch, setActiveCustomSearch] = useState('');

  const [results, setResults] = useState<VideoResult[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [loadingMore, setLoadingMore] = useState<boolean>(false);
  const [page, setPage] = useState<number>(1);
  const [hasMore, setHasMore] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [retryCount, setRetryCount] = useState(0);

  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [savedDrawerOpen, setSavedDrawerOpen] = useState(false);
  const [playerContext, setPlayerContext] = useState<ActivePlayerContext | null>(null);

  const workspaceRef = useRef<HTMLElement | null>(null);

  const {
    completedChapters,
    completedVideos,
    savedItems,
    history,
    notes,
    toggleChapterDone,
    toggleVideoDone,
    toggleSaved,
    recordHistory,
    updateNote,
    clearHistory,
  } = useStudyStorage();

  const activeExam = useMemo(() => getExamById(selectedExamId), [selectedExamId]);
  const activeSubject = useMemo(
    () =>
      activeExam.subjects.find((s) => s.id === selectedSubjectId) ??
      activeExam.subjects[0],
    [activeExam, selectedSubjectId]
  );
  const activeChapter = useMemo(
    () =>
      activeSubject.chapters.find((c) => c.id === selectedChapterId) ??
      activeSubject.chapters[0],
    [activeSubject, selectedChapterId]
  );

  const chapterKey = `${activeExam.id}:${activeSubject.id}:${activeChapter.id}`;
  const isChapterDone = completedChapters.includes(chapterKey);

  // Switch exam track cleanly and default to its first subject & chapter
  const handleSelectExam = useCallback((examId: ExamId, scrollToWorkspace = false) => {
    const track = getExamById(examId);
    setSelectedExamId(examId);
    setSelectedSubjectId(track.subjects[0].id);
    setSelectedChapterId(track.subjects[0].chapters[0].id);
    setActiveCustomSearch('');
    setSearchInput('');
    setChannelFilter('all');
    if (track.subjects[0].id !== 'maths' && track.subjects[0].id !== 'reasoning') {
      setTeacherPreset('all');
    } else if (track.subjects[0].id === 'maths' && teacherPreset === 'rwa-reasoning') {
      setTeacherPreset('all');
    } else if (track.subjects[0].id === 'reasoning' && teacherPreset !== 'rwa-reasoning') {
      setTeacherPreset('all');
    }
    if (scrollToWorkspace && workspaceRef.current) {
      workspaceRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [teacherPreset]);

  const handleSelectSubject = useCallback(
    (subjectId: string) => {
      const subject = activeExam.subjects.find((s) => s.id === subjectId);
      if (!subject) return;
      setSelectedSubjectId(subject.id);
      setSelectedChapterId(subject.chapters[0].id);
      setActiveCustomSearch('');
      setChannelFilter('all');
      if (subject.id === 'maths' && teacherPreset === 'rwa-reasoning') {
        setTeacherPreset('all');
      } else if (subject.id === 'reasoning' && teacherPreset !== 'rwa-reasoning') {
        setTeacherPreset('all');
      } else if (subject.id !== 'maths' && subject.id !== 'reasoning') {
        setTeacherPreset('all');
      }
    },
    [activeExam, teacherPreset]
  );

  const handleSelectChapter = useCallback((chapterId: string) => {
    setSelectedChapterId(chapterId);
    setActiveCustomSearch('');
    setChannelFilter('all');
    setMobileSidebarOpen(false);
    if (workspaceRef.current && window.innerWidth < 1024) {
      workspaceRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, []);

  const handleSearchSubmit = useCallback(
    (e: React.FormEvent) => {
      e.preventDefault();
      const trimmed = searchInput.trim();
      setActiveCustomSearch(trimmed);
      setChannelFilter('all');
      setTeacherPreset('all');
      if (trimmed && workspaceRef.current) {
        workspaceRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    },
    [searchInput]
  );

  // Fetch initial batch (page 1) of real embedded videos & playlists from Express server
  useEffect(() => {
    const controller = new AbortController();
    const queryText = buildSearchQuery(
      activeExam.name,
      activeSubject.title,
      activeChapter.query,
      contentFilter,
      activeCustomSearch,
      teacherPreset
    );

    const params = new URLSearchParams({
      q: queryText,
      type: contentFilter,
      duration: sortMode === 'long' ? 'long' : 'any',
      sort: sortMode === 'date' ? 'date' : 'relevance',
      page: '1',
    });

    setLoading(true);
    setLoadingMore(false);
    setPage(1);
    setHasMore(false);
    setErrorMsg('');

    fetch(`/api/youtube/search?${params.toString()}`, {
      signal: controller.signal,
    })
      .then((res) => {
        if (!res.ok) throw new Error('Unable to load classes.');
        return res.json();
      })
      .then((data) => {
        const items = Array.isArray(data?.items) ? (data.items as VideoResult[]) : [];
        setResults(items);
        setHasMore(Boolean(data?.hasMore));
      })
      .catch((err) => {
        if (err?.name === 'AbortError') return;
        setErrorMsg(
          'Could not load classes right now. Please check connection and try again.'
        );
        setResults([]);
        setHasMore(false);
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      });

    return () => controller.abort();
  }, [
    activeExam.name,
    activeSubject.title,
    activeChapter.query,
    contentFilter,
    sortMode,
    activeCustomSearch,
    teacherPreset,
    retryCount,
  ]);

  const handleLoadMore = useCallback(() => {
    if (loadingMore || !hasMore) return;
    const nextPage = page + 1;
    const queryText = buildSearchQuery(
      activeExam.name,
      activeSubject.title,
      activeChapter.query,
      contentFilter,
      activeCustomSearch,
      teacherPreset
    );

    const params = new URLSearchParams({
      q: queryText,
      type: contentFilter,
      duration: sortMode === 'long' ? 'long' : 'any',
      sort: sortMode === 'date' ? 'date' : 'relevance',
      page: String(nextPage),
    });

    setLoadingMore(true);
    fetch(`/api/youtube/search?${params.toString()}`)
      .then((res) => {
        if (!res.ok) throw new Error('Unable to load more classes.');
        return res.json();
      })
      .then((data) => {
        const incoming = Array.isArray(data?.items) ? (data.items as VideoResult[]) : [];
        setResults((prev) => {
          const seen = new Set(prev.map((p) => p.id));
          const fresh = incoming.filter((item) => !seen.has(item.id));
          return [...prev, ...fresh];
        });
        setPage(nextPage);
        setHasMore(Boolean(data?.hasMore) && incoming.length > 0);
      })
      .catch(() => {
        setHasMore(false);
      })
      .finally(() => {
        setLoadingMore(false);
      });
  }, [
    loadingMore,
    hasMore,
    page,
    activeExam.name,
    activeSubject.title,
    activeChapter.query,
    contentFilter,
    activeCustomSearch,
    teacherPreset,
    sortMode,
  ]);

  const availableChannels = useMemo(() => {
    const counts = new Map<string, number>();
    for (const item of results) {
      if (item.channel) {
        counts.set(item.channel, (counts.get(item.channel) ?? 0) + 1);
      }
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 12)
      .map(([name]) => name);
  }, [results]);

  const filteredResults = useMemo(() => {
    if (channelFilter === 'all') return results;
    return results.filter((r) => r.channel === channelFilter);
  }, [results, channelFilter]);

  const isSavedCheck = useCallback(
    (id: string) => savedItems.some((s) => s.id === id),
    [savedItems]
  );

  const openPlayer = useCallback(
    (item: VideoResult, examLabel?: string, chapterLabel?: string) => {
      const resolvedExam = examLabel ?? (activeCustomSearch ? 'Search Results' : activeExam.name);
      const resolvedChapter =
        chapterLabel ?? (activeCustomSearch ? activeCustomSearch : activeChapter.title);
      recordHistory(item, resolvedExam, resolvedChapter);
      setPlayerContext({
        item,
        examLabel: resolvedExam,
        chapterLabel: resolvedChapter,
        relatedItems: filteredResults,
      });
    },
    [activeCustomSearch, activeExam.name, activeChapter.title, filteredResults, recordHistory]
  );

  const totalExamChapters = getTotalChapters(activeExam);
  const completedExamChapters = completedChapters.filter((k) =>
    k.startsWith(`${activeExam.id}:`)
  ).length;

  return (
    <div className="min-h-screen bg-[#F6F7F9] text-[#101828]">
      {/* Top Bar Contract: exactly 3 zones separated by gap-8 */}
      <header className="sticky top-0 z-30 border-b border-[#E4E7EC] bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-8 px-4 sm:px-6 lg:px-8">
          {/* Zone 1: Logo + wordmark */}
          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            className="inline-flex items-center gap-2.5 font-display text-lg font-bold tracking-tight text-[#0F2942] whitespace-nowrap shrink-0 focus-visible:outline-none"
          >
            <img
              src="/assets/aistudio/IMG_20261130_172530_485_cebf52e1.webp"
              alt="ParikshaPath logo"
              className="h-9 w-9 shrink-0 rounded-full object-cover object-[50%_34%] ring-1 ring-[#E4E7EC]"
            />
            <span>ParikshaPath</span>
          </button>

          {/* Zone 2: 5 concise single-line nav links */}
          <nav
            aria-label="Exam categories"
            className="hidden items-center gap-6 text-sm font-medium text-[#475467] md:flex"
          >
            <button
              type="button"
              onClick={() => {
                setActiveCustomSearch('');
                setSearchInput('');
                workspaceRef.current?.scrollIntoView({ behavior: 'smooth' });
              }}
              className="transition-colors hover:text-[#0F2942] whitespace-nowrap shrink-0"
            >
              All Exams
            </button>
            {EXAM_TRACKS.map((track) => {
              const active = selectedExamId === track.id && !activeCustomSearch;
              return (
                <button
                  key={track.id}
                  type="button"
                  onClick={() => handleSelectExam(track.id, true)}
                  className={`relative py-1 transition-colors whitespace-nowrap shrink-0 ${
                    active ? 'font-semibold text-[#0F2942]' : 'hover:text-[#0F2942]'
                  }`}
                >
                  {track.name}
                  {active && (
                    <span
                      className="absolute inset-x-0 -bottom-[19px] h-[2px]"
                      style={{ backgroundColor: track.accentHex }}
                    />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 primary action */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setSavedDrawerOpen(true)}
              className="inline-flex h-9 items-center gap-2 rounded-lg bg-[#0F2942] px-4 text-xs font-medium text-white transition-colors hover:bg-[#173A5C] whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F2942] focus-visible:ring-offset-2"
            >
              <Bookmark className="h-3.5 w-3.5" />
              <span>{savedItems.length > 0 ? `Saved (${savedItems.length})` : 'Saved'}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Editorial Hero Split + 4-Column Exam Track Row */}
      <section className="border-b border-[#E4E7EC] bg-white">
        <div className="mx-auto max-w-[1440px] px-4 py-8 sm:px-6 lg:px-8 lg:py-10">
          <div className="grid grid-cols-1 items-stretch gap-8 lg:grid-cols-12">
            {/* Left Copy & Search */}
            <div className="flex flex-col justify-center lg:col-span-7">
              <p className="text-xs font-medium text-[#475467]">
                Free Competitive Exam Library · Railway · Police · SSC · Army
              </p>
              <h1
                className="mt-3 max-w-2xl font-display font-bold tracking-tight text-[#101828]"
                style={{
                  fontSize: 'clamp(1.9rem, 3.2vw, 2.85rem)',
                  lineHeight: 1.12,
                  textWrap: 'balance',
                }}
              >
                Chapter-wise free videos and full playlists — played right here.
              </h1>
              <p className="mt-3 max-w-xl text-[15px] leading-relaxed text-[#475467]">
                Har subject, har chapter, aur sabhi top free teachers ki One-Shot classes aur complete playlists ek jagah. Seedha isi page par padhein — bina kisi external link ke.
              </p>

              {/* Single-row inline search form */}
              <form
                onSubmit={handleSearchSubmit}
                className="mt-6 flex w-full max-w-xl items-center gap-2 rounded-xl border border-[#D0D5DD] bg-[#F9FAFB] p-1.5 transition-colors focus-within:border-[#0F2942] focus-within:bg-white"
              >
                <Search className="ml-2.5 h-4 w-4 shrink-0 text-[#667085]" />
                <input
                  type="text"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder="Search any chapter, exam, or teacher (e.g. UP Police Hindi, Khan Sir Biology)..."
                  className="min-w-0 flex-1 bg-transparent px-1 py-2 text-sm text-[#101828] placeholder:text-[#667085] focus:outline-none"
                />
                {searchInput && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchInput('');
                      setActiveCustomSearch('');
                    }}
                    aria-label="Clear search"
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-[#667085] hover:bg-[#EAECF0] hover:text-[#101828]"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
                <button
                  type="submit"
                  className="h-9 shrink-0 rounded-lg bg-[#0F2942] px-4 text-xs font-medium text-white transition-colors hover:bg-[#173A5C] whitespace-nowrap"
                >
                  Search
                </button>
              </form>

              {/* Quiet quick-search suggestions */}
              <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#667085]">
                <span>Popular:</span>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedExamId('ssc');
                    setSelectedSubjectId('maths');
                    setSelectedChapterId('percentage');
                    setActiveCustomSearch('');
                    setSearchInput('');
                    setChannelFilter('all');
                    setTeacherPreset('aditya-ranjan');
                    workspaceRef.current?.scrollIntoView({ behavior: 'smooth' });
                  }}
                  className="font-semibold text-[#0F2942] underline-offset-2 hover:underline"
                >
                  Aditya Ranjan Sir Maths
                </button>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedExamId('ssc');
                    setSelectedSubjectId('maths');
                    setSelectedChapterId('abhinay-tricks');
                    setActiveCustomSearch('');
                    setSearchInput('');
                    setChannelFilter('all');
                    setTeacherPreset('abhinay-sharma');
                    workspaceRef.current?.scrollIntoView({ behavior: 'smooth' });
                  }}
                  className="font-semibold text-[#0F2942] underline-offset-2 hover:underline"
                >
                  Abhinay Sir Tricks &amp; Maths
                </button>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedExamId('police');
                    setSelectedSubjectId('reasoning');
                    setSelectedChapterId('rwa-upp-reasoning');
                    setContentFilter('playlist');
                    setActiveCustomSearch('');
                    setSearchInput('');
                    setChannelFilter('all');
                    setTeacherPreset('rwa-reasoning');
                    workspaceRef.current?.scrollIntoView({ behavior: 'smooth' });
                  }}
                  className="font-semibold text-[#0F2942] underline-offset-2 hover:underline"
                >
                  RWA Reasoning Playlists
                </button>
                {[
                  'Railway Group D Science marathon',
                  'UP Police Hindi Varnmala',
                  'Army Agniveer GK marathon',
                ].map((sample) => (
                  <span key={sample} className="inline-flex items-center gap-2">
                    <span aria-hidden="true">·</span>
                    <button
                      type="button"
                      onClick={() => {
                        setTeacherPreset('all');
                        setSearchInput(sample);
                        setActiveCustomSearch(sample);
                        workspaceRef.current?.scrollIntoView({ behavior: 'smooth' });
                      }}
                      className="text-[#344054] underline-offset-2 hover:text-[#0F2942] hover:underline"
                    >
                      {sample}
                    </button>
                  </span>
                ))}
              </div>
            </div>

            {/* Right Editorial Photography */}
            <div className="hidden lg:col-span-5 lg:block">
              <div className="relative h-full min-h-[260px] w-full overflow-hidden rounded-xl bg-[#101828]">
                <img
                  src={HERO_IMAGE}
                  alt="Quiet sunlit study desk with mathematics notebooks for competitive exam preparation"
                  className="h-full w-full object-cover"
                />
                <div className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-black/70 via-black/25 to-transparent" />
                <div className="absolute bottom-4 left-4 right-4 flex items-end justify-between text-white">
                  <div>
                    <p className="text-xs text-white/80">Embedded Focus Player</p>
                    <p className="font-display text-sm font-semibold">
                      Zero distractions. Chapter notes saved locally.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Full-width 4-Column Exam Track Selector Row */}
          <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {EXAM_TRACKS.map((track) => {
              const isSelected = selectedExamId === track.id && !activeCustomSearch;
              const total = getTotalChapters(track);
              const done = completedChapters.filter((k) =>
                k.startsWith(`${track.id}:`)
              ).length;

              return (
                <button
                  key={track.id}
                  type="button"
                  onClick={() => handleSelectExam(track.id, true)}
                  className={`group relative overflow-hidden rounded-xl text-left transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F2942] focus-visible:ring-offset-2 ${
                    isSelected
                      ? 'ring-2 ring-[#0F2942] ring-offset-2'
                      : 'ring-1 ring-[#E4E7EC] hover:ring-[#98A2B3]'
                  }`}
                >
                  <div className="relative aspect-[16/9] w-full overflow-hidden bg-[#101828]">
                    <img
                      src={track.image}
                      alt={`${track.name} competitive exam preparation`}
                      className="h-full w-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.04]"
                    />
                    <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/85 via-black/35 to-black/10" />

                    <div className="absolute inset-x-0 bottom-0 p-3.5 text-white">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-display text-base font-bold tracking-tight">
                          {track.name}
                        </span>
                        <span className="font-mono text-[11px] text-white/85 tabular-nums">
                          {done > 0 ? `${done}/${total} done` : `${total} chapters`}
                        </span>
                      </div>
                      <p className="mt-0.5 truncate text-xs text-white/80">
                        {track.subtitle}
                      </p>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Main Two-Zone Chapter-Wise Study Explorer */}
      <main
        ref={workspaceRef}
        className="mx-auto max-w-[1440px] scroll-mt-16 px-4 py-8 sm:px-6 lg:px-8"
      >
        {/* Mobile Exam + Chapter Trigger */}
        <div className="mb-5 flex items-center justify-between gap-3 lg:hidden">
          <div className="flex flex-1 gap-1 overflow-x-auto rounded-lg bg-[#EAECF0] p-1">
            {EXAM_TRACKS.map((track) => (
              <button
                key={track.id}
                type="button"
                onClick={() => handleSelectExam(track.id)}
                className={`flex-1 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  selectedExamId === track.id && !activeCustomSearch
                    ? 'bg-white text-[#101828] shadow-sm'
                    : 'text-[#475467]'
                }`}
              >
                {track.name}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => setMobileSidebarOpen(true)}
            className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg border border-[#D0D5DD] bg-white px-3 text-xs font-medium text-[#101828]"
          >
            <Menu className="h-4 w-4" />
            <span>Chapters</span>
          </button>
        </div>

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          {/* Left Syllabus Sidebar (3/12 desktop) */}
          <aside className="hidden lg:col-span-3 lg:block">
            <div className="sticky top-24 flex max-h-[calc(100vh-7.5rem)] flex-col overflow-hidden rounded-xl border border-[#E4E7EC] bg-white">
              {/* Exam header & progress */}
              <div className="border-b border-[#EAECF0] p-4">
                <div className="flex items-baseline justify-between gap-2">
                  <h2 className="font-display text-base font-bold text-[#101828]">
                    {activeExam.name} Syllabus
                  </h2>
                  <span className="font-mono text-xs text-[#475467] tabular-nums">
                    {completedExamChapters}/{totalExamChapters}
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-[#667085]">{activeExam.examsList}</p>
                <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-[#EAECF0]">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{
                      width: `${
                        totalExamChapters > 0
                          ? Math.round((completedExamChapters / totalExamChapters) * 100)
                          : 0
                      }%`,
                      backgroundColor: activeExam.accentHex,
                    }}
                  />
                </div>
              </div>

              {/* Scrollable Subject Tabs & Chapter List */}
              <div className="flex-1 overflow-y-auto p-3 thin-scroll">
                <p className="mb-2 px-2 text-[11px] font-semibold text-[#667085]">
                  Subjects
                </p>
                <div className="space-y-0.5">
                  {activeExam.subjects.map((subject) => {
                    const isSubjActive = subject.id === activeSubject.id;
                    const subjDone = subject.chapters.filter((ch) =>
                      completedChapters.includes(`${activeExam.id}:${subject.id}:${ch.id}`)
                    ).length;

                    return (
                      <button
                        key={subject.id}
                        type="button"
                        onClick={() => handleSelectSubject(subject.id)}
                        className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-sm transition-colors ${
                          isSubjActive
                            ? 'bg-[#0F2942] font-semibold text-white'
                            : 'font-medium text-[#344054] hover:bg-[#F2F4F7]'
                        }`}
                      >
                        <span className="truncate">{subject.title}</span>
                        <span
                          className={`font-mono text-[11px] shrink-0 tabular-nums ${
                            isSubjActive ? 'text-white/80' : 'text-[#667085]'
                          }`}
                        >
                          {subjDone > 0 ? `${subjDone}/${subject.chapters.length}` : subject.chapters.length}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div className="my-4 border-t border-[#EAECF0]" />

                <div className="mb-2 flex items-center justify-between px-2">
                  <p className="text-[11px] font-semibold text-[#667085]">
                    {activeSubject.title} Chapters
                  </p>
                  {activeSubject.hindiTitle && (
                    <span className="text-[11px] text-[#667085]">
                      {activeSubject.hindiTitle}
                    </span>
                  )}
                </div>
                <ul className="space-y-0.5">
                  {activeSubject.chapters.map((ch, idx) => {
                    const isChActive =
                      !activeCustomSearch && ch.id === activeChapter.id;
                    const chDone = completedChapters.includes(
                      `${activeExam.id}:${activeSubject.id}:${ch.id}`
                    );
                    return (
                      <li key={ch.id}>
                        <button
                          type="button"
                          onClick={() => handleSelectChapter(ch.id)}
                          className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-[13px] transition-colors ${
                            isChActive
                              ? 'bg-[#F2F4F7] font-semibold text-[#0F2942]'
                              : 'text-[#475467] hover:bg-[#F9FAFB] hover:text-[#101828]'
                          }`}
                        >
                          <span className="flex min-w-0 items-center gap-2">
                            <span className="font-mono text-[11px] text-[#98A2B3] tabular-nums shrink-0">
                              {String(idx + 1).padStart(2, '0')}
                            </span>
                            <span className="truncate">{ch.title}</span>
                          </span>
                          {chDone && (
                            <Check className="h-3.5 w-3.5 shrink-0 text-[#065F46]" />
                          )}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            </div>
          </aside>

          {/* Right Main Video & Playlist Stage (9/12) */}
          <section className="lg:col-span-9">
            {/* Stage Header */}
            <div className="flex flex-col gap-4 border-b border-[#E4E7EC] pb-5 sm:flex-row sm:items-end sm:justify-between">
              <div className="min-w-0">
                {activeCustomSearch ? (
                  <>
                    <div className="flex items-center gap-1.5 text-xs text-[#667085]">
                      <span>Search Results</span>
                      <ChevronRight className="h-3.5 w-3.5" />
                      <button
                        type="button"
                        onClick={() => {
                          setActiveCustomSearch('');
                          setSearchInput('');
                        }}
                        className="font-medium text-[#0F2942] hover:underline"
                      >
                        Back to {activeExam.name} syllabus
                      </button>
                    </div>
                    <h2 className="mt-1 font-display text-2xl font-bold tracking-tight text-[#101828]">
                      {activeCustomSearch}
                    </h2>
                  </>
                ) : (
                  <>
                    <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-[#667085]">
                      <span>{activeExam.name}</span>
                      <span aria-hidden="true">·</span>
                      <span>{activeSubject.title}</span>
                      {activeChapter.hindiTitle && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{activeChapter.hindiTitle}</span>
                        </>
                      )}
                      {teacherPreset !== 'all' && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-semibold text-[#0F2942]">
                            {teacherPreset === 'aditya-ranjan'
                              ? 'Aditya Ranjan Sir'
                              : teacherPreset === 'abhinay-sharma'
                                ? 'Abhinay Sir (Abhinay Maths)'
                                : 'Rojgar with Ankit (RWA)'}
                          </span>
                        </>
                      )}
                    </div>
                    <h2 className="mt-1 font-display text-2xl font-bold tracking-tight text-[#101828]">
                      {activeChapter.title}
                    </h2>
                  </>
                )}
              </div>

              {!activeCustomSearch && (
                <button
                  type="button"
                  onClick={() => toggleChapterDone(chapterKey)}
                  className={`inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg px-3.5 text-xs font-medium transition-colors whitespace-nowrap ${
                    isChapterDone
                      ? 'bg-[#065F46] text-white hover:bg-[#047857]'
                      : 'border border-[#D0D5DD] bg-white text-[#101828] hover:border-[#0F2942]'
                  }`}
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  <span>{isChapterDone ? 'Chapter Completed' : 'Mark Chapter Done'}</span>
                </button>
              )}
            </div>

            {/* Clean Interactive Filter Toolbar */}
            <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              {/* Format segmented control */}
              <div className="inline-flex w-fit items-center gap-1 rounded-lg bg-[#EAECF0] p-1">
                {(
                  [
                    { id: 'all', label: 'All Classes' },
                    { id: 'video', label: 'One-Shot Videos' },
                    { id: 'playlist', label: 'Playlists' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      setContentFilter(opt.id);
                      setChannelFilter('all');
                    }}
                    className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                      contentFilter === opt.id
                        ? 'bg-white text-[#101828] shadow-sm'
                        : 'text-[#475467] hover:text-[#101828]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              {/* Channel, Teacher Preset, Duration / Sort & Count */}
              <div className="flex flex-wrap items-center gap-2">
                {!loading && filteredResults.length > 0 && (
                  <span className="mr-1 font-mono text-xs text-[#667085] tabular-nums">
                    {filteredResults.length} classes
                  </span>
                )}
                {!activeCustomSearch && activeSubject.id === 'maths' && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setChannelFilter('all');
                        setTeacherPreset((prev) =>
                          prev === 'aditya-ranjan' ? 'all' : 'aditya-ranjan'
                        );
                      }}
                      className={`h-9 rounded-lg px-3 text-xs font-medium transition-colors whitespace-nowrap ${
                        teacherPreset === 'aditya-ranjan'
                          ? 'bg-[#0F2942] text-white hover:bg-[#173A5C]'
                          : 'border border-[#D0D5DD] bg-white text-[#101828] hover:border-[#0F2942]'
                      }`}
                    >
                      {teacherPreset === 'aditya-ranjan'
                        ? 'Aditya Ranjan Sir ✓'
                        : 'Aditya Ranjan Sir'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setChannelFilter('all');
                        setTeacherPreset((prev) =>
                          prev === 'abhinay-sharma' ? 'all' : 'abhinay-sharma'
                        );
                      }}
                      className={`h-9 rounded-lg px-3 text-xs font-medium transition-colors whitespace-nowrap ${
                        teacherPreset === 'abhinay-sharma'
                          ? 'bg-[#0F2942] text-white hover:bg-[#173A5C]'
                          : 'border border-[#D0D5DD] bg-white text-[#101828] hover:border-[#0F2942]'
                      }`}
                    >
                      {teacherPreset === 'abhinay-sharma'
                        ? 'Abhinay Sir ✓'
                        : 'Abhinay Sir'}
                    </button>
                  </>
                )}
                {!activeCustomSearch && activeSubject.id === 'reasoning' && (
                  <button
                    type="button"
                    onClick={() => {
                      setChannelFilter('all');
                      if (teacherPreset === 'rwa-reasoning') {
                        setTeacherPreset('all');
                      } else {
                        setTeacherPreset('rwa-reasoning');
                        setContentFilter('playlist');
                      }
                    }}
                    className={`h-9 rounded-lg px-3 text-xs font-medium transition-colors whitespace-nowrap ${
                      teacherPreset === 'rwa-reasoning'
                        ? 'bg-[#0F2942] text-white hover:bg-[#173A5C]'
                        : 'border border-[#D0D5DD] bg-white text-[#101828] hover:border-[#0F2942]'
                    }`}
                  >
                    {teacherPreset === 'rwa-reasoning'
                      ? 'Rojgar with Ankit ✓'
                      : 'Rojgar with Ankit'}
                  </button>
                )}
                {availableChannels.length > 1 && (
                  <select
                    aria-label="Filter by teacher or channel"
                    value={channelFilter}
                    onChange={(e) => setChannelFilter(e.target.value)}
                    className="h-9 max-w-[200px] rounded-lg border border-[#D0D5DD] bg-white px-3 text-xs font-medium text-[#344054] focus:border-[#0F2942] focus:outline-none"
                  >
                    <option value="all">All Teachers / Channels</option>
                    {availableChannels.map((ch) => (
                      <option key={ch} value={ch}>
                        {ch}
                      </option>
                    ))}
                  </select>
                )}

                {contentFilter !== 'playlist' && (
                  <select
                    aria-label="Sort or filter duration"
                    value={sortMode}
                    onChange={(e) => setSortMode(e.target.value as SortMode)}
                    className="h-9 rounded-lg border border-[#D0D5DD] bg-white px-3 text-xs font-medium text-[#344054] focus:border-[#0F2942] focus:outline-none"
                  >
                    <option value="relevance">Most Relevant</option>
                    <option value="long">Full Marathons (20+ min)</option>
                    <option value="date">Latest Uploaded</option>
                  </select>
                )}
              </div>
            </div>

            {/* Video / Playlist Grid */}
            <div className="mt-6">
              {loading ? (
                <div className="grid grid-cols-1 gap-x-5 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
                  {Array.from({ length: 9 }).map((_, idx) => (
                    <div key={idx} className="animate-pulse">
                      <div className="aspect-video w-full rounded-lg bg-[#E4E7EC]" />
                      <div className="mt-3 h-4 w-11/12 rounded bg-[#E4E7EC]" />
                      <div className="mt-2 h-3.5 w-2/3 rounded bg-[#EAECF0]" />
                      <div className="mt-2 h-3 w-1/2 rounded bg-[#EAECF0]" />
                    </div>
                  ))}
                </div>
              ) : errorMsg ? (
                <div className="flex flex-col items-center justify-center rounded-xl border border-[#E4E7EC] bg-white px-6 py-16 text-center">
                  <BookOpen className="h-7 w-7 text-[#98A2B3]" />
                  <p className="mt-3 text-sm font-semibold text-[#101828]">{errorMsg}</p>
                  <button
                    type="button"
                    onClick={() => setRetryCount((c) => c + 1)}
                    className="mt-4 inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#0F2942] px-4 text-xs font-medium text-white hover:bg-[#173A5C]"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>Try Again</span>
                  </button>
                </div>
              ) : filteredResults.length === 0 ? (
                <div className="flex flex-col items-center justify-center rounded-xl border border-[#E4E7EC] bg-white px-6 py-16 text-center">
                  <Play className="h-7 w-7 text-[#98A2B3]" />
                  <p className="mt-3 text-sm font-semibold text-[#101828]">
                    No classes matched this filter
                  </p>
                  <p className="mt-1 max-w-sm text-xs text-[#475467]">
                    Switch to All Classes or clear the selected teacher filter to view available lectures.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setChannelFilter('all');
                      setContentFilter('all');
                      setSortMode('relevance');
                    }}
                    className="mt-4 inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#D0D5DD] bg-white px-4 text-xs font-medium text-[#101828] hover:border-[#0F2942]"
                  >
                    Reset Filters
                  </button>
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-1 gap-x-5 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
                    {filteredResults.map((item) => (
                      <VideoCard
                        key={item.id}
                        item={item}
                        accentHex={activeExam.accentHex}
                        isSaved={isSavedCheck(item.id)}
                        isCompleted={
                          item.videoId ? completedVideos.includes(item.videoId) : false
                        }
                        onPlay={(chosen) => openPlayer(chosen)}
                        onToggleSave={(chosen) =>
                          toggleSaved(
                            chosen,
                            activeCustomSearch ? 'Search' : activeExam.name,
                            activeCustomSearch || activeChapter.title
                          )
                        }
                      />
                    ))}
                  </div>

                  {/* Load More Chapter Videos */}
                  {hasMore && channelFilter === 'all' && (
                    <div className="mt-8 flex justify-center">
                      <button
                        type="button"
                        disabled={loadingMore}
                        onClick={handleLoadMore}
                        className="inline-flex h-10 items-center gap-2 rounded-lg border border-[#D0D5DD] bg-white px-5 text-xs font-semibold text-[#0F2942] transition-colors hover:border-[#0F2942] hover:bg-[#F9FAFB] disabled:cursor-wait disabled:opacity-60 whitespace-nowrap"
                      >
                        {loadingMore ? (
                          <>
                            <Loader2 className="h-4 w-4 animate-spin" />
                            <span>Loading more classes...</span>
                          </>
                        ) : (
                          <>
                            <Plus className="h-4 w-4" />
                            <span>Load More Videos for This Chapter</span>
                          </>
                        )}
                      </button>
                    </div>
                  )}

                  {/* Next Chapter quick CTA for seamless study flow */}
                  {!activeCustomSearch && (() => {
                    const currentIdx = activeSubject.chapters.findIndex(
                      (c) => c.id === activeChapter.id
                    );
                    const nextChapter =
                      currentIdx >= 0 && currentIdx < activeSubject.chapters.length - 1
                        ? activeSubject.chapters[currentIdx + 1]
                        : null;
                    if (!nextChapter) return null;
                    return (
                      <div className="mt-10 flex flex-col items-start justify-between gap-4 border-t border-[#E4E7EC] pt-6 sm:flex-row sm:items-center">
                        <div>
                          <p className="text-xs text-[#667085]">Up next in {activeSubject.title}</p>
                          <p className="mt-0.5 font-display text-base font-semibold text-[#101828]">
                            {nextChapter.title}
                            {nextChapter.hindiTitle ? ` · ${nextChapter.hindiTitle}` : ''}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleSelectChapter(nextChapter.id)}
                          className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-lg bg-[#0F2942] px-4 text-xs font-medium text-white transition-colors hover:bg-[#173A5C] whitespace-nowrap"
                        >
                          <span>Next Chapter</span>
                          <ChevronRight className="h-4 w-4" />
                        </button>
                      </div>
                    );
                  })()}
                </>
              )}
            </div>
          </section>
        </div>
      </main>

      {/* Clean Minimal Footer */}
      <footer className="mt-12 border-t border-[#E4E7EC] bg-white">
        <div className="mx-auto flex max-w-[1440px] flex-col items-start justify-between gap-4 px-4 py-6 text-xs text-[#667085] sm:flex-row sm:items-center sm:px-6 lg:px-8">
          <div className="flex items-center gap-2.5">
            <img
              src="/assets/aistudio/IMG_20261130_172530_485_cebf52e1.webp"
              alt="ParikshaPath logo"
              className="h-7 w-7 shrink-0 rounded-full object-cover object-[50%_34%] ring-1 ring-[#E4E7EC]"
            />
            <p>
              ParikshaPath · Free embedded chapter-wise study library for Railway, Police, SSC, and Army exams.
            </p>
          </div>
          <p>
            Videos play directly via privacy-enhanced embedded playback. Progress &amp; notes stay private on your device.
          </p>
        </div>
      </footer>

      {/* Mobile Chapter Drawer */}
      {mobileSidebarOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden" role="dialog" aria-modal="true" aria-label="Chapters menu">
          <button
            type="button"
            aria-label="Close chapters menu"
            onClick={() => setMobileSidebarOpen(false)}
            className="fixed inset-0 bg-[#0F172A]/40"
          />
          <div className="relative z-10 flex h-full w-full max-w-xs flex-col bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-[#E4E7EC] px-4 py-3.5">
              <h2 className="font-display text-sm font-bold text-[#101828]">
                {activeExam.name} Chapters
              </h2>
              <button
                type="button"
                onClick={() => setMobileSidebarOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-md text-[#475467] hover:bg-[#F2F4F7]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-3 thin-scroll">
              <p className="mb-1.5 px-2 text-[11px] font-semibold text-[#667085]">
                Subjects
              </p>
              <div className="space-y-0.5">
                {activeExam.subjects.map((subj) => (
                  <button
                    key={subj.id}
                    type="button"
                    onClick={() => handleSelectSubject(subj.id)}
                    className={`flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-sm ${
                      subj.id === activeSubject.id
                        ? 'bg-[#0F2942] font-semibold text-white'
                        : 'text-[#344054] hover:bg-[#F2F4F7]'
                    }`}
                  >
                    <span className="truncate">{subj.title}</span>
                  </button>
                ))}
              </div>
              <div className="my-3 border-t border-[#EAECF0]" />
              <p className="mb-1.5 px-2 text-[11px] font-semibold text-[#667085]">
                {activeSubject.title}
              </p>
              <ul className="space-y-0.5">
                {activeSubject.chapters.map((ch, idx) => {
                  const chDone = completedChapters.includes(
                    `${activeExam.id}:${activeSubject.id}:${ch.id}`
                  );
                  return (
                    <li key={ch.id}>
                      <button
                        type="button"
                        onClick={() => handleSelectChapter(ch.id)}
                        className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-[13px] ${
                          ch.id === activeChapter.id && !activeCustomSearch
                            ? 'bg-[#F2F4F7] font-semibold text-[#0F2942]'
                            : 'text-[#475467]'
                        }`}
                      >
                        <span className="flex min-w-0 items-center gap-2">
                          <span className="font-mono text-[11px] text-[#98A2B3] tabular-nums">
                            {String(idx + 1).padStart(2, '0')}
                          </span>
                          <span className="truncate">{ch.title}</span>
                        </span>
                        {chDone && <Check className="h-3.5 w-3.5 text-[#065F46]" />}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* Saved / History / Progress Drawer */}
      <SavedDrawer
        open={savedDrawerOpen}
        onClose={() => setSavedDrawerOpen(false)}
        savedItems={savedItems}
        history={history}
        completedChapters={completedChapters}
        onPlayItem={openPlayer}
        onRemoveSaved={(item) => toggleSaved(item)}
        onClearHistory={clearHistory}
      />

      {/* In-App Focus Video Player Modal */}
      <FocusPlayerModal
        context={playerContext}
        onClose={() => setPlayerContext(null)}
        isSaved={isSavedCheck}
        onToggleSave={toggleSaved}
        completedVideos={completedVideos}
        onToggleVideoDone={toggleVideoDone}
        notes={notes}
        onUpdateNote={updateNote}
        onSelectRelated={(rel) =>
          openPlayer(rel, playerContext?.examLabel, playerContext?.chapterLabel)
        }
      />
    </div>
  );
}
