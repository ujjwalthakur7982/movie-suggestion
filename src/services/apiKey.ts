const CUSTOM_KEY_STORAGE = 'cinematch:omdb_api_key';

const PLACEHOLDER_VALUES = new Set([
  '',
  'your_omdb_api_key_here',
  'your_api_key',
  'YOUR_KEY',
  'YOUR_OMDB_API_KEY',
  'demo',
]);

export type ApiKeySource = 'custom' | 'env' | 'none';

export function getEnvApiKey(): string {
  const raw = (import.meta.env.VITE_OMDB_API_KEY ?? '').trim();
  return PLACEHOLDER_VALUES.has(raw) ? '' : raw;
}

export function getStoredCustomApiKey(): string {
  if (typeof window === 'undefined') return '';
  try {
    const raw = (window.localStorage.getItem(CUSTOM_KEY_STORAGE) ?? '').trim();
    return PLACEHOLDER_VALUES.has(raw) ? '' : raw;
  } catch {
    return '';
  }
}

export function getActiveApiKey(): { key: string; source: ApiKeySource } {
  const custom = getStoredCustomApiKey();
  if (custom) return { key: custom, source: 'custom' };

  const env = getEnvApiKey();
  if (env) return { key: env, source: 'env' };

  return { key: '', source: 'none' };
}

export function saveCustomApiKey(key: string): void {
  if (typeof window === 'undefined') return;
  try {
    const trimmed = key.trim();
    if (!trimmed) {
      window.localStorage.removeItem(CUSTOM_KEY_STORAGE);
    } else {
      window.localStorage.setItem(CUSTOM_KEY_STORAGE, trimmed);
    }
  } catch {
    // ignore storage failures
  }
}

export function maskApiKey(key: string): string {
  if (!key) return 'Not set';
  if (key.length <= 4) return '••••';
  return `${key.slice(0, 2)}${'•'.repeat(Math.max(4, key.length - 4))}${key.slice(-2)}`;
}
