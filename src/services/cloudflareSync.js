/**
 * Pages Functions + D1 sync service.
 */

const ADMIN_TOKEN_KEY = 'wmh_admin_session_token';

export function getAdminSessionToken() {
  try {
    return typeof window !== 'undefined' ? window.sessionStorage.getItem(ADMIN_TOKEN_KEY) || '' : '';
  } catch {
    return '';
  }
}

export function setAdminSessionToken(token) {
  try {
    if (typeof window === 'undefined') return;
    if (token) window.sessionStorage.setItem(ADMIN_TOKEN_KEY, token);
    else window.sessionStorage.removeItem(ADMIN_TOKEN_KEY);
  } catch {
    // Ignore sessionStorage errors
  }
}

export function clearAdminSessionToken() {
  setAdminSessionToken('');
}

async function requestJson(url, options = {}) {
  const token = getAdminSessionToken();
  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers || {}),
  };
  const res = await fetch(url, {
    ...options,
    headers,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

export async function checkCloudflareSyncHealth() {
  try {
    const res = await fetch('./api/health', { cache: 'no-store' });
    if (!res.ok) return false;
    const data = await res.json();
    return Boolean(data?.ok && data?.provider === 'cloudflare-d1');
  } catch {
    return false;
  }
}

export async function fetchSyncedState({ scope = 'public', userId = '' } = {}) {
  const params = new URLSearchParams({ scope });
  if (userId) params.set('userId', userId);
  return requestJson(`./api/state?${params.toString()}`);
}

export async function cloudAuth(payload) {
  const res = await requestJson('./api/auth', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  if (res?.adminToken) {
    setAdminSessionToken(res.adminToken);
  }
  return res;
}

export async function cloudKycAction(payload) {
  return requestJson('./api/kyc', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function cloudHostelAction(payload) {
  return requestJson('./api/hostels', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function cloudInteractionAction(payload) {
  return requestJson('./api/interactions', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}
