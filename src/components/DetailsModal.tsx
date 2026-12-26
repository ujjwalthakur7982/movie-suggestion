import {
  Award,
  Calendar,
  Clock,
  ExternalLink,
  Globe,
  Sparkles,
  Star,
  Tv,
  Users,
  X,
} from 'lucide-react';
import { useEffect } from 'react';
import { NormalizedMedia } from '../types/media';
import { PosterImage } from './PosterImage';

interface DetailsModalProps {
  media: NormalizedMedia;
  similarityScore?: number;
  reasons?: string[];
  onClose: () => void;
  onFindSimilar: (media: NormalizedMedia) => void;
}

function getMetascoreColor(score: number): string {
  if (score >= 61) return 'bg-emerald-500 text-zinc-950';
  if (score >= 40) return 'bg-amber-400 text-zinc-950';
  return 'bg-rose-500 text-white';
}

export function DetailsModal({
  media,
  similarityScore,
  reasons = [],
  onClose,
  onFindSimilar,
}: DetailsModalProps) {
  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [onClose]);

  const isFresh = media.rottenTomatoes !== null && media.rottenTomatoes >= 60;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-labelledby="details-modal-title"
    >
      {/* Backdrop */}
      <div
        onClick={onClose}
        className="fixed inset-0 bg-black/80 backdrop-blur-sm transition-opacity"
      />

      {/* Modal Panel */}
      <div className="animate-modal-in relative z-10 flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-3xl border border-white/15 bg-[#111118] shadow-2xl shadow-black/80">
        {/* Close Button */}
        <button
          type="button"
          onClick={onClose}
          aria-label="Close modal"
          className="absolute right-4 top-4 z-30 flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-white/15 bg-black/60 text-zinc-200 backdrop-blur-md transition-colors hover:bg-black/90 hover:text-white"
        >
          <X className="h-4.5 w-4.5" />
        </button>

        {/* Scrollable body */}
        <div className="overflow-y-auto">
          {/* Header with blurred backdrop */}
          <div className="relative overflow-hidden border-b border-white/[0.08] p-5 sm:p-7">
            {media.poster && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 scale-110 bg-cover bg-center opacity-25 blur-2xl"
                style={{ backgroundImage: `url(${media.poster})` }}
              />
            )}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#111118] via-[#111118]/80 to-[#111118]/45"
            />

            <div className="relative z-10 flex flex-col gap-5 sm:flex-row sm:items-end">
              <div className="w-32 shrink-0 overflow-hidden rounded-2xl border border-white/15 shadow-2xl sm:w-40">
                <div className="aspect-[2/3]">
                  <PosterImage
                    src={media.poster}
                    title={media.title}
                    year={media.year}
                    type={media.type}
                  />
                </div>
              </div>

              <div className="min-w-0 flex-1 space-y-3 pr-8">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full border border-white/15 bg-white/10 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-100">
                    {media.type === 'series' ? 'Web Series' : 'Movie'}
                  </span>
                  {media.rated !== 'Unrated' && (
                    <span className="rounded border border-white/20 px-1.5 py-0.5 text-[10px] font-semibold text-zinc-200">
                      {media.rated}
                    </span>
                  )}
                  {similarityScore !== undefined && (
                    <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/35 bg-emerald-500/20 px-2.5 py-0.5 text-[11px] font-bold text-emerald-300">
                      <Sparkles className="h-3 w-3" />
                      {similarityScore}% Match
                    </span>
                  )}
                </div>

                <h2
                  id="details-modal-title"
                  className="font-display text-2xl font-extrabold leading-tight text-white sm:text-3xl"
                >
                  {media.title}
                </h2>

                <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-zinc-300 sm:text-sm">
                  <span className="inline-flex items-center gap-1.5">
                    <Calendar className="h-3.5 w-3.5 text-zinc-400" />
                    {media.year}
                  </span>
                  {media.runtime !== '—' && (
                    <span className="inline-flex items-center gap-1.5">
                      <Clock className="h-3.5 w-3.5 text-zinc-400" />
                      {media.runtime}
                    </span>
                  )}
                  {media.totalSeasons && (
                    <span className="inline-flex items-center gap-1.5">
                      <Tv className="h-3.5 w-3.5 text-zinc-400" />
                      {media.totalSeasons}{' '}
                      {media.totalSeasons === '1' ? 'Season' : 'Seasons'}
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Content */}
          <div className="space-y-6 p-5 sm:p-7">
            {/* Scores grid */}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {/* IMDb */}
              <div className="rounded-2xl border border-white/[0.08] bg-white/[0.03] p-3.5">
                <p className="text-[11px] font-medium uppercase tracking-wider text-zinc-400">
                  IMDb Rating
                </p>
                <div className="mt-1.5 flex items-baseline gap-1.5">
                  <Star className="h-4 w-4 self-center fill-[#f5c518] text-[#f5c518]" />
                  <span className="text-xl font-extrabold text-white">
                    {media.imdbRatingText}
                  </span>
                  <span className="text-xs text-zinc-500">/10</span>
                </div>
                {media.imdbVotes && (
                  <p className="mt-0.5 text-[11px] text-zinc-500">
                    {media.imdbVotes} votes
                  </p>
                )}
              </div>

              {/* Rotten Tomatoes */}
              <div className="rounded-2xl border border-white/[0.08] bg-white/[0.03] p-3.5">
                <p className="text-[11px] font-medium uppercase tracking-wider text-zinc-400">
                  Rotten Tomatoes
                </p>
                <div className="mt-1.5 flex items-center gap-2">
                  {media.rottenTomatoesText ? (
                    <>
                      <span
                        className={`h-3 w-3 rounded-full ${
                          isFresh ? 'bg-emerald-400' : 'bg-rose-400'
                        }`}
                      />
                      <span
                        className={`text-xl font-extrabold ${
                          isFresh ? 'text-emerald-300' : 'text-rose-300'
                        }`}
                      >
                        {media.rottenTomatoesText}
                      </span>
                    </>
                  ) : (
                    <span className="text-lg font-bold text-zinc-500">N/A</span>
                  )}
                </div>
                <p className="mt-0.5 text-[11px] text-zinc-500">
                  {media.rottenTomatoes !== null
                    ? isFresh
                      ? 'Fresh Tomatometer'
                      : 'Rotten Tomatometer'
                    : 'Not reported on OMDb'}
                </p>
              </div>

              {/* Metascore */}
              <div className="col-span-2 rounded-2xl border border-white/[0.08] bg-white/[0.03] p-3.5 sm:col-span-1">
                <p className="text-[11px] font-medium uppercase tracking-wider text-zinc-400">
                  Metascore
                </p>
                <div className="mt-1.5 flex items-center gap-2.5">
                  {media.metascore !== null ? (
                    <>
                      <span
                        className={`inline-flex h-8 w-8 items-center justify-center rounded-lg text-sm font-extrabold ${getMetascoreColor(
                          media.metascore
                        )}`}
                      >
                        {media.metascore}
                      </span>
                      <span className="text-xs text-zinc-400">
                        {media.metascore >= 61
                          ? 'Generally Favorable'
                          : media.metascore >= 40
                          ? 'Mixed or Average'
                          : 'Unfavorable'}
                      </span>
                    </>
                  ) : (
                    <span className="text-lg font-bold text-zinc-500">N/A</span>
                  )}
                </div>
              </div>
            </div>

            {/* Why it matches */}
            {reasons.length > 0 && (
              <div className="space-y-2">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                  Why It&apos;s Recommended
                </h3>
                <div className="flex flex-wrap gap-2">
                  {reasons.map((reason) => (
                    <span
                      key={reason}
                      className="inline-flex items-center gap-1 rounded-full border border-rose-500/25 bg-rose-500/10 px-3 py-1 text-xs font-medium text-rose-200"
                    >
                      <Sparkles className="h-3 w-3" />
                      {reason}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Plot */}
            <div className="space-y-2">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                Plot Summary
              </h3>
              <p className="text-[15px] leading-relaxed text-zinc-200">{media.plot}</p>
            </div>

            {/* Genre Tags */}
            {media.genres.length > 0 && (
              <div className="space-y-2">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                  Genres
                </h3>
                <div className="flex flex-wrap gap-2">
                  {media.genres.map((genre) => (
                    <span
                      key={genre}
                      className="rounded-lg border border-white/10 bg-white/[0.06] px-3 py-1 text-xs font-medium text-zinc-200"
                    >
                      {genre}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Credits grid */}
            <div className="grid gap-4 rounded-2xl border border-white/[0.07] bg-white/[0.02] p-4 sm:grid-cols-2">
              <div>
                <h4 className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                  Director
                </h4>
                <p className="mt-1 text-sm font-medium text-zinc-100">{media.director}</p>
              </div>
              <div>
                <h4 className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                  Released
                </h4>
                <p className="mt-1 text-sm font-medium text-zinc-100">{media.released}</p>
              </div>
              {media.writers.length > 0 && (
                <div className="sm:col-span-2">
                  <h4 className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                    Writers
                  </h4>
                  <p className="mt-1 text-sm text-zinc-200">{media.writers.join(', ')}</p>
                </div>
              )}
              {media.actors.length > 0 && (
                <div className="sm:col-span-2">
                  <h4 className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                    <Users className="h-3.5 w-3.5" />
                    Cast
                  </h4>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {media.actors.map((actor) => (
                      <span
                        key={actor}
                        className="rounded-full border border-white/10 bg-black/40 px-2.5 py-1 text-xs text-zinc-200"
                      >
                        {actor}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Extra info row */}
            <div className="flex flex-wrap gap-x-6 gap-y-2 text-xs text-zinc-400">
              {media.languages.length > 0 && (
                <span className="inline-flex items-center gap-1.5">
                  <Globe className="h-3.5 w-3.5 text-zinc-500" />
                  <span className="text-zinc-300">{media.languages.join(', ')}</span>
                </span>
              )}
              {media.countries.length > 0 && (
                <span>
                  Country: <span className="text-zinc-300">{media.countries.join(', ')}</span>
                </span>
              )}
              {media.boxOffice && (
                <span>
                  Box Office: <span className="text-zinc-300">{media.boxOffice}</span>
                </span>
              )}
            </div>

            {media.awards && (
              <div className="flex items-start gap-2.5 rounded-xl border border-amber-500/20 bg-amber-500/5 px-3.5 py-2.5 text-xs text-amber-200/90">
                <Award className="mt-0.5 h-4 w-4 shrink-0 text-[#f5c518]" />
                <span>{media.awards}</span>
              </div>
            )}

            {/* Action buttons */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.08] pt-4">
              <a
                href={`https://www.imdb.com/title/${media.imdbID}/`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-xs font-semibold text-zinc-200 transition-colors hover:bg-white/10 hover:text-white"
              >
                Open on IMDb
                <ExternalLink className="h-3.5 w-3.5" />
              </a>

              <button
                type="button"
                onClick={() => onFindSimilar(media)}
                className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#e50914] px-5 py-2.5 text-xs font-bold text-white shadow-lg shadow-[#e50914]/25 transition-all hover:bg-[#f40d19] active:scale-[0.98]"
              >
                <Sparkles className="h-4 w-4" />
                Find Similar to This
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
