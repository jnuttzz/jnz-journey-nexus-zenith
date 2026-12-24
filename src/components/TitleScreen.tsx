import React, { useEffect, useRef, useState } from 'react';
import { sfx } from '../audio/sfx';
import { getHeroPoseSprite } from '../data/assets';
import { CARDS, getCard, RARITIES } from '../data/cards';
import { getHeroByAvatarOrId, getHeroCardAffinity, HERO_CHARACTERS } from '../data/characters';
import { createInitialState, hasSavedGame, NewGameConfig } from '../engine/gameState';
import { startPlayerTurn } from '../engine/boardEngine';
import {
  clearLastOnlineSession,
  formatRoomCode,
  getLastOnlineSession,
  onlineManager,
  OnlineRoomSnapshot,
  OnlineSessionInfo,
} from '../engine/onlineSync';
import { sbFetchSaveGame } from '../engine/userDb';
import {
  getCurrentSessionUser,
  getDbMode,
  getUserStats,
  loginUserAsync,
  logoutUser,
  recordUserStat,
  registerUserAsync,
  resetUserPreset,
  saveUserPreset,
  UserProfile,
} from '../engine/userStore';
import { CardVisual } from './CardVisual';
import { JnzLogo } from './JnzLogo';
import { PortalCodex, PortalGuide, PortalHero, PortalStory, PortalTab, PortalWorld } from './PortalHub';
import { LanguageSwitcher, useI18n } from '../i18n/i18n';
import { AiDifficulty, GameMode, GameState } from '../types/game';

interface Props {
  onStartNew: (config: NewGameConfig) => void;
  onContinue: (userId: string) => void;
  onStartOnline?: (initialState: GameState, session: OnlineSessionInfo) => void;
}

const STARTER_POOL_CARDS = CARDS.filter((c) => c.kind === 'battle' && (c.rarity === 'common' || c.rarity === 'rare'));
const DECK_SIZE = 12;
const COMMON_QUOTA = 10;
const RARE_QUOTA = 2;
const MAX_LOBBY_PLAYERS = 4;

const QUICK_TEMPLATES: { label: string; cards: string[] }[] = [
  { label: '⚖️ สมดุล', cards: ['C01', 'C07', 'C13', 'C16', 'C17', 'C23', 'C25', 'C28', 'C31', 'C19', 'R24', 'R28'] },
  { label: '⚔️ กายภาพ', cards: ['C01', 'C02', 'C03', 'C04', 'C05', 'C06', 'C21', 'C31', 'C32', 'C33', 'R32', 'R33'] },
  { label: '✨ เวท 6 ธาตุ', cards: ['C07', 'C08', 'C09', 'C10', 'C11', 'C12', 'C25', 'C27', 'C28', 'C30', 'R26', 'R27'] },
  { label: '⚙️ คอมโบ', cards: ['C13', 'C13', 'C14', 'C14', 'C16', 'C17', 'C18', 'C22', 'C25', 'C31', 'R14', 'R28'] },
];

export const TitleScreen: React.FC<Props> = ({ onStartNew, onContinue, onStartOnline }) => {
  const [activeTab, setActiveTab] = useState<PortalTab>('home');
  const [user, setUser] = useState<UserProfile | null>(() => getCurrentSessionUser());
  const [authTab, setAuthTab] = useState<'login' | 'register'>('login');
  const [userIdInput, setUserIdInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [authError, setAuthError] = useState('');

  // Custom 1-Preset Starter Deck state (keep original hook order for HMR safety!)
  const initialHero = getHeroByAvatarOrId(user?.avatar);
  const fallbackStarter = Array.isArray(initialHero.starterDeck) ? initialHero.starterDeck : QUICK_TEMPLATES[0].cards;
  const [deck, setDeck] = useState<string[]>(() =>
    user && Array.isArray(user.presetDeck) && user.presetDeck.length === DECK_SIZE
      ? [...user.presetDeck]
      : [...fallbackStarter]
  );
  const [avatar, setAvatar] = useState<string>(() => initialHero.avatar);
  const [filter, setFilter] = useState<string>('ALL');
  const [rarityFilter, setRarityFilter] = useState<'ALL' | 'common' | 'rare'>('ALL');
  const [mode, setMode] = useState<'quick' | 'full' | 'nightmare'>('quick');
  const [saveNotice, setSaveNotice] = useState('');
  const [lobbyRivalHeroIds, setLobbyRivalHeroIds] = useState<string[]>(() => {
    const preferred = ['lyra', 'varek', 'aurelia', 'nyx', 'sylphie', 'zed', 'orin', 'kael'];
    return preferred.filter((id) => id !== initialHero.id).slice(0, 3);
  });
  const [lobbyRivalHumans, setLobbyRivalHumans] = useState<boolean[]>([false, false, false]);
  const [lobbyRivalNames, setLobbyRivalNames] = useState<string[]>(['', '', '']);
  const [lobbyRivalDecks, setLobbyRivalDecks] = useState<string[][]>(() => {
    const preferred = ['lyra', 'varek', 'aurelia', 'nyx', 'sylphie', 'zed', 'orin', 'kael'];
    return preferred
      .filter((id) => id !== initialHero.id)
      .slice(0, 3)
      .map((id) => [...getHeroByAvatarOrId(id).starterDeck]);
  });
  const [editingDeckSlot, setEditingDeckSlot] = useState<number>(0);
  const [activeLobbySlot, setActiveLobbySlot] = useState<number>(0);
  const [aiDifficulty, setAiDifficulty] = useState<AiDifficulty>('normal');
  const starterHp: 100 | 150 | 200 = mode === 'nightmare' ? 200 : mode === 'full' ? 150 : 100;
  const [setupStep, setSetupStep] = useState<'lobby' | 'deck'>('lobby');
  const [lobbyMode, setLobbyMode] = useState<'ai' | 'online'>('ai');
  const [onlineRoom, setOnlineRoom] = useState<OnlineRoomSnapshot | null>(() => onlineManager.getSnapshot());
  const [joinCodeInput, setJoinCodeInput] = useState('');
  const [onlineBusy, setOnlineBusy] = useState(false);
  const [onlineError, setOnlineError] = useState('');
  const [onlineCopied, setOnlineCopied] = useState(false);
  const [onlineFillAi, setOnlineFillAi] = useState(true);
  const [hoveredHeroId, setHoveredHeroId] = useState<string | null>(null);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [, setCloudSyncTick] = useState(0);
  const profileMenuRef = useRef<HTMLDivElement | null>(null);
  const { t, bi } = useI18n();

  // Always check Supabase for the latest cloud save when logged in (even without logging out!)
  useEffect(() => {
    if (!user?.userId) return;
    let cancelled = false;
    void sbFetchSaveGame(user.userId).then((cloudSave) => {
      if (cancelled || !cloudSave || typeof cloudSave !== 'object') return;
      try {
        localStorage.setItem(`greedbound_save_v1_${user.userId.toLowerCase()}`, JSON.stringify(cloudSave));
        setCloudSyncTick((n) => n + 1);
      } catch {
        // ignore storage errors
      }
    });
    return () => {
      cancelled = true;
    };
  }, [user?.userId]);

  useEffect(() => {
    const offLobby = onlineManager.onLobbyUpdate((snap) => setOnlineRoom(snap));
    const offErr = onlineManager.onError((msg) => setOnlineError(msg));
    const offStart = onlineManager.onGameStart((initState, _snap, session) => {
      onStartOnline?.(initState, session);
    });
    return () => {
      offLobby();
      offErr();
      offStart();
    };
  }, [onStartOnline]);

  useEffect(() => {
    if (!profileMenuOpen) return;
    const onDown = (e: MouseEvent) => {
      if (profileMenuRef.current && !profileMenuRef.current.contains(e.target as Node)) {
        setProfileMenuOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setProfileMenuOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [profileMenuOpen]);

  const playerHeroId = getHeroByAvatarOrId(avatar).id;
  const getHeroOwnerSlot = (heroId: string): number => {
    if (heroId === playerHeroId) return 0;
    const aiIdx = lobbyRivalHeroIds.indexOf(heroId);
    return aiIdx >= 0 ? aiIdx + 1 : -1;
  };

  const addAiRivalSlot = (asHuman = false) => {
    if (1 + lobbyRivalHeroIds.length >= MAX_LOBBY_PLAYERS) return;
    const used = new Set([playerHeroId, ...lobbyRivalHeroIds]);
    const free = HERO_CHARACTERS.find((h) => !used.has(h.id));
    if (!free) return;
    sfx.playClick();
    setLobbyRivalHeroIds([...lobbyRivalHeroIds, free.id]);
    setLobbyRivalHumans([...lobbyRivalHumans, asHuman]);
    setLobbyRivalNames([...lobbyRivalNames, '']);
    setLobbyRivalDecks([...lobbyRivalDecks, [...free.starterDeck]]);
    setActiveLobbySlot(lobbyRivalHeroIds.length + 1);
  };

  const removeAiRivalSlot = (aiIdx: number) => {
    if (lobbyRivalHeroIds.length <= 1) return;
    sfx.playClick();
    const next = lobbyRivalHeroIds.filter((_, i) => i !== aiIdx);
    setLobbyRivalHeroIds(next);
    setLobbyRivalHumans((prev) => prev.filter((_, i) => i !== aiIdx));
    setLobbyRivalNames((prev) => prev.filter((_, i) => i !== aiIdx));
    setLobbyRivalDecks((prev) => prev.filter((_, i) => i !== aiIdx));
    if (editingDeckSlot === aiIdx + 1) setEditingDeckSlot(0);
    else if (editingDeckSlot > aiIdx + 1) setEditingDeckSlot(editingDeckSlot - 1);
    if (activeLobbySlot === aiIdx + 1) setActiveLobbySlot(0);
    else if (activeLobbySlot > aiIdx + 1) setActiveLobbySlot(activeLobbySlot - 1);
  };

  const randomizeAiRivals = () => {
    sfx.playDiceRoll();
    const pool = HERO_CHARACTERS.filter((h) => h.id !== playerHeroId)
      .map((h) => h.id)
      .sort(() => Math.random() - 0.5);
    const picked = pool.slice(0, lobbyRivalHeroIds.length);
    setLobbyRivalHeroIds(picked);
    setLobbyRivalDecks(picked.map((id) => [...getHeroByAvatarOrId(id).starterDeck]));
  };

  const [authBusy, setAuthBusy] = useState(false);
  const dbMode = getDbMode();

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (authBusy) return;
    setAuthError('');
    setAuthBusy(true);
    try {
      const res =
        authTab === 'register'
          ? await registerUserAsync(userIdInput, passwordInput)
          : await loginUserAsync(userIdInput, passwordInput);
      if (!res.ok || !res.user) {
        sfx.playAlert();
        setAuthError(res.error || 'เกิดข้อผิดพลาด');
        return;
      }
      sfx.playFanfare();
      const h = getHeroByAvatarOrId(res.user.avatar);
      const nextDeck = res.user.presetDeck.length === DECK_SIZE ? [...res.user.presetDeck] : [...h.starterDeck];
      setUser(res.user);
      setAvatar(h.avatar);
      setDeck(nextDeck);
      // Ensure no AI rival duplicates the logged-in player's hero
      setLobbyRivalHeroIds((prev) => {
        const used = new Set<string>([h.id]);
        return prev.map((rid) => {
          if (!used.has(rid)) {
            used.add(rid);
            return rid;
          }
          const replacement = HERO_CHARACTERS.find((c) => !used.has(c.id))?.id ?? rid;
          used.add(replacement);
          return replacement;
        });
      });
      setPasswordInput('');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleLogout = () => {
    sfx.playClick();
    setProfileMenuOpen(false);
    logoutUser();
    setUser(null);
    setDeck([]);
    setUserIdInput('');
    setPasswordInput('');
    setAuthError('');
    setActiveTab('home');
  };

  const isDeckValid12 = (d: string[]) => {
    if (!Array.isArray(d) || d.length !== DECK_SIZE) return false;
    const cCount = d.filter((id) => getCard(id)?.rarity === 'common').length;
    const rCount = d.filter((id) => getCard(id)?.rarity === 'rare').length;
    return cCount === COMMON_QUOTA && rCount === RARE_QUOTA;
  };

  const activeEditSlotValid =
    editingDeckSlot === 0 || (editingDeckSlot > 0 && Boolean(lobbyRivalHumans[editingDeckSlot - 1]));
  const effectiveEditSlot = activeEditSlotValid ? editingDeckSlot : 0;
  const activeEditDeck: string[] =
    effectiveEditSlot === 0
      ? deck
      : lobbyRivalDecks[effectiveEditSlot - 1] ?? [...getHeroByAvatarOrId(lobbyRivalHeroIds[effectiveEditSlot - 1]).starterDeck];

  const setActiveEditDeck = (nextDeck: string[]) => {
    if (effectiveEditSlot === 0) {
      setDeck(nextDeck);
    } else {
      const rIdx = effectiveEditSlot - 1;
      setLobbyRivalDecks((prev) => {
        const copy = prev.slice();
        copy[rIdx] = nextDeck;
        return copy;
      });
    }
  };

  const addCardToPreset = (cardId: string) => {
    if (activeEditDeck.length >= DECK_SIZE) return;
    const card = getCard(cardId);
    if (!card) return;
    const commonInDeck = activeEditDeck.filter((id) => getCard(id)?.rarity === 'common').length;
    const rareInDeck = activeEditDeck.filter((id) => getCard(id)?.rarity === 'rare').length;
    if (card.rarity === 'common' && commonInDeck >= COMMON_QUOTA) return;
    if (card.rarity === 'rare' && rareInDeck >= RARE_QUOTA) return;
    const count = activeEditDeck.filter((id) => id === cardId).length;
    if (count >= 2) return;
    sfx.playClick();
    setActiveEditDeck([...activeEditDeck, cardId]);
    setSaveNotice('');
  };

  const removeCardFromPreset = (idx: number) => {
    sfx.playClick();
    const next = activeEditDeck.slice();
    next.splice(idx, 1);
    setActiveEditDeck(next);
    setSaveNotice('');
  };

  const handleSavePreset = () => {
    if (!user || deck.length !== DECK_SIZE) return;
    const updated = saveUserPreset(user.userId, deck, avatar);
    if (updated) {
      sfx.playCoin();
      setUser(updated);
      setSaveNotice('✅ บันทึก Preset เด็คเริ่มต้นของ P1 เรียบร้อยแล้ว!');
    }
  };

  const handleResetPreset = () => {
    if (!user) return;
    sfx.playClick();
    if (effectiveEditSlot === 0) {
      const updated = resetUserPreset(user.userId);
      if (updated) setUser(updated);
    }
    setActiveEditDeck([]);
    setSaveNotice('🔄 รีเซ็ตเด็คแล้ว — เลือกการ์ดใหม่ได้ 12 ใบ (Common 10 + Rare 2)');
  };

  const allHumansPresetValid =
    isDeckValid12(deck) &&
    lobbyRivalHeroIds.every((rid, idx) => {
      if (!lobbyRivalHumans[idx]) return true;
      const d = lobbyRivalDecks[idx] ?? getHeroByAvatarOrId(rid).starterDeck;
      return isDeckValid12(d);
    });

  const handleStartGame = () => {
    if (!user || !allHumansPresetValid) return;
    saveUserPreset(user.userId, deck, avatar);
    const updatedUser = recordUserStat(user.userId, { gamesPlayedDelta: 1, lastHeroId: playerHeroId });
    if (updatedUser) setUser(updatedUser);
    sfx.playFanfare();
    onStartNew({
      userId: user.userId,
      playerName: user.userId,
      avatar,
      customDeck: deck,
      winTarget: mode === 'quick' ? 5 : 7,
      maxRounds: mode === 'quick' ? 35 : mode === 'full' ? 55 : 75,
      aiDifficulty,
      gameMode: mode,
      starterHp,
      bossMaxHp: mode === 'nightmare' ? 1500 : mode === 'full' ? 1200 : 900,
      lobbyRivals: lobbyRivalHeroIds.map((heroId, idx) => ({
        heroId,
        isHuman: Boolean(lobbyRivalHumans[idx]),
        name: lobbyRivalNames[idx]?.trim() || undefined,
        customDeck: lobbyRivalHumans[idx] ? (lobbyRivalDecks[idx] ?? getHeroByAvatarOrId(heroId).starterDeck) : undefined,
      })),
    });
  };

  const switchTab = (tab: PortalTab) => {
    sfx.playClick();
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const renderTopBar = () => (
    <header className="jnz-topbar">
      <button className="jnz-topbar-brand" onClick={() => switchTab('home')}>
        <JnzLogo variant="compact" size={34} />
        <span className="jnz-topbar-title">JOURNEY NEXUS ZENITH</span>
      </button>

      <nav className="jnz-topbar-nav" aria-label="Main Navigation">
        <button
          className={`jnz-nav-link nav-violet ${activeTab === 'story' ? 'active' : ''}`}
          onClick={() => switchTab('story')}
        >
          📜 {t('btnStory')}
        </button>
        <button
          className={`jnz-nav-link nav-cyan ${activeTab === 'guide' ? 'active' : ''}`}
          onClick={() => switchTab('guide')}
        >
          📖 {t('btnHowToPlay')}
        </button>
        <button
          className={`jnz-nav-link nav-gold ${activeTab === 'codex' ? 'active' : ''}`}
          onClick={() => switchTab('codex')}
        >
          🃏 {t('btnCardCodex')}
        </button>
        <button
          className={`jnz-nav-link nav-emerald ${activeTab === 'world' ? 'active' : ''}`}
          onClick={() => switchTab('world')}
        >
          🗺️ {t('btnExploreWorld')}
        </button>
      </nav>

      <div className="jnz-topbar-right">
        <LanguageSwitcher />
        {activeTab !== 'home' && (
          <button className="btn btn-sm btn-ghost" onClick={() => switchTab('home')}>
            ← {t('navHome')}
          </button>
        )}
        {user ? (() => {
          const freshUser = getCurrentSessionUser() ?? user;
          const stats = getUserStats(freshUser);
          const profileHero = getHeroByAvatarOrId(stats.lastHeroId || freshUser.avatar || avatar);
          const winRate = stats.gamesPlayed > 0 ? Math.round((stats.wins / stats.gamesPlayed) * 100) : 0;
          const joinedDate = new Date(freshUser.createdAt).toLocaleDateString(bi('th-TH', 'en-US'), {
            year: 'numeric',
            month: 'short',
            day: 'numeric',
          });
          const hasSave = hasSavedGame(freshUser.userId);

          return (
            <div className="jnz-user-menu-wrap" ref={profileMenuRef}>
              <button
                type="button"
                className={`jnz-user-chip ${profileMenuOpen ? 'open' : ''}`}
                onClick={() => {
                  sfx.playClick();
                  setProfileMenuOpen((v) => !v);
                }}
                aria-expanded={profileMenuOpen}
              >
                <span>{avatar} @{freshUser.userId}</span>
                <span className="jnz-user-caret">{profileMenuOpen ? '▴' : '▾'}</span>
              </button>

              {profileMenuOpen && (
                <div className="jnz-user-dropdown">
                  <div className="jnz-user-dropdown-header">
                    <img
                      src={profileHero.sprite}
                      alt={profileHero.name}
                      className="jnz-user-dropdown-sprite"
                      style={{ filter: `drop-shadow(0 0 8px ${profileHero.color}aa)` }}
                    />
                    <div style={{ minWidth: 0 }}>
                      <div className="jnz-user-dropdown-name">@{freshUser.userId}</div>
                      <div className="jnz-user-dropdown-sub" style={{ color: profileHero.color }}>
                        {profileHero.name} · {bi(profileHero.thaiTitle, profileHero.title)}
                      </div>
                      <div className="jnz-user-dropdown-date">
                        {bi(`เข้าร่วมเมื่อ ${joinedDate}`, `Joined ${joinedDate}`)}
                      </div>
                    </div>
                  </div>

                  <div className="jnz-user-stats-grid">
                    <div className="jnz-user-stat-box">
                      <span>🎲 {bi('เล่นทั้งหมด', 'Games')}</span>
                      <strong>{stats.gamesPlayed}</strong>
                    </div>
                    <div className="jnz-user-stat-box">
                      <span>🏆 {bi('ชนะ', 'Wins')}</span>
                      <strong style={{ color: '#fbbf24' }}>
                        {stats.wins}{stats.gamesPlayed > 0 ? ` (${winRate}%)` : ''}
                      </strong>
                    </div>
                    <div className="jnz-user-stat-box">
                      <span>👹 {bi('พิชิตบอสใหญ่', 'Boss Clears')}</span>
                      <strong style={{ color: '#f87171' }}>{stats.demonKingKills}</strong>
                    </div>
                    <div className="jnz-user-stat-box">
                      <span>🌟 {bi('Fame สูงสุด', 'Best Fame')}</span>
                      <strong style={{ color: '#38bdf8' }}>{stats.highestFame}</strong>
                    </div>
                    <div className="jnz-user-stat-box">
                      <span>⚔️ {bi('ชนะการต่อสู้', 'Battles Won')}</span>
                      <strong style={{ color: '#4ade80' }}>{stats.battlesWon}</strong>
                    </div>
                    <div className="jnz-user-stat-box">
                      <span>🃏 {bi('เด็ค Preset', 'Preset Deck')}</span>
                      <strong>{freshUser.presetDeck.length}/{DECK_SIZE}</strong>
                    </div>
                  </div>

                  {hasSave && (
                    <div className="jnz-user-save-note">
                      💾 {bi('มีเซฟเกมที่กำลังเล่นค้างไว้', 'Active saved match available')}
                    </div>
                  )}

                  <div className="jnz-user-dropdown-divider" />

                  <button
                    type="button"
                    className="jnz-user-dropdown-logout"
                    onClick={handleLogout}
                  >
                    🚪 {t('navLogout')}
                  </button>
                </div>
              )}
            </div>
          );
        })() : (
          <button className="btn btn-sm btn-roll" onClick={() => switchTab('play')}>
            {t('playLogin')}
          </button>
        )}
      </div>
    </header>
  );

  if (activeTab === 'home') {
    return (
      <div className="jnz-portal-shell">
        {renderTopBar()}
        <PortalHero loggedInUserId={user?.userId} onNavigate={switchTab} />
      </div>
    );
  }

  if (activeTab === 'story') {
    return (
      <div className="jnz-portal-shell">
        {renderTopBar()}
        <PortalStory onGoPlay={() => switchTab('play')} onGoWorld={() => switchTab('world')} />
      </div>
    );
  }

  if (activeTab === 'guide') {
    return (
      <div className="jnz-portal-shell">
        {renderTopBar()}
        <PortalGuide onGoPlay={() => switchTab('play')} onGoCodex={() => switchTab('codex')} />
      </div>
    );
  }

  if (activeTab === 'codex') {
    return (
      <div className="jnz-portal-shell">
        {renderTopBar()}
        <PortalCodex />
      </div>
    );
  }

  if (activeTab === 'world') {
    return (
      <div className="jnz-portal-shell">
        {renderTopBar()}
        <PortalWorld onGoPlay={() => switchTab('play')} />
      </div>
    );
  }

  // ==================== PLAY TAB: AUTH GATE (LOGIN / REGISTER) ====================
  if (!user) {
    return (
      <div className="jnz-portal-shell">
        {renderTopBar()}
        <div className="title-screen" style={{ paddingTop: 84 }}>
          <div className="title-card auth-card">
          <div className="title-hero">
            <JnzLogo variant="full" size={112} />
            <p className="title-tagline" style={{ marginTop: 6 }}>Board Progression · Card Synergy Nexus · Reach the Zenith</p>
          </div>

          <div className="tabs" style={{ justifyContent: 'center' }}>
            <button className={`tab-btn ${authTab === 'login' ? 'active' : ''}`} onClick={() => { setAuthTab('login'); setAuthError(''); }}>
              {t('playLogin')}
            </button>
            <button className={`tab-btn ${authTab === 'register' ? 'active' : ''}`} onClick={() => { setAuthTab('register'); setAuthError(''); }}>
              {t('playRegister')}
            </button>
          </div>

          <form onSubmit={handleAuthSubmit} className="auth-form">
            <div className="form-group">
              <label>{bi('User ID (ภาษาอังกฤษ / ตัวเลข / _)', 'User ID (letters / numbers / _)')}</label>
              <input
                type="text"
                value={userIdInput}
                maxLength={18}
                onChange={(e) => setUserIdInput(e.target.value)}
                placeholder={bi('เช่น Hunter01', 'e.g. Hunter01')}
                required
              />
            </div>
            <div className="form-group">
              <label>{bi('Password (อย่างน้อย 4 ตัวอักษร)', 'Password (min 4 characters)')}</label>
              <input
                type="password"
                value={passwordInput}
                onChange={(e) => setPasswordInput(e.target.value)}
                placeholder={bi('กรอกรหัสผ่าน...', 'Enter password...')}
                required
              />
            </div>

            {authError && <div className="auth-error">⚠️ {authError}</div>}

            <button type="submit" disabled={authBusy} className="btn btn-roll" style={{ width: '100%', marginTop: 6, fontSize: 15 }}>
              {authBusy
                ? bi('⏳ กำลังเชื่อมต่อฐานข้อมูล...', '⏳ Connecting to database...')
                : authTab === 'register'
                ? bi('✨ สร้างบัญชีและจัดเด็คเริ่มต้น', '✨ Create Account & Build Deck')
                : bi('🚀 เข้าสู่ระบบ', '🚀 Sign In')}
            </button>
          </form>

          <div style={{ display: 'flex', justifyContent: 'center', marginTop: 12 }}>
            <span
              className="pill"
              style={{
                fontSize: 11.5,
                borderColor: dbMode === 'supabase' ? '#10b981' : '#38bdf8',
                color: dbMode === 'supabase' ? '#6ee7b7' : '#7dd3fc',
              }}
            >
              {dbMode === 'supabase'
                ? bi('☁️ ฐานข้อมูลออนไลน์: Supabase (SHA-256)', '☁️ Cloud DB: Supabase (SHA-256)')
                : bi('💾 ฐานข้อมูลในเครื่อง: IndexedDB (SHA-256)', '💾 Local DB: IndexedDB (SHA-256)')}
            </span>
          </div>

          <p style={{ textAlign: 'center', fontSize: 12, color: 'var(--text-dim)', marginTop: 14 }}>
            {bi(
              'บัญชีแต่ละ User สามารถบันทึก Starter Deck Preset ได้ 1 ชุด และรีเซ็ตจัดใหม่ได้ทุกครั้งก่อนเริ่มเกม',
              'Each account can save 1 custom Starter Deck Preset and reset it before any new match.'
            )}
          </p>
        </div>
        </div>
      </div>
    );
  }

  // ==================== LOGGED IN: 1-PRESET STARTER DECK BUILDER ====================
  const userHasSave = hasSavedGame(user.userId);
  const safeDeck = Array.isArray(activeEditDeck) ? activeEditDeck : [...fallbackStarter];
  const deckCounts = { PHY: 0, MAG: 0, CMB: 0, UNI: 0 };
  let commonCount = 0;
  let rareCount = 0;
  safeDeck.forEach((id) => {
    const c = getCard(id);
    if (!c) return;
    if (c.rarity === 'common') commonCount++;
    if (c.rarity === 'rare') rareCount++;
    const a = c.arch;
    if (a === 'PHY' || a === 'MAG' || a === 'CMB' || a === 'UNI') deckCounts[a]++;
  });
  const isPresetValid = safeDeck.length === DECK_SIZE && commonCount === COMMON_QUOTA && rareCount === RARE_QUOTA;

  const filteredCards = STARTER_POOL_CARDS.filter(
    (c) => (filter === 'ALL' || c.arch === filter) && (rarityFilter === 'ALL' || c.rarity === rarityFilter)
  );

  return (
    <div className="jnz-portal-shell">
      {renderTopBar()}
      <div className="title-screen" style={{ paddingTop: 68, paddingBottom: 16, alignItems: 'flex-start' }}>
        <div className="title-card title-card-wide">
        {/* Top User Bar + Integrated 2-Step Wizard */}
        <div className="user-bar" style={{ marginBottom: 10, paddingBottom: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <JnzLogo variant="compact" size={38} />
            <div>
              <div style={{ fontFamily: 'Cinzel, serif', fontSize: 17, fontWeight: 800, color: 'var(--gold-light)', letterSpacing: 2 }}>
                JOURNEY NEXUS ZENITH
              </div>
              <div style={{ fontSize: 12, color: 'var(--text-dim)' }}>
                {bi('บัญชีผู้เล่น:', 'Player Account:')} <strong style={{ color: '#10B981' }}>{avatar} @{user.userId}</strong>
              </div>
            </div>
          </div>

          {/* 2-STEP WIZARD BAR */}
          <div className="setup-stepper" style={{ marginBottom: 0 }}>
            <button
              type="button"
              className={`setup-step-pill ${setupStep === 'lobby' ? 'active' : 'done'}`}
              onClick={() => { sfx.playClick(); setSetupStep('lobby'); }}
            >
              <span>1</span> {bi('🏰 ห้อง Lobby & เลือกฮีโร่', '🏰 Match Lobby & Heroes')}
            </button>
            <span className="setup-step-arrow">➜</span>
            <button
              type="button"
              className={`setup-step-pill ${setupStep === 'deck' ? 'active' : ''}`}
              onClick={() => { sfx.playClick(); setSetupStep('deck'); }}
            >
              <span>2</span> {bi(`🃏 จัดเด็ค Preset (${safeDeck.length}/${DECK_SIZE})`, `🃏 Starter Preset (${safeDeck.length}/${DECK_SIZE})`)}
            </button>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <button className="btn btn-sm btn-ghost" onClick={handleLogout}>🚪 {t('navLogout')}</button>
          </div>
        </div>

        {/* LOBBY MODE SWITCHER: Player vs AI / Local  vs  Player vs Player (Online) */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gap: 10,
            marginBottom: 12,
          }}
        >
          <button
            type="button"
            className={`btn ${lobbyMode === 'ai' ? 'btn-roll' : 'btn-ghost'}`}
            style={{
              padding: '10px 14px',
              fontSize: 14,
              fontWeight: 800,
              border: lobbyMode === 'ai' ? '1.5px solid #fbbf24' : '1px solid rgba(148,163,184,0.28)',
            }}
            onClick={() => {
              sfx.playClick();
              if (onlineRoom) {
                onlineManager.leaveRoom();
                setOnlineRoom(null);
              }
              setLobbyMode('ai');
            }}
          >
            🤖 {bi('Player vs AI / เล่นเครื่องเดียว (Local)', 'Player vs AI / Local Hotseat')}
          </button>
          <button
            type="button"
            className={`btn ${lobbyMode === 'online' ? 'btn-binder' : 'btn-ghost'}`}
            style={{
              padding: '10px 14px',
              fontSize: 14,
              fontWeight: 800,
              border: lobbyMode === 'online' ? '1.5px solid #38bdf8' : '1px solid rgba(148,163,184,0.28)',
              boxShadow: lobbyMode === 'online' ? '0 0 16px rgba(56,189,248,0.35)' : undefined,
            }}
            onClick={() => {
              sfx.playClick();
              setOnlineError('');
              setLobbyMode('online');
            }}
          >
            🌐 {bi('Player vs Player (Online ข้ามเครื่อง!)', 'Player vs Player (Online P2P)')}
          </button>
        </div>

        {/* ==================== ONLINE MULTIPLAYER LOBBY (CROSS-DEVICE P2P) ==================== */}
        {lobbyMode === 'online' && (() => {
          const session = onlineManager.getSession();
          const isHost = session?.role === 'host';
          const myOnlineSlot = onlineRoom && session ? onlineRoom.players[session.localSlotIndex] : null;
          const myHero = getHeroByAvatarOrId(myOnlineSlot?.heroId ?? avatar);

          const handleCreateOnlineRoom = async () => {
            setOnlineError('');
            setOnlineBusy(true);
            try {
              const snap = await onlineManager.createRoom({
                name: user.userId,
                heroId: getHeroByAvatarOrId(avatar).id,
                deck: safeDeck,
                gameMode: mode,
                aiDifficulty,
                fillWithAi: onlineFillAi,
              });
              sfx.playFanfare();
              setOnlineRoom(snap);
            } catch (err) {
              sfx.playAlert();
              setOnlineError(err instanceof Error ? err.message : 'ไม่สามารถสร้างห้องได้');
            } finally {
              setOnlineBusy(false);
            }
          };

          const handleJoinOnlineRoom = async () => {
            setOnlineError('');
            setOnlineBusy(true);
            try {
              const snap = await onlineManager.joinRoom({
                roomCode: joinCodeInput,
                name: user.userId,
                heroId: getHeroByAvatarOrId(avatar).id,
                deck: safeDeck,
              });
              sfx.playFanfare();
              setOnlineRoom(snap);
            } catch (err) {
              sfx.playAlert();
              setOnlineError(err instanceof Error ? err.message : 'ไม่สามารถเข้าร่วมห้องได้');
            } finally {
              setOnlineBusy(false);
            }
          };

          const handleStartOnlineMatch = () => {
            if (!onlineRoom || !session || !isHost) return;
            const hostSlot = onlineRoom.players[0];
            const hostHero = getHeroByAvatarOrId(hostSlot.heroId);
            const usedHeroIds = new Set(onlineRoom.players.map((p) => p.heroId));
            const rivals = onlineRoom.players.slice(1).map((p) => ({
              heroId: p.heroId,
              isHuman: true,
              name: p.name,
              customDeck: p.deck,
            }));
            if (onlineRoom.fillWithAi) {
              for (const h of HERO_CHARACTERS) {
                if (1 + rivals.length >= 4) break;
                if (!usedHeroIds.has(h.id)) {
                  usedHeroIds.add(h.id);
                  rivals.push({
                    heroId: h.id,
                    isHuman: false,
                    name: `${h.name} (AI)`,
                    customDeck: [...h.starterDeck],
                  });
                }
              }
            }
            const gMode: GameMode = onlineRoom.gameMode;
            const sHp: 100 | 150 | 200 = gMode === 'nightmare' ? 200 : gMode === 'full' ? 150 : 100;
            const bMaxHp = gMode === 'nightmare' ? 1500 : gMode === 'full' ? 1200 : 900;
            const initState = createInitialState({
              userId: user.userId,
              playerName: hostSlot.name,
              avatar: hostHero.avatar,
              customDeck: hostSlot.deck,
              winTarget: gMode === 'quick' ? 5 : 7,
              maxRounds: gMode === 'quick' ? 35 : gMode === 'full' ? 55 : 75,
              aiDifficulty: onlineRoom.aiDifficulty,
              gameMode: gMode,
              starterHp: sHp,
              bossMaxHp: bMaxHp,
              lobbyRivals: rivals,
            });
            startPlayerTurn(initState);
            initState.introPendingIds = initState.players.filter((p) => p.isHuman).map((p) => p.id);
            onlineManager.broadcastGameStart(initState);
            sfx.playFanfare();
            onStartOnline?.(initState, session);
          };

          if (setupStep === 'deck') {
            const oDeck = myOnlineSlot ? myOnlineSlot.deck : safeDeck;
            const oPlayerName = myOnlineSlot ? myOnlineSlot.name : `@${user.userId}`;
            const oCommon = oDeck.filter((id) => getCard(id)?.rarity === 'common').length;
            const oRare = oDeck.filter((id) => getCard(id)?.rarity === 'rare').length;
            const oDeckCounts: Record<string, number> = {};
            oDeck.forEach((id) => (oDeckCounts[id] = (oDeckCounts[id] || 0) + 1));
            const oArchCounts = {
              PHY: oDeck.filter((id) => getCard(id)?.arch === 'PHY').length,
              MAG: oDeck.filter((id) => getCard(id)?.arch === 'MAG').length,
              CMB: oDeck.filter((id) => getCard(id)?.arch === 'CMB').length,
              UNI: oDeck.filter((id) => getCard(id)?.arch === 'UNI').length,
            };
            const oPool = STARTER_POOL_CARDS.filter(
              (c) => (filter === 'ALL' || c.arch === filter) && (rarityFilter === 'ALL' || c.rarity === rarityFilter)
            );
            const setOnlineDeck = (next: string[]) => {
              if (myOnlineSlot) {
                onlineManager.updateLocalPlayer({ deck: next });
              } else {
                setDeck(next);
              }
            };
            const addOnlineCard = (cid: string) => {
              const c = getCard(cid);
              if (!c || oDeck.length >= DECK_SIZE) return;
              if (c.rarity === 'common' && oCommon >= COMMON_QUOTA) return;
              if (c.rarity === 'rare' && oRare >= RARE_QUOTA) return;
              if ((oDeckCounts[cid] || 0) >= 2) return;
              sfx.playClick();
              setOnlineDeck([...oDeck, cid]);
              setSaveNotice('');
            };
            const removeOnlineCardAt = (idx: number) => {
              sfx.playClick();
              const next = oDeck.slice();
              next.splice(idx, 1);
              setOnlineDeck(next);
              setSaveNotice('');
            };
            const oValid = oDeck.length === DECK_SIZE && oCommon === COMMON_QUOTA && oRare === RARE_QUOTA;
            const handleSaveOnlinePreset = () => {
              if (!oValid) return;
              const updated = saveUserPreset(user.userId, oDeck, myHero.avatar);
              if (updated) setUser(updated);
              setDeck([...oDeck]);
              if (myOnlineSlot) onlineManager.updateLocalPlayer({ deck: [...oDeck] });
              sfx.playCoin();
              setSaveNotice(
                myOnlineSlot
                  ? '✅ บันทึก Preset และซิงก์เข้าห้อง Online เรียบร้อยแล้ว!'
                  : '✅ บันทึก Preset เด็คเริ่มต้นเรียบร้อยแล้ว!'
              );
            };
            const handleResetOnlinePreset = () => {
              sfx.playClick();
              setOnlineDeck([]);
              setSaveNotice('🔄 รีเซ็ตเด็คแล้ว — เลือกการ์ดใหม่ได้ 12 ใบ (Common 10 + Rare 2)');
            };

            return (
              <>
                {/* Compact Step 2 Header Bar — identical style to Local Mode */}
                <div className="deck-step-header">
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      className="btn btn-sm btn-ghost"
                      onClick={() => { sfx.playClick(); setSetupStep('lobby'); }}
                    >
                      ← {onlineRoom ? bi('กลับไปหน้าห้อง Online', 'Back to Online Room') : bi('กลับไปหน้า Lobby', 'Back to Lobby')}
                    </button>
                    <img
                      src={getHeroPoseSprite(myHero.id, 'idle')}
                      alt={myHero.name}
                      style={{ width: 46, height: 46, objectFit: 'contain', filter: `drop-shadow(0 0 8px ${myHero.color})` }}
                    />
                    <div>
                      <div style={{ fontWeight: 800, color: myHero.color, fontSize: 14.5 }}>
                        {oPlayerName} — {myHero.name} ({bi(myHero.thaiTitle, myHero.title)})
                      </div>
                      <div style={{ fontSize: 11.5, color: '#94a3b8' }}>
                        {onlineRoom
                          ? `🌐 ห้อง ${onlineRoom.roomCode} (${onlineRoom.players.length}/4 คน)`
                          : '🌐 โหมด Online ข้ามเครื่อง'} ·{' '}
                        <span style={{ color: '#4ade80' }}>▲{myHero.favoredArch}+20%</span>{' '}
                        <span style={{ color: '#f87171' }}>▼{myHero.weakArch}-20%</span>
                      </div>
                    </div>
                  </div>

                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      className="btn btn-roll"
                      disabled={!oValid}
                      onClick={() => {
                        if (oValid) {
                          const updated = saveUserPreset(user.userId, oDeck, myHero.avatar);
                          if (updated) setUser(updated);
                          setDeck([...oDeck]);
                        }
                        sfx.playClick();
                        setSetupStep('lobby');
                      }}
                    >
                      ✅ {bi(`ยืนยันเด็ค & กลับห้อง (${oDeck.length}/${DECK_SIZE} · C${oCommon}/10 R${oRare}/2)`, `Confirm Deck & Return (${oDeck.length}/${DECK_SIZE})`)}
                    </button>
                  </div>
                </div>

                {/* 1-Preset Starter Deck Builder — identical layout to Local Mode */}
                <div className="binder-grid" style={{ marginTop: 12 }}>
                  {/* Left: Current Preset */}
                  <div className="binder-page">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                      <strong style={{ color: 'var(--gold-light)' }}>🃏 Preset {oPlayerName} ({oDeck.length}/{DECK_SIZE} ใบ)</strong>
                      <span style={{ fontSize: 11, color: 'var(--text-dim)' }}>ซ้ำได้สูงสุด 2 ใบ</span>
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--text-dim)', marginBottom: 6 }}>
                      <strong style={{ color: oCommon === COMMON_QUOTA ? '#86efac' : '#cbd5e1' }}>⚪ Common: {oCommon}/{COMMON_QUOTA}</strong>
                      {' · '}
                      <strong style={{ color: oRare === RARE_QUOTA ? '#38bdf8' : '#93c5fd' }}>🔵 Rare: {oRare}/{RARE_QUOTA}</strong>
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--text-dim)', marginBottom: 10 }}>
                      ⚔️ PHY: {oArchCounts.PHY} | ✨ MAG: {oArchCounts.MAG} | ⚙️ CMB: {oArchCounts.CMB} | 🛡️ UNI: {oArchCounts.UNI}
                    </div>

                    <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap', marginBottom: 10 }}>
                      <button
                        type="button"
                        className="btn btn-sm btn-roll"
                        style={{ fontSize: 11, padding: '3px 8px' }}
                        onClick={() => {
                          sfx.playClick();
                          setOnlineDeck([...myHero.starterDeck]);
                          setSaveNotice(`✨ โหลดเด็คประจำตัว ${myHero.name} ครบ 12 ใบแล้ว!`);
                        }}
                      >
                        ✨ เด็คประจำตัว {myHero.name}
                      </button>
                      {QUICK_TEMPLATES.map((tpl) => (
                        <button
                          key={tpl.label}
                          type="button"
                          className="btn btn-sm btn-ghost"
                          style={{ fontSize: 11, padding: '3px 7px' }}
                          onClick={() => {
                            sfx.playClick();
                            setOnlineDeck([...tpl.cards]);
                            setSaveNotice('');
                          }}
                        >
                          {tpl.label}
                        </button>
                      ))}
                    </div>

                    <div style={{ minHeight: 245 }}>
                      {oDeck.length === 0 ? (
                        <div className="vault-slot-empty" style={{ marginTop: 18 }}>
                          เด็คว่างอยู่ — กดเลือกการ์ดพื้นฐานฝั่งขวาให้ครบ {DECK_SIZE} ใบ หรือเลือกเทมเพลตด้านบน
                        </div>
                      ) : (
                        oDeck.map((cid, idx) => {
                          const c = getCard(cid);
                          return (
                            <div key={`${cid}-${idx}`} className="deck-row">
                              <span>
                                <strong style={{ color: RARITIES[c.rarity].color }}>[{c.ap}AP]</strong> {c.name}
                              </span>
                              <button
                                type="button"
                                className="btn btn-sm btn-danger"
                                style={{ padding: '1px 8px' }}
                                onClick={() => removeOnlineCardAt(idx)}
                              >
                                -
                              </button>
                            </div>
                          );
                        })
                      )}
                    </div>

                    {saveNotice && <div style={{ fontSize: 12, color: '#86efac', margin: '8px 0' }}>{saveNotice}</div>}

                    <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
                      <button type="button" className="btn btn-sm btn-success" style={{ flex: 1 }} disabled={!oValid} onClick={handleSaveOnlinePreset}>
                        {bi('💾 บันทึก Preset', '💾 Save Preset')}
                      </button>
                      <button type="button" className="btn btn-sm btn-danger" onClick={handleResetOnlinePreset}>
                        {bi('🔄 Reset จัดใหม่', '🔄 Reset Deck')}
                      </button>
                    </div>
                  </div>

                  {/* Right: Common & Rare Cards Pool (10 Common + 2 Rare) */}
                  <div className="binder-page" style={{ maxHeight: 'calc(100vh - 255px)', overflowY: 'auto' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10, flexWrap: 'wrap', gap: 6 }}>
                      <strong style={{ color: 'var(--gold-light)' }}>
                        {bi(`📚 คลังการ์ดจัด Preset (${STARTER_POOL_CARDS.length} ใบ · Common 10 + Rare 2)`, `📚 Starter Card Pool (${STARTER_POOL_CARDS.length} cards · 10 Common + 2 Rare)`)}
                      </strong>
                      <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                        {(['ALL', 'common', 'rare'] as const).map((r) => (
                          <button
                            key={r}
                            type="button"
                            className={`btn btn-sm ${rarityFilter === r ? 'btn-roll' : 'btn-ghost'}`}
                            onClick={() => setRarityFilter(r)}
                          >
                            {r === 'ALL' ? bi('ทั้งหมด', 'All') : r === 'common' ? '⚪ Common' : '🔵 Rare'}
                          </button>
                        ))}
                        {['ALL', 'PHY', 'MAG', 'CMB', 'UNI'].map((f) => (
                          <button key={f} type="button" className={`btn btn-sm ${filter === f ? 'btn-roll' : 'btn-ghost'}`} onClick={() => setFilter(f)}>
                            {f}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="card-grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(160px, 1fr))' }}>
                      {oPool.map((c) => {
                        const inDeck = oDeckCounts[c.id] || 0;
                        const quotaFull =
                          (c.rarity === 'common' && oCommon >= COMMON_QUOTA) ||
                          (c.rarity === 'rare' && oRare >= RARE_QUOTA);
                        const canAdd = inDeck < 2 && oDeck.length < DECK_SIZE && !quotaFull;
                        return (
                          <CardVisual
                            key={c.id}
                            card={c}
                            compact
                            playable={canAdd}
                            disabled={!canAdd}
                            affinity={getHeroCardAffinity(myHero.avatar, c).status}
                            footerLeft={<span>{bi(`ในเด็ค ${inDeck}/2`, `In Deck ${inDeck}/2`)}</span>}
                            footerRight={
                              <button
                                type="button"
                                className={`btn btn-sm ${canAdd ? 'btn-success' : 'btn-ghost'}`}
                                disabled={!canAdd}
                                onClick={() => addOnlineCard(c.id)}
                              >
                                {bi('+ ใส่', '+ Add')}
                              </button>
                            }
                          />
                        );
                      })}
                    </div>
                  </div>
                </div>
              </>
            );
          }

          if (!onlineRoom) {
            const lastSavedOnline = getLastOnlineSession();
            const handleRejoinLastRoom = async () => {
              if (!lastSavedOnline) return;
              setOnlineError('');
              setOnlineBusy(true);
              try {
                const res = await onlineManager.rejoinRoom({
                  roomCode: lastSavedOnline.roomCode,
                  name: lastSavedOnline.name || user.userId,
                  playerId: lastSavedOnline.playerId,
                });
                sfx.playFanfare();
                onStartOnline?.(res.state, res.session);
              } catch (err) {
                sfx.playAlert();
                setOnlineError(err instanceof Error ? err.message : 'ไม่สามารถกลับเข้าห้องเดิมได้');
              } finally {
                setOnlineBusy(false);
              }
            };

            return (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14, padding: '6px 0 12px' }}>
                {lastSavedOnline && lastSavedOnline.role === 'guest' && (
                  <div
                    className="panel"
                    style={{
                      borderColor: '#10b981',
                      background: 'linear-gradient(90deg, rgba(6,78,59,0.45), rgba(15,23,42,0.92))',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      flexWrap: 'wrap',
                      gap: 10,
                    }}
                  >
                    <div>
                      <div style={{ fontWeight: 800, color: '#6ee7b7', fontSize: 15 }}>
                        🔄 พบห้องล่าสุดที่คุณหลุดการเชื่อมต่อ: {formatRoomCode(lastSavedOnline.roomCode)}
                      </div>
                      <div style={{ fontSize: 12.5, color: '#cbd5e1', marginTop: 2 }}>
                        ผู้เล่น: <strong>{lastSavedOnline.name}</strong> ({lastSavedOnline.playerId.toUpperCase()}) — กดเพื่อกลับเข้าเล่นต่อทันที!
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        className="btn btn-sm btn-success"
                        disabled={onlineBusy}
                        onClick={handleRejoinLastRoom}
                      >
                        {onlineBusy ? '⏳ กำลังเชื่อมต่อกลับ...' : '🔄 กลับเข้าห้องล่าสุด'}
                      </button>
                      <button
                        type="button"
                        className="btn btn-sm btn-ghost"
                        onClick={() => {
                          clearLastOnlineSession();
                          setOnlineError('');
                        }}
                      >
                        ✕ ล้าง
                      </button>
                    </div>
                  </div>
                )}

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 16 }}>
                {/* CREATE ROOM CARD */}
                <div className="panel" style={{ borderColor: 'rgba(251,191,36,0.55)', padding: 20 }}>
                  <h3 style={{ color: '#fde68a', fontSize: 18, marginBottom: 6 }}>🏠 สร้างห้อง Online (Host)</h3>
                  <p style={{ fontSize: 13, color: '#cbd5e1', marginBottom: 14, lineHeight: 1.55 }}>
                    สร้างห้องส่วนตัวรับรหัสห้อง (เช่น <strong style={{ color: '#38bdf8' }}>JNZ-4829</strong>) ส่งให้เพื่อนเข้ามาร่วมเล่นข้ามเครื่องได้สูงสุด 4 คน!
                  </p>

                  <div style={{ marginBottom: 12 }}>
                    <div style={{ fontSize: 12, color: '#94a3b8', fontWeight: 700, marginBottom: 6 }}>⚔️ โหมดเกม (Game Mode)</div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                      <button type="button" className={`btn btn-sm ${mode === 'quick' ? 'btn-roll' : 'btn-ghost'}`} onClick={() => setMode('quick')}>
                        ⚡ Standard (❤️ 100→200 HP · 👹 บอส 900 HP)
                      </button>
                      <button type="button" className={`btn btn-sm ${mode === 'full' ? 'btn-roll' : 'btn-ghost'}`} onClick={() => setMode('full')}>
                        👑 Epic Boss (❤️ 150→250 HP · 👹 บอส 1200 HP)
                      </button>
                      <button type="button" className={`btn btn-sm ${mode === 'nightmare' ? 'btn-danger' : 'btn-ghost'}`} onClick={() => setMode('nightmare')}>
                        🔥 Zenith Nightmare (❤️ 200→300 HP · 👹 บอส 1500 HP)
                      </button>
                    </div>
                  </div>

                  <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: '#e2e8f0', marginBottom: 14, cursor: 'pointer' }}>
                    <input type="checkbox" checked={onlineFillAi} onChange={(e) => setOnlineFillAi(e.target.checked)} />
                    <span>🤖 เติม AI ในสล็อตที่ว่างให้ครบ 4 ผู้เล่นอัตโนมัติ</span>
                  </label>

                  <button
                    type="button"
                    className="btn btn-roll"
                    style={{ width: '100%', padding: '12px 16px', fontSize: 15 }}
                    disabled={onlineBusy}
                    onClick={handleCreateOnlineRoom}
                  >
                    {onlineBusy ? '⏳ กำลังสร้างห้อง Online...' : '🏠 สร้างห้อง Online ทันที!'}
                  </button>
                </div>

                {/* JOIN ROOM CARD */}
                <div className="panel" style={{ borderColor: 'rgba(56,189,248,0.55)', padding: 20 }}>
                  <h3 style={{ color: '#7dd3fc', fontSize: 18, marginBottom: 6 }}>🚀 เข้าร่วมห้องเพื่อน (Guest)</h3>
                  <p style={{ fontSize: 13, color: '#cbd5e1', marginBottom: 14, lineHeight: 1.55 }}>
                    กรอกรหัสห้องที่ได้รับจาก Host เพื่อเข้าสู่ห้อง Lobby เดียวกันและเลือกฮีโร่ของคุณ!
                  </p>
                  <div style={{ marginBottom: 14 }}>
                    <label style={{ display: 'block', fontSize: 12, color: '#94a3b8', marginBottom: 6 }}>รหัสห้อง (Room Code):</label>
                    <input
                      type="text"
                      className="auth-input"
                      placeholder="เช่น JNZ-4829"
                      value={joinCodeInput}
                      onChange={(e) => setJoinCodeInput(e.target.value.toUpperCase())}
                      style={{ fontSize: 18, fontWeight: 900, letterSpacing: 3, textAlign: 'center', textTransform: 'uppercase' }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && joinCodeInput.trim()) void handleJoinOnlineRoom();
                      }}
                    />
                  </div>
                  <button
                    type="button"
                    className="btn btn-binder"
                    style={{ width: '100%', padding: '12px 16px', fontSize: 15 }}
                    disabled={onlineBusy || !joinCodeInput.trim()}
                    onClick={handleJoinOnlineRoom}
                  >
                    {onlineBusy ? '⏳ กำลังเชื่อมต่อห้อง...' : '🚀 เข้าร่วมห้อง Online!'}
                  </button>

                  {onlineError && (
                    <div className="panel" style={{ marginTop: 12, borderColor: '#ef4444', background: 'rgba(127,29,29,0.28)', color: '#fecaca', fontSize: 13 }}>
                      ⚠️ {onlineError}
                    </div>
                  )}
                </div>
                </div>
              </div>
            );
          }

          const allGuestsReady = onlineRoom.players.every((p, idx) => idx === 0 || p.ready);
          const canHostStart = isHost && (onlineRoom.players.length >= 2 || onlineRoom.fillWithAi) && allGuestsReady;

          return (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {/* ROOM HEADER BAR */}
              <div
                className="panel"
                style={{
                  borderColor: '#38bdf8',
                  background: 'linear-gradient(90deg, rgba(14,116,144,0.25), rgba(15,23,42,0.92))',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: 10,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
                  <span style={{ fontSize: 13, color: '#94a3b8' }}>🌐 รหัสห้อง Online:</span>
                  <strong style={{ fontSize: 22, letterSpacing: 3, color: '#fde047', fontFamily: 'Cinzel, monospace' }}>
                    {formatRoomCode(onlineRoom.roomCode)}
                  </strong>
                  <button
                    type="button"
                    className="btn btn-sm btn-roll"
                    onClick={() => {
                      sfx.playClick();
                      void navigator.clipboard?.writeText(formatRoomCode(onlineRoom.roomCode));
                      setOnlineCopied(true);
                      window.setTimeout(() => setOnlineCopied(false), 1800);
                    }}
                  >
                    {onlineCopied ? '✅ คัดลอกแล้ว!' : '📋 คัดลอกรหัสห้อง'}
                  </button>
                  <span className="pill" style={{ borderColor: isHost ? '#fbbf24' : '#38bdf8', color: isHost ? '#fde68a' : '#7dd3fc' }}>
                    {isHost ? '👑 คุณคือ Host' : `🌐 คุณคือผู้เล่น P${(session?.localSlotIndex ?? 1) + 1}`}
                  </span>
                </div>
                <button
                  type="button"
                  className="btn btn-sm btn-danger"
                  onClick={() => {
                    sfx.playClick();
                    onlineManager.leaveRoom();
                    setOnlineRoom(null);
                  }}
                >
                  🚪 ออกจากห้อง
                </button>
              </div>

              {/* CONNECTED PLAYERS SLOTS (4 SLOTS) */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 10 }}>
                {[0, 1, 2, 3].map((slotIdx) => {
                  const pl = onlineRoom.players[slotIdx];
                  if (!pl) {
                    return (
                      <div
                        key={slotIdx}
                        className="panel"
                        style={{
                          textAlign: 'center',
                          padding: 14,
                          borderStyle: 'dashed',
                          borderColor: 'rgba(148,163,184,0.3)',
                          opacity: 0.72,
                        }}
                      >
                        <div style={{ fontSize: 26, marginBottom: 4 }}>{onlineRoom.fillWithAi ? '🤖' : '⏳'}</div>
                        <strong style={{ fontSize: 13, color: '#cbd5e1' }}>สล็อต P{slotIdx + 1} (ว่าง)</strong>
                        <div style={{ fontSize: 11.5, color: '#94a3b8', marginTop: 2 }}>
                          {onlineRoom.fillWithAi ? 'จะเติม AI อัตโนมัติตอนเริ่ม' : 'รอเพื่อนเข้าร่วมด้วยรหัสห้อง'}
                        </div>
                      </div>
                    );
                  }
                  const ph = getHeroByAvatarOrId(pl.heroId);
                  const isMe = session?.localSlotIndex === slotIdx;
                  return (
                    <div
                      key={pl.peerId}
                      className="panel"
                      style={{
                        textAlign: 'center',
                        padding: 12,
                        borderColor: isMe ? ph.color : 'rgba(148,163,184,0.35)',
                        boxShadow: isMe ? `0 0 14px ${ph.color}44` : undefined,
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, marginBottom: 4 }}>
                        <span style={{ color: '#94a3b8', fontWeight: 700 }}>{slotIdx === 0 ? '👑 HOST' : `🌐 P${slotIdx + 1}`}</span>
                        <span style={{ color: pl.ready ? '#4ade80' : '#fbbf24', fontWeight: 800 }}>
                          {pl.ready ? '✅ พร้อม' : '⏳ รอพร้อม'}
                        </span>
                      </div>
                      <img
                        src={getHeroPoseSprite(ph.id, 'attack')}
                        alt={ph.name}
                        style={{ width: 68, height: 68, objectFit: 'contain', filter: `drop-shadow(0 0 8px ${ph.color})` }}
                      />
                      <div style={{ fontWeight: 800, color: '#f8fafc', fontSize: 14 }}>{pl.name}{isMe ? ' (คุณ)' : ''}</div>
                      <div style={{ fontSize: 12, color: ph.color }}>{ph.name} · {ph.thaiTitle}</div>
                    </div>
                  );
                })}
              </div>

              {/* HERO SELECTOR FOR LOCAL ONLINE PLAYER */}
              <div className="panel" style={{ padding: 14 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8, flexWrap: 'wrap', gap: 6 }}>
                  <strong style={{ color: '#fde68a', fontSize: 14 }}>🎭 เลือกฮีโร่ของคุณ ({myHero.name} · {myHero.thaiTitle})</strong>
                  <span style={{ fontSize: 12, color: '#94a3b8' }}>ห้ามเลือกซ้ำกับผู้เล่นอื่นในห้อง · เด็คประจำตัว 12 ใบจะถูกโหลดให้อัตโนมัติ</span>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 8 }}>
                  {HERO_CHARACTERS.map((h) => {
                    const owner = onlineRoom.players.find((p) => p.heroId === h.id);
                    const isMine = myOnlineSlot?.heroId === h.id;
                    const takenByOther = Boolean(owner && !isMine);
                    return (
                      <button
                        key={h.id}
                        type="button"
                        disabled={takenByOther}
                        className={`hero-pick-card ${isMine ? 'selected' : ''} ${takenByOther ? 'taken' : ''}`}
                        style={{ borderColor: isMine ? h.color : undefined, padding: '8px 6px' }}
                        onClick={() => {
                          if (takenByOther) return;
                          sfx.playClick();
                          onlineManager.updateLocalPlayer({ heroId: h.id, deck: [...h.starterDeck] });
                        }}
                      >
                        {takenByOther && <span className="hero-taken-badge">🔒 {owner?.name}</span>}
                        {isMine && <span className="hero-selected-badge" style={{ background: h.color }}>★ คุณ</span>}
                        <img
                          src={getHeroPoseSprite(h.id, isMine || takenByOther ? 'attack' : 'idle')}
                          alt={h.name}
                          className="hero-pick-img"
                          style={{
                            width: 58,
                            height: 58,
                            filter: takenByOther ? 'grayscale(0.85) opacity(0.5)' : `drop-shadow(0 0 8px ${h.color}99)`,
                          }}
                        />
                        <div className="hero-pick-name" style={{ color: isMine ? h.color : '#f8fafc', fontSize: 13 }}>{h.name}</div>
                        <div className="hero-pick-sub" style={{ fontSize: 11 }}>{h.thaiTitle}</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* BOTTOM ACTION BAR: HOST START vs GUEST READY */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
                <div style={{ fontSize: 13, color: '#cbd5e1' }}>
                  ⚔️ โหมด:{' '}
                  <strong style={{ color: '#fde047' }}>
                    {onlineRoom.gameMode === 'nightmare'
                      ? '🔥 Zenith Nightmare (200→300 HP · บอส 1500 HP)'
                      : onlineRoom.gameMode === 'full'
                      ? '👑 Epic Boss (150→250 HP · บอส 1200 HP)'
                      : '⚡ Standard (100→200 HP · บอส 900 HP)'}
                  </strong>
                  {onlineRoom.fillWithAi ? ' · 🤖 เติม AI ให้ครบ 4 คน' : ''}
                </div>

                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
                  <button
                    type="button"
                    className="btn btn-binder"
                    style={{ padding: '12px 20px', fontSize: 14.5 }}
                    onClick={() => {
                      sfx.playClick();
                      setSetupStep('deck');
                    }}
                  >
                    🃏 จัดเด็ค Preset ({myOnlineSlot?.deck.length ?? 12}/12)
                  </button>

                  {isHost ? (
                    <button
                      type="button"
                      className="btn btn-roll"
                      style={{ padding: '12px 28px', fontSize: 16 }}
                      disabled={!canHostStart}
                      onClick={handleStartOnlineMatch}
                    >
                      {!allGuestsReady
                        ? '⏳ รอเพื่อนทุกคนกดพร้อม...'
                        : `⚔️ เริ่มเกม Online (${onlineRoom.fillWithAi ? 4 : onlineRoom.players.length} ผู้เล่น)!`}
                    </button>
                  ) : (
                    <button
                      type="button"
                      className={`btn ${myOnlineSlot?.ready ? 'btn-ghost' : 'btn-roll'}`}
                      style={{ padding: '12px 28px', fontSize: 16 }}
                      onClick={() => {
                        sfx.playClick();
                        onlineManager.updateLocalPlayer({ ready: !myOnlineSlot?.ready });
                      }}
                    >
                      {myOnlineSlot?.ready ? '⏳ ยกเลิกสถานะพร้อม' : '✅ พร้อมแล้ว (Ready!)'}
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })()}

        {/* ==================== STEP 1: MATCH LOBBY & HERO SELECTION ==================== */}
        {lobbyMode === 'ai' && setupStep === 'lobby' && (() => {
          const selectedHero = getHeroByAvatarOrId(avatar);
          const focusedHeroId = activeLobbySlot === 0 ? selectedHero.id : lobbyRivalHeroIds[activeLobbySlot - 1] ?? selectedHero.id;
          const focusedHero = getHeroByAvatarOrId(focusedHeroId);
          const totalPlayers = 1 + lobbyRivalHeroIds.length;

          return (
            <div className="lobby-widescreen-grid">
              <div className="lobby-col-left">
                <div className="lobby-panel" style={{ marginBottom: 10 }}>
                <div className="lobby-header">
                  <div>
                    <strong style={{ color: '#fef08a', fontSize: 15 }}>
                      {bi(`🏰 MATCH LOBBY — ห้องเตรียมตัวออกผจญภัย (${totalPlayers}/${MAX_LOBBY_PLAYERS} ผู้เล่น)`, `🏰 MATCH LOBBY (${totalPlayers}/${MAX_LOBBY_PLAYERS} Players)`)}
                    </strong>
                    <div style={{ fontSize: 11.5, color: '#94a3b8', marginTop: 2 }}>
                      {bi(
                        'คลิกเลือกสล็อตผู้เล่น (คุณ หรือ AI) เพื่อเปลี่ยนฮีโร่ด้านล่าง — ฮีโร่ที่ถูกเลือกแล้วจะถูกล็อก ห้ามเลือกซ้ำกัน!',
                        'Click any Lobby slot (You or AI) to pick its Hero below — taken heroes are locked and cannot be duplicated!'
                      )}
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                    <div className="ai-diff-group" title={bi('ระดับความยากของ AI', 'AI Difficulty')}>
                      <span style={{ fontSize: 11, color: '#94a3b8', marginRight: 4 }}>🤖 {bi('ระดับ AI:', 'AI:')}</span>
                      {([
                        { id: 'easy', label: bi('🟢 ง่าย', '🟢 Easy') },
                        { id: 'normal', label: bi('🟡 ปานกลาง', '🟡 Normal') },
                        { id: 'hard', label: bi('🔴 ยาก', '🔴 Hard') },
                      ] as const).map((d) => (
                        <button
                          key={d.id}
                          type="button"
                          className={`btn btn-sm ${aiDifficulty === d.id ? 'btn-roll' : 'btn-ghost'}`}
                          style={{ padding: '3px 9px', fontSize: 11.5 }}
                          onClick={() => { sfx.playClick(); setAiDifficulty(d.id); }}
                        >
                          {d.label}
                        </button>
                      ))}
                    </div>
                    <button type="button" className="btn btn-sm btn-ghost" onClick={randomizeAiRivals}>
                      🎲 {bi('สุ่มฮีโร่ AI', 'Randomize AI')}
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm btn-roll"
                      disabled={totalPlayers >= MAX_LOBBY_PLAYERS}
                      onClick={() => addAiRivalSlot(true)}
                    >
                      👤 {bi(`เพิ่มผู้เล่นคน (${totalPlayers}/${MAX_LOBBY_PLAYERS})`, `Add Player (${totalPlayers}/${MAX_LOBBY_PLAYERS})`)}
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm btn-city"
                      disabled={totalPlayers >= MAX_LOBBY_PLAYERS}
                      onClick={() => addAiRivalSlot(false)}
                    >
                      ➕ {bi(`เพิ่ม AI (${totalPlayers}/${MAX_LOBBY_PLAYERS})`, `Add AI (${totalPlayers}/${MAX_LOBBY_PLAYERS})`)}
                    </button>
                  </div>
                </div>

                <div className="lobby-slots-grid">
                  {/* Slot 0: Human Host */}
                  <div
                    className={`lobby-slot-card ${activeLobbySlot === 0 ? 'active' : ''}`}
                    style={{
                      borderColor: activeLobbySlot === 0 ? selectedHero.color : `${selectedHero.color}66`,
                      boxShadow: activeLobbySlot === 0 ? `0 0 16px ${selectedHero.color}44` : undefined,
                    }}
                    onClick={() => { sfx.playClick(); setActiveLobbySlot(0); }}
                  >
                    <div className="lobby-slot-top">
                      <span className="pill" style={{ fontSize: 10, padding: '1px 7px', borderColor: '#00f0ff', color: '#67e8f9' }}>
                        👑 P1 · {bi('คุณ (Host)', 'You (Host)')}
                      </span>
                      <span style={{ fontSize: 10, color: '#4ade80', fontWeight: 700 }}>
                        {isPresetValid ? '✅ พร้อม' : '⏳ จัดเด็ค'}
                      </span>
                    </div>
                    <div className="lobby-slot-body">
                      <img
                        src={getHeroPoseSprite(selectedHero.id, 'idle')}
                        alt={selectedHero.name}
                        className="lobby-slot-img"
                        style={{ filter: `drop-shadow(0 0 8px ${selectedHero.color})` }}
                      />
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontWeight: 800, color: selectedHero.color, fontSize: 13.5 }}>{selectedHero.name}</div>
                        <div style={{ fontSize: 11, color: '#cbd5e1' }}>@{user.userId}</div>
                        <div style={{ fontSize: 10, marginTop: 2 }}>
                          <span style={{ color: '#4ade80' }}>▲{selectedHero.favoredArch}</span>{' '}
                          <span style={{ color: '#f87171' }}>▼{selectedHero.weakArch}</span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Slots 1..N: Local Human Players or AI Rivals */}
                  {lobbyRivalHeroIds.map((rHeroId, aiIdx) => {
                    const rh = getHeroByAvatarOrId(rHeroId);
                    const slotNum = aiIdx + 1;
                    const isFocused = activeLobbySlot === slotNum;
                    const isSlotHuman = Boolean(lobbyRivalHumans[aiIdx]);
                    return (
                      <div
                        key={`slot-${slotNum}`}
                        className={`lobby-slot-card ${isFocused ? 'active' : ''}`}
                        style={{
                          borderColor: isFocused ? rh.color : isSlotHuman ? '#38bdf8aa' : `${rh.color}55`,
                          boxShadow: isFocused ? `0 0 16px ${rh.color}44` : undefined,
                        }}
                        onClick={() => { sfx.playClick(); setActiveLobbySlot(slotNum); }}
                      >
                        <div className="lobby-slot-top">
                          <button
                            type="button"
                            className="pill"
                            style={{
                              fontSize: 10,
                              padding: '2px 8px',
                              cursor: 'pointer',
                              borderColor: isSlotHuman ? '#38bdf8' : rh.color,
                              color: isSlotHuman ? '#7dd3fc' : rh.color,
                              background: isSlotHuman ? 'rgba(56,189,248,0.18)' : 'rgba(15,23,42,0.7)',
                            }}
                            title={bi('คลิกสลับระหว่าง ผู้เล่นคน (Hotseat) กับ บอท AI', 'Click to toggle Human (Hotseat) vs AI')}
                            onClick={(e) => {
                              e.stopPropagation();
                              sfx.playClick();
                              setLobbyRivalHumans((prev) => prev.map((v, i) => (i === aiIdx ? !v : v)));
                            }}
                          >
                            {isSlotHuman ? `👤 P${slotNum + 1} · คน` : `🤖 P${slotNum + 1} · AI`}
                          </button>
                          {lobbyRivalHeroIds.length > 1 && (
                            <button
                              type="button"
                              className="lobby-remove-btn"
                              title={bi('ลบสล็อต AI นี้', 'Remove this AI slot')}
                              onClick={(e) => {
                                e.stopPropagation();
                                removeAiRivalSlot(aiIdx);
                              }}
                            >
                              ✕
                            </button>
                          )}
                        </div>
                        <div className="lobby-slot-body">
                          <img
                            src={getHeroPoseSprite(rh.id, 'idle')}
                            alt={rh.name}
                            className="lobby-slot-img"
                            style={{ filter: `drop-shadow(0 0 7px ${rh.color})` }}
                          />
                          <div style={{ minWidth: 0, flex: 1 }}>
                            <div style={{ fontWeight: 800, color: rh.color, fontSize: 13.5 }}>{rh.name}</div>
                            {isSlotHuman ? (
                              <input
                                type="text"
                                value={lobbyRivalNames[aiIdx] ?? ''}
                                maxLength={16}
                                placeholder={`P${slotNum + 1} Name...`}
                                onClick={(e) => e.stopPropagation()}
                                onChange={(e) => {
                                  const v = e.target.value;
                                  setLobbyRivalNames((prev) => prev.map((n, i) => (i === aiIdx ? v : n)));
                                }}
                                style={{
                                  width: '100%',
                                  marginTop: 2,
                                  padding: '2px 6px',
                                  fontSize: 11,
                                  borderRadius: 6,
                                  border: '1px solid rgba(56,189,248,0.5)',
                                  background: 'rgba(2,6,23,0.8)',
                                  color: '#e0f2fe',
                                }}
                              />
                            ) : (
                              <div style={{ fontSize: 11, color: '#94a3b8' }}>{bi(rh.thaiTitle, rh.title)}</div>
                            )}
                            <div style={{ fontSize: 10, marginTop: 2 }}>
                              <span style={{ color: '#4ade80' }}>▲{rh.favoredArch}</span>{' '}
                              <span style={{ color: '#f87171' }}>▼{rh.weakArch}</span>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Game Mode Selector in Left Column */}
              <div className="lobby-mode-box">
                <div style={{ fontSize: 11.5, color: '#94a3b8', fontWeight: 700, marginBottom: 6 }}>
                  ⚔️ {bi('โหมดเกม (Game Mode)', 'Game Mode')}
                </div>
                <div className="mode-toggle" style={{ flexDirection: 'column', gap: 6 }}>
                  <button className={`btn btn-sm ${mode === 'quick' ? 'btn-roll' : 'btn-ghost'}`} onClick={() => { sfx.playClick(); setMode('quick'); }}>
                    ⚡ Standard (❤️ 100→200 HP · 👹 บอส 900 HP)
                  </button>
                  <button className={`btn btn-sm ${mode === 'full' ? 'btn-roll' : 'btn-ghost'}`} onClick={() => { sfx.playClick(); setMode('full'); }}>
                    👑 Epic Boss (❤️ 150→250 HP · 👹 บอส 1200 HP)
                  </button>
                  <button className={`btn btn-sm ${mode === 'nightmare' ? 'btn-danger' : 'btn-ghost'}`} onClick={() => { sfx.playClick(); setMode('nightmare'); }}>
                    🔥 Zenith Nightmare (❤️ 200→300 HP · 👹 บอส 1500 HP)
                  </button>
                </div>
              </div>

              {/* Focused Hero Passive & 4-Pose Preview in Left Column */}
              <div className="hero-passive-strip" style={{ borderColor: `${focusedHero.color}66`, marginTop: 10, display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div>
                  <strong style={{ color: focusedHero.color }}>✦ Passive ({focusedHero.name}) — {focusedHero.passiveName}:</strong>{' '}
                  <span>{focusedHero.passiveDesc}</span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-around', gap: 8 }}>
                  {(['idle', 'walk', 'attack', 'hit', 'defeated'] as const).map((pose) => (
                    <div key={pose} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2 }}>
                      <img
                        src={getHeroPoseSprite(focusedHero.id, pose)}
                        alt={`${focusedHero.name} ${pose}`}
                        style={{ width: 52, height: 52, objectFit: 'contain', filter: `drop-shadow(0 0 6px ${focusedHero.color}88)` }}
                      />
                      <span style={{ fontSize: 9.5, color: '#94a3b8', textTransform: 'uppercase' }}>{pose}</span>
                    </div>
                  ))}
                </div>
              </div>
              </div>

              {/* RIGHT COLUMN: 8 JNZ Hero Selector + Next CTA */}
              <div className="lobby-col-right">
              <div className="hero-select-panel" style={{ marginBottom: 10 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 8 }}>
                  <strong style={{ color: 'var(--gold-light)', fontSize: 13.5 }}>
                    {activeLobbySlot === 0
                      ? bi('🎭 เลือกฮีโร่ของคุณ (P1 · Host) — เอาเมาส์ชี้ที่ฮีโร่เพื่อดูเด็ค Preset 12 ใบ!', '🎭 Pick Your Hero (P1 · Host) — Hover any Hero to preview their 12-card Preset!')
                      : bi(`🤖 เลือกฮีโร่ให้คู่แข่ง P${activeLobbySlot + 1} (AI) — ห้ามซ้ำกัน`, `🤖 Pick Hero for P${activeLobbySlot + 1} (AI) — Unique Only`)}
                  </strong>
                  <span style={{ fontSize: 12, color: focusedHero.color, fontWeight: 700 }}>
                    {focusedHero.name}, {focusedHero.title} ({focusedHero.thaiTitle}) — {focusedHero.roleLabel}
                  </span>
                </div>
                <div className="hero-picker-grid">
                  {HERO_CHARACTERS.map((h, hIdx) => {
                    const ownerSlot = getHeroOwnerSlot(h.id);
                    const isActiveForSlot = ownerSlot === activeLobbySlot;
                    const isTakenByOther = ownerSlot !== -1 && ownerSlot !== activeLobbySlot;
                    const ownerLabel =
                      ownerSlot === 0
                        ? bi('คุณ (P1)', 'You (P1)')
                        : lobbyRivalHumans[ownerSlot - 1]
                        ? `P${ownerSlot + 1} (${bi('คน', 'Human')})`
                        : `P${ownerSlot + 1} (AI)`;
                    const showPopover = hoveredHeroId === h.id;
                    const groupedPreset = Array.from(
                      h.starterDeck.reduce((m, cid) => m.set(cid, (m.get(cid) ?? 0) + 1), new Map<string, number>()).entries()
                    );

                    return (
                      <div
                        key={h.id}
                        className="hero-pick-wrap"
                        onMouseEnter={() => setHoveredHeroId(h.id)}
                        onMouseLeave={() => setHoveredHeroId((curId) => (curId === h.id ? null : curId))}
                      >
                        <button
                          type="button"
                          disabled={isTakenByOther}
                          className={`hero-pick-card ${isActiveForSlot ? 'active' : ''} ${isTakenByOther ? 'hero-taken' : ''}`}
                          style={{
                            width: '100%',
                            borderColor: isActiveForSlot ? h.color : isTakenByOther ? 'rgba(239,68,68,0.45)' : 'rgba(148,163,184,0.28)',
                            boxShadow: isActiveForSlot ? `0 0 14px ${h.color}55` : undefined,
                          }}
                          onClick={() => {
                            if (isTakenByOther) {
                              sfx.playAlert();
                              return;
                            }
                            sfx.playClick();
                            if (activeLobbySlot === 0) {
                              const nextDeck = [...h.starterDeck];
                              setAvatar(h.avatar);
                              setDeck(nextDeck);
                              if (user) {
                                const updated = saveUserPreset(user.userId, nextDeck, h.avatar);
                                if (updated) setUser(updated);
                              }
                              setSaveNotice(`✨ โหลดเด็คประจำตัว ${h.name} (${h.thaiTitle}) ครบ 12 ใบแล้ว!`);
                            } else {
                              const rIdx = activeLobbySlot - 1;
                              const nextRivals = lobbyRivalHeroIds.slice();
                              nextRivals[rIdx] = h.id;
                              setLobbyRivalHeroIds(nextRivals);
                              setLobbyRivalDecks((prev) => {
                                const copy = prev.slice();
                                copy[rIdx] = [...h.starterDeck];
                                return copy;
                              });
                            }
                          }}
                        >
                          {isTakenByOther && (
                            <span className="hero-taken-badge">🔒 {ownerLabel}</span>
                          )}
                          {isActiveForSlot && (
                            <span className="hero-selected-badge" style={{ background: h.color }}>
                              {activeLobbySlot === 0 ? '★ คุณ' : `P${activeLobbySlot + 1}`}
                            </span>
                          )}
                          <img
                            src={getHeroPoseSprite(h.id, isActiveForSlot || isTakenByOther ? 'attack' : 'idle')}
                            alt={h.name}
                            className="hero-pick-img"
                            style={{
                              filter: isTakenByOther
                                ? 'grayscale(0.85) opacity(0.55)'
                                : `drop-shadow(0 0 ${isActiveForSlot ? 10 : 5}px ${h.color}aa) drop-shadow(0 4px 8px rgba(0,0,0,0.85))`,
                            }}
                          />
                          <div className="hero-pick-name" style={{ color: isActiveForSlot ? h.color : '#f8fafc' }}>{h.name}</div>
                          <div className="hero-pick-sub">{bi(h.thaiTitle, h.title)}</div>
                          <div style={{ display: 'flex', justifyContent: 'center', gap: 4, marginTop: 3, fontSize: 10, fontWeight: 700 }}>
                            <span style={{ color: '#4ade80' }}>▲{h.favoredArch}</span>
                            <span style={{ color: '#64748b' }}>·</span>
                            <span style={{ color: '#f87171' }}>▼{h.weakArch}</span>
                          </div>
                        </button>

                        {/* Hover Preset Preview Popover */}
                        {showPopover && (
                          <div
                            className={`hero-preset-popover ${hIdx < 4 ? 'below' : 'above'}`}
                            style={{ borderColor: h.color }}
                          >
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6, marginBottom: 4 }}>
                              <strong style={{ color: h.color, fontSize: 12.5 }}>
                                🃏 Preset {h.name} ({h.starterDeck.length} ใบ)
                              </strong>
                              <span style={{ fontSize: 10, color: '#94a3b8' }}>
                                <span style={{ color: '#4ade80' }}>▲{h.favoredArch}+20%</span> · <span style={{ color: '#f87171' }}>▼{h.weakArch}-20%</span>
                              </span>
                            </div>
                            <div style={{ fontSize: 10.5, color: '#fde68a', marginBottom: 6, lineHeight: 1.35 }}>
                              ✦ {h.passiveName}: {h.passiveDesc}
                            </div>
                            <div className="hero-preset-mini-list">
                              {groupedPreset.map(([cid, qty]) => {
                                const card = getCard(cid);
                                return (
                                  <div key={cid} className="hero-preset-mini-row">
                                    <span style={{ color: RARITIES[card.rarity].color, fontWeight: 700 }}>
                                      [{card.ap ?? 0}AP]
                                    </span>{' '}
                                    <span style={{ color: '#f1f5f9' }}>{card.name}</span>
                                    {qty > 1 && <strong style={{ color: '#00f0ff', marginLeft: 3 }}>x{qty}</strong>}
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Step 1 Bottom Action Bar */}
              <div className="preset-top-controls" style={{ justifyContent: 'flex-end', marginTop: 8 }}>
                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                  {userHasSave && (
                    <button className="btn btn-binder" onClick={() => { sfx.playClick(); onContinue(user.userId); }}>
                      📂 {bi(`เล่นต่อจากเซฟ (@${user.userId})`, `Continue Save (@${user.userId})`)}
                    </button>
                  )}
                  <button
                    className="btn btn-roll"
                    style={{ padding: '11px 26px', fontSize: 15 }}
                    onClick={() => {
                      sfx.playClick();
                      setSetupStep('deck');
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                  >
                    {bi('🃏 ถัดไป: จัดเด็ค Preset (12 ใบ) ➜', '🃏 Next: Customize Starter Deck (12 Cards) ➜')}
                  </button>
                </div>
              </div>
              </div>
            </div>
          );
        })()}

        {/* ==================== STEP 2: STARTER DECK PRESET BUILDER ==================== */}
        {lobbyMode === 'ai' && setupStep === 'deck' && (() => {
          const editingHero =
            effectiveEditSlot === 0
              ? getHeroByAvatarOrId(avatar)
              : getHeroByAvatarOrId(lobbyRivalHeroIds[effectiveEditSlot - 1]);
          const editingPlayerLabel =
            effectiveEditSlot === 0
              ? `P1 · @${user.userId}`
              : lobbyRivalNames[effectiveEditSlot - 1]?.trim() || `P${effectiveEditSlot + 1} · ${editingHero.name}`;
          const humanSlots = [
            {
              slotIdx: 0,
              label: `👑 P1 · @${user.userId}`,
              hero: getHeroByAvatarOrId(avatar),
              valid: isDeckValid12(deck),
              count: deck.length,
            },
            ...lobbyRivalHeroIds
              .map((rid, idx) => ({ rid, idx }))
              .filter(({ idx }) => Boolean(lobbyRivalHumans[idx]))
              .map(({ rid, idx }) => {
                const h = getHeroByAvatarOrId(rid);
                const d = lobbyRivalDecks[idx] ?? h.starterDeck;
                const nm = lobbyRivalNames[idx]?.trim() || h.name;
                return {
                  slotIdx: idx + 1,
                  label: `👤 P${idx + 2} · ${nm}`,
                  hero: h,
                  valid: isDeckValid12(d),
                  count: d.length,
                };
              }),
          ];
          const diffLabel =
            aiDifficulty === 'easy'
              ? bi('🟢 ง่าย', '🟢 Easy')
              : aiDifficulty === 'hard'
              ? bi('🔴 ยาก', '🔴 Hard')
              : bi('🟡 ปานกลาง', '🟡 Normal');

          return (
            <>
              {/* Multi-Human Preset Switcher Bar (when 2+ Human players in Lobby) */}
              {humanSlots.length > 1 && (
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                    flexWrap: 'wrap',
                    padding: '9px 12px',
                    marginBottom: 10,
                    borderRadius: 12,
                    background: 'rgba(14, 24, 46, 0.9)',
                    border: '1.5px solid rgba(56, 189, 248, 0.45)',
                  }}
                >
                  <span style={{ fontSize: 12, fontWeight: 800, color: '#7dd3fc' }}>
                    👥 {bi('เลือกผู้เล่นที่จะจัดเด็ค Preset:', 'Select Player Deck:')}
                  </span>
                  {humanSlots.map((hs) => {
                    const active = effectiveEditSlot === hs.slotIdx;
                    return (
                      <button
                        key={`deck-tab-${hs.slotIdx}`}
                        type="button"
                        className={`btn btn-sm ${active ? 'btn-roll' : 'btn-ghost'}`}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 6,
                          borderColor: active ? hs.hero.color : `${hs.hero.color}55`,
                        }}
                        onClick={() => {
                          sfx.playClick();
                          setEditingDeckSlot(hs.slotIdx);
                          setSaveNotice('');
                        }}
                      >
                        <img src={getHeroPoseSprite(hs.hero.id, 'idle')} alt={hs.hero.name} style={{ width: 22, height: 22, objectFit: 'contain' }} />
                        <span>{hs.label}</span>
                        <span style={{ fontSize: 11, color: hs.valid ? '#4ade80' : '#fca5a5' }}>
                          {hs.valid ? '✅' : `(${hs.count}/12)`}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Compact Step 2 Header Bar */}
              <div className="deck-step-header">
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="btn btn-sm btn-ghost"
                    onClick={() => { sfx.playClick(); setSetupStep('lobby'); }}
                  >
                    ← {bi('กลับไปหน้า Lobby', 'Back to Lobby')}
                  </button>
                  <img
                    src={getHeroPoseSprite(editingHero.id, 'idle')}
                    alt={editingHero.name}
                    style={{ width: 46, height: 46, objectFit: 'contain', filter: `drop-shadow(0 0 8px ${editingHero.color})` }}
                  />
                  <div>
                    <div style={{ fontWeight: 800, color: editingHero.color, fontSize: 14.5 }}>
                      {editingPlayerLabel} — {editingHero.name} ({bi(editingHero.thaiTitle, editingHero.title)})
                    </div>
                    <div style={{ fontSize: 11.5, color: '#94a3b8' }}>
                      {bi(`ห้อง ${1 + lobbyRivalHeroIds.length} ผู้เล่น (${humanSlots.length} คน)`, `${1 + lobbyRivalHeroIds.length} Players (${humanSlots.length} Human)`)} · 🤖 AI: {diffLabel} ·{' '}
                      <span style={{ color: '#4ade80' }}>▲{editingHero.favoredArch}+20%</span>{' '}
                      <span style={{ color: '#f87171' }}>▼{editingHero.weakArch}-20%</span>
                    </div>
                  </div>
                </div>

                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <button
                    className="btn btn-roll"
                    disabled={!allHumansPresetValid}
                    onClick={handleStartGame}
                  >
                    🚀 {bi(`เริ่มเกมใหม่! (${safeDeck.length}/${DECK_SIZE} · C${commonCount}/10 R${rareCount}/2)`, `Start Game! (${safeDeck.length}/${DECK_SIZE})`)}
                  </button>
                </div>
              </div>

              {/* 1-Preset Starter Deck Builder */}
              <div className="binder-grid" style={{ marginTop: 12 }}>
          {/* Left: Current Preset */}
          <div className="binder-page">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
              <strong style={{ color: 'var(--gold-light)' }}>🃏 Preset {editingPlayerLabel} ({safeDeck.length}/{DECK_SIZE} ใบ)</strong>
              <span style={{ fontSize: 11, color: 'var(--text-dim)' }}>ซ้ำได้สูงสุด 2 ใบ</span>
            </div>
            <div style={{ fontSize: 12, color: 'var(--text-dim)', marginBottom: 6 }}>
              <strong style={{ color: commonCount === COMMON_QUOTA ? '#86efac' : '#cbd5e1' }}>⚪ Common: {commonCount}/{COMMON_QUOTA}</strong>
              {' · '}
              <strong style={{ color: rareCount === RARE_QUOTA ? '#38bdf8' : '#93c5fd' }}>🔵 Rare: {rareCount}/{RARE_QUOTA}</strong>
            </div>
            <div style={{ fontSize: 12, color: 'var(--text-dim)', marginBottom: 10 }}>
              ⚔️ PHY: {deckCounts.PHY} | ✨ MAG: {deckCounts.MAG} | ⚙️ CMB: {deckCounts.CMB} | 🛡️ UNI: {deckCounts.UNI}
            </div>

            <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap', marginBottom: 10 }}>
              <button
                className="btn btn-sm btn-roll"
                style={{ fontSize: 11, padding: '3px 8px' }}
                onClick={() => {
                  sfx.playClick();
                  setActiveEditDeck([...editingHero.starterDeck]);
                  setSaveNotice(`✨ โหลดเด็คประจำตัว ${editingHero.name} ครบ 12 ใบแล้ว!`);
                }}
              >
                ✨ เด็คประจำตัว {editingHero.name}
              </button>
              {QUICK_TEMPLATES.map((tpl) => (
                <button
                  key={tpl.label}
                  className="btn btn-sm btn-ghost"
                  style={{ fontSize: 11, padding: '3px 7px' }}
                  onClick={() => { sfx.playClick(); setActiveEditDeck([...tpl.cards]); setSaveNotice(''); }}
                >
                  {tpl.label}
                </button>
              ))}
            </div>

            <div style={{ minHeight: 245 }}>
              {safeDeck.length === 0 ? (
                <div className="vault-slot-empty" style={{ marginTop: 18 }}>
                  เด็คว่างอยู่ — กดเลือกการ์ดพื้นฐานฝั่งขวาให้ครบ {DECK_SIZE} ใบ หรือเลือกเทมเพลตด้านบน
                </div>
              ) : (
                safeDeck.map((id, idx) => {
                  const c = getCard(id);
                  return (
                    <div key={`${id}-${idx}`} className="deck-row">
                      <span>
                        <strong style={{ color: RARITIES[c.rarity].color }}>[{c.ap}AP]</strong> {c.name}
                      </span>
                      <button
                        className="btn btn-sm btn-danger"
                        style={{ padding: '1px 8px' }}
                        onClick={() => removeCardFromPreset(idx)}
                      >
                        -
                      </button>
                    </div>
                  );
                })
              )}
            </div>

            {saveNotice && <div style={{ fontSize: 12, color: '#86efac', margin: '8px 0' }}>{saveNotice}</div>}

            <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
              <button className="btn btn-sm btn-success" style={{ flex: 1 }} disabled={!isPresetValid} onClick={handleSavePreset}>
                {bi('💾 บันทึก Preset', '💾 Save Preset')}
              </button>
              <button className="btn btn-sm btn-danger" onClick={handleResetPreset}>
                {bi('🔄 Reset จัดใหม่', '🔄 Reset Deck')}
              </button>
            </div>
          </div>

          {/* Right: Common & Rare Cards Pool (10 Common + 2 Rare) */}
          <div className="binder-page" style={{ maxHeight: 'calc(100vh - 255px)', overflowY: 'auto' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10, flexWrap: 'wrap', gap: 6 }}>
              <strong style={{ color: 'var(--gold-light)' }}>
                {bi(`📚 คลังการ์ดจัด Preset (${STARTER_POOL_CARDS.length} ใบ · Common 10 + Rare 2)`, `📚 Starter Card Pool (${STARTER_POOL_CARDS.length} cards · 10 Common + 2 Rare)`)}
              </strong>
              <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                {(['ALL', 'common', 'rare'] as const).map((r) => (
                  <button
                    key={r}
                    className={`btn btn-sm ${rarityFilter === r ? 'btn-roll' : 'btn-ghost'}`}
                    onClick={() => setRarityFilter(r)}
                  >
                    {r === 'ALL' ? bi('ทั้งหมด', 'All') : r === 'common' ? '⚪ Common' : '🔵 Rare'}
                  </button>
                ))}
                {['ALL', 'PHY', 'MAG', 'CMB', 'UNI'].map((f) => (
                  <button key={f} className={`btn btn-sm ${filter === f ? 'btn-roll' : 'btn-ghost'}`} onClick={() => setFilter(f)}>
                    {f}
                  </button>
                ))}
              </div>
            </div>

            <div className="card-grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(160px, 1fr))' }}>
              {filteredCards.map((c) => {
                const inDeck = safeDeck.filter((id) => id === c.id).length;
                const quotaFull =
                  (c.rarity === 'common' && commonCount >= COMMON_QUOTA) ||
                  (c.rarity === 'rare' && rareCount >= RARE_QUOTA);
                const canAdd = inDeck < 2 && safeDeck.length < DECK_SIZE && !quotaFull;
                return (
                  <CardVisual
                    key={c.id}
                    card={c}
                    compact
                    playable={canAdd}
                    disabled={!canAdd}
                    footerLeft={<span>{bi(`ในเด็ค ${inDeck}/2`, `In Deck ${inDeck}/2`)}</span>}
                    footerRight={
                      <button
                        className={`btn btn-sm ${canAdd ? 'btn-success' : 'btn-ghost'}`}
                        disabled={!canAdd}
                        onClick={() => addCardToPreset(c.id)}
                      >
                        {bi('+ ใส่', '+ Add')}
                      </button>
                    }
                  />
                );
              })}
            </div>
          </div>
        </div>
            </>
          );
        })()}
      </div>
      </div>
    </div>
  );
};
