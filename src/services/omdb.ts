import {
  MediaRegion,
  MediaType,
  NormalizedMedia,
  OmdbErrorCode,
  OmdbSearchItem,
  OmdbTitleResponse,
} from '../types/media';
import { getActiveApiKey } from './apiKey';
import {
  getCache,
  incrementDailyUsage,
  setCache,
  TTL,
} from './cache';

const OMDB_BASE_URL = 'https://www.omdbapi.com/';

export class OmdbError extends Error {
  code: OmdbErrorCode;

  constructor(code: OmdbErrorCode, message: string) {
    super(message);
    this.name = 'OmdbError';
    this.code = code;
  }
}

function splitList(value?: string): string[] {
  if (!value || value === 'N/A') return [];
  return value
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
}

function parseYearStart(year?: string): number | null {
  if (!year || year === 'N/A') return null;
  const match = year.match(/\d{4}/);
  return match ? Number.parseInt(match[0], 10) : null;
}

function parseRottenTomatoes(raw: OmdbTitleResponse): {
  score: number | null;
  text: string | null;
} {
  const rt = raw.Ratings?.find((r) =>
    r.Source.toLowerCase().includes('rotten tomatoes')
  );
  if (!rt?.Value || rt.Value === 'N/A') {
    return { score: null, text: null };
  }
  const match = rt.Value.match(/(\d+)/);
  return {
    score: match ? Number.parseInt(match[1], 10) : null,
    text: rt.Value,
  };
}

function detectRegion(
  genres: string[],
  languages: string[],
  countries: string[],
  plot: string
): MediaRegion {
  const langLower = languages.map((l) => l.toLowerCase());
  const countryLower = countries.map((c) => c.toLowerCase());
  const genreLower = genres.map((g) => g.toLowerCase());
  const plotLower = plot.toLowerCase();

  const isJapanese =
    langLower.some((l) => l.includes('japanese')) ||
    countryLower.some((c) => c === 'japan');
  const isKorean =
    langLower.some((l) => l.includes('korean')) ||
    countryLower.some((c) => c.includes('south korea') || c === 'korea');
  const isIndian =
    countryLower.some((c) => c.includes('india')) ||
    langLower.some((l) =>
      ['hindi', 'telugu', 'tamil', 'malayalam', 'kannada', 'marathi', 'bengali'].some(
        (il) => l.includes(il)
      )
    );
  const isSouthIndian = langLower.some((l) =>
    ['telugu', 'tamil', 'malayalam', 'kannada'].some((il) => l.includes(il))
  );

  if (
    isJapanese &&
    (genreLower.includes('animation') || plotLower.includes('anime'))
  ) {
    return 'anime';
  }
  if (isKorean) return 'kdrama';
  if (isIndian) {
    if (isSouthIndian && !langLower.every((l) => l === 'hindi')) {
      return 'south-indian';
    }
    return 'bollywood';
  }
  if (
    countryLower.some((c) =>
      ['united states', 'usa', 'united kingdom', 'uk', 'canada', 'australia'].some(
        (w) => c.includes(w)
      )
    ) ||
    langLower.some((l) => l.includes('english'))
  ) {
    return 'hollywood';
  }
  return 'international';
}

export function normalizeOmdbTitle(
  raw: OmdbTitleResponse,
  fromCache = false
): NormalizedMedia {
  const genres = splitList(raw.Genre);
  const languages = splitList(raw.Language);
  const countries = splitList(raw.Country);
  const plot = raw.Plot && raw.Plot !== 'N/A' ? raw.Plot : 'No plot summary available.';
  const type: MediaType =
    raw.Type?.toLowerCase() === 'series' ? 'series' : 'movie';

  const imdbNum =
    raw.imdbRating && raw.imdbRating !== 'N/A'
      ? Number.parseFloat(raw.imdbRating)
      : null;
  const { score: rtScore, text: rtText } = parseRottenTomatoes(raw);
  const metaNum =
    raw.Metascore && raw.Metascore !== 'N/A'
      ? Number.parseInt(raw.Metascore, 10)
      : null;

  return {
    imdbID: raw.imdbID,
    title: raw.Title,
    year: raw.Year && raw.Year !== 'N/A' ? raw.Year.replace(/–$/, '–Present') : '—',
    yearStart: parseYearStart(raw.Year),
    rated: raw.Rated && raw.Rated !== 'N/A' ? raw.Rated : 'Unrated',
    released: raw.Released && raw.Released !== 'N/A' ? raw.Released : '—',
    runtime: raw.Runtime && raw.Runtime !== 'N/A' ? raw.Runtime : '—',
    totalSeasons:
      raw.totalSeasons && raw.totalSeasons !== 'N/A' ? raw.totalSeasons : null,
    type,
    region: detectRegion(genres, languages, countries, plot),
    genres,
    director: raw.Director && raw.Director !== 'N/A' ? raw.Director : '—',
    writers: splitList(raw.Writer),
    actors: splitList(raw.Actors),
    plot,
    languages,
    countries,
    awards: raw.Awards && raw.Awards !== 'N/A' ? raw.Awards : '',
    poster:
      raw.Poster && raw.Poster !== 'N/A' && raw.Poster.startsWith('http')
        ? raw.Poster
        : null,
    imdbRating: Number.isFinite(imdbNum) ? imdbNum : null,
    imdbRatingText:
      raw.imdbRating && raw.imdbRating !== 'N/A' ? raw.imdbRating : 'N/A',
    imdbVotes: raw.imdbVotes && raw.imdbVotes !== 'N/A' ? raw.imdbVotes : '',
    rottenTomatoes: Number.isFinite(rtScore) ? rtScore : null,
    rottenTomatoesText: rtText,
    metascore: Number.isFinite(metaNum) ? metaNum : null,
    metascoreText:
      raw.Metascore && raw.Metascore !== 'N/A' ? raw.Metascore : null,
    boxOffice:
      raw.BoxOffice && raw.BoxOffice !== 'N/A' ? raw.BoxOffice : null,
    fromCache,
  };
}

function classifyOmdbError(message: string): OmdbError {
  const lower = message.toLowerCase();
  if (lower.includes('invalid api key') || lower.includes('no api key')) {
    return new OmdbError(
      'INVALID_KEY',
      'Your OMDb API key appears invalid or inactive. Check VITE_OMDB_API_KEY in .env or update it in API Settings.'
    );
  }
  if (lower.includes('request limit')) {
    return new OmdbError(
      'LIMIT_REACHED',
      'Daily OMDb API limit reached (1,000 requests/day on the free tier). Cached titles still work offline!'
    );
  }
  if (lower.includes('not found') || lower.includes('incorrect imdb id')) {
    return new OmdbError(
      'NOT_FOUND',
      'We could not find that title on OMDb. Try another spelling or pick from the suggestions below.'
    );
  }
  return new OmdbError('UNKNOWN', message || 'Unexpected OMDb API error.');
}

function requireApiKey(): string {
  const { key } = getActiveApiKey();
  if (!key) {
    throw new OmdbError(
      'MISSING_KEY',
      'Add your free OMDb API key to VITE_OMDB_API_KEY in .env (or enter it in API Settings) to load live posters, ratings, and recommendations.'
    );
  }
  return key;
}

export interface FetchTitleParams {
  title?: string;
  imdbID?: string;
  year?: number;
  type?: MediaType;
  fullPlot?: boolean;
}

function buildTitleCacheKey(params: FetchTitleParams): string {
  if (params.imdbID) {
    return `title:id:${params.imdbID}`;
  }
  const normalizedTitle = (params.title ?? '').trim().toLowerCase();
  const y = params.year ? `:${params.year}` : '';
  const t = params.type ? `:${params.type}` : '';
  return `title:t:${normalizedTitle}${y}${t}`;
}

export interface FetchResult<T> {
  data: T;
  fromCache: boolean;
}

export async function fetchOmdbTitle(
  params: FetchTitleParams,
  signal?: AbortSignal
): Promise<FetchResult<NormalizedMedia>> {
  const cacheKey = buildTitleCacheKey(params);
  const cached = getCache<OmdbTitleResponse | null>(cacheKey);
  if (cached !== undefined) {
    if (cached === null) {
      throw new OmdbError(
        'NOT_FOUND',
        `Title "${params.title ?? params.imdbID}" was not found on OMDb.`
      );
    }
    return {
      data: normalizeOmdbTitle(cached, true),
      fromCache: true,
    };
  }

  const apiKey = requireApiKey();
  const url = new URL(OMDB_BASE_URL);
  url.searchParams.set('apikey', apiKey);
  if (params.imdbID) {
    url.searchParams.set('i', params.imdbID);
  } else if (params.title) {
    url.searchParams.set('t', params.title.trim());
    if (params.year) url.searchParams.set('y', String(params.year));
    if (params.type) url.searchParams.set('type', params.type);
  } else {
    throw new OmdbError('NOT_FOUND', 'Please enter a movie or series title.');
  }
  url.searchParams.set('plot', params.fullPlot === false ? 'short' : 'full');

  let response: Response;
  try {
    response = await fetch(url.toString(), { signal });
  } catch (err) {
    if ((err as Error).name === 'AbortError') throw err;
    throw new OmdbError(
      'NETWORK',
      'Could not reach OMDb API. Check your internet connection and try again.'
    );
  }

  incrementDailyUsage();

  if (!response.ok) {
    if (response.status === 401) {
      throw new OmdbError(
        'INVALID_KEY',
        'Invalid OMDb API key (HTTP 401). Please double-check your key in .env or API Settings.'
      );
    }
    throw new OmdbError(
      'NETWORK',
      `OMDb returned HTTP ${response.status}. Please try again in a moment.`
    );
  }

  const payload = (await response.json()) as OmdbTitleResponse;
  if (payload.Response === 'False') {
    const err = classifyOmdbError(payload.Error ?? '');
    if (err.code === 'NOT_FOUND') {
      // Cache negative lookup briefly to save quota on repeated bad titles
      setCache<null>(cacheKey, null, TTL.NOT_FOUND_MS);
    }
    throw err;
  }

  // Populate both query key and canonical imdbID key + plain title key
  setCache(cacheKey, payload, TTL.TITLE_MS);
  if (payload.imdbID) {
    setCache(`title:id:${payload.imdbID}`, payload, TTL.TITLE_MS);
  }

  return {
    data: normalizeOmdbTitle(payload, false),
    fromCache: false,
  };
}

export async function searchOmdb(
  query: string,
  options?: { type?: MediaType; signal?: AbortSignal }
): Promise<FetchResult<OmdbSearchItem[]>> {
  const cleaned = query.trim();
  if (cleaned.length < 2) {
    return { data: [], fromCache: true };
  }

  const cacheKey = `search:${cleaned.toLowerCase()}:${options?.type ?? 'all'}`;
  const cached = getCache<OmdbSearchItem[]>(cacheKey);
  if (cached !== undefined) {
    return { data: cached, fromCache: true };
  }

  const apiKey = requireApiKey();
  const url = new URL(OMDB_BASE_URL);
  url.searchParams.set('apikey', apiKey);
  url.searchParams.set('s', cleaned);
  if (options?.type) url.searchParams.set('type', options.type);

  let response: Response;
  try {
    response = await fetch(url.toString(), { signal: options?.signal });
  } catch (err) {
    if ((err as Error).name === 'AbortError') throw err;
    throw new OmdbError(
      'NETWORK',
      'Could not reach OMDb API for search suggestions.'
    );
  }

  incrementDailyUsage();

  if (response.status === 401) {
    throw new OmdbError(
      'INVALID_KEY',
      'Invalid OMDb API key (HTTP 401). Please update it in .env or API Settings.'
    );
  }

  const payload = (await response.json()) as {
    Search?: OmdbSearchItem[];
    Response: 'True' | 'False';
    Error?: string;
  };

  if (payload.Response === 'False') {
    const err = classifyOmdbError(payload.Error ?? '');
    if (err.code === 'NOT_FOUND') {
      setCache<OmdbSearchItem[]>(cacheKey, [], TTL.SEARCH_MS);
      return { data: [], fromCache: false };
    }
    throw err;
  }

  const filtered = (payload.Search ?? []).filter(
    (item) => item.Type === 'movie' || item.Type === 'series'
  );
  setCache(cacheKey, filtered, TTL.SEARCH_MS);
  return { data: filtered, fromCache: false };
}

/**
 * Resolve a user's free-text query robustly:
 * 1) Try exact match (?t=query)
 * 2) If not found, fall back to ?s=query and fetch the best matching movie/series via ?i=
 */
export async function resolveUserQuery(
  query: string,
  signal?: AbortSignal
): Promise<{
  media: NormalizedMedia;
  liveRequests: number;
  cacheHits: number;
}> {
  let liveRequests = 0;
  let cacheHits = 0;

  try {
    const exact = await fetchOmdbTitle({ title: query }, signal);
    if (exact.fromCache) cacheHits += 1;
    else liveRequests += 1;
    return { media: exact.data, liveRequests, cacheHits };
  } catch (err) {
    if (err instanceof OmdbError && err.code !== 'NOT_FOUND') {
      throw err;
    }
    if ((err as Error).name === 'AbortError') throw err;
    // Exact title lookup counted as 1 request if uncached
    liveRequests += 1;
  }

  // Fallback: OMDb fuzzy search
  const searchRes = await searchOmdb(query, { signal });
  if (searchRes.fromCache) cacheHits += 1;
  else liveRequests += 1;

  const best = searchRes.data[0];
  if (!best) {
    throw new OmdbError(
      'NOT_FOUND',
      `We couldn't find "${query}" on OMDb. Try checking the spelling or selecting a title from our quick picks.`
    );
  }

  const byId = await fetchOmdbTitle({ imdbID: best.imdbID }, signal);
  if (byId.fromCache) cacheHits += 1;
  else liveRequests += 1;

  return { media: byId.data, liveRequests, cacheHits };
}

/**
 * Verify a candidate API key with a single lightweight lookup.
 */
export async function testOmdbApiKey(apiKey: string): Promise<void> {
  const url = new URL(OMDB_BASE_URL);
  url.searchParams.set('apikey', apiKey.trim());
  url.searchParams.set('i', 'tt1375666'); // Inception

  const response = await fetch(url.toString());
  if (response.status === 401) {
    throw new OmdbError('INVALID_KEY', 'Invalid OMDb API key (HTTP 401).');
  }
  const data = (await response.json()) as OmdbTitleResponse;
  if (data.Response === 'False') {
    throw classifyOmdbError(data.Error ?? 'Invalid key');
  }
}
