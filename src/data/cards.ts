import { Archetype, CardDef, Rarity, StarterClassDef } from '../types/game';

export const RARITIES: Record<Rarity, { label: string; color: string; score: number }> = {
  common: { label: 'Common', color: '#94A3B8', score: 10 },
  rare: { label: 'Rare', color: '#3B82F6', score: 30 },
  epic: { label: 'Epic', color: '#A855F7', score: 75 },
  unique: { label: 'Unique', color: '#EAB308', score: 250 },
  legend: { label: 'Legend', color: '#EF4444', score: 300 },
};

export const ARCHETYPES: Record<Archetype, { label: string; icon: string; color: string }> = {
  PHY: { label: 'Physical', icon: '⚔️', color: '#EF4444' },
  MAG: { label: 'Magic', icon: '✨', color: '#06B6D4' },
  CMB: { label: 'Combo', icon: '⚙️', color: '#10B981' },
  UNI: { label: 'Universal', icon: '🛡️', color: '#94A3B8' },
  HYB: { label: 'Hybrid', icon: '⚡', color: '#F59E0B' },
  SPL: { label: 'Magic', icon: '📜', color: '#A855F7' },
  DCE: { label: 'Dice', icon: '🎲', color: '#F59E0B' },
};

export const STARTER_CLASSES: StarterClassDef[] = [
  {
    id: 'balanced',
    name: 'Island Hunter',
    thaiTitle: 'นักล่าสมดุล (แนะนำ)',
    avatar: '🧙‍♂️',
    arch: 'HYB',
    color: '#22C55E',
    desc: 'เด็คผสมครบทั้ง กายภาพ เวท คอมโบ และป้องกัน ปรับแผนแก้ทางศัตรูได้ทุกสถานการณ์',
    deck: ['C01', 'C01', 'C07', 'C13', 'C16', 'C05', 'C11', 'C19'],
    dicePocket: ['D02', 'D04', 'D07'],
    spellPocket: ['S02', 'S06', 'S13'],
    startGold: 340,
  },
  {
    id: 'vanguard',
    name: 'Iron Vanguard',
    thaiTitle: 'อัศวินกายภาพ (Anti-Mage)',
    avatar: '🛡️',
    arch: 'PHY',
    color: '#EF4444',
    desc: 'เน้นโจมตีกายภาพรุนแรง ทำลาย Barrier แตกทันที พร้อมสกิล Silence ขัดสายเวทและเกราะ Shield หนา',
    deck: ['C01', 'C02', 'C03', 'C04', 'C05', 'C06', 'C21', 'R01'],
    dicePocket: ['D03', 'D05', 'D07'],
    spellPocket: ['S02', 'S06', 'S01'],
    startGold: 320,
  },
  {
    id: 'scholar',
    name: 'Arcane Scholar',
    thaiTitle: 'จอมเวทเจาะเกราะ (Magic)',
    avatar: '🔮',
    arch: 'MAG',
    color: '#06B6D4',
    desc: 'เน้นเวทมนตร์ทะลุเกราะกายภาพ 50–100% แปะ Burn/Chill และมี Barrier ป้องกันเวทแข็งแกร่ง',
    deck: ['C07', 'C08', 'C09', 'C10', 'C11', 'C12', 'C22', 'R07'],
    dicePocket: ['D02', 'D06', 'D07'],
    spellPocket: ['S12', 'S04', 'S06'],
    startGold: 320,
  },
  {
    id: 'trickster',
    name: 'Shadow Trickster',
    thaiTitle: 'นักฆ่าคอมโบ (Chain & Mark)',
    avatar: '🥷',
    arch: 'CMB',
    color: '#10B981',
    desc: 'ใช้การ์ดค่าร่าย 0–1 AP รัว Chain แปะ Mark จุดระเบิดทะลุเกราะ และวางพิษต่อเนื่อง',
    deck: ['C13', 'C14', 'C15', 'C16', 'C17', 'C18', 'C19', 'R14'],
    dicePocket: ['D01', 'D04', 'D07'],
    spellPocket: ['S01', 'S07', 'S06'],
    startGold: 350,
  },
];

export const CARDS: CardDef[] = [
  // ==================== COMMON BATTLE CARDS (24) ====================
  { id: 'C01', name: 'Quick Slash', rarity: 'common', kind: 'battle', arch: 'PHY', type: 'attack', ap: 1, price: 60, limit: 99, dmg: 10, desc: 'ทำดาเมจกายภาพ 10 หน่วย' },
  { id: 'C02', name: 'Heavy Cleave', rarity: 'common', kind: 'battle', arch: 'PHY', type: 'attack', ap: 2, price: 75, limit: 99, dmg: 19, desc: 'ทำดาเมจกายภาพ 19 หน่วย' },
  { id: 'C03', name: 'Barrier Shatter', rarity: 'common', kind: 'battle', arch: 'PHY', type: 'attack', ap: 1, price: 70, limit: 99, dmg: 9, bonusOnWardBreak: 8, desc: 'ทำดาเมจกายภาพ 9 (หากทำลาย Barrier ได้ +8 ดาเมจ)' },
  { id: 'C04', name: 'Pommel Bash', rarity: 'common', kind: 'battle', arch: 'PHY', type: 'attack', ap: 1, price: 75, limit: 99, dmg: 8, applySilence: 1, desc: 'ทำดาเมจกายภาพ 8 และติด Silence (Magic ใบถัดไป AP +1)' },
  { id: 'C05', name: 'Iron Guard', rarity: 'common', kind: 'battle', arch: 'PHY', type: 'defense', ap: 1, price: 60, limit: 99, shield: 13, desc: 'ได้รับ Shield 13 หน่วย' },
  { id: 'C06', name: 'Fortify Wall', rarity: 'common', kind: 'battle', arch: 'PHY', type: 'defense', ap: 2, price: 75, limit: 99, shield: 22, desc: 'ได้รับ Shield 22 หน่วย' },

  { id: 'C07', name: 'Arcane Bolt', rarity: 'common', kind: 'battle', arch: 'MAG', type: 'attack', ap: 1, price: 60, limit: 99, dmg: 11, desc: 'ทำดาเมจเวท 11 หน่วย (ทะลุ Shield 50%)' },
  { id: 'C08', name: 'Fireball', rarity: 'common', kind: 'battle', arch: 'MAG', type: 'attack', ap: 2, price: 80, limit: 99, dmg: 19, applyBurn: 2, desc: 'ทำดาเมจเวท 19 และแปะ Burn 2 สแต็ก (6 DMG/สแต็ก)' },
  { id: 'C09', name: 'Frost Shard', rarity: 'common', kind: 'battle', arch: 'MAG', type: 'attack', ap: 1, price: 75, limit: 99, dmg: 10, applyChill: 1, desc: 'ทำดาเมจเวท 10 และแปะ Chill (การ์ดใบแรกศัตรู AP +1)' },
  { id: 'C10', name: 'Mana Spark', rarity: 'common', kind: 'battle', arch: 'MAG', type: 'skill', ap: 0, price: 85, limit: 99, gainAura: 1, nextMagBonus: 4, desc: '+1 Aura เทิร์นนี้ และการ์ด Magic ใบถัดไปแรงขึ้น +4' },
  { id: 'C11', name: 'Mystic Barrier', rarity: 'common', kind: 'battle', arch: 'MAG', type: 'defense', ap: 1, price: 65, limit: 99, ward: 18, desc: 'ได้รับ Barrier 18 หน่วย (กันเวท 100% / ซับ PHY 30% ก่อนแตก)' },
  { id: 'C12', name: 'Arcane Study', rarity: 'common', kind: 'battle', arch: 'MAG', type: 'skill', ap: 1, price: 85, limit: 99, draw: 2, wardOnMagDraw: 6, desc: 'จั่ว 2 ใบ (ถ้าได้การ์ด Magic ได้รับ Barrier +6)' },

  { id: 'C13', name: "Scout's Mark", rarity: 'common', kind: 'battle', arch: 'CMB', type: 'skill', ap: 1, price: 70, limit: 99, applyMark: 1, draw: 1, desc: 'แปะ Mark 1 สแต็ก ใส่ศัตรู และจั่วการ์ด 1 ใบ' },
  { id: 'C14', name: 'Throwing Knife', rarity: 'common', kind: 'battle', arch: 'CMB', type: 'attack', ap: 1, price: 65, limit: 99, dmg: 7, chainReq: 2, chainDmg: 14, dmgType: 'PHY', desc: 'ทำดาเมจ 7 (Chain 2: เพิ่มเป็น 14 ดาเมจ)' },
  { id: 'C15', name: 'Venom Dart', rarity: 'common', kind: 'battle', arch: 'CMB', type: 'attack', ap: 1, price: 75, limit: 99, dmg: 8, applyPoison: 4, dmgType: 'PHY', desc: 'ทำดาเมจ 8 และแปะ Poison 4 สแต็ก (เสีย HP ถาวร)' },
  { id: 'C16', name: 'Trigger Snap', rarity: 'common', kind: 'battle', arch: 'CMB', type: 'attack', ap: 1, price: 85, limit: 99, dmg: 10, detonateMark: 10, dmgType: 'PHY', desc: 'ทำดาเมจ 10 + จุดระเบิด Mark (ทะลุเกราะ 10/สแต็ก)' },
  { id: 'C17', name: 'Feint Step', rarity: 'common', kind: 'battle', arch: 'CMB', type: 'skill', ap: 1, price: 80, limit: 99, shield: 10, draw: 1, extraChain: 1, desc: 'รับ Shield 10, จั่ว 1 ใบ และนับเป็น 2 Chain' },
  { id: 'C18', name: 'Quick Reload', rarity: 'common', kind: 'battle', arch: 'CMB', type: 'skill', ap: 1, price: 90, limit: 99, discardRandom: 1, draw: 2, desc: 'ทิ้งการ์ดสุ่ม 1 ใบ -> จั่วการ์ดใหม่ 2 ใบ' },

  { id: 'C19', name: 'Herb Potion', rarity: 'common', kind: 'battle', arch: 'UNI', type: 'skill', ap: 1, price: 65, limit: 99, heal: 16, desc: 'ฟื้นฟู HP 16 หน่วย' },
  { id: 'C20', name: 'Purify Tonic', rarity: 'common', kind: 'battle', arch: 'UNI', type: 'skill', ap: 1, price: 70, limit: 99, cleanse: true, heal: 8, desc: 'ล้างสถานะผิดปกติทั้งหมด และฟื้น HP 8 หน่วย' },
  { id: 'C21', name: 'Parry Stance', rarity: 'common', kind: 'battle', arch: 'PHY', type: 'counter', ap: 1, price: 85, limit: 99, trapId: 'parry', desc: 'หมอบ: ลดดาเมจ PHY ครั้งถัดไป 15 และสวนกลับ 8' },
  { id: 'C22', name: 'Spell Snare', rarity: 'common', kind: 'battle', arch: 'MAG', type: 'counter', ap: 1, price: 85, limit: 99, trapId: 'snare', desc: 'หมอบ: ลดดาเมจ MAG ครั้งถัดไป 15 และจั่ว 1 ใบ' },
  { id: 'C23', name: 'Balanced Guard', rarity: 'common', kind: 'battle', arch: 'UNI', type: 'defense', ap: 2, price: 80, limit: 99, shield: 14, ward: 14, reactionKind: 'guard', desc: '🛡️ Reaction: ได้รับ Shield 14 และ Barrier 14 หน่วย' },
  { id: 'C24', name: 'Tactical Shift', rarity: 'common', kind: 'battle', arch: 'UNI', type: 'skill', ap: 1, price: 75, limit: 99, swapDefenses: true, draw: 1, desc: 'สลับค่า Shield <-> Barrier และจั่วการ์ด 1 ใบ' },
  // 6-Element Mage & Reactive Common Cards (Wind / Earth / Water)
  { id: 'C25', name: 'Wind Step', rarity: 'common', kind: 'battle', arch: 'MAG', type: 'counter', ap: 1, price: 80, limit: 99, element: 'wind', reactionKind: 'evade', evade: true, draw: 1, desc: '💨 ธาตุลม (หลบหลีก Reaction): หลบการโจมตี 100% และจั่วการ์ด 1 ใบ' },
  { id: 'C26', name: 'Stone Bulwark', rarity: 'common', kind: 'battle', arch: 'MAG', type: 'defense', ap: 1, price: 75, limit: 99, element: 'earth', reactionKind: 'guard', shield: 18, ward: 10, desc: '🪨 ธาตุดิน (ป้องกัน Reaction): รับ Shield 18 + Barrier 10 ทันที' },
  { id: 'C27', name: 'Aqua Veil', rarity: 'common', kind: 'battle', arch: 'MAG', type: 'defense', ap: 1, price: 75, limit: 99, element: 'water', reactionKind: 'guard', ward: 16, heal: 10, desc: '💧 ธาตุน้ำ (ป้องกัน Reaction): รับ Barrier 16 และฟื้นฟู HP 10 หน่วย' },
  { id: 'C28', name: 'Gale Slash', rarity: 'common', kind: 'battle', arch: 'MAG', type: 'attack', ap: 1, price: 75, limit: 99, element: 'wind', dmg: 11, draw: 1, desc: '🌪️ ธาตุลม: ทำดาเมจเวท 11 (ทะลุ Shield 50%) และจั่วการ์ด 1 ใบ' },
  { id: 'C29', name: 'Terra Quake', rarity: 'common', kind: 'battle', arch: 'MAG', type: 'attack', ap: 2, price: 85, limit: 99, element: 'earth', dmg: 16, shield: 12, desc: '🪨 ธาตุดิน: ทำดาเมจเวท 16 หน่วย และได้รับ Shield 12 หน่วย' },
  { id: 'C30', name: 'Tidal Surge', rarity: 'common', kind: 'battle', arch: 'MAG', type: 'attack', ap: 2, price: 85, limit: 99, element: 'water', dmg: 15, cleanseOne: true, heal: 8, desc: '🌊 ธาตุน้ำ: ทำดาเมจเวท 15, ล้างสถานะผิดปกติ 1 อย่าง และฮีล 8 HP' },
  // Physical Reactive Common Cards (Evade / Counter / Guard)
  { id: 'C31', name: 'Combat Roll', rarity: 'common', kind: 'battle', arch: 'PHY', type: 'counter', ap: 1, price: 75, limit: 99, reactionKind: 'evade', evade: true, shield: 5, desc: '💨 กายภาพ (หลบหลีก Reaction): กลิ้งหลบการโจมตี 100% และรับ Shield +5 หน่วย' },
  { id: 'C32', name: 'Blade Riposte', rarity: 'common', kind: 'battle', arch: 'PHY', type: 'counter', ap: 1, price: 80, limit: 99, reactionKind: 'counter', counterReduce: 10, counterDmg: 9, desc: '⚔️ กายภาพ (โต้กลับ Reaction): ปัดป้องลดดาเมจ 10 และแทงสวนกลับ 9 หน่วย' },
  { id: 'C33', name: 'Steel Brace', rarity: 'common', kind: 'battle', arch: 'PHY', type: 'defense', ap: 1, price: 75, limit: 99, reactionKind: 'guard', shield: 14, draw: 1, desc: '🛡️ กายภาพ (ป้องกัน Reaction): รับ Shield 14 ทันทีและจั่วการ์ด 1 ใบ' },
  { id: 'C34', name: "Brawler's Adrenaline", rarity: 'common', kind: 'battle', arch: 'PHY', type: 'skill', ap: 0, price: 75, limit: 99, selfDmg: 6, gainAura: 1, shield: 10, desc: '🔥 เสีย 6 HP -> รับ +1 Aura เทิร์นนี้ และ Shield +10 หน่วย' },
  { id: 'C35', name: 'Sparkling Mirage', rarity: 'common', kind: 'battle', arch: 'MAG', type: 'counter', ap: 1, price: 80, limit: 99, element: 'wind', reactionKind: 'evade', evade: true, ward: 10, desc: '💨 เวทมนตร์ (หลบหลีก Reaction): หลบการโจมตี 100% และรับ Barrier +10 หน่วย' },

  // ==================== RARE BATTLE CARDS (24) ====================
  { id: 'R01', name: 'Twin Fang', rarity: 'rare', kind: 'battle', arch: 'PHY', type: 'attack', ap: 2, price: 180, limit: 99, dmg: 11, hits: 2, desc: 'ทำดาเมจกายภาพ 11 หน่วย 2 ครั้ง (ล้าง Barrier + ซัดต่อเนื่อง)' },
  { id: 'R02', name: 'Shield Bash', rarity: 'rare', kind: 'battle', arch: 'PHY', type: 'attack', ap: 2, price: 185, limit: 99, dmg: 9, addShieldToDmg: true, desc: 'ทำดาเมจกายภาพเท่ากับ Shield ปัจจุบัน + 9' },
  { id: 'R03', name: 'Armor Breaker', rarity: 'rare', kind: 'battle', arch: 'PHY', type: 'attack', ap: 2, price: 195, limit: 99, dmg: 17, breakShield: true, desc: 'Break: ทำลาย Shield ศัตรูทั้งหมดก่อนทำดาเมจ 17' },
  { id: 'R04', name: 'Mage Slayer', rarity: 'rare', kind: 'battle', arch: 'PHY', type: 'attack', ap: 2, price: 195, limit: 99, dmg: 16, antiMageBonus: 10, applySilence: 1, desc: 'ทำดาเมจ 16 (+10 & Silence หากศัตรูใช้ Magic เทิร์นที่แล้ว)' },
  { id: 'R05', name: 'Berserk Rage', rarity: 'rare', kind: 'battle', arch: 'PHY', type: 'skill', ap: 1, price: 190, limit: 99, selfDmg: 10, turnPhyBonus: 6, desc: 'เสีย HP 10 -> การ์ด PHY ทุกใบในเทิร์นนี้แรงขึ้น +6' },
  { id: 'R06', name: 'Vampiric Cleave', rarity: 'rare', kind: 'battle', arch: 'PHY', type: 'attack', ap: 3, price: 210, limit: 99, dmg: 23, lifesteal: 0.5, desc: 'ทำดาเมจกายภาพ 23 และดูดเลือด 50% ของดาเมจที่เข้า HP' },

  { id: 'R07', name: 'Void Pierce', rarity: 'rare', kind: 'battle', arch: 'MAG', type: 'attack', ap: 2, price: 185, limit: 99, dmg: 23, pierceShield: true, desc: 'ทำดาเมจเวท 23 หน่วย ทะลุ Shield กายภาพ 100%' },
  { id: 'R08', name: 'Chain Lightning', rarity: 'rare', kind: 'battle', arch: 'MAG', type: 'attack', ap: 2, price: 190, limit: 99, dmg: 18, bonusPerMagInHand: 6, desc: 'ทำดาเมจเวท 18 (+6 ต่อการ์ด Magic ใบอื่นบนมือ)' },
  { id: 'R09', name: 'Inferno Wave', rarity: 'rare', kind: 'battle', arch: 'MAG', type: 'attack', ap: 3, price: 215, limit: 99, dmg: 25, applyBurn: 2, triggerBurn: true, desc: 'ทำดาเมจเวท 25 + Burn 2 (ถ้าติด Burn อยู่ เร่งระเบิดทันที!)' },
  { id: 'R10', name: 'Blizzard Lock', rarity: 'rare', kind: 'battle', arch: 'MAG', type: 'attack', ap: 2, price: 195, limit: 99, dmg: 15, applyChill: 1, ward: 20, desc: 'ทำดาเมจเวท 15, แปะ Chill และได้รับ Barrier 20' },
  { id: 'R11', name: 'Spell Echo', rarity: 'rare', kind: 'battle', arch: 'MAG', type: 'skill', ap: 1, price: 220, limit: 99, spellEcho: true, desc: 'การ์ด Magic ใบถัดไปในเทิร์นนี้จะร่ายซ้ำ 2 ครั้ง (ครั้งที่ 2 แรง 60%)' },
  { id: 'R12', name: 'Aether Conduit', rarity: 'rare', kind: 'battle', arch: 'MAG', type: 'skill', ap: 0, price: 210, limit: 99, gainAura: 2, lockPhyTurn: true, desc: '+2 Aura เทิร์นนี้ (ห้ามใช้การ์ด PHY ในเทิร์นนี้)' },

  { id: 'R13', name: 'Shadow Clone', rarity: 'rare', kind: 'battle', arch: 'CMB', type: 'skill', ap: 1, price: 210, limit: 99, cloneLast: true, desc: 'ก๊อปปี้เอฟเฟกต์การ์ด Common/Rare ใบล่าสุดที่ใช้ในเทิร์นนี้' },
  { id: 'R14', name: 'Mark Harvest', rarity: 'rare', kind: 'battle', arch: 'CMB', type: 'skill', ap: 1, price: 180, limit: 99, applyMark: 2, chainReq: 2, chainDetonateAndAura: 2, desc: 'แปะ Mark 2 (Chain 2: จุดระเบิด Mark ทันที +2 Aura)' },
  { id: 'R15', name: 'Toxic Catalyst', rarity: 'rare', kind: 'battle', arch: 'CMB', type: 'skill', ap: 2, price: 200, limit: 99, doublePoison: true, draw: 1, desc: 'คูณสองสแต็ก Poison บนศัตรู และจั่วการ์ด 1 ใบ' },
  { id: 'R16', name: 'Adrenaline Rush', rarity: 'rare', kind: 'battle', arch: 'CMB', type: 'skill', ap: 1, price: 195, limit: 99, adrenaline: 3, desc: 'ใช้การ์ด 0–1 AP เทิร์นนี้ จั่วการ์ดเพิ่ม 1 ใบ (สูงสุด 3 ครั้ง)' },
  { id: 'R17', name: 'Sleight of Hand', rarity: 'rare', kind: 'battle', arch: 'CMB', type: 'attack', ap: 1, price: 185, limit: 99, dmg: 14, stealCardTemp: true, dmgType: 'PHY', desc: 'ทำดาเมจ 14 + ขโมยการ์ดสุ่ม 1 ใบจากเด็คศัตรูขึ้นมือ (AP -1)' },
  { id: 'R18', name: 'Combo Finisher', rarity: 'rare', kind: 'battle', arch: 'CMB', type: 'attack', ap: 2, price: 220, limit: 99, dmg: 12, bonusPerChain: 9, dmgType: 'PHY', desc: 'ทำดาเมจ 12 (+9 ต่อการ์ดทั้งหมดที่ใช้ไปแล้วในเทิร์นนี้)' },

  { id: 'R19', name: 'Spike Trap', rarity: 'rare', kind: 'battle', arch: 'PHY', type: 'counter', ap: 2, price: 200, limit: 99, trapId: 'spike', desc: 'หมอบ: เมื่อโดนโจมตี PHY สะท้อนดาเมจ 70% กลับใส่ศัตรู' },
  { id: 'R20', name: 'Arcane Nullifier', rarity: 'rare', kind: 'battle', arch: 'MAG', type: 'counter', ap: 2, price: 205, limit: 99, trapId: 'nullify', desc: 'หมอบ: ยกเลิกการ์ด MAG ใบถัดไป และรับ +2 Aura เทิร์นหน้า' },
  { id: 'R21', name: 'Combo Jammer', rarity: 'rare', kind: 'battle', arch: 'CMB', type: 'counter', ap: 1, price: 190, limit: 99, trapId: 'jammer', desc: 'หมอบ: เมื่อศัตรูใช้ใบที่ 3 ในเทิร์น ทำดาเมจ 18 และตัดจบเทิร์น!' },
  { id: 'R22', name: 'Aegis Barrier', rarity: 'rare', kind: 'battle', arch: 'UNI', type: 'defense', ap: 2, price: 180, limit: 99, shield: 24, draw: 1, desc: 'ได้รับ Shield 24 หน่วย และจั่วการ์ด 1 ใบ' },
  { id: 'R23', name: 'Runic Shell', rarity: 'rare', kind: 'battle', arch: 'UNI', type: 'defense', ap: 2, price: 185, limit: 99, ward: 28, cleanseOne: true, desc: 'ได้รับ Barrier 28 หน่วย และล้างสถานะผิดปกติ 1 อย่าง' },
  { id: 'R24', name: 'Spellblade Strike', rarity: 'rare', kind: 'battle', arch: 'HYB', type: 'attack', ap: 2, price: 215, limit: 99, phyDmg: 14, magDmg: 14, desc: 'ทำดาเมจ PHY 14 + MAG 14 พร้อมกัน (แตก Barrier + เจาะ Shield)' },
  // 6-Element Mage & Reactive Rare Cards (Fire / Lightning / Ice / Wind / Earth / Water)
  { id: 'R25', name: 'Flame Riposte', rarity: 'rare', kind: 'battle', arch: 'MAG', type: 'counter', ap: 1, price: 195, limit: 99, element: 'fire', reactionKind: 'counter', counterReduce: 14, counterDmg: 16, applyBurn: 2, desc: '🔥 ธาตุไฟ (โต้กลับ Reaction): ลดดาเมจ 14, สวนกลับเวท 16 และแปะ Burn 2!' },
  { id: 'R26', name: 'Static Counter', rarity: 'rare', kind: 'battle', arch: 'MAG', type: 'counter', ap: 1, price: 200, limit: 99, element: 'lightning', reactionKind: 'counter', counterReduce: 12, counterDmg: 18, applySilence: 1, desc: '⚡ ธาตุสายฟ้า (โต้กลับ Reaction): ลดดาเมจ 12, สวนกลับสายฟ้า 18 และติด Silence!' },
  { id: 'R27', name: 'Glacial Mirror', rarity: 'rare', kind: 'battle', arch: 'MAG', type: 'counter', ap: 2, price: 210, limit: 99, element: 'ice', reactionKind: 'counter', ward: 22, counterReduce: 15, counterDmg: 12, applyChill: 1, desc: '❄️ ธาตุน้ำแข็ง (ป้องกัน+โต้กลับ Reaction): รับ Barrier 22, ลดดาเมจ 15, สวนกลับ 12 + Chill!' },
  { id: 'R28', name: 'Mirage Evade', rarity: 'rare', kind: 'battle', arch: 'CMB', type: 'counter', ap: 1, price: 195, limit: 99, element: 'wind', reactionKind: 'evade', evade: true, counterDmg: 10, applyMark: 1, desc: '💨 ธาตุลม (หลบ+โต้กลับ Reaction): หลบการโจมตี 100%, สวนกลับ 10 และแปะ Mark 1!' },
  { id: 'R29', name: 'Tectonic Fortress', rarity: 'rare', kind: 'battle', arch: 'MAG', type: 'defense', ap: 2, price: 205, limit: 99, element: 'earth', reactionKind: 'guard', shield: 28, ward: 14, counterDmg: 10, desc: '🪨 ธาตุดิน (ป้องกัน+สะท้อน Reaction): รับ Shield 28 + Barrier 14 และสะท้อนกลับ 10!' },
  { id: 'R30', name: 'Tempest Maelstrom', rarity: 'rare', kind: 'battle', arch: 'MAG', type: 'attack', ap: 3, price: 225, limit: 99, element: 'water', dmg: 26, pierceShield: true, applyChill: 1, draw: 1, desc: '🌊🌪️ ธาตุน้ำ+ลม: ทำดาเมจเวท 26 ทะลุ Shield 100%, แปะ Chill และจั่ว 1 ใบ!' },
  // Physical Reactive Rare Cards (Evade / Counter / Heavy Guard)
  { id: 'R31', name: 'Phantom Dodge', rarity: 'rare', kind: 'battle', arch: 'PHY', type: 'counter', ap: 1, price: 195, limit: 99, reactionKind: 'evade', evade: true, counterDmg: 10, draw: 1, desc: '💨 กายภาพ (หลบ+สวนกลับ Reaction): หลบการโจมตี 100%, ฟันสวนกลับ 10 และจั่ว 1 ใบ!' },
  { id: 'R32', name: 'Iron Retribution', rarity: 'rare', kind: 'battle', arch: 'PHY', type: 'counter', ap: 2, price: 215, limit: 99, reactionKind: 'counter', shield: 12, counterReduce: 12, counterDmg: 15, applySilence: 1, desc: '⚔️ กายภาพ (โต้กลับหนัก Reaction): รับ Shield 12, ลดดาเมจ 12, ฟาดสวนกลับ 15 + Silence!' },
  { id: 'R33', name: 'Titan Bulwark', rarity: 'rare', kind: 'battle', arch: 'PHY', type: 'defense', ap: 2, price: 210, limit: 99, reactionKind: 'guard', shield: 24, counterDmg: 9, desc: '🛡️ กายภาพ (ปราการเหล็ก Reaction): รับ Shield 24 ทันทีและกระแทกสะท้อนกลับ 9!' },
  { id: 'R34', name: 'Venomous Mirage', rarity: 'rare', kind: 'battle', arch: 'CMB', type: 'attack', ap: 1, price: 195, limit: 99, dmg: 10, applyPoison: 3, applyMark: 1, dmgType: 'PHY', desc: '☠️ ทำดาเมจ 10 + แปะ Poison 3 สแต็ก และ Mark 1 สแต็ก!' },
  { id: 'R35', name: 'Thunderstorm Call', rarity: 'rare', kind: 'battle', arch: 'MAG', type: 'attack', ap: 2, price: 205, limit: 99, element: 'lightning', dmg: 16, pierceShield: true, applySilence: 1, draw: 1, desc: '⚡ สายฟ้า: ทำดาเมจเวท 16 ทะลุ Shield 100%, ติด Silence และจั่ว 1 ใบ!' },

  // ==================== EPIC BATTLE CARDS (8) ====================
  { id: 'E01', name: 'Meteor Smash', rarity: 'epic', kind: 'battle', arch: 'PHY', type: 'attack', ap: 4, price: 480, limit: 3, dmg: 38, breakShield: true, desc: 'ทำลาย Shield ศัตรูทั้งหมด แล้วทำดาเมจกายภาพ 38 หน่วย' },
  { id: 'E02', name: 'Phantom Combo', rarity: 'epic', kind: 'battle', arch: 'CMB', type: 'attack', ap: 3, price: 450, limit: 3, dmg: 18, bonusPerChain: 11, dmgType: 'PHY', desc: 'ทำดาเมจ 18 (+11 ต่อจำนวนการ์ดอื่นที่ใช้ไปแล้วในเทิร์นนี้)' },
  { id: 'E03', name: 'Absolute Zero', rarity: 'epic', kind: 'battle', arch: 'MAG', type: 'counter', ap: 3, price: 500, limit: 2, trapId: 'abszero', desc: 'หมอบ: ยกเลิกการโจมตีครั้งถัดไปทั้งหมด และศัตรูเสีย 2 Aura เทิร์นหน้า' },
  { id: 'E04', name: 'Phoenix Feather', rarity: 'epic', kind: 'battle', arch: 'UNI', type: 'skill', ap: 2, price: 550, limit: 2, heal: 40, cleanse: true, desc: 'ฟื้นฟู HP 40 หน่วย และล้างสถานะผิดปกติทั้งหมด' },
  { id: 'E05', name: 'Soul Siphon', rarity: 'epic', kind: 'battle', arch: 'MAG', type: 'attack', ap: 3, price: 460, limit: 2, dmg: 34, pierceShield: true, drainNextAura: 1, desc: 'ทำดาเมจเวท 34 ทะลุเกราะ และขโมย 1 Aura ศัตรูเทิร์นหน้า' },
  { id: 'E06', name: 'Overdrive Aura', rarity: 'epic', kind: 'battle', arch: 'CMB', type: 'skill', ap: 1, price: 520, limit: 2, draw: 3, reduceHandAp: 1, desc: 'จั่วการ์ด 3 ใบ และลดค่า AP การ์ดบนมือทุกใบลง 1 ในเทิร์นนี้' },
  { id: 'E07', name: "Colosseum Champion's Roar", rarity: 'epic', kind: 'battle', arch: 'PHY', type: 'attack', ap: 3, price: 470, limit: 3, dmg: 28, shield: 22, cleanse: true, desc: '🏟️ ทำดาเมจกายภาพ 28 + Shield 22 และล้างสถานะผิดปกติทั้งหมด!' },
  { id: 'E08', name: 'Arcane Singularity', rarity: 'epic', kind: 'battle', arch: 'MAG', type: 'attack', ap: 3, price: 490, limit: 2, dmg: 32, pierceShield: true, applyBurn: 2, applyChill: 1, desc: '🌌 ทำดาเมจเวท 32 ทะลุ Shield 100% + แปะ Burn 2 และ Chill 1!' },

  // ==================== FIELD MAGIC SPELLS (15) ====================
  { id: 'S01', name: 'Swift Boots', rarity: 'common', kind: 'spell', arch: 'SPL', spellType: 'buff', price: 75, limit: 99, desc: '(Buff) เพิ่มแต้มเดิน +3 ก้าวให้กับการทอยเต๋าในเทิร์นนี้' },
  { id: 'S02', name: 'Iron Blessing', rarity: 'common', kind: 'spell', arch: 'SPL', spellType: 'buff', price: 85, limit: 99, desc: '(Buff) เริ่มฉากต่อสู้ครั้งถัดไปพร้อม Shield +25 และ Barrier +15' },
  { id: 'S03', name: 'Scout Eye', rarity: 'common', kind: 'spell', arch: 'SPL', spellType: 'intel', price: 70, limit: 99, desc: '(Intel) ส่องดูการ์ดใน Vault และ Spell Pocket ของผู้เล่น 1 คน' },
  { id: 'S04', name: 'Accompany', rarity: 'rare', kind: 'spell', arch: 'SPL', spellType: 'warp', price: 200, limit: 99, desc: '(Warp) วาร์ปทันทีไปยังเมืองใดก็ได้ที่เคยเดินทางไปถึงแล้ว' },
  { id: 'S05', name: 'Bind Chains', rarity: 'rare', kind: 'spell', arch: 'SPL', spellType: 'debuff', price: 180, limit: 99, desc: '(Debuff) ล็อกขาคู่แข่ง 1 คน ทำให้เทิร์นหน้าเดินได้ไม่เกิน 2 ก้าว' },
  { id: 'S06', name: 'Defensive Wall', rarity: 'rare', kind: 'spell', arch: 'SPL', spellType: 'defense', price: 185, limit: 99, desc: '(Reactive) ยกเลิกการ์ดเวทสาย Debuff/ขโมย ที่พุ่งเป้ามาหาคุณ' },
  { id: 'S07', name: 'Pickpocket', rarity: 'rare', kind: 'spell', arch: 'SPL', spellType: 'debuff', price: 225, limit: 99, desc: '(Debuff) ขโมยเงิน 100 G หรือการ์ดสุ่ม 1 ใบจากผู้เล่นเป้าหมาย' },
  { id: 'S08', name: 'Magnetic Force', rarity: 'epic', kind: 'spell', arch: 'SPL', spellType: 'warp', price: 460, limit: 3, desc: '(Warp) วาร์ปพุ่งไปหาผู้เล่นเป้าหมายทันทีเพื่อเปิดฉากท้าดวล PvP!' },
  { id: 'S09', name: 'Reflect Mirror', rarity: 'epic', kind: 'spell', arch: 'SPL', spellType: 'defense', price: 480, limit: 2, desc: '(Reactive) สะท้อนผล Spell Card ของคู่แข่งกลับไปโดนผู้ร่ายเอง!' },
  { id: 'S10', name: 'Master Snatch', rarity: 'epic', kind: 'spell', arch: 'SPL', spellType: 'debuff', price: 550, limit: 2, desc: '(Debuff) ขโมยการ์ดระดับสูง (รวมถึง Epic/Unique!) จากผู้เล่นเป้าหมาย' },
  { id: 'S11', name: 'Arcane Hex', rarity: 'rare', kind: 'spell', arch: 'SPL', spellType: 'debuff', price: 195, limit: 99, desc: '(Debuff) สาปคู่แข่ง 1 คน: เสีย HP ทันที 18 หน่วย และติดพิษในศึกถัดไป' },
  { id: 'S12', name: 'Battle Haste', rarity: 'rare', kind: 'spell', arch: 'SPL', spellType: 'buff', price: 190, limit: 99, desc: '(Buff) เริ่มฉากต่อสู้ครั้งถัดไปพร้อม +2 Aura ในเทิร์นแรกและฮีล +20 HP' },
  { id: 'S13', name: 'Town Escape', rarity: 'common', kind: 'spell', arch: 'SPL', spellType: 'warp', price: 90, limit: 99, desc: '(Warp) วาร์ปฉุกเฉินกลับไปยังเมืองหลวง Aetherion หรือ Port Dawn ทันที' },
  { id: 'S14', name: "Wayfarer's Flight", rarity: 'epic', kind: 'spell', arch: 'SPL', spellType: 'warp', price: 460, limit: 3, desc: '(Warp · การ์ดนักเดินทาง) เลือกเมืองที่เคยเดินทางไปถึงแล้วเพื่อบินวาร์ปไปลงทันที!' },
  { id: 'S15', name: 'Zenith Skywing', rarity: 'unique', kind: 'spell', arch: 'SPL', spellType: 'warp', price: 0, limit: 99, secretNpcSource: 'Skyfarer Captain', desc: '(Warp · Unique นักเดินทาง) เลือกบินข้ามฟ้าไปเมืองใดก็ได้ทั้ง 8 เมืองบนเกาะทันที ไม่ว่าจะเคยไปหรือไม่เคยไป!' },
  { id: 'S16', name: 'Arena Summon Scroll', rarity: 'epic', kind: 'spell', arch: 'SPL', spellType: 'warp', price: 450, limit: 3, desc: '🏟️ (Global Event Magic) อัญเชิญผู้เล่นทุกคนบนเกาะมารวมตัวที่ Event Arena ทันที! และรับ +120 G' },

  // ==================== DICE / SPINNER CARDS (7) ====================
  { id: 'D01', name: '1-Step Spinner', rarity: 'common', kind: 'dice', arch: 'DCE', steps: 1, price: 60, limit: 99, desc: '(Roll Dice) เดิน 1 ช่องแน่นอน (ใช้แทนการทอยลูกเต๋า)' },
  { id: 'D02', name: '2-Step Spinner', rarity: 'common', kind: 'dice', arch: 'DCE', steps: 2, price: 65, limit: 99, desc: '(Roll Dice) เดิน 2 ช่องแน่นอน (ใช้แทนการทอยลูกเต๋า)' },
  { id: 'D03', name: '3-Step Spinner', rarity: 'common', kind: 'dice', arch: 'DCE', steps: 3, price: 70, limit: 99, desc: '(Roll Dice) เดิน 3 ช่องแน่นอน (ใช้แทนการทอยลูกเต๋า)' },
  { id: 'D04', name: '4-Step Spinner', rarity: 'common', kind: 'dice', arch: 'DCE', steps: 4, price: 80, limit: 99, desc: '(Roll Dice) เดิน 4 ช่องแน่นอน (ใช้แทนการทอยลูกเต๋า)' },
  { id: 'D05', name: '5-Step Spinner', rarity: 'rare', kind: 'dice', arch: 'DCE', steps: 5, price: 180, limit: 99, desc: '(Roll Dice) เดิน 5 ช่องแน่นอน (ใช้แทนการทอยลูกเต๋า)' },
  { id: 'D06', name: '6-Step Spinner', rarity: 'rare', kind: 'dice', arch: 'DCE', steps: 6, price: 200, limit: 99, desc: '(Roll Dice) เดิน 6 ช่องแน่นอน (ใช้แทนการทอยลูกเต๋า)' },
  { id: 'D07', name: 'Double Dice', rarity: 'rare', kind: 'dice', arch: 'DCE', doubleDice: true, price: 220, limit: 99, desc: '(Roll Dice) ทอยลูกเต๋า 2 ลูกพร้อมกัน (2–12 ก้าว!)' },

  // ==================== UNIQUE CARDS (6) ====================
  { id: 'U01', name: 'Dawn Compass', rarity: 'unique', kind: 'battle', arch: 'UNI', type: 'skill', ap: 1, price: 0, limit: 2, draw: 2, shield: 10, passiveBoard: 'minDice3', citySource: 'port_dawn', desc: 'Passive: ทอยเต๋าขั้นต่ำ 3 | สู้: จั่ว 2 ใบ + Shield 10' },
  { id: 'U02', name: "Titan's Anvil", rarity: 'unique', kind: 'battle', arch: 'PHY', type: 'attack', ap: 3, price: 0, limit: 1, dmg: 28, shield: 16, citySource: 'ironforge', desc: 'ทำดาเมจกายภาพ 28 หน่วย และได้รับ Shield 16 หน่วย' },
  { id: 'U03', name: "Djinn's Lamp", rarity: 'unique', kind: 'battle', arch: 'MAG', type: 'skill', ap: 2, price: 0, limit: 1, conjureEpic: 1, gainGoldBattle: 100, draw: 1, citySource: 'mirage', desc: 'เสกการ์ด Epic 1 ใบขึ้นมือ (AP = 1) + จั่ว 1 + ได้ 100 G' },
  { id: 'U04', name: 'Crown of Aether', rarity: 'unique', kind: 'battle', arch: 'UNI', type: 'skill', ap: 2, price: 0, limit: 1, gainAura: 2, permMaxAura: 1, passiveBoard: 'discount20', citySource: 'aetherion', desc: 'Passive: ซื้อร้านลด 20% | สู้: +2 Aura & เพิ่ม Max Aura ถาวร +1' },
  { id: 'U05', name: 'Cinder Blade', rarity: 'unique', kind: 'battle', arch: 'PHY', type: 'attack', ap: 3, price: 0, limit: 1, dmg: 32, applyBurn: 2, citySource: 'obsidian', desc: 'ทำดาเมจกายภาพ 32 หน่วย และแปะ Burn 2 สแต็ก' },
  { id: 'U06', name: 'Lunar Mirror', rarity: 'unique', kind: 'battle', arch: 'MAG', type: 'counter', ap: 2, price: 0, limit: 1, trapId: 'lunarmirror', citySource: 'lunaris', desc: 'หมอบ: สะท้อนดาเมจ 100% ของการโจมตีครั้งถัดไป + ฮีล 15 HP' },
  // Secret NPC Unique Cards (No Limit!)
  { id: 'U07', name: "Wayfarer's Lantern", rarity: 'unique', kind: 'battle', arch: 'UNI', type: 'skill', ap: 1, price: 0, limit: 99, draw: 2, heal: 14, passiveBoard: 'roadGold25', secretNpcSource: 'Old Cartographer', desc: '🔒 Passive ถาวร: หยุดช่องทางเดินได้ +25 G | สู้: จั่ว 2 ใบ + ฮีล 14 HP' },
  { id: 'U08', name: 'Astral Grimoire', rarity: 'unique', kind: 'battle', arch: 'MAG', type: 'attack', ap: 2, price: 0, limit: 99, dmg: 26, pierceShield: true, draw: 1, secretNpcSource: 'Astral Archivist', desc: 'ทำดาเมจเวท 26 ทะลุ Shield 100% และจั่วการ์ด 1 ใบ (ไม่จำกัดจำนวน)' },

  // ==================== LEGEND CARDS (5 Server Event + 2 Secret NPC Unlimited!) ====================
  { id: 'L01', name: 'Breath of Archangel', rarity: 'legend', kind: 'battle', arch: 'UNI', type: 'skill', ap: 2, price: 0, limit: 2, fullHeal: true, shield: 30, eventSource: 'auction', desc: 'ฟื้นฟู HP กลับเป็น 100% เต็ม และได้รับ Shield 30 หน่วย' },
  { id: 'L02', name: "Dragon's Heart", rarity: 'legend', kind: 'battle', arch: 'PHY', type: 'attack', ap: 4, price: 0, limit: 2, dmg: 48, pierceShield: true, uncounterable: true, eventSource: 'world_boss', desc: 'ทำดาเมจ 48 ทะลุเกราะทุกชนิด และไม่สามารถถูก Counter ได้!' },
  { id: 'L03', name: 'Chronos Hourglass', rarity: 'legend', kind: 'battle', arch: 'MAG', type: 'skill', ap: 3, price: 0, limit: 2, extraTurn: true, draw: 1, eventSource: 'meteor_rush', desc: 'ได้รับเทิร์นต่อสู้เพิ่มอีก 1 เทิร์นทันที! และจั่วการ์ด 1 ใบ' },
  { id: 'L04', name: "Ruler's Decree", rarity: 'legend', kind: 'battle', arch: 'UNI', type: 'defense', ap: 2, price: 0, limit: 2, shield: 25, ward: 25, passiveBoard: 'autoSpellBlock', eventSource: 'auction', desc: '🔒 Passive ถาวร: กัน Spell แกล้งอัตโนมัติ (CD 3) | สู้: Shield 25 + Barrier 25' },
  { id: 'L05', name: 'Eclipse Sovereign', rarity: 'legend', kind: 'battle', arch: 'HYB', type: 'attack', ap: 3, price: 0, limit: 2, dmg: 40, stealDefenses: true, eventSource: 'eclipse', desc: 'ทำดาเมจ 40 และขโมย Shield & Barrier ทั้งหมดของศัตรูมาเป็นของคุณ!' },
  // Secret NPC Legend Cards (No Limit!)
  { id: 'L06', name: 'Zenith Astral Blade', rarity: 'legend', kind: 'battle', arch: 'HYB', type: 'attack', ap: 3, price: 0, limit: 99, phyDmg: 28, magDmg: 28, heal: 18, secretNpcSource: 'Wandering Blademaster', desc: 'ฟาดฟันคู่ PHY 28 + MAG 28 (แตก Barrier + เจาะ Shield) และฮีล 18 HP (ไม่จำกัดจำนวน)' },
  { id: 'L07', name: 'Nexus Heartstone', rarity: 'legend', kind: 'battle', arch: 'UNI', type: 'skill', ap: 2, price: 0, limit: 99, gainAura: 2, shield: 28, ward: 28, draw: 2, secretNpcSource: 'Nexus Oracle', desc: 'รับ +2 Aura, Shield 28, Barrier 28 และจั่วการ์ด 2 ใบ (ไม่จำกัดจำนวน)' },
  { id: 'L08', name: "Sovereign's Judgment", rarity: 'legend', kind: 'battle', arch: 'HYB', type: 'attack', ap: 3, price: 0, limit: 2, phyDmg: 22, magDmg: 22, drainNextAura: 1, heal: 20, eventSource: 'arena_tournament', desc: '👑 พิพากษาคู่ PHY 22 + MAG 22 (แตก Barrier + เจาะ Shield) + ขโมย 1 Aura ศัตรู + ฮีล 20 HP!' },

  // ==================== VALUE / KEY RELIC CARDS (6 - No Combat Ability: Sell for High Gold OR Hold as Secret Key!) ====================
  { id: 'K01', name: 'Royal Signet Ring', rarity: 'rare', kind: 'value', arch: 'UNI', price: 240, sellPrice: 195, limit: 99, desc: '🗝️ การ์ดล้ำค่า/กุญแจปริศนา (ใช้สู้ไม่ได้) — ขายได้ราคาสูง หรืออาจเป็นกุญแจลับบางอย่างในเมืองหลวง...' },
  { id: 'K02', name: 'Shattered Obsidian Shard', rarity: 'rare', kind: 'value', arch: 'UNI', price: 220, sellPrice: 180, limit: 99, desc: '🗝️ การ์ดล้ำค่า/กุญแจปริศนา (ใช้สู้ไม่ได้) — เศษผลึกอุ่นร้อน ขายได้ราคาดี หรือเก็บไว้พิสูจน์ความจริงบางอย่าง...' },
  { id: 'K03', name: 'Moonlit Silver Key', rarity: 'epic', kind: 'value', arch: 'UNI', price: 480, sellPrice: 390, limit: 99, desc: '🗝️ การ์ดล้ำค่า/กุญแจปริศนา (ใช้สู้ไม่ได้) — กุญแจเงินสลักจันทร์ ขายได้ราคาสูงมาก หรืออาจปลดผนึกลับได้...' },
  { id: 'K04', name: 'Ancient Coral Idol', rarity: 'rare', kind: 'value', arch: 'UNI', price: 200, sellPrice: 165, limit: 99, desc: '🗝️ การ์ดล้ำค่า/กุญแจปริศนา (ใช้สู้ไม่ได้) — รูปสลักอ่าวปะการัง นักสะสมให้ราคาสูง หรืออาจมีใครกำลังตามหา...' },
  { id: 'K05', name: 'Gilded Merchant Ledger', rarity: 'rare', kind: 'value', arch: 'UNI', price: 230, sellPrice: 185, limit: 99, desc: '🗝️ การ์ดล้ำค่า/กุญแจปริศนา (ใช้สู้ไม่ได้) — บัญชีลับของพ่อค้า ขายได้เงินก้อนโต หรือซ่อนรายชื่อลับของวังหลวง...' },
  { id: 'K06', name: 'Frostbound Crest', rarity: 'epic', kind: 'value', arch: 'UNI', price: 460, sellPrice: 375, limit: 99, desc: '🗝️ การ์ดล้ำค่า/กุญแจปริศนา (ใช้สู้ไม่ได้) — ตราเหมันต์โบราณ ขายได้ราคาสูงมาก หรืออาจเป็นกุญแจสู่บัลลังก์...' },
];

export const CARD_MAP: Record<string, CardDef> = Object.fromEntries(CARDS.map((c) => [c.id, c]));

export function getCard(id: string): CardDef {
  return CARD_MAP[id];
}
