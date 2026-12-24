import { getCard } from './cards';
import { GameState, PlayerState } from '../types/game';

export type DemonSealKind =
  | 'specials'
  | 'monsters'
  | 'cities'
  | 'collection'
  | 'score'
  | 'battles'
  | 'gold'
  | 'rare_plus'
  | 'value_key';

export interface DemonSealDef {
  id: string;
  kind: DemonSealKind;
  target: number;
  requiredCardIds?: string[];
  title: string;
  desc: string;
  clueHint: string;
  revealed: boolean;
}

export interface DemonKingQuestState {
  seals: DemonSealDef[];
  revealedTrueForm: boolean;
  bossHp: number;
  bossMaxHp: number;
  damageMap: Record<string, number>;
}

export const DEMON_KING_BOSS = {
  id: 'demon_king_malakor',
  name: 'ราชาปีศาจ Malakor (ร่างจริงของพระราชา)',
  shortName: 'Demon King Malakor',
  avatar: '👹',
  gold: 500,
  arch: 'HYB' as const,
  deck: ['R01', 'R07', 'R09', 'R24', 'R25', 'R26', 'R27', 'R32', 'E01', 'E03', 'E05', 'L02', 'L05'],
};

export function rollDemonKingQuest(isFullMode: boolean, bossMaxHpOverride?: number): DemonKingQuestState {
  const goldOptions = [2000, 2500, 3000];
  const goldTarget = goldOptions[Math.floor(Math.random() * goldOptions.length)];
  const keyPool = ['K01', 'K02', 'K03', 'K04', 'K05', 'K06'].sort(() => Math.random() - 0.5);
  const keyTarget = isFullMode ? 3 : 2;
  const requiredKeys = keyPool.slice(0, keyTarget);
  const requiredKeyNames = requiredKeys.map((id) => `[${getCard(id).name}]`).join(', ');

  const pool: Omit<DemonSealDef, 'revealed'>[] = [
    {
      id: 'seal_specials',
      kind: 'specials',
      target: isFullMode ? 5 : 4,
      title: 'ตรามหาสมบัติ',
      desc: `ครอบครองการ์ดระดับ Unique หรือ Legend อย่างน้อย ${isFullMode ? 5 : 4} ใบ`,
      clueHint: 'ข่าวลือจากเมืองหลวงว่าพระราชาทรงเฝ้ามองผู้ครอบครองการ์ดระดับตำนาน...',
    },
    {
      id: 'seal_monsters',
      kind: 'monsters',
      target: isFullMode ? 30 : 20,
      title: 'ตราผู้พิชิตอสูร',
      desc: `ปราบมอนสเตอร์บนเกาะอย่างน้อย ${isFullMode ? 30 : 20} ตัว`,
      clueHint: 'ทหารยามกระซิบว่าบัลลังก์จะเปิดรับเฉพาะผู้ที่เปื้อนเลือดอสูรแห่งเกาะนี้อย่างโชกโชน...',
    },
    {
      id: 'seal_cities',
      kind: 'cities',
      target: 8,
      title: 'ตรานักสำรวจทวีป',
      desc: 'เดินทางเหยียบเมืองต่างๆ บนเกาะครบทั้ง 8 เมือง',
      clueHint: 'นักเดินทางเล่าว่าต้องจารึกฝีเท้าครบทุกเมืองหลักทั่วเกาะจึงจะมองทะลุภาพลวงตาของวังหลวง...',
    },
    {
      id: 'seal_collection',
      kind: 'collection',
      target: isFullMode ? 40 : 30,
      title: 'ตราคลังอาร์เคน',
      desc: `สะสมการ์ดในคอลเลกชันครบอย่างน้อย ${isFullMode ? 40 : 30} ใบ`,
      clueHint: 'หอสมุดหลวงระบุว่าพลังแห่งสมุดการ์ดที่สมบูรณ์จะทำลายผนึกของพระราชา...',
    },
    {
      id: 'seal_score',
      kind: 'score',
      target: isFullMode ? 1000 : 800,
      title: 'ตราผู้ทรงเกียรติ',
      desc: `สร้างค่าชื่อเสียง (🌟 Fame) จากเควสและอีเวนต์อย่างน้อย ${isFullMode ? 1000 : 800} แต้ม`,
      clueHint: 'สภาขุนนางกล่าวว่าผู้ที่จะเข้าใกล้ราชบัลลังก์ได้ต้องสร้างชื่อเสียงจากเควสและอีเวนต์ทั่วเกาะ...',
    },
    {
      id: 'seal_battles',
      kind: 'battles',
      target: isFullMode ? 20 : 15,
      title: 'ตราจอมยุทธ์',
      desc: `ชนะการต่อสู้รวม (PvE/PvP) อย่างน้อย ${isFullMode ? 20 : 15} ครั้ง`,
      clueHint: 'ลานประลองเล่าขานว่าผู้แข็งแกร่งที่ผ่านศึกโชกโชนเท่านั้นที่จะท้าทายพระราชาได้...',
    },
    {
      id: 'seal_gold',
      kind: 'gold',
      target: goldTarget,
      title: 'ตราศิลาทองคำ',
      desc: `ถือครองเงินทุนอย่างน้อย ${goldTarget.toLocaleString()} G`,
      clueHint: 'พ่อค้าในตลาดมืดกระซิบว่าพระราชาทรงหลงใหลในทองคำและทรัพย์สินมหาศาล...',
    },
    {
      id: 'seal_rare_plus',
      kind: 'rare_plus',
      target: isFullMode ? 14 : 11,
      title: 'ตราผู้ครองการ์ดหายาก',
      desc: `ครอบครองการ์ดระดับ Rare ขึ้นไปอย่างน้อย ${isFullMode ? 14 : 11} ใบ`,
      clueHint: 'จอมเวทพเนจรบอกว่าต้องมีพลังจากการ์ดหายากมากพอจึงจะเปิดประตูห้องบัลลังก์ได้...',
    },
    {
      id: 'seal_value_key',
      kind: 'value_key',
      target: keyTarget,
      requiredCardIds: requiredKeys,
      title: 'ตรากุญแจลับแห่งวังหลวง',
      desc: `ครอบครองการ์ดกุญแจลับที่กำหนดครบทั้ง ${keyTarget} ใบ: ${requiredKeyNames} (อย่าเพิ่งขายทิ้ง!)`,
      clueHint: 'พ่อค้าเร่กระซิบว่าวัตถุโบราณเฉพาะชิ้นที่ขายตามทางคือ "กุญแจลับ" เปิดห้องบัลลังก์...',
    },
  ];

  // Shuffle & pick 4 random seals for THIS match!
  const shuffled = pool.slice().sort(() => Math.random() - 0.5);
  const picked: DemonSealDef[] = shuffled.slice(0, 4).map((s) => ({ ...s, revealed: false }));
  const bossMaxHp = bossMaxHpOverride ?? (isFullMode ? 1200 : 900);

  return {
    seals: picked,
    revealedTrueForm: false,
    bossHp: bossMaxHp,
    bossMaxHp,
    damageMap: {},
  };
}

export function revealNextDemonSeal(
  state: GameState,
  discoverer?: PlayerState,
  source?: string
): DemonSealDef | null {
  if (!state.demonKing) return null;
  if (state.demonKing.revealedTrueForm) {
    state.demonKing.lastRevealedAlert = undefined;
    return null;
  }
  const idx = state.demonKing.seals.findIndex((s) => !s.revealed);
  if (idx < 0) {
    // All 4/4 seals are already revealed — never emit another seal alert!
    state.demonKing.lastRevealedAlert = undefined;
    return null;
  }
  const hidden = state.demonKing.seals[idx];
  hidden.revealed = true;
  const actor = discoverer ?? state.players[state.currentPlayerIndex] ?? state.players[0];
  state.demonKing.lastRevealedAlert = {
    sealIndex: idx + 1,
    totalSeals: state.demonKing.seals.length,
    title: hidden.title,
    desc: hidden.desc,
    discovererName: actor?.name ?? 'นักผจญภัย',
    discovererAvatar: actor?.avatar ?? '⚔️',
    source: source ?? 'การสำรวจเกาะ Zenith',
    turnKey: `${state.round}-${state.currentPlayerIndex}`,
    seq: Date.now() + Math.random(),
  };
  return hidden;
}

export function evaluateDemonSeals(
  player: PlayerState,
  playerScore: number,
  specialCount: number,
  demon: DemonKingQuestState
): { results: { seal: DemonSealDef; done: boolean; progressText: string }[]; completedCount: number; allDone: boolean } {
  const rarePlusCount = player.collection.filter((id) => {
    const r = getCard(id)?.rarity;
    return r === 'rare' || r === 'epic' || r === 'unique' || r === 'legend';
  }).length;

  const results = demon.seals.map((seal) => {
    if (seal.kind === 'specials') {
      const cur = Math.min(seal.target, specialCount);
      return { seal, done: specialCount >= seal.target, progressText: `${cur}/${seal.target} ใบ` };
    }
    if (seal.kind === 'monsters') {
      const cur = Math.min(seal.target, player.stats.monstersKilled);
      return { seal, done: player.stats.monstersKilled >= seal.target, progressText: `${cur}/${seal.target} ตัว` };
    }
    if (seal.kind === 'cities') {
      const cur = Math.min(seal.target, player.visitedCities.length);
      return { seal, done: player.visitedCities.length >= seal.target, progressText: `${cur}/${seal.target} เมือง` };
    }
    if (seal.kind === 'collection') {
      const cur = Math.min(seal.target, player.collection.length);
      return { seal, done: player.collection.length >= seal.target, progressText: `${cur}/${seal.target} ใบ` };
    }
    if (seal.kind === 'score') {
      const cur = Math.min(seal.target, playerScore);
      return { seal, done: playerScore >= seal.target, progressText: `${cur}/${seal.target} Fame` };
    }
    if (seal.kind === 'value_key') {
      if (seal.requiredCardIds && seal.requiredCardIds.length > 0) {
        const matched = seal.requiredCardIds.filter((cid) => player.collection.includes(cid)).length;
        return { seal, done: matched >= seal.requiredCardIds.length, progressText: `${matched}/${seal.requiredCardIds.length} ใบ` };
      }
      const keyCount = player.collection.filter((id) => getCard(id)?.kind === 'value').length;
      const cur = Math.min(seal.target, keyCount);
      return { seal, done: keyCount >= seal.target, progressText: `${cur}/${seal.target} ชิ้น` };
    }
    if (seal.kind === 'battles') {
      const cur = Math.min(seal.target, player.stats.battlesWon);
      return { seal, done: player.stats.battlesWon >= seal.target, progressText: `${cur}/${seal.target} ครั้ง` };
    }
    if (seal.kind === 'gold') {
      const cur = Math.min(seal.target, player.gold);
      return { seal, done: player.gold >= seal.target, progressText: `${cur}/${seal.target} G` };
    }
    const cur = Math.min(seal.target, rarePlusCount);
    return { seal, done: rarePlusCount >= seal.target, progressText: `${cur}/${seal.target} ใบ` };
  });

  const completedCount = results.filter((r) => r.done).length;
  return { results, completedCount, allDone: completedCount === results.length };
}
