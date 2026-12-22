import React, { useEffect, useRef, useState } from 'react';
import { sfx } from './audio/sfx';
import { getAvatarSprite, getCityCastleSprite, getHeroPoseSprite, UI_ICONS } from './data/assets';
import { BattleModal } from './components/BattleModal';
import { BinderModal } from './components/BinderModal';
import { BoardMap } from './components/BoardMap';
import { CardVisual } from './components/CardVisual';
import { CityModal } from './components/CityModal';
import { CutsceneModal } from './components/CutsceneModal';
import { DiceRollOverlay } from './components/DiceRollOverlay';
import { JnzLogo } from './components/JnzLogo';
import { QuestModal } from './components/QuestModal';
import { TitleScreen } from './components/TitleScreen';
import { CARDS, getCard, RARITIES } from './data/cards';
import { getHeroByAvatarOrId } from './data/characters';
import { DEMON_KING_BOSS, evaluateDemonSeals, revealNextDemonSeal } from './data/demonKing';
import {
  CITY_NPCS,
  CutsceneSlide,
  DEMON_KING_REVEAL_CUTSCENE,
  getFameRankLabel,
  OPENING_CUTSCENE,
  PEDDLER_RUMORS,
} from './data/npcs';
import { evaluateQuestSteps, getCityQuest, getSecretQuestById, isCityQuestDiscovered, rollSecretNpcQuest } from './data/quests';
import { CITIES, getMonsterForZone, MONSTERS, MYSTERY_EVENTS, NODE_MAP, WORLD_BOSS, ZONE_MAP } from './data/world';
import { runAiTurn } from './engine/aiController';
import { chooseNextEnemyBattleCardIndex, createBattle, endBattleTurn, playBattleCard, snapshotFighter } from './engine/battleEngine';
import {
  acceptQuest,
  acceptSecretQuest,
  advanceTurn,
  applyDisruptSpellEffect,
  checkCollectorVictory,
  claimSecretQuest,
  getReachablePaths,
  isProtectedPassiveCard,
  isQuestReady,
  movePlayerToNode,
  resolveServerEventEnd,
  rollDiceForPlayer,
  ServerEventSummary,
  startPlayerTurn,
  stepPlayerOneTile,
  undoPlayerStep,
} from './engine/boardEngine';
import {
  awardFame,
  clearSavedGame,
  countSpecialCards,
  createInitialState,
  getCardOwner,
  getCurrentPlayer,
  getPlayerScore,
  grantCardToPlayer,
  hasSavedGame,
  hasVisitedZone,
  loadGameState,
  logEvent,
  NewGameConfig,
  playerHasCard,
  playerHasEquippedPassive,
  removeCardFromPlayer,
  saveGameState,
  sendPlayerToChurch,
  syncPlayerMaxHp,
} from './engine/gameState';
import { getCurrentSessionUser, recordUserStat } from './engine/userStore';
import { clearLastOnlineSession, formatRoomCode, onlineManager, OnlineSessionInfo } from './engine/onlineSync';
import { sbFetchSaveGame, sbFlushSaveGame } from './engine/userDb';
import { LanguageSwitcher, useI18n } from './i18n/i18n';
import { BattleState, GameState, PlayerState } from './types/game';

type ActiveModal =
  | null
  | { type: 'city'; cityId: string }
  | { type: 'binder' }
  | { type: 'quest' }
  | { type: 'help' }
  | { type: 'warp_gate'; nodeId: string; targetId: string }
  | { type: 'pvp_prompt'; opponent: PlayerState; onSkip: () => void }
  | { type: 'pvp_plunder'; loser: PlayerState }
  | { type: 'auction' }
  | { type: 'spell_target'; spellIdx: number; cardId: string }
  | { type: 'scout_result'; target: PlayerState }
  | { type: 'reactive_spell'; spellId: string; caster: PlayerState; onResume: () => void }
  | { type: 'inspect_node'; nodeId: string }
  | { type: 'inspect_zone'; zoneId: string }
  | { type: 'inspect_player'; playerId: string }
  | { type: 'inspect_card'; cardId: string }
  | { type: 'secret_npc'; questId: string; stage?: 'dialogue' | 'reply' | 'offer'; chosenIdx?: number }
  | { type: 'npc_special_event'; kind: 'arena_summon' | 'blessing' | 'trickster' | 'blacksmith' | 'alchemist' }
  | { type: 'roaming_city_npc'; cityId: string; offerCardId: string; offerPrice: number; bought?: boolean }
  | { type: 'wandering_peddler'; stock: { cardId: string; price: number; sold: boolean }[]; rumor: string }
  | { type: 'round_alert'; round: number; shopRestocked: boolean; miniEventCityId: string | null; serverEventName?: string; serverEventIcon?: string; serverEventDesc?: string; serverEventNodeId?: string; serverEventRewardId?: string; isAuction?: boolean }
  | { type: 'arena_lobby'; fromScroll: boolean }
  | { type: 'arena_result'; won: boolean; championName: string; championAvatar: string; opponentName: string; opponentAvatar: string; gold: number; fame: number; cardId?: string; fromScroll: boolean }
  | { type: 'boss_raid_briefing'; kind: 'world_boss' | 'meteor_rush' }
  | {
      type: 'boss_raid_result';
      kind: 'world_boss' | 'demon_king';
      bossName: string;
      bossIcon: string;
      dmgDealt: number;
      bossHp: number;
      bossMaxHp: number;
      defeated: boolean;
      playerDefeated: boolean;
      standings: { id: string; name: string; avatar: string; dmg: number }[];
      winnerName?: string;
      winnerAvatar?: string;
      rewardCardId?: string;
    }
  | { type: 'server_event_result'; summary: ServerEventSummary }
  | { type: 'battle_intervene'; rival: PlayerState; fromMidStep: boolean }
  | { type: 'sailor_intro'; step: number }
  | { type: 'turn_order' }
  | { type: 'hotseat_handoff'; playerId: string }
  | { type: 'church'; churchId: string; healed?: boolean; blessed?: boolean; hpUpgraded?: boolean; blessMsg?: string }
  | { type: 'church_recovery'; playerId: string }
  | { type: 'battle_reward'; title: string; subtitle: string; gold: number; cardId?: string };

export function App() {
  const [screen, setScreen] = useState<'title' | 'game'>('title');
  const [activeUserId, setActiveUserId] = useState<string | undefined>(undefined);
  const [onlineSession, setOnlineSession] = useState<OnlineSessionInfo | null>(null);
  const [state, setState] = useState<GameState | null>(null);
  const [battle, setBattle] = useState<BattleState | null>(null);
  const [arenaTournament, setArenaTournament] = useState<{
    fromScroll: boolean;
    matches: {
      id: string;
      roundLabel: string;
      p1Id: string | null;
      p2Id: string | null;
      winnerId: string | null;
    }[];
    currentMatchIdx: number;
  } | null>(null);
  const [activeArenaDuel, setActiveArenaDuel] = useState<{
    matchIdx: number;
    fighterAId: string;
    fighterBId: string;
    fromScroll: boolean;
  } | null>(null);
  const [modal, setModal] = useState<ActiveModal>(null);
  const [cutscene, setCutscene] = useState<{
    title: string;
    slides: CutsceneSlide[];
    fame?: number;
    rewardNotice?: string;
    onFinish: () => void;
  } | null>(null);
  const [drawerMode, setDrawerMode] = useState<null | 'spell' | 'dice'>(null);
  const [dockMenuOpen, setDockMenuOpen] = useState(false);
  const [sidebarDrawerOpen, setSidebarDrawerOpen] = useState(false);
  const [muted, setMuted] = useState(false);
  const [bgmMuted, setBgmMuted] = useState(false);
  const [fastAi, setFastAi] = useState(false);
  const fastAiRef = useRef(false);
  const [aiTurnBanner, setAiTurnBanner] = useState<string>('');
  const [viewMode, setViewMode] = useState<'zone' | 'world'>('zone');
  const [viewingZoneId, setViewingZoneId] = useState<string>('z_dawn');
  const [zoneBanner, setZoneBanner] = useState<string>('');
  const [mapToast, setMapToast] = useState<{ text: string; tone?: 'cyan' | 'gold' | 'warn'; seq: number } | null>(null);
  const [sealAlert, setSealAlert] = useState<{
    sealIndex: number;
    totalSeals: number;
    title: string;
    desc: string;
    discovererName: string;
    discovererAvatar: string;
    source?: string;
    seq: number;
  } | null>(null);
  const lastSealAlertSeqRef = useRef<number>(0);
  const prevWaitingIntroRef = useRef<boolean>(false);
  const [diceAnim, setDiceAnim] = useState<{ dice: number[]; total: number; bonus?: number; label?: string; rolling: boolean } | null>(null);
  const [auctionBid, setAuctionBid] = useState<{ current: number; leader: PlayerState | null; turn: number }>({ current: 450, leader: null, turn: 0 });
  const [tick, setTick] = useState(0);
  const { t, bi } = useI18n();
  const aiTimerRef = useRef<number | null>(null);
  const aiRunningRef = useRef<boolean>(false);
  const toastTimerRef = useRef<number | null>(null);
  const toastSeqRef = useRef(1);
  const diceTimersRef = useRef<number[]>([]);

  const [showReachableGuide, setShowReachableGuide] = useState(true);
  const [logFilter, setLogFilter] = useState<'all' | 'me' | 'event'>('all');
  const autoWalkTimerRef = useRef<number | null>(null);
  const stepHistoryRef = useRef<{ nodeId: string; prevStepNodeId: string | null }[]>([]);

  const cancelAutoWalk = () => {
    if (autoWalkTimerRef.current !== null) {
      window.clearTimeout(autoWalkTimerRef.current);
      autoWalkTimerRef.current = null;
    }
  };

  const showMapToast = (text: string, tone: 'cyan' | 'gold' | 'warn' = 'cyan', durationMs = 2400) => {
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    const seq = toastSeqRef.current++;
    setMapToast({ text, tone, seq });
    toastTimerRef.current = window.setTimeout(() => {
      setMapToast((prev) => (prev && prev.seq === seq ? null : prev));
    }, durationMs);
  };

  const playDiceRollAnimation = (
    res: { dice: number[]; total: number },
    opts: { bonus?: number; label?: string; onDone: () => void }
  ) => {
    diceTimersRef.current.forEach((id) => window.clearTimeout(id));
    diceTimersRef.current = [];
    const safeDice = res.dice.length > 0 ? res.dice : [Math.min(6, Math.max(1, res.total))];
    setDiceAnim({ dice: safeDice, total: res.total, bonus: opts.bonus, label: opts.label, rolling: true });
    const t1 = window.setTimeout(() => {
      setDiceAnim({ dice: safeDice, total: res.total, bonus: opts.bonus, label: opts.label, rolling: false });
      const t2 = window.setTimeout(() => {
        setDiceAnim(null);
        opts.onDone();
      }, 720);
      diceTimersRef.current.push(t2);
    }, 620);
    diceTimersRef.current.push(t1);
  };

  const rerender = (st?: GameState, skipBroadcast = false) => {
    const target = st ?? state;
    if (target && !target.winner && !onlineSession) {
      saveGameState(target, activeUserId);
      const hp = target.players[0];
      if (activeUserId && hp) {
        recordUserStat(activeUserId, { fameCandidate: hp.fame });
      }
    }
    if (target && onlineSession && !skipBroadcast) {
      onlineManager.broadcastGameState(target);
    }
    setTick((t) => t + 1);
  };

  const focusNodeZone = (nodeId: string, showBanner = false) => {
    const zId = NODE_MAP[nodeId]?.zoneId ?? 'z_dawn';
    setViewingZoneId((prev) => {
      if (showBanner && prev !== zId) {
        const z = ZONE_MAP[zId];
        if (z) {
          setZoneBanner(`${z.icon} เข้าสู่เขต ${z.name} (${z.thaiName})`);
          window.setTimeout(() => setZoneBanner(''), 2400);
        }
      }
      return zId;
    });
    setViewMode('zone');
  };

  useEffect(() => {
    // Auto-resume immediately into active battle if the player exited/reloaded mid-combat
    const sessionUser = getCurrentSessionUser();
    if (sessionUser) {
      const saved = loadGameState(sessionUser.userId);
      if (saved && !saved.winner && saved.activeBattle) {
        saved.players.forEach((p) => {
          if (!NODE_MAP[p.nodeId]) p.nodeId = 'port_dawn';
          if (!NODE_MAP[p.lastCityId]) p.lastCityId = 'port_dawn';
        });
        setActiveUserId(sessionUser.userId);
        setState(saved);
        setBattle(saved.activeBattle);
        setModal(null);
        setDrawerMode(null);
        setViewingZoneId(NODE_MAP[saved.players[0].nodeId]?.zoneId ?? 'z_dawn');
        setViewMode('zone');
        setScreen('game');
      }
    }
    return () => {
      if (aiTimerRef.current) window.clearTimeout(aiTimerRef.current);
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      diceTimersRef.current.forEach((id) => window.clearTimeout(id));
    };
  }, []);

  const handleStartNew = (config: NewGameConfig) => {
    if (aiTimerRef.current) window.clearTimeout(aiTimerRef.current);
    aiTimerRef.current = null;
    aiRunningRef.current = false;
    const fresh = createInitialState(config);
    startPlayerTurn(fresh);
    setOnlineSession(null);
    onlineManager.leaveRoom();
    setActiveUserId(config.userId);
    saveGameState(fresh, config.userId);
    setState(fresh);
    setBattle(null);
    setModal(null);
    setDrawerMode(null);
    setViewingZoneId('z_dawn');
    setViewMode('zone');
    setScreen('game');
    setCutscene({
      title: 'บทนำ — คำบัญชาจากเมืองหลวง Aetherion',
      slides: OPENING_CUTSCENE,
      fame: getPlayerScore(fresh.players[0]),
      onFinish: () => {
        setCutscene(null);
        setModal({ type: 'sailor_intro', step: 0 });
      },
    });
  };

  const handleStartOnline = (initialState: GameState, session: OnlineSessionInfo) => {
    if (aiTimerRef.current) window.clearTimeout(aiTimerRef.current);
    aiTimerRef.current = null;
    aiRunningRef.current = false;
    setOnlineSession(session);
    setActiveUserId(undefined);
    setState(initialState);
    setBattle(null);
    setModal(null);
    setDrawerMode(null);
    setViewingZoneId(NODE_MAP[initialState.players[session.localSlotIndex]?.nodeId ?? 'zd_pier_start']?.zoneId ?? 'z_dawn');
    setViewMode('zone');
    setScreen('game');
    sfx.playFanfare();
    if (initialState.round === 1 && initialState.logs.length <= 4) {
      setCutscene({
        title: 'บทนำ — คำบัญชาจากเมืองหลวง Aetherion',
        slides: OPENING_CUTSCENE,
        fame: getPlayerScore(initialState.players[session.localSlotIndex] ?? initialState.players[0]),
        onFinish: () => {
          setCutscene(null);
          setModal({ type: 'sailor_intro', step: 0 });
        },
      });
    } else {
      showMapToast(
        `🌐 กลับเข้าสู่เกม Online ห้อง ${formatRoomCode(session.roomCode)}! (${session.role === 'host' ? 'Host' : `P${session.localSlotIndex + 1}`})`,
        'gold',
        3200
      );
    }
  };

  const handleContinue = async (userId: string) => {
    setOnlineSession(null);
    onlineManager.leaveRoom();
    if (aiTimerRef.current) window.clearTimeout(aiTimerRef.current);
    aiTimerRef.current = null;
    aiRunningRef.current = false;
    // Always pull the latest Cloud Save from Supabase first so iPad <-> PC stay in sync!
    const cloudSave = await sbFetchSaveGame(userId);
    let loaded: GameState | null = null;
    if (cloudSave && typeof cloudSave === 'object') {
      loaded = cloudSave as GameState;
      try {
        localStorage.setItem(`greedbound_save_v1_${userId.toLowerCase()}`, JSON.stringify(loaded));
      } catch {
        // ignore storage errors
      }
    } else {
      loaded = loadGameState(userId);
    }
    if (!loaded) return;
    // Sanitize nodeIds in case save was from an older map layout
    loaded.players.forEach((p) => {
      if (!NODE_MAP[p.nodeId]) p.nodeId = 'port_dawn';
      if (!NODE_MAP[p.lastCityId]) p.lastCityId = 'port_dawn';
      if (!p.lastChurchId || !NODE_MAP[p.lastChurchId]) p.lastChurchId = 'ch_dawn';
      if (typeof p.defeatedCooldown !== 'number') p.defeatedCooldown = 0;
      if (typeof p.baseMaxHp !== 'number') p.baseMaxHp = Math.min(p.maxHp, 100);
      if (typeof p.churchHpUpgrades !== 'number') p.churchHpUpgrades = 0;
      syncPlayerMaxHp(loaded, p, false);
    });
    if (loaded.demonKing?.seals.every((s) => s.revealed)) {
      loaded.demonKing.lastRevealedAlert = undefined;
    }
    setActiveUserId(userId);
    setState(loaded);
    setBattle(loaded.activeBattle ?? null);
    setModal(null);
    setDrawerMode(null);
    setViewingZoneId(NODE_MAP[loaded.players[0].nodeId]?.zoneId ?? 'z_dawn');
    setViewMode('zone');
    setScreen('game');
  };

  const activeCityModalId = modal?.type === 'city' ? modal.cityId : '';
  useEffect(() => {
    if (screen !== 'game') {
      sfx.setBgmMode('none');
    } else if (battle) {
      const isBoss = battle.mode === 'boss' || battle.mode === 'demon_king' || battle.mode === 'meteor';
      sfx.setBgmMode(isBoss ? 'boss' : 'battle');
    } else {
      const cityZoneId = activeCityModalId ? NODE_MAP[activeCityModalId]?.zoneId : undefined;
      sfx.setBgmZone(cityZoneId ?? viewingZoneId);
      sfx.setBgmMode('explore');
    }
  }, [screen, battle?.mode, viewingZoneId, activeCityModalId]);

  const toggleMute = () => {
    const next = !muted;
    sfx.setMuted(next);
    setMuted(next);
  };

  const toggleBgm = () => {
    const next = !bgmMuted;
    sfx.setBgmMuted(next);
    setBgmMuted(next);
  };

  // Auto-resume human player's paused 3-turn monster battle as soon as their turn returns!
  useEffect(() => {
    if (screen !== 'game' || !state || state.winner || battle || modal) return;
    const activeP = getCurrentPlayer(state);
    if (!activeP.isHuman || state.phase !== 'PRE_MOVE' || !activeP.engagedBattle) return;
    if (onlineSession && activeP.id !== onlineSession.localPlayerId) return;
    const eb = activeP.engagedBattle;
    const timer = window.setTimeout(() => {
      sfx.playAlert();
      focusNodeZone(eb.nodeId, false);
      logEvent(
        state,
        `⚔️ วนกลับมาเทิร์นคุณ! สู้ต่อกับ ${eb.monsterIcon} ${eb.monsterName} (HP เหลือ ${eb.monsterHp}/${eb.monsterMaxHp})!`,
        'event'
      );
      const b = createBattle({
        mode: 'pve',
        player: activeP,
        maxTurns: 3,
        aiDifficulty: state.aiDifficulty ?? 'normal',
        resumePlayerSnapshot: eb.playerSnapshot,
        resumeEnemySnapshot: eb.enemySnapshot,
        enemyConfig: {
          id: eb.monsterId,
          name: eb.monsterName,
          icon: eb.monsterIcon,
          tier: eb.monsterTier,
          hp: eb.monsterHp,
          maxHp: eb.monsterMaxHp,
          deck: eb.monsterDeck,
          gold: eb.monsterGold,
          maxCardsPerTurn: eb.maxCardsPerTurn,
        },
      });
      state.phase = 'BATTLE';
      state.activeBattle = b;
      setModal(null);
      setDrawerMode(null);
      setBattle(b);
      rerender(state);
    }, 320);
    return () => window.clearTimeout(timer);
  }, [screen, state, battle, modal, tick]);

  // Auto-resume paused 3-turn PvP duel when it becomes the opponent's (or initiator's) next turn!
  useEffect(() => {
    if (screen !== 'game' || !state || state.winner || battle || modal) return;
    const activeP = getCurrentPlayer(state);
    if (!activeP.isHuman || state.phase !== 'PRE_MOVE' || !activeP.engagedPvp) return;
    if (onlineSession && activeP.id !== onlineSession.localPlayerId) return;
    const ep = activeP.engagedPvp;
    const opp = state.players.find((p) => p.id === ep.opponentId);
    if (!opp || opp.nodeId !== activeP.nodeId || (opp.defeatedCooldown ?? 0) > 0) {
      activeP.engagedPvp = null;
      return;
    }
    const timer = window.setTimeout(() => {
      sfx.playAlert();
      focusNodeZone(activeP.nodeId, false);
      logEvent(
        state,
        `⚔️ วนมาเทิร์นของ ${activeP.name}! สู้ต่อศึกดวล PvP กับ ${opp.name} (${activeP.hp} HP vs ${opp.hp} HP)!`,
        'event'
      );
      const b = createBattle({
        mode: 'pvp',
        player: activeP,
        maxTurns: 3,
        aiDifficulty: state.aiDifficulty ?? 'normal',
        resumePlayerSnapshot: ep.fighters?.[activeP.id],
        resumeEnemySnapshot: ep.fighters?.[opp.id],
        enemyConfig: {
          id: opp.id,
          name: opp.name,
          avatar: opp.avatar,
          hp: opp.hp,
          maxHp: opp.maxHp,
          deck: opp.battleDeck,
          playerId: opp.id,
          isHuman: opp.isHuman,
        },
      });
      state.phase = 'BATTLE';
      state.activeBattle = b;
      setModal(null);
      setDrawerMode(null);
      setBattle(b);
      rerender(state);
    }, 350);
    return () => window.clearTimeout(timer);
  }, [screen, state, battle, modal, onlineSession, tick]);

  // Auto-open Church Recovery modal when it is a defeated human player's turn (1-4 turn cooldown)
  useEffect(() => {
    if (screen !== 'game' || !state || state.winner || battle || modal) return;
    const activeP = getCurrentPlayer(state);
    if (!activeP.isHuman || state.phase !== 'PRE_MOVE' || (activeP.defeatedCooldown ?? 0) <= 0) return;
    if (onlineSession && activeP.id !== onlineSession.localPlayerId) return;
    const timer = window.setTimeout(() => {
      focusNodeZone(activeP.nodeId, false);
      setModal({ type: 'church_recovery', playerId: activeP.id });
    }, 260);
    return () => window.clearTimeout(timer);
  }, [screen, state, battle, modal, tick]);

  // Show global Seal Discovered alert right AFTER the discoverer's turn finishes (never mid-turn!)
  const latestSealAlert = state?.demonKing?.lastRevealedAlert;
  const currentTurnKey = state ? `${state.round}-${state.currentPlayerIndex}` : '';
  useEffect(() => {
    if (screen !== 'game' || !state || !latestSealAlert || battle || modal) return;
    if (latestSealAlert.seq === lastSealAlertSeqRef.current) return;
    if (latestSealAlert.turnKey && latestSealAlert.turnKey === currentTurnKey) return;
    if (state.phase !== 'PRE_MOVE') return;
    lastSealAlertSeqRef.current = latestSealAlert.seq;
    const alertCopy = { ...latestSealAlert };
    if (state.demonKing) {
      state.demonKing.lastRevealedAlert = undefined;
      saveGameState(state, activeUserId);
    }
    sfx.playFanfare();
    setSealAlert(alertCopy);
  }, [screen, state, battle, modal, latestSealAlert?.seq, currentTurnKey, tick]);

  // Live Online Multiplayer state sync & disconnect handling
  useEffect(() => {
    if (!onlineSession || screen !== 'game') return;
    const offSync = onlineManager.onStateSync((incomingState) => {
      const prevActiveId = state ? getCurrentPlayer(state)?.id : null;
      const nextActive = getCurrentPlayer(incomingState);
      setState(incomingState);
      // Sync live Online PvP Battle! If the battle involves this local player, open BattleModal immediately!
      const incBattle = incomingState.activeBattle ?? null;
      const battleInvolvesMe = Boolean(
        incBattle &&
          (incBattle.player.id === onlineSession.localPlayerId ||
            incBattle.enemyPlayerId === onlineSession.localPlayerId)
      );
      if (battleInvolvesMe && incBattle) {
        setModal(null);
        setDrawerMode(null);
        setBattle(incBattle);
      } else {
        setBattle(null);
      }
      if (nextActive) {
        focusNodeZone(nextActive.nodeId, false);
        if (!battleInvolvesMe && nextActive.id === onlineSession.localPlayerId && prevActiveId !== onlineSession.localPlayerId) {
          sfx.playFanfare();
          showMapToast('✨ ถึงเทิร์นของคุณแล้ว! กดทอยลูกเต๋าได้เลย!', 'gold', 3200);
        }
      }
      setTick((t) => t + 1);
    });
    const offDisc = onlineManager.onPeerDisconnect((playerId, name) => {
      if (onlineSession.role === 'host' && state) {
        const dcPlayer = state.players.find((p) => p.id === playerId);
        if (dcPlayer && dcPlayer.isHuman) {
          dcPlayer.isHuman = false;
          if (state.introPendingIds) {
            state.introPendingIds = state.introPendingIds.filter((id) => id !== playerId);
          }
          logEvent(state, `⚠️ [Online] ${name} หลุดการเชื่อมต่อ — ระบบให้ AI ควบคุมแทนชั่วคราว!`, 'warn');
          showMapToast(`⚠️ ${name} หลุดการเชื่อมต่อ (AI ควบคุมแทนชั่วคราว)`, 'warn', 3200);
          rerender(state);
        }
      } else if (onlineSession.role === 'guest' && playerId === 'p1') {
        showMapToast('⚠️ ขาดการเชื่อมต่อจาก Host — กลับหน้า Online Lobby เพื่อกดกลับเข้าห้องได้!', 'warn', 4500);
      }
    });
    const offReconn = onlineManager.onPeerReconnect((playerId, name) => {
      if (onlineSession.role === 'host' && state) {
        const rcPlayer = state.players.find((p) => p.id === playerId);
        if (rcPlayer) {
          rcPlayer.isHuman = true;
          logEvent(state, `🔄 [Online] ${name} กลับเข้าสู่ห้องและควบคุมตัวละครต่อแล้ว!`, 'gold');
          showMapToast(`🔄 ${name} กลับเข้าห้องแล้ว!`, 'gold', 3000);
          rerender(state);
        }
      }
    });
    return () => {
      offSync();
      offDisc();
      offReconn();
    };
  }, [onlineSession, screen, state]);

  // When Online intro gate transitions from waiting -> all ready, show the Turn Order Randomization Alert on EVERY player's device!
  useEffect(() => {
    const nowWaiting = Boolean(screen === 'game' && state && state.introPendingIds && state.introPendingIds.length > 0);
    if (prevWaitingIntroRef.current && !nowWaiting && screen === 'game' && state && state.round === 1 && !battle) {
      sfx.playFanfare();
      setModal({ type: 'turn_order' });
    }
    prevWaitingIntroRef.current = nowWaiting;
  }, [screen, state, state?.introPendingIds?.length, battle, tick]);

  // Self-healing AI watchdog: if it's an AI turn (e.g. after continuing a save or HMR) and no AI turn is running, resume automatically!
  useEffect(() => {
    if (screen !== 'game' || !state || state.winner || battle || modal || sealAlert || cutscene) return;
    if (state.introPendingIds && state.introPendingIds.length > 0) return;
    if (onlineSession && onlineSession.role !== 'host') return;
    const activeP = getCurrentPlayer(state);
    if (activeP.isHuman) return;
    if (aiRunningRef.current || aiTimerRef.current !== null) return;
    const kick = window.setTimeout(() => {
      if (
        !aiRunningRef.current &&
        aiTimerRef.current === null &&
        state &&
        !state.winner &&
        !(state.introPendingIds && state.introPendingIds.length > 0) &&
        !getCurrentPlayer(state).isHuman
      ) {
        scheduleNextAi(state);
      }
    }, 380);
    return () => window.clearTimeout(kick);
  }, [screen, state, battle, modal, sealAlert, cutscene, onlineSession, tick]);

  if (screen === 'title' || !state) {
    return <TitleScreen onStartNew={handleStartNew} onContinue={handleContinue} onStartOnline={handleStartOnline} />;
  }

  const cur = getCurrentPlayer(state);
  const isLocalHumanTurn = onlineSession ? cur.isHuman && cur.id === onlineSession.localPlayerId : cur.isHuman;
  const human = onlineSession
    ? (state.players.find((p) => p.id === onlineSession.localPlayerId) ?? state.players[0])
    : (cur.isHuman ? cur : (state.players.find((p) => p.isHuman) ?? state.players[0]));
  const humanCount = state.players.filter((p) => p.isHuman).length;

  const scheduleNextAi = (st: GameState) => {
    if (st.winner) return;
    if (st.introPendingIds && st.introPendingIds.length > 0) return;
    if (onlineSession && onlineSession.role !== 'host') return;
    const active = getCurrentPlayer(st);
    if (!active.isHuman) {
      if (aiTimerRef.current) window.clearTimeout(aiTimerRef.current);
      aiRunningRef.current = true;
      aiTimerRef.current = window.setTimeout(() => {
        aiTimerRef.current = null;
        runAiTurn(st, {
          getStepDelayMs: () => (fastAiRef.current ? 240 : 480),
          onAiTurnStart: (ai) => {
            focusNodeZone(ai.nodeId, false);
            setAiTurnBanner(bi(`🎯 เทิร์นของ ${ai.name.split(' ')[0]}...`, `🎯 ${ai.name.split(' ')[0]}'s Turn...`));
            showMapToast(`🎯 ${bi('ถึงเทิร์นของ', 'Now playing:')} ${ai.name}`, 'cyan', 1600);
            rerender(st);
          },
          onAiDiceRolled: (ai, _dice, total, usedDouble) => {
            sfx.playDiceRoll();
            const shortName = ai.name.split(' ')[0];
            setAiTurnBanner(
              usedDouble
                ? `🎲 ${shortName} Double Dice → ${total} ${bi('ก้าว!', 'steps!')}`
                : `🎲 ${shortName} ${bi('ทอยได้', 'rolled')} ${total} ${bi('ก้าว!', 'steps!')}`
            );
            rerender(st);
          },
          onAiStep: (ai, nodeId, stepsLeft) => {
            sfx.playStep();
            focusNodeZone(nodeId, false);
            const shortName = ai.name.split(' ')[0];
            setAiTurnBanner(
              stepsLeft > 0
                ? `👣 ${shortName} ${bi(`กำลังเดิน (เหลือ ${stepsLeft} ก้าว)`, `walking (${stepsLeft} left)`)}`
                : `📍 ${shortName} → ${NODE_MAP[nodeId]?.name ?? ''}`
            );
            rerender(st);
          },
          onAiActionSummary: (_ai, text) => {
            setAiTurnBanner(text);
            showMapToast(text, 'gold', 1500);
            rerender(st);
          },
          onIncomingSpellToHuman: (spellId, caster, _human, resume) => {
            sfx.playAlert();
            setModal({ type: 'reactive_spell', spellId, caster, onResume: resume });
            rerender(st);
          },
          onAiDone: () => {
            aiRunningRef.current = false;
            setAiTurnBanner('');
            const evRes = !st.winner ? advanceTurn(st) : null;
            rerender(st);
            const nextP = getCurrentPlayer(st);
            if (!st.winner && nextP.isHuman) {
              focusNodeZone(nextP.nodeId, false);
            }
            if (!st.winner && evRes && evRes.endedEvent) {
              sfx.playFanfare();
              setModal({ type: 'server_event_result', summary: evRes.endedEvent });
            } else if (!st.winner && evRes && evRes.triggeredEvent) {
              sfx.playAlert();
              setModal({
                type: 'round_alert',
                round: st.round,
                shopRestocked: false,
                miniEventCityId: null,
                serverEventName: evRes.triggeredEvent.name,
                serverEventIcon: evRes.triggeredEvent.icon,
                serverEventDesc: evRes.triggeredEvent.desc,
                serverEventNodeId: evRes.triggeredEvent.locationNode,
                serverEventRewardId: evRes.triggeredEvent.activeRewardCardId,
                isAuction: evRes.triggeredEvent.id === 'auction',
              });
            } else if (!st.winner && nextP.isHuman) {
              if (!onlineSession && st.players.filter((p) => p.isHuman).length > 1) {
                sfx.playClick();
                setModal({ type: 'hotseat_handoff', playerId: nextP.id });
              } else {
                showMapToast(
                  bi('✨ ถึงเทิร์นของคุณ! ใช้การ์ด Magic/Dice หรือกดทอยลูกเต๋า', '✨ Your Turn! Play a Magic/Dice card or Roll Dice'),
                  'gold',
                  2400
                );
              }
            }
            scheduleNextAi(st);
          },
        });
      }, fastAiRef.current ? 360 : 780);
    }
  };

  const finishHumanTurn = () => {
    setModal(null);
    setDrawerMode(null);
    setDockMenuOpen(false);
    if (state.winner) {
      clearSavedGame(activeUserId);
      rerender();
      return;
    }
    const prevId = getCurrentPlayer(state).id;
    const evRes = advanceTurn(state);
    const nextP = getCurrentPlayer(state);
    if (!state.winner && nextP.isHuman) {
      focusNodeZone(nextP.nodeId, false);
    }
    if (!state.winner && evRes.endedEvent) {
      sfx.playFanfare();
      setModal({ type: 'server_event_result', summary: evRes.endedEvent });
    } else if (!state.winner && evRes.triggeredEvent) {
      sfx.playAlert();
      setModal({
        type: 'round_alert',
        round: state.round,
        shopRestocked: false,
        miniEventCityId: null,
        serverEventName: evRes.triggeredEvent.name,
        serverEventIcon: evRes.triggeredEvent.icon,
        serverEventDesc: evRes.triggeredEvent.desc,
        serverEventNodeId: evRes.triggeredEvent.locationNode,
        serverEventRewardId: evRes.triggeredEvent.activeRewardCardId,
        isAuction: evRes.triggeredEvent.id === 'auction',
      });
    } else if (!onlineSession && !state.winner && nextP.isHuman && humanCount > 1 && nextP.id !== prevId) {
      sfx.playClick();
      setModal({ type: 'hotseat_handoff', playerId: nextP.id });
    }
    rerender();
    scheduleNextAi(state);
  };

  const beginBattle = (opts: {
    mode: 'pve' | 'pvp' | 'boss' | 'meteor' | 'demon_king';
    enemyConfig: {
      id: string;
      name: string;
      avatar?: string;
      icon?: string;
      hp: number;
      maxHp?: number;
      deck: string[];
      gold?: number;
      playerId?: string;
      tier?: 1 | 2 | 3 | 4;
      startAura?: number;
      maxAuraCap?: number;
      maxCardsPerTurn?: number;
    };
    maxTurns?: number;
    interveningOwnerId?: string;
  }) => {
    setModal(null);
    state.phase = 'BATTLE';
    const diff = state.aiDifficulty ?? 'normal';
    const oppPlayer = opts.enemyConfig.playerId
      ? state.players.find((p) => p.id === opts.enemyConfig.playerId)
      : undefined;
    const enemyIsHuman = Boolean(opts.mode === 'pvp' && oppPlayer?.isHuman);
    const enemyCfg =
      opts.mode === 'pvp'
        ? {
            ...opts.enemyConfig,
            isHuman: enemyIsHuman,
            startAura: enemyIsHuman ? 3 : diff === 'easy' ? 2 : diff === 'hard' ? 4 : 3,
            maxAuraCap: enemyIsHuman ? 6 : diff === 'easy' ? 3 : diff === 'hard' ? 5 : 4,
            maxCardsPerTurn: enemyIsHuman ? 99 : diff === 'easy' ? 2 : diff === 'hard' ? 4 : 3,
          }
        : opts.enemyConfig;
    const b = createBattle({
      mode: opts.mode,
      player: human,
      enemyConfig: enemyCfg,
      maxTurns: opts.maxTurns ?? 3,
      aiDifficulty: diff,
    });
    if (opts.interveningOwnerId) {
      b.interveningOwnerId = opts.interveningOwnerId;
    }
    state.activeBattle = b;
    setBattle(b);
    rerender();
  };

  const continueNodeEncounter = (nodeId: string) => {
    const node = NODE_MAP[nodeId];

    if (state.activeServerEvent?.id === 'meteor_rush' && nodeId === state.activeServerEvent.locationNode) {
      sfx.playAlert();
      setModal({ type: 'boss_raid_briefing', kind: 'meteor_rush' });
      rerender();
      return;
    }

    if (state.activeServerEvent?.id === 'world_boss' && nodeId === state.activeServerEvent.locationNode) {
      sfx.playAlert();
      setModal({ type: 'boss_raid_briefing', kind: 'world_boss' });
      rerender();
      return;
    }

    if (nodeId === 'zd_pier_start') {
      const pierQuestDone =
        human.completedQuests.includes('sq_dawn_pier') || human.activeQuests.includes('sq_dawn_pier');
      if (!pierQuestDone) {
        sfx.playHeal(false);
        logEvent(state, `⚓ คุณพบ [กัปตัน Barnaby] ที่ท่าเรือ Dawn Pier!`, 'gold');
        setModal({ type: 'secret_npc', questId: 'sq_dawn_pier' });
        rerender();
        return;
      }
      human.hp = Math.min(human.maxHp, human.hp + 20);
      sfx.playHeal(false);
      logEvent(state, `⚓ กัปตัน Barnaby ต้อนรับคุณที่ท่าเรือ Dawn Pier — พักรับลมทะเลฟื้น +20 HP!`, 'info');
      showMapToast('⚓ ท่าเรือ Dawn Pier: พักรับลมทะเลกับกัปตัน Barnaby (+20 HP)', 'cyan', 2600);
      finishHumanTurn();
      return;
    }

    if (node.kind === 'city') {
      state.phase = 'CITY_ACTION';
      setModal({ type: 'city', cityId: nodeId });
      rerender();
    } else if (node.kind === 'road' || node.kind === 'border') {
      if (node.id === 'zd_pier_start') {
        human.hp = Math.min(human.maxHp, human.hp + 10);
        logEvent(state, `⚓ พักรับลมทะเลที่ท่าเรือ Dawn Pier (+10 HP)`, 'info');
        finishHumanTurn();
        return;
      }
      if (node.kind === 'road') {
        // Check if this road tile currently has a spawned '?' NPC Marker!
        const markIdx = (state.roadNpcMarkers ?? []).findIndex((m) => m.nodeId === nodeId);
        if (markIdx >= 0 && state.roadNpcMarkers) {
          const marker = state.roadNpcMarkers[markIdx];
          state.roadNpcMarkers.splice(markIdx, 1);
          if (marker.kind === 'secret_npc') {
            const sq = rollSecretNpcQuest(human);
            if (sq) {
              sfx.playHeal(false);
              logEvent(state, `❓ [จุดปริศนา ?] คุณพบ NPC ลึกลับ ${sq.npcIcon} ${sq.npcName} บนทางเดิน!`, 'gold');
              setModal({ type: 'secret_npc', questId: sq.id });
              rerender();
              return;
            }
          }
          if (marker.kind === 'peddler') {
            const valueCards = CARDS.filter((c) => c.kind === 'value');
            const otherPool = CARDS.filter((c) => (c.kind === 'battle' && (c.rarity === 'rare' || c.rarity === 'epic')) || c.kind === 'spell' || c.kind === 'dice');
            const pickVal = valueCards[Math.floor(Math.random() * valueCards.length)];
            const pickA = otherPool[Math.floor(Math.random() * otherPool.length)];
            const pickB = otherPool[Math.floor(Math.random() * otherPool.length)];
            const stock = [pickVal, pickA, pickB].map((c) => ({
              cardId: c.id,
              price: Math.max(45, Math.round(c.price * 0.88)),
              sold: false,
            }));
            const fameTier = getFameRankLabel(getPlayerScore(human)).tier;
            const rumors = PEDDLER_RUMORS[fameTier];
            const rumor = rumors[Math.floor(Math.random() * rumors.length)];
            sfx.playCoin();
            logEvent(state, `❓ [จุดปริศนา ?] คุณพบ [พ่อค้าเร่พเนจร] ที่ซุ่มรออยู่บนทางเดิน!`, 'gold');
            setModal({ type: 'wandering_peddler', stock, rumor });
            rerender();
            return;
          }
          if (marker.kind === 'special_event') {
            const kinds: ('arena_summon' | 'blessing' | 'trickster' | 'blacksmith' | 'alchemist')[] = [
              'arena_summon',
              'blessing',
              'trickster',
              'blacksmith',
              'alchemist',
            ];
            const pickKind = kinds[Math.floor(Math.random() * kinds.length)];
            sfx.playAlert();
            logEvent(state, `❓ [จุดปริศนา ?] คุณพบ NPC อีเวนต์พิเศษบนทางเดิน!`, 'gold');
            setModal({ type: 'npc_special_event', kind: pickKind });
            rerender();
            return;
          }
          // Default / 'roaming_city_npc': Roaming City NPC
          const roamingIds = Object.keys(CITY_NPCS).filter((cid) => cid !== 'aetherion');
          const localCityId = ZONE_MAP[node.zoneId]?.cityId;
          const pickCityId =
            localCityId && localCityId !== 'aetherion' && Math.random() < 0.55
              ? localCityId
              : roamingIds[Math.floor(Math.random() * roamingIds.length)];
          const salePool = CARDS.filter((c) => (c.kind === 'battle' && (c.rarity === 'rare' || c.rarity === 'epic')) || c.kind === 'spell' || c.kind === 'dice');
          const pickCard = salePool[Math.floor(Math.random() * salePool.length)];
          const npcInfo = CITY_NPCS[pickCityId];
          sfx.playHeal(false);
          logEvent(state, `❓ [จุดปริศนา ?] คุณพบ ${npcInfo.emoji} ${npcInfo.name} ระหว่างทาง!`, 'gold');
          setModal({
            type: 'roaming_city_npc',
            cityId: pickCityId,
            offerCardId: pickCard.id,
            offerPrice: Math.max(45, Math.round(pickCard.price * 0.85)),
          });
          rerender();
          return;
        }
        const encounterRoll = Math.random();
        // 50% Monster encounter
        if (encounterRoll < 0.50) {
          const m = getMonsterForZone(node.zoneId, state.round, state.aiDifficulty ?? 'normal', state.gameMode ?? 'quick');
          logEvent(state, `⚔️ ซุ่มโจมตีกลางทาง! คุณพบ ${m.icon} ${m.name} [${m.tierLabel}] ที่ ${node.name}!`, 'warn');
          beginBattle({ mode: 'pve', enemyConfig: m });
          return;
        }
        // 5% Wandering Peddler NPC (0.50 .. 0.55)
        if (encounterRoll < 0.55) {
          const valueCards = CARDS.filter((c) => c.kind === 'value');
          const otherPool = CARDS.filter((c) => (c.kind === 'battle' && (c.rarity === 'rare' || c.rarity === 'epic')) || c.kind === 'spell' || c.kind === 'dice');
          const pickVal = valueCards[Math.floor(Math.random() * valueCards.length)];
          const pickA = otherPool[Math.floor(Math.random() * otherPool.length)];
          const pickB = otherPool[Math.floor(Math.random() * otherPool.length)];
          const stock = [pickVal, pickA, pickB].map((c) => ({
            cardId: c.id,
            price: Math.max(45, Math.round(c.price * 0.9)),
            sold: false,
          }));
          const fameTier = getFameRankLabel(getPlayerScore(human)).tier;
          const rumors = PEDDLER_RUMORS[fameTier];
          const rumor = rumors[Math.floor(Math.random() * rumors.length)];
          sfx.playCoin();
          logEvent(state, `🛒 คุณบังเอิญพบ [พ่อค้าเร่พเนจร] กลางทาง!`, 'gold');
          setModal({ type: 'wandering_peddler', stock, rumor });
          rerender();
          return;
        }
        // 4% Secret Quest NPC (0.55 .. 0.59) — raised so players hunt Secret NPCs for quests!
        if (encounterRoll < 0.59) {
          const sq = rollSecretNpcQuest(human);
          if (sq) {
            sfx.playHeal(false);
            logEvent(state, `✨ คุณบังเอิญพบ NPC ลึกลับ ${sq.npcIcon} ${sq.npcName} ระหว่างทาง!`, 'gold');
            setModal({ type: 'secret_npc', questId: sq.id });
            rerender();
            return;
          }
        }
        // 6% Interactive NPC Special Event (0.59 .. 0.65)
        if (encounterRoll < 0.65) {
          const kinds: ('arena_summon' | 'blessing' | 'trickster' | 'blacksmith' | 'alchemist')[] = [
            'arena_summon',
            'blessing',
            'trickster',
            'blacksmith',
            'alchemist',
          ];
          const pickKind = kinds[Math.floor(Math.random() * kinds.length)];
          sfx.playAlert();
          logEvent(state, `🎭 คุณพบ NPC อีเวนต์พิเศษระหว่างทาง!`, 'gold');
          setModal({ type: 'npc_special_event', kind: pickKind });
          rerender();
          return;
        }
        // 10% Roaming City NPC (0.65 .. 0.75) — main source for City Quests, Gifts, Buffs & Flash-Sales!
        if (encounterRoll < 0.75) {
          const roamingIds = Object.keys(CITY_NPCS).filter((cid) => cid !== 'aetherion');
          const localCityId = ZONE_MAP[node.zoneId]?.cityId;
          const pickCityId =
            localCityId && localCityId !== 'aetherion' && Math.random() < 0.5
              ? localCityId
              : roamingIds[Math.floor(Math.random() * roamingIds.length)];
          const salePool = CARDS.filter(
            (c) => (c.kind === 'battle' && (c.rarity === 'common' || c.rarity === 'rare' || c.rarity === 'epic')) || c.kind === 'spell' || c.kind === 'dice'
          );
          const pickCard = salePool[Math.floor(Math.random() * salePool.length)];
          const npcInfo = CITY_NPCS[pickCityId];
          sfx.playHeal(false);
          logEvent(state, `🧭 คุณบังเอิญพบ ${npcInfo.emoji} ${npcInfo.name} ออกมานอกเมืองระหว่างทาง!`, 'gold');
          setModal({
            type: 'roaming_city_npc',
            cityId: pickCityId,
            offerCardId: pickCard.id,
            offerPrice: Math.max(45, Math.round(pickCard.price * 0.85)),
          });
          rerender();
          return;
        }
      }
      const lanternBonus = playerHasEquippedPassive(human, 'U07') ? 25 : 0;
      const roadGold = 15 + lanternBonus;
      human.gold += roadGold;
      logEvent(
        state,
        `🛤️ หยุดพักที่ ${node.name} (ช่องปลอดภัย +${roadGold} G${lanternBonus > 0 ? " จาก Wayfarer's Lantern" : ''})`,
        'info'
      );
      finishHumanTurn();
    } else if (node.kind === 'church') {
      human.lastChurchId = nodeId;
      sfx.playHeal(false);
      logEvent(state, `⛪ ${human.name} เดินทางมาถึง ${node.name} — บันทึกจุดเกิด (Checkpoint) เรียบร้อย!`, 'gold');
      setModal({ type: 'church', churchId: nodeId });
      rerender();
    } else if (node.kind === 'warp' && node.warpTarget) {
      setModal({ type: 'warp_gate', nodeId, targetId: node.warpTarget });
      rerender();
    } else if (node.kind === 'monster') {
      const m = getMonsterForZone(node.zoneId, state.round, state.aiDifficulty ?? 'normal', state.gameMode ?? 'quick');
      beginBattle({ mode: 'pve', enemyConfig: m });
    } else if (node.kind === 'treasure') {
      sfx.playCoin();
      const gold = 90 + Math.floor(Math.random() * 80);
      human.gold += gold;
      logEvent(state, `💰 คุณเปิดหีบสมบัติที่ ${node.name} ได้รับ +${gold} G!`, 'gold');
      finishHumanTurn();
    } else if (node.kind === 'mystery') {
      const mRoll = Math.random();
      // 30% chance to trigger an interactive NPC Special Event at Mystery landmarks!
      if (mRoll < 0.30) {
        const kinds: ('arena_summon' | 'blessing' | 'trickster' | 'blacksmith' | 'alchemist')[] = [
          'arena_summon',
          'blessing',
          'trickster',
          'blacksmith',
          'alchemist',
        ];
        const pickKind = kinds[Math.floor(Math.random() * kinds.length)];
        sfx.playAlert();
        logEvent(state, `🎭 อีเวนต์พิเศษจาก NPC เกิดขึ้นที่ ${node.name}!`, 'gold');
        setModal({ type: 'npc_special_event', kind: pickKind });
        rerender();
        return;
      }
      // 25% chance to meet a Roaming City NPC (non-King) at Mystery landmarks!
      if (mRoll < 0.55) {
        const roamingIds = Object.keys(CITY_NPCS).filter((cid) => cid !== 'aetherion');
        const pickCityId = roamingIds[Math.floor(Math.random() * roamingIds.length)];
        const salePool = CARDS.filter((c) => (c.kind === 'battle' && (c.rarity === 'rare' || c.rarity === 'epic')) || c.kind === 'spell' || c.kind === 'dice');
        const pickCard = salePool[Math.floor(Math.random() * salePool.length)];
        const npcInfo = CITY_NPCS[pickCityId];
        sfx.playHeal(false);
        logEvent(state, `🧭 คุณพบ ${npcInfo.emoji} ${npcInfo.name} กำลังสำรวจอยู่ที่ ${node.name}!`, 'gold');
        setModal({
          type: 'roaming_city_npc',
          cityId: pickCityId,
          offerCardId: pickCard.id,
          offerPrice: Math.max(45, Math.round(pickCard.price * 0.85)),
        });
        rerender();
        return;
      }
      const ev = MYSTERY_EVENTS[Math.floor(Math.random() * MYSTERY_EVENTS.length)];
      awardFame(state, human, 25, `เหตุการณ์ลึกลับ ${ev.title}`);
      if (ev.type === 'heal') human.hp = Math.min(human.maxHp, human.hp + (ev.amount ?? 30));
      else if (ev.type === 'gold') { sfx.playCoin(); human.gold += ev.amount ?? 120; }
      else if (ev.type === 'trap') { human.hp = Math.max(10, human.hp - (ev.dmg ?? 15)); human.gold += ev.gold ?? 60; }
      else if (ev.type === 'free_spell') {
        const pool = CARDS.filter((c) => c.kind === 'spell' && c.rarity !== 'epic');
        grantCardToPlayer(state, human, pool[Math.floor(Math.random() * pool.length)].id, true);
      } else if (ev.type === 'free_dice') {
        const pool = CARDS.filter((c) => c.kind === 'dice');
        grantCardToPlayer(state, human, pool[Math.floor(Math.random() * pool.length)].id, true);
      } else if (ev.type === 'free_rare') {
        const pool = CARDS.filter((c) => c.kind === 'battle' && c.rarity === 'rare');
        grantCardToPlayer(state, human, pool[Math.floor(Math.random() * pool.length)].id, true);
      }
      logEvent(state, `❓ [${ev.title}] ${ev.desc}`, 'gold');
      if (state.demonKing && Math.random() < 0.55) {
        const revealed = revealNextDemonSeal(state);
        if (revealed) {
          logEvent(state, `🔍 [เบาะแสราชบัลลังก์!] พบจารึกโบราณเปิดเผยผนึก [${revealed.title}]: ${revealed.desc}`, 'event');
        }
      }
      finishHumanTurn();
    } else {
      logEvent(state, `🔥 ลาน Event Arena ตอนนี้ยังเงียบสงบ (รอ Server Event เกิด)`, 'info');
      finishHumanTurn();
    }
  };

  const resolveHumanArrival = (nodeId: string) => {
    const node = NODE_MAP[nodeId];
    const isEclipse = state.activeServerEvent?.id === 'eclipse';
    const engagedRival = state.players.find((p) => p.id !== human.id && p.nodeId === nodeId && p.engagedBattle);
    if (engagedRival) {
      sfx.playAlert();
      setModal({ type: 'battle_intervene', rival: engagedRival, fromMidStep: false });
      rerender();
      return;
    }
    const othersHere = state.players.filter((p) => p.id !== human.id && p.nodeId === nodeId && p.buffs.safeBubble === 0);
    if (othersHere.length > 0 && (node.kind !== 'city' || isEclipse)) {
      setModal({ type: 'pvp_prompt', opponent: othersHere[0], onSkip: () => continueNodeEncounter(nodeId) });
      rerender();
      return;
    }
    continueNodeEncounter(nodeId);
  };

  const startAutoWalkPath = (stepClicks: string[], stopOnArrive = true) => {
    cancelAutoWalk();
    if (!state || state.winner || stepClicks.length === 0) return;
    const queue = stepClicks.slice();
    const walkNext = () => {
      if (!state || state.winner || state.phase !== 'STEP_MOVE' || !getCurrentPlayer(state).isHuman) {
        autoWalkTimerRef.current = null;
        return;
      }
      const nextClick = queue.shift();
      if (!nextClick) {
        autoWalkTimerRef.current = null;
        return;
      }
      const snap = { nodeId: human.nodeId, prevStepNodeId: state.prevStepNodeId };
      if (!stepPlayerOneTile(state, human, nextClick)) {
        autoWalkTimerRef.current = null;
        rerender();
        return;
      }
      stepHistoryRef.current.push(snap);
      sfx.playStep();
      const landedId = human.nodeId;
      focusNodeZone(landedId, true);

      if (checkCollectorVictory(state, human)) {
        autoWalkTimerRef.current = null;
        sfx.playFanfare();
        clearSavedGame(activeUserId);
        rerender();
        return;
      }

      // If passing through a tile where another player is locked in combat, pause auto-walk and offer Intervention!
      const engagedMid = state.players.find((p) => p.id !== human.id && p.nodeId === landedId && p.engagedBattle);
      if (engagedMid && state.stepsLeft > 0) {
        autoWalkTimerRef.current = null;
        sfx.playAlert();
        setModal({ type: 'battle_intervene', rival: engagedMid, fromMidStep: true });
        rerender();
        return;
      }

      if (state.stepsLeft <= 0 || (queue.length === 0 && stopOnArrive)) {
        autoWalkTimerRef.current = null;
        state.stepsLeft = 0;
        state.validNextSteps = [];
        movePlayerToNode(state, human, landedId);
        if (state.winner) {
          sfx.playFanfare();
          clearSavedGame(activeUserId);
          rerender();
          return;
        }
        resolveHumanArrival(landedId);
        return;
      }

      rerender();
      autoWalkTimerRef.current = window.setTimeout(walkNext, 410);
    };
    walkNext();
  };

  const handleNodeClick = (nodeId: string) => {
    if (state.winner) return;
    if (cur.isHuman && state.phase === 'STEP_MOVE') {
      if (state.validNextSteps.includes(nodeId)) {
        cancelAutoWalk();
        setDrawerMode(null);
        const snap = { nodeId: human.nodeId, prevStepNodeId: state.prevStepNodeId };
        if (!stepPlayerOneTile(state, human, nodeId)) return;
        stepHistoryRef.current.push(snap);
        sfx.playStep();
        const landedId = human.nodeId;
        focusNodeZone(landedId, true);

        if (checkCollectorVictory(state, human)) {
          sfx.playFanfare();
          clearSavedGame(activeUserId);
          rerender();
          return;
        }

        if (state.stepsLeft <= 0) {
          movePlayerToNode(state, human, landedId);
          if (state.winner) {
            sfx.playFanfare();
            clearSavedGame(activeUserId);
            rerender();
            return;
          }
          resolveHumanArrival(landedId);
        } else {
          const engagedMid = state.players.find((p) => p.id !== human.id && p.nodeId === landedId && p.engagedBattle);
          if (engagedMid) {
            sfx.playAlert();
            setModal({ type: 'battle_intervene', rival: engagedMid, fromMidStep: true });
          }
          rerender();
        }
        return;
      }

      // Click any further reachable node (2..stepsLeft) -> smooth step-by-step Auto-Walk!
      const reachMap = getReachablePaths(human.nodeId, state.stepsLeft, state.prevStepNodeId);
      const targetReach = reachMap[nodeId];
      if (targetReach && targetReach.stepClicks.length > 0) {
        setDrawerMode(null);
        startAutoWalkPath(targetReach.stepClicks, true);
        return;
      }
    }

    // Any other click opens the Node Inspector Dialog!
    sfx.playClick();
    setModal({ type: 'inspect_node', nodeId });
  };

  const handlePlayerClick = (playerId: string) => {
    sfx.playClick();
    setModal({ type: 'inspect_player', playerId });
  };

  const handleRollDice = () => {
    if (!cur.isHuman || state.winner || diceAnim) return;
    if (state.phase === 'CITY_ACTION') {
      finishHumanTurn();
      return;
    }
    if (state.phase === 'PRE_MOVE') {
      sfx.playDiceRoll();
      setDrawerMode(null);
      const bonusBefore = human.buffs.diceBonus;
      const res = rollDiceForPlayer(state, human);
      logEvent(state, `🎲 คุณทอยลูกเต๋าได้ ${res.total} ก้าว! (เดินทีละก้าว)`, 'info');
      focusNodeZone(human.nodeId, false);
      playDiceRollAnimation(res, {
        bonus: bonusBefore,
        onDone: () => {
          stepHistoryRef.current = [];
          state.phase = 'STEP_MOVE';
          showMapToast(`👣 ได้ ${res.total} ก้าว! คลิกช่องเรืองแสงเพื่อเดินทีละก้าว`, 'cyan', 2200);
          rerender();
        },
      });
    }
  };

  const handleUseDiceCard = (idx: number) => {
    if (state.phase !== 'PRE_MOVE' || state.diceCardUsedThisTurn || state.spellUsedThisTurn || diceAnim) return;
    const cardId = human.dicePocket[idx];
    const card = getCard(cardId);
    human.dicePocket.splice(idx, 1);
    state.diceCardUsedThisTurn = true;
    state.spellUsedThisTurn = true;
    setDrawerMode(null);
    sfx.playDiceRoll();

    const bonusBefore = human.buffs.diceBonus;
    let res: { dice: number[]; total: number };
    if (card.doubleDice) {
      res = rollDiceForPlayer(state, human, { doubleDice: true });
      logEvent(state, `🎲 คุณใช้การ์ด [Double Dice] ทอยได้ (${res.dice[0]} + ${res.dice[1]}) = ${res.total} ก้าว!`, 'gold');
    } else {
      res = rollDiceForPlayer(state, human, { steps: card.steps });
      logEvent(state, `🎴 คุณใช้การ์ด [${card.name}] ได้แต้มเดิน ${res.total} ก้าว!`, 'gold');
    }
    focusNodeZone(human.nodeId, false);
    playDiceRollAnimation(res, {
      bonus: bonusBefore,
      label: card.doubleDice ? '🎴 Double Dice!' : `🎴 ${card.name}`,
      onDone: () => {
        stepHistoryRef.current = [];
        state.phase = 'STEP_MOVE';
        showMapToast(`👣 ได้ ${res.total} ก้าว! คลิกช่องเรืองแสงเพื่อเดิน`, 'gold', 2200);
        rerender();
      },
    });
  };

  const handleUseSpell = (idx: number) => {
    if (state.spellUsedThisTurn || state.diceCardUsedThisTurn) return;
    const cardId = human.spellPocket[idx];
    const card = getCard(cardId);
    if (!card || card.spellType === 'defense') return;

    if (cardId === 'S01') {
      sfx.playMagic();
      human.spellPocket.splice(idx, 1);
      human.buffs.diceBonus += 3;
      state.spellUsedThisTurn = true;
      state.diceCardUsedThisTurn = true;
      setDrawerMode(null);
      logEvent(state, `🥾 [Buff] คุณใช้ [Swift Boots] เพิ่มแต้มเดิน +3 ก้าวในเทิร์นนี้!`, 'gold');
      rerender();
    } else if (cardId === 'S02') {
      sfx.playShield();
      human.spellPocket.splice(idx, 1);
      human.buffs.battleShield += 25;
      human.buffs.battleWard += 15;
      state.spellUsedThisTurn = true;
      state.diceCardUsedThisTurn = true;
      setDrawerMode(null);
      logEvent(state, `🛡️ [Buff] คุณใช้ [Iron Blessing] ศึกถัดไปเริ่มพร้อม +25 Shield & +15 Barrier!`, 'gold');
      rerender();
    } else if (cardId === 'S12') {
      sfx.playMagic();
      human.spellPocket.splice(idx, 1);
      human.buffs.battleBonusAura += 2;
      human.hp = Math.min(human.maxHp, human.hp + 20);
      state.spellUsedThisTurn = true;
      state.diceCardUsedThisTurn = true;
      setDrawerMode(null);
      logEvent(state, `⚡ [Buff] คุณใช้ [Battle Haste] ฟื้น +20 HP และศึกถัดไปเริ่มพร้อม +2 Aura!`, 'gold');
      rerender();
    } else if (cardId === 'S16') {
      sfx.playFanfare();
      human.spellPocket.splice(idx, 1);
      state.players.forEach((pl) => {
        movePlayerToNode(state, pl, 'n_arena');
        if (pl.hp < Math.round(pl.maxHp * 0.7)) {
          pl.hp = Math.round(pl.maxHp * 0.7);
        }
      });
      human.gold += 120;
      state.spellUsedThisTurn = true;
      state.diceCardUsedThisTurn = true;
      setDrawerMode(null);
      focusNodeZone('n_arena', true);
      logEvent(state, `🏟️ [Global Event] คุณร่าย [Arena Summon Scroll] ดึงผู้เล่นทุกคนมารวมตัวที่ Event Arena (+120 G) — เปิดทัวร์นาเมนต์แพ้คัดออก!`, 'event');
      const seeded = state.players.map((p) => p.id).sort(() => Math.random() - 0.5);
      const matches =
        seeded.length <= 2
          ? [{ id: 'final', roundLabel: '🏆 รอบชิงชนะเลิศ (GRAND FINAL)', p1Id: seeded[0] ?? null, p2Id: seeded[1] ?? null, winnerId: null }]
          : seeded.length === 3
          ? [
              { id: 'sf1', roundLabel: '⚔️ รอบรองชนะเลิศ (SEMI-FINAL)', p1Id: seeded[0], p2Id: seeded[1], winnerId: null },
              { id: 'final', roundLabel: '🏆 รอบชิงชนะเลิศ (GRAND FINAL)', p1Id: null, p2Id: seeded[2], winnerId: null },
            ]
          : [
              { id: 'sf1', roundLabel: '⚔️ รอบรองชนะเลิศ คู่ที่ 1', p1Id: seeded[0], p2Id: seeded[1], winnerId: null },
              { id: 'sf2', roundLabel: '⚔️ รอบรองชนะเลิศ คู่ที่ 2', p1Id: seeded[2], p2Id: seeded[3], winnerId: null },
              { id: 'final', roundLabel: '🏆 รอบชิงชนะเลิศ (GRAND FINAL)', p1Id: null, p2Id: null, winnerId: null },
            ];
      setArenaTournament({ fromScroll: true, matches, currentMatchIdx: 0 });
      setModal({ type: 'arena_lobby', fromScroll: true });
      rerender();
    } else {
      setDrawerMode(null);
      setModal({ type: 'spell_target', spellIdx: idx, cardId });
    }
  };

  const handleConcludeBattle = () => {
    if (!battle) return;
    state.activeBattle = null;
    human.hp = Math.max(1, battle.player.hp);
    human.gold += battle.player.goldEarned;

    if (battle.mode === 'demon_king' && state.demonKing) {
      const dealt = Math.max(0, battle.enemyStartHp - battle.enemy.hp);
      state.demonKing.bossHp = Math.max(0, state.demonKing.bossHp - dealt);
      state.demonKing.damageMap[human.id] = (state.demonKing.damageMap[human.id] || 0) + dealt;
      logEvent(
        state,
        `👹 คุณปะทะราชาปีศาจ Malakor ทำดาเมจได้ ${dealt} DMG! (HP ราชาปีศาจคงเหลือ ${state.demonKing.bossHp}/${state.demonKing.bossMaxHp})`,
        'event'
      );
      if (state.demonKing.bossHp <= 0) {
        sfx.playFanfare();
        if (activeUserId) {
          recordUserStat(activeUserId, { winsDelta: 1, demonKingKillsDelta: 1, fameCandidate: human.fame });
        }
        checkCollectorVictory(state, human);
        clearSavedGame(activeUserId);
        setBattle(null);
        rerender();
        return;
      }
      const playerDefeated = battle.winner === 'enemy';
      if (playerDefeated) {
        sendPlayerToChurch(state, human, `พ่ายแพ้ต่อราชาปีศาจ Malakor (ดาเมจ ${dealt} DMG ยังคงอยู่)`);
      }
      const dkStandings = state.players
        .map((p) => ({ id: p.id, name: p.name, avatar: p.avatar, dmg: state.demonKing?.damageMap[p.id] || 0 }))
        .sort((a, b) => b.dmg - a.dmg);
      setBattle(null);
      setModal({
        type: 'boss_raid_result',
        kind: 'demon_king',
        bossName: DEMON_KING_BOSS.name,
        bossIcon: '👹',
        dmgDealt: dealt,
        bossHp: state.demonKing.bossHp,
        bossMaxHp: state.demonKing.bossMaxHp,
        defeated: false,
        playerDefeated,
        standings: dkStandings,
      });
      rerender();
      return;
    }

    if (activeArenaDuel && arenaTournament) {
      const duel = activeArenaDuel;
      setActiveArenaDuel(null);
      setBattle(null);

      const fighterA = state.players.find((p) => p.id === duel.fighterAId)!;
      const fighterB = state.players.find((p) => p.id === duel.fighterBId)!;
      const fighterAWon = battle.winner === 'player';
      const winner = fighterAWon ? fighterA : fighterB;
      const loser = fighterAWon ? fighterB : fighterA;

      winner.stats.battlesWon += 1;
      winner.stats.pvpWon += 1;
      winner.hp = Math.max(Math.round(winner.maxHp * 0.65), fighterAWon ? battle.player.hp : battle.enemy.hp);
      sendPlayerToChurch(state, loser, 'พ่ายแพ้ในศึก Grand Arena Tournament');

      const nextMatches = arenaTournament.matches.map((m) => ({ ...m }));
      nextMatches[duel.matchIdx].winnerId = winner.id;
      const isFinalMatch = duel.matchIdx === nextMatches.length - 1;

      if (!isFinalMatch) {
        const finalM = nextMatches[nextMatches.length - 1];
        if (!finalM.p1Id) finalM.p1Id = winner.id;
        else if (!finalM.p2Id) finalM.p2Id = winner.id;
        sfx.playFanfare();
        logEvent(state, `🏟️ [Arena Tournament] ${winner.name} เอาชนะ ${loser.name} ผ่านเข้าสู่รอบชิงชนะเลิศ! (${loser.name} ตกรอบ)`, 'gold');
        setArenaTournament({
          ...arenaTournament,
          matches: nextMatches,
          currentMatchIdx: duel.matchIdx + 1,
        });
        setModal({ type: 'arena_lobby', fromScroll: duel.fromScroll });
        rerender();
        return;
      }

      // GRAND FINAL CONCLUDED — CROWN THE #1 CHAMPION!
      sfx.playFanfare();
      const champGold = 300;
      const champFame = 120;
      winner.gold += champGold;
      awardFame(state, winner, champFame, `คว้าแชมป์อันดับ 1 Grand Arena Tournament!`);
      state.players.forEach((pl) => {
        if (pl.id !== winner.id) {
          pl.gold += 40;
        }
      });

      let rewardCardId: string | undefined;
      if (state.cardRemaining['L08'] > 0 && Math.random() < 0.35) {
        rewardCardId = 'L08';
      } else {
        const arenaPool = ['E07', 'E08', 'R34', 'R35', 'R24', 'R28', 'E01', 'E03'].filter(
          (cid) => (state.cardRemaining[cid] ?? 1) > 0
        );
        rewardCardId = arenaPool.length > 0 ? arenaPool[Math.floor(Math.random() * arenaPool.length)] : 'R35';
      }
      if (rewardCardId) {
        grantCardToPlayer(state, winner, rewardCardId, true);
      }
      if (activeUserId && winner.id === state.players[0].id) {
        recordUserStat(activeUserId, { battlesWonDelta: 1, fameCandidate: winner.fame });
      }
      logEvent(
        state,
        `🏆 [GRAND ARENA CHAMPION #1] ${winner.name} ชนะรอบชิงเหนือ ${loser.name}! รับรางวัลใหญ่ +${champGold} G, 🌟 +${champFame} Fame${rewardCardId ? ` และการ์ด [${getCard(rewardCardId).name}]` : ''}!`,
        'gold'
      );
      setArenaTournament(null);
      setModal({
        type: 'arena_result',
        won: winner.isHuman,
        championName: winner.name,
        championAvatar: winner.avatar,
        opponentName: loser.name,
        opponentAvatar: loser.avatar,
        gold: winner.isHuman ? champGold : 40,
        fame: winner.isHuman ? champFame : 0,
        cardId: winner.isHuman ? rewardCardId : undefined,
        fromScroll: duel.fromScroll,
      });
      rerender();
      return;
    }

    if (battle.mode === 'boss') {
      const ev = state.activeServerEvent;
      const dmgDealt = Math.max(0, battle.enemyStartHp - battle.enemy.hp);
      let bossHpLeft = Math.max(0, battle.enemy.hp);
      let standings: { id: string; name: string; avatar: string; dmg: number }[] = [];
      let endedSummary: ServerEventSummary | null = null;

      if (ev?.id === 'world_boss') {
        ev.bossHp = bossHpLeft;
        ev.damageMap[human.id] = (ev.damageMap[human.id] || 0) + dmgDealt;
        standings = state.players
          .map((p) => ({ id: p.id, name: p.name, avatar: p.avatar, dmg: ev.damageMap[p.id] || 0 }))
          .sort((a, b) => b.dmg - a.dmg);
        logEvent(state, `🐉 คุณโจมตี Crimson Wyrm ทำดาเมจรวม ${dmgDealt} หน่วย! (HP บอสเหลือ ${ev.bossHp})`, 'event');
        if (ev.bossHp <= 0) {
          sfx.playFanfare();
          endedSummary = resolveServerEventEnd(state);
        }
      }
      const playerDefeated = battle.winner === 'enemy';
      if (playerDefeated) {
        sendPlayerToChurch(state, human, 'พ่ายแพ้ต่อบอสโลก Crimson Wyrm');
      }
      setBattle(null);
      setModal({
        type: 'boss_raid_result',
        kind: 'world_boss',
        bossName: WORLD_BOSS.name,
        bossIcon: '🐉',
        dmgDealt,
        bossHp: bossHpLeft,
        bossMaxHp: WORLD_BOSS.maxHp,
        defeated: bossHpLeft <= 0,
        playerDefeated,
        standings,
        winnerName: endedSummary?.winnerName,
        winnerAvatar: endedSummary?.winnerAvatar,
        rewardCardId: endedSummary?.rewardCardId,
      });
      rerender();
      return;
    }

    if (battle.winner === 'pvp_timeout') {
      if (battle.enemyPlayerId) {
        const opp = state.players.find((p) => p.id === battle.enemyPlayerId);
        if (opp) {
          opp.hp = Math.max(1, battle.enemy.hp);
          const nextRound = (human.engagedPvp?.roundsElapsed ?? 0) + 1;
          const fighters = {
            [human.id]: snapshotFighter(battle.player),
            [opp.id]: snapshotFighter(battle.enemy),
          };
          human.engagedPvp = { opponentId: opp.id, nodeId: human.nodeId, roundsElapsed: nextRound, fighters };
          opp.engagedPvp = { opponentId: human.id, nodeId: opp.nodeId, roundsElapsed: nextRound, fighters };
        }
      }
      logEvent(
        state,
        `⏳ ครบ ${battle.maxTurns} เทิร์น! พักศึกดวล PvP ระหว่าง ${human.name} (${battle.player.hp} HP) กับ ${battle.enemy.name} (${battle.enemy.hp} HP) — จำการ์ดบนมือไว้สู้ต่อในเทิร์นคู่ต่อสู้!`,
        'warn'
      );
      showMapToast(`⏳ ครบ ${battle.maxTurns} เทิร์น PvP — จำการ์ดล่าสุดไว้สู้ต่อเทิร์นถัดไป!`, 'warn', 2800);
      setBattle(null);
      finishHumanTurn();
      return;
    }

    if (battle.winner === 'pve_pause') {
      human.engagedBattle = {
        nodeId: human.nodeId,
        monsterId: battle.enemy.id,
        monsterName: battle.enemy.name,
        monsterIcon: battle.enemy.avatar,
        monsterTier: battle.enemyTier ?? 1,
        monsterHp: Math.max(1, battle.enemy.hp),
        monsterMaxHp: battle.enemy.maxHp,
        monsterGold: battle.rewardGold,
        monsterDeck: battle.enemyDeckIds && battle.enemyDeckIds.length > 0 ? [...battle.enemyDeckIds] : ['C01', 'C05', 'C07', 'C11'],
        maxCardsPerTurn: battle.enemyMaxCardsPerTurn,
        roundsElapsed: (human.engagedBattle?.roundsElapsed ?? 0) + 1,
        playerSnapshot: snapshotFighter(battle.player),
        enemySnapshot: snapshotFighter(battle.enemy),
      };
      if (battle.interveningOwnerId) {
        const owner = state.players.find((p) => p.id === battle.interveningOwnerId);
        if (owner?.engagedBattle) {
          owner.engagedBattle.monsterHp = Math.max(1, battle.enemy.hp);
        }
      }
      logEvent(
        state,
        `⏳ ครบ ${battle.maxTurns} เทิร์น! พักศึกกับ ${battle.enemy.avatar} ${battle.enemy.name} ชั่วคราว (HP เหลือ ${battle.enemy.hp}/${battle.enemy.maxHp}) — จะสู้ต่อเมื่อวนกลับมาเทิร์นคุณ!`,
        'warn'
      );
      showMapToast(
        `⏳ พักศึกกับ ${battle.enemy.name} (${battle.enemy.hp}/${battle.enemy.maxHp} HP) — สู้ต่อเทิร์นหน้า!`,
        'warn',
        3200
      );
      setBattle(null);
      finishHumanTurn();
      return;
    }

    if (battle.winner === 'player') {
      human.engagedBattle = null;
      if (battle.interveningOwnerId) {
        const owner = state.players.find((p) => p.id === battle.interveningOwnerId);
        if (owner?.engagedBattle) {
          owner.engagedBattle = null;
          logEvent(state, `⚡ คุณชิงปิดฉาก ${battle.enemy.name} ตัดหน้า ${owner.name} สำเร็จ!`, 'gold');
        }
      }
      human.stats.battlesWon += 1;
      if (activeUserId) {
        recordUserStat(activeUserId, { battlesWonDelta: 1, fameCandidate: human.fame });
      }
      if (state.activeServerEvent?.id === 'eclipse') {
        state.activeServerEvent.huntPoints[human.id] = (state.activeServerEvent.huntPoints[human.id] || 0) + 1;
      }
      if (battle.mode === 'meteor' && state.activeServerEvent?.id === 'meteor_rush') {
        const rewardId = state.activeServerEvent.activeRewardCardId;
        const enemyName = battle.enemy.name;
        if (grantCardToPlayer(state, human, rewardId, true)) {
          awardFame(state, human, 160, 'ปราบผู้พิทักษ์ดาวตก Server Event');
          logEvent(state, `☄️ คุณปราบผู้พิทักษ์ดาวตกและคว้า Legend [${getCard(rewardId).name}]!`, 'gold');
          state.activeServerEvent = null;
          checkCollectorVictory(state, human);
          setBattle(null);
          if (state.winner) {
            finishHumanTurn();
          } else {
            setModal({
              type: 'battle_reward',
              title: '☄️ ปราบผู้พิทักษ์ดาวตกสำเร็จ!',
              subtitle: `คุณเอาชนะ ${enemyName} และได้รับรางวัล Legend Card ระดับตำนาน!`,
              gold: battle.rewardGold,
              cardId: rewardId,
            });
            human.gold += battle.rewardGold;
            rerender();
          }
          return;
        }
      } else if (battle.mode === 'pvp' && battle.enemyPlayerId) {
        human.engagedPvp = null;
        human.stats.pvpWon += 1;
        awardFame(state, human, 60, `ชนะดวล PvP กับ ${battle.enemy.name}`);
        const loser = state.players.find((p) => p.id === battle.enemyPlayerId)!;
        loser.engagedPvp = null;
        sendPlayerToChurch(state, loser, `พ่ายแพ้ดวล PvP ให้ ${human.name}`);
        loser.buffs.safeBubble = 2;
        setBattle(null);
        setModal({ type: 'pvp_plunder', loser });
        rerender();
        return;
      } else {
        human.stats.monstersKilled += 1;
        human.gold += battle.rewardGold;
        let droppedCardId: string | undefined;
        let dropText = '';
        if (battle.enemy.id === 'arena_champ') {
          awardFame(state, human, 85, 'ชนะการประลอง Grand Arena Event');
          const champRewardId =
            state.cardRemaining['L08'] > 0 && Math.random() < 0.55
              ? 'L08'
              : state.cardRemaining['E07'] > 0
              ? 'E07'
              : 'R35';
          const drop = getCard(champRewardId);
          grantCardToPlayer(state, human, drop.id, true);
          droppedCardId = drop.id;
          dropText = ` และคว้ารางวัลแชมป์ลานประลอง [${drop.name}]!`;
        } else {
          // Killing monsters grants strictly 1–10 Fame based on tier!
          const tier = battle.enemyTier ?? 1;
          const monsterFame =
            tier === 1
              ? 1 + Math.floor(Math.random() * 3) // 1..3
              : tier === 2
              ? 4 + Math.floor(Math.random() * 3) // 4..6
              : 7 + Math.floor(Math.random() * 4); // 7..10
          awardFame(state, human, monsterFame, `ปราบ ${battle.enemy.name}`);
          if (Math.random() < 0.65) {
            const r = Math.random();
            const dropRarity = r < 0.06 ? 'epic' : r < 0.38 ? 'rare' : 'common';
            let pool = CARDS.filter((c) => c.kind === 'battle' && c.rarity === dropRarity && state.cardRemaining[c.id] > 0);
            if (pool.length === 0) {
              pool = CARDS.filter((c) => c.kind === 'battle' && (c.rarity === 'common' || c.rarity === 'rare'));
            }
            const drop = pool[Math.floor(Math.random() * pool.length)];
            grantCardToPlayer(state, human, drop.id, true);
            droppedCardId = drop.id;
            dropText = ` และดรอปการ์ด [${drop.name}]!`;
          }
        }
        logEvent(state, `⚔️ คุณชนะ ${battle.enemy.name}! ได้รับ +${battle.rewardGold} G${dropText}`, 'gold');
        const enemyName = battle.enemy.name;
        const goldWon = battle.rewardGold;
        setBattle(null);
        setModal({
          type: 'battle_reward',
          title: `🏆 ชนะการต่อสู้กับ ${enemyName}!`,
          subtitle: droppedCardId ? `ได้รับการ์ดใหม่เข้าสู่สมุด Binder แล้ว!` : `ได้รับเงินรางวัลจากการต่อสู้`,
          gold: goldWon,
          cardId: droppedCardId,
        });
        rerender();
        return;
      }
    } else {
      human.engagedBattle = null;
      human.engagedPvp = null;
      const lost = Math.round(human.gold * 0.2);
      human.gold -= lost;
      if (battle.isHotseatPvp && battle.enemyPlayerId) {
        const victor = state.players.find((p) => p.id === battle.enemyPlayerId);
        if (victor) {
          victor.engagedPvp = null;
          victor.hp = Math.max(1, battle.enemy.hp);
          victor.gold += lost + battle.enemy.goldEarned;
          victor.stats.battlesWon += 1;
          victor.stats.pvpWon += 1;
          awardFame(state, victor, 60, `ชนะดวล PvP กับ ${human.name}`);
          logEvent(state, `🏆 [Hotseat PvP] ${victor.name} เอาชนะ ${human.name} คว้า +${lost} G และ 🌟 +60 Fame!`, 'gold');
          showMapToast(`🏆 ${victor.name} ชนะการดวล PvP! (+${lost} G · 🌟 +60 Fame)`, 'gold', 3000);
        }
        sendPlayerToChurch(state, human, `พ่ายแพ้ดวล PvP (เสีย ${lost} G)`);
      } else {
        sendPlayerToChurch(state, human, `พ่ายแพ้ให้ ${battle.enemy.name} (เสีย ${lost} G)`);
      }
      focusNodeZone(human.nodeId, false);
    }

    setBattle(null);
    finishHumanTurn();
  };

  const waitingForIntro = Boolean(state.introPendingIds && state.introPendingIds.length > 0);
  const introWaitingNames = waitingForIntro
    ? (state.introPendingIds ?? [])
        .map((id) => state.players.find((p) => p.id === id)?.name)
        .filter(Boolean)
        .join(', ')
    : '';
  const isHumanPreMove = isLocalHumanTurn && state.phase === 'PRE_MOVE' && !state.winner && !waitingForIntro;
  const fieldCardUsed = state.spellUsedThisTurn || state.diceCardUsedThisTurn;
  const isHumanStepping = isLocalHumanTurn && state.phase === 'STEP_MOVE' && !state.winner;
  const isHumanCityPhase = isLocalHumanTurn && state.phase === 'CITY_ACTION' && !state.winner;
  const inCity = NODE_MAP[human.nodeId].kind === 'city';
  const ranked = state.players.slice().sort((a, b) => countSpecialCards(b) - countSpecialCards(a) || getPlayerScore(b) - getPlayerScore(a));

  return (
    <div id="app">
      {/* TOP HUD */}
      <header className="top-hud">
        <div className="brand">
          <JnzLogo variant="compact" size={38} />
          <div>
            <div className="brand-title">JNZ: JOURNEY NEXUS ZENITH</div>
            <div className="brand-sub">Board &amp; Battle Card RPG</div>
          </div>
        </div>

        <div className="hud-pills">
          <div className="pill" style={{ borderColor: 'rgba(245, 158, 11, 0.5)', color: '#fef08a' }}>
            {bi(`รอบที่ ${state.round} · 👹 โค่นราชาปีศาจ`, `Round ${state.round} · 👹 Slay Demon King`)}
          </div>
          {onlineSession && (
            <div className="pill" style={{ borderColor: '#38bdf8', color: '#7dd3fc', fontWeight: 800 }}>
              🟢 ONLINE · {formatRoomCode(onlineSession.roomCode)} ({onlineSession.role === 'host' ? 'HOST' : `P${onlineSession.localSlotIndex + 1}`})
            </div>
          )}
        </div>

        <div className="top-actions">
          <LanguageSwitcher />
          <button className="btn btn-sm btn-ghost btn-icon-flex" onClick={toggleBgm} title={bi('เปิด/ปิดเพลงประกอบ BGM', 'Toggle BGM')}>
            {bgmMuted ? '🔇 BGM' : '🎵 BGM'}
          </button>
          <button className="btn btn-sm btn-ghost btn-icon-flex" onClick={toggleMute} title={bi('เปิด/ปิดเสียงทั้งหมด', 'Mute All Audio')}>
            <img src={muted ? UI_ICONS.audioOff : UI_ICONS.audioOn} alt="audio" width={16} height={16} />
          </button>
          <button
            type="button"
            className="btn btn-sm btn-ghost btn-icon-flex mobile-sidebar-toggle"
            onClick={() => {
              sfx.playClick();
              setSidebarDrawerOpen((v) => !v);
            }}
            title={bi('เปิด/ปิด Log และผนึก', 'Toggle Log & Seals')}
          >
            {sidebarDrawerOpen ? '✕' : '📜'} {bi('Log/ผนึก', 'Log')}
          </button>
          <button className="btn btn-sm btn-ghost btn-icon-flex" onClick={() => setModal({ type: 'help' })}>
            <img src={UI_ICONS.info} alt="info" width={15} height={15} /> {t('hudRules')}
          </button>
          <button
            className="btn btn-sm btn-ghost btn-icon-flex"
            onClick={() => {
              if (onlineSession) {
                if (state.winner) clearLastOnlineSession();
                onlineManager.leaveRoom();
                setOnlineSession(null);
              } else {
                saveGameState(state, activeUserId);
                if (activeUserId) sbFlushSaveGame(activeUserId, state);
              }
              setScreen('title');
            }}
          >
            <img src={UI_ICONS.home} alt="home" width={15} height={15} /> {t('hudHome')}
          </button>
        </div>
      </header>

      {/* MAIN LAYOUT */}
      <main className="main-layout">
        <section className="board-stage">
          {zoneBanner && <div className="zone-entry-banner">{zoneBanner}</div>}

          {/* ALTERNATING TURN ORDER STRIP */}
          <div className="dokapon-turn-strip" title={bi('ลำดับการเล่นสลับเทิร์นทีละคน', 'Alternating Turn Order')}>
            {state.players.map((pl, idx) => {
              const isActive = idx === state.currentPlayerIndex;
              const ph = getHeroByAvatarOrId(pl.avatar);
              const shortN = pl.isHuman ? pl.name : pl.name.split(' ')[0];
              return (
                <button
                  key={pl.id}
                  type="button"
                  className={`dokapon-turn-chip ${isActive ? 'active' : ''}`}
                  style={{
                    borderColor: isActive ? ph.color : 'rgba(148,163,184,0.3)',
                    boxShadow: isActive ? `0 0 14px ${ph.color}99` : undefined,
                  }}
                  onClick={() => {
                    sfx.playClick();
                    focusNodeZone(pl.nodeId, false);
                  }}
                >
                  {isActive && <span className="dokapon-turn-arrow" style={{ color: ph.color }}>▶</span>}
                  <img
                    src={getHeroPoseSprite(pl.avatar, isActive && state.stepsLeft > 0 ? 'walk' : 'idle')}
                    alt={pl.name}
                    className="dokapon-turn-avatar"
                    style={{ filter: `drop-shadow(0 0 4px ${ph.color})` }}
                  />
                  <span style={{ color: isActive ? '#fff' : '#94a3b8' }}>
                    {(pl.engagedBattle ||
                      pl.engagedPvp ||
                      (state.activeBattle &&
                        !state.activeBattle.winner &&
                        (state.activeBattle.player.id === pl.id || state.activeBattle.enemyPlayerId === pl.id)))
                      ? '⚔️ '
                      : ''}
                    {shortN}
                  </span>
                </button>
              );
            })}
            <button
              type="button"
              className={`dokapon-speed-btn ${fastAi ? 'fast' : ''}`}
              onClick={() => {
                sfx.playClick();
                const next = !fastAi;
                fastAiRef.current = next;
                setFastAi(next);
              }}
              title={bi('ปรับความเร็วเทิร์น AI (ปกติ / เร็ว x2)', 'Toggle AI Turn Speed (1x / 2x)')}
            >
              {fastAi ? '⏩ 2x' : '▶ 1x'}
            </button>
          </div>

          {/* Contextual Timed Notification Toast Box (shows only briefly when relevant) */}
          {mapToast && !zoneBanner && (
            <div key={mapToast.seq} className={`map-toast-box toast-${mapToast.tone ?? 'cyan'}`}>
              {mapToast.text}
            </div>
          )}

          {/* LINE Let's Get Rich style 3D Dice Roll Overlay */}
          {diceAnim && (
            <DiceRollOverlay
              dice={diceAnim.dice}
              total={diceAnim.total}
              bonus={diceAnim.bonus}
              label={diceAnim.label}
              rolling={diceAnim.rolling}
            />
          )}

          {(() => {
            const reachablePaths =
              cur.isHuman && state.phase === 'STEP_MOVE' && state.stepsLeft > 0
                ? getReachablePaths(cur.nodeId, state.stepsLeft, state.prevStepNodeId)
                : {};

            return (
              <BoardMap
                state={state}
                viewMode={viewMode}
                viewingZoneId={viewingZoneId}
                reachablePaths={reachablePaths}
                showReachableGuide={showReachableGuide}
                localPlayerId={human.id}
                onChangeViewMode={(m) => { sfx.playClick(); setViewMode(m); }}
                onSelectZone={(zId) => { sfx.playClick(); setViewingZoneId(zId); }}
                onWorldZoneClick={(zId) => { sfx.playClick(); setModal({ type: 'inspect_zone', zoneId: zId }); }}
                onNodeClick={handleNodeClick}
                onPlayerClick={handlePlayerClick}
              />
            );
          })()}

          {/* BOTTOM-OF-MAP ACTION DOCK: LINE Let's Get Rich ROLL DICE / Remaining Steps / Active AI Turn */}
          {!state.winner && (
            <div className="map-bottom-dock">
              {waitingForIntro && (
                <div className="map-dock-row">
                  <div className="map-ai-turn-hud" style={{ borderColor: '#f59e0b', boxShadow: '0 0 18px rgba(245,158,11,0.35)' }}>
                    <span style={{ fontSize: 22 }}>📜</span>
                    <div style={{ fontSize: 13, fontWeight: 700, color: '#fef08a' }}>
                      {bi(
                        `⏳ กำลังรอผู้เล่นอ่านบทนำให้จบก่อนเริ่มเทิร์นที่ 1 (${introWaitingNames || 'กำลังรอ...'})`,
                        `⏳ Waiting for all players to finish intro (${introWaitingNames || '...'})`
                      )}
                    </div>
                  </div>
                </div>
              )}

              {!waitingForIntro && !isLocalHumanTurn && (() => {
                const liveRemoteBattle =
                  state.activeBattle && !state.activeBattle.winner ? state.activeBattle : null;
                const curInBrawl = Boolean(
                  cur.engagedBattle ||
                    cur.engagedPvp ||
                    (liveRemoteBattle &&
                      (liveRemoteBattle.player.id === cur.id || liveRemoteBattle.enemyPlayerId === cur.id))
                );
                return (
                  <div className="map-dock-row">
                    <div
                      className="map-ai-turn-hud"
                      style={{
                        borderColor: curInBrawl ? '#ef4444' : getHeroByAvatarOrId(cur.avatar).color,
                        boxShadow: curInBrawl ? '0 0 18px rgba(239,68,68,0.45)' : undefined,
                      }}
                    >
                      {curInBrawl ? (
                        <div className="bottom-brawl-wrap" style={{ width: 42, height: 42, flexShrink: 0 }}>
                          <img
                            src="/assets/map_nodes/combat_brawl_1.png"
                            alt="In Battle"
                            className="bottom-brawl-img brawl-frame-1"
                          />
                          <img
                            src="/assets/map_nodes/combat_brawl_2.png"
                            alt="In Battle"
                            className="bottom-brawl-img brawl-frame-2"
                          />
                        </div>
                      ) : (
                        <img
                          src={getHeroPoseSprite(cur.avatar, state.stepsLeft > 0 ? 'walk' : 'idle')}
                          alt={cur.name}
                          style={{ width: 40, height: 40, objectFit: 'contain', filter: `drop-shadow(0 0 7px ${getHeroByAvatarOrId(cur.avatar).color})` }}
                        />
                      )}
                      <div style={{ fontSize: 13.5, fontWeight: 700, color: curInBrawl ? '#fef08a' : '#f8fafc' }}>
                        {curInBrawl && liveRemoteBattle
                          ? bi(
                              `⚔️ ${cur.name} กำลังตะลุมบอนกับ ${liveRemoteBattle.enemy.name}!`,
                              `⚔️ ${cur.name} is battling ${liveRemoteBattle.enemy.name}!`
                            )
                          : cur.isHuman
                          ? bi(`🌐 กำลังรอเทิร์นของ ${cur.name} (ผู้เล่น Online)...`, `🌐 Waiting for ${cur.name} (Online)...`)
                          : (aiTurnBanner || bi(`⏳ กำลังถึงเทิร์นของ ${cur.name}...`, `⏳ ${cur.name}'s Turn...`))}
                      </div>
                    </div>
                  </div>
                );
              })()}

              {isHumanPreMove && !diceAnim && (
                <div className="map-dock-row">
                  {inCity && (
                    <button
                      className="btn btn-city map-dock-side-btn"
                      onClick={() => { sfx.playClick(); setModal({ type: 'city', cityId: human.nodeId }); }}
                    >
                      {t('hudEnterCity')}
                    </button>
                  )}
                  <button className="lgr-roll-btn" onClick={() => { setDockMenuOpen(false); handleRollDice(); }}>
                    <span className="lgr-roll-glow" />
                    <span className="lgr-roll-icon">🎲</span>
                    <span className="lgr-roll-text">
                      <strong>{t('hudRollDice')}</strong>
                      <small>{fieldCardUsed ? t('hudRollUsed') : t('hudRollSub')}</small>
                    </span>
                  </button>
                  <div className="dock-menu-wrap">
                    {dockMenuOpen && (
                      <div className="dock-dropup-menu">
                        <button
                          type="button"
                          className="dock-dropup-item item-binder"
                          onClick={() => {
                            sfx.playClick();
                            setDockMenuOpen(false);
                            setModal({ type: 'binder' });
                          }}
                        >
                          <span>{t('hudBinder')}</span>
                          <small>{human.battleDeck.length}/20</small>
                        </button>
                        <button
                          type="button"
                          className="dock-dropup-item item-quest"
                          onClick={() => {
                            sfx.playClick();
                            setDockMenuOpen(false);
                            setModal({ type: 'quest' });
                          }}
                        >
                          <span>
                            {t('hudQuest')}
                            {(CITIES.some((c) => isQuestReady(state, human, c)) ||
                              human.activeQuests.some((id) => {
                                const sq = getSecretQuestById(id);
                                return sq ? evaluateQuestSteps(human, sq).allDone : false;
                              }))
                              ? ' 🔔'
                              : ''}
                          </span>
                          <small>{human.activeQuests.length}/2</small>
                        </button>
                        <button
                          type="button"
                          className="dock-dropup-item item-magic"
                          disabled={fieldCardUsed}
                          onClick={() => {
                            sfx.playClick();
                            setDockMenuOpen(false);
                            setDrawerMode(drawerMode === 'spell' ? null : 'spell');
                          }}
                        >
                          <span>{t('hudMagic')}</span>
                          <small>{human.spellPocket.length}/5</small>
                        </button>
                        <button
                          type="button"
                          className="dock-dropup-item item-dice"
                          disabled={fieldCardUsed}
                          onClick={() => {
                            sfx.playClick();
                            setDockMenuOpen(false);
                            setDrawerMode(drawerMode === 'dice' ? null : 'dice');
                          }}
                        >
                          <span>{t('hudDiceCard')}</span>
                          <small>{human.dicePocket.length}/5</small>
                        </button>
                      </div>
                    )}
                    <button
                      type="button"
                      className={`dock-menu-btn ${dockMenuOpen || drawerMode ? 'open' : ''}`}
                      onClick={() => {
                        sfx.playClick();
                        if (drawerMode) {
                          setDrawerMode(null);
                          setDockMenuOpen(false);
                          return;
                        }
                        setDockMenuOpen((v) => !v);
                      }}
                      title={bi('เปิดเมนู: Binder / Quest / Magic / Dice Card', 'Open Menu: Binder / Quest / Magic / Dice Card')}
                      aria-label="Action Menu"
                    >
                      <span className="dock-hamburger-bars" aria-hidden="true">
                        <span />
                        <span />
                        <span />
                      </span>
                    </button>
                  </div>
                </div>
              )}

              {isHumanStepping && state.stepsLeft > 0 && (
                <div className="map-dock-row">
                  <div className="map-steps-hud">
                    <span className="map-steps-icon">👣</span>
                    <div className="map-steps-info">
                      <div className="map-steps-title">
                        {t('hudStepsLeft', { steps: state.stepsLeft })}
                      </div>
                      <div className="map-steps-pips">
                        {Array.from({ length: Math.max(state.stepsLeft, state.lastDiceRoll ?? state.stepsLeft) }, (_, i) => (
                          <span key={i} className={`step-pip ${i < state.stepsLeft ? 'active' : 'used'}`} />
                        ))}
                      </div>
                    </div>
                  </div>
                  <button
                    className={`btn ${inCity ? 'btn-city' : 'btn-dice-card'} map-dock-side-btn`}
                    onClick={() => {
                      cancelAutoWalk();
                      sfx.playClick();
                      const stopNode = NODE_MAP[human.nodeId];
                      state.stepsLeft = 0;
                      state.validNextSteps = [];
                      if (!inCity && stopNode) {
                        logEvent(state, `🛑 คุณหยุดเดินที่ [${stopNode.name}]`, 'info');
                      }
                      movePlayerToNode(state, human, human.nodeId);
                      if (state.winner) {
                        sfx.playFanfare();
                        clearSavedGame(activeUserId);
                        rerender();
                      } else {
                        resolveHumanArrival(human.nodeId);
                      }
                    }}
                  >
                    {inCity ? t('hudStopCity') : bi('🛑 หยุดเดินตรงนี้', '🛑 Stop Here')}
                  </button>
                  <button
                    className="btn btn-sm btn-ghost map-dock-side-btn"
                    disabled={stepHistoryRef.current.length === 0}
                    onClick={() => {
                      cancelAutoWalk();
                      const last = stepHistoryRef.current.pop();
                      if (!last) return;
                      sfx.playClick();
                      undoPlayerStep(state, human, last.nodeId, last.prevStepNodeId);
                      focusNodeZone(last.nodeId, false);
                      rerender();
                    }}
                    title={bi('ย้อนกลับ 1 ก้าวเพื่อเลือกเส้นทางเดินใหม่', 'Undo 1 step to choose a different path')}
                  >
                    ↩️ {bi('Return', 'Return')}{stepHistoryRef.current.length > 0 ? ` (${stepHistoryRef.current.length})` : ''}
                  </button>
                  <button
                    className={`btn btn-sm ${showReachableGuide ? 'btn-binder' : 'btn-ghost'}`}
                    onClick={() => { sfx.playClick(); setShowReachableGuide((v) => !v); }}
                    title={bi('เปิด/ปิด Auto แนะนำจุดหมายที่เดินถึง', 'Toggle Auto Reachable Destinations Guide')}
                  >
                    🧭 {showReachableGuide ? 'Auto ON' : 'Auto OFF'}
                  </button>
                </div>
              )}

              {isHumanCityPhase && (
                <div className="map-dock-row">
                  {inCity && (
                    <button
                      className="btn btn-city map-dock-side-btn"
                      onClick={() => { sfx.playClick(); setModal({ type: 'city', cityId: human.nodeId }); }}
                    >
                      {t('hudOpenCity')}
                    </button>
                  )}
                  <button className="lgr-roll-btn lgr-end-btn" onClick={handleRollDice}>
                    <span className="lgr-roll-icon">✅</span>
                    <span className="lgr-roll-text">
                      <strong>{t('hudEndTurn')}</strong>
                      <small>END TURN</small>
                    </span>
                  </button>
                </div>
              )}
            </div>
          )}

          {/* SPELL / DICE DRAWER */}
          {drawerMode && (
            <div className="spell-drawer spell-drawer-panel">
              <div className="spell-drawer-header">
                <strong style={{ color: drawerMode === 'dice' ? '#fca5a5' : '#e9d5ff', fontSize: 13.5 }}>
                  {drawerMode === 'dice'
                    ? bi(`🎴 การ์ดลูกเต๋า (${human.dicePocket.length}/5)`, `🎴 Dice Cards (${human.dicePocket.length}/5)`)
                    : bi(`✨ การ์ดเวทแผนที่ (${human.spellPocket.length}/5)`, `✨ Field Magic (${human.spellPocket.length}/5)`)}
                </strong>
                <button
                  type="button"
                  className="btn btn-sm btn-ghost"
                  style={{ padding: '3px 10px', fontSize: 12 }}
                  onClick={() => {
                    sfx.playClick();
                    setDrawerMode(null);
                  }}
                >
                  ✕ {bi('ปิด', 'Close')}
                </button>
              </div>
              <div className="spell-drawer-cards">
              {drawerMode === 'dice' ? (
                human.dicePocket.length === 0 ? (
                  <div style={{ color: 'var(--text-dim)', padding: 6 }}>ไม่มีการ์ดลูกเต๋า (หาซื้อ 1-6 Step / Double Dice ได้ที่ร้านค้าเมือง)</div>
                ) : (
                  human.dicePocket.map((id, idx) => {
                    const c = getCard(id);
                    return (
                      <CardVisual
                        key={`${id}-${idx}`}
                        card={c}
                        compact
                        playable={!state.diceCardUsedThisTurn}
                        disabled={state.diceCardUsedThisTurn}
                        style={{ minWidth: 162, maxWidth: 170 }}
                        footerLeft={<span style={{ color: '#fcd34d' }}>ใช้ได้ 1 ใบ/เทิร์น</span>}
                        onClick={() => handleUseDiceCard(idx)}
                      />
                    );
                  })
                )
              ) : human.spellPocket.length === 0 ? (
                <div style={{ color: 'var(--text-dim)', padding: 6 }}>ไม่มีการ์ดเวทแผนที่ (หาซื้อ Buff/Debuff/Warp ได้ที่ร้านค้าเมือง)</div>
              ) : (
                human.spellPocket.map((id, idx) => {
                  const c = getCard(id);
                  const isReactive = c.spellType === 'defense';
                  return (
                    <CardVisual
                      key={`${id}-${idx}`}
                      card={c}
                      compact
                      playable={!isReactive}
                      disabled={isReactive}
                      style={{ minWidth: 165, maxWidth: 175 }}
                      footerLeft={<span>{isReactive ? 'ทำงานอัตโนมัติ' : 'คลิกเพื่อร่าย'}</span>}
                      onClick={() => !isReactive && handleUseSpell(idx)}
                    />
                  );
                })
              )}
              </div>
            </div>
          )}
        </section>

        {/* RIGHT SIDEBAR (Slide-over drawer on Tablet & Mobile so the map stays HUGE!) */}
        {sidebarDrawerOpen && (
          <div className="sidebar-backdrop" onClick={() => setSidebarDrawerOpen(false)} />
        )}
        <aside className={`sidebar ${sidebarDrawerOpen ? 'drawer-open' : ''}`}>
          {state.demonKing && (() => {
            const dk = state.demonKing;
            const ev = evaluateDemonSeals(human, getPlayerScore(human), countSpecialCards(human), dk);
            const hpPct = Math.round((dk.bossHp / Math.max(1, dk.bossMaxHp)) * 100);
            return (
              <div
                className="panel clickable-row"
                style={{ borderColor: dk.revealedTrueForm ? 'rgba(239,68,68,0.65)' : 'rgba(245,158,11,0.55)', padding: '9px 11px' }}
                title="คลิกเพื่อดูรายละเอียดผนึกราชบัลลังก์"
                onClick={() => { sfx.playClick(); setModal({ type: 'quest' }); }}
              >
                <div className="panel-title" style={{ marginBottom: 6 }}>
                  {dk.revealedTrueForm
                    ? bi('👹 ราชาปีศาจ MALAKOR', '👹 DEMON KING MALAKOR')
                    : bi(`👑 ${dk.seals.length} ผนึกราชบัลลังก์ (${ev.completedCount}/${dk.seals.length})`, `👑 ${dk.seals.length} Royal Seals (${ev.completedCount}/${dk.seals.length})`)}
                </div>
                {dk.revealedTrueForm ? (
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11.5, marginBottom: 4 }}>
                      <span style={{ color: '#fca5a5' }}>HP บอสร่วมทั้งเกาะ</span>
                      <strong style={{ color: '#fef08a' }}>{dk.bossHp}/{dk.bossMaxHp}</strong>
                    </div>
                    <div className="bar-track" style={{ width: '100%', height: 8 }}>
                      <div className="bar-fill hp-fill" style={{ width: `${hpPct}%` }} />
                    </div>
                    <div style={{ fontSize: 11, color: '#fde68a', marginTop: 5 }}>
                      🌋 วิหารจอมมาร Obsidian Peak · เปิดศึกได้ทุกคน!
                    </div>
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 3, fontSize: 11.5 }}>
                    {ev.results.map((r, idx) => (
                      <div key={r.seal.id} style={{ display: 'flex', justifyContent: 'space-between', gap: 6, color: r.done ? '#86efac' : '#cbd5e1' }}>
                        <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          {r.done ? '✅' : r.seal.revealed ? '🔸' : '❓'}{' '}
                          {r.seal.revealed || r.done ? r.seal.title : `ผนึกปริศนา #${idx + 1}`}
                        </span>
                        <span style={{ color: r.done ? '#34d399' : '#94a3b8', flexShrink: 0 }}>
                          {r.seal.revealed || r.done ? r.progressText : 'หาเบาะแส'}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })()}

          <div className="panel panel-log">
            <div className="panel-title" style={{ flexWrap: 'wrap', gap: 4 }}>
              <span>{t('hudLog')}</span>
              <div className="log-filter-tabs">
                {([
                  { id: 'all', label: bi('ทั้งหมด', 'All') },
                  { id: 'me', label: human.name },
                  { id: 'event', label: bi('🔥 สำคัญ', '🔥 Key') },
                ] as const).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    className={`log-filter-btn ${logFilter === tab.id ? 'active' : ''}`}
                    onClick={() => setLogFilter(tab.id)}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="activity-log">
              {(() => {
                const detectActor = (text: string): PlayerState | null => {
                  // Match explicit player names first (AI or Human)
                  for (const pl of state.players) {
                    const shortN = pl.name.split(' ')[0];
                    if (text.includes(pl.name) || (shortN.length >= 3 && text.includes(shortN))) {
                      return pl;
                    }
                  }
                  // Match Thai/English second-person references to the human player
                  if (text.includes('คุณ') || text.includes('You ')) {
                    return human;
                  }
                  return null;
                };

                const filteredLogs = state.logs.filter((l) => {
                  if (logFilter === 'all') return true;
                  if (logFilter === 'event') return l.tone === 'event' || l.tone === 'gold' || l.tone === 'warn';
                  const actor = detectActor(l.text);
                  return actor?.id === human.id;
                });

                if (filteredLogs.length === 0) {
                  return (
                    <div style={{ fontSize: 11.5, color: '#64748b', textAlign: 'center', padding: '14px 6px' }}>
                      {bi('ยังไม่มีบันทึกในหมวดนี้', 'No log entries in this filter')}
                    </div>
                  );
                }

                return filteredLogs.map((l, i) => {
                  const actor = detectActor(l.text);
                  const actorHero = actor ? getHeroByAvatarOrId(actor.avatar) : null;
                  const accentColor = actorHero
                    ? actorHero.color
                    : l.tone === 'event'
                    ? '#ef4444'
                    : l.tone === 'gold'
                    ? '#f59e0b'
                    : l.tone === 'warn'
                    ? '#f97316'
                    : '#64748b';
                  const actorLabel = actor
                    ? actor.isHuman
                      ? actor.name
                      : actor.name.split(' ')[0]
                    : bi('ระบบ', 'SYS');

                  return (
                    <div
                      key={i}
                      className={`log-item log-colored log-${l.tone}`}
                      style={{
                        borderLeftColor: accentColor,
                        background: actor ? `${accentColor}15` : undefined,
                      }}
                    >
                      <div className="log-meta-row">
                        <span className="log-round-tag">R{l.round}</span>
                        <span
                          className="log-actor-badge"
                          style={{
                            color: accentColor,
                            borderColor: `${accentColor}66`,
                            background: `${accentColor}1c`,
                          }}
                        >
                          {actorHero ? (
                            <img
                              src={getHeroPoseSprite(actorHero.id, 'idle')}
                              alt={actorLabel}
                              className="log-actor-mini-img"
                            />
                          ) : (
                            <span>🌐</span>
                          )}
                          {actorLabel}
                        </span>
                      </div>
                      <div className="log-body-text">{l.text}</div>
                    </div>
                  );
                });
              })()}
            </div>
          </div>
        </aside>
      </main>

      {/* BOTTOM HUD — ALL HEROES STRIP (UP TO 4 PLAYERS) */}
      <footer className="bottom-hud bottom-hud-heroes">
        <div
          className="bottom-heroes-grid"
          style={{ gridTemplateColumns: `repeat(${Math.min(4, state.players.length)}, minmax(0, 1fr))` }}
        >
          {state.players.map((pl) => {
            const ph = getHeroByAvatarOrId(pl.avatar);
            const isTurn = pl.id === cur.id;
            const pHpPct = Math.max(0, Math.round((pl.hp / Math.max(1, pl.maxHp)) * 100));
            const shortName = pl.isHuman ? pl.name : pl.name.split(' ')[0];
            const totalShield =
              (ph.battleStartShield ?? 0) +
              (pl.buffs.battleShield ?? 0) +
              (pl.battleDeck.includes('U01') ? 8 : 0) +
              (pl.battleDeck.includes('L04') ? 10 : 0);
            const totalBarrier =
              (ph.battleStartWard ?? 0) +
              (pl.buffs.battleWard ?? 0) +
              (pl.battleDeck.includes('U07') ? 6 : 0) +
              (pl.battleDeck.includes('L04') ? 10 : 0);
            const liveBattleHere = Boolean(
              state.activeBattle &&
                !state.activeBattle.winner &&
                (state.activeBattle.player.id === pl.id || state.activeBattle.enemyPlayerId === pl.id)
            );
            const inBrawl = Boolean(pl.engagedBattle || pl.engagedPvp || liveBattleHere);
            const isPvpBrawl = Boolean(
              pl.engagedPvp || (liveBattleHere && state.activeBattle?.mode === 'pvp')
            );
            return (
              <button
                key={pl.id}
                type="button"
                className={`bottom-hero-card ${isTurn ? 'active-turn' : ''} ${inBrawl ? 'in-battle' : ''}`}
                style={{
                  borderColor: inBrawl ? '#ef4444' : isTurn ? ph.color : `${ph.color}44`,
                  boxShadow: inBrawl
                    ? '0 0 16px rgba(239,68,68,0.45), inset 0 0 12px rgba(239,68,68,0.18)'
                    : isTurn
                    ? `0 0 16px ${ph.color}44, inset 0 0 12px ${ph.color}1a`
                    : undefined,
                }}
                title={bi(`คลิกดูข้อมูลของ ${pl.name}`, `Click to inspect ${pl.name}`)}
                onClick={() => handlePlayerClick(pl.id)}
              >
                <div
                  className="bottom-hero-avatar"
                  style={{
                    borderColor: inBrawl ? '#ef4444' : isTurn ? ph.color : `${ph.color}66`,
                    background: `radial-gradient(circle, ${ph.color}2a 0%, rgba(9,15,29,0.92) 75%)`,
                  }}
                >
                  {inBrawl ? (
                    <div className="bottom-brawl-wrap">
                      <img
                        src="/assets/map_nodes/combat_brawl_1.png"
                        alt="In Battle"
                        className="bottom-brawl-img brawl-frame-1"
                      />
                      <img
                        src="/assets/map_nodes/combat_brawl_2.png"
                        alt="In Battle"
                        className="bottom-brawl-img brawl-frame-2"
                      />
                    </div>
                  ) : (pl.defeatedCooldown ?? 0) > 0 ? (
                    <img
                      src={getHeroPoseSprite(pl.avatar, 'defeated')}
                      alt={`${pl.name} Defeated`}
                      style={{
                        width: '100%',
                        height: '100%',
                        objectFit: 'contain',
                        filter: 'drop-shadow(0 0 6px rgba(248,113,113,0.85))',
                      }}
                    />
                  ) : (
                    <img
                      src={getHeroPoseSprite(pl.avatar, isTurn && state.stepsLeft > 0 ? 'walk' : 'idle')}
                      alt={pl.name}
                      style={{
                        width: '100%',
                        height: '100%',
                        objectFit: 'contain',
                        filter: `drop-shadow(0 0 6px ${ph.color})`,
                      }}
                    />
                  )}
                </div>
                <div className="bottom-hero-info">
                  <div className="bottom-hero-top">
                    <strong style={{ color: ph.color }}>
                      {isTurn ? '▶ ' : ''}{shortName}
                    </strong>
                    {inBrawl ? (
                      <span className="bottom-hero-battle-pill">
                        ⚔️ {isPvpBrawl ? bi('กำลังดวล PvP', 'PvP Duel') : bi('กำลังสู้อยู่', 'In Battle')}
                      </span>
                    ) : (pl.defeatedCooldown ?? 0) > 0 ? (
                      <span
                        className="bottom-hero-battle-pill"
                        style={{
                          background: 'rgba(127,29,29,0.88)',
                          borderColor: '#f87171',
                          color: '#fecaca',
                        }}
                      >
                        🏳️ {bi(`พักฟื้น ${pl.defeatedCooldown}T`, `KO ${pl.defeatedCooldown}T`)}
                      </span>
                    ) : (
                      <span className="bottom-hero-role">
                        {pl.isHuman ? bi('👤 คน', '👤 Player') : '🤖 AI'}
                      </span>
                    )}
                  </div>
                  <div className="bottom-hero-hp">
                    <div className="bar-track" style={{ flex: 1, height: 8 }}>
                      <div className="bar-fill hp-fill" style={{ width: `${pHpPct}%` }} />
                    </div>
                    <span style={{ fontSize: 11.5, fontWeight: 800, color: '#f1f5f9', flexShrink: 0 }}>{pl.hp}/{pl.maxHp}</span>
                  </div>
                  <div className="bottom-hero-meta">
                    <span style={{ color: '#fbbf24' }}>💰 {pl.gold}G</span>
                    <span style={{ color: '#38bdf8' }}>🌟 {getPlayerScore(pl)}</span>
                    <span style={{ color: '#cbd5e1' }} title="Shield (เกราะกายภาพ)">🛡️ {totalShield}</span>
                    <span style={{ color: '#67e8f9' }} title="Barrier (ม่านกันเวท)">🔮 {totalBarrier}</span>
                    <span style={{ color: '#94a3b8', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      📍 {NODE_MAP[pl.nodeId]?.name ?? ''}
                    </span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </footer>

      {/* MODALS */}
      {battle && (
        <BattleModal
          battle={battle}
          onlineLocalPlayerId={onlineSession?.localPlayerId}
          onUpdate={() => rerender()}
          onConclude={handleConcludeBattle}
        />
      )}

      {modal?.type === 'city' && (
        <CityModal
          state={state}
          playerId={human.id}
          cityId={modal.cityId}
          onUpdate={() => rerender()}
          onClose={() => setModal(null)}
          onEndTurn={finishHumanTurn}
          onTalkNpc={(cid) => {
            const npc = CITY_NPCS[cid];
            if (!npc) return;
            const fame = getPlayerScore(human);
            const tier = getFameRankLabel(fame).tier;
            const hasFavKey = playerHasCard(human, npc.favoriteKeyId);
            const lines = hasFavKey
              ? npc.keyReactionLines
              : tier === 'high'
              ? npc.highFameLines
              : tier === 'mid'
              ? npc.midFameLines
              : npc.lowFameLines;
            let rewardNotice: string | undefined;
            if (hasFavKey || tier === 'high') {
              const rev = revealNextDemonSeal(state);
              if (hasFavKey) {
                human.gold += 120;
                sfx.playCoin();
                rewardNotice = rev
                  ? `🗝️ ปฏิกิริยาการ์ดกุญแจ! ได้รับ +120 G และปลดล็อกเบาะแสผนึก [${rev.title}]: ${rev.desc}`
                  : `🗝️ ปฏิกิริยาการ์ดกุญแจ! NPC มอบรางวัลข่าวกรอง +120 G!`;
              } else if (rev) {
                sfx.playHeal(false);
                rewardNotice = `🔍 เบาะแสจากชื่อเสียงสูง! ปลดล็อกผนึก [${rev.title}]: ${rev.desc}`;
                logEvent(state, `💬 ${npc.name} เปิดเผยเบาะแสผนึก [${rev.title}]: ${rev.desc}`, 'gold');
              }
            }
            const slides: CutsceneSlide[] = lines.map((text) => ({
              speaker: npc.name,
              role: npc.role,
              portrait: npc.portrait,
              emoji: npc.emoji,
              accent: npc.accent,
              text,
            }));
            setCutscene({
              title: `สนทนากับ ${npc.name}`,
              slides,
              fame,
              rewardNotice,
              onFinish: () => {
                setCutscene(null);
                rerender();
              },
            });
          }}
          onFocusCity={(cid) => {
            setModal(null);
            focusNodeZone(cid, true);
          }}
          onChallengeDemonKing={() => {
            if (!state.demonKing) return;
            const firstReveal = !state.demonKing.revealedTrueForm;
            if (firstReveal) {
              setModal(null);
              setCutscene({
                title: 'ความจริงแห่งราชบัลลังก์เอเธอเรียน!',
                slides: DEMON_KING_REVEAL_CUTSCENE,
                fame: getPlayerScore(human),
                onFinish: () => {
                  setCutscene(null);
                  if (!state.demonKing) return;
                  state.demonKing.revealedTrueForm = true;
                  sfx.playDragon();
                  logEvent(
                    state,
                    `🌋 [ร่างจริงถูกเปิดโปง!] พระราชาเผยตัวเป็น 👹 ราชาปีศาจ Malakor และหลบหนีไปยัง 🌋 วิหารจอมมาร (Obsidian Peak) แล้ว! เหล่าฮีโร่จงตามไปปราบที่ Obsidian Peak!`,
                    'event'
                  );
                  focusNodeZone('obsidian', true);
                  showMapToast(
                    '🌋 ราชาปีศาจ Malakor หนีไปสถิตที่วิหารจอมมาร (Obsidian Peak) แล้ว! ตามไปปราบที่นั่น!',
                    'warn',
                    4600
                  );
                  finishHumanTurn();
                },
              });
            } else {
              logEvent(state, `🌋 ${human.name} บุกเข้าวิหารจอมมาร (Obsidian Peak) เปิดศึกโค่นล้ม 👹 ราชาปีศาจ Malakor!`, 'event');
              beginBattle({
                mode: 'demon_king',
                maxTurns: 5,
                enemyConfig: {
                  ...DEMON_KING_BOSS,
                  hp: state.demonKing.bossHp,
                  maxHp: state.demonKing.bossMaxHp,
                },
              });
            }
          }}
        />
      )}

      {modal?.type === 'binder' && <BinderModal state={state} playerId={human.id} onUpdate={() => rerender()} onClose={() => setModal(null)} />}

      {modal?.type === 'quest' && (
        <QuestModal
          state={state}
          playerId={human.id}
          onUpdate={() => rerender()}
          onFocusCity={(cid) => focusNodeZone(cid, false)}
          onClose={() => setModal(null)}
        />
      )}

      {modal?.type === 'warp_gate' && (
        <div className="modal-backdrop">
          <div className="modal-box" style={{ maxWidth: 520 }}>
            <div className="modal-header"><div className="modal-title">🌀 {NODE_MAP[modal.nodeId].name}</div></div>
            <p style={{ marginBottom: 16 }}>
              ประตูวาร์ปโบราณเชื่อมต่อไปยัง <strong>{NODE_MAP[modal.targetId].name}</strong> อีกฝั่งของทวีป! จ่าย <strong>40 G</strong> เพื่อวาร์ปข้ามเกาะทันทีหรือไม่?
            </p>
            <div style={{ display: 'flex', gap: 10 }}>
              <button
                className="btn btn-spell"
                disabled={human.gold < 40}
                onClick={() => {
                  sfx.playMagic();
                  human.gold -= 40;
                  human.nodeId = modal.targetId;
                  logEvent(state, `🌀 คุณจ่าย 40 G วาร์ปข้ามทวีปไปยัง ${NODE_MAP[modal.targetId].name}!`, 'gold');
                  focusNodeZone(modal.targetId, true);
                  finishHumanTurn();
                }}
              >
                🌀 วาร์ปไป {NODE_MAP[modal.targetId].name} (40 G)
              </button>
              <button className="btn btn-ghost" onClick={finishHumanTurn}>อยู่ต่อ (จบเทิร์น)</button>
            </div>
          </div>
        </div>
      )}

      {modal?.type === 'pvp_prompt' && (
        <div className="modal-backdrop">
          <div className="modal-box" style={{ maxWidth: 500 }}>
            <div className="modal-header"><div className="modal-title">⚔️ เผชิญหน้าคู่แข่งบนเส้นทาง!</div></div>
            <p style={{ marginBottom: 16 }}>
              คุณเดินมาพบ {modal.opponent.avatar} <strong>{modal.opponent.name}</strong> (HP {modal.opponent.hp}, ★{countSpecialCards(modal.opponent)}) ต้องการท้าดวล PvP เพื่อชิงการ์ดหรือเงินหรือไม่?
            </p>
            <div style={{ display: 'flex', gap: 10 }}>
              <button
                className="btn btn-danger"
                onClick={() =>
                  beginBattle({
                    mode: 'pvp',
                    enemyConfig: {
                      id: modal.opponent.id,
                      name: modal.opponent.name,
                      avatar: modal.opponent.avatar,
                      hp: modal.opponent.hp,
                      maxHp: modal.opponent.maxHp,
                      deck: modal.opponent.battleDeck,
                      playerId: modal.opponent.id,
                    },
                  })
                }
              >
                ⚔️ ท้าดวล PvP!
              </button>
              <button className="btn btn-ghost" onClick={() => { const fn = modal.onSkip; setModal(null); fn(); }}>ปล่อยผ่าน</button>
            </div>
          </div>
        </div>
      )}

      {modal?.type === 'pvp_plunder' && (
        <div className="modal-backdrop">
          <div className="modal-box">
            <div className="modal-header"><div className="modal-title">🏴‍☠️ ชนะ PvP! เลือกรางวัลปล้นจาก {modal.loser.name}</div></div>
            <button
              className="btn btn-roll"
              style={{ marginBottom: 14 }}
              onClick={() => {
                sfx.playCoin();
                const take = Math.max(40, Math.round(modal.loser.gold * 0.3));
                modal.loser.gold = Math.max(0, modal.loser.gold - take);
                human.gold += take;
                logEvent(state, `💰 คุณชนะ PvP และยึดเงิน ${take} G จาก ${modal.loser.name}!`, 'gold');
                finishHumanTurn();
              }}
            >
              💰 ยึดเงิน 30% (+{Math.max(40, Math.round(modal.loser.gold * 0.3))} G)
            </button>
            <p style={{ color: 'var(--text-dim)', fontSize: 13, marginBottom: 10 }}>
              หรือเลือกชิงการ์ด 1 ใบ (การ์ด Passive ถาวรจะไม่ถูกชิง):
            </p>
            <div className="card-grid">
              {modal.loser.collection.filter((id) => !isProtectedPassiveCard(id)).slice(0, 4).map((id, i) => {
                const c = getCard(id);
                return (
                  <CardVisual
                    key={`${id}-${i}`}
                    card={c}
                    playable
                    footerLeft={<strong style={{ color: '#86efac' }}>คลิกเพื่อชิงการ์ดนี้</strong>}
                    onClick={() => {
                      sfx.playFanfare();
                      removeCardFromPlayer(modal.loser, id);
                      grantCardToPlayer(state, human, id, false);
                      logEvent(state, `🏴‍☠️ คุณชนะ PvP และชิงการ์ด [${c.name}] จาก ${modal.loser.name}!`, 'gold');
                      checkCollectorVictory(state, human);
                      finishHumanTurn();
                    }}
                  />
                );
              })}
            </div>
          </div>
        </div>
      )}

      {modal?.type === 'spell_target' && (() => {
        const card = getCard(modal.cardId);
        const idx = modal.spellIdx;
        if (modal.cardId === 'S13') {
          return (
            <div className="modal-backdrop">
              <div className="modal-box" style={{ maxWidth: 460 }}>
                <div className="modal-header">
                  <div className="modal-title">🌀 Town Escape — เลือกเมืองปลายทาง</div>
                  <button className="btn btn-sm btn-ghost" onClick={() => setModal(null)}>ปิด</button>
                </div>
                <div style={{ display: 'flex', gap: 10, justifyContent: 'center' }}>
                  {(['port_dawn', 'aetherion'] as const).map((cid) => (
                    <button
                      key={cid}
                      className="btn btn-city"
                      onClick={() => {
                        sfx.playMagic();
                        human.spellPocket.splice(idx, 1);
                        state.spellUsedThisTurn = true;
                        state.diceCardUsedThisTurn = true;
                        setModal(null);
                        movePlayerToNode(state, human, cid);
                        focusNodeZone(cid, true);
                        if (!state.winner) resolveHumanArrival(cid);
                        else rerender();
                      }}
                    >
                      {NODE_MAP[cid].icon} {NODE_MAP[cid].name}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          );
        }
        if (modal.cardId === 'S14') {
          const visitedList = CITIES.filter((c) => human.visitedCities.includes(c.id));
          return (
            <div className="modal-backdrop">
              <div className="modal-box" style={{ maxWidth: 580, borderColor: '#a855f7' }}>
                <div className="modal-header">
                  <div className="modal-title" style={{ color: '#e9d5ff' }}>
                    🦅 Wayfarer&apos;s Flight — บินไปเมืองที่เคยไปแล้ว
                  </div>
                  <button className="btn btn-sm btn-ghost" onClick={() => setModal(null)}>ปิด</button>
                </div>
                <p style={{ fontSize: 13, color: 'var(--text-dim)', marginBottom: 12 }}>
                  เลือกเมืองที่คุณเคยเดินทางไปถึงแล้วเพื่อบินวาร์ปไปลงทันที ({visitedList.length}/{CITIES.length} เมืองที่ปลดล็อก)
                </p>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(170px, 1fr))', gap: 10 }}>
                  {visitedList.map((c) => (
                    <button
                      key={c.id}
                      className="btn btn-city"
                      style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 2, padding: '10px 12px', borderColor: c.color }}
                      onClick={() => {
                        sfx.playMagic(true);
                        human.spellPocket.splice(idx, 1);
                        state.spellUsedThisTurn = true;
                        state.diceCardUsedThisTurn = true;
                        setModal(null);
                        logEvent(state, `🦅 ${human.name} ใช้ [Wayfarer's Flight] บินตรงสู่ ${c.icon} ${c.name}!`, 'gold');
                        movePlayerToNode(state, human, c.id);
                        focusNodeZone(c.id, true);
                        if (!state.winner) resolveHumanArrival(c.id);
                        else rerender();
                      }}
                    >
                      <strong style={{ fontSize: 13.5 }}>{c.icon} {c.name}</strong>
                      <span style={{ fontSize: 11, color: '#cbd5e1' }}>{c.thaiName}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          );
        }
        if (modal.cardId === 'S15') {
          return (
            <div className="modal-backdrop">
              <div className="modal-box" style={{ maxWidth: 620, borderColor: '#f59e0b' }}>
                <div className="modal-header">
                  <div className="modal-title" style={{ color: '#fef08a' }}>
                    🌟 Zenith Skywing (Unique) — บินไปเมืองไหนก็ได้ทั้ง 8 เมือง!
                  </div>
                  <button className="btn btn-sm btn-ghost" onClick={() => setModal(null)}>ปิด</button>
                </div>
                <p style={{ fontSize: 13, color: 'var(--text-dim)', marginBottom: 12 }}>
                  เลือกเมืองใดก็ได้ทั้ง 8 เมืองบนเกาะแล้วบินข้ามฟ้าไปลงทันที ไม่ว่าจะเคยไปหรือไม่เคยไปมาก่อน!
                </p>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(175px, 1fr))', gap: 10 }}>
                  {CITIES.map((c) => {
                    const visited = human.visitedCities.includes(c.id);
                    return (
                      <button
                        key={c.id}
                        className="btn btn-city"
                        style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 2, padding: '10px 12px', borderColor: c.color }}
                        onClick={() => {
                          sfx.playMagic(true);
                          human.spellPocket.splice(idx, 1);
                          state.spellUsedThisTurn = true;
                          state.diceCardUsedThisTurn = true;
                          setModal(null);
                          logEvent(state, `🌟 ${human.name} ใช้ Unique [Zenith Skywing] บินข้ามฟ้าสู่ ${c.icon} ${c.name}!`, 'gold');
                          movePlayerToNode(state, human, c.id);
                          focusNodeZone(c.id, true);
                          if (!state.winner) resolveHumanArrival(c.id);
                          else rerender();
                        }}
                      >
                        <strong style={{ fontSize: 13.5 }}>{c.icon} {c.name}</strong>
                        <span style={{ fontSize: 11, color: '#cbd5e1' }}>{c.thaiName}</span>
                        <span style={{ fontSize: 10.5, color: visited ? '#6ee7b7' : '#fcd34d' }}>
                          {visited ? '✅ เคยไปแล้ว' : '✨ เมืองใหม่ (ยังไม่เคยไป)'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          );
        }
        if (modal.cardId === 'S04') {
          return (
            <div className="modal-backdrop">
              <div className="modal-box" style={{ maxWidth: 540 }}>
                <div className="modal-header">
                  <div className="modal-title">🌀 Accompany — วาร์ปไปเมืองที่เคยไป</div>
                  <button className="btn btn-sm btn-ghost" onClick={() => setModal(null)}>ปิด</button>
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
                  {human.visitedCities.map((cid) => (
                    <button
                      key={cid}
                      className="btn btn-city"
                      onClick={() => {
                        sfx.playMagic();
                        human.spellPocket.splice(idx, 1);
                        state.spellUsedThisTurn = true;
                        state.diceCardUsedThisTurn = true;
                        setModal(null);
                        movePlayerToNode(state, human, cid);
                        focusNodeZone(cid, true);
                        if (!state.winner) resolveHumanArrival(cid);
                        else rerender();
                      }}
                    >
                      {NODE_MAP[cid].icon} {NODE_MAP[cid].name}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          );
        }
        return (
          <div className="modal-backdrop">
            <div className="modal-box" style={{ maxWidth: 540 }}>
              <div className="modal-header">
                <div className="modal-title">✨ ร่าย [{card.name}] — เลือกเป้าหมาย</div>
                <button className="btn btn-sm btn-ghost" onClick={() => setModal(null)}>ปิด</button>
              </div>
              <p style={{ marginBottom: 12, color: 'var(--text-dim)' }}>{card.desc}</p>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {state.players.filter((p) => !p.isHuman).map((o) => (
                  <button
                    key={o.id}
                    className="btn btn-ghost"
                    style={{ textAlign: 'left' }}
                    onClick={() => {
                      sfx.playMagic();
                      human.spellPocket.splice(idx, 1);
                      state.spellUsedThisTurn = true;
                      state.diceCardUsedThisTurn = true;
                      if (modal.cardId === 'S03') {
                        setModal({ type: 'scout_result', target: o });
                      } else if (modal.cardId === 'S08') {
                        setModal(null);
                        movePlayerToNode(state, human, o.nodeId);
                        focusNodeZone(o.nodeId, true);
                        logEvent(state, `🧲 คุณใช้ [Magnetic Force] วาร์ปพุ่งเข้าหา ${o.name}!`, 'event');
                        beginBattle({
                          mode: 'pvp',
                          enemyConfig: { id: o.id, name: o.name, avatar: o.avatar, hp: o.hp, maxHp: o.maxHp, deck: o.battleDeck, playerId: o.id },
                        });
                      } else {
                        setModal(null);
                        const wIdx = o.spellPocket.indexOf('S06');
                        if (wIdx !== -1) {
                          o.spellPocket.splice(wIdx, 1);
                          logEvent(state, `🛡️ ${o.name} กาง [Defensive Wall] กัน [${card.name}] ของคุณไว้ได้!`, 'warn');
                        } else {
                          applyDisruptSpellEffect(state, modal.cardId, human, o);
                        }
                        rerender();
                      }
                    }}
                  >
                    {o.avatar} <strong>{o.name}</strong> — 📍 {NODE_MAP[o.nodeId].name} | ❤️{o.hp} | ★{countSpecialCards(o)} | 💰{o.gold} G
                  </button>
                ))}
              </div>
            </div>
          </div>
        );
      })()}

      {modal?.type === 'scout_result' && (
        <div className="modal-backdrop">
          <div className="modal-box" style={{ maxWidth: 500 }}>
            <div className="modal-header">
              <div className="modal-title">👁️ Scout Eye: ข้อมูลของ {modal.target.name}</div>
              <button className="btn btn-sm btn-ghost" onClick={() => setModal(null)}>ปิด</button>
            </div>
            <p><strong>Spell Pocket:</strong> {modal.target.spellPocket.map((s) => getCard(s).name).join(', ') || 'ไม่มี'}</p>
            <p style={{ marginTop: 8 }}>
              <strong>การ์ดหายาก (Epic/Unique/Legend):</strong>{' '}
              {modal.target.collection.filter((cid) => ['epic', 'unique', 'legend'].includes(getCard(cid).rarity)).map((s) => getCard(s).name).join(', ') || 'ยังไม่มี'}
            </p>
          </div>
        </div>
      )}

      {modal?.type === 'reactive_spell' && (() => {
        const sp = getCard(modal.spellId);
        const hasWall = human.spellPocket.includes('S06');
        const hasMirror = human.spellPocket.includes('S09');
        const hasRuler = playerHasCard(human, 'L04') && human.buffs.rulerCd === 0;
        const done = () => {
          const resume = modal.onResume;
          setModal(null);
          rerender();
          resume();
        };
        return (
          <div className="modal-backdrop">
            <div className="modal-box" style={{ maxWidth: 560 }}>
              <div className="modal-header"><div className="modal-title" style={{ color: '#fca5a5' }}>⚠️ INCOMING SPELL! ถูกโจมตีด้วยเวทมนตร์!</div></div>
              <p style={{ fontSize: 15, marginBottom: 14 }}>
                {modal.caster.avatar} <strong>{modal.caster.name}</strong> ร่ายการ์ด <strong>[{sp.name}]</strong> พุ่งเป้ามาที่คุณ!
                <br />
                <span style={{ color: 'var(--text-dim)', fontSize: 13 }}>{sp.desc}</span>
              </p>
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                {hasRuler && (
                  <button className="btn btn-roll" onClick={() => { sfx.playShield(); human.buffs.rulerCd = 3; logEvent(state, `👑 [Ruler's Decree] สลายเวท [${sp.name}] อัตโนมัติ!`, 'gold'); done(); }}>
                    👑 Ruler's Decree (กันฟรี!)
                  </button>
                )}
                {hasWall && (
                  <button className="btn btn-binder" onClick={() => { sfx.playShield(); human.spellPocket.splice(human.spellPocket.indexOf('S06'), 1); logEvent(state, `🛡️ คุณใช้ [Defensive Wall] กัน [${sp.name}]!`, 'info'); done(); }}>
                    🛡️ Defensive Wall
                  </button>
                )}
                {hasMirror && (
                  <button className="btn btn-spell" onClick={() => { sfx.playMagic(); human.spellPocket.splice(human.spellPocket.indexOf('S09'), 1); logEvent(state, `🪞 คุณใช้ [Reflect Mirror] สะท้อน [${sp.name}] กลับ!`, 'gold'); applyDisruptSpellEffect(state, modal.spellId, human, modal.caster); done(); }}>
                    🪞 Reflect Mirror (สะท้อนกลับ!)
                  </button>
                )}
                <button className="btn btn-ghost" onClick={() => { applyDisruptSpellEffect(state, modal.spellId, modal.caster, human); done(); }}>
                  🏳️ ยอมรับผลเวท
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {modal?.type === 'auction' && state.activeServerEvent?.id === 'auction' && (() => {
        const ev = state.activeServerEvent;
        const card = getCard(ev.activeRewardCardId);
        const MAX_AUCTION_TURNS = 10;
        const nextBid = auctionBid.leader ? auctionBid.current + 75 : auctionBid.current;
        const aiMax = state.players.filter((p) => !p.isHuman).map((p) => ({ player: p, max: Math.min(p.gold, p.archetype === 'TYCOON' ? 950 : 720) }));

        const finalizeAuction = (winner: PlayerState | null, finalBid: number, reason?: string) => {
          let winPlayer = winner;
          if (!winPlayer) {
            const richest = aiMax.slice().sort((a, b) => b.max - a.max)[0];
            if (richest && richest.max >= 450) winPlayer = richest.player;
          }
          ev.auctionDone = true;
          if (winPlayer) {
            sfx.playFanfare();
            winPlayer.gold = Math.max(0, winPlayer.gold - finalBid);
            grantCardToPlayer(state, winPlayer, ev.activeRewardCardId, true);
            logEvent(
              state,
              `🔨 ${reason ? `[${reason}] ` : ''}${winPlayer.name} ชนะการประมูล (${finalBid} G) ได้รับ Legend [${card.name}]!`,
              'gold'
            );
            showMapToast(`🔨 ${winPlayer.name} ชนะประมูล [${card.name}] ที่ ${finalBid} G!`, 'gold', 3200);
            checkCollectorVictory(state, winPlayer);
          } else {
            logEvent(state, `🔨 จบการประมูล [${card.name}] — ไม่มีผู้เสนอราคา`, 'info');
          }
          state.activeServerEvent = null;
          setModal(null);
          rerender();
        };

        return (
          <div className="modal-backdrop">
            <div className="modal-box" style={{ maxWidth: 680 }}>
              <div className="modal-header">
                <div className="modal-title">🔨 GRAND ISLAND AUCTION (เริ่มต้น 450 G)</div>
                <span
                  className="pill"
                  style={{
                    borderColor: auctionBid.turn >= 8 ? '#ef4444' : '#f59e0b',
                    color: auctionBid.turn >= 8 ? '#fca5a5' : '#fde68a',
                    fontSize: 12.5,
                    fontWeight: 800,
                  }}
                >
                  ⏳ เทิร์นประมูล {auctionBid.turn}/{MAX_AUCTION_TURNS}
                </span>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '210px 1fr', gap: 18, alignItems: 'center' }}>
                <CardVisual card={card} />
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, marginBottom: 8 }}>
                    <p style={{ fontSize: 15, margin: 0 }}>
                      ราคาประมูลปัจจุบัน: <strong style={{ color: '#fcd34d', fontSize: 22 }}>{auctionBid.current.toLocaleString()} G</strong>
                    </p>
                    <span
                      className="pill"
                      style={{
                        borderColor: human.gold < nextBid ? '#f87171' : '#34d399',
                        color: human.gold < nextBid ? '#fca5a5' : '#6ee7b7',
                        fontSize: 13,
                        fontWeight: 800,
                      }}
                    >
                      💰 เงินของคุณ: {human.gold.toLocaleString()} G
                    </span>
                  </div>
                  <p style={{ color: 'var(--text-dim)', marginBottom: 6 }}>
                    ผู้เสนอราคาสูงสุด: <strong>{auctionBid.leader ? `${auctionBid.leader.avatar} ${auctionBid.leader.name}` : 'ยังไม่มีผู้เสนอราคา'}</strong>
                  </p>
                  <p style={{ fontSize: 12.5, color: '#94a3b8', marginBottom: 14 }}>
                    ⏳ จำกัดสูงสุด <strong style={{ color: '#fde68a' }}>{MAX_AUCTION_TURNS} เทิร์น</strong> — เมื่อครบ {MAX_AUCTION_TURNS} เทิร์น ผู้ที่เสนอราคาสูงสุดจะได้รับการ์ดไปทันที!
                  </p>
                  <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                    <button
                      className="btn btn-roll"
                      disabled={human.gold < nextBid || auctionBid.turn >= MAX_AUCTION_TURNS}
                      onClick={() => {
                        sfx.playCoin();
                        const nextTurn = auctionBid.turn + 1;
                        let curAmt = nextBid;
                        let lead: PlayerState = human;
                        if (nextTurn < MAX_AUCTION_TURNS) {
                          const chall = aiMax.find((a) => a.max >= curAmt + 50);
                          if (chall) {
                            curAmt += 50;
                            lead = chall.player;
                          }
                        }
                        if (nextTurn >= MAX_AUCTION_TURNS) {
                          finalizeAuction(lead, curAmt, `ครบ ${MAX_AUCTION_TURNS} เทิร์น!`);
                        } else {
                          setAuctionBid({ current: curAmt, leader: lead, turn: nextTurn });
                        }
                      }}
                    >
                      🔨 เสนอราคา {nextBid} G ({auctionBid.turn + 1}/{MAX_AUCTION_TURNS})
                    </button>
                    <button
                      className="btn btn-ghost"
                      onClick={() => finalizeAuction(auctionBid.leader, auctionBid.current)}
                    >
                      {auctionBid.leader?.id === human.id ? '✅ ปิดประมูลรับการ์ดเลย' : 'ผ่าน (จบการประมูล)'}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {modal?.type === 'help' && (
        <div className="modal-backdrop" onClick={() => setModal(null)}>
          <div className="modal-box" style={{ maxWidth: 720 }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div className="modal-title">{bi('❓ กติกาการเล่น & ระบบใหม่ล่าสุด (JNZ Guide)', '❓ Game Rules & Latest Systems (JNZ Guide)')}</div>
              <button className="btn btn-sm btn-ghost" onClick={() => setModal(null)}>{t('hudClose')}</button>
            </div>
            <div style={{ display: 'grid', gap: 10, fontSize: 13.2, lineHeight: 1.55 }}>
              <div className="panel" style={{ borderColor: 'rgba(239,68,68,0.55)' }}>
                <strong style={{ color: '#fca5a5' }}>{bi('👹 เป้าหมายชนะเกม — เปิดโปงพระราชา & โค่นราชาปีศาจ Malakor:', '👹 Victory Goal — Unmask the King & Slay Demon King Malakor:')}</strong>
                <br />• {bi('พระราชาที่ Aetherion Capital แท้จริงคือ ราชาปีศาจ Malakor! ทุกแมตช์จะสุ่ม 4 ผนึกลับ ใหม่ไม่ซ้ำกัน', 'The King of Aetherion Capital is Demon King Malakor! Every match randomizes 4 hidden Royal Seals.')}
                <br />• {bi('ออกสำรวจเมือง, สนทนา 💬 NPC ประจำเมือง (อ้างอิง 🌟 ค่าชื่อเสียง Fame), เก็บการ์ดกุญแจ 🗝️ Value/Key จากพ่อค้าเร่ และทำเควสเพื่อเปิดเบาะแส', 'Explore cities, talk to 💬 NPCs (Fame-tiered clues), collect 🗝️ Value/Key relics from Peddlers, and complete quests to uncover seals.')}
                <br />• {bi('เมื่อครบ 4 ผนึกให้เข้าเฝ้าที่เมืองหลวงเพื่อท้าดวล ราชาปีศาจ (HP คงอยู่ร่วมกันทั้งเกาะ) — จะร่วมมือกันตีหรือหักหลังแย่งปิดฉากก็ได้ ใครสังหารได้คนแรกชนะทันที!', 'Fulfill all 4 seals and request a Royal Audience to fight the Demon King (shared Boss HP). Cooperate or backstab rivals — first to deal the killing blow wins!')}
              </div>
              <div className="panel" style={{ borderColor: 'rgba(0,240,255,0.45)' }}>
                <strong style={{ color: '#67e8f9' }}>{bi('⚔️ ระบบต่อสู้ 3 สาย + ความถนัดฮีโร่ + ⚡ โต้กลับ 0 AP:', '⚔️ 3 Archetypes + Hero Affinity + ⚡ 0-AP Reactions:')}</strong>
                <br />• <strong>⚔️ Physical:</strong> {bi('ทะลวงม่านกันเวท (Barrier ดูดซับดาเมจ PHY 30% ก่อนแตก) + มี Silence และท่าป้องกัน/โต้กลับสายกายภาพ', 'Shatters Magic Barrier (Barrier absorbs 30% PHY before breaking) + Silence and Physical Guard/Evade/Counter.')}
                <br />• <strong>✨ Magic (6 Elements):</strong> {bi('ครบ 6 ธาตุ ดิน/น้ำ/ลม/ไฟ/สายฟ้า/น้ำแข็ง ทะลุ Shield กายภาพ 50–100% พร้อม Burn / Chill', 'Earth, Water, Wind, Fire, Lightning & Ice — pierces 50–100% of Shield with Burn / Chill.')}
                <br />• <strong>⚙️ Combo:</strong> {bi('ใช้การ์ด 0–1 AP สะสม Chain แปะ Mark & Poison จุดระเบิดทะลุเกราะ', 'Fast 0–1 AP cards build Chain, stack Mark & Poison for armor-piercing bursts.')}
                <br />• <strong>🛡️ Shield vs 🔮 Barrier:</strong> {bi('Shield กันกายภาพ 100% (เวททะลุ 50–100%) · Barrier กันเวท 100% (โดนกายภาพซับ 30% แล้วแตกทันที!) · เกราะแต่ละชนิดสะสมได้สูงสุด 50 หน่วย', 'Shield blocks 100% PHY (MAG pierces 50–100%) · Barrier blocks 100% MAG (absorbs 30% PHY before shattering!) · Both capped at 50.')}
                <br />• <strong>🔗 ค่า Chain:</strong> {bi('คือจำนวนการ์ดที่ใช้ไปแล้วในเทิร์นนั้น (รีเซ็ตเป็น 0 เมื่อจบเทิร์น) — ยิ่งใช้ต่อเนื่องหลายใบ การ์ดสาย Combo จะยิ่งแรงและปลดล็อกโบนัสพิเศษ!', 'Number of cards played during the current turn (resets to 0 on End Turn) — empowers Combo cards and unlocks bonus effects!')}
                <br />• <strong>⚡ Reaction & Passive:</strong> {bi('กดโต้กลับ/ป้องกัน/หลบ ฟรี 0 AP · ฮีโร่มีความถนัด (▲ +20% / ▼ -20%) · การ์ด Passive ต้องใส่ในเด็ค 20 ใบจึงทำงาน และ Passive / กุญแจ ไม่ขึ้นมือตอนต่อสู้!', '0-AP Guard/Evade/Counter reactions · Hero Affinity (▲ +20% / ▼ -20%) · Passive cards work when equipped in your 20-card deck, and Passive/Key cards never clog combat hands!')}
              </div>
              <div className="panel" style={{ borderColor: 'rgba(245,158,11,0.45)' }}>
                <strong style={{ color: '#fde68a' }}>{bi('📜 เควสคู่ (รางวัลลับ), 🌟 Fame & NPC นอกเมือง:', '📜 Dual Quests (Hidden Rewards), 🌟 Fame & Roaming NPCs:')}</strong>
                <br />• {bi('รับเควสพร้อมกันได้ เควสเมือง 1 + เควสลับ 1 (ซ่อนรายละเอียดก่อนรับ และซ่อนรางวัลจนกว่าจะส่งเควส!)', 'Hold 1 City Quest + 1 Secret Quest simultaneously (details hidden until opened, rewards hidden until completed!).')}
                <br />• {bi('🌟 ค่าชื่อเสียง (Fame) ได้จากเควส, Event และช่วย NPC เป็นหลัก (ฆ่ามอนสเตอร์ได้เพียง 1–10 Fame)', '🌟 Fame is earned mainly from Quests, Events, and NPCs (monster kills grant only 1–10 Fame).')}
                <br />• {bi('ช่องทางเดินสุ่มเจอ: ⚔️ มอนสเตอร์ 50% · 🧭 NPC เมืองนอกเมือง 7% · 🎭 Event พิเศษ 6% · 🛒 พ่อค้าเร่ 5% · ✨ NPC เควสลับ 1%', 'Road tiles roll: ⚔️ 50% Monster · 🧭 7% Roaming City NPC · 🎭 6% Special Event · 🛒 5% Peddler · ✨ 1% Secret Quest NPC.')}
              </div>
              <div className="panel">
                <strong style={{ color: '#86efac' }}>{bi('🎲 ลำดับการเดิน, Auto นำทาง & วาร์ปข้ามเมือง:', '🎲 Movement, Auto-Walk & Fast Travel:')}</strong>
                <br />• {bi('เล่นสลับเทิร์นทีละคน ไม่จำกัดจำนวนเทิร์น จนกว่าจะมีผู้โค่นราชาปีศาจ! ใช้ ✨ MAGIC หรือ 🎴 DICE ได้ 1 ใบก่อนทอยเต๋า', 'Alternating turns with no turn limit until the Demon King falls! Play 1 ✨ MAGIC or 🎴 DICE card before rolling.')}
                <br />• {bi('เปิด 🧭 Auto เพื่อดูจุดที่เดินถึงทั้งหมดแล้วคลิกเดินอัตโนมัติ หรือกด 🛑 หยุดเดินตรงนี้ ได้ทุกช่องโดยไม่ต้องเดินครบก้าว', 'Toggle 🧭 Auto to highlight all reachable tiles & auto-walk, or tap 🛑 Stop Here on any tile mid-walk.')}
                <br />• {bi('เริ่มด้วยเด็ค 12 ใบ (ขยายได้สูงสุด 20 ใบในเกม) · ใช้ [Wayfarer\'s Flight] บินไปเมืองที่เคยไป หรือ [Zenith Skywing] บินไปเมืองไหนก็ได้!', 'Start with 12 cards (up to 20 in-game) · Warp to visited cities with [Wayfarer\'s Flight] or anywhere with [Zenith Skywing]!')}
              </div>
            </div>
          </div>
        </div>
      )}

      {modal?.type === 'inspect_zone' && (() => {
        const z = ZONE_MAP[modal.zoneId];
        if (!z) return null;
        const visited = hasVisitedZone(human, z.id);
        const playersInZone = state.players.filter((p) => NODE_MAP[p.nodeId]?.zoneId === z.id);
        const zoneMonsters = z.monsterIds.map((mid) => MONSTERS.find((m) => m.id === mid)).filter((m): m is NonNullable<typeof m> => Boolean(m));
        const zoneLoreTaglines: Record<string, string> = {
          z_dawn: '“สายลมทะเลและเสียงระฆังท่าเรือคือจุดเริ่มต้นของทุกตำนาน — ที่ซึ่งนักผจญภัยหน้าใหม่ก้าวเท้าแรกสู่เกาะลึกลับ”',
          z_iron: '“เสียงค้อนเหล็กกึกก้องท่ามกลางขุนเขาควันไฟ ว่ากันว่าเกราะศิลาและศาสตราวุธที่แกร่งที่สุดในทวีปถูกตีขึ้นที่นี่”',
          z_obsidian: '“แผ่นดินที่ถูกแผดเผาด้วยธารลาวาและเสียงคำรามแห่งลานประลอง — มีเพียงผู้กล้าที่ยอมเดิมพันด้วยเปลวเพลิงเท่านั้นจึงจะได้ครอบครองพลังระดับ Epic”',
          z_aetherion: '“ราชธานีทองคำศูนย์กลางแห่งทวีป ที่ซึ่งพระราชาประทับรอผู้ครอบครองผนึกทั้งสี่... แต่เงามืดใต้บัลลังก์กำลังกระซิบความลับอันน่าสะพรึง”',
          z_frost: '“ยอดเขาน้ำแข็งนิรันดร์และหลุมอุกกาบาตที่ฟากฟ้าเคยร่วงหล่น พลังเวทมนตร์โบราณยังคงสะท้อนก้องในสายลมเหมันต์”',
          z_lunaris: '“ป่าคริสตัลสีม่วงที่อาบแสงจันทร์ตลอดกาล เหล่าเอลฟ์ผู้พิทักษ์ซ่อนศาสตร์แห่งการสะท้อนและเวทลวงตาไว้ใต้ร่มเงา”',
          z_mirage: '“ทะเลทรายทองคำแห่งภาพลวงตาและโอเอซิสตลาดมืด ทุกย่างก้าวอาจนำพาสู่มหาสมบัติหรือกับดักของพ่อค้าเร่ผู้ลึกลับ”',
          z_coral: '“หมู่บ้านกลางอ่าวปะการังน้ำใสแจ๋ว เสียงคลื่นซัดพาหีบสมบัติและเรื่องเล่าจากขอบทะเลมาสู่นักเดินทางผู้แสวงโชค”',
        };
        const tagline = zoneLoreTaglines[z.id] ?? `“${z.desc}”`;

        return (
          <div className="modal-backdrop" onClick={() => setModal(null)}>
            <div className="modal-box" style={{ maxWidth: 560, borderColor: visited ? z.color : '#64748b' }} onClick={(e) => e.stopPropagation()}>
              <div className="modal-header">
                <div className="modal-title" style={{ color: visited ? z.color : '#e2e8f0' }}>
                  {visited ? z.icon : '❓'} {z.name} — {z.thaiName}
                </div>
                <button className="btn btn-sm btn-ghost" onClick={() => setModal(null)}>ปิด</button>
              </div>

              <div style={{ display: 'flex', gap: 16, alignItems: 'center', marginBottom: 14 }}>
                <img
                  src={getCityCastleSprite(z.id)}
                  alt={z.name}
                  style={{
                    width: 112,
                    height: 112,
                    objectFit: 'contain',
                    flexShrink: 0,
                    filter: visited
                      ? `drop-shadow(0 0 12px ${z.color})`
                      : 'grayscale(0.55) brightness(0.8) drop-shadow(0 4px 10px rgba(0,0,0,0.9))',
                  }}
                />
                <div style={{ flex: 1 }}>
                  <span
                    className="pill"
                    style={{
                      fontSize: 11.5,
                      marginBottom: 8,
                      display: 'inline-block',
                      borderColor: visited ? '#34d399' : '#94a3b8',
                      color: visited ? '#6ee7b7' : '#cbd5e1',
                    }}
                  >
                    {visited ? '✅ เคยสำรวจเขตนี้แล้ว' : '🔒 ดินแดนปริศนา (ยังไม่เคยเดินทางมาถึง)'}
                  </span>
                  <p style={{ fontSize: 13.5, color: '#fef08a', fontStyle: 'italic', lineHeight: 1.55, marginBottom: 6 }}>
                    {tagline}
                  </p>
                  <p style={{ fontSize: 12.5, color: '#cbd5e1', lineHeight: 1.5 }}>
                    {z.desc}
                  </p>
                </div>
              </div>

              {!visited ? (
                <div
                  className="panel"
                  style={{
                    borderColor: 'rgba(148, 163, 184, 0.35)',
                    background: 'rgba(9, 15, 29, 0.85)',
                    fontSize: 12.5,
                    color: '#94a3b8',
                    lineHeight: 1.55,
                  }}
                >
                  <div>🔒 <strong style={{ color: '#e2e8f0' }}>แผนที่ภายในเขตนี้ยังถูกหมอกปริศนาปกคลุม</strong></div>
                  <div style={{ marginTop: 4 }}>
                    • เส้นทางเชื่อมต่อจากเขตนี้: {z.connectedZones.map((cz) => `${ZONE_MAP[cz]?.icon ?? ''} ${ZONE_MAP[cz]?.name ?? cz}`).join(' · ')}
                  </div>
                  <div style={{ marginTop: 4, color: '#fde68a' }}>
                    💡 ออกเดินทางข้ามประตูชายแดน หรือใช้การ์ดบินเพื่อมาเยือนเขตนี้ครั้งแรก แล้วจะสามารถเปิดดูแผนที่ภายในได้!
                  </div>
                </div>
              ) : (
                <div className="panel" style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 14 }}>
                  <div style={{ fontSize: 12.5, color: '#cbd5e1' }}>
                    🔗 <strong>เขตที่เชื่อมต่อ:</strong>{' '}
                    {z.connectedZones.map((cz) => `${ZONE_MAP[cz]?.icon ?? ''} ${ZONE_MAP[cz]?.name ?? cz}`).join(' · ')}
                  </div>
                  {zoneMonsters.length > 0 && (
                    <div style={{ fontSize: 12.5, color: '#fca5a5' }}>
                      ⚔️ <strong>มอนสเตอร์ประจำเขต:</strong>{' '}
                      {zoneMonsters.map((m) => `${m.icon} ${m.name} (Tier ${m.tier})`).join(' · ')}
                    </div>
                  )}
                  <div style={{ fontSize: 12.5, color: '#7dd3fc' }}>
                    👥 <strong>ผู้เล่นในเขตนี้ ({playersInZone.length}):</strong>{' '}
                    {playersInZone.length === 0
                      ? 'ไม่มีผู้เล่นอยู่ในเขตนี้'
                      : playersInZone.map((p) => (p.isHuman ? `${p.name} (คุณ)` : p.name.split(' ')[0])).join(', ')}
                  </div>
                  {state.activeServerEvent && NODE_MAP[state.activeServerEvent.locationNode]?.zoneId === z.id && (
                    <div style={{ fontSize: 12.5, color: '#fde047', fontWeight: 700 }}>
                      🔥 กำลังมี Server Event: {state.activeServerEvent.icon} {state.activeServerEvent.name}!
                    </div>
                  )}
                </div>
              )}

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 14 }}>
                <button className="btn btn-ghost" onClick={() => setModal(null)}>ปิด</button>
                {visited && (
                  <button
                    className="btn btn-roll"
                    onClick={() => {
                      sfx.playClick();
                      setViewingZoneId(z.id);
                      setViewMode('zone');
                      setModal(null);
                    }}
                  >
                    🗺️ เข้าดูแผนที่ภายใน {z.name}
                  </button>
                )}
              </div>
            </div>
          </div>
        );
      })()}

      {modal?.type === 'inspect_node' && (() => {
        const node = NODE_MAP[modal.nodeId];
        if (!node) return null;
        const playersHere = state.players.filter((p) => p.nodeId === node.id);
        const isMini = state.activeMiniEventCity === node.id;
        const isEventHere = state.activeServerEvent?.locationNode === node.id;
        const cityVisited = node.kind === 'city' ? human.visitedCities.includes(node.id) : true;
        const UNVISITED_CITY_LORE: Record<string, string> = {
          port_dawn: '“เสียงคลื่นซัดท่าเรือยามรุ่งสาง จุดเริ่มต้นของนักล่าการ์ดและเรือสินค้าแห่งสายลม...”',
          ironforge: '“เสียงค้อนเหล็กกึกก้องจากขุนเขาแดงฉาน ว่ากันว่าเป็นแหล่งหลอมศาสตรากายภาพและเกราะอันไร้เทียมทาน...”',
          obsidian: '“เปลวลาวาเดือดพล่านรอบสังเวียนโบราณ ดินแดนต้องห้ามที่ซ่อนพลังระดับ Epic และมังกรบรรพกาล...”',
          aetherion: '“หอคอยสีทองใจกลางทวีป จุดศูนย์รวมแห่ง Nexus ที่เหล่าผู้กล้าต้องหวนคืนเพื่อขึ้นสู่จุดสูงสุด Zenith...”',
          frostspire: '“ป้อมน้ำแข็งบนยอดเขาที่ดวงดาวร่วงหล่น สายลมเยือกแข็งที่หล่อเลี้ยงศาสตร์เวทมนตร์โบราณ...”',
          lunaris: '“ป่าคริสตัลสีม่วงใต้แสงจันทร์นิรันดร์ วิหารลึกลับของจอมเวทและมนตร์สะท้อนกลับ...”',
          mirage: '“โดมทองคำกลางทะเลทรายลวงตา ตลาดมืดที่ข่าวลือว่าซ่อนการ์ดหายากและตะเกียงต้องมนตร์...”',
          coral_haven: '“หมู่บ้านกลางอ่าวปะการังสีมรกต แหล่งรวมลูกเต๋าเวทและนักเดินทางสายความเร็ว...”',
        };
        const CHURCH_LORE: Record<string, string> = {
          ch_dawn: '“แสงแรกแห่งรุ่งอรุณสาดส่องผ่านกระจกสีของวิหารริมท่า เสียงระฆังทองคำปลอบประโลมนักผจญภัยผู้เหนื่อยล้าที่เพิ่งก้าวเท้าขึ้นฝั่ง...”',
          ch_iron: '“โบสถ์หินแกรนิตที่ตั้งตระหง่านท่ามกลางไอร้อนจากโรงหลอม ช่างตีเหล็กและนักรบต่างมาภาวนาขอให้เกราะและจิตใจแข็งแกร่งดุจเหล็กกล้า...”',
          ch_obsidian: '“วิหารศักดิ์สิทธิ์ที่สร้างขึ้นจากศิลาภูเขาไฟ ท่ามกลางเถ้าถ่านและเปลวลาวา เปลวเทียนแห่งความหวังยังคงลุกโชติช่วงไม่เคยมอดดับ...”',
          ch_aetherion: '“มหาวิหารหลวงอันวิจิตรใจกลางนคร Aetherion สถานที่จารึกนามของเหล่าวีรชนผู้ได้รับพรจากแสงศักดิ์สิทธิ์ก่อนออกพิชิตชะตากรรม...”',
          ch_frost: '“โบสถ์ผลึกน้ำแข็งที่เรืองแสงอบอุ่นท่ามกลางพายุหิมะ เปลวไฟนิรันดร์บนแท่นบูชาช่วยปัดเป่าความหนาวเหน็บและเยียวยาบาดแผลทุกชนิด...”',
          ch_lunaris: '“วิหารเงียบสงบใต้ร่มเงาป่าคริสตัล แสงจันทร์สีเงินหลอมรวมกับบทสวดโบราณ ช่วยฟื้นฟูทั้งกายาและพลังเวทมนตร์ของผู้ศรัทธา...”',
          ch_mirage: '“วิหารโดมขาวข้างบ่อน้ำโอเอซิสกลางทะเลทรายอันร้อนระอุ ที่พักพิงอันร่มเย็นเพียงแห่งเดียวของนักเดินทางผู้ฝ่าพายุทรายลวงตา...”',
          ch_coral: '“โบสถ์ไม้สีขาวริมอ่าวปะการังสีมรกต เสียงคลื่นและลมทะเลขับกล่อมบทสวดภาวนา คุ้มครองเหล่านักเดินเรือให้แคล้วคลาดจากภัยทั้งปวง...”',
        };
        const kindDesc: Record<string, string> = {
          city: cityVisited
            ? 'เขตเมืองปลอดภัย (Safe Zone) — สามารถซื้อ/ขายการ์ด, พูดคุยกับ NPC และส่งเควสเมืองชิงรางวัลได้'
            : 'เขตเมืองลึกลับที่ยังไม่เคยสำรวจ — เสียงเล่าลือจากนักเดินทางเล่าขานถึงดินแดนแห่งนี้ไว้ว่า...',
          church: 'โบสถ์ศักดิ์สิทธิ์ (Sanctuary & Checkpoint) — แวะบันทึกจุดเกิดอัตโนมัติ, สวดภาวนาฟื้นฟู HP เต็ม 100% (50 G), รับพรจากบาทหลวง และรับเควสพิเศษได้!',
          road: 'ช่องทางเดินผจญภัย — มีโอกาส 50% เจอมอนสเตอร์ซุ่มโจมตี, 5% พ่อค้าเร่พเนจร, 1% พบ NPC เควสลับ หรือพักปลอดภัยรับ +15 G',
          monster: 'เขตมอนสเตอร์ป่า — เมื่อหยุดลงจะเข้าฉากต่อสู้ PvE ชนะได้รับ Gold และมีโอกาสดรอปการ์ด Common/Rare',
          treasure: 'จุดหีบสมบัติ — เปิดหีบรับเงินรางวัล 90–170 G ทันที!',
          mystery: 'จุดเหตุการณ์ปริศนา — สุ่มพบพ่อค้าเร่, ช่างทำลูกเต๋า, บ่อน้ำพุฟื้น HP, การ์ด Rare หรือกับดัก',
          warp: `ประตูวาร์ปโบราณ — จ่าย 40 G เพื่อวาร์ปข้ามทวีปไปยัง ${node.warpTarget ? NODE_MAP[node.warpTarget].name : 'อีกฝั่ง'} ทันที`,
          border: `ประตูข้ามเขตแดน (Zone Border Gate) — เดินผ่านจุดนี้เพื่อข้ามเข้าสู่เขต ${node.leadsToZone ? ZONE_MAP[node.leadsToZone].name : 'ข้างเคียง'}!`,
          event: 'ลานประลองกิจกรรมระดับเซิร์ฟเวอร์ (Event Arena) — จุดเกิดของ World Boss และ Server Events!',
        };

        return (
          <div className="modal-backdrop" onClick={() => setModal(null)}>
            <div className="modal-box" style={{ maxWidth: 580 }} onClick={(e) => e.stopPropagation()}>
              <div className="modal-header">
                <div className="modal-title">
                  {node.icon} {node.name} {node.thaiName ? <span style={{ fontSize: 13, color: 'var(--text-dim)' }}>({node.thaiName})</span> : null}
                  {node.kind === 'city' && !cityVisited && (
                    <span className="pill" style={{ marginLeft: 8, fontSize: 11, borderColor: '#f59e0b', color: '#fde68a' }}>🔒 ยังไม่เคยไป</span>
                  )}
                </div>
                <button className="btn btn-sm btn-ghost" onClick={() => setModal(null)}>ปิด</button>
              </div>

              <p style={{ fontSize: 13.5, color: '#cbd5e1', marginBottom: 12, lineHeight: 1.5 }}>{kindDesc[node.kind]}</p>

              {(() => {
                const roadMark = state.roadNpcMarkers?.find((m) => m.nodeId === node.id);
                if (!roadMark) return null;
                return (
                  <div className="panel" style={{ borderColor: '#facc15', background: 'rgba(88,28,135,0.28)', marginBottom: 10 }}>
                    <strong style={{ color: '#fef08a' }}>❓ พบเครื่องหมาย NPC ปริศนาบนทางเดิน!</strong>
                    <p style={{ fontSize: 13, color: '#e2e8f0', marginTop: 4 }}>
                      มี NPC พเนจรปรากฏตัวอยู่ที่ช่องนี้ — รีบเดินมาหยุดที่นี่ก่อนจะหายไป!
                    </p>
                  </div>
                );
              })()}

              {node.kind === 'church' && (
                <div className="panel" style={{ borderColor: 'rgba(251,191,36,0.55)', background: 'rgba(24,20,44,0.85)', marginBottom: 10 }}>
                  <p style={{ fontSize: 14, color: '#fef08a', fontStyle: 'italic', lineHeight: 1.65, marginBottom: 8 }}>
                    {CHURCH_LORE[node.id] || '“สถานที่ศักดิ์สิทธิ์อันเงียบสงบ แสงแห่งความศรัทธาโอบกอดเหล่านักเดินทางผู้เหนื่อยล้า...”'}
                  </p>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6, fontSize: 12, color: '#cbd5e1' }}>
                    <span>✝️ ผู้ดูแลวิหาร: <strong style={{ color: '#fde68a' }}>บาทหลวงลูเชียน (Father Lucian)</strong></span>
                    {human.lastChurchId === node.id && (
                      <span className="pill" style={{ borderColor: '#34d399', color: '#6ee7b7', fontSize: 11 }}>
                        📌 จุดบันทึกเกิดปัจจุบันของคุณ
                      </span>
                    )}
                  </div>
                </div>
              )}

              {node.kind === 'city' && !cityVisited && (
                <div className="panel" style={{ borderColor: 'rgba(245,158,11,0.55)', background: 'rgba(15,23,42,0.88)', marginBottom: 10 }}>
                  <p style={{ fontSize: 14, color: '#fef08a', fontStyle: 'italic', lineHeight: 1.65, marginBottom: 8 }}>
                    {UNVISITED_CITY_LORE[node.id] || '“ดินแดนลึกลับที่ยังรอการค้นพบจากนักผจญภัยผู้กล้า...”'}
                  </p>
                  <div style={{ fontSize: 12, color: '#94a3b8' }}>
                    🧭 เดินทางมาถึงเมืองนี้ (หรือใช้การ์ด Unique <strong>[Zenith Skywing]</strong>) เพื่อปลดล็อกข้อมูลร้านค้า, เรทดรอป และเควสประจำเมือง!
                  </div>
                </div>
              )}

              {isEventHere && state.activeServerEvent && (
                <div className="panel" style={{ borderColor: '#ef4444', marginBottom: 10 }}>
                  <strong style={{ color: '#fde047' }}>{state.activeServerEvent.icon} Server Event กำลังทำงาน: {state.activeServerEvent.name}</strong>
                  <p style={{ fontSize: 12.5, marginTop: 4 }}>{state.activeServerEvent.desc}</p>
                  {state.activeServerEvent.id === 'world_boss' && (
                    <div style={{ fontSize: 12.5, color: '#fca5a5', marginTop: 4 }}>❤️ HP บอสคงเหลือ: {state.activeServerEvent.bossHp} / {WORLD_BOSS.maxHp}</div>
                  )}
                </div>
              )}

              {node.kind === 'city' && cityVisited && node.rates && (
                <div className="panel" style={{ marginBottom: 10 }}>
                  <div style={{ fontSize: 12.5, marginBottom: 6 }}>
                    🏪 <strong>เรตร้านค้า:</strong> Common {Math.round(node.rates.common * 100)}% · Rare {Math.round(node.rates.rare * 100)}% · Epic {Math.round(node.rates.epic * 100)}%
                    {node.specialty && <> | ⭐ <strong>สายเด่น:</strong> {node.specialty.join(', ')}</>}
                  </div>
                  {isMini && node.miniEvent && (
                    <div style={{ fontSize: 12.5, color: '#fde68a', marginBottom: 6 }}>✨ <strong>Mini-Event:</strong> {node.miniEvent.name} — {node.miniEvent.desc}</div>
                  )}
                  {(() => {
                    const cq = getCityQuest(state, node.id);
                    if (!cq) return null;
                    const discovered =
                      isCityQuestDiscovered(state, node.id) ||
                      human.activeQuests.includes(cq.id) ||
                      human.completedQuests.includes(cq.id);
                    if (!discovered) {
                      return (
                        <div style={{ fontSize: 12.5, color: '#94a3b8' }}>
                          📜 <strong>เควสประจำเมือง:</strong> ❓ ซ่อนอยู่ (ต้องเดินทางมาที่ {node.name} แล้วเปิดแท็บ <em>📜 เควสเมือง</em> จึงจะเห็นรายละเอียด)
                        </div>
                      );
                    }
                    return (
                      <div style={{ fontSize: 12.5, color: '#cbd5e1' }}>
                        📜 <strong>เควสเมือง ({cq.title}):</strong> {cq.steps?.length ?? 1} ขั้นตอน → รางวัล <strong style={{ color: '#eab308' }}>[{getCard(cq.rewardCardId).name}]</strong> (เหลือ {state.cardRemaining[cq.rewardCardId]}/{getCard(cq.rewardCardId).limit})
                      </div>
                    );
                  })()}
                </div>
              )}

              <div className="panel" style={{ marginBottom: 12 }}>
                <strong style={{ fontSize: 12.5, color: 'var(--gold-light)' }}>👥 ผู้เล่นที่อยู่บนช่องนี้ ({playersHere.length}):</strong>
                {playersHere.length === 0 ? (
                  <div style={{ fontSize: 12, color: 'var(--text-dim)', marginTop: 4 }}>ไม่มีผู้เล่นอยู่บนช่องนี้</div>
                ) : (
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 6 }}>
                    {playersHere.map((p) => {
                      const ph = getHeroByAvatarOrId(p.avatar);
                      return (
                        <button
                          key={p.id}
                          className="btn btn-sm btn-ghost"
                          style={{ display: 'inline-flex', alignItems: 'center', gap: 6, borderColor: `${ph.color}66` }}
                          onClick={() => setModal({ type: 'inspect_player', playerId: p.id })}
                        >
                          <img src={getAvatarSprite(p.avatar)} alt={p.name} width={22} height={22} style={{ filter: `drop-shadow(0 0 4px ${ph.color})` }} />
                          <span style={{ color: ph.color }}>{p.name}</span> (❤️{p.hp})
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {node.kind === 'city' && cur.isHuman && human.nodeId === node.id && state.phase !== 'STEP_MOVE' && (
                <button className="btn btn-city" onClick={() => setModal({ type: 'city', cityId: node.id })}>
                  🏙️ เปิดหน้าต่างเมือง {node.name}
                </button>
              )}
            </div>
          </div>
        );
      })()}

      {modal?.type === 'inspect_player' && (() => {
        const target = state.players.find((p) => p.id === modal.playerId);
        if (!target) return null;
        const hero = getHeroByAvatarOrId(target.avatar);
        const publicSpecials = target.collection.filter((id) => ['unique', 'legend'].includes(getCard(id).rarity));
        const aiDesc: Record<string, string> = {
          COLLECTOR: 'สายสะสม (Collector) — เน้นทำเควสเมืองเก็บ Unique Card และป้องกันตัว',
          HUNTER: 'สายล่า (Hunter) — เน้นเด็คต่อสู้แรงและใช้เวทแกล้ง/ดักปล้นคู่แข่ง',
          TYCOON: 'สายพ่อค้า (Tycoon) — เน้นฟาร์มเงิน วนช้อป Epic และทุ่มประมูล Legend',
        };

        return (
          <div className="modal-backdrop" onClick={() => setModal(null)}>
            <div className="modal-box" style={{ maxWidth: 560, borderColor: `${hero.color}88` }} onClick={(e) => e.stopPropagation()}>
              <div className="modal-header">
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <img
                    src={getHeroPoseSprite(target.avatar, 'idle')}
                    alt={target.name}
                    width={76}
                    height={76}
                    style={{ objectFit: 'contain', filter: `drop-shadow(0 0 11px ${hero.color}) drop-shadow(0 4px 6px rgba(0,0,0,0.88))` }}
                  />
                  <div>
                    <div className="modal-title" style={{ color: hero.color }}>
                      {target.name} {target.isHuman ? '(คุณ)' : '(AI คู่แข่ง)'}
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--text-dim)' }}>
                      {hero.name}, {hero.title} ({hero.thaiTitle}) · {hero.roleLabel}
                    </div>
                  </div>
                </div>
                <button className="btn btn-sm btn-ghost" onClick={() => setModal(null)}>ปิด</button>
              </div>

              {(() => {
                const liveB =
                  state.activeBattle &&
                  !state.activeBattle.winner &&
                  (state.activeBattle.player.id === target.id || state.activeBattle.enemyPlayerId === target.id)
                    ? state.activeBattle
                    : null;
                if (target.engagedBattle) {
                  return (
                    <div
                      style={{
                        marginBottom: 12,
                        padding: '10px 14px',
                        borderRadius: 12,
                        background: 'rgba(127, 29, 29, 0.42)',
                        border: '1.5px solid rgba(239, 68, 68, 0.72)',
                        color: '#fef08a',
                        fontSize: 13.5,
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: 10,
                        flexWrap: 'wrap',
                      }}
                    >
                      <span>
                        ⚔️ <strong>กำลังติดพันการต่อสู้:</strong> {target.engagedBattle.monsterIcon} {target.engagedBattle.monsterName}
                      </span>
                      <strong style={{ color: '#fca5a5' }}>
                        ❤️ HP มอนสเตอร์: {target.engagedBattle.monsterHp}/{target.engagedBattle.monsterMaxHp}
                      </strong>
                    </div>
                  );
                }
                if (liveB) {
                  const foeName =
                    liveB.player.id === target.id ? liveB.enemy.name : liveB.player.name;
                  return (
                    <div
                      style={{
                        marginBottom: 12,
                        padding: '10px 14px',
                        borderRadius: 12,
                        background: 'rgba(127, 29, 29, 0.42)',
                        border: '1.5px solid rgba(239, 68, 68, 0.72)',
                        color: '#fef08a',
                        fontSize: 13.5,
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: 10,
                        flexWrap: 'wrap',
                      }}
                    >
                      <span>
                        ⚔️ <strong>กำลังตะลุมบอนอยู่ตอนนี้:</strong> vs {foeName}
                      </span>
                      <strong style={{ color: '#fca5a5' }}>
                        🔥 Turn {Math.min(liveB.turn, liveB.maxTurns)}/{liveB.maxTurns}
                      </strong>
                    </div>
                  );
                }
                if (target.engagedPvp) {
                  const pvpOpp = state.players.find((p) => p.id === target.engagedPvp?.opponentId);
                  return (
                    <div
                      style={{
                        marginBottom: 12,
                        padding: '10px 14px',
                        borderRadius: 12,
                        background: 'rgba(127, 29, 29, 0.42)',
                        border: '1.5px solid rgba(239, 68, 68, 0.72)',
                        color: '#fef08a',
                        fontSize: 13.5,
                      }}
                    >
                      ⚔️ <strong>กำลังติดพันดวล PvP:</strong> vs {pvpOpp?.name ?? 'ผู้เล่นอื่น'} (รอสู้ต่อเทิร์นถัดไป)
                    </div>
                  );
                }
                return null;
              })()}

              <div className="panel" style={{ borderColor: `${hero.color}55`, fontSize: 12.5, marginBottom: 10 }}>
                <strong style={{ color: hero.color }}>✦ Passive — {hero.passiveName}:</strong> {hero.passiveDesc}
              </div>

              {!target.isHuman && aiDesc[target.archetype] && (
                <p style={{ fontSize: 12.5, color: 'var(--text-dim)', marginBottom: 10 }}>{aiDesc[target.archetype]}</p>
              )}

              <div className="panel" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, fontSize: 13, marginBottom: 10 }}>
                <div>❤️ HP: <strong>{target.hp} / {target.maxHp}</strong></div>
                <div>💰 เงินทุน: <strong style={{ color: '#fcd34d' }}>{target.gold} G</strong></div>
                <div>📍 ตำแหน่ง: <strong>{NODE_MAP[target.nodeId].name}</strong></div>
                <div>🏆 ค่าชื่อเสียง (Fame): <strong style={{ color: '#fcd34d' }}>🌟 {getPlayerScore(target)}</strong></div>
                <div>⚔️ ชนะศึกทั้งหมด: <strong>{target.stats.battlesWon}</strong> (PvP: {target.stats.pvpWon})</div>
                {target.isHuman && (
                  <div>📚 การ์ดในเด็ค / เวท: <strong>{target.battleDeck.length} / {target.spellPocket.length + target.dicePocket.length} ใบ</strong></div>
                )}
              </div>

              {/* Public Unique / Legend Cards (always visible per Greed Island / JNZ rules) */}
              <div className="panel" style={{ marginBottom: 10 }}>
                <strong style={{ fontSize: 12.5, color: 'var(--gold-light)' }}>
                  ★ การ์ด Unique / Legend ที่ถือครอง ({publicSpecials.length}/{state.winTarget}):
                </strong>
                {publicSpecials.length === 0 ? (
                  <div style={{ fontSize: 12, color: 'var(--text-dim)', marginTop: 4 }}>ยังไม่มีการ์ด Unique หรือ Legend</div>
                ) : (
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 6 }}>
                    {publicSpecials.map((id, i) => {
                      const c = getCard(id);
                      return (
                        <button
                          key={`${id}-${i}`}
                          className={`tier-pill tier-${c.rarity}`}
                          style={{ cursor: 'pointer', padding: '3px 8px', fontSize: 11.5 }}
                          onClick={() => setModal({ type: 'inspect_card', cardId: id })}
                        >
                          {c.rarity === 'legend' ? '🔴' : '🟡'} {c.name}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Fog of War for rivals (AI & other players) vs Full Details for own hero */}
              {target.id === human.id ? (
                <div style={{ display: 'flex', gap: 8 }}>
                  <button className="btn btn-binder" onClick={() => setModal({ type: 'binder' })}>📘 เปิดดูสมุด Binder ของคุณ</button>
                </div>
              ) : (
                <div className="panel" style={{ borderColor: 'rgba(148,163,184,0.3)', color: 'var(--text-dim)', fontSize: 12.5 }}>
                  🔒 <strong>ข้อมูลลับของคู่แข่ง:</strong> รายชื่อการ์ดใน Battle Deck, Spell Pocket และ Dice Cards ถูกซ่อนไว้
                  <br />
                  💡 <em>เคล็ดลับ: ใช้การ์ดเวท <strong>[Scout Eye]</strong> เพื่อส่องดูการ์ดลับในมือของ {target.name}!</em>
                </div>
              )}
            </div>
          </div>
        );
      })()}

      {modal?.type === 'npc_special_event' && (() => {
        const k = modal.kind;
        const meta = {
          arena_summon: {
            title: '🏟️ GRAND ARENA SUMMON — ผู้คุมลานประลองอัญเชิญทั้งเกาะ!',
            npcName: 'Arena Herald Magnus',
            portrait: '/assets/npcs/npc_blademaster.jpg',
            color: '#ef4444',
            quote: '“เสียงแตรแห่งโคลอสเซียมดังขึ้นแล้ว! ข้าขออัญเชิญนักผจญภัยทุกคนบนเกาะมารวมตัวที่ Event Arena — เจ้ากล้าลงประลองชิงการ์ดระดับตำนานหรือไม่?!”',
          },
          blessing: {
            title: '🧙‍♀️ SHRINE OF BLESSINGS — นักพยากรณ์ผู้ประทานพร',
            npcName: 'Oracle Seraphina',
            portrait: '/assets/npcs/npc_oracle.jpg',
            color: '#38bdf8',
            quote: '“ดวงดาวส่องนำทางเจ้ามาพบข้า... จงเลือกพรแห่งพลัง 1 ประการเพื่อเสริมแกร่งให้การเดินทางของเจ้า!”',
          },
          trickster: {
            title: '🃏 CHAOS TRICKSTER — ตัวตลกจอมป่วนแห่งมิติ',
            npcName: 'Jester Vex',
            portrait: '/assets/npcs/npc_zahir.jpg',
            color: '#f97316',
            quote: '“ฮิฮิฮิ! วันนี้ข้าเบื่อเหลือเกิน อยากให้ข้าแกล้งสาปคู่แข่งอันดับ 1 หรือเจ้าจะลองเสี่ยงเปิดกล่องปริศนา 50/50 ล่ะ?!”',
          },
          blacksmith: {
            title: '⚒️ MASTER FORGE — ช่างตีเหล็กพเนจร',
            npcName: 'Master Forger Borin',
            portrait: '/assets/npcs/npc_borin.jpg',
            color: '#f59e0b',
            quote: '“ไฟเตาหลอมข้ากำลังร้อนได้ที่! จ่ายเพียง 140 G ข้าจะตีการ์ดระดับ Rare/Epic รุ่นใหม่ให้เจ้าเดี๋ยวนี้ หรือรับเกราะเสริมฟรีก็ได้!”',
          },
          alchemist: {
            title: '🧪 RIFT ALCHEMIST — นักเล่นแร่แปรธาตุปริศนา',
            npcName: 'Alchemist Eline',
            portrait: '/assets/npcs/npc_eline.jpg',
            color: '#10b981',
            quote: '“ข้าเพิ่งปรุงน้ำยาวิเศษเสร็จใหม่ๆ! เจ้าจะดื่มเพื่อรับพลังและการ์ดใหม่ หรือจะปาขวดยาพิษใส่คู่แข่งทุกคนบนเกาะดีล่ะ?”',
          },
        }[k];

        const leaderAi = state.players
          .filter((p) => !p.isHuman)
          .slice()
          .sort((a, b) => getPlayerScore(b) - getPlayerScore(a))[0];

        return (
          <div className="modal-backdrop">
            <div className="modal-box" style={{ maxWidth: 580, borderColor: meta.color }}>
              <div className="modal-header">
                <div className="modal-title" style={{ color: meta.color }}>{meta.title}</div>
              </div>
              <div style={{ display: 'flex', gap: 14, alignItems: 'center', marginBottom: 14 }}>
                <img
                  src={meta.portrait}
                  alt={meta.npcName}
                  style={{ width: 88, height: 96, borderRadius: 12, objectFit: 'cover', border: `2px solid ${meta.color}`, flexShrink: 0 }}
                />
                <div>
                  <strong style={{ color: '#fef08a', fontSize: 14.5 }}>{meta.npcName}</strong>
                  <p style={{ fontSize: 13.5, color: '#e2e8f0', fontStyle: 'italic', lineHeight: 1.55, marginTop: 4 }}>
                    {meta.quote}
                  </p>
                </div>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {k === 'arena_summon' && (
                  <>
                    <button
                      className="btn btn-roll"
                      onClick={() => {
                        sfx.playFanfare();
                        state.players.forEach((pl) => {
                          movePlayerToNode(state, pl, 'n_arena');
                          if (pl.hp < Math.round(pl.maxHp * 0.7)) {
                            pl.hp = Math.round(pl.maxHp * 0.7);
                          }
                        });
                        focusNodeZone('n_arena', true);
                        logEvent(state, `🏟️ [Arena Summon] ผู้เล่นทุกคนถูกอัญเชิญมายัง Event Arena! เปิดทัวร์นาเมนต์แพ้คัดออกหาที่ 1!`, 'event');
                        const seeded = state.players.map((p) => p.id).sort(() => Math.random() - 0.5);
                        const matches =
                          seeded.length <= 2
                            ? [{ id: 'final', roundLabel: '🏆 รอบชิงชนะเลิศ (GRAND FINAL)', p1Id: seeded[0] ?? null, p2Id: seeded[1] ?? null, winnerId: null }]
                            : seeded.length === 3
                            ? [
                                { id: 'sf1', roundLabel: '⚔️ รอบรองชนะเลิศ (SEMI-FINAL)', p1Id: seeded[0], p2Id: seeded[1], winnerId: null },
                                { id: 'final', roundLabel: '🏆 รอบชิงชนะเลิศ (GRAND FINAL)', p1Id: null, p2Id: seeded[2], winnerId: null },
                              ]
                            : [
                                { id: 'sf1', roundLabel: '⚔️ รอบรองชนะเลิศ คู่ที่ 1', p1Id: seeded[0], p2Id: seeded[1], winnerId: null },
                                { id: 'sf2', roundLabel: '⚔️ รอบรองชนะเลิศ คู่ที่ 2', p1Id: seeded[2], p2Id: seeded[3], winnerId: null },
                                { id: 'final', roundLabel: '🏆 รอบชิงชนะเลิศ (GRAND FINAL)', p1Id: null, p2Id: null, winnerId: null },
                              ];
                        setArenaTournament({ fromScroll: false, matches, currentMatchIdx: 0 });
                        setModal({ type: 'arena_lobby', fromScroll: false });
                        rerender();
                      }}
                    >
                      ⚔️ รวมพลที่ Event Arena & เปิดศึกดวลผู้เล่นชิงแชมป์! (+250 G · 🌟 +100 Fame · การ์ดแรร์)
                    </button>
                    <button
                      className="btn btn-ghost"
                      onClick={() => {
                        sfx.playCoin();
                        state.players.forEach((pl) => movePlayerToNode(state, pl, 'n_arena'));
                        human.gold += 60;
                        focusNodeZone('n_arena', true);
                        logEvent(state, `🏟️ [Arena Summon] ผู้เล่นทุกคนถูกดึงมาที่ Event Arena! คุณเลือกชมการประลอง (+60 G)`, 'gold');
                        setModal(null);
                        finishHumanTurn();
                      }}
                    >
                      🎟️ รวมพลที่ Arena แต่ขอชมเฉยๆ (+60 G)
                    </button>
                  </>
                )}

                {k === 'blessing' && (
                  <>
                    <button
                      className="btn btn-binder"
                      onClick={() => {
                        sfx.playHeal(true);
                        human.buffs.battleBonusAura += 2;
                        human.hp = Math.min(human.maxHp, human.hp + 25);
                        awardFame(state, human, 15, 'อีเวนต์พรแห่งนักพยากรณ์');
                        logEvent(state, `⚡ [NPC Buff] คุณรับพรแห่งออร่า: +25 HP และศึกหน้าเริ่มพร้อม +2 Aura!`, 'gold');
                        setModal(null);
                        finishHumanTurn();
                      }}
                    >
                      ⚡ พรแห่งออร่า — ฟื้น +25 HP & ศึกถัดไปเริ่มพร้อม +2 Aura!
                    </button>
                    <button
                      className="btn btn-city"
                      onClick={() => {
                        sfx.playShield();
                        human.buffs.battleShield += 30;
                        human.buffs.battleWard += 25;
                        awardFame(state, human, 15, 'อีเวนต์พรแห่งเกราะศักดิ์สิทธิ์');
                        logEvent(state, `🛡️ [NPC Buff] คุณรับพรแห่งเกราะศักดิ์สิทธิ์: ศึกหน้าเริ่มพร้อม +30 Shield & +25 Barrier!`, 'gold');
                        setModal(null);
                        finishHumanTurn();
                      }}
                    >
                      🛡️ พรแห่งเกราะศักดิ์สิทธิ์ — ศึกถัดไปเริ่มพร้อม +30 Shield & +25 Barrier!
                    </button>
                    <button
                      className="btn btn-roll"
                      onClick={() => {
                        sfx.playHeal(true);
                        human.buffs.diceBonus += 4;
                        human.hp = human.maxHp;
                        awardFame(state, human, 15, 'อีเวนต์พรแห่งสายลม');
                        logEvent(state, `🥾 [NPC Buff] คุณรับพรแห่งสายลม: ฟื้น HP เต็ม 100% & เทิร์นหน้าทอยลูกเต๋า +4 ก้าว!`, 'gold');
                        setModal(null);
                        finishHumanTurn();
                      }}
                    >
                      🥾 พรแห่งสายลม — ฟื้น HP เต็ม 100% & เทิร์นหน้าทอยลูกเต๋า +4 ก้าว!
                    </button>
                  </>
                )}

                {k === 'trickster' && (
                  <>
                    {leaderAi && (
                      <button
                        className="btn btn-danger"
                        onClick={() => {
                          sfx.playAlert();
                          leaderAi.buffs.bound = true;
                          leaderAi.buffs.battleStartPoison += 4;
                          const stolen = Math.min(80, leaderAi.gold);
                          leaderAi.gold -= stolen;
                          human.gold += stolen;
                          logEvent(state, `😈 [NPC Debuff] ตัวตลกสาปผู้นำ ${leaderAi.name}: ล็อกขาเทิร์นหน้า + ติดพิษศึกหน้า และยึดทอง +${stolen} G ให้คุณ!`, 'event');
                          setModal(null);
                          finishHumanTurn();
                        }}
                      >
                        😈 แกล้งผู้นำอันดับ 1 ({leaderAi.name.split(' ')[0]}) — ล็อกขา + สาปพิษ + ยึด 80 G!
                      </button>
                    )}
                    <button
                      className="btn btn-roll"
                      onClick={() => {
                        if (Math.random() < 0.55) {
                          const pool = ['R34', 'R35', 'E07', 'E08', 'S16'];
                          const cid = pool[Math.floor(Math.random() * pool.length)];
                          const c = getCard(cid);
                          sfx.playFanfare();
                          grantCardToPlayer(state, human, cid, true);
                          logEvent(state, `🎁 [Trickster Box] ดวงเฮง! คุณเปิดกล่องปริศนาได้รับการ์ดใหม่ [${c.name}]!`, 'gold');
                          setModal({ type: 'battle_reward', title: '🎁 โชคเข้าข้างจากกล่องปริศนา!', subtitle: 'ตัวตลกมอบการ์ดใหม่สุดแรร์ให้คุณ!', gold: 0, cardId: cid });
                          rerender();
                        } else {
                          sfx.playAlert();
                          human.buffs.bound = true;
                          human.hp = Math.max(10, human.hp - 15);
                          logEvent(state, `💥 [Trickster Prank] โดนแกล้ง! กล่องระเบิดควัน: เสีย 15 HP และติดโซ่ล็อกขาเทิร์นหน้า!`, 'warn');
                          setModal(null);
                          finishHumanTurn();
                        }
                      }}
                    >
                      🎲 เสี่ยงดวงเปิดกล่องปริศนา (55% การ์ดใหม่ Rare/Epic · 45% โดนแกล้ง Debuff!)
                    </button>
                    <button
                      className="btn btn-ghost"
                      onClick={() => {
                        sfx.playClick();
                        setModal(null);
                        finishHumanTurn();
                      }}
                    >
                      👋 ไม่ไว้ใจตัวตลก — เดินผ่านไปอย่างปลอดภัย
                    </button>
                  </>
                )}

                {k === 'blacksmith' && (
                  <>
                    <button
                      className="btn btn-roll"
                      disabled={human.gold < 140}
                      onClick={() => {
                        human.gold -= 140;
                        const pool = ['R34', 'R35', 'E07', 'E08', 'S16'];
                        const cid = pool[Math.floor(Math.random() * pool.length)];
                        const c = getCard(cid);
                        sfx.playCoin();
                        grantCardToPlayer(state, human, cid, true);
                        logEvent(state, `⚒️ [Master Forge] จ่าย 140 G ตีการ์ดใหม่ [${c.name}] สำเร็จ!`, 'gold');
                        setModal({ type: 'battle_reward', title: '⚒️ ตีการ์ดใหม่สำเร็จ!', subtitle: 'ช่างตีเหล็กหลอมการ์ดใหม่เข้าคลังของคุณแล้ว', gold: 0, cardId: cid });
                        rerender();
                      }}
                    >
                      ⚒️ จ่าย 140 G ตีการ์ดใหม่ระดับ Rare/Epic ทันที! (เงินของคุณ: {human.gold} G)
                    </button>
                    <button
                      className="btn btn-city"
                      onClick={() => {
                        sfx.playShield();
                        human.buffs.battleShield += 20;
                        logEvent(state, `🛡️ [Master Forge] ช่างตีเหล็กเสริมเกราะให้ฟรี: +20 Shield ศึกถัดไป!`, 'gold');
                        setModal(null);
                        finishHumanTurn();
                      }}
                    >
                      🛡️ รับการตีเสริมเกราะฟรี (+20 Shield ศึกถัดไป)
                    </button>
                  </>
                )}

                {k === 'alchemist' && (
                  <>
                    <button
                      className="btn btn-city"
                      onClick={() => {
                        const pool = ['C34', 'C35', 'R34', 'R35'];
                        const cid = pool[Math.floor(Math.random() * pool.length)];
                        const c = getCard(cid);
                        sfx.playHeal(true);
                        human.hp = human.maxHp;
                        grantCardToPlayer(state, human, cid, true);
                        logEvent(state, `🧪 [Alchemist] ดื่มน้ำยาวิเศษ: ฟื้น HP เต็ม 100% และได้รับการ์ดใหม่ [${c.name}]!`, 'gold');
                        setModal({ type: 'battle_reward', title: '🧪 พลังแห่งน้ำยาแปรธาตุ!', subtitle: 'HP ฟื้นเต็ม 100% พร้อมการ์ดใหม่เข้าคลัง!', gold: 0, cardId: cid });
                        rerender();
                      }}
                    >
                      🧪 ดื่มน้ำยาวิเศษ — ฟื้น HP เต็ม 100% + รับการ์ดใหม่ 1 ใบ!
                    </button>
                    <button
                      className="btn btn-danger"
                      onClick={() => {
                        sfx.playPoison(true);
                        state.players.forEach((pl) => {
                          if (!pl.isHuman) {
                            pl.hp = Math.max(15, pl.hp - 15);
                            pl.buffs.battleStartPoison += 4;
                          }
                        });
                        logEvent(state, `💣 [Alchemist Debuff] คุณปาขวดยาพิษใส่คู่แข่งทุกคนบนเกาะ (-15 HP และติดพิษศึกหน้า)!`, 'event');
                        setModal(null);
                        finishHumanTurn();
                      }}
                    >
                      💣 ปาขวดยาพิษใส่คู่แข่งทุกคนบนเกาะ! (-15 HP & ติดพิษศึกหน้า)
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>
        );
      })()}

      {modal?.type === 'roaming_city_npc' && (() => {
        const npc = CITY_NPCS[modal.cityId];
        const cityNode = NODE_MAP[modal.cityId];
        const saleCard = getCard(modal.offerCardId);
        if (!npc || !cityNode || !saleCard) return null;
        const cityQuest = getCityQuest(state, modal.cityId);
        const activeCityQuestId = human.activeQuests.find((id) => !getSecretQuestById(id)) ?? null;
        const canAcceptFieldQuest =
          Boolean(cityQuest) &&
          !activeCityQuestId &&
          !human.completedQuests.includes(cityQuest!.id) &&
          state.cardRemaining[cityQuest!.rewardCardId] > 0;

        const giftLabelByCity: Record<string, string> = {
          port_dawn: '🎁 รับเสบียงเรือจากกัปตัน (+80 G & เทิร์นหน้าเดิน +2 ก้าว · +15 Fame)',
          ironforge: '🎁 รับการตีเสริมเกราะจากโบริน (+22 Shield ศึกหน้า & +15 HP · +15 Fame)',
          obsidian: '🎁 รับการฝึกเพลิงจากเคด (+1 Aura & +15 Shield ศึกหน้า · +15 Fame)',
          frostspire: '🎁 รับพรน้ำแข็งจากเอไลน์ (+22 Barrier & +1 Aura ศึกหน้า · +15 Fame)',
          lunaris: '🎁 รับพรจันทราจากเซเลน่า (+18 Barrier & เปิดเบาะแสผนึก 1 ข้อ · +20 Fame)',
          mirage: '🎁 รับหีบของขวัญจากซาฮีร์ (+100 G หรือการ์ดสุ่ม · +15 Fame)',
          coral_haven: '🎁 รับยาสมุนไพรทะเลจากเมลิน่า (ฟื้น HP เต็ม 100% & +60 G · +15 Fame)',
        };

        return (
          <div className="modal-backdrop">
            <div className="modal-box" style={{ maxWidth: 660, borderColor: npc.accent }}>
              <div className="modal-header">
                <div className="modal-title" style={{ color: npc.accent }}>
                  🧭 พบ {npc.emoji} {npc.name} นอกเมือง!
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 190px', gap: 16, alignItems: 'start', marginBottom: 14 }}>
                <div>
                  <div style={{ display: 'flex', gap: 12, alignItems: 'center', marginBottom: 10 }}>
                    {npc.portrait && (
                      <img
                        src={npc.portrait}
                        alt={npc.name}
                        style={{ width: 78, height: 86, borderRadius: 11, objectFit: 'cover', border: `2px solid ${npc.accent}`, flexShrink: 0 }}
                      />
                    )}
                    <div>
                      <div style={{ fontSize: 12, color: '#94a3b8' }}>{npc.role} · ออกเดินทางพเนจร</div>
                      <p style={{ fontSize: 13.5, color: '#fef08a', fontStyle: 'italic', lineHeight: 1.5, marginTop: 4 }}>
                        “บังเอิญเจอกันกลางทางพอดีเลย! ข้าออกมาทำธุระนอกเมือง {cityNode.name} — เจ้าอยากรับเควส, รับของขวัญ, ซื้อการ์ดราคาพิเศษ หรือถามข่าวลือดีล่ะ?”
                      </p>
                    </div>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
                    {canAcceptFieldQuest && cityQuest && (
                      <button
                        className="btn btn-roll"
                        onClick={() => {
                          sfx.playFanfare();
                          acceptQuest(state, human, modal.cityId);
                          awardFame(state, human, 25, `รับเควสนอกเมืองจาก ${npc.name}`);
                          setModal(null);
                          finishHumanTurn();
                        }}
                      >
                        📜 รับเควสเมือง [{cityQuest.title}] นอกสถานที่เลย! (+25 Fame)
                      </button>
                    )}

                    <button
                      className="btn btn-city"
                      onClick={() => {
                        sfx.playHeal(true);
                        if (modal.cityId === 'port_dawn') {
                          human.gold += 80;
                          human.buffs.diceBonus += 2;
                        } else if (modal.cityId === 'ironforge') {
                          human.buffs.battleShield += 22;
                          human.hp = Math.min(human.maxHp, human.hp + 15);
                        } else if (modal.cityId === 'obsidian') {
                          human.buffs.battleBonusAura += 1;
                          human.buffs.battleShield += 15;
                        } else if (modal.cityId === 'frostspire') {
                          human.buffs.battleWard += 22;
                          human.buffs.battleBonusAura += 1;
                        } else if (modal.cityId === 'lunaris') {
                          human.buffs.battleWard += 18;
                          const rev = revealNextDemonSeal(state);
                          if (rev) logEvent(state, `🔍 [เบาะแสจาก ${npc.name}] เปิดเผยผนึก [${rev.title}]: ${rev.desc}`, 'gold');
                        } else if (modal.cityId === 'mirage') {
                          human.gold += 100;
                        } else {
                          human.hp = human.maxHp;
                          human.gold += 60;
                        }
                        awardFame(state, human, modal.cityId === 'lunaris' ? 20 : 15, `ช่วยเหลือ/รับพรจาก ${npc.name}`);
                        logEvent(state, `🎁 ${npc.name} มอบของขวัญและพรพิเศษให้คุณกลางทาง!`, 'gold');
                        setModal(null);
                        finishHumanTurn();
                      }}
                    >
                      {giftLabelByCity[modal.cityId] ?? '🎁 รับของขวัญและบัฟจาก NPC (+15 Fame)'}
                    </button>

                    <button
                      className="btn btn-binder"
                      onClick={() => {
                        sfx.playClick();
                        const hasFavKey = playerHasCard(human, npc.favoriteKeyId);
                        const fame = getPlayerScore(human);
                        const tier = getFameRankLabel(fame).tier;
                        const lines = hasFavKey
                          ? npc.keyReactionLines
                          : tier === 'high'
                          ? npc.highFameLines
                          : tier === 'mid'
                          ? npc.midFameLines
                          : npc.lowFameLines;
                        let revealedText = '';
                        if ((hasFavKey || tier === 'high') && state.demonKing) {
                          const rev = revealNextDemonSeal(state);
                          if (rev) revealedText = `🔍 เปิดเผยผนึกราชบัลลังก์: [${rev.title}] — ${rev.desc}`;
                        }
                        awardFame(state, human, 20, `สนทนาสืบข่าวกับ ${npc.name}`);
                        setModal(null);
                        setCutscene({
                          title: `${npc.emoji} ${npc.name} (พบกลางทาง)`,
                          fame: getPlayerScore(human),
                          slides: [
                            ...lines.map((text) => ({
                              speaker: npc.name,
                              role: npc.role,
                              portrait: npc.portrait,
                              emoji: npc.emoji,
                              accent: npc.accent,
                              text,
                            })),
                            ...(revealedText
                              ? [{ speaker: 'บันทึกเบาะแสใหม่', role: 'Quest Log', emoji: '🔍', accent: '#10B981', text: revealedText }]
                              : []),
                          ],
                          onFinish: () => {
                            setCutscene(null);
                            finishHumanTurn();
                          },
                        });
                      }}
                    >
                      💬 สนทนาสืบเบาะแสราชบัลลังก์ (+20 Fame)
                    </button>
                  </div>
                </div>

                {/* Portable 15% Discount Flash-Sale Card */}
                <div>
                  <div style={{ fontSize: 11.5, color: '#fde68a', fontWeight: 700, marginBottom: 5, textAlign: 'center' }}>
                    🛒 ของติดมือลด 15%!
                  </div>
                  <CardVisual
                    card={saleCard}
                    compact
                    disabled={modal.bought || human.gold < modal.offerPrice}
                    footerLeft={<strong style={{ color: '#fcd34d' }}>{modal.offerPrice} G</strong>}
                    footerRight={
                      <button
                        className={`btn btn-sm ${!modal.bought && human.gold >= modal.offerPrice ? 'btn-success' : 'btn-ghost'}`}
                        disabled={modal.bought || human.gold < modal.offerPrice}
                        onClick={() => {
                          if (modal.bought || human.gold < modal.offerPrice) return;
                          human.gold -= modal.offerPrice;
                          grantCardToPlayer(state, human, saleCard.id, true);
                          sfx.playCoin();
                          awardFame(state, human, 25, `อุดหนุนการ์ดพกพาจาก ${npc.name}`);
                          logEvent(state, `🛒 ซื้อการ์ดลดราคา [${saleCard.name}] จาก ${npc.name} (${modal.offerPrice} G)!`, 'gold');
                          setModal({ ...modal, bought: true });
                          rerender();
                        }}
                      >
                        {modal.bought ? 'ซื้อแล้ว' : 'ซื้อเลย'}
                      </button>
                    }
                  />
                  {modal.bought && (
                    <button
                      className="btn btn-sm btn-ghost"
                      style={{ width: '100%', marginTop: 6 }}
                      onClick={() => { setModal(null); finishHumanTurn(); }}
                    >
                      👋 ออกเดินทางต่อ
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {modal?.type === 'round_alert' && (() => {
        const miniCity = modal.miniEventCityId ? NODE_MAP[modal.miniEventCityId] : null;
        const evReward = modal.serverEventRewardId ? getCard(modal.serverEventRewardId) : null;
        const evNode = modal.serverEventNodeId ? NODE_MAP[modal.serverEventNodeId] : null;
        return (
          <div className="modal-backdrop" onClick={() => setModal(null)}>
            <div className="modal-box" style={{ maxWidth: 560, borderColor: modal.serverEventName ? '#ef4444' : '#f59e0b' }} onClick={(e) => e.stopPropagation()}>
              <div className="modal-header">
                <div className="modal-title" style={{ color: modal.serverEventName ? '#fca5a5' : '#fef08a' }}>
                  🔔 ประกาศประจำรอบที่ {modal.round}!
                </div>
                <button className="btn btn-sm btn-ghost" onClick={() => setModal(null)}>รับทราบ</button>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                {modal.serverEventName && (
                  <div className="panel" style={{ borderColor: 'rgba(239,68,68,0.65)', background: 'rgba(127,29,29,0.22)' }}>
                    <div style={{ fontSize: 16, fontWeight: 800, color: '#fef08a', marginBottom: 4 }}>
                      {modal.serverEventIcon} SERVER EVENT: {modal.serverEventName}
                    </div>
                    <p style={{ fontSize: 13, color: '#e2e8f0', lineHeight: 1.5, marginBottom: 8 }}>{modal.serverEventDesc}</p>
                    <div style={{ fontSize: 12.5, color: '#cbd5e1', display: 'flex', flexDirection: 'column', gap: 3 }}>
                      {evNode && <div>📍 สถานที่เกิดกิจกรรม: <strong style={{ color: '#00f0ff' }}>{evNode.icon} {evNode.name}</strong></div>}
                      {evReward && <div>🏆 รางวัลใหญ่: <strong style={{ color: '#f59e0b' }}>🔴 Legend [{evReward.name}]</strong></div>}
                    </div>
                    <div style={{ display: 'flex', gap: 8, marginTop: 10, flexWrap: 'wrap' }}>
                      {modal.isAuction && (
                        <button
                          className="btn btn-roll btn-sm"
                          onClick={() => {
                            sfx.playClick();
                            setAuctionBid({ current: 450, leader: null, turn: 0 });
                            setModal({ type: 'auction' });
                          }}
                        >
                          🔨 เข้าร่วมประมูลทันที!
                        </button>
                      )}
                      {modal.serverEventNodeId && (
                        <button
                          className="btn btn-sm btn-ghost"
                          onClick={() => {
                            sfx.playClick();
                            focusNodeZone(modal.serverEventNodeId!, false);
                            setModal(null);
                          }}
                        >
                          🎯 ดูจุดเกิดกิจกรรมบนแผนที่
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {modal.shopRestocked && (
                  <div className="panel" style={{ borderColor: 'rgba(245,158,11,0.6)', background: 'rgba(15,23,42,0.88)' }}>
                    <div style={{ fontSize: 15.5, fontWeight: 800, color: '#fde68a', marginBottom: 4 }}>
                      🏪 ร้านค้าทุกเมืองรีสต็อกสินค้าใหม่แล้ว!
                    </div>
                    <p style={{ fontSize: 13, color: '#cbd5e1', lineHeight: 1.5 }}>
                      การ์ดในร้านค้าทั้ง 8 เมืองถูกรีเฟรชใหม่ทั้งหมดแล้ว — แวะเข้าเมืองเพื่อค้นหาการ์ด Common, Rare และ Epic ใบใหม่!
                    </p>
                    {miniCity && miniCity.miniEvent && (
                      <div style={{ marginTop: 8, padding: '6px 10px', borderRadius: 8, background: 'rgba(245,158,11,0.12)', border: '1px solid rgba(245,158,11,0.4)', fontSize: 12.5, color: '#fef08a' }}>
                        ✨ <strong>Mini-Event ประจำรอบ:</strong> {miniCity.icon} {miniCity.name} — {miniCity.miniEvent.name} ({miniCity.miniEvent.desc})
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 14 }}>
                <button className="btn btn-roll" onClick={() => setModal(null)}>
                  ✅ รับทราบ (ลุยต่อ!)
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {modal?.type === 'wandering_peddler' && (
        <div className="modal-backdrop">
          <div className="modal-box" style={{ maxWidth: 740, borderColor: '#f59e0b' }}>
            <div className="modal-header">
              <div className="modal-title" style={{ color: '#fef08a' }}>
                🛒 พ่อค้าเร่พเนจร (Wandering Peddler) — สินค้าลับเฉพาะจุดนี้!
              </div>
              <button className="btn btn-sm btn-roll" onClick={finishHumanTurn}>✅ ออกเดินทางต่อ</button>
            </div>
            <div className="panel" style={{ marginBottom: 12, borderColor: 'rgba(0,240,255,0.4)', display: 'flex', gap: 14, alignItems: 'center' }}>
              <img
                src="/assets/npcs/npc_peddler.jpg"
                alt="Wandering Peddler"
                style={{ width: 76, height: 76, borderRadius: 12, objectFit: 'cover', border: '2px solid #f59e0b', boxShadow: '0 0 14px rgba(245,158,11,0.45)', flexShrink: 0 }}
              />
              <div>
                <div style={{ fontSize: 12, color: '#fde68a', fontWeight: 700, marginBottom: 3 }}>
                  พ่อค้าเร่พเนจร — ข่าวลือและสินค้าลับ
                </div>
                <div style={{ fontSize: 13, color: '#e0f2fe', fontStyle: 'italic', lineHeight: 1.5 }}>
                  💬 {modal.rumor}
                </div>
              </div>
            </div>
            <div style={{ fontSize: 12.5, color: 'var(--text-dim)', marginBottom: 10 }}>
              เงินของคุณ: <strong style={{ color: '#fcd34d' }}>💰 {human.gold} G</strong> · 🌟 ชื่อเสียง: <strong style={{ color: '#00f0ff' }}>{getPlayerScore(human)}</strong>
            </div>
            <div className="card-grid">
              {modal.stock.map((slot, sIdx) => {
                const c = getCard(slot.cardId);
                const canBuy = !slot.sold && human.gold >= slot.price;
                return (
                  <CardVisual
                    key={`ped-${sIdx}-${slot.cardId}`}
                    card={c}
                    compact
                    disabled={slot.sold}
                    footerLeft={<strong style={{ color: '#fcd34d' }}>{slot.price} G</strong>}
                    footerRight={
                      <button
                        className={`btn btn-sm ${canBuy ? 'btn-roll' : 'btn-ghost'}`}
                        disabled={!canBuy}
                        onClick={() => {
                          if (!canBuy) return;
                          sfx.playCoin();
                          human.gold -= slot.price;
                          grantCardToPlayer(state, human, c.id, false);
                          slot.sold = true;
                          logEvent(state, `🛒 ซื้อ [${c.name}] จากพ่อค้าเร่ (${slot.price} G)!`, 'gold');
                          rerender();
                        }}
                      >
                        {slot.sold ? 'ซื้อแล้ว' : 'ซื้อ'}
                      </button>
                    }
                  />
                );
              })}
            </div>
          </div>
        </div>
      )}

      {cutscene && (
        <CutsceneModal
          title={cutscene.title}
          slides={cutscene.slides}
          fame={cutscene.fame}
          rewardNotice={cutscene.rewardNotice}
          onFinish={cutscene.onFinish}
        />
      )}

      {modal?.type === 'secret_npc' && (() => {
        const sq = getSecretQuestById(modal.questId);
        if (!sq) return null;
        const rewardCard = getCard(sq.rewardCardId);
        const stage = modal.stage ?? 'dialogue';
        const chosen = modal.chosenIdx !== undefined ? sq.dialogueChoices[modal.chosenIdx] : null;
        const hasOtherSecretQuest = human.activeQuests.some((id) => !!getSecretQuestById(id));

        return (
          <div className="modal-backdrop">
            <div className="modal-box" style={{ maxWidth: stage === 'offer' ? 720 : 620, borderColor: '#f59e0b' }}>
              <div className="modal-header">
                <div className="modal-title" style={{ color: '#fde68a' }}>
                  {stage === 'offer'
                    ? `✨ ข้อเสนอเควสลับ! — ${sq.npcIcon} ${sq.npcName}`
                    : `💬 พบนักเดินทางปริศนา! — ${sq.npcIcon} ${sq.npcName}`}
                </div>
                <span className="pill" style={{ fontSize: 11, borderColor: '#00f0ff', color: '#67e8f9' }}>
                  {stage === 'dialogue' ? 'ขั้นตอน 1/2: สนทนา' : stage === 'reply' ? 'คำตอบจาก NPC' : 'ขั้นตอน 2/2: รับเควสลับ'}
                </span>
              </div>

              {stage === 'dialogue' && (
                <div>
                  <div className="panel" style={{ display: 'flex', gap: 16, alignItems: 'center', marginBottom: 14, borderColor: 'rgba(245,158,11,0.5)' }}>
                    <img
                      src={sq.npcPortrait}
                      alt={sq.npcName}
                      style={{ width: 108, height: 122, borderRadius: 12, objectFit: 'cover', border: '2px solid #f59e0b', boxShadow: '0 0 18px rgba(245,158,11,0.45)', flexShrink: 0 }}
                    />
                    <div>
                      <div style={{ fontSize: 16, fontWeight: 800, color: '#fef08a', marginBottom: 2 }}>{sq.npcName}</div>
                      <div style={{ fontSize: 12, color: '#94a3b8', marginBottom: 8 }}>{sq.npcRole}</div>
                      <p style={{ fontSize: 13.5, color: '#f1f5f9', lineHeight: 1.6, fontStyle: 'italic' }}>
                        {sq.dialogueIntro}
                      </p>
                    </div>
                  </div>
                  <div style={{ fontSize: 12.5, color: '#00f0ff', fontWeight: 700, marginBottom: 8 }}>
                    💭 เลือกคำตอบเพื่อสนทนา (คำตอบของคุณจะตัดสินว่าจะได้รับเควสลับหรือไม่):
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {sq.dialogueChoices.map((ch, cIdx) => (
                      <button
                        key={cIdx}
                        className="btn btn-ghost"
                        style={{
                          textAlign: 'left',
                          padding: '10px 14px',
                          fontSize: 13,
                          lineHeight: 1.45,
                          borderColor: 'rgba(0,240,255,0.35)',
                          color: '#e2e8f0',
                        }}
                        onClick={() => {
                          sfx.playClick();
                          if (!ch.grantsQuest && ch.bonusGold) {
                            human.gold += ch.bonusGold;
                            sfx.playCoin();
                            logEvent(state, `💬 คุณสนทนากับ ${sq.npcName} และแยกทางกัน (ได้รับ +${ch.bonusGold} G)`, 'info');
                          }
                          setModal({ type: 'secret_npc', questId: sq.id, stage: 'reply', chosenIdx: cIdx });
                        }}
                      >
                        {ch.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {stage === 'reply' && chosen && (
                <div>
                  <div className="panel" style={{ display: 'flex', gap: 16, alignItems: 'center', marginBottom: 14, borderColor: chosen.grantsQuest ? '#10b981' : '#94a3b8' }}>
                    <img
                      src={sq.npcPortrait}
                      alt={sq.npcName}
                      style={{ width: 108, height: 122, borderRadius: 12, objectFit: 'cover', border: `2px solid ${chosen.grantsQuest ? '#10b981' : '#94a3b8'}`, flexShrink: 0 }}
                    />
                    <div>
                      <div style={{ fontSize: 16, fontWeight: 800, color: chosen.grantsQuest ? '#86efac' : '#cbd5e1', marginBottom: 6 }}>
                        {sq.npcName} {chosen.grantsQuest ? '— ประทับใจในตัวคุณ!' : '— ส่ายหน้าเบาๆ'}
                      </div>
                      <p style={{ fontSize: 13.5, color: '#f1f5f9', lineHeight: 1.6, fontStyle: 'italic' }}>
                        {chosen.reply}
                      </p>
                    </div>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                    {chosen.grantsQuest ? (
                      <button
                        className="btn btn-roll"
                        onClick={() => {
                          sfx.playHeal(false);
                          setModal({ type: 'secret_npc', questId: sq.id, stage: 'offer', chosenIdx: modal.chosenIdx });
                        }}
                      >
                        📜 ดูรายละเอียดเควสลับ!
                      </button>
                    ) : (
                      <button className="btn btn-ghost" onClick={finishHumanTurn}>
                        👋 ออกเดินทางต่อ
                      </button>
                    )}
                  </div>
                </div>
              )}

              {stage === 'offer' && (
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 205px', gap: 16, alignItems: 'start' }}>
                  <div className="panel">
                    <div style={{ display: 'flex', gap: 12, alignItems: 'center', marginBottom: 10 }}>
                      <img
                        src={sq.npcPortrait}
                        alt={sq.npcName}
                        style={{ width: 64, height: 72, borderRadius: 10, objectFit: 'cover', border: '2px solid #f59e0b', flexShrink: 0 }}
                      />
                      <div>
                        <h3 style={{ color: '#00f0ff', marginBottom: 3 }}>📜 {sq.title}</h3>
                        <div style={{ fontSize: 12, color: '#fef08a', fontStyle: 'italic' }}>{sq.npcGreeting}</div>
                      </div>
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 5, marginBottom: 12 }}>
                      {sq.steps?.map((st, idx) => (
                        <div key={idx} style={{ fontSize: 12.5, color: '#e2e8f0', padding: '5px 8px', background: 'rgba(15,23,42,0.75)', borderRadius: 7, border: '1px solid rgba(148,163,184,0.25)' }}>
                          🔸 ขั้น {idx + 1}: {st.label}
                        </div>
                      ))}
                    </div>
                    <p style={{ fontSize: 12.5, color: '#fde68a', marginBottom: 12 }}>
                      🎁 รางวัล: <strong>รางวัลปริศนา (เปิดเผยเมื่อส่งเควสสำเร็จ!)</strong>
                    </p>
                    {hasOtherSecretQuest ? (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                        <span className="pill" style={{ borderColor: '#f59e0b', color: '#fde68a' }}>
                          🔒 คุณมีเควสลับที่กำลังทำอยู่แล้ว (รับเควสลับได้ทีละ 1 เควส — แยกจากเควสเมือง)
                        </span>
                        <button className="btn btn-ghost" onClick={finishHumanTurn}>👋 ไว้พบกันใหม่โอกาสหน้า</button>
                      </div>
                    ) : (
                      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                        <button
                          className="btn btn-roll"
                          onClick={() => {
                            sfx.playFanfare();
                            acceptSecretQuest(state, human, sq.id);
                            finishHumanTurn();
                          }}
                        >
                          ✨ รับเควสลับนี้!
                        </button>
                        <button className="btn btn-ghost" onClick={finishHumanTurn}>
                          ผ่านไปก่อน
                        </button>
                      </div>
                    )}
                  </div>
                  <div
                    className="panel"
                    style={{
                      minHeight: 220,
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      justifyContent: 'center',
                      textAlign: 'center',
                      gap: 10,
                      borderColor: 'rgba(245, 158, 11, 0.55)',
                      background: 'radial-gradient(circle at 50% 35%, rgba(245,158,11,0.16), rgba(9,15,29,0.92))',
                    }}
                  >
                    <div style={{ fontSize: 44, filter: 'drop-shadow(0 0 12px rgba(245,158,11,0.7))' }}>🎁</div>
                    <strong style={{ color: '#fef08a', fontSize: 14 }}>รางวัลปริศนา</strong>
                    <span style={{ fontSize: 11.5, color: '#94a3b8', lineHeight: 1.45 }}>
                      การ์ดและทองรางวัลจะถูกเปิดเผยเมื่อคุณทำภารกิจครบและกดส่งเควส!
                    </span>
                  </div>
                </div>
              )}
            </div>
          </div>
        );
      })()}

      {modal?.type === 'inspect_card' && (() => {
        const card = getCard(modal.cardId);
        if (!card) return null;
        const owner = getCardOwner(state, card.id);
        return (
          <div className="modal-backdrop" onClick={() => setModal(null)}>
            <div className="modal-box" style={{ maxWidth: 420 }} onClick={(e) => e.stopPropagation()}>
              <div className="modal-header">
                <div className="modal-title">🃏 รายละเอียดการ์ด</div>
                <button className="btn btn-sm btn-ghost" onClick={() => setModal(null)}>ปิด</button>
              </div>
              <div style={{ maxWidth: 260, margin: '0 auto 14px' }}>
                <CardVisual card={card} />
              </div>
              <div className="panel" style={{ fontSize: 13, lineHeight: 1.5 }}>
                <div><strong>แหล่งที่มา:</strong> {card.citySource ? `เควสเมือง ${NODE_MAP[card.citySource].name}` : card.eventSource ? 'Server Event เท่านั้น' : 'ร้านค้าเมือง / ดรอป'}</div>
                <div><strong>จำนวนจำกัดบนเกาะ:</strong> เหลือ {state.cardRemaining[card.id]} / {card.limit === 99 ? '∞' : card.limit} ใบ</div>
                <div><strong>ผู้ถือครองปัจจุบัน:</strong> {owner ? `${owner.avatar} ${owner.name}` : 'ยังไม่มีใครครอบครอง'}</div>
              </div>
            </div>
          </div>
        );
      })()}

      {modal?.type === 'arena_lobby' && arenaTournament && (() => {
        const curMatch = arenaTournament.matches[arenaTournament.currentMatchIdx];
        const p1 = curMatch?.p1Id ? state.players.find((p) => p.id === curMatch.p1Id) : null;
        const p2 = curMatch?.p2Id ? state.players.find((p) => p.id === curMatch.p2Id) : null;
        const isAiVsAi = Boolean(p1 && p2 && !p1.isHuman && !p2.isHuman);

        const resolveAiMatch = () => {
          if (!p1 || !p2 || !curMatch) return;
          sfx.playFanfare();
          // Simulate a REAL headless card-by-card duel using actual decks, HP, passives & Shield/Barrier caps!
          const diff = state.aiDifficulty ?? 'normal';
          const simBattle = createBattle({
            mode: 'pvp',
            player: p1,
            maxTurns: 25,
            aiDifficulty: diff,
            enemyConfig: {
              id: p2.id,
              name: `${p2.name} (Arena)`,
              avatar: p2.avatar,
              hp: Math.max(1, p2.hp),
              maxHp: p2.maxHp,
              deck: p2.battleDeck,
              playerId: p2.id,
              isHuman: false,
              startAura: diff === 'easy' ? 2 : diff === 'hard' ? 4 : 3,
              maxAuraCap: diff === 'easy' ? 3 : diff === 'hard' ? 5 : 4,
              maxCardsPerTurn: diff === 'easy' ? 2 : diff === 'hard' ? 4 : 3,
            },
          });

          let safetySteps = 0;
          while (!simBattle.finished && safetySteps < 200) {
            safetySteps++;
            const side = simBattle.activeSide;
            let cardsPlayedThisTurn = 0;
            const maxCards = 3;
            while (!simBattle.finished && simBattle.activeSide === side && cardsPlayedThisTurn < maxCards) {
              const pickIdx = chooseNextEnemyBattleCardIndex(simBattle, side);
              if (pickIdx < 0) break;
              playBattleCard(simBattle, side, pickIdx);
              cardsPlayedThisTurn++;
            }
            if (!simBattle.finished) {
              endBattleTurn(simBattle);
            }
          }

          // Determine true winner & loser (fallback to % HP remaining only if turn safety cap hit)
          const p1Pct = simBattle.player.hp / Math.max(1, simBattle.player.maxHp);
          const p2Pct = simBattle.enemy.hp / Math.max(1, simBattle.enemy.maxHp);
          const p1Won =
            simBattle.winner === 'player'
              ? true
              : simBattle.winner === 'enemy'
              ? false
              : p1Pct >= p2Pct;

          const winner = p1Won ? p1 : p2;
          const loser = p1Won ? p2 : p1;
          const winnerHpLeft = Math.max(1, Math.round(p1Won ? simBattle.player.hp : simBattle.enemy.hp));
          const turnsFought = simBattle.turn;

          // Apply REAL battle results: winner keeps remaining HP, loser goes to Church (KO 1–4 turns)!
          winner.hp = winnerHpLeft;
          winner.stats.battlesWon += 1;
          winner.stats.pvpWon += 1;
          sendPlayerToChurch(state, loser, `พ่ายแพ้ให้ ${winner.name} ในศึก Grand Arena`);

          const nextMatches = arenaTournament.matches.map((m) => ({ ...m }));
          nextMatches[arenaTournament.currentMatchIdx].winnerId = winner.id;
          const isFinal = arenaTournament.currentMatchIdx === nextMatches.length - 1;

          if (!isFinal) {
            const finalM = nextMatches[nextMatches.length - 1];
            if (!finalM.p1Id) finalM.p1Id = winner.id;
            else if (!finalM.p2Id) finalM.p2Id = winner.id;
            logEvent(
              state,
              `🏟️ [Arena · ${turnsFought} เทิร์น] ${winner.name} (เหลือ ${winnerHpLeft}/${winner.maxHp} HP) ชนะ ${loser.name} ผ่านเข้ารอบชิง! (${loser.name} ถูกส่งพักฟื้นที่โบสถ์)`,
              'gold'
            );
            setArenaTournament({
              ...arenaTournament,
              matches: nextMatches,
              currentMatchIdx: arenaTournament.currentMatchIdx + 1,
            });
            rerender();
            return;
          }

          // AI won the Grand Final!
          const champGold = 300;
          const champFame = 120;
          winner.gold += champGold;
          awardFame(state, winner, champFame, 'คว้าแชมป์อันดับ 1 Grand Arena Tournament!');
          logEvent(
            state,
            `🏆 [GRAND ARENA CHAMPION #1 · ${turnsFought} เทิร์น] ${winner.name} (เหลือ ${winnerHpLeft}/${winner.maxHp} HP) โค่น ${loser.name} คว้า +${champGold} G และ +${champFame} Fame! (${loser.name} ถูกส่งพักฟื้นที่โบสถ์)`,
            'gold'
          );
          setArenaTournament(null);
          setModal({
            type: 'arena_result',
            won: false,
            championName: winner.name,
            championAvatar: winner.avatar,
            opponentName: loser.name,
            opponentAvatar: loser.avatar,
            gold: 0,
            fame: 0,
            fromScroll: arenaTournament.fromScroll,
          });
          rerender();
        };

        const launchHumanBracketMatch = () => {
          if (!p1 || !p2 || !curMatch) return;
          sfx.playFanfare();
          // Ensure human player is on the primary fighterA side when fighting an AI
          const fighterA = !p1.isHuman && p2.isHuman ? p2 : p1;
          const fighterB = fighterA.id === p1.id ? p2 : p1;
          setActiveArenaDuel({
            matchIdx: arenaTournament.currentMatchIdx,
            fighterAId: fighterA.id,
            fighterBId: fighterB.id,
            fromScroll: arenaTournament.fromScroll,
          });
          logEvent(state, `🏟️ [${curMatch.roundLabel}] ศึกแพ้คัดออกเริ่มขึ้น! ${fighterA.name} VS ${fighterB.name}!`, 'event');
          const diff = state.aiDifficulty ?? 'normal';
          const enemyIsHuman = fighterB.isHuman;
          const b = createBattle({
            mode: 'pvp',
            player: fighterA,
            maxTurns: 99,
            aiDifficulty: diff,
            enemyConfig: {
              id: fighterB.id,
              name: `${fighterB.name} (Arena)`,
              avatar: fighterB.avatar,
              hp: Math.max(65, fighterB.hp),
              maxHp: fighterB.maxHp,
              deck: fighterB.battleDeck,
              playerId: fighterB.id,
              isHuman: enemyIsHuman,
              startAura: enemyIsHuman ? 3 : diff === 'easy' ? 2 : diff === 'hard' ? 4 : 3,
              maxAuraCap: enemyIsHuman ? 6 : diff === 'easy' ? 3 : diff === 'hard' ? 5 : 4,
              maxCardsPerTurn: enemyIsHuman ? 99 : diff === 'easy' ? 2 : diff === 'hard' ? 4 : 3,
            },
          });
          state.phase = 'BATTLE';
          state.activeBattle = b;
          setModal(null);
          setDrawerMode(null);
          setBattle(b);
          rerender();
        };

        return (
          <div className="modal-backdrop">
            <div
              className="modal-box"
              style={{
                maxWidth: 820,
                border: '2px solid rgba(245,158,11,0.8)',
                background: 'linear-gradient(160deg, rgba(24,14,10,0.98) 0%, rgba(15,23,42,0.97) 100%)',
                boxShadow: '0 24px 60px rgba(0,0,0,0.85), 0 0 38px rgba(245,158,11,0.3)',
              }}
            >
              <div className="modal-header" style={{ borderBottomColor: 'rgba(245,158,11,0.35)' }}>
                <h2 style={{ color: '#fde68a' }}>🏟️ GRAND ARENA KNOCKOUT TOURNAMENT — แพ้คัดออกชิงอันดับ 1!</h2>
              </div>

              <div
                style={{
                  padding: '10px 14px',
                  borderRadius: 12,
                  background: 'rgba(245,158,11,0.12)',
                  border: '1px solid rgba(245,158,11,0.38)',
                  marginBottom: 14,
                  fontSize: 13.5,
                  color: '#fef3c7',
                }}
              >
                ผู้เล่นทุกคนถูกจัดสายแข่งแบบ <strong>แพ้คัดออก (Knockout)</strong> — ผู้ชนะอันดับ 1 เพียงหนึ่งเดียวจะคว้ารางวัลใหญ่!{' '}
                <strong style={{ color: '#fbbf24' }}>🏆 รางวัลที่ 1: +300 G · 🌟 +120 Fame · 🃏 การ์ดแรร์/อีปิค/ตำนาน 1 ใบ</strong>
              </div>

              {/* Knockout Bracket Cards */}
              <div style={{ display: 'grid', gridTemplateColumns: `repeat(${arenaTournament.matches.length}, minmax(0, 1fr))`, gap: 12, marginBottom: 18 }}>
                {arenaTournament.matches.map((m, idx) => {
                  const mp1 = m.p1Id ? state.players.find((p) => p.id === m.p1Id) : null;
                  const mp2 = m.p2Id ? state.players.find((p) => p.id === m.p2Id) : null;
                  const isCurrent = idx === arenaTournament.currentMatchIdx;
                  const isFinal = idx === arenaTournament.matches.length - 1;
                  return (
                    <div
                      key={m.id}
                      style={{
                        borderRadius: 14,
                        padding: 12,
                        background: isCurrent
                          ? 'rgba(245,158,11,0.14)'
                          : m.winnerId
                          ? 'rgba(16,185,129,0.08)'
                          : 'rgba(10,15,32,0.82)',
                        border: isCurrent
                          ? '2px solid #fbbf24'
                          : isFinal
                          ? '1.5px solid rgba(245,158,11,0.5)'
                          : '1.5px solid rgba(148,163,184,0.28)',
                      }}
                    >
                      <div style={{ fontSize: 12, fontWeight: 800, color: isFinal ? '#fde047' : '#7dd3fc', marginBottom: 8, textAlign: 'center' }}>
                        {m.roundLabel}
                      </div>
                      {[mp1, mp2].map((fighter, fi) => {
                        if (!fighter) {
                          return (
                            <div
                              key={`tbd-${fi}`}
                              style={{
                                padding: '10px 8px',
                                borderRadius: 10,
                                background: 'rgba(2,6,23,0.5)',
                                border: '1px dashed rgba(148,163,184,0.3)',
                                color: '#64748b',
                                fontSize: 12,
                                textAlign: 'center',
                                marginBottom: fi === 0 ? 6 : 0,
                              }}
                            >
                              ⏳ รอผู้ชนะรอบก่อนหน้า...
                            </div>
                          );
                        }
                        const fh = getHeroByAvatarOrId(fighter.avatar);
                        const won = m.winnerId === fighter.id;
                        const lost = Boolean(m.winnerId && m.winnerId !== fighter.id);
                        return (
                          <div
                            key={fighter.id}
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              gap: 8,
                              padding: '7px 9px',
                              borderRadius: 10,
                              background: won ? 'rgba(16,185,129,0.2)' : lost ? 'rgba(15,23,42,0.45)' : 'rgba(15,23,42,0.85)',
                              border: `1.5px solid ${won ? '#34d399' : lost ? 'rgba(148,163,184,0.18)' : `${fh.color}66`}`,
                              opacity: lost ? 0.5 : 1,
                              marginBottom: fi === 0 ? 6 : 0,
                            }}
                          >
                            <img src={fh.sprite} alt={fighter.name} style={{ width: 34, height: 34, objectFit: 'contain' }} />
                            <div style={{ flex: 1, minWidth: 0 }}>
                              <div style={{ fontSize: 13, fontWeight: 800, color: fh.color, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                {fighter.isHuman ? fighter.name : fighter.name.split(' ')[0]}
                              </div>
                              <div style={{ fontSize: 10.5, color: '#94a3b8' }}>
                                {fighter.isHuman ? '👤 คน' : '🤖 AI'} · ❤️ {fighter.hp}
                              </div>
                            </div>
                            {won && <span style={{ fontSize: 12, color: '#4ade80', fontWeight: 800 }}>✅ ชนะ</span>}
                            {lost && <span style={{ fontSize: 11, color: '#f87171', fontWeight: 700 }}>❌ ตกรอบ</span>}
                          </div>
                        );
                      })}
                    </div>
                  );
                })}
              </div>

              {/* Current Match Action */}
              {curMatch && p1 && p2 && (
                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                  {isAiVsAi ? (
                    <button className="btn btn-roll" style={{ flex: 1, fontSize: 15 }} onClick={resolveAiMatch}>
                      🎲 จำลองผลการประลองคู่ AI: {p1.name.split(' ')[0]} VS {p2.name.split(' ')[0]}!
                    </button>
                  ) : (
                    <button className="btn btn-roll" style={{ flex: 1, fontSize: 15 }} onClick={launchHumanBracketMatch}>
                      ⚔️ เริ่มการประลอง ({curMatch.roundLabel}): {p1.isHuman ? p1.name : p1.name.split(' ')[0]} VS {p2.isHuman ? p2.name : p2.name.split(' ')[0]}!
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        );
      })()}

      {modal?.type === 'arena_result' && (() => {
        const champHero = getHeroByAvatarOrId(modal.championAvatar);
        const rewardCard = modal.cardId ? getCard(modal.cardId) : null;
        return (
          <div className="modal-backdrop">
            <div
              className="modal-box"
              style={{
                maxWidth: 540,
                textAlign: 'center',
                border: modal.won ? '2px solid rgba(251,191,36,0.85)' : '2px solid rgba(239,68,68,0.7)',
                background: modal.won
                  ? 'linear-gradient(160deg, rgba(35,24,8,0.98) 0%, rgba(15,23,42,0.97) 100%)'
                  : 'linear-gradient(160deg, rgba(32,12,18,0.98) 0%, rgba(15,23,42,0.97) 100%)',
                boxShadow: modal.won
                  ? '0 24px 60px rgba(0,0,0,0.85), 0 0 42px rgba(251,191,36,0.35)'
                  : '0 24px 60px rgba(0,0,0,0.85), 0 0 32px rgba(239,68,68,0.25)',
              }}
            >
              <div style={{ fontSize: 13, fontWeight: 800, letterSpacing: '0.14em', color: modal.won ? '#fbbf24' : '#f87171', marginBottom: 4 }}>
                {modal.won ? '✦ GRAND ARENA CHAMPION ✦' : '✦ GRAND ARENA RESULT ✦'}
              </div>
              <h2 style={{ margin: '0 0 12px', fontSize: 24, color: modal.won ? '#fef08a' : '#fca5a5' }}>
                {modal.won ? '🏆 ชัยชนะแห่งลานประลอง!' : `⚔️ ${modal.championName} คว้าแชมป์ลานประลอง`}
              </h2>

              {/* Champion Podium */}
              <div
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: 6,
                  padding: '16px 12px',
                  borderRadius: 16,
                  background: `radial-gradient(circle at 50% 35%, ${champHero.color}33 0%, rgba(2,6,23,0.78) 76%)`,
                  border: `1.5px solid ${champHero.color}88`,
                  marginBottom: 14,
                }}
              >
                <img
                  src={champHero.sprite}
                  alt={modal.championName}
                  style={{
                    width: 108,
                    height: 108,
                    objectFit: 'contain',
                    filter: `drop-shadow(0 0 18px ${champHero.color}) drop-shadow(0 6px 12px rgba(0,0,0,0.85))`,
                  }}
                />
                <div style={{ fontSize: 17, fontWeight: 800, color: champHero.color }}>
                  👑 {modal.championName}
                </div>
                <div style={{ fontSize: 12.5, color: '#cbd5e1' }}>
                  {modal.won
                    ? `เอาชนะ ${modal.opponentName} อย่างสมศักดิ์ศรีกลาง Event Arena!`
                    : `คุณพ่ายแพ้ในการดวลกับ ${modal.opponentName} แต่ได้รับรางวัลปลอบใจ`}
                </div>
              </div>

              {/* Rewards Summary */}
              <div style={{ display: 'flex', justifyContent: 'center', gap: 10, flexWrap: 'wrap', marginBottom: rewardCard ? 14 : 18 }}>
                {modal.gold > 0 && (
                  <div
                    style={{
                      padding: '8px 16px',
                      borderRadius: 12,
                      background: 'rgba(245,158,11,0.16)',
                      border: '1px solid rgba(245,158,11,0.55)',
                      color: '#fde68a',
                      fontWeight: 800,
                      fontSize: 15,
                    }}
                  >
                    💰 +{modal.gold} G
                  </div>
                )}
                {modal.fame > 0 && (
                  <div
                    style={{
                      padding: '8px 16px',
                      borderRadius: 12,
                      background: 'rgba(56,189,248,0.16)',
                      border: '1px solid rgba(56,189,248,0.55)',
                      color: '#7dd3fc',
                      fontWeight: 800,
                      fontSize: 15,
                    }}
                  >
                    🌟 +{modal.fame} Fame
                  </div>
                )}
              </div>

              {rewardCard && (
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, marginBottom: 18 }}>
                  <div style={{ fontSize: 12.5, color: '#6ee7b7', fontWeight: 700 }}>
                    🎁 รางวัลการ์ดแชมป์ลานประลอง (เก็บเข้า Binder แล้ว!)
                  </div>
                  <div style={{ width: 178 }}>
                    <CardVisual card={rewardCard} compact />
                  </div>
                </div>
              )}

              <button
                className="btn btn-roll"
                style={{ width: '100%', padding: '11px 16px', fontSize: 15 }}
                onClick={() => {
                  sfx.playClick();
                  const fromScroll = modal.fromScroll;
                  setModal(null);
                  if (!fromScroll) {
                    finishHumanTurn();
                  } else {
                    rerender();
                  }
                }}
              >
                {modal.fromScroll ? '⚔️ รับรางวัล & ดำเนินการเทิร์นต่อ' : '⚔️ รับรางวัล & จบเทิร์น'}
              </button>
            </div>
          </div>
        );
      })()}

      {modal?.type === 'boss_raid_briefing' && state.activeServerEvent && (() => {
        const ev = state.activeServerEvent;
        const isWorldBoss = modal.kind === 'world_boss';
        const prizeCard = getCard(ev.activeRewardCardId);
        const bossHp = isWorldBoss ? ev.bossHp : 145;
        const bossMaxHp = isWorldBoss ? WORLD_BOSS.maxHp : 145;
        const hpPct = Math.max(0, Math.min(100, Math.round((bossHp / bossMaxHp) * 100)));
        const standings = isWorldBoss
          ? state.players
              .map((p) => ({ id: p.id, name: p.name, avatar: p.avatar, dmg: ev.damageMap[p.id] || 0 }))
              .sort((a, b) => b.dmg - a.dmg)
          : [];

        return (
          <div className="modal-backdrop">
            <div
              className="modal-box"
              style={{
                maxWidth: 640,
                border: isWorldBoss ? '2px solid rgba(239,68,68,0.8)' : '2px solid rgba(56,189,248,0.8)',
                background: isWorldBoss
                  ? 'linear-gradient(160deg, rgba(36,10,14,0.98) 0%, rgba(15,23,42,0.97) 100%)'
                  : 'linear-gradient(160deg, rgba(12,20,40,0.98) 0%, rgba(15,23,42,0.97) 100%)',
                boxShadow: isWorldBoss
                  ? '0 24px 60px rgba(0,0,0,0.85), 0 0 38px rgba(239,68,68,0.32)'
                  : '0 24px 60px rgba(0,0,0,0.85), 0 0 38px rgba(56,189,248,0.3)',
              }}
            >
              <div className="modal-header" style={{ borderBottomColor: isWorldBoss ? 'rgba(239,68,68,0.35)' : 'rgba(56,189,248,0.35)' }}>
                <h2 style={{ color: isWorldBoss ? '#fca5a5' : '#7dd3fc' }}>
                  {isWorldBoss ? '🐉 WORLD BOSS RAID — Crimson Wyrm!' : '☄️ METEOR IMPACT — Chronos Meteor Titan!'}
                </h2>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 185px', gap: 16, alignItems: 'center', marginBottom: 14 }}>
                <div>
                  <div style={{ fontSize: 13.5, color: '#e2e8f0', lineHeight: 1.55, marginBottom: 10 }}>
                    {isWorldBoss
                      ? 'มังกรบรรพกาลแห่งเปลวเพลิงปรากฏตัว! คุณมีเวลา 3 เทิร์นในการระดมดาเมจให้มากที่สุด (ผู้ทำดาเมจรวมสูงสุด ≥ 120 DMG คว้าการ์ด LEGEND!)'
                      : 'ผู้พิทักษ์อุกกาบาตเฝ้ารักษาการ์ดระดับตำนาน! ปราบมันลงให้ได้เพื่อครอบครองการ์ด LEGEND ทันที!'}
                  </div>

                  {/* Boss HP Bar */}
                  <div style={{ marginBottom: 12 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5, fontWeight: 700, marginBottom: 4 }}>
                      <span style={{ color: '#fca5a5' }}>❤️ HP บอสคงเหลือ</span>
                      <span style={{ color: '#fef08a' }}>{bossHp} / {bossMaxHp} ({hpPct}%)</span>
                    </div>
                    <div style={{ height: 12, borderRadius: 999, background: 'rgba(2,6,23,0.8)', border: '1px solid rgba(239,68,68,0.45)', overflow: 'hidden' }}>
                      <div style={{ width: `${hpPct}%`, height: '100%', background: 'linear-gradient(90deg, #dc2626, #f97316)', transition: 'width 0.3s ease' }} />
                    </div>
                  </div>

                  {isWorldBoss && (
                    <div style={{ background: 'rgba(2,6,23,0.65)', border: '1px solid rgba(148,163,184,0.22)', borderRadius: 12, padding: 10 }}>
                      <div style={{ fontSize: 12, fontWeight: 800, color: '#fde68a', marginBottom: 6 }}>
                        🏆 อันดับดาเมจสะสมทั้งเกาะ (เหลือ {ev.turnsLeft} รอบ)
                      </div>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                        {standings.map((s, idx) => {
                          const sh = getHeroByAvatarOrId(s.avatar);
                          return (
                            <div key={s.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 12.5 }}>
                              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: s.id === human.id ? '#67e8f9' : '#e2e8f0', fontWeight: s.id === human.id ? 800 : 600 }}>
                                <span>#{idx + 1}</span>
                                <img src={sh.sprite} alt={s.name} style={{ width: 20, height: 20, objectFit: 'contain' }} />
                                <span>{s.name}</span>
                              </span>
                              <strong style={{ color: s.dmg >= 120 ? '#4ade80' : '#fbbf24' }}>{s.dmg} DMG</strong>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>

                {/* Prize Legend Card */}
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
                  <div style={{ fontSize: 11.5, fontWeight: 800, color: '#fbbf24', letterSpacing: '0.06em' }}>
                    🌟 รางวัลการ์ด LEGEND
                  </div>
                  <div style={{ width: 175 }}>
                    <CardVisual card={prizeCard} compact />
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', gap: 10, justifyContent: 'space-between', flexWrap: 'wrap' }}>
                <button
                  className="btn btn-roll"
                  style={{ flex: 1 }}
                  onClick={() => {
                    sfx.playFanfare();
                    if (isWorldBoss) {
                      beginBattle({
                        mode: 'boss',
                        maxTurns: 3,
                        enemyConfig: { ...WORLD_BOSS, hp: ev.bossHp, maxHp: WORLD_BOSS.maxHp },
                      });
                    } else {
                      beginBattle({
                        mode: 'meteor',
                        enemyConfig: {
                          id: 'boss_titan',
                          name: 'Chronos Meteor Titan',
                          icon: '☄️',
                          tier: 4,
                          hp: 145,
                          gold: 240,
                          startAura: 3,
                          maxAuraCap: 5,
                          maxCardsPerTurn: 3,
                          deck: ['R01', 'R07', 'R09', 'R10', 'R24', 'E01', 'E03', 'E05'],
                        },
                      });
                    }
                  }}
                >
                  {isWorldBoss ? '⚔️ บุกตี World Boss (3 เทิร์น)!' : '⚔️ ท้าดวล Chronos Meteor Titan!'}
                </button>
                <button
                  className="btn btn-ghost"
                  onClick={() => {
                    sfx.playClick();
                    logEvent(state, `🏃 คุณถอยตั้งหลักจาก ${isWorldBoss ? WORLD_BOSS.name : 'Chronos Meteor Titan'} เพื่อเตรียมตัวก่อน`, 'info');
                    setModal(null);
                    finishHumanTurn();
                  }}
                >
                  🏃 ถอยตั้งหลักก่อน
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {modal?.type === 'boss_raid_result' && (() => {
        const hpPct = Math.max(0, Math.min(100, Math.round((modal.bossHp / modal.bossMaxHp) * 100)));
        const prizeCard = modal.rewardCardId ? getCard(modal.rewardCardId) : null;
        const winnerHero = modal.winnerAvatar ? getHeroByAvatarOrId(modal.winnerAvatar) : null;
        return (
          <div className="modal-backdrop">
            <div
              className="modal-box"
              style={{
                maxWidth: 580,
                textAlign: 'center',
                border: modal.defeated ? '2px solid rgba(251,191,36,0.88)' : '2px solid rgba(239,68,68,0.7)',
                background: modal.defeated
                  ? 'linear-gradient(160deg, rgba(35,24,8,0.98) 0%, rgba(15,23,42,0.97) 100%)'
                  : 'linear-gradient(160deg, rgba(28,12,16,0.98) 0%, rgba(15,23,42,0.97) 100%)',
                boxShadow: '0 24px 60px rgba(0,0,0,0.85)',
              }}
            >
              <div style={{ fontSize: 12.5, fontWeight: 800, letterSpacing: '0.14em', color: modal.defeated ? '#fbbf24' : '#fca5a5', marginBottom: 4 }}>
                {modal.defeated ? '✦ BOSS SLAIN · VICTORY ✦' : '✦ RAID REPORT ✦'}
              </div>
              <h2 style={{ margin: '0 0 12px', fontSize: 23, color: modal.defeated ? '#fef08a' : '#f8fafc' }}>
                {modal.bossIcon} {modal.defeated ? `โค่น ${modal.bossName} สำเร็จ!` : `สรุปการบุกตี ${modal.bossName}`}
              </h2>

              <div style={{ display: 'flex', justifyContent: 'center', gap: 10, flexWrap: 'wrap', marginBottom: 14 }}>
                <div style={{ padding: '8px 16px', borderRadius: 12, background: 'rgba(239,68,68,0.18)', border: '1px solid rgba(239,68,68,0.55)', color: '#fca5a5', fontWeight: 800, fontSize: 15 }}>
                  💥 ดาเมจรอบนี้: +{modal.dmgDealt} DMG
                </div>
                <div style={{ padding: '8px 16px', borderRadius: 12, background: 'rgba(15,23,42,0.85)', border: '1px solid rgba(148,163,184,0.35)', color: '#fef08a', fontWeight: 800, fontSize: 15 }}>
                  ❤️ HP บอส: {modal.bossHp} / {modal.bossMaxHp}
                </div>
              </div>

              <div style={{ height: 11, borderRadius: 999, background: 'rgba(2,6,23,0.85)', border: '1px solid rgba(239,68,68,0.45)', overflow: 'hidden', marginBottom: 14 }}>
                <div style={{ width: `${hpPct}%`, height: '100%', background: 'linear-gradient(90deg, #dc2626, #f97316)' }} />
              </div>

              {modal.playerDefeated && (
                <div style={{ fontSize: 12.5, color: '#fca5a5', marginBottom: 12 }}>
                  💀 คุณพลาดท่าถูกส่งกลับเมือง แต่ดาเมจ +{modal.dmgDealt} DMG ยังคงลดเลือดบอสไว้ถาวร!
                </div>
              )}

              {modal.defeated && winnerHero && modal.winnerName && (
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 12,
                    padding: 12,
                    borderRadius: 14,
                    background: `radial-gradient(circle at 50% 40%, ${winnerHero.color}30 0%, rgba(2,6,23,0.82) 78%)`,
                    border: `1.5px solid ${winnerHero.color}88`,
                    marginBottom: 14,
                  }}
                >
                  <img src={winnerHero.sprite} alt={modal.winnerName} style={{ width: 64, height: 64, objectFit: 'contain' }} />
                  <div style={{ textAlign: 'left' }}>
                    <div style={{ fontSize: 11.5, color: '#fbbf24', fontWeight: 800 }}>🏆 MVP ดาเมจสูงสุด</div>
                    <div style={{ fontSize: 17, fontWeight: 800, color: winnerHero.color }}>{modal.winnerName}</div>
                    <div style={{ fontSize: 12, color: '#cbd5e1' }}>ได้รับ 🌟 +120 Fame{prizeCard ? ` และการ์ด [${prizeCard.name}]` : ''}</div>
                  </div>
                </div>
              )}

              {prizeCard && (
                <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 14 }}>
                  <div style={{ width: 170 }}>
                    <CardVisual card={prizeCard} compact />
                  </div>
                </div>
              )}

              {modal.standings.length > 0 && (
                <div style={{ background: 'rgba(2,6,23,0.65)', border: '1px solid rgba(148,163,184,0.22)', borderRadius: 12, padding: 10, marginBottom: 16, textAlign: 'left' }}>
                  <div style={{ fontSize: 12, fontWeight: 800, color: '#fde68a', marginBottom: 6 }}>
                    📊 ตารางอันดับดาเมจรวมทั้งเกาะ
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                    {modal.standings.map((s, idx) => {
                      const sh = getHeroByAvatarOrId(s.avatar);
                      return (
                        <div key={s.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 13 }}>
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7, color: s.id === human.id ? '#67e8f9' : '#e2e8f0', fontWeight: s.id === human.id ? 800 : 600 }}>
                            <span>#{idx + 1}</span>
                            <img src={sh.sprite} alt={s.name} style={{ width: 22, height: 22, objectFit: 'contain' }} />
                            <span>{s.name}</span>
                          </span>
                          <strong style={{ color: '#fbbf24' }}>{s.dmg} DMG</strong>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              <button
                className="btn btn-roll"
                style={{ width: '100%' }}
                onClick={() => {
                  sfx.playClick();
                  setModal(null);
                  finishHumanTurn();
                }}
              >
                ⚔️ ดำเนินการต่อ
              </button>
            </div>
          </div>
        );
      })()}

      {modal?.type === 'server_event_result' && (() => {
        const sum = modal.summary;
        const winnerHero = sum.winnerAvatar ? getHeroByAvatarOrId(sum.winnerAvatar) : null;
        const prizeCard = sum.rewardCardId ? getCard(sum.rewardCardId) : null;
        return (
          <div className="modal-backdrop">
            <div
              className="modal-box"
              style={{
                maxWidth: 560,
                textAlign: 'center',
                border: '2px solid rgba(251,191,36,0.8)',
                background: 'linear-gradient(160deg, rgba(20,16,38,0.98) 0%, rgba(15,23,42,0.97) 100%)',
                boxShadow: '0 24px 60px rgba(0,0,0,0.85), 0 0 36px rgba(251,191,36,0.25)',
              }}
            >
              <div style={{ fontSize: 12.5, fontWeight: 800, letterSpacing: '0.14em', color: '#fbbf24', marginBottom: 4 }}>
                ✦ SERVER EVENT CONCLUDED ✦
              </div>
              <h2 style={{ margin: '0 0 10px', fontSize: 23, color: '#fef08a' }}>
                {sum.eventIcon} สรุปผล {sum.eventName}
              </h2>
              <p style={{ fontSize: 13.5, color: '#cbd5e1', marginBottom: 14 }}>{sum.note}</p>

              {winnerHero && sum.winnerName && (
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 12,
                    padding: 12,
                    borderRadius: 14,
                    background: `radial-gradient(circle at 50% 40%, ${winnerHero.color}30 0%, rgba(2,6,23,0.82) 78%)`,
                    border: `1.5px solid ${winnerHero.color}88`,
                    marginBottom: 14,
                  }}
                >
                  <img src={winnerHero.sprite} alt={sum.winnerName} style={{ width: 68, height: 68, objectFit: 'contain' }} />
                  <div style={{ textAlign: 'left' }}>
                    <div style={{ fontSize: 11.5, color: '#fbbf24', fontWeight: 800 }}>🏆 ผู้ชนะอันดับ 1</div>
                    <div style={{ fontSize: 18, fontWeight: 800, color: winnerHero.color }}>{sum.winnerName}</div>
                    <div style={{ fontSize: 12.5, color: '#e2e8f0' }}>
                      คะแนนสูงสุด: <strong>{sum.topScore} {sum.scoreLabel}</strong> · 🌟 +120 Fame
                    </div>
                  </div>
                </div>
              )}

              {prizeCard && (
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, marginBottom: 14 }}>
                  <div style={{ fontSize: 12, color: '#6ee7b7', fontWeight: 700 }}>🎁 รางวัลการ์ดระดับ LEGEND</div>
                  <div style={{ width: 170 }}>
                    <CardVisual card={prizeCard} compact />
                  </div>
                </div>
              )}

              <div style={{ background: 'rgba(2,6,23,0.65)', border: '1px solid rgba(148,163,184,0.22)', borderRadius: 12, padding: 10, marginBottom: 16, textAlign: 'left' }}>
                <div style={{ fontSize: 12, fontWeight: 800, color: '#fde68a', marginBottom: 6 }}>
                  📊 ตารางคะแนนรวม (เกณฑ์ขั้นต่ำ {sum.minThreshold} {sum.scoreLabel})
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                  {sum.standings.map((s, idx) => {
                    const sh = getHeroByAvatarOrId(s.avatar);
                    return (
                      <div key={s.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 13 }}>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7, color: s.id === human.id ? '#67e8f9' : '#e2e8f0', fontWeight: s.id === human.id ? 800 : 600 }}>
                          <span>#{idx + 1}</span>
                          <img src={sh.sprite} alt={s.name} style={{ width: 22, height: 22, objectFit: 'contain' }} />
                          <span>{s.name}</span>
                        </span>
                        <strong style={{ color: s.score >= sum.minThreshold ? '#4ade80' : '#94a3b8' }}>
                          {s.score} {sum.scoreLabel}
                        </strong>
                      </div>
                    );
                  })}
                </div>
              </div>

              <button
                className="btn btn-roll"
                style={{ width: '100%' }}
                onClick={() => {
                  sfx.playClick();
                  setModal(null);
                  rerender();
                }}
              >
                ✨ รับทราบ & เล่นต่อ
              </button>
            </div>
          </div>
        );
      })()}

      {modal?.type === 'battle_intervene' && modal.rival.engagedBattle && (() => {
        const rival = modal.rival;
        const eb = rival.engagedBattle;
        if (!eb) return null;
        const rh = getHeroByAvatarOrId(rival.avatar);
        const mPct = Math.max(0, Math.min(100, Math.round((eb.monsterHp / eb.monsterMaxHp) * 100)));
        return (
          <div className="modal-backdrop">
            <div
              className="modal-box"
              style={{
                maxWidth: 600,
                border: '2px solid rgba(239,68,68,0.8)',
                background: 'linear-gradient(160deg, rgba(32,12,16,0.98) 0%, rgba(15,23,42,0.97) 100%)',
                boxShadow: '0 24px 60px rgba(0,0,0,0.88), 0 0 36px rgba(239,68,68,0.28)',
              }}
            >
              <div className="modal-header" style={{ borderBottomColor: 'rgba(239,68,68,0.38)' }}>
                <h2 style={{ color: '#fca5a5' }}>⚔️ แทรกแซงการต่อสู้! (BATTLE INTERVENTION)</h2>
              </div>

              <p style={{ fontSize: 13.5, color: '#e2e8f0', lineHeight: 1.55, marginBottom: 14 }}>
                คุณผ่านมาเจอ <strong style={{ color: rh.color }}>{rival.name}</strong> กำลังติดพันการต่อสู้กับ{' '}
                <strong style={{ color: '#fde047' }}>{eb.monsterIcon} {eb.monsterName}</strong> อยู่กลางทาง! คุณจะเลือกแทรกแซงอย่างไร?
              </p>

              {/* Rival vs Monster Visual Card */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr auto 1fr', gap: 12, alignItems: 'center', marginBottom: 16 }}>
                <div
                  style={{
                    background: `radial-gradient(circle at 50% 25%, ${rh.color}26 0%, rgba(2,6,23,0.8) 78%)`,
                    border: `1.5px solid ${rh.color}77`,
                    borderRadius: 14,
                    padding: 12,
                    textAlign: 'center',
                  }}
                >
                  <img src={rh.sprite} alt={rival.name} style={{ width: 68, height: 68, objectFit: 'contain' }} />
                  <div style={{ fontWeight: 800, color: rh.color, fontSize: 14.5, marginTop: 4 }}>{rival.name}</div>
                  <div style={{ fontSize: 12, color: '#cbd5e1', marginTop: 2 }}>❤️ {rival.hp}/{rival.maxHp} · 💰 {rival.gold}G</div>
                </div>

                <div style={{ fontSize: 22, fontWeight: 900, color: '#fbbf24' }}>⚔️</div>

                <div
                  style={{
                    background: 'radial-gradient(circle at 50% 25%, rgba(239,68,68,0.25) 0%, rgba(2,6,23,0.82) 78%)',
                    border: '1.5px solid rgba(239,68,68,0.65)',
                    borderRadius: 14,
                    padding: 12,
                    textAlign: 'center',
                  }}
                >
                  <div style={{ fontSize: 44, lineHeight: '68px' }}>{eb.monsterIcon}</div>
                  <div style={{ fontWeight: 800, color: '#fde047', fontSize: 14.5, marginTop: 4 }}>{eb.monsterName}</div>
                  <div style={{ fontSize: 12, color: '#fca5a5', marginTop: 2 }}>
                    ❤️ {eb.monsterHp}/{eb.monsterMaxHp} ({mPct}%) · 💰 +{eb.monsterGold}G
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <button
                  className="btn btn-roll"
                  onClick={() => {
                    sfx.playFanfare();
                    state.stepsLeft = 0;
                    state.validNextSteps = [];
                    logEvent(state, `⚡ คุณแทรกแซงวงต่อสู้ของ ${rival.name} — ชิงสู้กับ ${eb.monsterIcon} ${eb.monsterName} ก่อน!`, 'event');
                    beginBattle({
                      mode: 'pve',
                      maxTurns: 3,
                      interveningOwnerId: rival.id,
                      enemyConfig: {
                        id: eb.monsterId,
                        name: eb.monsterName,
                        icon: eb.monsterIcon,
                        tier: eb.monsterTier,
                        hp: eb.monsterHp,
                        maxHp: eb.monsterMaxHp,
                        deck: eb.monsterDeck,
                        gold: eb.monsterGold,
                        maxCardsPerTurn: eb.maxCardsPerTurn,
                      },
                    });
                  }}
                >
                  🐉 ชิงสู้กับมอนสเตอร์ {eb.monsterName} ก่อน! (HP เหลือ {eb.monsterHp}/{eb.monsterMaxHp} — ลุ้นลาสต์ช็อตชิงรางวัล!)
                </button>
                <button
                  className="btn btn-danger"
                  onClick={() => {
                    sfx.playFanfare();
                    state.stepsLeft = 0;
                    state.validNextSteps = [];
                    logEvent(state, `⚔️ คุณแทรกแซงวงต่อสู้ — ดักดวล PvP กับ ${rival.name} ก่อน!`, 'event');
                    beginBattle({
                      mode: 'pvp',
                      enemyConfig: {
                        id: rival.id,
                        name: rival.name,
                        avatar: rival.avatar,
                        hp: rival.hp,
                        maxHp: rival.maxHp,
                        deck: rival.battleDeck,
                        playerId: rival.id,
                      },
                    });
                  }}
                >
                  ⚔️ ดวลกับผู้เล่น {rival.name} ก่อน! (ฉวยโอกาสตอนบาดเจ็บ ❤️ {rival.hp}/{rival.maxHp})
                </button>
                <button
                  className="btn btn-ghost"
                  onClick={() => {
                    sfx.playClick();
                    const mid = modal.fromMidStep;
                    setModal(null);
                    if (!mid) {
                      continueNodeEncounter(human.nodeId);
                    } else {
                      rerender();
                    }
                  }}
                >
                  {modal.fromMidStep ? '🚶 ไม่ยุ่ง — เดินต่อ' : '🚶 ปล่อยผ่านไปเฉยๆ'}
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {modal?.type === 'sailor_intro' && (() => {
        const slides = [
          {
            badge: '⚓ DAWN PIER · ท่าเรือขึ้นฝั่ง (1/3)',
            title: bi('ยินดีต้อนรับสู่เกาะ Zenith, นักผจญภัย!', 'Welcome to Zenith Island, Adventurer!'),
            quote: bi(
              '“อ้าว! ตื่นแล้วเรอะ? เรือของเราเทียบท่าที่ Dawn Pier เรียบร้อยแล้ว! เบื้องหน้าเจ้าคือ Port Dawn และดินแดนทั้ง 8 แห่งเกาะ Zenith — ราชโองการจากนครหลวง Aetherion กำลังรอผู้กล้ามาไขปริศนา 4 ผนึกโบราณอยู่!”',
              '“Ahoy! Awake at last? We’ve just docked at Dawn Pier! Ahead lies Port Dawn and the 8 realms of Zenith Island — the Royal Decree from Aetherion awaits whoever can unlock the 4 Ancient Seals!”'
            ),
            tips: [
              bi('📍 ตอนนี้คุณและคู่แข่งทุกคนยืนอยู่ที่ ⚓ ท่าเรือ Dawn Pier', '📍 You and all challengers start right here at ⚓ Dawn Pier'),
              bi('🎲 กดปุ่ม ROLL DICE ด้านล่างแผนที่เพื่อทอยเต๋าและเดินขึ้นฝั่งเข้าเมือง', '🎲 Tap ROLL DICE below the map to roll and walk ashore'),
            ],
          },
          {
            badge: '🧭 คำแนะนำจากกะลาสีเรือ (2/3)',
            title: bi('ก้าวแรกที่ควรทำเมื่อขึ้นฝั่ง', 'Your First Steps Ashore'),
            quote: bi(
              '“ฟังคำแนะนำจากกะลาสีเก่าอย่างข้าไว้ให้ดี! เกาะนี้ไม่ได้วัดกันแค่กำลังรบ แต่ต้องรู้จักสะสมการ์ด สร้างชื่อเสียง และเก็บเบาะแสจากผู้คน!”',
              '“Take an old sailor’s advice! On this island, raw strength isn’t enough — build your deck, earn Fame, and gather clues from everyone you meet!”'
            ),
            tips: [
              bi('🏙️ แวะเมือง Port Dawn: ซื้อการ์ดเสริมเด็ค (ถือได้สูงสุด 20 ใบ), คุยกับ NPC และรับ 📜 เควสเมือง', '🏙️ Visit Port Dawn: buy cards (up to 20-card deck), chat with NPCs & take a 📜 City Quest'),
              bi('🌟 ค่าชื่อเสียง (Fame): หาได้หลักๆ จากการทำเควส, Event และช่วย NPC — ยิ่ง Fame สูง NPC จะยิ่งเปิดเผยเบาะแส 4 ผนึก!', '🌟 Fame: earned mainly from Quests, Events & NPCs — higher Fame unlocks hidden 4-Seal clues!'),
              bi('🧭 ตัวช่วยเดิน: เปิด Auto เพื่อดูจุดที่เดินถึงทั้งหมด และกด 🛑 หยุดเดินตรงนี้ ได้ทุกช่องโดยไม่ต้องเดินครบก้าว', '🧭 Travel QoL: toggle Auto to preview all reachable tiles, and tap 🛑 Stop Here on any tile mid-walk'),
            ],
          },
          {
            badge: '⚔️ กฎเหล็กแห่งการผจญภัย (3/3)',
            title: bi('ระวังมอนสเตอร์ & คู่แข่งระหว่างทาง!', 'Watch Out for Monsters & Rivals!'),
            quote: bi(
              '“อีกเรื่องสำคัญ! การสู้มอนสเตอร์บนถนนจำกัดรอบละ 3 เทิร์น หากยังไม่จบจะพักศึกฝุ่นตลบไว้แล้วสู้ต่อในเทิร์นหน้า — ระวังคู่แข่งผ่านมาแทรกแซงชิงมอนสเตอร์หรือดักตีเจ้าด้วยล่ะ! ขอให้โชคดีนะ!”',
              '“One last warning! Road monster fights pause after 3 turns in a brawl dust cloud and resume on your next turn — watch out for rivals passing by who can intervene to steal your kill or ambush you! Fair winds!”'
            ),
            tips: [
              bi('⏳ สู้มอนสเตอร์ครบ 3 เทิร์น → พักศึกฝุ่นตลบชั่วคราว และแทรกแซงวงสู้ของคู่แข่งได้!', '⏳ 3-Turn Monster Cap → pauses in a brawl dust cloud & rivals can intervene!'),
              bi('⛪ โบสถ์ศักดิ์สิทธิ์ (ทุกเมือง): แวะบันทึกจุดเกิด (Checkpoint), ฟื้นฟู HP เต็ม 100%, และคุยกับบาทหลวงลูเชียนเพื่อรับพร/เควสพิเศษ (ไม่มีโรงแรมในเมืองแล้ว!)', '⛪ Sanctuary Churches (every city): save Respawn Checkpoint, heal 100% HP, and meet Father Lucian for blessings & quests!'),
              bi('🏳️ หากพ่ายแพ้การต่อสู้ (ทุกกรณี): จะถูกส่งกลับโบสถ์ล่าสุดที่บันทึกไว้ พร้อมติดคูลดาวน์พักฟื้น 1–4 เทิร์นก่อนกลับมาลุยต่อ!', '🏳️ Any Battle Defeat: sent to your last saved Church with a random 1–4 turn recovery cooldown!'),
            ],
          },
        ];
        const curSlide = slides[modal.step] ?? slides[0];
        const isLast = modal.step >= slides.length - 1;

        return (
          <div className="modal-backdrop">
            <div
              className="modal-box"
              style={{
                maxWidth: 740,
                border: '2px solid rgba(56,189,248,0.75)',
                background: 'linear-gradient(160deg, rgba(10,22,42,0.98) 0%, rgba(15,23,42,0.97) 100%)',
                boxShadow: '0 24px 64px rgba(0,0,0,0.88), 0 0 36px rgba(56,189,248,0.25)',
              }}
            >
              <div className="modal-header" style={{ borderBottomColor: 'rgba(56,189,248,0.35)' }}>
                <h2 style={{ color: '#7dd3fc' }}>{curSlide.badge}</h2>
                <button
                  className="btn btn-sm btn-ghost"
                  onClick={() => {
                    sfx.playClick();
                    setModal(null);
                  }}
                >
                  {bi('ข้ามบทนำ ✕', 'Skip ✕')}
                </button>
              </div>

              <div style={{ display: 'flex', gap: 18, alignItems: 'flex-start', marginBottom: 16 }}>
                <div style={{ textAlign: 'center', flexShrink: 0 }}>
                  <img
                    src="/assets/npcs/npc_barnaby.jpg"
                    alt="Captain Barnaby"
                    style={{
                      width: 126,
                      height: 126,
                      borderRadius: 16,
                      objectFit: 'cover',
                      border: '2px solid rgba(56,189,248,0.75)',
                      boxShadow: '0 8px 24px rgba(0,0,0,0.6)',
                    }}
                  />
                  <div style={{ marginTop: 6, fontSize: 13.5, fontWeight: 800, color: '#fde68a' }}>
                    ⚓ กัปตัน Barnaby
                  </div>
                  <div style={{ fontSize: 11.5, color: '#94a3b8' }}>Dawn Pier Captain</div>
                </div>

                <div style={{ flex: 1 }}>
                  <h3 style={{ margin: '0 0 8px', fontSize: 20, color: '#f8fafc' }}>{curSlide.title}</h3>
                  <p
                    style={{
                      margin: '0 0 14px',
                      fontSize: 15,
                      lineHeight: 1.7,
                      color: '#e2e8f0',
                      fontStyle: 'italic',
                      background: 'rgba(2,6,23,0.55)',
                      padding: '12px 14px',
                      borderRadius: 12,
                      borderLeft: '3px solid #38bdf8',
                    }}
                  >
                    {curSlide.quote}
                  </p>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {curSlide.tips.map((tip, ti) => (
                      <div
                        key={ti}
                        style={{
                          padding: '9px 12px',
                          borderRadius: 10,
                          background: 'rgba(56,189,248,0.1)',
                          border: '1px solid rgba(56,189,248,0.28)',
                          fontSize: 14,
                          color: '#f1f5f9',
                          lineHeight: 1.5,
                        }}
                      >
                        {tip}
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
                <div style={{ display: 'flex', gap: 6 }}>
                  {slides.map((_, si) => (
                    <span
                      key={si}
                      style={{
                        width: si === modal.step ? 24 : 8,
                        height: 8,
                        borderRadius: 999,
                        background: si === modal.step ? '#38bdf8' : 'rgba(148,163,184,0.35)',
                        transition: 'all 0.2s ease',
                      }}
                    />
                  ))}
                </div>
                <div style={{ display: 'flex', gap: 8 }}>
                  {modal.step > 0 && (
                    <button
                      className="btn btn-ghost"
                      onClick={() => {
                        sfx.playClick();
                        setModal({ type: 'sailor_intro', step: modal.step - 1 });
                      }}
                    >
                      ← {bi('ย้อนกลับ', 'Back')}
                    </button>
                  )}
                  <button
                    className="btn btn-roll"
                    onClick={() => {
                      sfx.playClick();
                      if (isLast) {
                        if (state.introPendingIds && state.introPendingIds.length > 0) {
                          state.introPendingIds = state.introPendingIds.filter((id) => id !== human.id);
                          if (state.introPendingIds.length === 0) {
                            state.introPendingIds = undefined;
                            prevWaitingIntroRef.current = false;
                            logEvent(state, `🎲 สุ่มลำดับการเล่นเรียบร้อย: ${state.players.map((p, i) => `${i + 1}. ${p.name}`).join(' → ')}`, 'gold');
                            sfx.playFanfare();
                            setModal({ type: 'turn_order' });
                          } else {
                            setModal(null);
                            showMapToast(bi('⏳ พร้อมแล้ว! รอผู้เล่นคนอื่นอ่านบทนำให้จบ...', '⏳ Ready! Waiting for others to finish intro...'), 'cyan', 3200);
                          }
                          rerender(state);
                        } else {
                          logEvent(state, `🎲 สุ่มลำดับการเล่นเรียบร้อย: ${state.players.map((p, i) => `${i + 1}. ${p.name}`).join(' → ')}`, 'gold');
                          sfx.playFanfare();
                          setModal({ type: 'turn_order' });
                        }
                      } else {
                        setModal({ type: 'sailor_intro', step: modal.step + 1 });
                      }
                    }}
                  >
                    {isLast ? bi('🚀 ออกผจญภัยเลย!', '🚀 Start Adventure!') : bi('ถัดไป →', 'Next →')}
                  </button>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {modal?.type === 'turn_order' && (() => {
        const firstPlayer = state.players[0];
        return (
          <div className="modal-backdrop">
            <div
              className="modal-box"
              style={{
                maxWidth: 560,
                width: '94vw',
                border: '2px solid rgba(251, 191, 36, 0.85)',
                background: 'linear-gradient(160deg, rgba(15, 23, 42, 0.98) 0%, rgba(12, 20, 38, 0.98) 100%)',
                boxShadow: '0 20px 54px rgba(0,0,0,0.85), 0 0 32px rgba(245,158,11,0.28)',
                textAlign: 'center',
              }}
            >
              <div style={{ fontSize: 13, fontWeight: 800, color: '#fde047', letterSpacing: 1, marginBottom: 4 }}>
                🎲 {bi('สุ่มลำดับการเล่นเรียบร้อย!', 'RANDOM TURN ORDER DECIDED!')}
              </div>
              <h2 style={{ fontSize: 22, color: '#fff', marginBottom: 14 }}>
                {bi('ลำดับการเดินในเกมนี้', 'Turn Order for This Match')}
              </h2>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 16 }}>
                {state.players.map((pl, idx) => {
                  const ph = getHeroByAvatarOrId(pl.avatar);
                  const isMe = pl.id === human.id;
                  const rankColors = ['#fbbf24', '#cbd5e1', '#fb923c', '#94a3b8'];
                  const rankColor = rankColors[idx] ?? '#94a3b8';
                  return (
                    <div
                      key={pl.id}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 10,
                        padding: '8px 12px',
                        borderRadius: 12,
                        background: idx === 0 ? 'rgba(245,158,11,0.16)' : 'rgba(30,41,59,0.72)',
                        border: `1.5px solid ${idx === 0 ? '#fbbf24' : isMe ? ph.color : 'rgba(148,163,184,0.28)'}`,
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                        <span
                          style={{
                            width: 30,
                            height: 30,
                            borderRadius: '50%',
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontWeight: 900,
                            fontSize: 14,
                            color: '#0f172a',
                            background: rankColor,
                            flexShrink: 0,
                          }}
                        >
                          {idx + 1}
                        </span>
                        <img
                          src={getHeroPoseSprite(pl.avatar, idx === 0 ? 'attack' : 'idle')}
                          alt={pl.name}
                          style={{ width: 42, height: 42, objectFit: 'contain', flexShrink: 0 }}
                        />
                        <div style={{ textAlign: 'left', minWidth: 0 }}>
                          <div style={{ fontWeight: 800, color: ph.color, fontSize: 14.5, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                            {pl.name} {isMe ? bi('(คุณ)', '(You)') : ''}
                          </div>
                          <div style={{ fontSize: 11.5, color: '#94a3b8' }}>
                            {ph.name} · {pl.isHuman ? bi('👤 ผู้เล่น', '👤 Player') : '🤖 AI'}
                          </div>
                        </div>
                      </div>
                      <span
                        className="pill"
                        style={{
                          fontSize: 11.5,
                          fontWeight: 800,
                          borderColor: idx === 0 ? '#fbbf24' : 'rgba(148,163,184,0.35)',
                          color: idx === 0 ? '#fef08a' : '#cbd5e1',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {idx === 0 ? bi('⭐ เล่นคนแรก', '⭐ First') : bi(`ลำดับที่ ${idx + 1}`, `#${idx + 1}`)}
                      </span>
                    </div>
                  );
                })}
              </div>

              <button
                type="button"
                className="btn btn-roll"
                style={{ width: '100%', padding: '12px 18px', fontSize: 15.5 }}
                onClick={() => {
                  sfx.playClick();
                  setModal(null);
                  showMapToast(
                    firstPlayer
                      ? bi(`🚀 เริ่มเทิร์นที่ 1! ตาแรกเป็นของ ${firstPlayer.name}`, `🚀 Turn 1 begins! First up: ${firstPlayer.name}`)
                      : bi('🚀 เริ่มเทิร์นที่ 1!', '🚀 Turn 1 begins!'),
                    'gold',
                    3400
                  );
                }}
              >
                🚀 {bi('เริ่มเทิร์นที่ 1 เลย!', 'Start Turn 1!')}
              </button>
            </div>
          </div>
        );
      })()}

      {modal?.type === 'church' && (() => {
        const churchNode = NODE_MAP[modal.churchId];
        const healCost = 50;
        const actionUsed = Boolean(modal.healed || modal.blessed || modal.hpUpgraded);
        const canHeal = !actionUsed && human.hp < human.maxHp && human.gold >= healCost;
        const hpUpUsed = human.churchHpUpgrades ?? 0;
        const hpUpMax = 5;
        const hpUpCost = 150 * Math.pow(2, hpUpUsed); // 150 -> 300 -> 600 -> 1200 -> 2400 G
        const canUpgradeHp = !actionUsed && hpUpUsed < hpUpMax && human.gold >= hpUpCost;
        const fameHpBonus = Math.min(5, Math.floor((human.fame ?? 0) / 200)) * 10;
        const priestQuest = getSecretQuestById('sq_sanctuary_vow');
        const alreadyHasPriestQuest =
          human.activeQuests.includes('sq_sanctuary_vow') ||
          human.completedQuests.includes('sq_sanctuary_vow');
        const hasSecretSlot = !human.activeQuests.some((qid) => Boolean(getSecretQuestById(qid)));

        return (
          <div className="modal-backdrop">
            <div
              className="modal-box"
              style={{
                maxWidth: 700,
                border: '2px solid rgba(251,191,36,0.75)',
                background: 'linear-gradient(160deg, rgba(24,20,44,0.98) 0%, rgba(12,18,36,0.98) 100%)',
                boxShadow: '0 24px 64px rgba(0,0,0,0.88), 0 0 36px rgba(251,191,36,0.22)',
              }}
            >
              <div className="modal-header" style={{ borderBottomColor: 'rgba(251,191,36,0.35)' }}>
                <h2 style={{ color: '#fde68a' }}>⛪ {churchNode?.name ?? 'Sanctuary Church'}</h2>
                <span className="pill" style={{ borderColor: '#34d399', color: '#6ee7b7', fontSize: 12 }}>
                  📌 บันทึกจุดเกิดแล้ว (Checkpoint Saved)
                </span>
              </div>

              <div style={{ display: 'flex', gap: 18, alignItems: 'flex-start', marginBottom: 16 }}>
                <div style={{ textAlign: 'center', flexShrink: 0 }}>
                  <img
                    src="/assets/npcs/npc_priest.jpg"
                    alt="Father Lucian"
                    style={{
                      width: 128,
                      height: 128,
                      borderRadius: 16,
                      objectFit: 'cover',
                      border: '2px solid rgba(251,191,36,0.8)',
                      boxShadow: '0 8px 24px rgba(0,0,0,0.65)',
                    }}
                  />
                  <div style={{ marginTop: 6, fontSize: 13.5, fontWeight: 800, color: '#fde68a' }}>
                    ✝️ บาทหลวงลูเชียน
                  </div>
                  <div style={{ fontSize: 11.5, color: '#94a3b8' }}>Father Lucian</div>
                </div>

                <div style={{ flex: 1 }}>
                  <p
                    style={{
                      margin: '0 0 12px',
                      fontSize: 14.5,
                      lineHeight: 1.65,
                      color: '#f1f5f9',
                      fontStyle: 'italic',
                      background: 'rgba(2,6,23,0.55)',
                      padding: '12px 14px',
                      borderRadius: 12,
                      borderLeft: '3px solid #fbbf24',
                    }}
                  >
                    “ขอสันติสุขจงมีแด่เจ้า {human.name}... ข้าได้สลักชื่อของเจ้าลงบนแท่นศิลาของวิหารนี้แล้ว หากเจ้าพ่ายแพ้ในการต่อสู้ใดๆ แสงแห่งวิหารจะนำพาร่างของเจ้ากลับมาพักฟื้นที่นี่เสมอ”
                  </p>

                  <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 12 }}>
                    <span className="pill" style={{ borderColor: '#f87171', color: '#fecaca' }}>
                      ❤️ HP: {human.hp}/{human.maxHp}
                    </span>
                    <span className="pill" style={{ borderColor: '#fbbf24', color: '#fde68a' }}>
                      💰 เงินคงเหลือ: {human.gold} G
                    </span>
                  </div>

                  {modal.blessMsg && (
                    <div
                      style={{
                        padding: '10px 12px',
                        borderRadius: 10,
                        background: 'rgba(56,189,248,0.14)',
                        border: '1px solid rgba(56,189,248,0.45)',
                        color: '#bae6fd',
                        fontSize: 13.5,
                        marginBottom: 10,
                      }}
                    >
                      {modal.blessMsg}
                    </div>
                  )}
                </div>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div style={{ fontSize: 12.5, color: actionUsed ? '#6ee7b7' : '#fde68a', fontWeight: 700, textAlign: 'center' }}>
                  {actionUsed
                    ? '✅ ใช้สิทธิ์กิจกรรมโบสถ์ในเทิร์นนี้แล้ว (เลือกได้ 1 อย่างต่อเทิร์น)'
                    : '⛪ เลือกทำกิจกรรมที่โบสถ์ได้อย่างใดอย่างหนึ่ง (1 อย่างต่อเทิร์น)'}
                </div>
                <button
                  className="btn btn-roll"
                  disabled={!canHeal}
                  onClick={() => {
                    if (!canHeal) return;
                    sfx.playHeal(true);
                    human.gold -= healCost;
                    human.hp = human.maxHp;
                    logEvent(state, `⛪ ${human.name} สวดภาวนาฟื้นฟูพลังที่ ${churchNode?.name} (-${healCost} G, HP เต็ม 100%)`, 'gold');
                    setModal({ ...modal, healed: true, blessMsg: '✨ แสงศักดิ์สิทธิ์โอบล้อมกายเจ้า — ฟื้นฟู HP เต็ม 100% แล้ว!' });
                    rerender();
                  }}
                >
                  {actionUsed
                    ? modal.healed
                      ? '✅ ฟื้นฟูพลังชีวิตเต็ม 100% แล้ว'
                      : '🙏 สวดภาวนาฟื้นฟู HP (ใช้สิทธิ์เทิร์นนี้ไปแล้ว)'
                    : human.hp >= human.maxHp
                    ? '❤️ พลังชีวิตเต็ม 100% อยู่แล้ว'
                    : `🙏 สวดภาวนาฟื้นฟู HP เต็ม 100% (${healCost} G)`}
                </button>

                <button
                  className="btn btn-city"
                  disabled={!canUpgradeHp}
                  onClick={() => {
                    if (!canUpgradeHp) return;
                    sfx.playFanfare();
                    human.gold -= hpUpCost;
                    human.churchHpUpgrades = hpUpUsed + 1;
                    syncPlayerMaxHp(state, human, false);
                    logEvent(
                      state,
                      `⛪ [เสริมพลังชีวิตถาวร] ${human.name} ถวาย ${hpUpCost.toLocaleString()} G ที่ ${churchNode?.name} → +10 Max HP (รวม ${human.maxHp} HP · ${human.churchHpUpgrades}/${hpUpMax})`,
                      'gold'
                    );
                    setModal({
                      ...modal,
                      hpUpgraded: true,
                      blessMsg: `❤️ แสงศักดิ์สิทธิ์หล่อเลี้ยงวิญญาณ! Max HP ถาวรเพิ่มขึ้นเป็น ${human.maxHp} HP (จากชื่อเสียง +${fameHpBonus} · จากโบสถ์ +${(human.churchHpUpgrades ?? 0) * 10})`,
                    });
                    rerender();
                  }}
                >
                  {hpUpUsed >= hpUpMax
                    ? `❤️ เสริมพลังชีวิตจากโบสถ์ครบสูงสุดแล้ว (${hpUpMax}/${hpUpMax} · +50 Max HP)`
                    : actionUsed
                    ? modal.hpUpgraded
                      ? `✅ เสริมพลังชีวิตถาวร +10 Max HP แล้ว (${hpUpUsed}/${hpUpMax})`
                      : '❤️ เสริมพลังชีวิตถาวร (ใช้สิทธิ์เทิร์นนี้ไปแล้ว)'
                    : `❤️ เสริมพลังชีวิตถาวร +10 Max HP (${hpUpCost.toLocaleString()} G · ${hpUpUsed}/${hpUpMax})`}
                </button>

                <button
                  className="btn btn-binder"
                  disabled={actionUsed}
                  onClick={() => {
                    if (actionUsed) return;
                    sfx.playMagic();
                    const roll = Math.random();
                    let msg = '';
                    if (roll < 0.34) {
                      human.buffs.battleShield += 18;
                      human.buffs.battleWard += 12;
                      msg = '🛡️ [พรแห่งโล่แสง] บาทหลวงประสาทพรให้ศึกถัดไปเริ่มพร้อม +18 Shield และ +12 Barrier!';
                      logEvent(state, `⛪ [พรจากบาทหลวง] ${human.name} ได้รับ +18 Shield & +12 Barrier สำหรับศึกถัดไป!`, 'gold');
                    } else if (roll < 0.68) {
                      awardFame(state, human, 25, 'ร่วมพิธีสวดภาวนาและบริจาคทานที่โบสถ์');
                      msg = '🌟 [จิตศรัทธาแห่งวิหาร] ชาวเมืองซาบซึ้งในศรัทธาของคุณ — ได้รับ +25 Fame!';
                      logEvent(state, `⛪ ${msg}`, 'gold');
                    } else {
                      const pool = CARDS.filter((c) => c.kind === 'spell' && c.rarity !== 'epic');
                      const gift = pool[Math.floor(Math.random() * pool.length)];
                      grantCardToPlayer(state, human, gift.id, true);
                      msg = `📜 [คัมภีร์ศักดิ์สิทธิ์] บาทหลวงมอบการ์ดเวท [${gift.name}] ให้พกติดตัวเดินทาง!`;
                      logEvent(state, `⛪ [ของขวัญจากบาทหลวง] ${human.name} ได้รับการ์ดเวท [${gift.name}]!`, 'gold');
                    }
                    setModal({ ...modal, blessed: true, blessMsg: msg });
                    rerender();
                  }}
                >
                  {actionUsed
                    ? modal.blessed
                      ? '✅ รับพรจากบาทหลวงในเทิร์นนี้แล้ว'
                      : '✨ รับพร & ฟังนิมิตจากบาทหลวง (ใช้สิทธิ์เทิร์นนี้ไปแล้ว)'
                    : '✨ รับพร & ฟังนิมิตจากบาทหลวง (อีเวนต์โบสถ์)'}
                </button>

                {priestQuest && human.activeQuests.includes(priestQuest.id) && evaluateQuestSteps(human, priestQuest).allDone && (
                  <button
                    className="btn btn-roll"
                    onClick={() => {
                      if (claimSecretQuest(state, human, priestQuest.id)) {
                        sfx.playFanfare();
                        const rw = getCard(priestQuest.rewardCardId);
                        setModal({
                          ...modal,
                          blessMsg: `🏆 ส่งเควส [${priestQuest.title}] สำเร็จ! ได้รับการ์ด [${rw.name}]${priestQuest.rewardGold ? ` และ +${priestQuest.rewardGold} G` : ''} + 🌟 150 Fame!`,
                        });
                        rerender();
                      }
                    }}
                  >
                    🏆 ส่งเควส [{priestQuest.title}] กับบาทหลวงลูเชียน!
                  </button>
                )}

                {priestQuest && !alreadyHasPriestQuest && (
                  <button
                    className="btn btn-city"
                    disabled={actionUsed || !hasSecretSlot}
                    onClick={() => {
                      if (actionUsed) return;
                      sfx.playClick();
                      setModal({ type: 'secret_npc', questId: priestQuest.id, stage: 'dialogue' });
                    }}
                  >
                    {actionUsed
                      ? '📜 เควสพิเศษของบาทหลวง (ใช้สิทธิ์เทิร์นนี้ไปแล้ว)'
                      : hasSecretSlot
                      ? `📜 สนทนารับเควสพิเศษของบาทหลวง: [${priestQuest.title}]`
                      : '📜 สล็อตเควสลับเต็มแล้ว (ทำเควสลับปัจจุบันให้เสร็จก่อน)'}
                  </button>
                )}

                <button
                  className={actionUsed ? 'btn btn-roll' : 'btn btn-ghost'}
                  onClick={() => {
                    sfx.playClick();
                    finishHumanTurn();
                  }}
                >
                  ✅ ออกจากโบสถ์ &amp; จบเทิร์น
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {modal?.type === 'church_recovery' && (() => {
        const recP = state.players.find((p) => p.id === modal.playerId);
        if (!recP) return null;
        const rh = getHeroByAvatarOrId(recP.avatar);
        const churchName = NODE_MAP[recP.nodeId]?.name ?? 'Sanctuary Church';
        const cdLeft = recP.defeatedCooldown ?? 1;
        const willRecoverNow = cdLeft <= 1;

        return (
          <div className="modal-backdrop">
            <div
              className="modal-box"
              style={{
                maxWidth: 540,
                textAlign: 'center',
                border: '2px solid rgba(248,113,113,0.75)',
                background: 'radial-gradient(circle at 50% 18%, rgba(127,29,29,0.34) 0%, rgba(10,15,32,0.98) 70%)',
                boxShadow: '0 24px 64px rgba(0,0,0,0.88), 0 0 36px rgba(248,113,113,0.28)',
              }}
            >
              <div style={{ fontSize: 12.5, fontWeight: 800, letterSpacing: '0.14em', color: '#fca5a5', marginBottom: 6 }}>
                🏳️ SANCTUARY RECOVERY · พักฟื้นที่โบสถ์ 🏳️
              </div>
              <img
                src={getHeroPoseSprite(recP.avatar, 'defeated')}
                alt={`${recP.name} Defeated`}
                style={{
                  width: 142,
                  height: 142,
                  objectFit: 'contain',
                  filter: 'drop-shadow(0 6px 14px rgba(0,0,0,0.85))',
                  marginBottom: 8,
                }}
              />
              <h2 style={{ margin: '0 0 6px', fontSize: 23, color: rh.color }}>
                {recP.name} กำลังพักฟื้นอาการบาดเจ็บ!
              </h2>
              <p style={{ fontSize: 14.5, color: '#cbd5e1', marginBottom: 14, lineHeight: 1.6 }}>
                📍 สถานที่: <strong style={{ color: '#fde68a' }}>⛪ {churchName}</strong>
                <br />
                ⏳ ต้องพักฟื้นอีก <strong style={{ color: '#fca5a5', fontSize: 17 }}>{cdLeft} เทิร์น</strong> ก่อนจะกลับมาลุยต่อได้
              </p>
              <button
                className="btn btn-roll"
                style={{ width: '100%', padding: '12px 18px', fontSize: 15.5 }}
                onClick={() => {
                  sfx.playHeal(willRecoverNow);
                  const nextCd = Math.max(0, cdLeft - 1);
                  recP.defeatedCooldown = nextCd;
                  if (nextCd === 0) {
                    recP.hp = recP.maxHp;
                    logEvent(state, `⛪ ${recP.name} พักฟื้นที่ ${churchName} ครบกำหนดแล้ว! ฟื้น HP เต็ม 100% พร้อมลุยต่อในเทิร์นหน้า!`, 'gold');
                    showMapToast(`⛪ ${recP.name} หายดีแล้ว! พร้อมออกเดินทางในเทิร์นหน้า`, 'gold', 2600);
                  } else {
                    logEvent(state, `🏳️ ${recP.name} พักฟื้นที่ ${churchName} (เหลืออีก ${nextCd} เทิร์น)`, 'warn');
                  }
                  finishHumanTurn();
                }}
              >
                {willRecoverNow
                  ? '✨ พักฟื้นครบกำหนด! (ฟื้น HP เต็ม & จบเทิร์นนี้)'
                  : `🏳️ พักฟื้น 1 เทิร์น (เหลืออีก ${cdLeft - 1} เทิร์น)`}
              </button>
            </div>
          </div>
        );
      })()}

      {modal?.type === 'hotseat_handoff' && (() => {
        const nextP = state.players.find((p) => p.id === modal.playerId);
        if (!nextP) return null;
        const nh = getHeroByAvatarOrId(nextP.avatar);
        return (
          <div className="modal-backdrop">
            <div
              className="modal-box"
              style={{
                maxWidth: 520,
                textAlign: 'center',
                border: `2px solid ${nh.color}`,
                background: `radial-gradient(circle at 50% 20%, ${nh.color}28 0%, rgba(10,15,32,0.98) 72%)`,
                boxShadow: `0 24px 60px rgba(0,0,0,0.88), 0 0 36px ${nh.color}44`,
              }}
            >
              <div style={{ fontSize: 12.5, fontWeight: 800, letterSpacing: '0.14em', color: '#38bdf8', marginBottom: 6 }}>
                ✦ HOTSEAT TURN HANDOFF · สลับผู้เล่น ✦
              </div>
              <img
                src={nh.sprite}
                alt={nextP.name}
                style={{
                  width: 110,
                  height: 110,
                  objectFit: 'contain',
                  filter: `drop-shadow(0 0 16px ${nh.color}) drop-shadow(0 6px 10px rgba(0,0,0,0.85))`,
                  marginBottom: 8,
                }}
              />
              <h2 style={{ margin: '0 0 6px', fontSize: 24, color: nh.color }}>
                ถึงตาของ {nextP.name}!
              </h2>
              <p style={{ fontSize: 14.5, color: '#cbd5e1', marginBottom: 18 }}>
                ส่งหน้าจอให้ <strong style={{ color: '#fff' }}>{nextP.name}</strong> ({nh.name} · ❤️ {nextP.hp}/{nextP.maxHp} · 💰 {nextP.gold} G · 🌟 {nextP.fame} Fame)
              </p>
              <button
                className="btn btn-roll"
                style={{ width: '100%', padding: '12px 18px', fontSize: 16 }}
                onClick={() => {
                  sfx.playClick();
                  setModal(null);
                  focusNodeZone(nextP.nodeId, false);
                }}
              >
                ⚔️ พร้อมแล้ว — เริ่มเทิร์นของ {nextP.name}!
              </button>
            </div>
          </div>
        );
      })()}

      {modal?.type === 'battle_reward' && (() => {
        const card = modal.cardId ? getCard(modal.cardId) : null;
        return (
          <div className="modal-backdrop">
            <div className="modal-box" style={{ maxWidth: 460, textAlign: 'center', padding: 24 }}>
              <div className="modal-header" style={{ justifyContent: 'center' }}>
                <div className="modal-title">{modal.title}</div>
              </div>
              <p style={{ fontSize: 13.5, color: '#cbd5e1', marginBottom: 12 }}>{modal.subtitle}</p>
              <div className="pill" style={{ display: 'inline-block', marginBottom: 16, borderColor: '#f59e0b', color: '#fde047', fontSize: 15 }}>
                💰 รางวัลเงินสด: +{modal.gold} G
              </div>

              {card && (
                <div style={{ maxWidth: 230, margin: '0 auto 18px', textAlign: 'left' }}>
                  <div style={{ textAlign: 'center', fontSize: 12.5, color: '#00f0ff', fontWeight: 700, marginBottom: 8 }}>
                    ✨ CARD GET! — {card.name}
                  </div>
                  <CardVisual card={card} />
                </div>
              )}

              <div>
                <button
                  className="btn btn-roll"
                  onClick={() => {
                    sfx.playClick();
                    finishHumanTurn();
                  }}
                >
                  ✅ รับรางวัลและดำเนินการต่อ
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {sealAlert && (() => {
        const dh = getHeroByAvatarOrId(sealAlert.discovererAvatar);
        return (
          <div
            className="modal-backdrop"
            style={{ zIndex: 2500 }}
            onClick={() => {
              sfx.playClick();
              setSealAlert(null);
            }}
          >
            <div
              className="modal-box"
              style={{
                maxWidth: 580,
                textAlign: 'center',
                border: '2px solid rgba(251,191,36,0.9)',
                background: 'radial-gradient(circle at 50% 18%, rgba(245,158,11,0.24) 0%, rgba(10,16,34,0.98) 70%)',
                boxShadow: '0 24px 72px rgba(0,0,0,0.92), 0 0 42px rgba(251,191,36,0.38)',
                padding: 24,
              }}
              onClick={(e) => e.stopPropagation()}
            >
              <div style={{ fontSize: 12.5, fontWeight: 900, letterSpacing: '0.14em', color: '#fde047', marginBottom: 8 }}>
                👑 ประกาศปลดล็อกเบาะแสผนึกราชบัลลังก์ · ผนึกที่ {sealAlert.sealIndex}/{sealAlert.totalSeals} 👑
              </div>

              <div
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 12,
                  padding: '8px 16px',
                  borderRadius: 999,
                  background: 'rgba(15,23,42,0.85)',
                  border: `1.5px solid ${dh.color}`,
                  marginBottom: 14,
                }}
              >
                <img
                  src={getHeroPoseSprite(dh.id, 'idle')}
                  alt={sealAlert.discovererName}
                  style={{ width: 46, height: 46, objectFit: 'contain', filter: `drop-shadow(0 0 8px ${dh.color})` }}
                />
                <div style={{ textAlign: 'left' }}>
                  <div style={{ fontSize: 15.5, fontWeight: 900, color: dh.color }}>
                    🔍 {sealAlert.discovererName} ค้นพบผนึกลับ!
                  </div>
                  {sealAlert.source && (
                    <div style={{ fontSize: 12, color: '#94a3b8' }}>แหล่งที่มา: {sealAlert.source}</div>
                  )}
                </div>
              </div>

              <div
                className="panel"
                style={{
                  borderColor: 'rgba(251,191,36,0.65)',
                  background: 'rgba(9,15,29,0.88)',
                  textAlign: 'left',
                  padding: '16px 18px',
                  marginBottom: 14,
                }}
              >
                <div style={{ fontSize: 17.5, fontWeight: 900, color: '#fef08a', marginBottom: 6 }}>
                  🔸 ผนึกที่ {sealAlert.sealIndex}: {sealAlert.title}
                </div>
                <div style={{ fontSize: 15, color: '#f1f5f9', lineHeight: 1.6 }}>
                  {sealAlert.desc}
                </div>
              </div>

              <div style={{ fontSize: 12.5, color: '#94a3b8', marginBottom: 16 }}>
                📢 เงื่อนไขผนึกนี้เปิดเผยให้ผู้เล่นทุกคนเห็นพร้อมกัน — ความคืบหน้าจะนับแยกเป็นรายบุคคล!
              </div>

              <button
                className="btn btn-roll"
                style={{ width: '100%', padding: '11px 18px', fontSize: 15 }}
                onClick={() => {
                  sfx.playClick();
                  if (state.demonKing) {
                    state.demonKing.lastRevealedAlert = undefined;
                    saveGameState(state, activeUserId);
                  }
                  setSealAlert(null);
                }}
              >
                ✅ รับทราบ
              </button>
            </div>
          </div>
        );
      })()}

      {state.winner && (
        <div className="modal-backdrop">
          <div className="modal-box" style={{ maxWidth: 560, textAlign: 'center', padding: 26 }}>
            <div style={{ fontSize: 56 }}>🏆</div>
            <h2 style={{ color: 'var(--gold-light)', margin: '8px 0' }}>🏆 ZENITH REACHED — ผู้พิชิตแห่ง Journey Nexus Zenith!</h2>
            <p style={{ fontSize: 15, marginBottom: 18 }}>{state.winReason}</p>
            <div className="panel" style={{ textAlign: 'left', marginBottom: 18 }}>
              {ranked.map((p, i) => (
                <div key={p.id} className="rank-row">
                  <span>{i + 1}. {p.avatar} {p.name}</span>
                  <span>★{countSpecialCards(p)} · {getPlayerScore(p)} pts</span>
                </div>
              ))}
            </div>
            <button className="btn btn-roll" onClick={() => setScreen('title')}>🏠 กลับหน้าหลักเพื่อเริ่มเกมใหม่</button>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
