import {
  DbBackendMode,
  getDbMode,
  hashPasswordLegacy,
  hashPasswordSecure,
  idbGetUser,
  idbPutUser,
  isSupabaseConfigured,
  sbGetUser,
  sbInsertUser,
  sbPatchUser,
  verifyPassword,
} from './userDb';

export type { DbBackendMode };
export { getDbMode };

export interface UserStats {
  gamesPlayed: number;
  wins: number;
  demonKingKills: number;
  battlesWon: number;
  questsCompleted: number;
  highestFame: number;
  lastHeroId?: string;
}

export interface UserProfile {
  userId: string;
  passwordHash: string;
  avatar: string;
  presetDeck: string[]; // 1 custom starter deck preset (12 cards: 10 Common + 2 Rare)
  createdAt: number;
  stats?: UserStats;
  saveData?: unknown | null;
}

export function getUserStats(user: UserProfile | null | undefined): UserStats {
  return {
    gamesPlayed: user?.stats?.gamesPlayed ?? 0,
    wins: user?.stats?.wins ?? 0,
    demonKingKills: user?.stats?.demonKingKills ?? 0,
    battlesWon: user?.stats?.battlesWon ?? 0,
    questsCompleted: user?.stats?.questsCompleted ?? 0,
    highestFame: user?.stats?.highestFame ?? 0,
    lastHeroId: user?.stats?.lastHeroId,
  };
}

const USERS_KEY = 'jnz_users_v1';
const SESSION_KEY = 'jnz_session_user_v1';
const DEFAULT_STARTER_DECK = ['C01', 'C07', 'C13', 'C16', 'C17', 'C23', 'C25', 'C28', 'C31', 'C19', 'R24', 'R28'];

function validateUserCredentials(userIdRaw: string, password: string): { ok: true; userId: string } | { ok: false; error: string } {
  const userId = userIdRaw.trim();
  if (userId.length < 3 || userId.length > 18) {
    return { ok: false, error: 'User ID ต้องมีความยาว 3–18 ตัวอักษร' };
  }
  if (!/^[a-zA-Z0-9_]+$/.test(userId)) {
    return { ok: false, error: 'User ID ใช้ได้เฉพาะภาษาอังกฤษ ตัวเลข และ _ เท่านั้น' };
  }
  if (password.length < 4) {
    return { ok: false, error: 'Password ต้องมีความยาวอย่างน้อย 4 ตัวอักษร' };
  }
  return { ok: true, userId };
}

function readUsers(): Record<string, UserProfile> {
  try {
    const raw = localStorage.getItem(USERS_KEY);
    return raw ? (JSON.parse(raw) as Record<string, UserProfile>) : {};
  } catch {
    return {};
  }
}

function writeUsers(users: Record<string, UserProfile>): void {
  try {
    localStorage.setItem(USERS_KEY, JSON.stringify(users));
  } catch {
    // ignore storage errors
  }
}

function cacheUserLocally(profile: UserProfile): void {
  const key = profile.userId.toLowerCase();
  const users = readUsers();
  users[key] = profile;
  writeUsers(users);
  void idbPutUser(profile);
}

// ==================== ASYNC DATABASE AUTH (SUPABASE + INDEXEDDB) ====================
export async function registerUserAsync(
  userIdRaw: string,
  password: string
): Promise<{ ok: boolean; error?: string; user?: UserProfile }> {
  const check = validateUserCredentials(userIdRaw, password);
  if (!check.ok) return { ok: false, error: check.error };
  const userId = check.userId;
  const key = userId.toLowerCase();

  const passwordHash = await hashPasswordSecure(userId, password);
  const profile: UserProfile = {
    userId,
    passwordHash,
    avatar: '🧭',
    presetDeck: [...DEFAULT_STARTER_DECK],
    stats: getUserStats(null),
    createdAt: Date.now(),
  };

  if (isSupabaseConfigured()) {
    try {
      const existingRemote = await sbGetUser(key);
      if (existingRemote) {
        return { ok: false, error: 'User ID นี้ถูกใช้งานแล้วในฐานข้อมูล กรุณาใช้ชื่ออื่นหรือเข้าสู่ระบบ' };
      }
      const created = await sbInsertUser(profile);
      cacheUserLocally(created);
      localStorage.setItem(SESSION_KEY, key);
      return { ok: true, user: created };
    } catch (err) {
      if (err instanceof Error && err.message === 'USER_EXISTS') {
        return { ok: false, error: 'User ID นี้ถูกใช้งานแล้วในฐานข้อมูล กรุณาใช้ชื่ออื่นหรือเข้าสู่ระบบ' };
      }
      return {
        ok: false,
        error: err instanceof Error ? `เชื่อมต่อฐานข้อมูลไม่สำเร็จ: ${err.message}` : 'เชื่อมต่อฐานข้อมูลไม่สำเร็จ',
      };
    }
  }

  // Local structured database (IndexedDB + localStorage mirror)
  const existingIdb = await idbGetUser(key);
  const existingLocal = readUsers()[key];
  if (existingIdb || existingLocal) {
    return { ok: false, error: 'User ID นี้ถูกใช้งานแล้ว กรุณาใช้ชื่ออื่นหรือเข้าสู่ระบบ' };
  }

  cacheUserLocally(profile);
  localStorage.setItem(SESSION_KEY, key);
  return { ok: true, user: profile };
}

export async function loginUserAsync(
  userIdRaw: string,
  password: string
): Promise<{ ok: boolean; error?: string; user?: UserProfile }> {
  const userId = userIdRaw.trim();
  const key = userId.toLowerCase();
  if (!userId) {
    return { ok: false, error: 'กรุณากรอก User ID' };
  }

  let existing: UserProfile | null = null;
  if (isSupabaseConfigured()) {
    try {
      existing = await sbGetUser(key);
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? `เชื่อมต่อฐานข้อมูลไม่สำเร็จ: ${err.message}` : 'เชื่อมต่อฐานข้อมูลไม่สำเร็จ',
      };
    }
  } else {
    existing = (await idbGetUser(key)) ?? readUsers()[key] ?? null;
  }

  if (!existing) {
    return { ok: false, error: 'ไม่พบ User ID นี้ในระบบ กรุณาสมัครสมาชิกก่อน' };
  }

  const valid = await verifyPassword(existing.userId, password, existing.passwordHash);
  if (!valid) {
    return { ok: false, error: 'Password ไม่ถูกต้อง กรุณาลองใหม่อีกครั้ง' };
  }

  // Automatically upgrade legacy hash to SHA-256 on successful login
  if (!existing.passwordHash.startsWith('sha256$')) {
    const upgradedHash = await hashPasswordSecure(existing.userId, password);
    existing = { ...existing, passwordHash: upgradedHash };
    if (isSupabaseConfigured()) {
      void sbPatchUser(existing.userId, { password_hash: upgradedHash });
    }
  }

  // Sync latest cloud save from Supabase into localStorage if available
  if (existing.saveData && typeof existing.saveData === 'object') {
    try {
      localStorage.setItem(`greedbound_save_v1_${existing.userId.toLowerCase()}`, JSON.stringify(existing.saveData));
    } catch {
      // ignore storage errors
    }
  }

  cacheUserLocally(existing);
  localStorage.setItem(SESSION_KEY, key);
  return { ok: true, user: existing };
}

// ==================== SYNC COMPATIBILITY HELPERS ====================
export function registerUser(userIdRaw: string, password: string): { ok: boolean; error?: string; user?: UserProfile } {
  const check = validateUserCredentials(userIdRaw, password);
  if (!check.ok) return { ok: false, error: check.error };
  const userId = check.userId;
  const key = userId.toLowerCase();
  const users = readUsers();
  if (users[key]) {
    return { ok: false, error: 'User ID นี้ถูกใช้งานแล้ว กรุณาใช้ชื่ออื่นหรือเข้าสู่ระบบ' };
  }

  const profile: UserProfile = {
    userId,
    passwordHash: hashPasswordLegacy(userId, password),
    avatar: '🧭',
    presetDeck: [...DEFAULT_STARTER_DECK],
    stats: getUserStats(null),
    createdAt: Date.now(),
  };
  cacheUserLocally(profile);
  localStorage.setItem(SESSION_KEY, key);
  return { ok: true, user: profile };
}

export function loginUser(userIdRaw: string, password: string): { ok: boolean; error?: string; user?: UserProfile } {
  const userId = userIdRaw.trim();
  const key = userId.toLowerCase();
  const users = readUsers();
  const existing = users[key];
  if (!existing) {
    return { ok: false, error: 'ไม่พบ User ID นี้ในระบบ กรุณาสมัครสมาชิกก่อน' };
  }
  if (existing.passwordHash !== hashPasswordLegacy(existing.userId, password)) {
    return { ok: false, error: 'Password ไม่ถูกต้อง กรุณาลองใหม่อีกครั้ง' };
  }
  localStorage.setItem(SESSION_KEY, key);
  return { ok: true, user: existing };
}

export function logoutUser(): void {
  try {
    localStorage.removeItem(SESSION_KEY);
  } catch {
    // ignore
  }
}

export function getCurrentSessionUser(): UserProfile | null {
  try {
    const key = localStorage.getItem(SESSION_KEY);
    if (!key) return null;
    const users = readUsers();
    return users[key] ?? null;
  } catch {
    return null;
  }
}

export function saveUserPreset(userId: string, presetDeck: string[], avatar: string): UserProfile | null {
  const key = userId.toLowerCase();
  const users = readUsers();
  const user = users[key];
  if (!user) return null;
  user.presetDeck = [...presetDeck];
  user.avatar = avatar;
  cacheUserLocally(user);
  if (isSupabaseConfigured()) {
    void sbPatchUser(user.userId, { preset_deck: [...presetDeck], avatar });
  }
  return { ...user };
}

export function resetUserPreset(userId: string): UserProfile | null {
  const key = userId.toLowerCase();
  const users = readUsers();
  const user = users[key];
  if (!user) return null;
  user.presetDeck = [];
  cacheUserLocally(user);
  if (isSupabaseConfigured()) {
    void sbPatchUser(user.userId, { preset_deck: [] });
  }
  return { ...user };
}

export function recordUserStat(
  userId: string,
  patch: {
    gamesPlayedDelta?: number;
    winsDelta?: number;
    demonKingKillsDelta?: number;
    battlesWonDelta?: number;
    questsCompletedDelta?: number;
    fameCandidate?: number;
    lastHeroId?: string;
  }
): UserProfile | null {
  if (!userId) return null;
  const key = userId.toLowerCase();
  const users = readUsers();
  const user = users[key];
  if (!user) return null;
  const cur = getUserStats(user);
  let changed = false;
  if (patch.gamesPlayedDelta) {
    cur.gamesPlayed += patch.gamesPlayedDelta;
    changed = true;
  }
  if (patch.winsDelta) {
    cur.wins += patch.winsDelta;
    changed = true;
  }
  if (patch.demonKingKillsDelta) {
    cur.demonKingKills += patch.demonKingKillsDelta;
    changed = true;
  }
  if (patch.battlesWonDelta) {
    cur.battlesWon += patch.battlesWonDelta;
    changed = true;
  }
  if (patch.questsCompletedDelta) {
    cur.questsCompleted += patch.questsCompletedDelta;
    changed = true;
  }
  if (typeof patch.fameCandidate === 'number' && patch.fameCandidate > cur.highestFame) {
    cur.highestFame = patch.fameCandidate;
    changed = true;
  }
  if (patch.lastHeroId && patch.lastHeroId !== cur.lastHeroId) {
    cur.lastHeroId = patch.lastHeroId;
    changed = true;
  }
  if (!changed) return user;
  user.stats = cur;
  cacheUserLocally(user);
  if (isSupabaseConfigured()) {
    void sbPatchUser(user.userId, { stats: { ...cur } });
  }
  return { ...user, stats: { ...cur } };
}
