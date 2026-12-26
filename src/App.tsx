import {
  AlertCircle,
  Clapperboard,
  Database,
  Film,
  History,
  KeyRound,
  RefreshCw,
  Search,
  Sparkles,
  Tv,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ApiKeyModal } from './components/ApiKeyModal';
import { DetailsModal } from './components/DetailsModal';
import { FilterBar } from './components/FilterBar';
import { MediaCard, MediaCardSkeleton } from './components/MediaCard';
import { SearchBar, SearchSelection } from './components/SearchBar';
import {
  SourceSpotlight,
  SourceSpotlightSkeleton,
} from './components/SourceSpotlight';
import { QUICK_PICKS, QuickPick } from './data/catalog';
import { getActiveApiKey } from './services/apiKey';
import {
  getCachedTitleCount,
  getDailyUsageCount,
  getRecentSearches,
  RecentSearch,
  saveRecentSearch,
} from './services/cache';
import {
  fetchOmdbTitle,
  OmdbError,
  resolveUserQuery,
  searchOmdb,
} from './services/omdb';
import {
  buildFallbackSearchTerm,
  generateRecommendations,
  getFuzzyCatalogSuggestions,
} from './services/similarity';
import {
  ApiStats,
  CatalogEntry,
  FilterState,
  MediaRegion,
  NormalizedMedia,
  OmdbErrorCode,
  RecommendationCardItem,
} from './types/media';

type PickCategory = QuickPick['category'];

const PICK_TABS: { id: PickCategory; label: string }[] = [
  { id: 'all', label: 'Trending' },
  { id: 'hollywood', label: 'Hollywood' },
  { id: 'bollywood', label: 'Bollywood' },
  { id: 'south-indian', label: 'Hindi-Dubbed' },
  { id: 'anime', label: 'Anime' },
  { id: 'kdrama', label: 'K-Drama' },
];

const DEFAULT_FILTERS: FilterState = {
  type: 'all',
  genre: 'all',
  minRating: 0,
  sortBy: 'similarity',
};

interface ModalPayload {
  media: NormalizedMedia;
  similarityScore?: number;
  reasons?: string[];
}

export default function App() {
  const [searchValue, setSearchValue] = useState('');
  const [pickCategory, setPickCategory] = useState<PickCategory>('all');
  const [apiKeyConfigured, setApiKeyConfigured] = useState(
    () => Boolean(getActiveApiKey().key)
  );
  const [showKeyModal, setShowKeyModal] = useState(false);

  const [sourceMedia, setSourceMedia] = useState<NormalizedMedia | null>(null);
  const [sourceRegion, setSourceRegion] = useState<MediaRegion>('hollywood');
  const [inferredVibes, setInferredVibes] = useState<string[]>([]);
  const [isLoadingSource, setIsLoadingSource] = useState(false);
  const [isFetchingBatch, setIsFetchingBatch] = useState(false);

  const [cards, setCards] = useState<RecommendationCardItem[]>([]);
  const [filters, setFilters] = useState<FilterState>(DEFAULT_FILTERS);
  const [errorState, setErrorState] = useState<{
    code: OmdbErrorCode;
    message: string;
    query: string;
  } | null>(null);
  const [selectedModal, setSelectedModal] = useState<ModalPayload | null>(null);
  const [recentSearches, setRecentSearches] = useState<RecentSearch[]>(() =>
    getRecentSearches()
  );

  const [stats, setStats] = useState<ApiStats>(() => ({
    liveRequests: 0,
    cacheHits: 0,
    cachedTitles: getCachedTitleCount(),
    dailyUsed: getDailyUsageCount(),
  }));

  const abortRef = useRef<AbortController | null>(null);
  const lastSelectionRef = useRef<SearchSelection | null>(null);
  const heroInputRef = useRef<HTMLInputElement | null>(null);
  const navInputRef = useRef<HTMLInputElement | null>(null);

  const syncStats = useCallback((liveDelta = 0, cacheDelta = 0) => {
    setStats((prev) => ({
      liveRequests: prev.liveRequests + liveDelta,
      cacheHits: prev.cacheHits + cacheDelta,
      cachedTitles: getCachedTitleCount(),
      dailyUsed: getDailyUsageCount(),
    }));
  }, []);

  // Global "/" shortcut to focus search bar
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key !== '/' || e.metaKey || e.ctrlKey || e.altKey) return;
      const tag = (document.activeElement?.tagName ?? '').toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
      e.preventDefault();
      if (sourceMedia || isLoadingSource) {
        navInputRef.current?.focus();
      } else {
        heroInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [sourceMedia, isLoadingSource]);

  // Cancel any pending requests on unmount
  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const runRecommendationSearch = useCallback(
    async (selection: SearchSelection) => {
      const cleaned = selection.query.trim();
      if (!cleaned && !selection.imdbID) return;

      lastSelectionRef.current = selection;
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      setSearchValue(cleaned);
      setErrorState(null);
      setSelectedModal(null);
      setFilters(DEFAULT_FILTERS);
      setIsLoadingSource(true);
      setIsFetchingBatch(false);
      setCards([]);

      // Ensure smooth scroll to top when pivoting from a card modal
      window.scrollTo({ top: 0, behavior: 'smooth' });

      try {
        // 1. Fetch source title metadata from OMDb
        let resolvedMedia: NormalizedMedia;
        if (selection.imdbID) {
          const res = await fetchOmdbTitle(
            { imdbID: selection.imdbID },
            controller.signal
          );
          resolvedMedia = res.data;
          syncStats(res.fromCache ? 0 : 1, res.fromCache ? 1 : 0);
        } else if (selection.year) {
          try {
            const res = await fetchOmdbTitle(
              { title: cleaned, year: selection.year },
              controller.signal
            );
            resolvedMedia = res.data;
            syncStats(res.fromCache ? 0 : 1, res.fromCache ? 1 : 0);
          } catch (yearErr) {
            if (yearErr instanceof OmdbError && yearErr.code === 'NOT_FOUND') {
              const fallback = await resolveUserQuery(cleaned, controller.signal);
              resolvedMedia = fallback.media;
              syncStats(fallback.liveRequests, fallback.cacheHits);
            } else {
              throw yearErr;
            }
          }
        } else {
          const fallback = await resolveUserQuery(cleaned, controller.signal);
          resolvedMedia = fallback.media;
          syncStats(fallback.liveRequests, fallback.cacheHits);
        }

        if (controller.signal.aborted) return;

        setSourceMedia(resolvedMedia);
        setIsLoadingSource(false);

        const nextRecent = saveRecentSearch({
          title: resolvedMedia.title,
          imdbID: resolvedMedia.imdbID,
          year: resolvedMedia.year,
          type: resolvedMedia.type,
        });
        setRecentSearches(nextRecent);

        // 2. Generate 24–28 closely matching candidates from our curated engine
        let recResult = generateRecommendations(resolvedMedia, {
          minCount: 24,
          maxCount: 28,
        });

        // 3. Optional OMDb ?s= fallback discovery if very few curated matches
        if (recResult.candidates.length < 22) {
          const term = buildFallbackSearchTerm(resolvedMedia);
          if (term) {
            try {
              const extraSearch = await searchOmdb(term, {
                type: resolvedMedia.type,
                signal: controller.signal,
              });
              syncStats(extraSearch.fromCache ? 0 : 1, extraSearch.fromCache ? 1 : 0);
              const extraEntries: CatalogEntry[] = extraSearch.data
                .filter((s) => s.imdbID !== resolvedMedia.imdbID)
                .map((s) => ({
                  title: s.Title,
                  year: Number.parseInt(s.Year.slice(0, 4), 10) || undefined,
                  type: s.Type === 'series' ? 'series' : 'movie',
                  region: resolvedMedia.region,
                  genres: resolvedMedia.genres.slice(0, 2),
                  vibes: recResult.inferredVibes.slice(0, 2),
                }));
              recResult = generateRecommendations(resolvedMedia, {
                minCount: 24,
                maxCount: 28,
                additionalCandidates: extraEntries,
              });
            } catch {
              // Non-fatal; proceed with curated results
            }
          }
        }

        if (controller.signal.aborted) return;

        setSourceRegion(recResult.sourceRegion);
        setInferredVibes(recResult.inferredVibes);

        // Seed loading skeleton cards immediately so layout feels instantaneous
        const initialCards: RecommendationCardItem[] = recResult.candidates.map(
          (candidate) => ({
            id: `${candidate.entry.title}:${candidate.entry.year ?? ''}`,
            candidate,
            media: null,
            status: 'loading',
          })
        );
        setCards(initialCards);
        setIsFetchingBatch(true);

        // 4. Fetch live OMDb poster, year, IMDb rating, Rotten Tomatoes score in controlled batches
        const CONCURRENCY = 6;
        let fatalError: OmdbError | null = null;
        let nextIndex = 0;

        const worker = async () => {
          while (!controller.signal.aborted && !fatalError) {
            const idx = nextIndex++;
            if (idx >= initialCards.length) break;
            const slot = initialCards[idx];
            const entry = slot.candidate.entry;

            try {
              let result;
              try {
                result = await fetchOmdbTitle(
                  {
                    title: entry.title,
                    year: entry.year,
                    type: entry.type,
                  },
                  controller.signal
                );
              } catch (firstErr) {
                // Retry once without year constraint (OMDb years occasionally differ by ±1)
                if (
                  firstErr instanceof OmdbError &&
                  firstErr.code === 'NOT_FOUND' &&
                  entry.year
                ) {
                  result = await fetchOmdbTitle(
                    {
                      title: entry.title,
                      type: entry.type,
                    },
                    controller.signal
                  );
                } else {
                  throw firstErr;
                }
              }

              if (controller.signal.aborted) return;
              syncStats(result.fromCache ? 0 : 1, result.fromCache ? 1 : 0);

              setCards((prev) =>
                prev.map((card) =>
                  card.id === slot.id
                    ? { ...card, media: result.data, status: 'ready' }
                    : card
                )
              );
            } catch (err) {
              if ((err as Error).name === 'AbortError') return;
              if (
                err instanceof OmdbError &&
                (err.code === 'INVALID_KEY' ||
                  err.code === 'LIMIT_REACHED' ||
                  err.code === 'MISSING_KEY')
              ) {
                fatalError = err;
                setErrorState({
                  code: err.code,
                  message: err.message,
                  query: cleaned,
                });
                return;
              }
              setCards((prev) =>
                prev.map((card) =>
                  card.id === slot.id
                    ? {
                        ...card,
                        status: 'error',
                        error: (err as Error).message,
                      }
                    : card
                )
              );
            }
          }
        };

        await Promise.all(
          Array.from({ length: Math.min(CONCURRENCY, initialCards.length) }, worker)
        );
      } catch (err) {
        if ((err as Error).name === 'AbortError') return;
        const omdbErr =
          err instanceof OmdbError
            ? err
            : new OmdbError(
                'UNKNOWN',
                (err as Error).message || 'Something went wrong while fetching data.'
              );
        setSourceMedia(null);
        setCards([]);
        setErrorState({
          code: omdbErr.code,
          message: omdbErr.message,
          query: cleaned,
        });
      } finally {
        if (!controller.signal.aborted) {
          setIsLoadingSource(false);
          setIsFetchingBatch(false);
          setStats((prev) => ({
            ...prev,
            cachedTitles: getCachedTitleCount(),
            dailyUsed: getDailyUsageCount(),
          }));
        }
      }
    },
    [syncStats]
  );

  const handleResetHome = () => {
    abortRef.current?.abort();
    setSourceMedia(null);
    setCards([]);
    setErrorState(null);
    setSearchValue('');
    setFilters(DEFAULT_FILTERS);
    setIsLoadingSource(false);
    setIsFetchingBatch(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Deduplicate ready cards by imdbID (and exclude the source title if matched under an alias)
  const cleanCards = useMemo(() => {
    const seenIds = new Set<string>();
    if (sourceMedia?.imdbID) seenIds.add(sourceMedia.imdbID);
    return cards.filter((card) => {
      if (card.status === 'error') return false;
      if (card.status === 'ready' && card.media) {
        if (seenIds.has(card.media.imdbID)) return false;
        seenIds.add(card.media.imdbID);
      }
      return true;
    });
  }, [cards, sourceMedia]);

  // Dynamic genre list from loaded recommendations
  const availableGenres = useMemo(() => {
    const set = new Set<string>();
    for (const card of cleanCards) {
      const genres = card.media?.genres ?? card.candidate.entry.genres;
      for (const g of genres) set.add(g);
    }
    return Array.from(set).sort();
  }, [cleanCards]);

  // Filter & sort visible cards
  const visibleCards = useMemo(() => {
    const filtered = cleanCards.filter((card) => {
      const type = card.media?.type ?? card.candidate.entry.type;
      const genres = card.media?.genres ?? card.candidate.entry.genres;
      const rating = card.media?.imdbRating ?? null;

      if (filters.type !== 'all' && type !== filters.type) return false;
      if (
        filters.genre !== 'all' &&
        !genres.some((g) => g.toLowerCase() === filters.genre.toLowerCase())
      ) {
        return false;
      }
      if (filters.minRating > 0) {
        if (rating === null || rating < filters.minRating) return false;
      }
      return true;
    });

    if (filters.sortBy === 'rating') {
      filtered.sort((a, b) => {
        const ra = a.media?.imdbRating ?? -1;
        const rb = b.media?.imdbRating ?? -1;
        if (rb !== ra) return rb - ra;
        return b.candidate.similarityScore - a.candidate.similarityScore;
      });
    } else if (filters.sortBy === 'newest') {
      filtered.sort((a, b) => {
        const ya = a.media?.yearStart ?? a.candidate.entry.year ?? 0;
        const yb = b.media?.yearStart ?? b.candidate.entry.year ?? 0;
        if (yb !== ya) return yb - ya;
        return b.candidate.similarityScore - a.candidate.similarityScore;
      });
    } else {
      filtered.sort(
        (a, b) => b.candidate.similarityScore - a.candidate.similarityScore
      );
    }

    return filtered;
  }, [cleanCards, filters]);

  const counts = useMemo(() => {
    let movie = 0;
    let series = 0;
    for (const c of cleanCards) {
      const t = c.media?.type ?? c.candidate.entry.type;
      if (t === 'series') series += 1;
      else movie += 1;
    }
    return {
      all: cleanCards.length,
      movie,
      series,
      visible: visibleCards.length,
    };
  }, [cleanCards, visibleCards]);

  const batchProgress = useMemo(() => {
    const total = cards.length;
    const loaded = cards.filter((c) => c.status !== 'loading').length;
    return { loaded, total, isFetching: isFetchingBatch };
  }, [cards, isFetchingBatch]);

  const displayedPicks = useMemo(() => {
    if (pickCategory === 'all') {
      return QUICK_PICKS.filter((_, idx) => idx % 2 === 0).slice(0, 12);
    }
    return QUICK_PICKS.filter((p) => p.category === pickCategory);
  }, [pickCategory]);

  const fuzzySuggestions = useMemo(() => {
    if (errorState?.code !== 'NOT_FOUND') return [];
    return getFuzzyCatalogSuggestions(errorState.query, 6);
  }, [errorState]);

  const hasResultsView = Boolean(sourceMedia || isLoadingSource);

  return (
    <div className="flex min-h-screen flex-col">
      {/* Sticky Glassmorphic Navbar */}
      <header className="sticky top-0 z-40 border-b border-white/[0.07] bg-[#09090d]/85 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
          {/* Brand */}
          <button
            type="button"
            onClick={handleResetHome}
            className="flex shrink-0 cursor-pointer items-center gap-2.5 text-left transition-opacity hover:opacity-90"
          >
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#e50914] to-rose-700 shadow-lg shadow-[#e50914]/25">
              <Clapperboard className="h-5 w-5 text-white" />
            </div>
            <div className="leading-none">
              <span className="font-display text-lg font-extrabold tracking-tight text-white">
                Cine<span className="text-[#e50914]">Match</span>
              </span>
              <span className="hidden text-[10px] font-medium uppercase tracking-widest text-zinc-500 sm:block">
                OMDb Recommender
              </span>
            </div>
          </button>

          {/* Navbar search (shown when results or loading active) */}
          {hasResultsView && (
            <div className="hidden flex-1 justify-center md:flex">
              <SearchBar
                variant="navbar"
                value={searchValue}
                onChange={setSearchValue}
                onSubmit={runRecommendationSearch}
                inputRef={navInputRef}
                placeholder="Search another movie or series…"
              />
            </div>
          )}

          {/* Right actions */}
          <div className="flex shrink-0 items-center gap-2">
            {/* Cache & API status pill */}
            <button
              type="button"
              onClick={() => setShowKeyModal(true)}
              title="Manage OMDb API key & local cache"
              className="hidden cursor-pointer items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1.5 text-xs font-medium text-zinc-300 transition-colors hover:border-white/20 hover:bg-white/10 sm:inline-flex"
            >
              <Database className="h-3.5 w-3.5 text-emerald-400" />
              <span className="tabular-nums">{stats.cachedTitles} cached</span>
              <span className="text-zinc-600">•</span>
              <span className="tabular-nums text-zinc-400">
                {stats.dailyUsed}/1000
              </span>
            </button>

            <button
              type="button"
              onClick={() => setShowKeyModal(true)}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-all ${
                apiKeyConfigured
                  ? 'border-white/15 bg-white/[0.06] text-zinc-100 hover:bg-white/15'
                  : 'border-amber-400/40 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25'
              }`}
            >
              <KeyRound className="h-3.5 w-3.5" />
              <span>{apiKeyConfigured ? 'API Key' : 'Add API Key'}</span>
            </button>
          </div>
        </div>

        {/* Mobile navbar search row */}
        {hasResultsView && (
          <div className="border-t border-white/[0.05] px-4 py-2.5 md:hidden">
            <SearchBar
              variant="navbar"
              value={searchValue}
              onChange={setSearchValue}
              onSubmit={runRecommendationSearch}
              placeholder="Search another title…"
            />
          </div>
        )}
      </header>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
        {/* Missing API Key Banner */}
        {!apiKeyConfigured && (
          <div className="animate-fade-in-up mb-8 flex flex-col gap-4 rounded-2xl border border-amber-500/30 bg-amber-500/[0.08] p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
            <div className="flex items-start gap-3">
              <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-500/20 text-amber-300">
                <KeyRound className="h-4.5 w-4.5" />
              </div>
              <div className="space-y-1">
                <h2 className="text-sm font-bold text-amber-100">
                  Add your free OMDb API key to get started
                </h2>
                <p className="text-xs leading-relaxed text-amber-200/80">
                  Set <code className="rounded bg-black/40 px-1.5 py-0.5 font-mono text-amber-100">VITE_OMDB_API_KEY</code> in your{' '}
                  <code className="rounded bg-black/40 px-1.5 py-0.5 font-mono text-amber-100">.env</code> file (and restart Vite), or paste it directly in API Settings to test instantly.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShowKeyModal(true)}
              className="shrink-0 cursor-pointer rounded-xl bg-amber-400 px-4 py-2 text-xs font-bold text-zinc-950 transition-colors hover:bg-amber-300"
            >
              Configure Key
            </button>
          </div>
        )}

        {/* Global / Search Error Banner */}
        {errorState && (
          <div className="animate-fade-in-up mb-8 rounded-3xl border border-rose-500/30 bg-rose-500/[0.07] p-5 sm:p-6">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
              <div className="flex items-start gap-3">
                <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-400" />
                <div className="space-y-1">
                  <h2 className="font-display text-base font-bold text-rose-100">
                    {errorState.code === 'MISSING_KEY'
                      ? 'OMDb API Key Required'
                      : errorState.code === 'INVALID_KEY'
                      ? 'Invalid OMDb API Key'
                      : errorState.code === 'LIMIT_REACHED'
                      ? 'Daily API Limit Reached'
                      : errorState.code === 'NOT_FOUND'
                      ? `No exact match for "${errorState.query}"`
                      : 'Unable to Load Results'}
                  </h2>
                  <p className="text-sm leading-relaxed text-rose-200/85">
                    {errorState.message}
                  </p>
                </div>
              </div>

              <div className="flex shrink-0 flex-wrap items-center gap-2">
                {(errorState.code === 'MISSING_KEY' ||
                  errorState.code === 'INVALID_KEY') && (
                  <button
                    type="button"
                    onClick={() => setShowKeyModal(true)}
                    className="cursor-pointer rounded-xl bg-rose-500 px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-rose-400"
                  >
                    Update API Key
                  </button>
                )}
                {errorState.code === 'NETWORK' && lastSelectionRef.current && (
                  <button
                    type="button"
                    onClick={() =>
                      runRecommendationSearch(lastSelectionRef.current!)
                    }
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-white/15 bg-white/10 px-4 py-2 text-xs font-semibold text-white hover:bg-white/20"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    Retry
                  </button>
                )}
              </div>
            </div>

            {fuzzySuggestions.length > 0 && (
              <div className="mt-5 border-t border-white/10 pt-4">
                <p className="mb-2.5 text-xs font-medium text-zinc-300">
                  Did you mean one of these?
                </p>
                <div className="flex flex-wrap gap-2">
                  {fuzzySuggestions.map((entry) => (
                    <button
                      key={`${entry.title}:${entry.year ?? ''}`}
                      type="button"
                      onClick={() =>
                        runRecommendationSearch({
                          query: entry.title,
                          year: entry.year,
                        })
                      }
                      className="cursor-pointer rounded-full border border-white/15 bg-black/35 px-3.5 py-1.5 text-xs font-medium text-zinc-100 transition-all hover:border-[#e50914]/60 hover:bg-[#e50914]/15"
                    >
                      {entry.title}{' '}
                      {entry.year && (
                        <span className="text-zinc-500">({entry.year})</span>
                      )}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* LANDING HERO STATE */}
        {!hasResultsView && (
          <div className="flex flex-col items-center py-6 text-center sm:py-12 lg:py-16">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-3.5 py-1.5 text-xs font-medium text-zinc-300 backdrop-blur-md">
              <Sparkles className="h-3.5 w-3.5 text-[#f5c518]" />
              20–30 smart recommendations • Powered solely by OMDb
            </div>

            <h1 className="mt-6 max-w-3xl font-display text-4xl font-extrabold leading-[1.08] tracking-tight text-white sm:text-5xl lg:text-6xl">
              Find your next{' '}
              <span className="bg-gradient-to-r from-[#ff3b47] via-[#e50914] to-[#f5c518] bg-clip-text text-transparent">
                obsession
              </span>{' '}
              in seconds
            </h1>

            <p className="mt-4 max-w-2xl text-sm leading-relaxed text-zinc-400 sm:text-base">
              Search any Hollywood, Bollywood, Hindi-dubbed, Anime, or K-Drama movie or web series. We match vibe, genre, cast, and plot—then pull live posters, IMDb ratings, and Rotten Tomatoes scores directly from OMDb with smart caching.
            </p>

            {/* Centered Hero Search Bar */}
            <div className="mt-8 flex w-full justify-center">
              <SearchBar
                variant="hero"
                value={searchValue}
                onChange={setSearchValue}
                onSubmit={runRecommendationSearch}
                inputRef={heroInputRef}
              />
            </div>

            {/* Quick feature pills */}
            <div className="mt-5 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs text-zinc-500">
              <span className="inline-flex items-center gap-1.5">
                <Film className="h-3.5 w-3.5 text-zinc-400" />
                Movies &amp; Web Series
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Tv className="h-3.5 w-3.5 text-zinc-400" />
                Hollywood · Bollywood · Anime · K-Drama
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Database className="h-3.5 w-3.5 text-emerald-400" />
                localStorage cache saves daily quota
              </span>
            </div>

            {/* Recent Searches */}
            {recentSearches.length > 0 && (
              <div className="mt-10 w-full max-w-3xl">
                <div className="mb-3 flex items-center justify-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-zinc-500">
                  <History className="h-3.5 w-3.5" />
                  Recent Searches (Instant Cache)
                </div>
                <div className="flex flex-wrap justify-center gap-2">
                  {recentSearches.map((item) => (
                    <button
                      key={item.imdbID}
                      type="button"
                      onClick={() =>
                        runRecommendationSearch({
                          query: item.title,
                          imdbID: item.imdbID,
                        })
                      }
                      className="cursor-pointer rounded-full border border-white/10 bg-white/[0.04] px-3.5 py-1.5 text-xs font-medium text-zinc-200 transition-all hover:border-emerald-400/40 hover:bg-emerald-500/10 hover:text-white"
                    >
                      {item.title}
                      <span className="ml-1.5 text-zinc-500">{item.year}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Quick Pick Category Explorer */}
            <div className="mt-12 w-full max-w-4xl rounded-3xl border border-white/[0.08] bg-[#101017]/80 p-5 backdrop-blur-xl sm:p-6">
              <div className="no-scrollbar flex items-center justify-start gap-1.5 overflow-x-auto pb-2 sm:justify-center">
                {PICK_TABS.map((tab) => {
                  const active = pickCategory === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setPickCategory(tab.id)}
                      className={`shrink-0 cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all ${
                        active
                          ? 'bg-white text-zinc-950 shadow-sm'
                          : 'bg-white/[0.04] text-zinc-400 hover:bg-white/10 hover:text-white'
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              <div className="mt-4 flex flex-wrap justify-center gap-2">
                {displayedPicks.map((pick) => (
                  <button
                    key={`${pick.category}:${pick.query}`}
                    type="button"
                    onClick={() =>
                      runRecommendationSearch({
                        query: pick.query,
                        year: pick.year,
                      })
                    }
                    className="group inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-white/[0.08] bg-white/[0.03] px-3.5 py-2 text-xs font-medium text-zinc-200 transition-all hover:-translate-y-0.5 hover:border-[#e50914]/50 hover:bg-[#e50914]/15 hover:text-white"
                  >
                    <Search className="h-3 w-3 text-zinc-500 transition-colors group-hover:text-[#ff4d56]" />
                    <span>{pick.label}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* RESULTS VIEW */}
        {hasResultsView && (
          <div className="space-y-6 sm:space-y-8">
            {/* Source Spotlight */}
            {isLoadingSource ? (
              <SourceSpotlightSkeleton />
            ) : sourceMedia ? (
              <SourceSpotlight
                media={sourceMedia}
                region={sourceRegion}
                inferredVibes={inferredVibes}
                onOpenDetails={() =>
                  setSelectedModal({ media: sourceMedia })
                }
              />
            ) : null}

            {/* Recommendations section */}
            <section className="space-y-5">
              <div className="flex flex-wrap items-end justify-between gap-2">
                <div>
                  <h2 className="font-display text-xl font-extrabold tracking-tight text-white sm:text-2xl">
                    Similar Movies &amp; Web Series
                  </h2>
                  <p className="mt-0.5 text-xs text-zinc-400 sm:text-sm">
                    Ranked by vibe, genre, plot keywords, cast, director &amp; regional affinity
                  </p>
                </div>
                {sourceMedia && (
                  <button
                    type="button"
                    onClick={handleResetHome}
                    className="cursor-pointer text-xs font-semibold text-zinc-400 transition-colors hover:text-white"
                  >
                    ← New Search
                  </button>
                )}
              </div>

              {/* Filters & Sort */}
              {!isLoadingSource && cleanCards.length > 0 && (
                <FilterBar
                  filters={filters}
                  onChange={setFilters}
                  availableGenres={availableGenres}
                  counts={counts}
                  progress={batchProgress}
                />
              )}

              {/* Card Grid */}
              {isLoadingSource ? (
                <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4 xl:grid-cols-5">
                  {Array.from({ length: 15 }).map((_, i) => (
                    <MediaCardSkeleton key={i} />
                  ))}
                </div>
              ) : visibleCards.length > 0 ? (
                <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4 xl:grid-cols-5">
                  {visibleCards.map((item, idx) => (
                    <MediaCard
                      key={item.id}
                      item={item}
                      index={idx}
                      onSelect={(card) => {
                        if (card.media) {
                          setSelectedModal({
                            media: card.media,
                            similarityScore: card.candidate.similarityScore,
                            reasons: card.candidate.reasons,
                          });
                        }
                      }}
                    />
                  ))}
                </div>
              ) : (
                cleanCards.length > 0 && (
                  <div className="flex flex-col items-center justify-center rounded-3xl border border-white/[0.08] bg-[#111118] px-6 py-14 text-center">
                    <Film className="h-10 w-10 text-zinc-600" />
                    <h3 className="mt-3 font-display text-lg font-bold text-zinc-100">
                      No matches for your current filters
                    </h3>
                    <p className="mt-1 max-w-md text-sm text-zinc-400">
                      Try lowering the minimum IMDb rating or switching the type/genre filter back to All.
                    </p>
                    <button
                      type="button"
                      onClick={() => setFilters(DEFAULT_FILTERS)}
                      className="mt-4 cursor-pointer rounded-xl bg-[#e50914] px-4 py-2 text-xs font-bold text-white hover:bg-[#f40d19]"
                    >
                      Reset Filters
                    </button>
                  </div>
                )
              )}
            </section>
          </div>
        )}
      </main>

      {/* Footer */}
      <footer className="border-t border-white/[0.06] bg-black/30 py-6">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-2 px-4 text-center text-xs text-zinc-500 sm:flex-row sm:px-6 sm:text-left lg:px-8">
          <p>
            <strong className="font-semibold text-zinc-300">CineMatch</strong> — Dark-mode movie &amp; web series recommender powered exclusively by the{' '}
            <a
              href="https://www.omdbapi.com/"
              target="_blank"
              rel="noopener noreferrer"
              className="text-zinc-300 underline decoration-white/20 hover:text-white"
            >
              OMDb API
            </a>
            .
          </p>
          <p className="tabular-nums">
            Session: <span className="text-zinc-300">{stats.cacheHits}</span> cache hits ·{' '}
            <span className="text-zinc-300">{stats.liveRequests}</span> live calls ·{' '}
            <span className="text-zinc-300">{stats.dailyUsed}/1,000</span> today
          </p>
        </div>
      </footer>

      {/* Details Modal */}
      {selectedModal && (
        <DetailsModal
          media={selectedModal.media}
          similarityScore={selectedModal.similarityScore}
          reasons={selectedModal.reasons}
          onClose={() => setSelectedModal(null)}
          onFindSimilar={(media) =>
            runRecommendationSearch({
              query: media.title,
              imdbID: media.imdbID,
            })
          }
        />
      )}

      {/* API Key & Cache Settings Modal */}
      {showKeyModal && (
        <ApiKeyModal
          onClose={() => setShowKeyModal(false)}
          onKeyUpdated={() => {
            setApiKeyConfigured(Boolean(getActiveApiKey().key));
            setErrorState((prev) =>
              prev &&
              (prev.code === 'MISSING_KEY' || prev.code === 'INVALID_KEY')
                ? null
                : prev
            );
          }}
          onCacheCleared={() => {
            setStats({
              liveRequests: 0,
              cacheHits: 0,
              cachedTitles: 0,
              dailyUsed: getDailyUsageCount(),
            });
          }}
        />
      )}
    </div>
  );
}
