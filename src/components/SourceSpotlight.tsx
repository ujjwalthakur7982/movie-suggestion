import { Calendar, Clock, Info, Layers, Sparkles, Star, Tv } from 'lucide-react';
import { REGION_LABELS } from '../data/catalog';
import { MediaRegion, NormalizedMedia } from '../types/media';
import { PosterImage } from './PosterImage';

interface SourceSpotlightProps {
  media: NormalizedMedia;
  region: MediaRegion;
  inferredVibes: string[];
  onOpenDetails: () => void;
}

function formatVibe(vibe: string): string {
  return vibe
    .split('-')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

function metascoreClass(score: number): string {
  if (score >= 61) return 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40';
  if (score >= 40) return 'bg-amber-500/20 text-amber-300 border-amber-500/40';
  return 'bg-rose-500/20 text-rose-300 border-rose-500/40';
}

export function SourceSpotlight({
  media,
  region,
  inferredVibes,
  onOpenDetails,
}: SourceSpotlightProps) {
  const isFresh = media.rottenTomatoes !== null && media.rottenTomatoes >= 60;

  return (
    <section className="animate-fade-in-up relative overflow-hidden rounded-3xl border border-white/10 bg-[#101017] shadow-2xl shadow-black/50">
      {/* Blurred atmospheric backdrop */}
      {media.poster && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 scale-110 bg-cover bg-center opacity-25 blur-2xl"
          style={{ backgroundImage: `url(${media.poster})` }}
        />
      )}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#0b0b10] via-[#0b0b10]/88 to-[#0b0b10]/65"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0b0b10] via-transparent to-black/20"
      />

      <div className="relative z-10 flex flex-col gap-6 p-5 sm:flex-row sm:items-start sm:p-7 lg:gap-8 lg:p-8">
        {/* Poster */}
        <div className="mx-auto w-36 shrink-0 overflow-hidden rounded-2xl border border-white/15 shadow-2xl shadow-black/60 sm:mx-0 sm:w-44 lg:w-48">
          <div className="aspect-[2/3]">
            <PosterImage
              src={media.poster}
              title={media.title}
              year={media.year}
              type={media.type}
            />
          </div>
        </div>

        {/* Metadata */}
        <div className="flex min-w-0 flex-1 flex-col gap-4">
          <div className="space-y-2.5">
            {/* Label row */}
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-full border border-[#e50914]/40 bg-[#e50914]/15 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-rose-300">
                <Sparkles className="h-3 w-3" />
                Matching Based On
              </span>
              <span className="rounded-full border border-white/15 bg-white/5 px-2.5 py-0.5 text-[11px] font-medium text-zinc-200">
                {media.type === 'series' ? 'Web Series' : 'Movie'}
              </span>
              <span className="rounded-full border border-white/10 bg-black/35 px-2.5 py-0.5 text-[11px] font-medium text-zinc-300">
                {REGION_LABELS[region]}
              </span>
              {media.fromCache && (
                <span className="rounded-full border border-emerald-500/25 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-emerald-300">
                  Instant Cache
                </span>
              )}
            </div>

            <h1 className="font-display text-2xl font-extrabold tracking-tight text-white sm:text-4xl">
              {media.title}
            </h1>

            {/* Year / Rated / Runtime / Seasons */}
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm text-zinc-300">
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="h-3.5 w-3.5 text-zinc-400" />
                {media.year}
              </span>
              {media.rated !== 'Unrated' && (
                <span className="rounded border border-white/20 px-1.5 py-0.2 text-[11px] font-semibold text-zinc-200">
                  {media.rated}
                </span>
              )}
              {media.type === 'series' && media.totalSeasons ? (
                <span className="inline-flex items-center gap-1.5">
                  <Tv className="h-3.5 w-3.5 text-zinc-400" />
                  {media.totalSeasons} {media.totalSeasons === '1' ? 'Season' : 'Seasons'}
                </span>
              ) : null}
              {media.runtime !== '—' && (
                <span className="inline-flex items-center gap-1.5">
                  <Clock className="h-3.5 w-3.5 text-zinc-400" />
                  {media.runtime}
                </span>
              )}
            </div>
          </div>

          {/* Scores strip */}
          <div className="flex flex-wrap items-center gap-2.5">
            {/* IMDb */}
            <div className="flex items-center gap-2 rounded-xl border border-[#f5c518]/25 bg-[#f5c518]/10 px-3 py-1.5">
              <Star className="h-4 w-4 fill-[#f5c518] text-[#f5c518]" />
              <div className="leading-none">
                <span className="text-sm font-bold text-white">{media.imdbRatingText}</span>
                <span className="text-xs text-zinc-400">/10</span>
              </div>
              {media.imdbVotes && (
                <span className="border-l border-white/15 pl-2 text-[11px] text-zinc-400">
                  {media.imdbVotes} votes
                </span>
              )}
            </div>

            {/* Rotten Tomatoes */}
            {media.rottenTomatoesText && (
              <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-1.5">
                <span
                  aria-hidden="true"
                  className={`h-2.5 w-2.5 rounded-full ${
                    isFresh ? 'bg-emerald-400' : 'bg-rose-400'
                  }`}
                />
                <span className="text-xs text-zinc-400">RT</span>
                <span
                  className={`text-sm font-bold ${
                    isFresh ? 'text-emerald-300' : 'text-rose-300'
                  }`}
                >
                  {media.rottenTomatoesText}
                </span>
              </div>
            )}

            {/* Metascore */}
            {media.metascore !== null && (
              <div
                className={`flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold ${metascoreClass(
                  media.metascore
                )}`}
              >
                <span className="font-extrabold">{media.metascore}</span>
                <span className="opacity-80">Metascore</span>
              </div>
            )}
          </div>

          {/* Plot */}
          <p className="max-w-3xl text-sm leading-relaxed text-zinc-300 sm:text-[15px] line-clamp-3">
            {media.plot}
          </p>

          {/* Genre & Vibe tags */}
          <div className="flex flex-wrap items-center gap-1.5">
            {media.genres.map((genre) => (
              <span
                key={genre}
                className="rounded-lg border border-white/10 bg-white/[0.06] px-2.5 py-1 text-xs font-medium text-zinc-200"
              >
                {genre}
              </span>
            ))}
            {inferredVibes.slice(0, 4).map((vibe) => (
              <span
                key={vibe}
                className="inline-flex items-center gap-1 rounded-lg border border-rose-500/20 bg-rose-500/10 px-2.5 py-1 text-xs font-medium text-rose-200"
              >
                <Layers className="h-3 w-3 opacity-70" />
                {formatVibe(vibe)}
              </span>
            ))}
          </div>

          {/* Director / Cast & Action */}
          <div className="flex flex-col gap-3 border-t border-white/[0.08] pt-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-0.5 text-xs text-zinc-400">
              {media.director !== '—' && (
                <p>
                  <span className="font-medium text-zinc-500">Director:</span>{' '}
                  <span className="text-zinc-200">{media.director}</span>
                </p>
              )}
              {media.actors.length > 0 && (
                <p className="line-clamp-1">
                  <span className="font-medium text-zinc-500">Cast:</span>{' '}
                  <span className="text-zinc-200">{media.actors.slice(0, 4).join(', ')}</span>
                </p>
              )}
            </div>

            <button
              type="button"
              onClick={onOpenDetails}
              className="inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/10 px-4 py-2 text-xs font-semibold text-white backdrop-blur-md transition-colors hover:bg-white/20"
            >
              <Info className="h-3.5 w-3.5" />
              Full Details
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}

export function SourceSpotlightSkeleton() {
  return (
    <div className="flex flex-col gap-6 rounded-3xl border border-white/[0.07] bg-[#101017] p-5 sm:flex-row sm:p-7 lg:p-8">
      <div className="skeleton mx-auto aspect-[2/3] w-36 shrink-0 rounded-2xl sm:mx-0 sm:w-44 lg:w-48" />
      <div className="flex flex-1 flex-col gap-4">
        <div className="flex gap-2">
          <div className="skeleton h-5 w-32 rounded-full" />
          <div className="skeleton h-5 w-20 rounded-full" />
        </div>
        <div className="skeleton h-9 w-2/3 rounded-xl" />
        <div className="flex gap-3">
          <div className="skeleton h-8 w-28 rounded-xl" />
          <div className="skeleton h-8 w-24 rounded-xl" />
          <div className="skeleton h-8 w-24 rounded-xl" />
        </div>
        <div className="space-y-2">
          <div className="skeleton h-4 w-full rounded" />
          <div className="skeleton h-4 w-5/6 rounded" />
          <div className="skeleton h-4 w-2/3 rounded" />
        </div>
        <div className="flex gap-2 pt-2">
          <div className="skeleton h-6 w-16 rounded-lg" />
          <div className="skeleton h-6 w-20 rounded-lg" />
          <div className="skeleton h-6 w-16 rounded-lg" />
        </div>
      </div>
    </div>
  );
}
