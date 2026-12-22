export type Rarity = 'common' | 'rare' | 'epic' | 'unique' | 'legend';
export type Archetype = 'PHY' | 'MAG' | 'CMB' | 'UNI' | 'HYB' | 'SPL' | 'DCE';
export type CardKind = 'battle' | 'spell' | 'dice' | 'value';
export type BattleCardType = 'attack' | 'defense' | 'skill' | 'counter';
export type SpellType = 'buff' | 'debuff' | 'warp' | 'intel' | 'defense';

export interface CardDef {
  id: string;
  name: string;
  rarity: Rarity;
  kind: CardKind;
  arch: Archetype;
  price: number;
  limit: number;
  desc: string;
  // Battle properties
  type?: BattleCardType;
  ap?: number;
  dmg?: number;
  dmgType?: 'PHY' | 'MAG' | 'TRUE';
  phyDmg?: number;
  magDmg?: number;
  hits?: number;
  shield?: number;
  ward?: number;
  heal?: number;
  fullHeal?: boolean;
  cleanse?: boolean;
  cleanseOne?: boolean;
  draw?: number;
  gainAura?: number;
  permMaxAura?: number;
  applyBurn?: number;
  triggerBurn?: boolean;
  applyPoison?: number;
  doublePoison?: boolean;
  applyChill?: number;
  applySilence?: number;
  applyMark?: number;
  detonateMark?: number;
  chainReq?: number;
  chainDmg?: number;
  chainDetonateAndAura?: number;
  extraChain?: number;
  bonusPerChain?: number;
  bonusPerMagInHand?: number;
  bonusOnWardBreak?: number;
  antiMageBonus?: number;
  addShieldToDmg?: boolean;
  breakShield?: boolean;
  pierceShield?: boolean;
  lifesteal?: number;
  selfDmg?: number;
  turnPhyBonus?: number;
  nextMagBonus?: number;
  spellEcho?: boolean;
  lockPhyTurn?: boolean;
  cloneLast?: boolean;
  adrenaline?: number;
  discardRandom?: number;
  wardOnMagDraw?: number;
  swapDefenses?: boolean;
  stealCardTemp?: boolean;
  stealDefenses?: boolean;
  drainNextAura?: number;
  reduceHandAp?: number;
  conjureEpic?: number;
  gainGoldBattle?: number;
  extraTurn?: boolean;
  uncounterable?: boolean;
  trapId?: string;
  // Interactive Battle Reaction & 6-Element System
  element?: 'earth' | 'water' | 'wind' | 'fire' | 'lightning' | 'ice';
  reactionKind?: 'guard' | 'evade' | 'counter';
  evade?: boolean;
  counterReduce?: number;
  counterDmg?: number;
  passiveBoard?: 'minDice3' | 'discount20' | 'autoSpellBlock' | 'roadGold25';
  citySource?: string;
  eventSource?: string;
  secretNpcSource?: string;
  sellPrice?: number; // High sell value for Value/Key relic cards
  // Spell properties
  spellType?: SpellType;
  // Dice properties
  steps?: number;
  doubleDice?: boolean;
}

export interface StarterClassDef {
  id: string;
  name: string;
  thaiTitle: string;
  avatar: string;
  arch: Archetype;
  color: string;
  desc: string;
  deck: string[];
  dicePocket: string[];
  spellPocket: string[];
  startGold: number;
}

export type NodeKind = 'city' | 'road' | 'monster' | 'treasure' | 'mystery' | 'event' | 'warp' | 'border' | 'church';

export interface ZoneDef {
  id: string;
  name: string;
  thaiName: string;
  icon: string;
  color: string;
  cityId: string;
  // Position on the 2600x1462 World Map
  wx: number;
  wy: number;
  // Crop region of jnz_continent_map.jpg used as this Zone's local backdrop
  bgCrop: { x: number; y: number; w: number; h: number };
  connectedZones: string[];
  monsterIds: string[];
  desc: string;
}

export type QuestStepDef =
  | { kind: 'kill_monsters'; target: number; label: string }
  | { kind: 'win_battles'; target: number; label: string }
  | { kind: 'win_pvp'; target: number; label: string }
  | { kind: 'visit_city'; cityId: string; label: string }
  | { kind: 'visit_cities_count'; target: number; label: string }
  | { kind: 'own_cards'; target: number; label: string }
  | { kind: 'own_rare_plus'; target: number; label: string }
  | { kind: 'pay_gold'; target: number; label: string }
  | { kind: 'min_hp'; target: number; label: string };

export interface CityQuestDef {
  id: string;
  title: string;
  story?: string;
  desc: string;
  type: 'kill_monsters' | 'win_battles' | 'pay_gold' | 'visit_city' | 'own_cards' | 'multi';
  target?: number;
  targetCity?: string;
  steps?: QuestStepDef[];
  rewardCardId: string;
  rewardGold: number;
}

export interface BoardNode {
  id: string;
  name: string;
  thaiName?: string;
  kind: NodeKind;
  icon: string;
  zoneId: string;
  // Local coordinates inside its Zone Map (1100 x 640)
  x: number;
  y: number;
  color?: string;
  isCapital?: boolean;
  warpTarget?: string;
  leadsToZone?: string;
  rates?: { common: number; rare: number; epic: number };
  specialty?: Archetype[];
  neighbors: string[];
  quest?: CityQuestDef;
  miniEvent?: { name: string; desc: string };
}

export interface ShopSlot {
  cardId: string;
  sold: boolean;
  isSpecialty?: boolean;
}

export interface PlayerBuffs {
  diceBonus: number;
  bound: boolean;
  safeBubble: number;
  rulerCd: number;
  battleShield: number;
  battleWard: number;
  battleBonusAura: number;
  battleStartPoison: number;
}

export interface SavedFighterSnapshot {
  hp: number;
  shield: number;
  ward: number;
  aura: number;
  maxAura: number;
  baseMaxAuraCap: number;
  hand: HandCardInstance[];
  drawPile: HandCardInstance[];
  discard: HandCardInstance[];
  traps: { trapId: string; name: string }[];
  status: FighterStatus;
  usedMagicPrevTurn: boolean;
  nextTurnAuraDelta: number;
  equippedPassives?: string[];
}

export interface EngagedMonsterBattle {
  nodeId: string;
  monsterId: string;
  monsterName: string;
  monsterIcon: string;
  monsterTier: 1 | 2 | 3 | 4;
  monsterHp: number;
  monsterMaxHp: number;
  monsterGold: number;
  monsterDeck: string[];
  maxCardsPerTurn?: number;
  roundsElapsed: number;
  playerSnapshot?: SavedFighterSnapshot;
  enemySnapshot?: SavedFighterSnapshot;
}

export interface EngagedPvpBattle {
  opponentId: string;
  nodeId: string;
  roundsElapsed: number;
  fighters?: Record<string, SavedFighterSnapshot>;
}

export interface QuestProgressBaseline {
  monstersKilled: number;
  battlesWon: number;
  pvpWon: number;
  visitedCitiesSince: string[];
  collectionCount: number;
  rarePlusCount: number;
}

export interface PlayerState {
  id: string;
  name: string;
  isHuman: boolean;
  archetype: string;
  color: string;
  avatar: string;
  nodeId: string;
  lastCityId: string;
  lastChurchId?: string;
  defeatedCooldown?: number;
  visitedCities: string[];
  visitedZones?: string[];
  hp: number;
  maxHp: number;
  baseMaxHp?: number;
  churchHpUpgrades?: number;
  gold: number;
  fame?: number;
  battleDeck: string[];
  dicePocket: string[];
  spellPocket: string[];
  collection: string[];
  activeQuests: string[];
  completedQuests: string[];
  questBaselines?: Record<string, QuestProgressBaseline>;
  stats: { monstersKilled: number; battlesWon: number; pvpWon: number };
  buffs: PlayerBuffs;
  rerolledCityTurn: boolean;
  shopRerollCount?: number;
  engagedBattle?: EngagedMonsterBattle | null;
  engagedPvp?: EngagedPvpBattle | null;
}

export interface ActiveServerEvent {
  id: string;
  name: string;
  icon: string;
  rewardCardId: string;
  altRewardCardId?: string;
  activeRewardCardId: string;
  locationNode: string;
  duration: number;
  desc: string;
  turnsLeft: number;
  bossHp: number;
  damageMap: Record<string, number>;
  huntPoints: Record<string, number>;
  auctionDone: boolean;
}

export interface LogEntry {
  round: number;
  text: string;
  tone: 'info' | 'gold' | 'event' | 'warn';
}

export type GamePhase = 'PRE_MOVE' | 'STEP_MOVE' | 'CITY_ACTION' | 'BATTLE' | 'GAME_OVER';
export type AiDifficulty = 'easy' | 'normal' | 'hard';
export type GameMode = 'quick' | 'full' | 'nightmare';

export interface RoadNpcMarker {
  nodeId: string;
  turnsLeft: number;
  kind: 'secret_npc' | 'roaming_city_npc' | 'peddler' | 'special_event';
}

export interface GameState {
  round: number;
  maxRounds: number;
  winTarget: number;
  aiDifficulty?: AiDifficulty;
  gameMode?: GameMode;
  currentPlayerIndex: number;
  phase: GamePhase;
  spellUsedThisTurn: boolean;
  diceCardUsedThisTurn: boolean;
  lastDiceRoll: number | null;
  lastDiceValues: number[];
  stepsLeft: number;
  prevStepNodeId: string | null;
  validNextSteps: string[];
  reachableNodes: string[];
  shops: Record<string, ShopSlot[]>;
  activeMiniEventCity: string | null;
  shopRefreshCountdown: number;
  serverEventCountdown: number;
  activeServerEvent: ActiveServerEvent | null;
  roadNpcMarkers?: RoadNpcMarker[];
  eventHistoryIndex: number;
  cardRemaining: Record<string, number>;
  cityQuests?: Record<string, CityQuestDef>;
  discoveredQuestCities?: string[];
  demonKing?: {
    seals: {
      id: string;
      kind: 'specials' | 'monsters' | 'cities' | 'collection' | 'score' | 'battles' | 'gold' | 'rare_plus' | 'value_key';
      target: number;
      title: string;
      desc: string;
      clueHint: string;
      revealed: boolean;
    }[];
    revealedTrueForm: boolean;
    bossHp: number;
    bossMaxHp: number;
    damageMap: Record<string, number>;
    lastRevealedAlert?: {
      sealIndex: number;
      totalSeals: number;
      title: string;
      desc: string;
      discovererName: string;
      discovererAvatar: string;
      source?: string;
      turnKey?: string;
      seq: number;
    };
  };
  players: PlayerState[];
  logs: LogEntry[];
  activeBattle?: BattleState | null;
  introPendingIds?: string[];
  winner: PlayerState | null;
  winReason: string;
}

// ==================== BATTLE TYPES ====================
export interface HandCardInstance {
  id: string;
  apMod: number;
}

export interface FighterStatus {
  burn: number;
  poison: number;
  chill: number;
  mark: number;
  silence: number;
}

export interface FighterTurnFlags {
  chain: number;
  cardsPlayed: number;
  phyBonus: number;
  nextMagBonus: number;
  spellEcho: boolean;
  lockPhy: boolean;
  adrenalineLeft: number;
  reduceHandAp: number;
  lastCardId: string | null;
  extraTurn: boolean;
  firstCardPlayed: boolean;
}

export interface FighterState {
  id: string;
  name: string;
  avatar: string;
  isHuman: boolean;
  hp: number;
  maxHp: number;
  shield: number;
  ward: number;
  aura: number;
  maxAura: number;
  baseMaxAuraCap: number;
  drawPile: HandCardInstance[];
  hand: HandCardInstance[];
  discard: HandCardInstance[];
  traps: { trapId: string; name: string }[];
  status: FighterStatus;
  turnFlags: FighterTurnFlags;
  usedMagicPrevTurn: boolean;
  usedMagicThisTurn: boolean;
  nextTurnAuraDelta: number;
  goldEarned: number;
  equippedPassives?: string[];
}

export interface CombatPopup {
  id: number;
  side: 'player' | 'enemy';
  text: string;
  color: string;
}

export interface BattleState {
  mode: 'pve' | 'pvp' | 'boss' | 'meteor' | 'demon_king';
  turn: number;
  maxTurns: number;
  activeSide: 'player' | 'enemy';
  player: FighterState;
  enemy: FighterState;
  enemyStartHp: number;
  finished: boolean;
  winner: 'player' | 'enemy' | 'boss_timeout' | 'pve_pause' | 'pvp_timeout' | null;
  logs: string[];
  lastActionText: string;
  enemyPlayerId: string | null;
  enemyTier?: 1 | 2 | 3 | 4;
  enemyMaxCardsPerTurn?: number;
  enemyDeckIds?: string[];
  aiDifficulty?: AiDifficulty;
  interveningOwnerId?: string | null;
  isHotseatPvp?: boolean;
  pendingOnlineReaction?: {
    attackerSide: 'player' | 'enemy';
    defenderSide: 'player' | 'enemy';
    handIdx: number;
    cardId: string;
  } | null;
  rewardGold: number;
  popups: CombatPopup[];
}
