import type { UserProfile, UserStats } from './userStore';

export type DbBackendMode = 'supabase' | 'indexeddb';

const SUPABASE_URL = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim().replace(/\/+$/, '') || '';
const SUPABASE_ANON_KEY = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() || '';

export function isSupabaseConfigured(): boolean {
  return Boolean(SUPABASE_URL && SUPABASE_ANON_KEY && !SUPABASE_URL.includes('YOUR_PROJECT_ID'));
}

export function getDbMode(): DbBackendMode {
  return isSupabaseConfigured() ? 'supabase' : 'indexeddb';
}

// ==================== PASSWORD HASHING ====================
export function hashPasswordLegacy(userId: string, password: string): string {
  const input = `${userId.toLowerCase()}::jnz_salt::${password}`;
  let h = 5381;
  for (let i = 0; i < input.length; i++) {
    h = ((h << 5) + h + input.charCodeAt(i)) >>> 0;
  }
  return h.toString(16);
}

export async function hashPasswordSecure(userId: string, password: string): Promise<string> {
  const salted = `jnz_v2::${userId.toLowerCase()}::${password}::nexus_zenith`;
  if (typeof crypto !== 'undefined' && crypto.subtle && typeof TextEncoder !== 'undefined') {
    try {
      const data = new TextEncoder().encode(salted);
      const digest = await crypto.subtle.digest('SHA-256', data);
      const hex = Array.from(new Uint8Array(digest))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
      return `sha256$${hex}`;
    } catch {
      // fall through to legacy hash
    }
  }
  return `djb2$${hashPasswordLegacy(userId, password)}`;
}

export async function verifyPassword(userId: string, password: string, storedHash: string): Promise<boolean> {
  if (!storedHash) return false;
  if (storedHash.startsWith('sha256$') || storedHash.startsWith('djb2$')) {
    const computed = await hashPasswordSecure(userId, password);
    if (computed === storedHash) return true;
  }
  // Backward compatibility with existing localStorage accounts
  return storedHash === hashPasswordLegacy(userId, password);
}

// ==================== LOCAL INDEXEDDB ADAPTER ====================
const IDB_NAME = 'jnz_users_db';
const IDB_VERSION = 1;
const IDB_STORE = 'users';

function openLocalDb(): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    if (typeof indexedDB === 'undefined') {
      resolve(null);
      return;
    }
    try {
      const req = indexedDB.open(IDB_NAME, IDB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE, { keyPath: 'userKey' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function idbGetUser(userKey: string): Promise<UserProfile | null> {
  const db = await openLocalDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const store = tx.objectStore(IDB_STORE);
      const req = store.get(userKey.toLowerCase());
      req.onsuccess = () => {
        const row = req.result as (UserProfile & { userKey: string }) | undefined;
        if (!row) {
          resolve(null);
          return;
        }
        const { userKey: _ignored, ...profile } = row;
        resolve(profile);
      };
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function idbPutUser(profile: UserProfile): Promise<void> {
  const db = await openLocalDb();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      const store = tx.objectStore(IDB_STORE);
      store.put({
        ...profile,
        userKey: profile.userId.toLowerCase(),
      });
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

// ==================== SUPABASE POSTGREST ADAPTER ====================
interface SupabaseUserRow {
  user_key: string;
  user_id: string;
  password_hash: string;
  avatar: string;
  preset_deck: string[];
  stats?: UserStats;
  save_data?: unknown;
  created_at: number;
  updated_at?: number;
}

function supabaseHeaders(extra?: Record<string, string>): Record<string, string> {
  const headers: Record<string, string> = {
    apikey: SUPABASE_ANON_KEY,
    'Content-Type': 'application/json',
    ...extra,
  };
  // Legacy anon JWT keys (eyJ...) require Authorization Bearer.
  // New Supabase publishable keys (sb_publishable_...) must NOT be sent as Bearer JWT (causes 401).
  if (SUPABASE_ANON_KEY.startsWith('eyJ')) {
    headers.Authorization = `Bearer ${SUPABASE_ANON_KEY}`;
  }
  return headers;
}

async function readSupabaseError(res: Response, fallback: string): Promise<string> {
  try {
    const body = (await res.json()) as { message?: string; hint?: string; details?: string };
    const msg = body?.message || body?.details || '';
    if (msg) return `${fallback} (${res.status}): ${msg}`;
  } catch {
    // ignore json parse failure
  }
  return `${fallback} (${res.status})`;
}

function mapRowToProfile(row: SupabaseUserRow): UserProfile {
  return {
    userId: row.user_id,
    passwordHash: row.password_hash,
    avatar: row.avatar || '🧭',
    presetDeck: Array.isArray(row.preset_deck) ? row.preset_deck : [],
    stats: row.stats,
    saveData: row.save_data ?? null,
    createdAt: Number(row.created_at) || Date.now(),
  };
}

export async function sbGetUser(userKey: string): Promise<UserProfile | null> {
  if (!isSupabaseConfigured()) return null;
  const encoded = encodeURIComponent(userKey.toLowerCase());
  const res = await fetch(`${SUPABASE_URL}/rest/v1/jnz_users?user_key=eq.${encoded}&select=*`, {
    method: 'GET',
    headers: supabaseHeaders(),
  });
  if (!res.ok) {
    throw new Error(await readSupabaseError(res, 'Database error'));
  }
  const rows = (await res.json()) as SupabaseUserRow[];
  return rows.length > 0 ? mapRowToProfile(rows[0]) : null;
}

export async function sbInsertUser(profile: UserProfile): Promise<UserProfile> {
  const payload: SupabaseUserRow = {
    user_key: profile.userId.toLowerCase(),
    user_id: profile.userId,
    password_hash: profile.passwordHash,
    avatar: profile.avatar,
    preset_deck: profile.presetDeck,
    stats: profile.stats,
    created_at: profile.createdAt,
    updated_at: Date.now(),
  };
  const res = await fetch(`${SUPABASE_URL}/rest/v1/jnz_users`, {
    method: 'POST',
    headers: supabaseHeaders({ Prefer: 'return=representation' }),
    body: JSON.stringify(payload),
  });
  if (res.status === 409) {
    throw new Error('USER_EXISTS');
  }
  if (!res.ok) {
    throw new Error(await readSupabaseError(res, 'ไม่สามารถสร้างบัญชีในฐานข้อมูลได้'));
  }
  const rows = (await res.json()) as SupabaseUserRow[];
  return rows.length > 0 ? mapRowToProfile(rows[0]) : profile;
}

export async function sbPatchUser(
  userId: string,
  patch: Partial<{ password_hash: string; avatar: string; preset_deck: string[]; stats: UserStats; save_data: unknown }>
): Promise<void> {
  if (!isSupabaseConfigured()) return;
  const encoded = encodeURIComponent(userId.toLowerCase());
  await fetch(`${SUPABASE_URL}/rest/v1/jnz_users?user_key=eq.${encoded}`, {
    method: 'PATCH',
    headers: supabaseHeaders(),
    body: JSON.stringify({
      ...patch,
      updated_at: Date.now(),
    }),
  }).catch(() => {
    // non-blocking background sync
  });
}

let cloudSaveTimer: number | null = null;
let pendingCloudSave: { userId: string; saveData: unknown | null } | null = null;

export function sbFlushPendingSaveGame(): void {
  if (!pendingCloudSave || !isSupabaseConfigured()) return;
  if (cloudSaveTimer !== null) {
    window.clearTimeout(cloudSaveTimer);
    cloudSaveTimer = null;
  }
  const { userId, saveData } = pendingCloudSave;
  pendingCloudSave = null;
  void sbPatchUser(userId, { save_data: saveData });
}

export function sbFlushSaveGame(userId: string, saveData: unknown | null): void {
  if (!isSupabaseConfigured() || !userId) return;
  if (cloudSaveTimer !== null) {
    window.clearTimeout(cloudSaveTimer);
    cloudSaveTimer = null;
  }
  pendingCloudSave = null;
  void sbPatchUser(userId, { save_data: saveData });
}

export function sbScheduleSaveGame(userId: string, saveData: unknown | null): void {
  if (!isSupabaseConfigured() || !userId) return;
  pendingCloudSave = { userId, saveData };
  if (cloudSaveTimer !== null) window.clearTimeout(cloudSaveTimer);
  cloudSaveTimer = window.setTimeout(() => {
    sbFlushPendingSaveGame();
  }, saveData === null ? 50 : 350);
}

// Flush pending cloud save immediately when iPad Safari / mobile suspends or closes the tab!
if (typeof window !== 'undefined') {
  window.addEventListener('pagehide', () => sbFlushPendingSaveGame());
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') sbFlushPendingSaveGame();
  });
}

export async function sbFetchSaveGame(userId: string): Promise<unknown | null> {
  if (!isSupabaseConfigured() || !userId) return null;
  try {
    const profile = await sbGetUser(userId);
    return profile?.saveData ?? null;
  } catch {
    return null;
  }
}
