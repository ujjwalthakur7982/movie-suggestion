export type MediaType = 'movie' | 'series';

export type MediaRegion =
  | 'hollywood'
  | 'bollywood'
  | 'south-indian'
  | 'anime'
  | 'kdrama'
  | 'international';

export interface OmdbRating {
  Source: string;
  Value: string;
}

export interface OmdbSearchItem {
  Title: string;
  Year: string;
  imdbID: string;
  Type: string;
  Poster: string;
}

export interface OmdbTitleResponse {
  Title: string;
  Year: string;
  Rated: string;
  Released: string;
  Runtime: string;
  Genre: string;
  Director: string;
  Writer: string;
  Actors: string;
  Plot: string;
  Language: string;
  Country: string;
  Awards: string;
  Poster: string;
  Ratings: OmdbRating[];
  Metascore: string;
  imdbRating: string;
  imdbVotes: string;
  imdbID: string;
  Type: string;
  DVD?: string;
  BoxOffice?: string;
  Production?: string;
  Website?: string;
  totalSeasons?: string;
  Response: 'True' | 'False';
  Error?: string;
}

export interface NormalizedMedia {
  imdbID: string;
  title: string;
  year: string;
  yearStart: number | null;
  rated: string;
  released: string;
  runtime: string;
  totalSeasons: string | null;
  type: MediaType;
  region: MediaRegion;
  genres: string[];
  director: string;
  writers: string[];
  actors: string[];
  plot: string;
  languages: string[];
  countries: string[];
  awards: string;
  poster: string | null;
  imdbRating: number | null;
  imdbRatingText: string;
  imdbVotes: string;
  rottenTomatoes: number | null;
  rottenTomatoesText: string | null;
  metascore: number | null;
  metascoreText: string | null;
  boxOffice: string | null;
  fromCache?: boolean;
}

export interface CatalogEntry {
  title: string;
  year?: number;
  type: MediaType;
  region: MediaRegion;
  genres: string[];
  vibes: string[];
  directors?: string[];
  actors?: string[];
  keywords?: string[];
  explicitSimilar?: string[];
}

export interface RecommendationCandidate {
  entry: CatalogEntry;
  similarityScore: number; // 0-100 display score
  rawScore: number;
  reasons: string[];
}

export interface RecommendationCardItem {
  id: string;
  candidate: RecommendationCandidate;
  media: NormalizedMedia | null;
  status: 'loading' | 'ready' | 'error';
  error?: string;
}

export type SortOption = 'similarity' | 'rating' | 'newest';
export type TypeFilter = 'all' | 'movie' | 'series';

export interface FilterState {
  type: TypeFilter;
  genre: string;
  minRating: number;
  sortBy: SortOption;
}

export type OmdbErrorCode =
  | 'MISSING_KEY'
  | 'INVALID_KEY'
  | 'LIMIT_REACHED'
  | 'NOT_FOUND'
  | 'NETWORK'
  | 'UNKNOWN';

export interface ApiStats {
  liveRequests: number;
  cacheHits: number;
  cachedTitles: number;
  dailyUsed: number;
}
