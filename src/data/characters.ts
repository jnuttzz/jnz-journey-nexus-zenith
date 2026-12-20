import { Archetype, CardDef } from '../types/game';

export type CombatAffinityArch = 'PHY' | 'MAG' | 'CMB';

export interface HeroCharacter {
  id: string;
  name: string;
  title: string;
  thaiTitle: string;
  avatar: string; // emoji fallback key
  sprite: string;
  color: string;
  arch: Archetype;
  favoredArch: CombatAffinityArch;
  weakArch: CombatAffinityArch;
  roleLabel: string;
  passiveName: string;
  passiveDesc: string;
  aiArchetype: 'AGGRO' | 'TYCOON' | 'SABOTEUR';
  startGoldBonus?: number;
  startDiceCard?: string;
  startSpellCard?: string;
  battleStartShield?: number;
  battleStartWard?: number;
  battleStartAuraBonus?: number;
  turnGoldBonus?: number;
  turnHealBonus?: number;
  starterDeck: string[];
}

export const HERO_CHARACTERS: HeroCharacter[] = [
  {
    id: 'kael',
    name: 'Kael',
    title: 'the Rift Walker',
    thaiTitle: 'นักเดินมิติ',
    avatar: '🧭',
    sprite: '/assets/heroes/kael.png',
    color: '#00F0FF',
    arch: 'HYB',
    favoredArch: 'CMB',
    weakArch: 'PHY',
    roleLabel: 'Mobility · คุมตำแหน่ง',
    passiveName: 'Rift Compass',
    passiveDesc: 'เริ่มเกมพร้อมการ์ดวาร์ป [Town Escape] + ทอยเต๋า +1 ก้าวเมื่อเริ่มจากเมือง',
    aiArchetype: 'SABOTEUR',
    startSpellCard: 'S13',
    starterDeck: ['C01', 'C07', 'C13', 'C16', 'C17', 'C23', 'C25', 'C28', 'C31', 'C19', 'R24', 'R28'],
  },
  {
    id: 'aurelia',
    name: 'Aurelia',
    title: 'the Gilded Broker',
    thaiTitle: 'นายหน้าทองคำ',
    avatar: '⚖️',
    sprite: '/assets/heroes/aurelia.png',
    color: '#F59E0B',
    arch: 'UNI',
    favoredArch: 'PHY',
    weakArch: 'MAG',
    roleLabel: 'Economy · เศรษฐกิจ',
    passiveName: 'Gilded Ledger',
    passiveDesc: 'เริ่มเกม +120 G และได้รับโบนัส +20 G ทุกต้นเทิร์น (รวม 50 G/เทิร์น)',
    aiArchetype: 'TYCOON',
    startGoldBonus: 120,
    turnGoldBonus: 20,
    starterDeck: ['C01', 'C12', 'C13', 'C17', 'C18', 'C19', 'C20', 'C23', 'C27', 'C33', 'R17', 'R22'],
  },
  {
    id: 'sylphie',
    name: 'Sylphie',
    title: 'the Briar Weaver',
    thaiTitle: 'ผู้ทอพฤกษา',
    avatar: '🌿',
    sprite: '/assets/heroes/sylphie.png',
    color: '#10B981',
    arch: 'MAG',
    favoredArch: 'MAG',
    weakArch: 'PHY',
    roleLabel: 'Area Control · ฟื้นฟู',
    passiveName: 'Emerald Spores',
    passiveDesc: 'ฟื้นฟู +8 HP ทุกต้นเทิร์น และเริ่มศึกพร้อมเกราะ Barrier +10',
    aiArchetype: 'TYCOON',
    turnHealBonus: 8,
    battleStartWard: 10,
    starterDeck: ['C11', 'C15', 'C15', 'C19', 'C20', 'C22', 'C26', 'C27', 'C29', 'C30', 'R15', 'R30'],
  },
  {
    id: 'varek',
    name: 'Varek',
    title: 'the Iron Sentinel',
    thaiTitle: 'ผู้พิทักษ์เกราะศิลา',
    avatar: '🛡️',
    sprite: '/assets/heroes/varek.png',
    color: '#EF4444',
    arch: 'PHY',
    favoredArch: 'PHY',
    weakArch: 'MAG',
    roleLabel: 'Tank / Brawler · ปะทะ',
    passiveName: 'Hex-Shield Bastion',
    passiveDesc: 'เริ่มฉากต่อสู้ทุกครั้งพร้อมเกราะกายภาพ Shield +12 หน่วย',
    aiArchetype: 'AGGRO',
    battleStartShield: 12,
    starterDeck: ['C01', 'C02', 'C03', 'C04', 'C05', 'C06', 'C21', 'C31', 'C32', 'C33', 'R32', 'R33'],
  },
  {
    id: 'lyra',
    name: 'Lyra',
    title: 'the Astral Seer',
    thaiTitle: 'นักพยากรณ์ดวงดาว',
    avatar: '🔮',
    sprite: '/assets/heroes/lyra.png',
    color: '#8B5CF6',
    arch: 'MAG',
    favoredArch: 'MAG',
    weakArch: 'PHY',
    roleLabel: 'RNG Control · คุมเต๋า',
    passiveName: 'Astral Foresight',
    passiveDesc: 'เริ่มเกมพร้อมการ์ด [Double Dice] เพิ่ม 1 ใบ และเริ่มศึกพร้อม Barrier +12',
    aiArchetype: 'TYCOON',
    startDiceCard: 'D07',
    battleStartWard: 12,
    starterDeck: ['C07', 'C08', 'C09', 'C10', 'C11', 'C12', 'C25', 'C27', 'C28', 'C30', 'R26', 'R27'],
  },
  {
    id: 'zed',
    name: 'Zed',
    title: 'the Clockwork Trickster',
    thaiTitle: 'จอมป่วนกลไก',
    avatar: '⚙️',
    sprite: '/assets/heroes/zed.png',
    color: '#F97316',
    arch: 'CMB',
    favoredArch: 'CMB',
    weakArch: 'MAG',
    roleLabel: 'Disruptor · ก่อกวน',
    passiveName: 'Clockwork Gambit',
    passiveDesc: 'เริ่มเกมพร้อมการ์ดป่วน [Bind Chains] + เริ่มศึกพร้อม +1 Aura เทิร์นแรก',
    aiArchetype: 'SABOTEUR',
    startSpellCard: 'S05',
    battleStartAuraBonus: 1,
    starterDeck: ['C13', 'C13', 'C14', 'C14', 'C16', 'C17', 'C18', 'C22', 'C25', 'C31', 'R13', 'R28'],
  },
  {
    id: 'nyx',
    name: 'Nyx',
    title: 'the Shadow Corsair',
    thaiTitle: 'โจรสลัดเงามืด',
    avatar: '🥷',
    sprite: '/assets/heroes/nyx.png',
    color: '#6366F1',
    arch: 'CMB',
    favoredArch: 'CMB',
    weakArch: 'MAG',
    roleLabel: 'Assassin · ลอบโจมตี',
    passiveName: 'Corsair Ambush',
    passiveDesc: 'เริ่มเกมพร้อม [Pickpocket] + เริ่มศึกพร้อม +1 Aura เทิร์นแรก',
    aiArchetype: 'AGGRO',
    startSpellCard: 'S07',
    battleStartAuraBonus: 1,
    starterDeck: ['C01', 'C13', 'C14', 'C14', 'C15', 'C15', 'C16', 'C17', 'C31', 'C32', 'R14', 'R31'],
  },
  {
    id: 'orin',
    name: 'Orin',
    title: 'the Rune Golem',
    thaiTitle: 'โกเลมแกนพลังงาน',
    avatar: '💎',
    sprite: '/assets/heroes/orin.png',
    color: '#E2E8F0',
    arch: 'HYB',
    favoredArch: 'MAG',
    weakArch: 'CMB',
    roleLabel: 'Scaling · คอมโบท้ายเกม',
    passiveName: 'Aether Core',
    passiveDesc: 'เริ่มฉากต่อสู้พร้อม Shield +10 และ Barrier +10 พร้อมกันทุกศึก',
    aiArchetype: 'AGGRO',
    battleStartShield: 10,
    battleStartWard: 10,
    starterDeck: ['C02', 'C05', 'C08', 'C10', 'C11', 'C23', 'C24', 'C26', 'C29', 'C33', 'R25', 'R29'],
  },
];

export const HERO_MAP: Record<string, HeroCharacter> = Object.fromEntries(HERO_CHARACTERS.map((h) => [h.id, h]));

export function getHeroByAvatarOrId(key?: string): HeroCharacter {
  if (!key || typeof key !== 'string') return HERO_CHARACTERS[0];
  if (Object.prototype.hasOwnProperty.call(HERO_MAP, key)) return HERO_MAP[key];
  const byAvatar = HERO_CHARACTERS.find((h) => h.avatar === key);
  return byAvatar ?? HERO_CHARACTERS[0];
}

export type CardAffinityStatus = 'favored' | 'weak' | 'neutral';

export function getHeroCardAffinity(
  avatarOrId: string | undefined,
  card: CardDef
): { status: CardAffinityStatus; multiplier: number; label: string } {
  if (!avatarOrId || card.kind !== 'battle') {
    return { status: 'neutral', multiplier: 1, label: '' };
  }
  const hero = getHeroByAvatarOrId(avatarOrId);
  if (card.arch === hero.favoredArch) {
    return { status: 'favored', multiplier: 1.2, label: '▲ +20%' };
  }
  if (card.arch === hero.weakArch) {
    return { status: 'weak', multiplier: 0.8, label: '▼ -20%' };
  }
  return { status: 'neutral', multiplier: 1, label: '' };
}
