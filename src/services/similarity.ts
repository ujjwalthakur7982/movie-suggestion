import { CURATED_CATALOG } from '../data/catalog';
import {
  CatalogEntry,
  MediaRegion,
  NormalizedMedia,
  RecommendationCandidate,
} from '../types/media';

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'with', 'his', 'her', 'their', 'that', 'this', 'from',
  'into', 'about', 'after', 'before', 'when', 'where', 'while', 'they', 'them',
  'who', 'whom', 'which', 'what', 'will', 'would', 'could', 'should', 'have',
  'has', 'had', 'been', 'being', 'are', 'was', 'were', 'not', 'but', 'only',
  'also', 'just', 'over', 'under', 'must', 'more', 'most', 'very', 'some',
  'such', 'through', 'during', 'until', 'against', 'between', 'life', 'lives',
  'world', 'story', 'finds', 'find', 'must', 'tries', 'sets', 'young', 'man',
  'woman', 'two', 'three', 'one', 'new', 'old', 'own', 'back', 'out', 'all',
  'can', 'may', 'way', 'time', 'years', 'year', 'day', 'days', 'him', 'she',
]);

/**
 * Dictionary mapping OMDb plot phrases/tokens to canonical vibes
 * so even titles NOT in our curated catalog get smart vibe matching.
 */
const VIBE_TRIGGERS: Record<string, string[]> = {
  'mind-bending': ['dream', 'subconscious', 'reality', 'simulation', 'paradox', 'amnesia', 'parallel', 'multiverse', 'mind', 'hallucination', 'illusion'],
  'time-travel': ['time loop', 'time travel', 'time machine', 'past', 'future', 'timeline', 'wormhole', 'temporal', '1986', 'reset'],
  'heist': ['heist', 'robbery', 'bank', 'thief', 'con artist', 'vault', 'counterfeit', 'scam', 'steal', 'caper'],
  'revenge': ['revenge', 'vengeance', 'avenge', 'retribution', 'payback', 'betrayed'],
  'survival': ['survive', 'survival', 'trapped', 'outbreak', 'apocalypse', 'stranded', 'escape', 'zombie', 'pandemic', 'virus'],
  'psychological': ['psychological', 'psychopath', 'insanity', 'obsession', 'mental', 'trauma', 'manipulat', 'paranoi', 'sociopath'],
  'detective': ['detective', 'investigat', 'fbi', 'prosecutor', 'forensic', 'cold case', 'clue', 'murder mystery', 'police', 'cop'],
  'serial-killer': ['serial killer', 'murderer', 'killer', 'bodies', 'homicide', 'massacre'],
  'gangster': ['mafia', 'mob', 'cartel', 'gangster', 'underworld', 'drug', 'smuggl', 'crime lord', 'syndicate', 'kingpin'],
  'espionage': ['spy', 'espionage', 'agent', 'intelligence', 'cia', 'mi6', 'raw', 'mission', 'assassin', 'undercover', 'mole'],
  'dystopian': ['dystopia', 'regime', 'totalitarian', 'oppress', 'rebellion', 'wasteland', 'bunker', 'class divide'],
  'cyberpunk': ['cyber', 'hacker', 'ai ', 'artificial intelligence', 'android', 'cyborg', 'replicant', 'robot', 'tech'],
  'space': ['space', 'mars', 'astronaut', 'planet', 'galaxy', 'alien', 'orbit', 'moon', 'interstellar', 'starship'],
  'supernatural': ['ghost', 'demon', 'curse', 'spirit', 'haunted', 'possession', 'supernatural', 'witch', 'exorc', 'shaman', 'vampire'],
  'folk-horror': ['folklore', 'ritual', 'village', 'legend', 'deity', 'cult', 'mytholog', 'ancient'],
  'political': ['politic', 'empire', 'throne', 'kingdom', 'corrupt', 'dynasty', 'revolution', 'senate', 'government'],
  'epic': ['epic', 'kingdom', 'battle', 'war', 'army', 'throne', 'destiny', 'legendary'],
  'friendship': ['friend', 'buddy', 'crew', 'team', 'bond', 'brotherhood', 'college', 'hostel'],
  'coming-of-age': ['teen', 'high school', 'school', 'growing up', 'student', 'coming of age', 'youth', 'college'],
  'romantic': ['love', 'romance', 'heartbreak', 'first love', 'couple', 'relationship', 'wedding', 'reunion'],
  'emotional': ['grief', 'family', 'father', 'mother', 'daughter', 'son', 'loss', 'healing', 'redemption', 'hope', 'sacrifice'],
  'family': ['family', 'brother', 'sister', 'parent', 'father', 'mother', 'home', 'household', 'dynasty'],
  'prison': ['prison', 'inmate', 'convict', 'jail', 'cell', 'death row', 'warden'],
  'courtroom': ['lawyer', 'court', 'trial', 'judge', 'attorney', 'verdict', 'innocence'],
  'finance': ['stock', 'wall street', 'billionaire', 'bank', 'fraud', 'money', 'startup', 'company', 'empire'],
  'sports': ['boxing', 'racing', 'cricket', 'football', 'wrestl', 'hockey', 'chess', 'volleyball', 'fencing', 'olympic', 'coach', 'athlete'],
  'music': ['music', 'band', 'jazz', 'piano', 'pianist', 'drum', 'singer', 'song', 'rockstar'],
  'superhero': ['superhero', 'superpower', 'mutant', 'vigilante', 'hero'],
  'satire': ['satire', 'class', 'society', 'wealthy', 'rich', 'poor', 'elite', 'ironic'],
  'dark-comedy': ['absurd', 'bizarre', 'unhinged', 'chaos', 'dark comedy', 'quirky'],
  'twist': ['twist', 'secret', 'mystery', 'hidden', 'identity', 'alibi', 'disappear', 'missing'],
  'small-town': ['small town', 'village', 'rural', 'neighborhood', 'countryside'],
  'road-trip': ['road trip', 'journey', 'across the country', 'travel', 'voyage'],
  'period': ['century', '1940', '1950', '1960', '1970', '1980', 'wwii', 'wwi', 'historical', 'ancient', 'joseon', 'feudal', 'victorian'],
  'slice-of-life': ['everyday', 'middle class', 'ordinary', 'daily', 'neighborhood', 'warm'],
  'based-on-true-story': ['true story', 'real-life', 'biography', 'biopic', 'inspired by'],
};

function normalizeTitleKey(title: string): string {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

function tokenize(text: string): Set<string> {
  const words = text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !STOP_WORDS.has(w));
  return new Set(words);
}

function inferVibesFromPlot(plot: string, genres: string[]): Set<string> {
  const haystack = `${plot} ${genres.join(' ')}`.toLowerCase();
  const inferred = new Set<string>();
  for (const [vibe, triggers] of Object.entries(VIBE_TRIGGERS)) {
    if (triggers.some((t) => haystack.includes(t))) {
      inferred.add(vibe);
    }
  }
  return inferred;
}

function formatVibeLabel(vibe: string): string {
  return vibe
    .split('-')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

function findMatchingCatalogEntry(source: NormalizedMedia): CatalogEntry | undefined {
  const key = normalizeTitleKey(source.title);
  const exactWithYear = CURATED_CATALOG.find(
    (entry) =>
      normalizeTitleKey(entry.title) === key &&
      (!entry.year || !source.yearStart || Math.abs(entry.year - source.yearStart) <= 1)
  );
  if (exactWithYear) return exactWithYear;
  return CURATED_CATALOG.find((entry) => normalizeTitleKey(entry.title) === key);
}

function regionAffinityScore(sourceRegion: MediaRegion, targetRegion: MediaRegion): number {
  if (sourceRegion === targetRegion) return 14;
  // Cross-affinity between Bollywood and South Indian / Hindi-dubbed cinema
  if (
    (sourceRegion === 'bollywood' && targetRegion === 'south-indian') ||
    (sourceRegion === 'south-indian' && targetRegion === 'bollywood')
  ) {
    return 10;
  }
  // Soft cross-affinity between Korean & Japanese thriller/anime sensibilities
  if (
    (sourceRegion === 'kdrama' && targetRegion === 'anime') ||
    (sourceRegion === 'anime' && targetRegion === 'kdrama')
  ) {
    return 4;
  }
  // International series like Money Heist / Alice in Borderland bridge globally
  if (sourceRegion === 'international' || targetRegion === 'international') {
    return 5;
  }
  return 0;
}

export function generateRecommendations(
  source: NormalizedMedia,
  options?: { minCount?: number; maxCount?: number; additionalCandidates?: CatalogEntry[] }
): { candidates: RecommendationCandidate[]; sourceRegion: MediaRegion; inferredVibes: string[] } {
  const minCount = options?.minCount ?? 24;
  const maxCount = options?.maxCount ?? 28;

  const sourceKey = normalizeTitleKey(source.title);
  const matchedEntry = findMatchingCatalogEntry(source);
  const sourceRegion: MediaRegion = matchedEntry?.region ?? source.region;

  // Merge genres, vibes, keywords, actors, directors from both live OMDb & curated entry
  const sourceGenres = new Set(
    [...source.genres, ...(matchedEntry?.genres ?? [])].map((g) => g.toLowerCase())
  );
  const inferredVibesSet = inferVibesFromPlot(source.plot, source.genres);
  for (const v of matchedEntry?.vibes ?? []) inferredVibesSet.add(v);

  const sourceDirectors = new Set(
    [
      ...(source.director && source.director !== '—'
        ? source.director.split(',').map((d) => d.trim().toLowerCase())
        : []),
      ...(matchedEntry?.directors ?? []).map((d) => d.toLowerCase()),
    ].filter(Boolean)
  );
  const sourceActors = new Set(
    [
      ...source.actors.map((a) => a.toLowerCase()),
      ...(matchedEntry?.actors ?? []).map((a) => a.toLowerCase()),
    ].filter(Boolean)
  );
  const sourceKeywords = tokenize(
    `${source.plot} ${(matchedEntry?.keywords ?? []).join(' ')}`
  );

  const explicitSet = new Set(
    (matchedEntry?.explicitSimilar ?? []).map(normalizeTitleKey)
  );

  // Also collect reverse-curated explicit links (titles that explicitly list this title)
  const reverseExplicitSet = new Set<string>();
  for (const entry of CURATED_CATALOG) {
    if (entry.explicitSimilar?.some((t) => normalizeTitleKey(t) === sourceKey)) {
      reverseExplicitSet.add(normalizeTitleKey(entry.title));
    }
  }

  const pool = [...CURATED_CATALOG, ...(options?.additionalCandidates ?? [])];
  const seenKeys = new Set<string>([sourceKey]);
  const scored: RecommendationCandidate[] = [];

  for (const entry of pool) {
    const entryKey = normalizeTitleKey(entry.title);
    if (seenKeys.has(entryKey)) continue;
    seenKeys.add(entryKey);

    let rawScore = 0;
    const reasonSet: string[] = [];

    // 1. Hand-curated explicit similarity boost (strongest editorial signal)
    const explicitOrder = matchedEntry?.explicitSimilar?.findIndex(
      (t) => normalizeTitleKey(t) === entryKey
    );
    if (explicitOrder !== undefined && explicitOrder >= 0) {
      rawScore += Math.max(26, 44 - explicitOrder * 1.4);
      reasonSet.push('Curated Match');
    } else if (reverseExplicitSet.has(entryKey)) {
      rawScore += 22;
      reasonSet.push('Closely Paired');
    }

    // 2. Genre overlap (Jaccard + hit weight)
    const entryGenres = new Set(entry.genres.map((g) => g.toLowerCase()));
    const sharedGenres: string[] = [];
    for (const g of entry.genres) {
      if (sourceGenres.has(g.toLowerCase())) sharedGenres.push(g);
    }
    if (sharedGenres.length > 0) {
      const unionSize = new Set([...sourceGenres, ...entryGenres]).size || 1;
      const jaccard = sharedGenres.length / unionSize;
      rawScore += jaccard * 26 + Math.min(sharedGenres.length, 4) * 3.5;
      if (sharedGenres.length >= 2) {
        reasonSet.push(sharedGenres.slice(0, 2).join(' · '));
      } else {
        reasonSet.push(sharedGenres[0]);
      }
    }

    // 3. Vibe / tone / theme overlap
    const sharedVibes: string[] = [];
    for (const vibe of entry.vibes) {
      if (inferredVibesSet.has(vibe)) sharedVibes.push(vibe);
    }
    if (sharedVibes.length > 0) {
      rawScore += Math.min(sharedVibes.length, 5) * 7.5;
      reasonSet.unshift(`Vibe: ${formatVibeLabel(sharedVibes[0])}`);
    }

    // 4. Keyword overlap against OMDb plot
    const entryKeywords = tokenize((entry.keywords ?? []).join(' '));
    let keywordHits = 0;
    for (const kw of entryKeywords) {
      if (sourceKeywords.has(kw)) keywordHits += 1;
    }
    if (keywordHits > 0) {
      rawScore += Math.min(keywordHits, 4) * 4;
    }

    // 5. Same director / creator
    const sharedDirectors = (entry.directors ?? []).filter((d) =>
      sourceDirectors.has(d.toLowerCase())
    );
    if (sharedDirectors.length > 0) {
      rawScore += 16;
      reasonSet.unshift(`Dir. ${sharedDirectors[0]}`);
    }

    // 6. Shared cast members
    const sharedActors = (entry.actors ?? []).filter((a) =>
      sourceActors.has(a.toLowerCase())
    );
    if (sharedActors.length > 0) {
      rawScore += Math.min(sharedActors.length, 3) * 8;
      reasonSet.unshift(`Cast: ${sharedActors[0]}`);
    }

    // 7. Region / Cultural Affinity
    const regScore = regionAffinityScore(sourceRegion, entry.region);
    rawScore += regScore;
    if (
      regScore >= 14 &&
      (sourceRegion === 'anime' ||
        sourceRegion === 'kdrama' ||
        sourceRegion === 'bollywood' ||
        sourceRegion === 'south-indian')
    ) {
      const label =
        sourceRegion === 'anime'
          ? 'Anime'
          : sourceRegion === 'kdrama'
          ? 'Korean'
          : sourceRegion === 'bollywood'
          ? 'Bollywood'
          : 'Pan-India';
      if (!reasonSet.some((r) => r.includes(label))) {
        reasonSet.push(label);
      }
    }

    // 8. Media type affinity (movie <-> movie, series <-> series)
    if (entry.type === source.type) {
      rawScore += 7;
    } else if (explicitSet.has(entryKey)) {
      // Allow cross-format pairings cleanly when hand-picked
      rawScore += 3;
    }

    // 9. Era proximity
    if (source.yearStart && entry.year) {
      const diff = Math.abs(source.yearStart - entry.year);
      if (diff <= 5) rawScore += 3;
      else if (diff <= 12) rawScore += 1.5;
    }

    // Small deterministic tie-breaker so identical scores stay stable
    if (rawScore > 4) {
      // Deduplicate & trim reasons to top 3 concise labels
      const uniqueReasons = Array.from(new Set(reasonSet)).slice(0, 3);
      scored.push({
        entry,
        rawScore,
        similarityScore: 0, // computed after sorting
        reasons: uniqueReasons.length > 0 ? uniqueReasons : ['Genre Match'],
      });
    }
  }

  scored.sort((a, b) => b.rawScore - a.rawScore);

  const count = Math.min(maxCount, Math.max(minCount, scored.length));
  const selected = scored.slice(0, count);

  // Normalize display match percentages into an intuitive 70%–98% scale
  const maxRaw = selected[0]?.rawScore || 1;
  const minRaw = selected[selected.length - 1]?.rawScore || 0;
  const spread = Math.max(maxRaw - minRaw, 1);

  for (const item of selected) {
    const ratio = (item.rawScore - minRaw) / spread;
    item.similarityScore = Math.round(72 + ratio * 26); // 72%..98%
  }

  return {
    candidates: selected,
    sourceRegion,
    inferredVibes: Array.from(inferredVibesSet).slice(0, 6),
  };
}

/**
 * Extract a concise keyword from plot/genre for OMDb ?s= fallback discovery
 * when searching very obscure titles.
 */
export function buildFallbackSearchTerm(source: NormalizedMedia): string | null {
  const words = Array.from(tokenize(source.plot));
  const preferred = words.find((w) => w.length >= 6);
  return preferred ?? source.genres[0] ?? null;
}

/**
 * Provide friendly "Did you mean...?" catalog suggestions when OMDb returns NOT_FOUND.
 */
export function getFuzzyCatalogSuggestions(query: string, limit = 6): CatalogEntry[] {
  const q = query.trim().toLowerCase();
  if (!q) return CURATED_CATALOG.slice(0, limit);
  const qTokens = q.split(/\s+/).filter(Boolean);

  return CURATED_CATALOG.map((entry) => {
    const titleLower = entry.title.toLowerCase();
    let score = 0;
    if (titleLower.includes(q)) score += 10;
    if (q.includes(titleLower)) score += 8;
    for (const tok of qTokens) {
      if (tok.length >= 2 && titleLower.includes(tok)) score += 4;
    }
    // Simple prefix overlap
    let prefix = 0;
    for (let i = 0; i < Math.min(q.length, titleLower.length); i++) {
      if (q[i] === titleLower[i]) prefix += 1;
      else break;
    }
    score += prefix * 0.8;
    return { entry, score };
  })
    .filter((item) => item.score > 1)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((item) => item.entry);
}
