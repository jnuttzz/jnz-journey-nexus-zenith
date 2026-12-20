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

// Lightweight deterministic hash for local prototype accounts
function hashPassword(userId: string, password: string): string {
  const input = `${userId.toLowerCase()}::jnz_salt::${password}`;
  let h = 5381;
  for (let i = 0; i < input.length; i++) {
    h = ((h << 5) + h + input.charCodeAt(i)) >>> 0;
  }
  return h.toString(16);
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

export function registerUser(userIdRaw: string, password: string): { ok: boolean; error?: string; user?: UserProfile } {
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

  const key = userId.toLowerCase();
  const users = readUsers();
  if (users[key]) {
    return { ok: false, error: 'User ID นี้ถูกใช้งานแล้ว กรุณาใช้ชื่ออื่นหรือเข้าสู่ระบบ' };
  }

  const profile: UserProfile = {
    userId,
    passwordHash: hashPassword(userId, password),
    avatar: '🧭',
    presetDeck: ['C01', 'C07', 'C13', 'C16', 'C17', 'C23', 'C25', 'C28', 'C31', 'C19', 'R24', 'R28'],
    createdAt: Date.now(),
  };
  users[key] = profile;
  writeUsers(users);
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
  if (existing.passwordHash !== hashPassword(existing.userId, password)) {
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
  writeUsers(users);
  return { ...user };
}

export function resetUserPreset(userId: string): UserProfile | null {
  const key = userId.toLowerCase();
  const users = readUsers();
  const user = users[key];
  if (!user) return null;
  user.presetDeck = [];
  writeUsers(users);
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
  writeUsers(users);
  return { ...user, stats: { ...cur } };
}
