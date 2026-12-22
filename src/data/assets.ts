import { CardDef } from '../types/game';

export const AVATAR_SPRITES: Record<string, string> = {
  // 8 JNZ Signature Heroes (transparent PNGs!)
  '🧭': '/assets/heroes/kael.png',
  '⚖️': '/assets/heroes/aurelia.png',
  '🌿': '/assets/heroes/sylphie.png',
  '🛡️': '/assets/heroes/varek.png',
  '🔮': '/assets/heroes/lyra.png',
  '⚙️': '/assets/heroes/zed.png',
  '🥷': '/assets/heroes/nyx.png',
  '💎': '/assets/heroes/orin.png',
  kael: '/assets/heroes/kael.png',
  aurelia: '/assets/heroes/aurelia.png',
  sylphie: '/assets/heroes/sylphie.png',
  varek: '/assets/heroes/varek.png',
  lyra: '/assets/heroes/lyra.png',
  zed: '/assets/heroes/zed.png',
  nyx: '/assets/heroes/nyx.png',
  orin: '/assets/heroes/orin.png',
  // Legacy avatar compatibility
  '🧙‍♂️': '/assets/heroes/kael.png',
  '⚔️': '/assets/heroes/varek.png',
  '🦊': '/assets/heroes/zed.png',
  '🧝‍♀️': '/assets/heroes/lyra.png',
  '🗡️': '/assets/heroes/nyx.png',
  '🎩': '/assets/heroes/aurelia.png',
  // Monsters & Bosses (Illustrated Portraits!)
  '🟢': '/assets/monsters/mon_slime.jpg',
  '🐺': '/assets/monsters/mon_wolf.jpg',
  '🐍': '/assets/monsters/mon_serpent.jpg',
  '👻': '/assets/monsters/mon_wisp.jpg',
  '🦂': '/assets/monsters/mon_viper.jpg',
  '🗿': '/assets/monsters/mon_golem.jpg',
  '☄️': '/assets/monsters/mon_titan.jpg',
  '🐉': '/assets/monsters/mon_wyrm.jpg',
  '👹': '/assets/heroes/demon_king.jpg',
};

export type HeroPose = 'idle' | 'walk' | 'attack' | 'hit' | 'defeated';

const HERO_ID_BY_AVATAR: Record<string, string> = {
  '🧭': 'kael',
  '⚖️': 'aurelia',
  '🌿': 'sylphie',
  '🛡️': 'varek',
  '🔮': 'lyra',
  '⚙️': 'zed',
  '🥷': 'nyx',
  '💎': 'orin',
  kael: 'kael',
  aurelia: 'aurelia',
  sylphie: 'sylphie',
  varek: 'varek',
  lyra: 'lyra',
  zed: 'zed',
  nyx: 'nyx',
  orin: 'orin',
  '🧙‍♂️': 'kael',
  '⚔️': 'varek',
  '🦊': 'zed',
  '🧝‍♀️': 'lyra',
  '🗡️': 'nyx',
  '🎩': 'aurelia',
};

export function getAvatarSprite(emoji: string): string {
  return AVATAR_SPRITES[emoji] || '/assets/sprites/tile_0085.png';
}

export function getHeroPoseSprite(avatarOrId: string, pose: HeroPose = 'idle'): string {
  const heroId = HERO_ID_BY_AVATAR[avatarOrId];
  if (heroId) {
    return `/assets/heroes/sprites/${heroId}_${pose}.png?v=2`;
  }
  return getAvatarSprite(avatarOrId);
}

export function isHeroAvatar(avatarOrId: string): boolean {
  return Boolean(HERO_ID_BY_AVATAR[avatarOrId]);
}

export function getCardArtUrl(cardId: string): string | null {
  return `/assets/cards/${cardId}.jpg`;
}

export function getCardSprite(card: CardDef): string {
  if (card.rarity === 'legend') return '/assets/sprites/tile_0107.png';
  if (card.kind === 'dice') return '/assets/sprites/tile_0089.png';
  if (card.kind === 'spell') return '/assets/sprites/tile_0130.png';
  if (card.heal || card.fullHeal) return '/assets/sprites/tile_0115.png';
  if (card.applyPoison || card.doublePoison) return '/assets/sprites/tile_0114.png';
  if (card.type === 'defense') return '/assets/sprites/tile_0102.png';
  if (card.type === 'counter') return '/assets/sprites/tile_0116.png';
  if (card.arch === 'MAG') return '/assets/sprites/tile_0130.png';
  if (card.arch === 'CMB') return '/assets/sprites/tile_0103.png';
  if (card.arch === 'PHY') return (card.ap ?? 1) >= 2 ? '/assets/sprites/tile_0118.png' : '/assets/sprites/tile_0104.png';
  return '/assets/sprites/tile_0107.png';
}

export const MAP_SPRITES = {
  city: '/assets/map_nodes/city.png',
  capital: '/assets/map_nodes/capital.png',
  border: '/assets/map_nodes/border.png',
  monster: '/assets/map_nodes/monster.png',
  treasure: '/assets/map_nodes/treasure.png',
  mystery: '/assets/map_nodes/mystery.png',
  warp: '/assets/map_nodes/warp.png',
  event: '/assets/map_nodes/event.png',
  boss: '/assets/map_nodes/boss.png',
  church: '/assets/map_nodes/church.png',
};

export const CITY_CASTLE_SPRITES: Record<string, string> = {
  port_dawn: '/assets/map_nodes/castle_port_dawn.png',
  z_dawn: '/assets/map_nodes/castle_port_dawn.png',
  ironforge: '/assets/map_nodes/castle_ironforge.png',
  z_iron: '/assets/map_nodes/castle_ironforge.png',
  obsidian: '/assets/map_nodes/castle_obsidian.png',
  z_obsidian: '/assets/map_nodes/castle_obsidian.png',
  aetherion: '/assets/map_nodes/castle_aetherion.png',
  z_aetherion: '/assets/map_nodes/castle_aetherion.png',
  frostspire: '/assets/map_nodes/castle_frostspire.png',
  z_frost: '/assets/map_nodes/castle_frostspire.png',
  lunaris: '/assets/map_nodes/castle_lunaris.png',
  z_lunaris: '/assets/map_nodes/castle_lunaris.png',
  mirage: '/assets/map_nodes/castle_mirage.png',
  z_mirage: '/assets/map_nodes/castle_mirage.png',
  coral_haven: '/assets/map_nodes/castle_coral_haven.png',
  z_coral: '/assets/map_nodes/castle_coral_haven.png',
};

export function getCityCastleSprite(cityOrZoneId: string): string {
  return CITY_CASTLE_SPRITES[cityOrZoneId] || MAP_SPRITES.city;
}

export const SPECIAL_LANDMARK_SPRITES: Record<string, string> = {
  // Dawn Coast
  zd_pier_start: '/assets/map_nodes/landmarks/zd_pier_start.png',
  zd_t1: '/assets/map_nodes/landmarks/zd_t1.png',
  zd_t2: '/assets/map_nodes/landmarks/zd_t2.png',
  zd_q1: '/assets/map_nodes/landmarks/zd_q1.png',
  zd_w1: '/assets/map_nodes/landmarks/zd_w1.png',
  // Ironforge Highlands
  zi_m3: '/assets/map_nodes/landmarks/zi_m3.png',
  zi_t1: '/assets/map_nodes/landmarks/zi_t1.png',
  zi_q1: '/assets/map_nodes/landmarks/zi_q1.png',
  zi_t2: '/assets/map_nodes/landmarks/zi_t2.png',
  // Obsidian Caldera
  n_arena: '/assets/map_nodes/landmarks/n_arena.png',
  zo_q1: '/assets/map_nodes/landmarks/zo_q1.png',
  zo_t1: '/assets/map_nodes/landmarks/zo_t1.png',
  zo_w1: '/assets/map_nodes/landmarks/zo_w1.png',
  zo_crater: '/assets/map_nodes/landmarks/zo_crater.png',
  // Aetherion Heartland
  za_t1: '/assets/map_nodes/landmarks/za_t1.png',
  za_q1: '/assets/map_nodes/landmarks/za_q1.png',
  // Frostspire Glaciers
  n_astral: '/assets/map_nodes/landmarks/n_astral.png',
  zf_t1: '/assets/map_nodes/landmarks/zf_t1.png',
  zf_q1: '/assets/map_nodes/landmarks/zf_q1.png',
  // Lunaris Moonwood
  zl_q1: '/assets/map_nodes/landmarks/zl_q1.png',
  zl_t1: '/assets/map_nodes/landmarks/zl_t1.png',
  zl_t2: '/assets/map_nodes/landmarks/zl_t2.png',
  // Mirage Dunes
  zm_t1: '/assets/map_nodes/landmarks/zm_t1.png',
  zm_q1: '/assets/map_nodes/landmarks/zm_q1.png',
  zm_w1: '/assets/map_nodes/landmarks/zm_w1.png',
  // Coral Lagoon
  zc_w1: '/assets/map_nodes/landmarks/zc_w1.png',
  zc_q1: '/assets/map_nodes/landmarks/zc_q1.png',
  zc_t1: '/assets/map_nodes/landmarks/zc_t1.png',
  zc_t2: '/assets/map_nodes/landmarks/zc_t2.png',
};

export function getSpecialLandmarkSprite(nodeId: string): string | null {
  return SPECIAL_LANDMARK_SPRITES[nodeId] || null;
}

export const UI_ICONS = {
  audioOn: '/assets/icons/audioOn.png',
  audioOff: '/assets/icons/audioOff.png',
  home: '/assets/icons/home.png',
  info: '/assets/icons/information.png',
  rank: '/assets/icons/leaderboardsComplex.png',
  star: '/assets/icons/star.png',
  trophy: '/assets/icons/trophy.png',
};

export const VFX_SPRITES = {
  phySlash: '/assets/vfx/slash_01.png',
  phySlashAlt: '/assets/vfx/slash_03.png',
  magRune: '/assets/vfx/magic_02.png',
  magBurst: '/assets/vfx/magic_04.png',
  cmbScratch: '/assets/vfx/scratch_01.png',
  cmbFlare: '/assets/vfx/flare_01.png',
  defRing: '/assets/vfx/circle_02.png',
  cntRing: '/assets/vfx/circle_04.png',
  light: '/assets/vfx/light_02.png',
  fire: '/assets/vfx/fire_01.png',
  flame: '/assets/vfx/flame_02.png',
};

const seq = (prefix: string, count: number): string[] =>
  Array.from({ length: count }, (_, i) => `/assets/vfx_anim/${prefix}_${i + 1}.png`);

export const VFX_ANIM_SEQUENCES = {
  phy: seq('phy', 6),
  mag: seq('mag', 10),
  cmb: seq('cmb', 10),
  def: seq('def', 10),
  cnt: seq('cnt', 12),
  legend: seq('legend', 15),
} as const;

export const STATUS_ICONS = {
  mark: '/assets/icons/status/mark.png',
  burn: '/assets/icons/status/burn.png',
  poison: '/assets/icons/status/poison.png',
  chill: '/assets/icons/status/chill.png',
  silence: '/assets/icons/status/silence.png',
} as const;
