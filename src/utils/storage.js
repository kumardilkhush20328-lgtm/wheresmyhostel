const STORAGE_PREFIX = 'wmh_v2_';
const LEGACY_PREFIXES = ['wmh_v1_'];

export function purgeLegacyStorage() {
  try {
    Object.keys(window.localStorage)
      .filter((k) => LEGACY_PREFIXES.some((prefix) => k.startsWith(prefix)))
      .forEach((k) => window.localStorage.removeItem(k));
  } catch {
    // Ignore errors
  }
}

export function loadStoredState(key, fallback) {
  try {
    const raw = window.localStorage.getItem(`${STORAGE_PREFIX}${key}`);
    if (!raw) return fallback;
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

export function saveStoredState(key, value) {
  try {
    window.localStorage.setItem(`${STORAGE_PREFIX}${key}`, JSON.stringify(value));
  } catch {
    // Ignore quota / privacy mode errors gracefully
  }
}

export function clearAllStoredState({ preserveCurrentUser = false } = {}) {
  try {
    Object.keys(window.localStorage)
      .filter((k) => {
        if (preserveCurrentUser && k === `${STORAGE_PREFIX}currentUser`) return false;
        return (
          k.startsWith(STORAGE_PREFIX) ||
          LEGACY_PREFIXES.some((prefix) => k.startsWith(prefix))
        );
      })
      .forEach((k) => window.localStorage.removeItem(k));
  } catch {
    // Ignore errors
  }
}

export async function clearAllCachesAndStorage({ preserveCurrentUser = false } = {}) {
  clearAllStoredState({ preserveCurrentUser });
  try {
    window.sessionStorage.clear();
  } catch {
    // Ignore errors
  }
  try {
    if (typeof window !== 'undefined' && 'caches' in window && window.caches?.keys) {
      const keys = await window.caches.keys();
      await Promise.all(keys.map((key) => window.caches.delete(key)));
    }
  } catch {
    // Ignore cache API errors
  }
}
