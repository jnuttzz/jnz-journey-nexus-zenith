import { CARDS, getCard, RARITIES, STARTER_CLASSES } from '../data/cards';
import { getHeroByAvatarOrId, HERO_CHARACTERS } from '../data/characters';
import { rollDemonKingQuest } from '../data/demonKing';
import { rollMatchCityQuests } from '../data/quests';
import { CITIES, NODE_MAP, ZONE_MAP } from '../data/world';
import { AiDifficulty, BoardNode, CardDef, GameMode, GameState, PlayerState, ShopSlot } from '../types/game';

const SAVE_KEY = 'greedbound_save_v1';

function randChoice<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

export interface LobbyRivalConfig {
  heroId: string;
  name?: string;
  isHuman?: boolean;
  customDeck?: string[];
}

export interface NewGameConfig {
  userId?: string;
  playerName?: string;
  avatar?: string;
  customDeck?: string[];
  starterClassId?: string;
  winTarget?: number;
  maxRounds?: number;
  aiDifficulty?: AiDifficulty;
  gameMode?: GameMode;
  starterHp?: 100 | 150 | 200;
  bossMaxHp?: number;
  lobbyRivals?: LobbyRivalConfig[];
}

export function createInitialState(config: NewGameConfig = {}): GameState {
  const winTarget = config.winTarget ?? 5;
  const maxRounds = config.maxRounds ?? 35;
  const aiDifficulty: AiDifficulty = config.aiDifficulty ?? 'normal';
  const gameMode: GameMode = config.gameMode ?? (config.starterHp === 200 ? 'nightmare' : config.starterHp === 150 ? 'full' : 'quick');
  const starterHp: 100 | 150 | 200 = config.starterHp ?? (gameMode === 'nightmare' ? 200 : gameMode === 'full' ? 150 : 100);
  const aiBaseGold = aiDifficulty === 'easy' ? 220 : aiDifficulty === 'hard' ? 420 : 300;
  const starter = STARTER_CLASSES.find((s) => s.id === config.starterClassId) ?? STARTER_CLASSES[0];
  const playerName = (config.playerName || config.userId || '').trim() || 'Hunter';
  const startDeck = config.customDeck && config.customDeck.length >= 6 ? [...config.customDeck] : [...starter.deck];
  const hero = getHeroByAvatarOrId(config.avatar || starter.avatar);
  const startAvatar = hero.avatar;
  const startDice = [...starter.dicePocket, ...(hero.startDiceCard ? [hero.startDiceCard] : [])];
  const startSpells = [...starter.spellPocket, ...(hero.startSpellCard ? [hero.startSpellCard] : [])];

  // Build guaranteed unique rivals/players from Lobby selection (or default 3 unique AI rivals)
  const usedHeroIds = new Set<string>([hero.id]);
  const chosenRivals: { hero: (typeof HERO_CHARACTERS)[number]; customName?: string; isHuman?: boolean; customDeck?: string[] }[] = [];

  if (config.lobbyRivals && config.lobbyRivals.length > 0) {
    config.lobbyRivals.slice(0, 3).forEach((r) => {
      const h = HERO_CHARACTERS.find((c) => c.id === r.heroId);
      if (h && !usedHeroIds.has(h.id)) {
        usedHeroIds.add(h.id);
        chosenRivals.push({ hero: h, customName: r.name, isHuman: Boolean(r.isHuman), customDeck: r.customDeck });
      }
    });
  }

  if (chosenRivals.length === 0) {
    const rivalPool = HERO_CHARACTERS.filter((h) => !usedHeroIds.has(h.id));
    ['lyra', 'varek', 'aurelia'].forEach((prefId) => {
      const pick = rivalPool.find((h) => h.id === prefId && !usedHeroIds.has(h.id))
        ?? rivalPool.find((h) => !usedHeroIds.has(h.id));
      if (pick) {
        usedHeroIds.add(pick.id);
        chosenRivals.push({ hero: pick });
      }
    });
  }

  const cardRemaining: Record<string, number> = {};
  CARDS.forEach((c) => {
    cardRemaining[c.id] = c.limit;
  });

  const aiRoles = ['COLLECTOR', 'HUNTER', 'TYCOON'] as const;
  const aiPlayers: PlayerState[] = chosenRivals.map(({ hero: aiHero, customName, isHuman: slotHuman, customDeck: slotDeck }, idx) => {
    const aiDeck = slotHuman && slotDeck && slotDeck.length >= 6 ? [...slotDeck] : [...aiHero.starterDeck];
    const aiDice = slotHuman
      ? [...starter.dicePocket, ...(aiHero.startDiceCard ? [aiHero.startDiceCard] : [])]
      : ['D03', ...(aiHero.startDiceCard ? [aiHero.startDiceCard] : ['D07'])];
    const aiSpells = slotHuman
      ? [...starter.spellPocket, ...(aiHero.startSpellCard ? [aiHero.startSpellCard] : [])]
      : [idx % 2 === 0 ? 'S04' : 'S01', ...(aiHero.startSpellCard ? [aiHero.startSpellCard] : ['S06'])];
    return {
      id: slotHuman ? `p${idx + 2}` : `ai_${aiHero.id}_${idx + 1}`,
      name: customName?.trim() || (slotHuman ? `P${idx + 2} · ${aiHero.name}` : `${aiHero.name} (${aiHero.thaiTitle})`),
      isHuman: Boolean(slotHuman),
      archetype: slotHuman ? 'HOTSEAT' : aiRoles[idx % aiRoles.length],
      color: aiHero.color,
      avatar: aiHero.avatar,
      nodeId: 'zd_pier_start',
      lastCityId: 'port_dawn',
      lastChurchId: 'ch_dawn',
      defeatedCooldown: 0,
      visitedCities: ['port_dawn'],
      visitedZones: ['z_dawn'],
      hp: starterHp,
      maxHp: starterHp,
      baseMaxHp: starterHp,
      churchHpUpgrades: 0,
      gold: (slotHuman ? starter.startGold : aiBaseGold) + (aiHero.startGoldBonus ?? 0),
      fame: 0,
      battleDeck: [...aiDeck],
      dicePocket: aiDice,
      spellPocket: aiSpells,
      collection: [...aiDeck],
      activeQuests: [],
      completedQuests: [],
      stats: { monstersKilled: 0, battlesWon: 0, pvpWon: 0 },
      buffs: {
        diceBonus: 0,
        bound: false,
        safeBubble: 0,
        rulerCd: 0,
        battleShield: !slotHuman && aiDifficulty === 'hard' ? 10 : 0,
        battleWard: !slotHuman && aiDifficulty === 'hard' ? 10 : 0,
        battleBonusAura: !slotHuman && aiDifficulty === 'hard' ? 1 : 0,
        battleStartPoison: 0,
      },
      rerolledCityTurn: false,
    };
  });

  const players: PlayerState[] = [
    {
      id: 'p1',
      name: playerName,
      isHuman: true,
      archetype: starter.id.toUpperCase(),
      color: hero.color,
      avatar: startAvatar,
      nodeId: 'zd_pier_start',
      lastCityId: 'port_dawn',
      lastChurchId: 'ch_dawn',
      defeatedCooldown: 0,
      visitedCities: ['port_dawn'],
      visitedZones: ['z_dawn'],
      hp: starterHp,
      maxHp: starterHp,
      baseMaxHp: starterHp,
      churchHpUpgrades: 0,
      gold: starter.startGold + (hero.startGoldBonus ?? 0),
      fame: 0,
      battleDeck: [...startDeck],
      dicePocket: startDice,
      spellPocket: startSpells,
      collection: [...startDeck],
      activeQuests: [],
      completedQuests: [],
      stats: { monstersKilled: 0, battlesWon: 0, pvpWon: 0 },
      buffs: {
        diceBonus: 0,
        bound: false,
        safeBubble: 0,
        rulerCd: 0,
        battleShield: 0,
        battleWard: 0,
        battleBonusAura: 0,
        battleStartPoison: 0,
      },
      rerolledCityTurn: false,
    },
    ...aiPlayers,
  ];

  // Randomize Turn Order (Fisher-Yates shuffle) at the start of every match!
  for (let i = players.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = players[i];
    players[i] = players[j];
    players[j] = tmp;
  }

  const state: GameState = {
    round: 1,
    maxRounds,
    winTarget,
    aiDifficulty,
    gameMode,
    currentPlayerIndex: 0,
    phase: 'PRE_MOVE',
    spellUsedThisTurn: false,
    diceCardUsedThisTurn: false,
    lastDiceRoll: null,
    lastDiceValues: [],
    stepsLeft: 0,
    prevStepNodeId: null,
    validNextSteps: [],
    reachableNodes: [],
    shops: {},
    activeMiniEventCity: null,
    shopRefreshCountdown: 3,
    serverEventCountdown: 15, // Pass 15 rounds first before entering the random Server Event phase
    activeServerEvent: null,
    roadNpcMarkers: [],
    eventHistoryIndex: 0,
    cardRemaining,
    cityQuests: rollMatchCityQuests(),
    discoveredQuestCities: [],
    demonKing: rollDemonKingQuest(winTarget >= 7, config.bossMaxHp),
    players,
    logs: [],
    winner: null,
    winReason: '',
  };

  refreshAllShops(state);
  const turnOrderText = players.map((pl, idx) => `${idx + 1}. ${pl.name}`).join(' ➜ ');
  logEvent(state, `🎲 [สุ่มลำดับการเล่น!] ลำดับเทิร์นของเกมนี้: ${turnOrderText}`, 'event');
  logEvent(
    state,
    `👑 ยินดีต้อนรับสู่ Journey Nexus Zenith! พระราชาแห่ง Aetherion Capital กำลังตามหาผู้กล้า — จงออกสำรวจเกาะค้นหาเบาะแส 4 ผนึกลับ และเข้าเฝ้าพระราชาเพื่อเปิดเผยความจริง!`,
    'gold'
  );
  return state;
}

import { sbScheduleSaveGame } from './userDb';

function getSaveKey(userId?: string): string {
  return userId ? `${SAVE_KEY}_${userId.toLowerCase()}` : SAVE_KEY;
}

export function saveGameState(state: GameState, userId?: string): void {
  try {
    const serialized = JSON.stringify(state);
    localStorage.setItem(getSaveKey(userId), serialized);
    if (userId) {
      sbScheduleSaveGame(userId, JSON.parse(serialized));
    }
  } catch {
    // ignore storage errors
  }
}

export function loadGameState(userId?: string): GameState | null {
  try {
    const raw = localStorage.getItem(getSaveKey(userId));
    if (!raw) return null;
    return JSON.parse(raw) as GameState;
  } catch {
    return null;
  }
}

export function hasSavedGame(userId?: string): boolean {
  try {
    return !!localStorage.getItem(getSaveKey(userId));
  } catch {
    return false;
  }
}

export function clearSavedGame(userId?: string): void {
  try {
    localStorage.removeItem(getSaveKey(userId));
    if (userId) {
      sbScheduleSaveGame(userId, null);
    }
  } catch {
    // ignore
  }
}

export function getCurrentPlayer(state: GameState): PlayerState {
  return state.players[state.currentPlayerIndex];
}

export function logEvent(state: GameState, text: string, tone: 'info' | 'gold' | 'event' | 'warn' = 'info'): void {
  const actor = state.players[state.currentPlayerIndex];
  const resolvedText = actor && text.includes('คุณ') ? text.replace(/คุณ/g, actor.name) : text;
  state.logs.unshift({ round: state.round, text: resolvedText, tone });
  if (state.logs.length > 50) state.logs.pop();
}

export function sendPlayerToChurch(state: GameState, player: PlayerState, reason: string): number {
  const cd = 1 + Math.floor(Math.random() * 4); // Random 1–4 turns recovery cooldown!
  const churchId = player.lastChurchId && NODE_MAP[player.lastChurchId] ? player.lastChurchId : 'ch_dawn';
  player.nodeId = churchId;
  player.engagedBattle = null;
  player.engagedPvp = null;
  player.defeatedCooldown = cd;
  player.hp = Math.max(15, Math.round(player.maxHp * 0.25));
  const churchName = NODE_MAP[churchId]?.name ?? 'Dawn Sanctuary';
  logEvent(
    state,
    `🏳️ ${player.name} พ่ายแพ้ (${reason})! ถูกพามาพักฟื้นที่ ⛪ ${churchName} (ติดพักฟื้น ${cd} เทิร์น!)`,
    'warn'
  );
  return cd;
}

export function playerHasCard(player: PlayerState, cardId: string): boolean {
  return player.collection.includes(cardId) || player.spellPocket.includes(cardId) || player.dicePocket.includes(cardId);
}

/** Passive cards only activate and show in battle when equipped inside battleDeck! */
export function playerHasEquippedPassive(player: PlayerState, cardId: string): boolean {
  return player.battleDeck.includes(cardId);
}

export function hasVisitedZone(player: PlayerState, zoneId: string): boolean {
  if (NODE_MAP[player.nodeId]?.zoneId === zoneId) return true;
  if (player.visitedZones?.includes(zoneId)) return true;
  const z = ZONE_MAP[zoneId];
  if (z && player.visitedCities.includes(z.cityId)) return true;
  return false;
}

export function getZenithRequirements(winTarget: number): { targetSpecials: number; minLegends: number; minScore: number } {
  const isFull = winTarget >= 7;
  return {
    targetSpecials: winTarget,
    minLegends: isFull ? 2 : 1,
    minScore: isFull ? 1800 : 1200,
  };
}

export function countLegendCards(player: PlayerState): number {
  const seen = new Set<string>();
  player.collection.forEach((id) => {
    if (getCard(id)?.rarity === 'legend') seen.add(id);
  });
  return seen.size;
}

export function countSpecialCards(player: PlayerState): number {
  return player.collection.filter((id) => {
    const c = getCard(id);
    return c && (c.rarity === 'unique' || c.rarity === 'legend');
  }).length;
}

export function getPlayerScore(player: PlayerState): number {
  return Math.max(0, Math.round(player.fame ?? 0));
}

export function syncPlayerMaxHp(state: GameState, player: PlayerState, announce = false): number {
  const base = player.baseMaxHp ?? 100;
  const fameSteps = Math.min(5, Math.floor((player.fame ?? 0) / 200)); // +10 Max HP per 200 Fame (max +50)
  const churchSteps = Math.min(5, player.churchHpUpgrades ?? 0); // +10 Max HP per Church upgrade (max +50)
  const targetMaxHp = base + fameSteps * 10 + churchSteps * 10;
  const delta = targetMaxHp - player.maxHp;
  if (delta > 0) {
    player.maxHp = targetMaxHp;
    player.hp = Math.min(player.maxHp, player.hp + delta);
    if (announce) {
      logEvent(state, `❤️ [พลังชีวิตเติบโต!] ${player.name} Max HP เพิ่มขึ้น +${delta} → ${player.maxHp} HP!`, 'gold');
    }
  }
  return Math.max(0, delta);
}

export function awardFame(state: GameState, player: PlayerState, amount: number, reason?: string): number {
  const gain = Math.max(0, Math.round(amount));
  if (gain <= 0) return 0;
  player.fame = (player.fame ?? 0) + gain;
  if (reason) {
    logEvent(state, `🌟 ${player.isHuman ? 'คุณ' : player.name} ได้รับค่าชื่อเสียง +${gain} Fame (${reason})`, 'gold');
  }
  syncPlayerMaxHp(state, player, true);
  return gain;
}

export function getCardOwner(state: GameState, cardId: string): PlayerState | null {
  for (const p of state.players) {
    if (p.collection.includes(cardId) || p.spellPocket.includes(cardId)) return p;
  }
  return null;
}

export function grantCardToPlayer(state: GameState, player: PlayerState, cardId: string, fromPool = true): boolean {
  const card = getCard(cardId);
  if (!card) return false;
  if (fromPool && state.cardRemaining[cardId] <= 0) return false;
  if (fromPool && card.limit < 99) {
    state.cardRemaining[cardId] = Math.max(0, state.cardRemaining[cardId] - 1);
  }

  if (card.kind === 'dice') {
    if (player.dicePocket.length >= 5) player.dicePocket.shift();
    player.dicePocket.push(cardId);
  } else if (card.kind === 'spell') {
    if (player.spellPocket.length >= 5) player.spellPocket.shift();
    player.spellPocket.push(cardId);
  } else {
    player.collection.push(cardId);
    if (player.battleDeck.length < 20 && ['rare', 'epic', 'unique', 'legend'].includes(card.rarity)) {
      player.battleDeck.push(cardId);
    }
  }
  return true;
}

export function removeCardFromPlayer(player: PlayerState, cardId: string): boolean {
  const dIdx = player.dicePocket.indexOf(cardId);
  if (dIdx !== -1) {
    player.dicePocket.splice(dIdx, 1);
    return true;
  }
  const sIdx = player.spellPocket.indexOf(cardId);
  if (sIdx !== -1) {
    player.spellPocket.splice(sIdx, 1);
    return true;
  }
  const cIdx = player.collection.indexOf(cardId);
  if (cIdx !== -1) {
    player.collection.splice(cIdx, 1);
    const bIdx = player.battleDeck.indexOf(cardId);
    if (bIdx !== -1 && player.battleDeck.length > 6) {
      player.battleDeck.splice(bIdx, 1);
    }
    return true;
  }
  return false;
}

export function getBuyPrice(state: GameState, player: PlayerState, cityId: string, card: CardDef): number {
  let price = card.price;
  if (state.activeMiniEventCity === cityId && cityId === 'port_dawn') {
    price = Math.round(price * 0.75);
  }
  if (playerHasEquippedPassive(player, 'U04')) {
    price = Math.round(price * 0.8);
  }
  return Math.max(10, price);
}

export function generateCityShop(state: GameState, city: BoardNode): ShopSlot[] {
  const isNightMarket = state.activeMiniEventCity === city.id && (city.id === 'mirage' || city.id === 'obsidian');
  const rates = isNightMarket ? { common: 0.48, rare: 0.4, epic: 0.12 } : (city.rates ?? { common: 0.62, rare: 0.32, epic: 0.06 });

  const pickBattle = (preferSpec = false): string => {
    const r = Math.random();
    const rarity = r < rates.epic ? 'epic' : r < rates.epic + rates.rare ? 'rare' : 'common';
    let pool = CARDS.filter((c) => c.kind === 'battle' && c.rarity === rarity && state.cardRemaining[c.id] > 0);
    if (preferSpec && city.specialty) {
      const sp = pool.filter((c) => city.specialty!.includes(c.arch));
      if (sp.length > 0) pool = sp;
    }
    if (pool.length === 0) pool = CARDS.filter((c) => c.kind === 'battle' && c.rarity === 'common');
    return randChoice(pool).id;
  };

  const pickSpell = (): string => {
    const r = Math.random();
    const rarity = r < rates.epic ? 'epic' : r < rates.epic + rates.rare ? 'rare' : 'common';
    let pool = CARDS.filter((c) => c.kind === 'spell' && c.rarity === rarity && state.cardRemaining[c.id] > 0);
    if (pool.length === 0) pool = CARDS.filter((c) => c.kind === 'spell' && c.rarity === 'common');
    return randChoice(pool).id;
  };

  const pickDice = (): string => randChoice(CARDS.filter((c) => c.kind === 'dice')).id;

  return [
    { cardId: pickBattle(false), sold: false },
    { cardId: pickBattle(false), sold: false },
    { cardId: pickDice(), sold: false },
    { cardId: pickSpell(), sold: false },
    { cardId: pickBattle(true), sold: false, isSpecialty: true },
  ];
}

export function refreshAllShops(state: GameState): void {
  const chosen = randChoice(CITIES);
  state.activeMiniEventCity = chosen.id;
  CITIES.forEach((city) => {
    state.shops[city.id] = generateCityShop(state, city);
  });
  logEvent(state, `🏪 ร้านค้าทุกเมืองรีสต็อกใหม่! และเกิดกิจกรรม [${chosen.miniEvent?.name}] ที่ ${chosen.name}`, 'info');
}
