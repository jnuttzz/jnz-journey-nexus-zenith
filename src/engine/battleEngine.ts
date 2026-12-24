import { CARDS, getCard } from '../data/cards';
import { CardAffinityStatus, getHeroByAvatarOrId, getHeroCardAffinity } from '../data/characters';
import { BattleState, CardDef, FighterState, FighterTurnFlags, PlayerState, SavedFighterSnapshot } from '../types/game';

export function snapshotFighter(f: FighterState): SavedFighterSnapshot {
  return {
    hp: f.hp,
    shield: f.shield,
    ward: f.ward,
    aura: f.aura,
    maxAura: f.maxAura,
    baseMaxAuraCap: f.baseMaxAuraCap,
    hand: f.hand.map((c) => ({ ...c })),
    drawPile: f.drawPile.map((c) => ({ ...c })),
    discard: f.discard.map((c) => ({ ...c })),
    traps: f.traps.map((t) => ({ ...t })),
    status: { ...f.status },
    usedMagicPrevTurn: f.usedMagicPrevTurn,
    nextTurnAuraDelta: f.nextTurnAuraDelta,
    equippedPassives: f.equippedPassives ? [...f.equippedPassives] : undefined,
  };
}

function restoreFighterSnapshot(f: FighterState, snap: SavedFighterSnapshot): void {
  f.shield = Math.min(MAX_SHIELD, Math.max(0, snap.shield));
  f.ward = Math.min(MAX_BARRIER, Math.max(0, snap.ward));
  f.baseMaxAuraCap = snap.baseMaxAuraCap;
  f.maxAura = Math.min(snap.baseMaxAuraCap, Math.max(1, snap.maxAura));
  f.aura = Math.max(0, Math.min(f.maxAura, snap.maxAura + (snap.nextTurnAuraDelta || 0)));
  f.hand = snap.hand.map((c) => ({ ...c }));
  f.drawPile = snap.drawPile.map((c) => ({ ...c }));
  f.discard = snap.discard.map((c) => ({ ...c }));
  f.traps = snap.traps.map((t) => ({ ...t }));
  f.status = { ...snap.status };
  f.usedMagicPrevTurn = snap.usedMagicPrevTurn;
  f.usedMagicThisTurn = false;
  f.nextTurnAuraDelta = 0;
  f.turnFlags = resetTurnFlags();
  if (snap.equippedPassives) {
    f.equippedPassives = [...snap.equippedPassives];
  }
}

export const MAX_SHIELD = 50;
export const MAX_BARRIER = 50;

function addShield(f: FighterState, amt: number): number {
  const before = f.shield;
  f.shield = Math.min(MAX_SHIELD, f.shield + amt);
  return f.shield - before;
}

function addBarrier(f: FighterState, amt: number): number {
  const before = f.ward;
  f.ward = Math.min(MAX_BARRIER, f.ward + amt);
  return f.ward - before;
}

let popupCounter = 1;

function shuffle<T>(arr: T[]): T[] {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function resetTurnFlags(): FighterTurnFlags {
  return {
    chain: 0,
    cardsPlayed: 0,
    phyBonus: 0,
    nextMagBonus: 0,
    spellEcho: false,
    lockPhy: false,
    adrenalineLeft: 0,
    reduceHandAp: 0,
    lastCardId: null,
    extraTurn: false,
    firstCardPlayed: false,
  };
}

function createFighter(cfg: { id: string; name: string; avatar: string; isHuman: boolean; hp: number; maxHp?: number; deck: string[] }): FighterState {
  // Exclude Value/Key cards and Passive cards from the combat draw pile so they never clog your battle hand!
  const combatDeckIds = cfg.deck.filter((id) => {
    const c = getCard(id);
    return Boolean(c && c.kind === 'battle' && !c.passiveBoard);
  });
  const finalDrawIds = combatDeckIds.length > 0 ? combatDeckIds : ['C01', 'C05', 'C07', 'C11', 'C14', 'C19'];
  return {
    id: cfg.id,
    name: cfg.name,
    avatar: cfg.avatar,
    isHuman: cfg.isHuman,
    hp: cfg.hp,
    maxHp: cfg.maxHp ?? cfg.hp,
    shield: 0,
    ward: 0,
    aura: 3,
    maxAura: 3,
    baseMaxAuraCap: 6,
    drawPile: shuffle(finalDrawIds.map((id) => ({ id, apMod: 0 }))),
    hand: [],
    discard: [],
    traps: [],
    status: { burn: 0, poison: 0, chill: 0, mark: 0, silence: 0 },
    turnFlags: resetTurnFlags(),
    usedMagicPrevTurn: false,
    usedMagicThisTurn: false,
    nextTurnAuraDelta: 0,
    goldEarned: 0,
  };
}

function drawCards(fighter: FighterState, count: number): number {
  let magDrawn = 0;
  for (let i = 0; i < count; i++) {
    if (fighter.hand.length >= 6) break;
    if (fighter.drawPile.length === 0) {
      if (fighter.discard.length === 0) break;
      fighter.drawPile = shuffle(fighter.discard);
      fighter.discard = [];
    }
    const item = fighter.drawPile.pop()!;
    item.apMod = 0;
    fighter.hand.push(item);
    const card = getCard(item.id);
    if (card && card.arch === 'MAG') magDrawn++;
  }
  return magDrawn;
}

function pushPopup(battle: BattleState, side: 'player' | 'enemy', text: string, color: string): void {
  battle.popups.push({ id: popupCounter++, side, text, color });
  if (battle.popups.length > 8) battle.popups.shift();
}

export function createBattle(opts: {
  mode: 'pve' | 'pvp' | 'boss' | 'meteor' | 'demon_king';
  player: PlayerState;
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
    isHuman?: boolean;
    tier?: 1 | 2 | 3 | 4;
    startAura?: number;
    maxAuraCap?: number;
    maxCardsPerTurn?: number;
  };
  maxTurns?: number;
  aiDifficulty?: 'easy' | 'normal' | 'hard';
  resumePlayerSnapshot?: SavedFighterSnapshot;
  resumeEnemySnapshot?: SavedFighterSnapshot;
}): BattleState {
  const f1 = createFighter({
    id: opts.player.id,
    name: opts.player.name,
    avatar: opts.player.avatar,
    isHuman: opts.player.isHuman,
    hp: opts.player.hp,
    maxHp: opts.player.maxHp,
    deck: opts.player.battleDeck.length >= 6 ? opts.player.battleDeck : ['C01', 'C01', 'C05', 'C07', 'C11', 'C19'],
  });
  const f2 = createFighter({
    id: opts.enemyConfig.id,
    name: opts.enemyConfig.name,
    avatar: opts.enemyConfig.avatar || opts.enemyConfig.icon || '👹',
    isHuman: Boolean(opts.enemyConfig.isHuman),
    hp: opts.enemyConfig.hp,
    maxHp: opts.enemyConfig.maxHp ?? opts.enemyConfig.hp,
    deck: opts.enemyConfig.deck,
  });

  const isHotseatPvp = Boolean(opts.mode === 'pvp' && opts.enemyConfig.isHuman);

  const battle: BattleState = {
    mode: opts.mode,
    turn: 1,
    maxTurns: opts.maxTurns ?? 3,
    activeSide: 'player',
    player: f1,
    enemy: f2,
    enemyStartHp: f2.hp,
    finished: false,
    winner: null,
    logs: [],
    lastActionText: isHotseatPvp
      ? `⚔️ Hotseat PvP! ${f1.name} VS ${f2.name} — เริ่มเทิร์นของ ${f1.name}!`
      : 'การต่อสู้เริ่มต้นขึ้น! เลือกการ์ดจากมือเพื่อโจมตี ป้องกัน หรือสร้างคอมโบ',
    enemyPlayerId: opts.enemyConfig.playerId ?? null,
    enemyTier: opts.enemyConfig.tier ?? (opts.mode === 'boss' || opts.mode === 'demon_king' || opts.mode === 'meteor' ? 4 : undefined),
    enemyMaxCardsPerTurn: opts.enemyConfig.maxCardsPerTurn ?? (opts.mode === 'pve' ? 2 : undefined),
    enemyDeckIds: [...opts.enemyConfig.deck],
    aiDifficulty: opts.aiDifficulty ?? 'normal',
    interveningOwnerId: null,
    isHotseatPvp,
    rewardGold: opts.enemyConfig.gold ?? 95,
    popups: [],
  };

  if (opts.enemyConfig.startAura !== undefined) {
    f2.aura = opts.enemyConfig.startAura;
    f2.maxAura = opts.enemyConfig.startAura;
    f2.baseMaxAuraCap = opts.enemyConfig.maxAuraCap ?? Math.max(opts.enemyConfig.startAura, 3);
  } else if (opts.mode === 'pve') {
    f2.aura = 2;
    f2.maxAura = 2;
    f2.baseMaxAuraCap = 3;
  }

  if (opts.resumePlayerSnapshot && opts.resumeEnemySnapshot) {
    restoreFighterSnapshot(f1, opts.resumePlayerSnapshot);
    restoreFighterSnapshot(f2, opts.resumeEnemySnapshot);
    // Sync current board HP in case player healed/took damage while waiting
    f1.hp = Math.max(1, Math.min(f1.maxHp, opts.player.hp));
    f2.hp = Math.max(1, Math.min(f2.maxHp, opts.enemyConfig.hp));
    // Draw cards for the resuming active turn (same as startFighterTurn: +2 cards up to hand cap 6)
    const prevHandCount = f1.hand.length;
    drawCards(f1, 2);
    const drawnCount = f1.hand.length - prevHandCount;
    const drawNote = drawnCount > 0 ? ` และจั่วเพิ่ม +${drawnCount} ใบ` : '';
    battle.lastActionText = isHotseatPvp
      ? `🔄 กลับมาสู้ต่อ! ${f1.name} VS ${f2.name} — คงการ์ดเดิมบนมือ${drawNote}!`
      : `🔄 กลับมาสู้ต่อกับ ${f2.name}! (คงการ์ดเดิม${drawNote}, Shield, Barrier และสถานะไว้)`;
    battle.logs.push(`🔄 กลับมาต่อสู้ต่อจากที่ค้างไว้ — คงการ์ดล่าสุดบนมือ${drawNote}!`);
    return battle;
  }

  drawCards(f1, 4);
  const enemyStartDraw = opts.enemyConfig.tier === 1 ? 2 : opts.mode === 'pve' ? 3 : 4;
  drawCards(f2, enemyStartDraw);

  // Apply JNZ Hero Passive Skills at battle start!
  const pHero = getHeroByAvatarOrId(opts.player.avatar);
  if (pHero.battleStartShield) addShield(f1, pHero.battleStartShield);
  if (pHero.battleStartWard) addBarrier(f1, pHero.battleStartWard);
  if (pHero.battleStartAuraBonus) f1.aura += pHero.battleStartAuraBonus;

  // Apply Equipped Passive Cards (ONLY cards currently equipped in battleDeck!)
  const applyEquippedPassiveCards = (fighter: FighterState, deckIds: string[]) => {
    const passives = Array.from(new Set(deckIds.filter((id) => Boolean(getCard(id)?.passiveBoard))));
    fighter.equippedPassives = passives;
    passives.forEach((pid) => {
      if (pid === 'U01') {
        addShield(fighter, 8);
        battle.logs.push(`🧭 [Passive: Dawn Compass] ${fighter.name} เริ่มศึกพร้อม +8 Shield!`);
      } else if (pid === 'U04') {
        fighter.aura += 1;
        battle.logs.push(`👑 [Passive: Crown of Aether] ${fighter.name} เริ่มศึกพร้อม +1 Aura!`);
      } else if (pid === 'U07') {
        fighter.hp = Math.min(fighter.maxHp, fighter.hp + 10);
        addBarrier(fighter, 6);
        battle.logs.push(`🏮 [Passive: Wayfarer's Lantern] ${fighter.name} ฟื้น +10 HP & +6 Barrier!`);
      } else if (pid === 'L04') {
        addShield(fighter, 10);
        addBarrier(fighter, 10);
        battle.logs.push(`⚖️ [Passive: Ruler's Decree] ${fighter.name} เริ่มศึกพร้อม +10 Shield & +10 Barrier!`);
      }
    });
  };

  applyEquippedPassiveCards(f1, opts.player.battleDeck);

  if (opts.mode === 'pvp' && opts.enemyConfig.avatar) {
    const eHero = getHeroByAvatarOrId(opts.enemyConfig.avatar);
    if (eHero.battleStartShield) addShield(f2, eHero.battleStartShield);
    if (eHero.battleStartWard) addBarrier(f2, eHero.battleStartWard);
    if (eHero.battleStartAuraBonus) f2.aura += eHero.battleStartAuraBonus;
    applyEquippedPassiveCards(f2, opts.enemyConfig.deck);
  }

  if (opts.player.buffs.battleShield > 0) {
    addShield(f1, opts.player.buffs.battleShield);
    opts.player.buffs.battleShield = 0;
  }
  if (opts.player.buffs.battleWard > 0) {
    addBarrier(f1, opts.player.buffs.battleWard);
    opts.player.buffs.battleWard = 0;
  }
  if (opts.player.buffs.battleBonusAura > 0) {
    f1.aura += opts.player.buffs.battleBonusAura;
    opts.player.buffs.battleBonusAura = 0;
  }
  if (opts.player.buffs.battleStartPoison > 0) {
    f1.status.poison += opts.player.buffs.battleStartPoison;
    opts.player.buffs.battleStartPoison = 0;
  }

  battle.logs.push(`⚔️ เริ่มการต่อสู้: ${f1.name} vs ${f2.name}`);
  return battle;
}

export function getEffectiveAp(battle: BattleState, side: 'player' | 'enemy', handIndex: number): number {
  const f = battle[side];
  const item = f.hand[handIndex];
  if (!item) return 99;
  const card = getCard(item.id);
  let cost = (card.ap ?? 0) + (item.apMod || 0) - (f.turnFlags.reduceHandAp || 0);
  if (!f.turnFlags.firstCardPlayed && f.status.chill > 0) cost += 1;
  if (card.arch === 'MAG' && f.status.silence > 0) cost += 1;
  return Math.max(0, cost);
}

export function canPlayBattleCard(battle: BattleState, side: 'player' | 'enemy', handIndex: number): boolean {
  if (battle.finished || battle.activeSide !== side) return false;
  const f = battle[side];
  const item = f.hand[handIndex];
  if (!item) return false;
  const card = getCard(item.id);
  if (f.turnFlags.lockPhy && card.arch === 'PHY') return false;
  return f.aura >= getEffectiveAp(battle, side, handIndex);
}

export function getCardPreview(
  battle: BattleState,
  side: 'player' | 'enemy',
  handIndex: number
): { empowered: boolean; estDmg: number; label: string; affinity: CardAffinityStatus } {
  const f = battle[side];
  const opp = battle[side === 'player' ? 'enemy' : 'player'];
  const item = f.hand[handIndex];
  if (!item) return { empowered: false, estDmg: 0, label: '', affinity: 'neutral' };
  const card = getCard(item.id);
  const affinity = side === 'player' || battle.mode === 'pvp'
    ? getHeroCardAffinity(f.avatar, card)
    : { status: 'neutral' as CardAffinityStatus, multiplier: 1, label: '' };
  let empowered = false;
  let estDmg = 0;

  if (card.chainReq && f.turnFlags.chain >= card.chainReq) empowered = true;
  if (card.detonateMark && opp.status.mark > 0) empowered = true;
  if (card.antiMageBonus && opp.usedMagicPrevTurn) empowered = true;
  if (card.bonusOnWardBreak && opp.ward > 0) empowered = true;
  if (card.triggerBurn && opp.status.burn > 0) empowered = true;
  if (card.bonusPerChain && f.turnFlags.chain >= 2) empowered = true;

  if (card.dmg) {
    estDmg = card.dmg;
    if (card.chainReq && card.chainDmg && f.turnFlags.chain >= card.chainReq) estDmg = card.chainDmg;
    if (card.addShieldToDmg) estDmg += f.shield;
    if (card.antiMageBonus && opp.usedMagicPrevTurn) estDmg += card.antiMageBonus;
    if (card.bonusPerChain) estDmg += f.turnFlags.chain * card.bonusPerChain;
    if (card.bonusPerMagInHand) {
      const magCount = f.hand.filter((h, idx) => idx !== handIndex && getCard(h.id).arch === 'MAG').length;
      estDmg += magCount * card.bonusPerMagInHand;
    }
    if (card.arch === 'PHY' || card.dmgType === 'PHY') estDmg += f.turnFlags.phyBonus;
    if (card.arch === 'MAG') estDmg += f.turnFlags.nextMagBonus;
    estDmg = Math.max(1, Math.round(estDmg * affinity.multiplier));
    if (card.hits) estDmg *= card.hits;
    if (card.detonateMark && opp.status.mark > 0) estDmg += opp.status.mark * card.detonateMark;
  } else if (card.phyDmg && card.magDmg) {
    estDmg = Math.round((card.phyDmg + f.turnFlags.phyBonus + card.magDmg + f.turnFlags.nextMagBonus) * affinity.multiplier);
  }

  const estShield = card.shield ? Math.round(card.shield * affinity.multiplier) : 0;
  const estWard = card.ward ? Math.round(card.ward * affinity.multiplier) : 0;
  const estHeal = card.heal ? Math.round(card.heal * affinity.multiplier) : 0;

  return {
    empowered,
    estDmg,
    affinity: affinity.status,
    label: estDmg > 0 ? `${estDmg} DMG` : estShield > 0 ? `+${estShield} SHD` : estWard > 0 ? `+${estWard} BAR` : estHeal > 0 ? `+${estHeal} HP` : '',
  };
}

function applyDamage(
  battle: BattleState,
  attSide: 'player' | 'enemy',
  defSide: 'player' | 'enemy',
  rawDmg: number,
  dmgType: 'PHY' | 'MAG' | 'TRUE',
  opts: { breakShield?: boolean; pierceShield?: boolean; lifesteal?: number; bonusOnWardBreak?: number; uncounterable?: boolean } = {}
): { hpLost: number; countered?: boolean } {
  if (rawDmg <= 0) return { hpLost: 0 };
  const attacker = battle[attSide];
  const defender = battle[defSide];
  let dmg = rawDmg;

  if (!opts.uncounterable && defender.traps.length > 0 && dmgType !== 'TRUE') {
    for (let i = 0; i < defender.traps.length; i++) {
      const t = defender.traps[i];
      if (t.trapId === 'abszero') {
        defender.traps.splice(i, 1);
        attacker.nextTurnAuraDelta -= 2;
        pushPopup(battle, defSide, '❄️ ABSOLUTE ZERO!', '#38BDF8');
        battle.logs.push(`❄️ [Absolute Zero] ยกเลิกดาเมจทั้งหมดและลด 2 Aura เทิร์นหน้า!`);
        return { hpLost: 0, countered: true };
      }
      if (t.trapId === 'lunarmirror') {
        defender.traps.splice(i, 1);
        defender.hp = Math.min(defender.maxHp, defender.hp + 15);
        attacker.hp = Math.max(0, attacker.hp - dmg);
        pushPopup(battle, attSide, `-${dmg} REFLECT!`, '#C084FC');
        pushPopup(battle, defSide, '+15 HP', '#4ADE80');
        battle.logs.push(`🌙 [Lunar Mirror] สะท้อนดาเมจ ${dmg} กลับใส่ ${attacker.name} + ฮีล 15 HP!`);
        return { hpLost: 0, countered: true };
      }
      if (t.trapId === 'parry' && dmgType === 'PHY') {
        defender.traps.splice(i, 1);
        dmg = Math.max(0, dmg - 15);
        attacker.hp = Math.max(0, attacker.hp - 8);
        pushPopup(battle, defSide, '🛡️ PARRY!', '#94A3B8');
        pushPopup(battle, attSide, '-8 COUNTER', '#F87171');
        battle.logs.push(`🛡️ [Parry Stance] ลดดาเมจ PHY 15 และสวนกลับ 8!`);
        break;
      }
      if (t.trapId === 'spike' && dmgType === 'PHY') {
        defender.traps.splice(i, 1);
        const ref = Math.round(dmg * 0.7);
        attacker.hp = Math.max(0, attacker.hp - ref);
        pushPopup(battle, attSide, `-${ref} SPIKE!`, '#F97316');
        battle.logs.push(`🌵 [Spike Trap] สะท้อนดาเมจ PHY ${ref} หน่วยกลับใส่ ${attacker.name}!`);
        break;
      }
      if (t.trapId === 'snare' && dmgType === 'MAG') {
        defender.traps.splice(i, 1);
        dmg = Math.max(0, dmg - 15);
        drawCards(defender, 1);
        pushPopup(battle, defSide, '🕸️ SNARE!', '#38BDF8');
        battle.logs.push(`🕸️ [Spell Snare] ลดดาเมจ MAG 15 และจั่ว 1 ใบ!`);
        break;
      }
      if (t.trapId === 'nullify' && dmgType === 'MAG') {
        defender.traps.splice(i, 1);
        defender.nextTurnAuraDelta += 2;
        pushPopup(battle, defSide, '🚫 NULLIFIED!', '#A855F7');
        battle.logs.push(`🚫 [Arcane Nullifier] ยกเลิกเวททั้งหมดและดูดซับ +2 Aura เทิร์นหน้า!`);
        return { hpLost: 0, countered: true };
      }
      if (t.trapId.startsWith('react_')) {
        const reactCard = getCard(t.trapId.replace('react_', ''));
        if (reactCard) {
          defender.traps.splice(i, 1);
          if (reactCard.shield) addShield(defender, reactCard.shield);
          if (reactCard.ward) addBarrier(defender, reactCard.ward);
          if (reactCard.draw) drawCards(defender, reactCard.draw);
          if (reactCard.counterDmg) {
            attacker.hp = Math.max(0, attacker.hp - reactCard.counterDmg);
            pushPopup(battle, attSide, `-${reactCard.counterDmg} COUNTER!`, '#F97316');
          }
          if (reactCard.applyBurn) {
            if (battle.mode === 'demon_king' && attSide === 'enemy') {
              pushPopup(battle, attSide, '🔥 BURN IMMUNE!', '#F97316');
              battle.logs.push(`🔥 ราชาปีศาจ Malakor ต้านทานสถานะเผาไหม้ (Burn Immune)!`);
            } else {
              attacker.status.burn += reactCard.applyBurn;
            }
          }
          if (reactCard.applySilence) attacker.status.silence += reactCard.applySilence;
          if (reactCard.applyChill) attacker.status.chill += reactCard.applyChill;
          if (reactCard.applyMark) attacker.status.mark += reactCard.applyMark;
          if (reactCard.evade) {
            pushPopup(battle, defSide, '💨 EVADED!', '#34D399');
            battle.logs.push(`💨 [${reactCard.name}] หลบหลีกการโจมตี 100%!`);
            return { hpLost: 0, countered: true };
          }
          if (reactCard.counterReduce) {
            dmg = Math.max(0, dmg - reactCard.counterReduce);
            pushPopup(battle, defSide, `⚡ -${reactCard.counterReduce} BLOCK`, '#38BDF8');
            battle.logs.push(`⚡ [${reactCard.name}] ลดดาเมจ ${reactCard.counterReduce} และสวนกลับ ${reactCard.counterDmg ?? 0}!`);
            break;
          }
        }
      }
    }
  }

  if (opts.breakShield && defender.shield > 0) {
    pushPopup(battle, defSide, '💥 SHIELD BREAK!', '#F59E0B');
    battle.logs.push(`💥 ทำลาย Shield ${defender.shield} ของ ${defender.name}!`);
    defender.shield = 0;
  }

  let hpDmg = 0;
  if (dmgType === 'TRUE') {
    hpDmg = dmg;
  } else if (dmgType === 'PHY') {
    if (defender.ward > 0) {
      // Barrier cushions 30% of the incoming PHY strike (up to current Barrier) before shattering
      const wardCushion = Math.min(defender.ward, Math.floor(dmg * 0.3));
      dmg = Math.max(0, dmg - wardCushion);
      defender.ward = 0;
      pushPopup(battle, defSide, wardCushion > 0 ? `💔 BARRIER -${wardCushion}` : '💔 BARRIER SHATTER!', '#F43F5E');
      battle.logs.push(`💔 การโจมตีกายภาพทำลาย Barrier ของ ${defender.name} (Barrier ซับดาเมจได้ ${wardCushion})`);
      if (opts.bonusOnWardBreak) dmg += opts.bonusOnWardBreak;
    }
    if (opts.pierceShield) {
      hpDmg = dmg;
    } else {
      const blocked = Math.min(defender.shield, dmg);
      defender.shield -= blocked;
      hpDmg = dmg - blocked;
      if (blocked > 0 && hpDmg === 0) pushPopup(battle, defSide, `🛡️ BLOCKED (${blocked})`, '#94A3B8');
    }
  } else if (dmgType === 'MAG') {
    const wardBlocked = Math.min(defender.ward, dmg);
    defender.ward -= wardBlocked;
    let rem = dmg - wardBlocked;
    if (wardBlocked > 0 && rem === 0) pushPopup(battle, defSide, `🔮 BARRIER BLOCKED`, '#38BDF8');
    if (rem > 0) {
      if (opts.pierceShield) {
        hpDmg = rem;
      } else {
        const directHalf = Math.ceil(rem * 0.5);
        const shieldHalf = rem - directHalf;
        const sBlocked = Math.min(defender.shield, shieldHalf);
        defender.shield -= sBlocked;
        hpDmg = directHalf + (shieldHalf - sBlocked);
      }
    }
  }

  if (hpDmg > 0) {
    defender.hp = Math.max(0, defender.hp - hpDmg);
    const dmgColor = dmgType === 'MAG' ? '#22D3EE' : dmgType === 'TRUE' ? '#FBBF24' : '#EF4444';
    pushPopup(battle, defSide, `-${hpDmg} HP`, dmgColor);
  }

  if (opts.lifesteal && hpDmg > 0) {
    const heal = Math.round(hpDmg * opts.lifesteal);
    attacker.hp = Math.min(attacker.maxHp, attacker.hp + heal);
    pushPopup(battle, attSide, `+${heal} HP`, '#4ADE80');
  }
  return { hpLost: hpDmg };
}

function resolveCardEffects(battle: BattleState, side: 'player' | 'enemy', card: CardDef, multiplier = 1): { forceEndTurn?: boolean } {
  const oppSide = side === 'player' ? 'enemy' : 'player';
  const f = battle[side];
  const opp = battle[oppSide];

  if (card.selfDmg) {
    f.hp = Math.max(1, f.hp - card.selfDmg);
    pushPopup(battle, side, `-${card.selfDmg} HP`, '#F97316');
  }

  const jamIdx = opp.traps.findIndex((t) => t.trapId === 'jammer');
  if (jamIdx !== -1 && f.turnFlags.cardsPlayed === 3) {
    opp.traps.splice(jamIdx, 1);
    f.hp = Math.max(0, f.hp - 18);
    pushPopup(battle, side, '-18 JAMMED!', '#F59E0B');
    battle.logs.push(`⚡ [Combo Jammer] ทำดาเมจ 18 และตัดจบเทิร์นของ ${f.name} ทันที!`);
    return { forceEndTurn: true };
  }

  if (card.cloneLast && f.turnFlags.lastCardId) {
    const prev = getCard(f.turnFlags.lastCardId);
    if (prev && (prev.rarity === 'common' || prev.rarity === 'rare') && !prev.cloneLast) {
      battle.logs.push(`👥 [Shadow Clone] ก๊อปปี้ [${prev.name}]!`);
      resolveCardEffects(battle, side, prev, 1);
      return {};
    }
  }

  if (card.type === 'counter') {
    const trapId = card.trapId || `react_${card.id}`;
    f.traps.push({ trapId, name: card.name });
    pushPopup(battle, side, card.evade ? '💨 EVADE SET' : '⚡ COUNTER SET', '#C084FC');
    battle.logs.push(`⚡ ${f.name} หมอบการ์ดตอบโต้ [${card.name}] ไว้ 1 ใบ!`);
    return {};
  }

  if (card.stealDefenses && (opp.shield > 0 || opp.ward > 0)) {
    addShield(f, opp.shield);
    addBarrier(f, opp.ward);
    opp.shield = 0;
    opp.ward = 0;
    pushPopup(battle, side, '🌑 STOLE DEF!', '#F97316');
  }

  if (card.phyDmg && card.magDmg) {
    applyDamage(battle, side, oppSide, Math.round((card.phyDmg + f.turnFlags.phyBonus) * multiplier), 'PHY');
    applyDamage(battle, side, oppSide, Math.round((card.magDmg + f.turnFlags.nextMagBonus) * multiplier), 'MAG');
    f.turnFlags.nextMagBonus = 0;
  } else if (card.dmg) {
    let base = card.dmg;
    if (card.chainReq && card.chainDmg && f.turnFlags.chain >= card.chainReq) base = card.chainDmg;
    if (card.addShieldToDmg) base += f.shield;
    if (card.antiMageBonus && opp.usedMagicPrevTurn) base += card.antiMageBonus;
    if (card.bonusPerChain) base += (f.turnFlags.chain - 1) * card.bonusPerChain;
    if (card.bonusPerMagInHand) {
      const magCount = f.hand.filter((h) => getCard(h.id).arch === 'MAG').length;
      base += magCount * card.bonusPerMagInHand;
    }
    const dType = card.dmgType || (card.arch === 'MAG' ? 'MAG' : 'PHY');
    if (dType === 'PHY') base += f.turnFlags.phyBonus;
    if (dType === 'MAG') {
      base += f.turnFlags.nextMagBonus;
      f.turnFlags.nextMagBonus = 0;
    }
    const finalDmg = Math.max(1, Math.round(base * multiplier));
    const hits = card.hits || 1;
    for (let h = 0; h < hits; h++) {
      applyDamage(battle, side, oppSide, finalDmg, dType, {
        breakShield: card.breakShield,
        pierceShield: card.pierceShield,
        lifesteal: card.lifesteal,
        bonusOnWardBreak: card.bonusOnWardBreak,
        uncounterable: card.uncounterable,
      });
    }
  }

  if (card.detonateMark && opp.status.mark > 0) {
    const mDmg = opp.status.mark * card.detonateMark;
    opp.status.mark = 0;
    applyDamage(battle, side, oppSide, mDmg, 'TRUE', { uncounterable: true });
    pushPopup(battle, oppSide, `🎯 DETONATE -${mDmg}!`, '#10B981');
    battle.logs.push(`🎯 ระเบิด Mark ทำดาเมจทะลุเกราะ ${mDmg} หน่วย!`);
  }

  if (card.shield) {
    const amt = Math.round(card.shield * multiplier);
    const gained = addShield(f, amt);
    pushPopup(battle, side, gained > 0 ? `+${gained} SHIELD` : `SHIELD MAX (${MAX_SHIELD})`, '#CBD5E1');
  }
  if (card.ward) {
    const amt = Math.round(card.ward * multiplier);
    const gained = addBarrier(f, amt);
    pushPopup(battle, side, gained > 0 ? `+${gained} BARRIER` : `BARRIER MAX (${MAX_BARRIER})`, '#38BDF8');
  }
  if (card.swapDefenses) {
    const tmp = f.shield;
    f.shield = f.ward;
    f.ward = tmp;
  }

  if (card.fullHeal) {
    f.hp = f.maxHp;
    pushPopup(battle, side, '✨ FULL HEAL!', '#4ADE80');
  } else if (card.heal) {
    const amt = Math.round(card.heal * multiplier);
    f.hp = Math.min(f.maxHp, f.hp + amt);
    pushPopup(battle, side, `+${amt} HP`, '#4ADE80');
  }

  if (card.cleanse) {
    f.status = { burn: 0, poison: 0, chill: 0, mark: 0, silence: 0 };
  } else if (card.cleanseOne) {
    for (const k of ['burn', 'poison', 'chill', 'mark', 'silence'] as const) {
      if (f.status[k] > 0) {
        f.status[k] = 0;
        break;
      }
    }
  }

  if (card.applyBurn) {
    if (battle.mode === 'demon_king' && oppSide === 'enemy') {
      pushPopup(battle, oppSide, '🔥 BURN IMMUNE!', '#F97316');
      battle.logs.push(`🔥 ราชาปีศาจ Malakor ต้านทานสถานะเผาไหม้ (Burn Immune)!`);
    } else {
      if (card.triggerBurn && opp.status.burn > 0) {
        const bDmg = opp.status.burn * 6;
        applyDamage(battle, side, oppSide, bDmg, 'TRUE', { uncounterable: true });
        battle.logs.push(`🔥 เร่งระเบิด Burn ทำดาเมจ ${bDmg} หน่วยทันที!`);
      }
      opp.status.burn += card.applyBurn;
    }
  }
  if (card.applyPoison) opp.status.poison += card.applyPoison;
  if (card.doublePoison && opp.status.poison > 0) opp.status.poison *= 2;
  if (card.applyChill) opp.status.chill += card.applyChill;
  if (card.applySilence) opp.status.silence += card.applySilence;
  if (card.applyMark) opp.status.mark += card.applyMark;

  if (card.chainDetonateAndAura && card.chainReq && f.turnFlags.chain >= card.chainReq && opp.status.mark > 0) {
    const mDmg = opp.status.mark * 9;
    opp.status.mark = 0;
    applyDamage(battle, side, oppSide, mDmg, 'TRUE', { uncounterable: true });
    f.aura += card.chainDetonateAndAura;
    pushPopup(battle, side, `+${card.chainDetonateAndAura} AURA`, '#38BDF8');
  }

  if (card.discardRandom && f.hand.length > 0) {
    const rIdx = Math.floor(Math.random() * f.hand.length);
    f.discard.push(f.hand.splice(rIdx, 1)[0]);
  }
  if (card.draw) {
    const magDrawn = drawCards(f, card.draw);
    if (card.wardOnMagDraw && magDrawn > 0) addBarrier(f, card.wardOnMagDraw);
  }
  if (card.gainAura) f.aura += card.gainAura;
  if (card.permMaxAura) {
    f.baseMaxAuraCap += card.permMaxAura;
    f.maxAura += card.permMaxAura;
  }
  if (card.turnPhyBonus) f.turnFlags.phyBonus += card.turnPhyBonus;
  if (card.nextMagBonus) f.turnFlags.nextMagBonus += card.nextMagBonus;
  if (card.spellEcho) f.turnFlags.spellEcho = true;
  if (card.lockPhyTurn) f.turnFlags.lockPhy = true;
  if (card.adrenaline) f.turnFlags.adrenalineLeft += card.adrenaline;
  if (card.reduceHandAp) f.turnFlags.reduceHandAp += card.reduceHandAp;
  if (card.drainNextAura) {
    opp.nextTurnAuraDelta -= card.drainNextAura;
    f.nextTurnAuraDelta += card.drainNextAura;
  }
  if (card.extraTurn) f.turnFlags.extraTurn = true;
  if (card.gainGoldBattle) f.goldEarned += card.gainGoldBattle;

  if (card.stealCardTemp && opp.drawPile.length > 0 && f.hand.length < 6) {
    const stolen = opp.drawPile.pop()!;
    stolen.apMod = -1;
    f.hand.push(stolen);
  }
  if (card.conjureEpic && f.hand.length < 6) {
    const epics = CARDS.filter((c) => c.rarity === 'epic' && c.kind === 'battle');
    const pick = epics[Math.floor(Math.random() * epics.length)];
    f.hand.push({ id: pick.id, apMod: -((pick.ap ?? 1) - 1) });
  }

  return {};
}

function checkBattleEnd(battle: BattleState): void {
  if (battle.enemy.hp <= 0) {
    battle.finished = true;
    battle.winner = 'player';
    battle.logs.push(`🏆 ${battle.player.name} เป็นฝ่ายชนะการต่อสู้!`);
  } else if (battle.player.hp <= 0) {
    battle.finished = true;
    battle.winner = 'enemy';
    battle.logs.push(`💀 ${battle.player.name} พ่ายแพ้ในการต่อสู้!`);
  }
}

export function playBattleCard(battle: BattleState, side: 'player' | 'enemy', handIndex: number): CardDef | null {
  if (!canPlayBattleCard(battle, side, handIndex)) return null;
  const f = battle[side];
  const opp = battle[side === 'player' ? 'enemy' : 'player'];
  const cost = getEffectiveAp(battle, side, handIndex);
  const item = f.hand.splice(handIndex, 1)[0];
  const card = getCard(item.id);

  f.aura -= cost;
  f.turnFlags.firstCardPlayed = true;
  f.turnFlags.cardsPlayed += 1;
  f.turnFlags.chain += 1 + (card.extraChain || 0);

  if (card.arch === 'MAG') {
    f.usedMagicThisTurn = true;
    if (f.status.silence > 0) f.status.silence -= 1;
  }

  const doEcho = f.turnFlags.spellEcho && card.arch === 'MAG' && !card.spellEcho;
  if (doEcho) f.turnFlags.spellEcho = false;

  const affinity = side === 'player' || battle.mode === 'pvp'
    ? getHeroCardAffinity(f.avatar, card)
    : { status: 'neutral' as CardAffinityStatus, multiplier: 1, label: '' };

  const affTag = affinity.status === 'favored' ? ' [▲ +20% ถนัดสาย!]' : affinity.status === 'weak' ? ' [▼ -20% ไม่ถนัดสาย]' : '';
  battle.lastActionText = `${f.name} ใช้การ์ด [${card.name}]!${affTag}`;
  battle.logs.push(`🃏 ${f.name} ใช้ [${card.name}] (${cost} AP)${affTag}`);
  if (affinity.status === 'favored') {
    pushPopup(battle, side, '▲ +20% ถนัดสาย!', '#4ADE80');
  } else if (affinity.status === 'weak') {
    pushPopup(battle, side, '▼ -20% ไม่ถนัด', '#F87171');
  }

  const res = resolveCardEffects(battle, side, card, affinity.multiplier);
  if (doEcho && f.hp > 0 && opp.hp > 0) {
    battle.logs.push(`✨ [Spell Echo] ร่าย [${card.name}] ซ้ำอีกครั้ง (60%)!`);
    resolveCardEffects(battle, side, card, 0.6 * affinity.multiplier);
  }

  if ((card.ap ?? 0) <= 1 && f.turnFlags.adrenalineLeft > 0 && !card.adrenaline) {
    f.turnFlags.adrenalineLeft -= 1;
    drawCards(f, 1);
  }

  if (!card.cloneLast) f.turnFlags.lastCardId = card.id;
  f.discard.push(item);

  checkBattleEnd(battle);
  if (!battle.finished && res.forceEndTurn) {
    endBattleTurn(battle);
  }
  return card;
}

function startFighterTurn(battle: BattleState, side: 'player' | 'enemy'): void {
  const f = battle[side];
  f.usedMagicPrevTurn = f.usedMagicThisTurn;
  f.usedMagicThisTurn = false;
  f.turnFlags = resetTurnFlags();
  // Shield & Barrier persist across turns until broken or absorbed by attacks!

  if (f.status.poison > 0) {
    f.hp = Math.max(0, f.hp - f.status.poison);
    pushPopup(battle, side, `-${f.status.poison} POISON`, '#10B981');
    battle.logs.push(`☠️ ${f.name} เสียเลือดจากพิษ -${f.status.poison} HP`);
  }
  if (f.status.burn > 0) {
    const bDmg = f.status.burn * 6;
    f.hp = Math.max(0, f.hp - bDmg);
    f.status.burn = Math.max(0, f.status.burn - 1);
    pushPopup(battle, side, `-${bDmg} BURN`, '#F97316');
    battle.logs.push(`🔥 ${f.name} เสียเลือดจากไฟเผา -${bDmg} HP`);
  }
  if (f.status.chill > 0) f.status.chill = Math.max(0, f.status.chill - 1);

  checkBattleEnd(battle);
  if (battle.finished) return;

  f.maxAura = Math.min(f.baseMaxAuraCap, f.maxAura + 1);
  f.aura = Math.max(1, f.maxAura + f.nextTurnAuraDelta);
  f.nextTurnAuraDelta = 0;
  drawCards(f, 2);
}

export function endBattleTurn(battle: BattleState): void {
  if (battle.finished) return;
  const current = battle[battle.activeSide];

  if (current.turnFlags.extraTurn) {
    current.turnFlags.extraTurn = false;
    battle.logs.push(`⏳ [Chronos Hourglass] ${current.name} ได้เล่นเทิร์นเพิ่มทันที!`);
    startFighterTurn(battle, battle.activeSide);
    return;
  }

  if (battle.activeSide === 'player') {
    battle.activeSide = 'enemy';
    startFighterTurn(battle, 'enemy');
  } else {
    if (battle.turn >= battle.maxTurns) {
      battle.finished = true;
      if (battle.mode === 'pve' || battle.mode === 'meteor') {
        battle.winner = 'pve_pause';
        battle.logs.push(
          `⏳ ครบ ${battle.maxTurns} เทิร์น! พักศึกกับ ${battle.enemy.name} ชั่วคราว (HP เหลือ ${battle.enemy.hp}/${battle.enemy.maxHp}) — จะกลับมาสู้ต่อในเทิร์นถัดไปของคุณ!`
        );
      } else if (battle.mode === 'pvp') {
        battle.winner = 'pvp_timeout';
        battle.logs.push(
          `⏳ ครบ ${battle.maxTurns} เทิร์น! ศึกดวล PvP พักศึกชั่วคราว (${battle.player.name} ${battle.player.hp} HP vs ${battle.enemy.name} ${battle.enemy.hp} HP) — สู้ต่อในเทิร์นคู่ต่อสู้!`
        );
      } else {
        battle.winner = 'boss_timeout';
        battle.logs.push(`⏱️ จบรอบตีบอส ${battle.maxTurns} เทิร์น! ทำดาเมจรวม ${battle.enemyStartHp - battle.enemy.hp} หน่วย!`);
      }
      return;
    }
    battle.turn += 1;
    battle.activeSide = 'player';
    startFighterTurn(battle, 'player');
  }
}

export function chooseNextEnemyBattleCardIndex(battle: BattleState, side: 'player' | 'enemy' = 'enemy'): number {
  if (battle.finished || battle.activeSide !== side) return -1;
  const self = battle[side];
  const opp = battle[side === 'enemy' ? 'player' : 'enemy'];
  if (side === 'enemy' && battle.enemyMaxCardsPerTurn && self.turnFlags.cardsPlayed >= battle.enemyMaxCardsPerTurn) {
    return -1;
  }

  const diff = battle.aiDifficulty ?? 'normal';
  const hpPct = self.hp / Math.max(1, self.maxHp);
  const oppHp = opp.hp;
  const statusTotal = self.status.poison + self.status.burn + self.status.chill + self.status.silence;

  let bestIdx = -1;
  let bestScore = -9999;

  for (let i = 0; i < self.hand.length; i++) {
    if (!canPlayBattleCard(battle, side, i)) continue;
    const c = getCard(self.hand[i].id);
    if (!c) continue;

    // Hero affinity multiplier awareness
    const aff = getHeroCardAffinity(self.avatar, c).multiplier;
    let score = (c.ap ?? 0) * 6 + 10;

    // ---------- EASY MODE: casual, playful, occasional suboptimal choices ----------
    if (diff === 'easy') {
      if (c.dmg) score += c.dmg * 0.9;
      if (c.shield || c.ward) score += ((c.shield ?? 0) + (c.ward ?? 0)) * 0.5;
      if (c.heal && hpPct < 0.45) score += 28;
      score += Math.random() * 48;
      if (score > bestScore) {
        bestScore = score;
        bestIdx = i;
      }
      continue;
    }

    // ---------- NORMAL & HARD: smart tactical scoring ----------
    const isHard = diff === 'hard';

    // 1. Setup & Aura cards — always prefer EARLY in the turn!
    if (c.gainAura) score += self.turnFlags.cardsPlayed === 0 ? 58 : 34;
    if (c.spellEcho && self.hand.some((h) => getCard(h.id)?.arch === 'MAG' && getCard(h.id)?.type === 'attack')) {
      score += isHard ? 72 : 46;
    }
    if (c.adrenaline && self.hand.filter((h) => (getCard(h.id)?.ap ?? 0) <= 1).length >= 2) {
      score += isHard ? 66 : 42;
    }
    if (c.reduceHandAp && self.hand.length >= 3) {
      score += isHard ? 76 : 48;
    }

    // 2. Draw cards — don't waste when hand is already full (6/6)!
    if (c.draw) {
      score += self.hand.length <= 4 ? (isHard ? 32 : 22) : -25;
    }

    // 3. Status Synergy (Mark -> Detonate, Poison -> Double, Burn -> Trigger)
    if (c.applyMark) score += isHard ? 44 : 30;
    if (c.detonateMark) {
      score += opp.status.mark >= 2 ? (isHard ? 88 : 55) : opp.status.mark === 1 ? 30 : -15;
    }
    if (c.doublePoison) {
      score += opp.status.poison >= 2 ? (isHard ? 82 : 52) : -30;
    }
    if (c.applyPoison) {
      score += (c.applyPoison * 6) + (oppHp > 60 ? 12 : 0);
    }
    if (c.applyBurn && !(battle.mode === 'demon_king' && side === 'player')) {
      score += c.applyBurn * 7;
    }
    if (c.triggerBurn && opp.status.burn >= 2) {
      score += isHard ? 64 : 40;
    }
    if (c.applySilence && opp.hand.some((h) => getCard(h.id)?.arch === 'MAG')) {
      score += isHard ? 36 : 18;
    }

    // 4. Direct Damage, Defense Counter-Picking & LETHAL detection!
    let estDmg = 0;
    if (c.phyDmg && c.magDmg) {
      estDmg = (c.phyDmg + c.magDmg + self.turnFlags.phyBonus + self.turnFlags.nextMagBonus) * aff;
      if (opp.ward > 0 && isHard) score += 28;
    } else if (c.dmg) {
      let base = c.dmg;
      if (c.chainReq && c.chainDmg && self.turnFlags.chain >= c.chainReq) base = c.chainDmg;
      if (c.bonusPerChain) base += Math.max(0, self.turnFlags.chain - 1) * c.bonusPerChain;
      if (c.addShieldToDmg) base += self.shield;
      if (c.antiMageBonus && opp.usedMagicPrevTurn) base += c.antiMageBonus;
      const hits = c.hits ?? 1;
      estDmg = base * hits * aff;
      if (c.breakShield && opp.shield >= 12) score += isHard ? 46 : 26;
      if (c.bonusOnWardBreak && opp.ward > 0) score += isHard ? 42 : 24;
      if (c.pierceShield && opp.shield >= 10) score += isHard ? 40 : 22;
      if (c.arch === 'MAG' && opp.shield >= 15 && isHard) score += 20;
      if (c.arch === 'PHY' && opp.ward >= 8 && isHard) score += 18;
      // Save big Combo Finishers until Chain >= 1 on Hard!
      if (c.bonusPerChain && self.turnFlags.chain === 0 && self.hand.some((h) => (getCard(h.id)?.ap ?? 0) <= 1 && !getCard(h.id)?.bonusPerChain)) {
        if (isHard) score -= 45;
      }
    }

    if (estDmg > 0) {
      score += estDmg * (isHard ? 1.45 : 1.15);
      // LETHAL BONUS — finish off the enemy immediately!
      if (estDmg >= oppHp + (c.pierceShield ? 0 : opp.shield * 0.4)) {
        score += isHard ? 160 : 90;
      }
    }

    // 5. Smart Defense — respect MAX_SHIELD / MAX_BARRIER (50) so AI never wastes cards!
    if (c.shield) {
      const room = Math.max(0, MAX_SHIELD - self.shield);
      score += room <= 0 ? -40 : Math.min(c.shield, room) * (hpPct < 0.55 ? 1.4 : 0.85);
    }
    if (c.ward) {
      const room = Math.max(0, MAX_BARRIER - self.ward);
      score += room <= 0 ? -40 : Math.min(c.ward, room) * (hpPct < 0.55 ? 1.35 : 0.8);
    }
    if (c.stealDefenses && opp.shield + opp.ward >= 18) {
      score += isHard ? 85 : 55;
    }

    // 6. Heal & Cleanse awareness
    if (c.fullHeal) {
      score += hpPct < 0.42 ? 120 : hpPct < 0.6 ? 50 : -50;
    } else if (c.heal) {
      score += hpPct < 0.5 ? 58 : hpPct < 0.72 ? 24 : -18;
    }
    if (c.cleanse && statusTotal >= 2) {
      score += isHard ? 68 : 42;
    } else if (c.cleanseOne && statusTotal >= 1) {
      score += isHard ? 32 : 18;
    }

    if (!isHard) score += Math.random() * 14;

    if (score > bestScore) {
      bestScore = score;
      bestIdx = i;
    }
  }
  return bestIdx;
}

export function runEnemyBattleTurn(battle: BattleState): void {
  if (battle.finished || battle.activeSide !== 'enemy') return;
  let safety = 10;
  while (!battle.finished && battle.activeSide === 'enemy' && safety-- > 0) {
    const bestIdx = chooseNextEnemyBattleCardIndex(battle);
    if (bestIdx === -1) break;
    playBattleCard(battle, 'enemy', bestIdx);
  }
  if (!battle.finished && battle.activeSide === 'enemy') {
    endBattleTurn(battle);
  }
}

// ==================== INTERACTIVE BATTLE REACTION SYSTEM (GUARD / EVADE / COUNTER) ====================
export function isAttackCard(card: CardDef): boolean {
  return card.type === 'attack' || (card.dmg ?? 0) > 0 || (card.phyDmg ?? 0) > 0 || (card.magDmg ?? 0) > 0;
}

export function isReactiveCard(card: CardDef): boolean {
  return !!card.reactionKind || card.type === 'defense' || card.type === 'counter';
}

export function getReactiveHandIndices(battle: BattleState, defenderSide: 'player' | 'enemy'): number[] {
  const f = battle[defenderSide];
  const indices: number[] = [];
  f.hand.forEach((item, idx) => {
    const c = getCard(item.id);
    if (c && isReactiveCard(c)) indices.push(idx);
  });
  return indices;
}

export interface ReactionOutcome {
  card: CardDef;
  kind: 'guard' | 'evade' | 'counter';
  evaded: boolean;
  counterDmg: number;
}

/**
 * Defender plays a Guard / Evade / Counter card directly from hand in response to an incoming attack!
 * - Guard: immediately gains Shield / Barrier / Heal (and reflect damage if any) BEFORE the attack lands.
 * - Evade: dodges 100% of the incoming attack (sets an instant evade trap consumed by the attack) + bonus!
 * - Counter: immediately reduces/negates incoming attack + strikes back with elemental damage & status!
 */
export function applyHandReaction(
  battle: BattleState,
  defenderSide: 'player' | 'enemy',
  reactionHandIdx: number,
  incomingCard: CardDef
): ReactionOutcome | null {
  if (battle.finished) return null;
  const attackerSide = defenderSide === 'player' ? 'enemy' : 'player';
  const def = battle[defenderSide];
  const att = battle[attackerSide];
  const item = def.hand[reactionHandIdx];
  if (!item) return null;
  const card = getCard(item.id);
  if (!card || !isReactiveCard(card)) return null;

  // Consume card from hand (free Reaction interrupt!)
  def.hand.splice(reactionHandIdx, 1);
  def.discard.push(item);

  const kind: 'guard' | 'evade' | 'counter' =
    card.reactionKind ?? (card.evade ? 'evade' : card.type === 'counter' ? 'counter' : 'guard');

  // 1. Immediate Guard / Heal / Draw / Reflect bonuses
  if (card.shield) {
    const gained = addShield(def, card.shield);
    pushPopup(battle, defenderSide, gained > 0 ? `+${gained} SHIELD` : `SHIELD MAX (${MAX_SHIELD})`, '#CBD5E1');
  }
  if (card.ward) {
    const gained = addBarrier(def, card.ward);
    pushPopup(battle, defenderSide, gained > 0 ? `+${gained} BARRIER` : `BARRIER MAX (${MAX_BARRIER})`, '#38BDF8');
  }
  if (card.heal) {
    def.hp = Math.min(def.maxHp, def.hp + card.heal);
    pushPopup(battle, defenderSide, `+${card.heal} HP`, '#4ADE80');
  }
  if (card.draw) drawCards(def, card.draw);

  // 2. If it's a trap/counter/evade card, arm it at the FRONT of traps so the incoming attack triggers it immediately!
  let evaded = false;
  let counterDmg = 0;

  if (kind === 'evade' || card.evade) {
    evaded = true;
    def.traps.unshift({ trapId: `react_${card.id}`, name: card.name });
    battle.logs.push(`💨 [REACTION] ${def.name} ตอบโต้ [${incomingCard.name}] ด้วย [${card.name}] เตรียมหลบหลีก!`);
  } else if (kind === 'counter') {
    const trapKey = card.trapId || `react_${card.id}`;
    def.traps.unshift({ trapId: trapKey, name: card.name });
    counterDmg = card.counterDmg ?? (card.trapId === 'parry' ? 8 : 0);
    battle.logs.push(`⚡ [REACTION] ${def.name} ตอบโต้ [${incomingCard.name}] ด้วย [${card.name}]!`);
  } else {
    // Pure Guard (plus optional reflect like Tectonic Fortress)
    if (card.counterDmg) {
      att.hp = Math.max(0, att.hp - card.counterDmg);
      counterDmg = card.counterDmg;
      pushPopup(battle, attackerSide, `-${card.counterDmg} REFLECT`, '#F59E0B');
    }
    battle.logs.push(`🛡️ [REACTION] ${def.name} ยกการ์ด [${card.name}] ป้องกัน [${incomingCard.name}] ทันที!`);
  }

  if (att.hp <= 0) {
    battle.finished = true;
    battle.winner = defenderSide;
  }

  return { card, kind, evaded, counterDmg };
}
