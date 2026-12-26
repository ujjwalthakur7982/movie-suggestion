import {
  CheckCircle2,
  Database,
  ExternalLink,
  KeyRound,
  Loader2,
  Trash2,
  X,
} from 'lucide-react';
import { FormEvent, useEffect, useState } from 'react';
import {
  ApiKeySource,
  getActiveApiKey,
  maskApiKey,
  saveCustomApiKey,
} from '../services/apiKey';
import { clearOmdbCache, getCachedTitleCount, getDailyUsageCount } from '../services/cache';
import { testOmdbApiKey } from '../services/omdb';

interface ApiKeyModalProps {
  onClose: () => void;
  onKeyUpdated: () => void;
  onCacheCleared: () => void;
}

export function ApiKeyModal({
  onClose,
  onKeyUpdated,
  onCacheCleared,
}: ApiKeyModalProps) {
  const active = getActiveApiKey();
  const [inputKey, setInputKey] = useState('');
  const [testing, setTesting] = useState(false);
  const [status, setStatus] = useState<{
    type: 'idle' | 'success' | 'error';
    message: string;
  }>({ type: 'idle', message: '' });
  const [cachedCount, setCachedCount] = useState(() => getCachedTitleCount());
  const [dailyUsed] = useState(() => getDailyUsageCount());
  const [currentSource, setCurrentSource] = useState<ApiKeySource>(active.source);
  const [currentMasked, setCurrentMasked] = useState(() => maskApiKey(active.key));

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    const candidate = inputKey.trim();
    if (!candidate) {
      setStatus({ type: 'error', message: 'Please paste your OMDb API key first.' });
      return;
    }

    setTesting(true);
    setStatus({ type: 'idle', message: '' });
    try {
      await testOmdbApiKey(candidate);
      saveCustomApiKey(candidate);
      setCurrentSource('custom');
      setCurrentMasked(maskApiKey(candidate));
      setInputKey('');
      setStatus({
        type: 'success',
        message: 'API key verified and saved in your browser!',
      });
      onKeyUpdated();
    } catch (err) {
      setStatus({
        type: 'error',
        message: (err as Error).message || 'Could not verify this OMDb API key.',
      });
    } finally {
      setTesting(false);
    }
  };

  const handleResetCustomKey = () => {
    saveCustomApiKey('');
    const next = getActiveApiKey();
    setCurrentSource(next.source);
    setCurrentMasked(maskApiKey(next.key));
    setStatus({
      type: 'success',
      message:
        next.source === 'env'
          ? 'Reverted to VITE_OMDB_API_KEY from .env.'
          : 'Custom key removed.',
    });
    onKeyUpdated();
  };

  const handleClearCache = () => {
    clearOmdbCache();
    setCachedCount(0);
    onCacheCleared();
    setStatus({ type: 'success', message: 'Local OMDb cache cleared.' });
  };

  const usagePercent = Math.min(100, Math.round((dailyUsed / 1000) * 100));

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="api-modal-title"
    >
      <div
        onClick={onClose}
        className="fixed inset-0 bg-black/80 backdrop-blur-sm"
      />

      <div className="animate-modal-in relative z-10 w-full max-w-lg overflow-hidden rounded-3xl border border-white/15 bg-[#12121a] p-6 shadow-2xl shadow-black/80">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close settings"
          className="absolute right-4 top-4 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-white/5 text-zinc-400 transition-colors hover:bg-white/15 hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#e50914]/15 text-[#ff4d56]">
            <KeyRound className="h-5 w-5" />
          </div>
          <div>
            <h2
              id="api-modal-title"
              className="font-display text-xl font-bold text-white"
            >
              OMDb API &amp; Cache
            </h2>
            <p className="text-xs text-zinc-400">
              100% OMDb-powered • No TMDB required
            </p>
          </div>
        </div>

        {/* Active key badge */}
        <div className="mt-5 flex items-center justify-between rounded-2xl border border-white/[0.08] bg-black/35 px-4 py-3 text-xs">
          <div>
            <p className="text-zinc-500">Active API Key</p>
            <p className="mt-0.5 font-mono text-sm font-semibold text-zinc-100">
              {currentMasked}
            </p>
          </div>
          <span
            className={`rounded-full border px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${
              currentSource === 'none'
                ? 'border-amber-500/30 bg-amber-500/10 text-amber-300'
                : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
            }`}
          >
            {currentSource === 'env'
              ? '.env Config'
              : currentSource === 'custom'
              ? 'Browser Key'
              : 'Not Set'}
          </span>
        </div>

        {/* Paste key form */}
        <form onSubmit={handleSave} className="mt-4 space-y-3">
          <label className="block text-xs font-medium text-zinc-300">
            Enter / Override OMDb API Key
            <input
              type="text"
              value={inputKey}
              onChange={(e) => setInputKey(e.target.value)}
              placeholder="e.g. a1b2c3d4"
              className="mt-1.5 w-full rounded-xl border border-white/10 bg-zinc-900 px-3.5 py-2.5 font-mono text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-[#e50914] focus:outline-none"
            />
          </label>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="submit"
              disabled={testing}
              className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#e50914] px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-[#f40d19] disabled:opacity-50"
            >
              {testing && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Verify &amp; Save
            </button>
            {currentSource === 'custom' && (
              <button
                type="button"
                onClick={handleResetCustomKey}
                className="cursor-pointer rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs font-medium text-zinc-300 hover:bg-white/10"
              >
                Use .env Key
              </button>
            )}
            <a
              href="https://www.omdbapi.com/apikey.aspx"
              target="_blank"
              rel="noopener noreferrer"
              className="ml-auto inline-flex items-center gap-1 text-xs font-medium text-[#f5c518] hover:underline"
            >
              Get Free Key
              <ExternalLink className="h-3 w-3" />
            </a>
          </div>
        </form>

        {status.type !== 'idle' && (
          <div
            className={`mt-3 flex items-center gap-2 rounded-xl border px-3 py-2 text-xs ${
              status.type === 'success'
                ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-200'
                : 'border-rose-500/30 bg-rose-500/10 text-rose-200'
            }`}
          >
            {status.type === 'success' && <CheckCircle2 className="h-4 w-4 shrink-0" />}
            <span>{status.message}</span>
          </div>
        )}

        {/* .env hint */}
        <div className="mt-4 rounded-xl border border-white/[0.06] bg-white/[0.02] p-3 text-xs text-zinc-400">
          Or set it permanently in your <code className="text-zinc-200">.env</code> file and restart Vite:
          <pre className="mt-1.5 overflow-x-auto rounded-lg bg-black/50 px-3 py-2 font-mono text-[11px] text-amber-200">
            VITE_OMDB_API_KEY=your_omdb_api_key_here
          </pre>
        </div>

        {/* Usage & cache stats */}
        <div className="mt-5 space-y-3 border-t border-white/[0.08] pt-4">
          <div className="flex items-center justify-between text-xs">
            <span className="inline-flex items-center gap-1.5 font-medium text-zinc-300">
              <Database className="h-3.5 w-3.5 text-emerald-400" />
              Today&apos;s API Requests (Est.)
            </span>
            <span className="font-mono text-zinc-200">{dailyUsed} / 1,000</span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
            <div
              className={`h-full rounded-full transition-all ${
                usagePercent >= 85
                  ? 'bg-rose-500'
                  : usagePercent >= 60
                  ? 'bg-amber-400'
                  : 'bg-emerald-400'
              }`}
              style={{ width: `${usagePercent}%` }}
            />
          </div>

          <div className="flex items-center justify-between pt-1 text-xs text-zinc-400">
            <span>
              <strong className="text-zinc-200">{cachedCount}</strong> titles cached in localStorage
            </span>
            <button
              type="button"
              onClick={handleClearCache}
              className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-[11px] font-medium text-zinc-300 transition-colors hover:border-rose-500/40 hover:bg-rose-500/10 hover:text-rose-200"
            >
              <Trash2 className="h-3 w-3" />
              Clear Cache
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
