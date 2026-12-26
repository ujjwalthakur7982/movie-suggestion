import { ArrowUpDown, RotateCcw, SlidersHorizontal, Star } from 'lucide-react';
import { FilterState, SortOption, TypeFilter } from '../types/media';

interface FilterBarProps {
  filters: FilterState;
  onChange: (next: FilterState) => void;
  availableGenres: string[];
  counts: {
    all: number;
    movie: number;
    series: number;
    visible: number;
  };
  progress?: {
    loaded: number;
    total: number;
    isFetching: boolean;
  };
}

const RATING_OPTIONS = [
  { label: 'Any Rating', value: 0 },
  { label: '6.0+', value: 6 },
  { label: '7.0+', value: 7 },
  { label: '7.5+', value: 7.5 },
  { label: '8.0+', value: 8 },
  { label: '8.5+', value: 8.5 },
];

const SORT_OPTIONS: { label: string; value: SortOption }[] = [
  { label: 'Most Similar', value: 'similarity' },
  { label: 'Highest Rated', value: 'rating' },
  { label: 'Newest First', value: 'newest' },
];

export function FilterBar({
  filters,
  onChange,
  availableGenres,
  counts,
  progress,
}: FilterBarProps) {
  const hasActiveFilters =
    filters.type !== 'all' ||
    filters.genre !== 'all' ||
    filters.minRating > 0 ||
    filters.sortBy !== 'similarity';

  const typeButtons: { id: TypeFilter; label: string; count: number }[] = [
    { id: 'all', label: 'All', count: counts.all },
    { id: 'movie', label: 'Movies', count: counts.movie },
    { id: 'series', label: 'Web Series', count: counts.series },
  ];

  return (
    <div className="space-y-3 rounded-2xl border border-white/[0.08] bg-[#111118]/90 p-3.5 backdrop-blur-xl sm:p-4">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        {/* Type segmented control */}
        <div className="flex items-center gap-1 self-start rounded-xl border border-white/[0.08] bg-black/40 p-1">
          {typeButtons.map((btn) => {
            const active = filters.type === btn.id;
            return (
              <button
                key={btn.id}
                type="button"
                onClick={() => onChange({ ...filters, type: btn.id })}
                className={`flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all sm:text-[13px] ${
                  active
                    ? 'bg-[#e50914] text-white shadow-md shadow-[#e50914]/25'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                <span>{btn.label}</span>
                <span
                  className={`rounded-full px-1.5 py-0.2 text-[10px] tabular-nums ${
                    active ? 'bg-black/25 text-white' : 'bg-white/5 text-zinc-500'
                  }`}
                >
                  {btn.count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Select filters */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Genre selector */}
          <label className="relative flex items-center">
            <SlidersHorizontal className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-zinc-400" />
            <select
              aria-label="Filter by genre"
              value={filters.genre}
              onChange={(e) => onChange({ ...filters, genre: e.target.value })}
              className="cursor-pointer appearance-none rounded-xl border border-white/10 bg-zinc-900 py-2 pl-8 pr-8 text-xs font-medium text-zinc-200 transition-colors hover:border-white/20 focus:border-[#e50914] focus:outline-none sm:text-[13px]"
            >
              <option value="all">All Genres</option>
              {availableGenres.map((genre) => (
                <option key={genre} value={genre}>
                  {genre}
                </option>
              ))}
            </select>
            <span className="pointer-events-none absolute right-2.5 text-[10px] text-zinc-500">
              ▾
            </span>
          </label>

          {/* Min IMDb Rating */}
          <label className="relative flex items-center">
            <Star className="pointer-events-none absolute left-3 h-3.5 w-3.5 fill-[#f5c518] text-[#f5c518]" />
            <select
              aria-label="Minimum IMDb rating"
              value={filters.minRating}
              onChange={(e) =>
                onChange({ ...filters, minRating: Number(e.target.value) })
              }
              className="cursor-pointer appearance-none rounded-xl border border-white/10 bg-zinc-900 py-2 pl-8 pr-8 text-xs font-medium text-zinc-200 transition-colors hover:border-white/20 focus:border-[#e50914] focus:outline-none sm:text-[13px]"
            >
              {RATING_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.value === 0 ? opt.label : `IMDb ${opt.label}`}
                </option>
              ))}
            </select>
            <span className="pointer-events-none absolute right-2.5 text-[10px] text-zinc-500">
              ▾
            </span>
          </label>

          {/* Sort dropdown */}
          <label className="relative flex items-center">
            <ArrowUpDown className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-zinc-400" />
            <select
              aria-label="Sort recommendations"
              value={filters.sortBy}
              onChange={(e) =>
                onChange({ ...filters, sortBy: e.target.value as SortOption })
              }
              className="cursor-pointer appearance-none rounded-xl border border-white/10 bg-zinc-900 py-2 pl-8 pr-8 text-xs font-medium text-zinc-200 transition-colors hover:border-white/20 focus:border-[#e50914] focus:outline-none sm:text-[13px]"
            >
              {SORT_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
            <span className="pointer-events-none absolute right-2.5 text-[10px] text-zinc-500">
              ▾
            </span>
          </label>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={() =>
                onChange({
                  type: 'all',
                  genre: 'all',
                  minRating: 0,
                  sortBy: 'similarity',
                })
              }
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs font-medium text-zinc-300 transition-colors hover:bg-white/10 hover:text-white"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset
            </button>
          )}
        </div>
      </div>

      {/* Bottom status / progress row */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.06] pt-2.5 text-xs text-zinc-400">
        <span>
          Showing{' '}
          <strong className="font-semibold text-zinc-100">{counts.visible}</strong>{' '}
          of <strong className="font-semibold text-zinc-100">{counts.all}</strong>{' '}
          similar picks
        </span>

        {progress && progress.isFetching && progress.total > 0 && (
          <div className="flex items-center gap-2.5">
            <span className="tabular-nums text-zinc-400">
              Loading live OMDb data ({progress.loaded}/{progress.total})
            </span>
            <div className="h-1.5 w-24 overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full rounded-full bg-[#e50914] transition-all duration-300"
                style={{
                  width: `${Math.round((progress.loaded / progress.total) * 100)}%`,
                }}
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
