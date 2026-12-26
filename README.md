# CineMatch — OMDb-Only Movie & Web Series Recommender

A fast, dark-mode, Netflix/IMDb-style React + Tailwind CSS (Vite) web app that recommends **20 to 30 similar movies or web series** for any title you search—covering **Hollywood, Bollywood, South Indian / Hindi-dubbed, Anime, and K-Drama**—powered **exclusively by the OMDb API** (no TMDB).

## Features

- **Smart OMDb-Only Similarity Engine**:
  - Resolves any searched title via OMDb (`?t=` exact match with automatic `?s=` fuzzy fallback & `?i=` lookup).
  - Ranks **24–28 closely matching titles** using a multi-signal scorer over our curated multi-region knowledge graph: explicit pairings, Genre overlap, Plot-derived Vibe tags, Keywords, Shared Cast, Shared Director, Cultural/Region affinity, Type affinity, and Era proximity.
  - Fetches live Posters, Release Year, IMDb Rating, and Rotten Tomatoes % in controlled concurrent batches.
  - Falls back to an extra OMDb `?s=` discovery query for obscure titles.
- **Two-Layer Caching (Protects Free 1,000/day Limit)**:
  - In-memory `Map` + persisted `localStorage` cache with TTL (7 days for titles, 12 hours for autocomplete searches, 30 min for negative lookups).
  - Live daily usage counter & cache hit indicator right in the navbar and footer.
- **Rich Dark-Mode UI**:
  - Responsive `2 → 3 → 4 → 5` column poster grid with custom fallback cards when posters are `"N/A"`.
  - Source Title Spotlight Banner with blurred backdrop, IMDb rating, Rotten Tomatoes %, Metascore, and inferred vibe tags.
  - **Details Modal** showing Plot, Cast, Director, Writers, Genre tags, Runtime / Seasons, Metascore, Awards, and a one-click **"Find Similar to This"** button to rabbit-hole seamlessly.
  - **Filters & Sort**: All / Movies / Web Series, dynamic Genre dropdown, Minimum IMDb Rating (`6.0+`–`8.5+`), and Sort by Most Similar / Highest Rated / Newest First.
  - **UX Polish**: Live OMDb autocomplete dropdown with keyboard navigation, `/` global search shortcut, shimmer skeletons, Recent Searches chips, and clear error states for missing/invalid API keys, rate limits, or not-found titles (with fuzzy "Did you mean...?" suggestions).

## Getting Started

1. **Install dependencies** (if not already installed):
   ```bash
   npm install
   ```

2. **Get a free OMDb API key** (1,000 requests/day):
   Visit https://www.omdbapi.com/apikey.aspx and activate the key sent to your email.

3. **Add your key to `.env`**:
   ```env
   VITE_OMDB_API_KEY=your_actual_omdb_key
   ```
   *(Alternatively, you can click **Add API Key** inside the running app to verify and save your key in `localStorage` without editing files.)*

4. **Start the dev server**:
   ```bash
   npm run dev
   ```

5. **Build for production**:
   ```bash
   npm run build
   npm run preview
   ```

## Tech Stack

- **React 19 + TypeScript**
- **Vite 6**
- **Tailwind CSS v4**
- **Lucide Icons**
- **OMDb API** (sole external data source)
