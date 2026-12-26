import { Sparkles, Star } from 'lucide-react';
import { RecommendationCardItem } from '../types/media';
import { PosterImage } from './PosterImage';

interface MediaCardProps {
  item: RecommendationCardItem;
  onSelect: (item: RecommendationCardItem) => void;
  index?: number;
}

export function MediaCard({ item, onSelect, index = 0 }: MediaCardProps) {
  const { media, candidate, status } = item;

  if (status === 'loading') {
    return <MediaCardSkeleton hintTitle={candidate.entry.title} />;
  }

  const title = media?.title ?? candidate.entry.title;
  const year = media?.year ?? (candidate.entry.year ? String(candidate.entry.year) : '—');
  const type = media?.type ?? candidate.entry.type;
  const imdbText = media?.imdbRatingText ?? 'N/A';
  const rtScore = media?.rottenTomatoes ?? null;
  const rtText = media?.rottenTomatoesText ?? null;
  const match = candidate.similarityScore;

  const isFresh = rtScore !== null && rtScore >= 60;
  const matchBadgeClass =
    match >= 90
      ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/30'
      : match >= 82
      ? 'bg-amber-500/20 text-amber-200 border-amber-400/30'
      : 'bg-zinc-900/80 text-zinc-200 border-white/15';

  return (
    <button
      type="button"
      onClick={() => onSelect(item)}
      style={{ animationDelay: `${Math.min(index * 24, 320)}ms` }}
      className="animate-fade-in-up group relative flex cursor-pointer flex-col overflow-hidden rounded-2xl border border-white/[0.07] bg-[#13131b] text-left opacity-0 shadow-lg shadow-black/30 transition-all duration-300 hover:-translate-y-1.5 hover:border-white/20 hover:shadow-2xl hover:shadow-black/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e50914]"
    >
      {/* Poster container */}
      <div className="relative aspect-[2/3] w-full overflow-hidden bg-zinc-900">
        <div className="h-full w-full transition-transform duration-500 ease-out group-hover:scale-105">
          <PosterImage
            src={media?.poster ?? null}
            title={title}
            year={year}
            type={type}
          />
        </div>

        {/* Bottom gradient scrim for readability */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-[#13131b] via-[#13131b]/55 to-transparent" />

        {/* Top badges */}
        <div className="absolute inset-x-2.5 top-2.5 flex items-start justify-between gap-2">
          <span
            className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-bold backdrop-blur-md ${matchBadgeClass}`}
          >
            <Sparkles className="h-3 w-3" />
            {match}%
          </span>

          <span className="rounded-full border border-white/15 bg-black/65 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-zinc-100 backdrop-blur-md">
            {type === 'series' ? 'Series' : 'Movie'}
          </span>
        </div>

        {/* Hover detail overlay with match reasons */}
        <div className="pointer-events-none absolute inset-x-2.5 bottom-2.5 flex flex-col gap-1.5 opacity-0 transition-all duration-200 group-hover:opacity-100">
          <div className="flex flex-wrap gap-1">
            {candidate.reasons.slice(0, 2).map((reason) => (
              <span
                key={reason}
                className="rounded-md border border-white/15 bg-black/75 px-1.5 py-0.5 text-[10px] font-medium text-zinc-100 backdrop-blur-md"
              >
                {reason}
              </span>
            ))}
          </div>
          <span className="text-[11px] font-semibold text-[#ff4d56]">
            Click for details →
          </span>
        </div>
      </div>

      {/* Card Footer */}
      <div className="flex flex-1 flex-col justify-between gap-2.5 p-3">
        <div>
          <h3 className="line-clamp-2 font-display text-[14.5px] font-bold leading-snug text-zinc-100 transition-colors group-hover:text-white">
            {title}
          </h3>
          <div className="mt-1 flex items-center gap-2 text-xs text-zinc-400">
            <span className="tabular-nums">{year}</span>
            {media?.genres?.[0] && (
              <>
                <span className="h-1 w-1 rounded-full bg-zinc-600" />
                <span className="truncate">{media.genres[0]}</span>
              </>
            )}
          </div>
        </div>

        {/* Ratings row */}
        <div className="flex items-center justify-between gap-2 border-t border-white/[0.06] pt-2">
          {/* IMDb rating */}
          <div className="flex items-center gap-1" title="IMDb Rating">
            <Star className="h-3.5 w-3.5 fill-[#f5c518] text-[#f5c518]" />
            <span className="text-xs font-bold tabular-nums text-zinc-100">
              {imdbText}
            </span>
          </div>

          {/* Rotten Tomatoes score */}
          {rtText ? (
            <div
              className="flex items-center gap-1 rounded-md bg-white/[0.04] px-1.5 py-0.5"
              title="Rotten Tomatoes Score"
            >
              <span
                aria-hidden="true"
                className={`h-2 w-2 rounded-full ${
                  isFresh ? 'bg-emerald-400' : 'bg-rose-400'
                }`}
              />
              <span
                className={`text-[11px] font-bold tabular-nums ${
                  isFresh ? 'text-emerald-300' : 'text-rose-300'
                }`}
              >
                {rtText}
              </span>
            </div>
          ) : (
            <span
              className="text-[11px] font-medium text-zinc-600"
              title="Rotten Tomatoes score unavailable on OMDb"
            >
              RT —
            </span>
          )}
        </div>
      </div>
    </button>
  );
}

export function MediaCardSkeleton({ hintTitle }: { hintTitle?: string }) {
  return (
    <div className="flex flex-col overflow-hidden rounded-2xl border border-white/[0.06] bg-[#13131b]">
      <div className="skeleton relative aspect-[2/3] w-full">
        {hintTitle && (
          <div className="absolute inset-x-3 bottom-3">
            <p className="truncate text-[11px] font-medium text-zinc-500/80">
              {hintTitle}
            </p>
          </div>
        )}
      </div>
      <div className="flex flex-col gap-2.5 p-3">
        <div className="skeleton h-4 w-4/5 rounded-md" />
        <div className="skeleton h-3 w-2/5 rounded-md" />
        <div className="flex items-center justify-between border-t border-white/[0.05] pt-2">
          <div className="skeleton h-3.5 w-10 rounded" />
          <div className="skeleton h-3.5 w-12 rounded" />
        </div>
      </div>
    </div>
  );
}
