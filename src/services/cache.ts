const CACHE_STORAGE_KEY = 'cinematch:omdb_cache:v1';
const DAILY_USAGE_KEY = 'cinematch:daily_usage:v1';
const RECENT_SEARCHES_KEY = 'cinematch:recent_searches:v1';
const MAX_LOCAL_ENTRIES = 650;

export const TTL = {
  TITLE_MS: 7 * 24 * 60 * 60 * 1000, // 7 days
  SEARCH_MS: 12 * 60 * 60 * 1000, // 12 hours
  NOT_FOUND_MS: 30 * 60 * 1000, // 30 minutes
};

interface CacheEnvelope<T = unknown> {
  value: T;
  expiresAt: number;
  cachedAt: number;
}

interface DailyUsageRecord {
  date: string;
  count: number;
}

const memoryCache = new Map<string, CacheEnvelope>();
let hydrated = false;
let persistTimer: number | null = null;

function getTodayKey(): string {
  return new Date().toISOString().slice(0, 10);
}

function hydrateFromStorage(): void {
  if (hydrated || typeof window === 'undefined') return;
  hydrated = true;

  try {
    const raw = window.localStorage.getItem(CACHE_STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw) as Record<string, CacheEnvelope>;
    const now = Date.now();
    for (const [k, v] of Object.entries(parsed)) {
      if (v && typeof v.expiresAt === 'number' && v.expiresAt > now) {
        memoryCache.set(k, v);
      }
    }
  } catch {
    // Ignore corrupted cache storage
  }
}

function flushToStorage(): void {
  if (typeof window === 'undefined') return;
  try {
    const now = Date.now();
    const entries: [string, CacheEnvelope][] = [];
    for (const [k, v] of memoryCache.entries()) {
      if (v.expiresAt > now) {
        entries.push([k, v]);
      } else {
        memoryCache.delete(k);
      }
    }

    // Evict oldest entries if exceeding cap
    if (entries.length > MAX_LOCAL_ENTRIES) {
      entries.sort((a, b) => a[1].cachedAt - b[1].cachedAt);
      const keep = entries.slice(entries.length - MAX_LOCAL_ENTRIES);
      memoryCache.clear();
      for (const [k, v] of keep) memoryCache.set(k, v);
      entries.length = 0;
      entries.push(...keep);
    }

    const obj: Record<string, CacheEnvelope> = {};
    for (const [k, v] of entries) obj[k] = v;
    window.localStorage.setItem(CACHE_STORAGE_KEY, JSON.stringify(obj));
  } catch {
    // Storage quota exceeded — keep shrinking until write succeeds or skip silently
    try {
      const sorted = Array.from(memoryCache.entries()).sort(
        (a, b) => b[1].cachedAt - a[1].cachedAt
      );
      const trimmed = sorted.slice(0, Math.floor(sorted.length / 2));
      const obj: Record<string, CacheEnvelope> = {};
      for (const [k, v] of trimmed) obj[k] = v;
      window.localStorage.setItem(CACHE_STORAGE_KEY, JSON.stringify(obj));
    } catch {
      // Ignore persistent storage failures (e.g. private browsing)
    }
  }
}

function scheduleFlush(): void {
  if (typeof window === 'undefined') return;
  if (persistTimer !== null) return;
  persistTimer = window.setTimeout(() => {
    persistTimer = null;
    flushToStorage();
  }, 400);
}

export function getCache<T>(key: string): T | undefined {
  hydrateFromStorage();
  const entry = memoryCache.get(key);
  if (!entry) return undefined;
  if (entry.expiresAt <= Date.now()) {
    memoryCache.delete(key);
    return undefined;
  }
  return entry.value as T;
}

export function setCache<T>(key: string, value: T, ttlMs: number): void {
  hydrateFromStorage();
  const now = Date.now();
  memoryCache.set(key, {
    value,
    cachedAt: now,
    expiresAt: now + ttlMs,
  });
  scheduleFlush();
}

export function getCachedTitleCount(): number {
  hydrateFromStorage();
  let count = 0;
  const now = Date.now();
  for (const [key, entry] of memoryCache.entries()) {
    if (key.startsWith('title:') && entry.expiresAt > now && entry.value !== null) {
      count += 1;
    }
  }
  return count;
}

export function clearOmdbCache(): void {
  memoryCache.clear();
  hydrated = true;
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.removeItem(CACHE_STORAGE_KEY);
    } catch {
      // ignore
    }
  }
}

export function getDailyUsageCount(): number {
  if (typeof window === 'undefined') return 0;
  try {
    const raw = window.localStorage.getItem(DAILY_USAGE_KEY);
    if (!raw) return 0;
    const parsed = JSON.parse(raw) as DailyUsageRecord;
    return parsed.date === getTodayKey() ? parsed.count : 0;
  } catch {
    return 0;
  }
}

export function incrementDailyUsage(): number {
  const next = getDailyUsageCount() + 1;
  if (typeof window !== 'undefined') {
    try {
      const record: DailyUsageRecord = { date: getTodayKey(), count: next };
      window.localStorage.setItem(DAILY_USAGE_KEY, JSON.stringify(record));
    } catch {
      // ignore
    }
  }
  return next;
}

export interface RecentSearch {
  title: string;
  imdbID: string;
  year: string;
  type: 'movie' | 'series';
}

export function getRecentSearches(): RecentSearch[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(RECENT_SEARCHES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as RecentSearch[];
    return Array.isArray(parsed) ? parsed.slice(0, 8) : [];
  } catch {
    return [];
  }
}

export function saveRecentSearch(item: RecentSearch): RecentSearch[] {
  const current = getRecentSearches();
  const deduped = current.filter(
    (x) =>
      x.imdbID !== item.imdbID &&
      x.title.toLowerCase() !== item.title.toLowerCase()
  );
  const next = [item, ...deduped].slice(0, 8);
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  }
  return next;
}
