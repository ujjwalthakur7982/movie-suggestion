import { Film, Tv } from 'lucide-react';
import { useEffect, useState } from 'react';
import { MediaType } from '../types/media';

interface PosterImageProps {
  src: string | null;
  title: string;
  year?: string | number;
  type?: MediaType;
  className?: string;
}

const FALLBACK_GRADIENTS = [
  'from-rose-950/80 via-zinc-900 to-zinc-950',
  'from-amber-950/70 via-zinc-900 to-zinc-950',
  'from-indigo-950/80 via-zinc-900 to-zinc-950',
  'from-emerald-950/70 via-zinc-900 to-zinc-950',
  'from-violet-950/75 via-zinc-900 to-zinc-950',
];

function getGradient(title: string): string {
  let hash = 0;
  for (let i = 0; i < title.length; i++) {
    hash = (hash * 31 + title.charCodeAt(i)) % FALLBACK_GRADIENTS.length;
  }
  return FALLBACK_GRADIENTS[Math.abs(hash)];
}

export function PosterImage({
  src,
  title,
  year,
  type = 'movie',
  className = '',
}: PosterImageProps) {
  const [failed, setFailed] = useState(false);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    setFailed(false);
    setLoaded(false);
  }, [src]);

  const showFallback = !src || failed;

  if (showFallback) {
    const gradient = getGradient(title);
    const Icon = type === 'series' ? Tv : Film;
    return (
      <div
        className={`relative flex h-full w-full flex-col items-center justify-center overflow-hidden bg-gradient-to-br ${gradient} p-4 text-center ${className}`}
      >
        <div
          className="pointer-events-none absolute inset-0 opacity-20"
          style={{
            backgroundImage:
              'radial-gradient(circle at 1px 1px, rgba(255,255,255,0.22) 1px, transparent 0)',
            backgroundSize: '18px 18px',
          }}
        />
        <div className="relative z-10 flex h-12 w-12 items-center justify-center rounded-2xl border border-white/10 bg-black/35 text-zinc-300 shadow-lg">
          <Icon className="h-6 w-6" />
        </div>
        <p className="relative z-10 mt-3 line-clamp-3 font-display text-sm font-bold leading-snug text-zinc-100">
          {title}
        </p>
        {year && (
          <span className="relative z-10 mt-1 text-[11px] font-medium text-zinc-400">
            {year}
          </span>
        )}
        <span className="relative z-10 mt-2 rounded-full border border-white/10 bg-black/30 px-2 py-0.5 text-[10px] uppercase tracking-wider text-zinc-400">
          No Poster
        </span>
      </div>
    );
  }

  return (
    <div className={`relative h-full w-full overflow-hidden bg-zinc-900 ${className}`}>
      {!loaded && <div className="skeleton absolute inset-0" />}
      <img
        src={src}
        alt={`${title} poster`}
        loading="lazy"
        decoding="async"
        onLoad={() => setLoaded(true)}
        onError={() => setFailed(true)}
        className={`h-full w-full object-cover transition-opacity duration-300 ${
          loaded ? 'opacity-100' : 'opacity-0'
        }`}
      />
    </div>
  );
}
