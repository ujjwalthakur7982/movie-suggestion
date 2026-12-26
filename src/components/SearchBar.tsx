import { Film, Loader2, Search, Tv, X } from 'lucide-react';
import { FormEvent, KeyboardEvent, useEffect, useMemo, useRef, useState } from 'react';
import { CURATED_CATALOG } from '../data/catalog';
import { getActiveApiKey } from '../services/apiKey';
import { searchOmdb } from '../services/omdb';
import { OmdbSearchItem } from '../types/media';

export interface SearchSelection {
  query: string;
  imdbID?: string;
  year?: number;
}

interface SearchBarProps {
  value: string;
  onChange: (value: string) => void;
  onSubmit: (selection: SearchSelection) => void;
  variant?: 'hero' | 'navbar';
  disabled?: boolean;
  placeholder?: string;
  inputRef?: React.RefObject<HTMLInputElement | null>;
}

interface SuggestionItem {
  id: string;
  title: string;
  year: string;
  type: 'movie' | 'series';
  poster: string | null;
  imdbID?: string;
  source: 'omdb' | 'catalog';
}

export function SearchBar({
  value,
  onChange,
  onSubmit,
  variant = 'hero',
  disabled = false,
  placeholder = 'Search Hollywood, Bollywood, Anime, K-Drama…',
  inputRef,
}: SearchBarProps) {
  const [open, setOpen] = useState(false);
  const [suggestions, setSuggestions] = useState<SuggestionItem[]>([]);
  const [searching, setSearching] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const containerRef = useRef<HTMLDivElement>(null);

  const catalogMatches = useMemo<SuggestionItem[]>(() => {
    const q = value.trim().toLowerCase();
    if (q.length < 2) return [];
    return CURATED_CATALOG.filter((e) => e.title.toLowerCase().includes(q))
      .slice(0, 5)
      .map((e) => ({
        id: `cat:${e.title}:${e.year ?? ''}`,
        title: e.title,
        year: e.year ? String(e.year) : '',
        type: e.type,
        poster: null,
        source: 'catalog',
      }));
  }, [value]);

  // Close dropdown on outside click
  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  // Debounced OMDb autocomplete search
  useEffect(() => {
    const trimmed = value.trim();
    if (trimmed.length < 2 || !open) {
      if (trimmed.length < 2) setSuggestions([]);
      setSearching(false);
      return;
    }

    const { key } = getActiveApiKey();
    if (!key) {
      setSuggestions(catalogMatches);
      setSearching(false);
      return;
    }

    const controller = new AbortController();
    setSearching(true);

    const timer = window.setTimeout(async () => {
      try {
        const res = await searchOmdb(trimmed, { signal: controller.signal });
        const omdbItems: SuggestionItem[] = res.data.slice(0, 6).map((item: OmdbSearchItem) => ({
          id: item.imdbID,
          title: item.Title,
          year: item.Year,
          type: item.Type === 'series' ? 'series' : 'movie',
          poster: item.Poster && item.Poster !== 'N/A' ? item.Poster : null,
          imdbID: item.imdbID,
          source: 'omdb',
        }));

        // Prefer live OMDb hits; fall back to catalog if OMDb returned nothing
        setSuggestions(omdbItems.length > 0 ? omdbItems : catalogMatches);
      } catch (err) {
        if ((err as Error).name !== 'AbortError') {
          setSuggestions(catalogMatches);
        }
      } finally {
        if (!controller.signal.aborted) {
          setSearching(false);
        }
      }
    }, 340);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [value, open, catalogMatches]);

  const displayedSuggestions =
    suggestions.length > 0 ? suggestions : value.trim().length >= 2 ? catalogMatches : [];

  const handleFormSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = value.trim();
    if (!trimmed) return;
    setOpen(false);
    setActiveIndex(-1);
    onSubmit({ query: trimmed });
  };

  const handleSelect = (item: SuggestionItem) => {
    onChange(item.title);
    setOpen(false);
    setActiveIndex(-1);
    const parsedYear = item.year ? Number.parseInt(item.year.slice(0, 4), 10) : undefined;
    onSubmit({
      query: item.title,
      imdbID: item.imdbID,
      year: Number.isFinite(parsedYear) ? parsedYear : undefined,
    });
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (!open || displayedSuggestions.length === 0) {
      if (e.key === 'Escape') setOpen(false);
      return;
    }

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) => (prev + 1) % displayedSuggestions.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) => (prev <= 0 ? displayedSuggestions.length - 1 : prev - 1));
    } else if (e.key === 'Enter' && activeIndex >= 0) {
      e.preventDefault();
      handleSelect(displayedSuggestions[activeIndex]);
    } else if (e.key === 'Escape') {
      setOpen(false);
      setActiveIndex(-1);
    }
  };

  const isHero = variant === 'hero';

  return (
    <div ref={containerRef} className={`relative w-full ${isHero ? 'max-w-2xl' : 'max-w-md'}`}>
      <form
        onSubmit={handleFormSubmit}
        className={`group flex items-center gap-2 border transition-all duration-200 ${
          isHero
            ? 'rounded-2xl border-white/15 bg-zinc-900/90 p-2 pl-4 shadow-2xl shadow-black/50 backdrop-blur-xl focus-within:border-[#e50914]/70 focus-within:ring-4 focus-within:ring-[#e50914]/15'
            : 'rounded-xl border-white/10 bg-white/5 px-3 py-1.5 focus-within:border-[#e50914]/60 focus-within:bg-zinc-900/95'
        }`}
      >
        <Search
          className={`shrink-0 text-zinc-400 transition-colors group-focus-within:text-[#e50914] ${
            isHero ? 'h-5 w-5' : 'h-4 w-4'
          }`}
        />
        <input
          ref={inputRef}
          type="text"
          value={value}
          disabled={disabled}
          onChange={(e) => {
            onChange(e.target.value);
            setOpen(true);
            setActiveIndex(-1);
          }}
          onFocus={() => {
            if (value.trim().length >= 2) setOpen(true);
          }}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          aria-label="Search movies or web series"
          autoComplete="off"
          className={`w-full bg-transparent text-zinc-100 placeholder:text-zinc-500 focus:outline-none ${
            isHero ? 'text-base sm:text-[17px]' : 'text-sm'
          }`}
        />

        {searching && (
          <Loader2 className="h-4 w-4 shrink-0 animate-spin text-zinc-400" />
        )}

        {value && !searching && (
          <button
            type="button"
            onClick={() => {
              onChange('');
              setSuggestions([]);
              setOpen(false);
              inputRef?.current?.focus();
            }}
            aria-label="Clear search"
            className="rounded-lg p-1 text-zinc-400 transition-colors hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        )}

        {!value && !isHero && (
          <kbd className="hidden rounded border border-white/15 bg-white/5 px-1.5 py-0.5 text-[10px] font-medium text-zinc-400 sm:inline-block">
            /
          </kbd>
        )}

        <button
          type="submit"
          disabled={disabled || !value.trim()}
          className={`shrink-0 cursor-pointer font-semibold text-white transition-all disabled:cursor-not-allowed disabled:opacity-40 ${
            isHero
              ? 'rounded-xl bg-[#e50914] px-5 py-2.5 text-sm hover:bg-[#f40d19] active:scale-[0.98]'
              : 'rounded-lg bg-[#e50914] px-3 py-1 text-xs hover:bg-[#f40d19]'
          }`}
        >
          Match
        </button>
      </form>

      {/* Autocomplete dropdown */}
      {open && value.trim().length >= 2 && (displayedSuggestions.length > 0 || searching) && (
        <div
          role="listbox"
          className="absolute left-0 right-0 top-[calc(100%+8px)] z-50 overflow-hidden rounded-2xl border border-white/10 bg-[#12121a]/98 shadow-2xl shadow-black/70 backdrop-blur-xl"
        >
          {searching && displayedSuggestions.length === 0 ? (
            <div className="flex items-center gap-2.5 px-4 py-3 text-sm text-zinc-400">
              <Loader2 className="h-4 w-4 animate-spin text-[#e50914]" />
              Searching OMDb…
            </div>
          ) : (
            <ul className="max-h-80 divide-y divide-white/5 overflow-y-auto py-1">
              {displayedSuggestions.map((item, idx) => {
                const isActive = idx === activeIndex;
                const TypeIcon = item.type === 'series' ? Tv : Film;
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      role="option"
                      aria-selected={isActive}
                      onMouseEnter={() => setActiveIndex(idx)}
                      onClick={() => handleSelect(item)}
                      className={`flex w-full cursor-pointer items-center gap-3 px-3.5 py-2.5 text-left transition-colors ${
                        isActive ? 'bg-white/10' : 'hover:bg-white/5'
                      }`}
                    >
                      <div className="h-12 w-8 shrink-0 overflow-hidden rounded bg-zinc-800">
                        {item.poster ? (
                          <img
                            src={item.poster}
                            alt=""
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center text-zinc-500">
                            <TypeIcon className="h-4 w-4" />
                          </div>
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-zinc-100">
                          {item.title}
                        </p>
                        <div className="mt-0.5 flex items-center gap-2 text-xs text-zinc-400">
                          <span>{item.year || '—'}</span>
                          <span className="h-1 w-1 rounded-full bg-zinc-600" />
                          <span className="capitalize">
                            {item.type === 'series' ? 'Web Series' : 'Movie'}
                          </span>
                        </div>
                      </div>
                      <span className="shrink-0 rounded-full border border-white/10 bg-white/5 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wider text-zinc-400">
                        {item.source === 'omdb' ? 'OMDb' : 'Quick Pick'}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
