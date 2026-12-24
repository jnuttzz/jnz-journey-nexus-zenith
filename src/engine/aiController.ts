import { getCard } from '../data/cards';
import { CITIES, getMonsterForZone, NODE_MAP } from '../data/world';
import { GameState, PlayerState } from '../types/game';
import {
  acceptQuest,
  applyDisruptSpellEffect,
  buyShopSlot,
  checkCollectorVictory,
  claimQuest,
  isQuestReady,
  movePlayerToNode,
  resolveServerEventEnd,
  rollDiceForPlayer,
} from './boardEngine';
import { awardFame, countSpecialCards, getBuyPrice, getCurrentPlayer, grantCardToPlayer, logEvent, playerHasEquippedPassive, sendPlayerToChurch } from './gameState';

function bfsPath(fromId: string, toId: string): string[] {
  if (fromId === toId) return [];
  const q: { id: string; path: string[] }[] = [{ id: fromId, path: [] }];
  const seen = new Set([fromId]);
  while (q.length > 0) {
    const cur = q.shift()!;
    for (const nxt of NODE_MAP[cur.id]?.neighbors ?? []) {
      if (nxt === toId) return [...cur.path, nxt];
      if (!seen.has(nxt)) {
        seen.add(nxt);
        q.push({ id: nxt, path: [...cur.path, nxt] });
      }
    }
  }
  return [];
}

function bfsDistance(fromId: string, toId: string): number {
  if (fromId === toId) return 0;
  const p = bfsPath(fromId, toId);
  return p.length > 0 ? p.length : 99;
}

export interface AiTurnHooks {
  onIncomingSpellToHuman?: (spellId: string, caster: PlayerState, human: PlayerState, resume: () => void) => void;
  onAiTurnStart?: (ai: PlayerState) => void;
  onAiDiceRolled?: (ai: PlayerState, dice: number[], total: number, usedDouble: boolean) => void;
  onAiStep?: (ai: PlayerState, nodeId: string, stepsLeft: number) => void;
  onAiActionSummary?: (ai: PlayerState, text: string) => void;
  getStepDelayMs?: () => number;
  onAiDone?: () => void;
}

export function runAiTurn(state: GameState, hooks: AiTurnHooks): void {
  const ai = getCurrentPlayer(state);
  if (!ai || ai.isHuman || state.winner) return;
  if (!NODE_MAP[ai.nodeId]) ai.nodeId = 'port_dawn';
  if (!ai.lastChurchId || !NODE_MAP[ai.lastChurchId]) ai.lastChurchId = 'ch_dawn';

  hooks.onAiTurnStart?.(ai);
  const startDelay = Math.max(200, (hooks.getStepDelayMs?.() ?? 340) * 1.15);

  window.setTimeout(() => {
    try {
    if (state.winner) {
      hooks.onAiDone?.();
      return;
    }

    // If AI is recovering at Church (Defeated 1–4 turn cooldown), decrement and skip turn!
    if ((ai.defeatedCooldown ?? 0) > 0) {
      ai.defeatedCooldown = Math.max(0, (ai.defeatedCooldown ?? 1) - 1);
      let msg = '';
      if (ai.defeatedCooldown <= 0) {
        ai.hp = ai.maxHp;
        logEvent(state, `⛪ ${ai.name} ฟื้นตัวเต็มที่และออกจากโบสถ์พร้อมลุยต่อแล้ว!`, 'info');
        msg = `⛪ ${ai.name} ฟื้นตัวเต็มที่แล้ว!`;
      } else {
        logEvent(state, `🏳️ ${ai.name} กำลังพักฟื้นที่โบสถ์ (เหลืออีก ${ai.defeatedCooldown} เทิร์น)`, 'info');
        msg = `🏳️ ${ai.name} พักฟื้นที่โบสถ์ (${ai.defeatedCooldown} เทิร์น)`;
      }
      hooks.onAiActionSummary?.(ai, msg);
      window.setTimeout(() => hooks.onAiDone?.(), Math.max(300, (hooks.getStepDelayMs?.() ?? 340) * 1.2));
      return;
    }

    // If AI was paused mid-battle (3-turn cap), resume fighting their engaged monster instead of rolling dice!
    if (ai.engagedBattle) {
      const eb = ai.engagedBattle;
      const dmg = 24 + Math.floor(Math.random() * 24);
      const taken = 8 + Math.floor(Math.random() * 13);
      eb.monsterHp = Math.max(0, eb.monsterHp - dmg);
      ai.hp = Math.max(0, ai.hp - taken);
      eb.roundsElapsed += 1;

      let summary = '';
      if (eb.monsterHp <= 0) {
        ai.stats.monstersKilled += 1;
        ai.stats.battlesWon += 1;
        ai.gold += eb.monsterGold;
        ai.hp = Math.max(15, ai.hp);
        const fGain = eb.monsterTier === 1 ? 2 : eb.monsterTier === 2 ? 5 : 8;
        awardFame(state, ai, fGain, `ปราบ ${eb.monsterName}`);
        ai.engagedBattle = null;
        if (state.activeServerEvent?.id === 'eclipse') {
          state.activeServerEvent.huntPoints[ai.id] = (state.activeServerEvent.huntPoints[ai.id] || 0) + 1;
        }
        logEvent(state, `⚔️ ${ai.name} สู้ต่อจนปราบ ${eb.monsterIcon} ${eb.monsterName} สำเร็จ! (+${eb.monsterGold} G)`, 'info');
        summary = `⚔️ ${ai.name} ปราบ ${eb.monsterName} สำเร็จ! (+${eb.monsterGold} G)`;
      } else if (ai.hp <= 0) {
        ai.gold = Math.round(ai.gold * 0.85);
        const cd = sendPlayerToChurch(state, ai, `พ่ายแพ้ให้ ${eb.monsterName}`);
        summary = `🏳️ ${ai.name} พ่ายแพ้! ไปพักฟื้นที่โบสถ์ (${cd} เทิร์น)`;
      } else {
        logEvent(
          state,
          `⏳ ${ai.name} สู้ต่อกับ ${eb.monsterIcon} ${eb.monsterName} ครบ 3 เทิร์น — พักศึกชั่วคราว (HP มอนเหลือ ${eb.monsterHp}/${eb.monsterMaxHp})`,
          'warn'
        );
        summary = `⏳ ${ai.name} พักศึกกับ ${eb.monsterName} (${eb.monsterHp}/${eb.monsterMaxHp} HP)`;
      }
      hooks.onAiActionSummary?.(ai, summary);
      window.setTimeout(() => hooks.onAiDone?.(), Math.max(360, (hooks.getStepDelayMs?.() ?? 340) * 1.4));
      return;
    }
    const disruptChance = state.aiDifficulty === 'easy' ? 0.12 : state.aiDifficulty === 'hard' ? 0.65 : 0.35;
    const disruptIdx = ai.spellPocket.findIndex((id) => ['S05', 'S07', 'S10', 'S11'].includes(id));
    if (disruptIdx !== -1 && Math.random() < disruptChance) {
      const spellId = ai.spellPocket[disruptIdx];
      const others = state.players.filter((p) => p.id !== ai.id);
      others.sort((a, b) => countSpecialCards(b) - countSpecialCards(a) || b.gold - a.gold);
      const target = others[0];

      ai.spellPocket.splice(disruptIdx, 1);
      state.spellUsedThisTurn = true;
      state.diceCardUsedThisTurn = true;

      if (target.isHuman && hooks.onIncomingSpellToHuman) {
        const hasWall = target.spellPocket.includes('S06');
        const hasMirror = target.spellPocket.includes('S09');
        const hasRuler = playerHasEquippedPassive(target, 'L04') && target.buffs.rulerCd === 0;
        if (hasWall || hasMirror || hasRuler) {
          hooks.onIncomingSpellToHuman(spellId, ai, target, () => continueAiMove(state, ai, hooks));
          return;
        }
      } else if (!target.isHuman) {
        const wallIdx = target.spellPocket.indexOf('S06');
        if (wallIdx !== -1) {
          target.spellPocket.splice(wallIdx, 1);
          logEvent(state, `🛡️ ${target.name} ใช้ [Defensive Wall] กันเวท [${getCard(spellId).name}] ของ ${ai.name}!`, 'info');
          continueAiMove(state, ai, hooks);
          return;
        }
      }
      applyDisruptSpellEffect(state, spellId, ai, target);
    }

    continueAiMove(state, ai, hooks);
    } catch (err) {
      console.error('[AI Turn Recovery]', err);
      hooks.onAiDone?.();
    }
  }, startDelay);
}

function continueAiMove(state: GameState, ai: PlayerState, hooks: AiTurnHooks): void {
  if (state.winner) {
    hooks.onAiDone?.();
    return;
  }

  let rollRes: { dice: number[]; total: number };
  let usedDouble = false;
  const dblIdx = !state.diceCardUsedThisTurn ? ai.dicePocket.indexOf('D07') : -1;
  if (dblIdx !== -1 && Math.random() < 0.35) {
    ai.dicePocket.splice(dblIdx, 1);
    state.diceCardUsedThisTurn = true;
    state.spellUsedThisTurn = true;
    usedDouble = true;
    rollRes = rollDiceForPlayer(state, ai, { doubleDice: true });
    logEvent(state, `🎲 ${ai.name} ใช้การ์ด [Double Dice] ทอยได้ ${rollRes.total} ก้าว!`, 'info');
  } else {
    rollRes = rollDiceForPlayer(state, ai);
    logEvent(state, `🎲 ${ai.name} ทอยลูกเต๋าได้ ${rollRes.total} ก้าว`, 'info');
  }
  hooks.onAiDiceRolled?.(ai, rollRes.dice, rollRes.total, usedDouble);

  const candidates = state.reachableNodes;
  let goalNodeId = 'aetherion';
  const dk = state.demonKing;
  const activeDiff = state.aiDifficulty ?? 'normal';
  const diffMult = activeDiff === 'hard' ? 1.25 : activeDiff === 'easy' ? 0.8 : 1.0;

  if (dk?.revealedTrueForm) {
    // DEMON KING PHASE: Heal at nearest church if low HP, otherwise march straight to Obsidian Peak!
    if (ai.hp < Math.round(ai.maxHp * 0.52) && ai.gold >= 50) {
      const churches = Object.values(NODE_MAP).filter((n) => n.kind === 'church');
      churches.sort((a, b) => bfsDistance(ai.nodeId, a.id) - bfsDistance(ai.nodeId, b.id));
      goalNodeId = churches[0]?.id ?? 'obsidian';
    } else {
      goalNodeId = 'obsidian';
    }
  } else if (countSpecialCards(ai) >= state.winTarget) {
    goalNodeId = 'aetherion';
  } else if (state.activeServerEvent && (state.activeServerEvent.id === 'world_boss' || state.activeServerEvent.id === 'meteor_rush')) {
    goalNodeId = state.activeServerEvent.locationNode;
  } else {
    // Smart goal selection based on Royal Seals & Quests!
    const unvisitedCities = CITIES.filter((c) => !ai.visitedCities.includes(c.id));
    const qCity = CITIES.find((c) => c.quest && !ai.completedQuests.includes(c.quest.id) && state.cardRemaining[c.quest.rewardCardId] > 0);
    const hasCitySeal = dk?.seals.some((s) => s.kind === 'cities' && ai.visitedCities.length < s.target);
    const hasGoldSeal = dk?.seals.some((s) => s.kind === 'gold' && ai.gold < s.target);

    if (ai.hp < Math.round(ai.maxHp * 0.45) && ai.gold >= 50) {
      const churches = Object.values(NODE_MAP).filter((n) => n.kind === 'church');
      churches.sort((a, b) => bfsDistance(ai.nodeId, a.id) - bfsDistance(ai.nodeId, b.id));
      goalNodeId = churches[0]?.id ?? 'port_dawn';
    } else if (hasCitySeal && unvisitedCities.length > 0) {
      unvisitedCities.sort((a, b) => bfsDistance(ai.nodeId, a.id) - bfsDistance(ai.nodeId, b.id));
      goalNodeId = unvisitedCities[0].id;
    } else if (hasGoldSeal && ai.archetype === 'TYCOON') {
      goalNodeId = state.activeMiniEventCity || 'mirage';
    } else if (qCity) {
      goalNodeId = qCity.id;
    } else if (unvisitedCities.length > 0) {
      unvisitedCities.sort((a, b) => bfsDistance(ai.nodeId, a.id) - bfsDistance(ai.nodeId, b.id));
      goalNodeId = unvisitedCities[0].id;
    } else {
      goalNodeId = state.activeMiniEventCity || 'aetherion';
    }
  }

  let bestNode = candidates[0] ?? ai.nodeId;
  let bestScore = -999;
  for (const cid of candidates) {
    const node = NODE_MAP[cid];
    if (!node) continue;
    let score = -bfsDistance(cid, goalNodeId) * (18 * diffMult);
    if (cid === goalNodeId) score += dk?.revealedTrueForm && cid === 'obsidian' ? 220 : 85;
    if (node.kind === 'city' && !ai.visitedCities.includes(node.id)) score += 55;
    if (node.kind === 'city' && ai.gold >= 180) score += 22;
    if (node.kind === 'church' && (ai.hp < ai.maxHp * 0.6 || (ai.gold >= 150 && (ai.churchHpUpgrades ?? 0) < 5))) score += 28;
    if (node.kind === 'treasure') score += 24;
    if (node.kind === 'mystery') score += 28; // Earns Fame & Seal clues!
    if (node.kind === 'monster' && ai.hp >= 60) score += ai.archetype === 'HUNTER' ? 30 : 14;
    // Slight penalty for sitting on same spot or bouncing on random road
    if (cid === ai.nodeId) score -= 35;
    score += Math.random() * (activeDiff === 'hard' ? 4 : activeDiff === 'easy' ? 18 : 9);
    if (score > bestScore) {
      bestScore = score;
      bestNode = cid;
    }
  }

  // Dokapon-style visible step-by-step path walking for AI!
  const stepPath = bfsPath(ai.nodeId, bestNode);
  const stepDelay = hooks.getStepDelayMs?.() ?? 320;
  const rollPause = Math.max(280, stepDelay * 1.45);

  const walkStep = (idx: number) => {
    if (state.winner) {
      hooks.onAiDone?.();
      return;
    }

    // If AI is recovering at Church (Defeated 1–4 turn cooldown), decrement and skip turn!
    if ((ai.defeatedCooldown ?? 0) > 0) {
      ai.defeatedCooldown = Math.max(0, (ai.defeatedCooldown ?? 1) - 1);
      let msg = '';
      if (ai.defeatedCooldown <= 0) {
        ai.hp = ai.maxHp;
        logEvent(state, `⛪ ${ai.name} ฟื้นตัวเต็มที่และออกจากโบสถ์พร้อมลุยต่อแล้ว!`, 'info');
        msg = `⛪ ${ai.name} ฟื้นตัวเต็มที่แล้ว!`;
      } else {
        logEvent(state, `🏳️ ${ai.name} กำลังพักฟื้นที่โบสถ์ (เหลืออีก ${ai.defeatedCooldown} เทิร์น)`, 'info');
        msg = `🏳️ ${ai.name} พักฟื้นที่โบสถ์ (${ai.defeatedCooldown} เทิร์น)`;
      }
      hooks.onAiActionSummary?.(ai, msg);
      window.setTimeout(() => hooks.onAiDone?.(), Math.max(300, (hooks.getStepDelayMs?.() ?? 340) * 1.2));
      return;
    }
    if (idx < stepPath.length) {
      const nextNodeId = stepPath[idx];
      ai.nodeId = nextNodeId;
      state.stepsLeft = Math.max(0, stepPath.length - 1 - idx);
      hooks.onAiStep?.(ai, nextNodeId, state.stepsLeft);
      window.setTimeout(() => walkStep(idx + 1), stepDelay);
      return;
    }
    finishAiArrival(state, ai, bestNode, hooks);
  };

  window.setTimeout(() => walkStep(0), rollPause);
}

function finishAiArrival(state: GameState, ai: PlayerState, bestNode: string, hooks: AiTurnHooks): void {
  try {
  const safeNodeId = NODE_MAP[bestNode] ? bestNode : (NODE_MAP[ai.nodeId] ? ai.nodeId : 'port_dawn');
  movePlayerToNode(state, ai, safeNodeId);
  if (state.winner) {
    hooks.onAiDone?.();
    return;
  }

  let actionSummary = '';
  const node = NODE_MAP[safeNodeId];
  if (!node) {
    hooks.onAiDone?.();
    return;
  }
  if (node.kind === 'city') {
    if (ai.hp < ai.maxHp * 0.65 && ai.gold >= 50) {
      ai.gold -= 50;
      ai.hp = ai.maxHp;
    }
    const hadQuestCompleted = ai.completedQuests.length;
    acceptQuest(state, ai, node.id);
    if (isQuestReady(state, ai, node)) claimQuest(state, ai, node.id);
    if (ai.completedQuests.length > hadQuestCompleted) {
      awardFame(state, ai, 80, `สำเร็จเควสเมือง ${node.name}`);
    }

    // DEMON KING ASSAULT: If true form revealed & AI arrives at Obsidian Peak, attack Malakor!
    if (node.id === 'obsidian' && state.demonKing?.revealedTrueForm && state.demonKing.bossHp > 0 && ai.hp >= 40) {
      const dk = state.demonKing;
      const diffScale = state.aiDifficulty === 'hard' ? 1.25 : state.aiDifficulty === 'easy' ? 0.78 : 1.0;
      const dmg = Math.round((38 + ai.battleDeck.length * 1.4 + Math.random() * 28) * diffScale);
      const taken = Math.round((24 + Math.random() * 22) / (state.aiDifficulty === 'hard' ? 1.1 : 1.0));
      dk.bossHp = Math.max(0, dk.bossHp - dmg);
      dk.damageMap[ai.id] = (dk.damageMap[ai.id] || 0) + dmg;
      ai.hp = Math.max(0, ai.hp - taken);
      awardFame(state, ai, Math.min(45, Math.round(dmg * 0.45)), 'เข้าโจมตีราชาปีศาจ Malakor');
      logEvent(
        state,
        `🌋 ${ai.name} บุกวิหารจอมมาร (Obsidian Peak) โจมตี 👹 ราชาปีศาจ Malakor ทำดาเมจ ${dmg}! (HP บอสเหลือ ${dk.bossHp}/${dk.bossMaxHp})`,
        'event'
      );
      if (dk.bossHp <= 0) {
        state.winner = ai;
        logEvent(state, `🏆 [VICTORY] ${ai.name} เป็นผู้สังหารราชาปีศาจ Malakor และคว้าชัยชนะแห่งเกาะ Zenith!`, 'gold');
        actionSummary = `🏆 ${ai.name} สังหารราชาปีศาจ Malakor!`;
      } else if (ai.hp <= 0) {
        const cd = sendPlayerToChurch(state, ai, 'พ่ายแพ้ต่อราชาปีศาจ Malakor');
        actionSummary = `🏳️ ${ai.name} ทำดาเมจ ${dmg} ใส่ Malakor ก่อนพ่ายแพ้ (${cd}T)`;
      } else {
        actionSummary = `🌋 ${ai.name} โจมตีราชาปีศาจ ${dmg} DMG! (เหลือ ${dk.bossHp}/${dk.bossMaxHp})`;
      }
      if (actionSummary) hooks.onAiActionSummary?.(ai, actionSummary);
      const endPause = Math.max(240, (hooks.getStepDelayMs?.() ?? 320) * 1.4);
      window.setTimeout(() => hooks.onAiDone?.(), endPause);
      return;
    }

    const shop = state.shops[node.id] || [];
    const order: Record<string, number> = { epic: 4, rare: 2, common: 1 };
    const wantKeys = Boolean(state.demonKing?.seals.some((s) => s.kind === 'value_key'));
    let bestSlot = -1;
    let bestVal = 0;
    shop.forEach((s, idx) => {
      if (s.sold) return;
      const c = getCard(s.cardId);
      const price = getBuyPrice(state, ai, node.id, c);
      let val = order[c.rarity] ?? 0;
      if (c.kind === 'value' && wantKeys) val += 3;
      if (ai.gold >= price && val >= bestVal) {
        bestVal = val;
        bestSlot = idx;
      }
    });
    if (bestSlot !== -1 && ai.gold >= 160) {
      buyShopSlot(state, ai, node.id, bestSlot);
      actionSummary = `🛒 ${ai.name} แวะซื้อการ์ดที่ ${node.name}`;
    } else {
      awardFame(state, ai, 8, `สำรวจเมือง ${node.name}`);
      actionSummary = `🏙️ ${ai.name} แวะพักที่ ${node.name}`;
    }
  } else if (node.kind === 'church') {
    ai.lastChurchId = node.id;
    const hpUpUsed = ai.churchHpUpgrades ?? 0;
    const hpUpCost = 150 * Math.pow(2, hpUpUsed);
    if (hpUpUsed < 5 && ai.gold >= hpUpCost + 50) {
      ai.gold -= hpUpCost;
      ai.churchHpUpgrades = hpUpUsed + 1;
      ai.maxHp += 10;
      ai.hp = Math.min(ai.maxHp, ai.hp + 10);
      awardFame(state, ai, 15, `อัปเกรด HP ถาวรที่ ${node.name}`);
      logEvent(state, `⛪ ${ai.name} บันทึกจุดเกิดและอัปเกรด +10 Max HP ถาวรที่ ${node.name}! (${ai.maxHp} Max HP)`, 'gold');
      actionSummary = `⛪ ${ai.name} อัปเกรด Max HP ที่ ${node.name}`;
    } else if (ai.hp < ai.maxHp && ai.gold >= 50) {
      ai.gold -= 50;
      ai.hp = ai.maxHp;
      logEvent(state, `⛪ ${ai.name} บันทึกจุดเกิดและสวดภาวนาฟื้นฟู HP เต็มที่ ${node.name}`, 'info');
      actionSummary = `⛪ ${ai.name} ฟื้นฟู HP ที่ ${node.name}`;
    } else {
      logEvent(state, `⛪ ${ai.name} บันทึกจุดเกิดใหม่ที่ ${node.name}`, 'info');
      actionSummary = `⛪ ${ai.name} เซฟจุดเกิดที่ ${node.name}`;
    }
  } else if (node.kind === 'road') {
    if (Math.random() < 0.35 && ai.hp >= 35) {
      const m = getMonsterForZone(node.zoneId, state.round, state.aiDifficulty ?? 'normal', state.gameMode ?? 'quick');
      const dmg = Math.max(12, Math.round(m.hp * (0.32 + Math.random() * 0.35)));
      const remHp = Math.max(0, m.hp - dmg);
      const taken = 8 + Math.floor(Math.random() * 14);
      ai.hp = Math.max(20, ai.hp - taken);
      if (remHp > 0 && Math.random() < 0.65) {
        ai.engagedBattle = {
          nodeId: node.id,
          monsterId: m.id,
          monsterName: m.name,
          monsterIcon: m.icon,
          monsterTier: m.tier,
          monsterHp: remHp,
          monsterMaxHp: m.hp,
          monsterGold: m.gold,
          monsterDeck: [...m.deck],
          maxCardsPerTurn: m.maxCardsPerTurn,
          roundsElapsed: 1,
        };
        logEvent(
          state,
          `⚔️ ${ai.name} ปะทะ ${m.icon} ${m.name} ที่ ${node.name}! ครบ 3 เทิร์นพักศึกชั่วคราว (HP มอนเหลือ ${remHp}/${m.hp})`,
          'warn'
        );
        actionSummary = `⚔️ ${ai.name} ติดพันศึกกับ ${m.name} (${remHp}/${m.hp} HP)`;
      } else {
        ai.stats.monstersKilled += 1;
        ai.stats.battlesWon += 1;
        ai.gold += m.gold;
        const fGain = m.tier === 1 ? 2 : m.tier === 2 ? 5 : 8;
        awardFame(state, ai, fGain, `ปราบ ${m.name}`);
        logEvent(state, `⚔️ ${ai.name} ปราบ ${m.icon} ${m.name} ที่ ${node.name}! (+${m.gold} G)`, 'info');
        actionSummary = `⚔️ ${ai.name} ปราบ ${m.name}! (+${m.gold} G)`;
      }
    } else {
      ai.gold += 15;
      actionSummary = `⛺ ${ai.name} หยุดพักบนเส้นทาง (+15 G)`;
    }
  } else if (node.kind === 'treasure') {
    const gold = 80 + Math.floor(Math.random() * 70);
    ai.gold += gold;
    logEvent(state, `💰 ${ai.name} เปิดหีบสมบัติได้ +${gold} G`, 'info');
    actionSummary = `💰 ${ai.name} เปิดหีบสมบัติได้ +${gold} G!`;
  } else if (node.kind === 'mystery') {
    const fGain = 22 + Math.floor(Math.random() * 18);
    ai.gold += 70;
    ai.hp = Math.min(ai.maxHp, ai.hp + 15);
    awardFame(state, ai, fGain, `สำรวจเหตุการณ์ปริศนาที่ ${node.name}`);
    logEvent(state, `❓ ${ai.name} สำรวจจุดปริศนาได้ +70 G, +${fGain} Fame และฟื้น HP`, 'info');
    actionSummary = `❓ ${ai.name} สำรวจจุดปริศนา (+70 G · +${fGain} Fame)`;
  } else if (node.kind === 'monster') {
    if (Math.random() < 0.68 + ai.hp / 220) {
      ai.stats.monstersKilled += 1;
      ai.stats.battlesWon += 1;
      ai.hp = Math.max(25, ai.hp - (12 + Math.floor(Math.random() * 14)));
      ai.gold += 110;
      const mFame = 3 + Math.floor(Math.random() * 6);
      awardFame(state, ai, mFame, 'ปราบมอนสเตอร์ป่า');
      if (state.activeServerEvent?.id === 'eclipse') {
        state.activeServerEvent.huntPoints[ai.id] = (state.activeServerEvent.huntPoints[ai.id] || 0) + 1;
      }
      logEvent(state, `⚔️ ${ai.name} ปราบมอนสเตอร์ป่าสำเร็จ! ได้ +110 G · +${mFame} Fame`, 'info');
      actionSummary = `⚔️ ${ai.name} ปราบมอนสเตอร์สำเร็จ! (+110 G)`;
    } else {
      ai.gold = Math.round(ai.gold * 0.85);
      const cd = sendPlayerToChurch(state, ai, 'พ่ายแพ้มอนสเตอร์ป่า');
      actionSummary = `🏳️ ${ai.name} พ่ายแพ้! พักฟื้นที่โบสถ์ (${cd} เทิร์น)`;
    }
  } else if (node.kind === 'event' && state.activeServerEvent?.id === 'world_boss') {
    const ev = state.activeServerEvent;
    const dmg = 35 + Math.floor(Math.random() * 40);
    ev.bossHp = Math.max(0, ev.bossHp - dmg);
    ev.damageMap[ai.id] = (ev.damageMap[ai.id] || 0) + dmg;
    ai.hp = Math.max(20, ai.hp - 25);
    logEvent(state, `🐉 ${ai.name} โจมตี World Boss ทำดาเมจ ${dmg} (HP บอสเหลือ ${ev.bossHp})`, 'event');
    actionSummary = `🐉 ${ai.name} โจมตีบอส ${dmg} DMG!`;
    if (ev.bossHp <= 0) resolveServerEventEnd(state);
  }

  if (state.activeServerEvent?.id === 'meteor_rush' && bestNode === state.activeServerEvent.locationNode) {
    const ev = state.activeServerEvent;
    if (Math.random() < 0.7 && grantCardToPlayer(state, ai, ev.activeRewardCardId, true)) {
      logEvent(state, `☄️ ${ai.name} ชนะผู้พิทักษ์ดาวตกและคว้า Legend [${getCard(ev.activeRewardCardId).name}]!`, 'gold');
      actionSummary = `☄️ ${ai.name} คว้า Legend [${getCard(ev.activeRewardCardId).name}]!`;
      state.activeServerEvent = null;
      checkCollectorVictory(state, ai);
    }
  }

  if (actionSummary) hooks.onAiActionSummary?.(ai, actionSummary);
  const endPause = Math.max(240, (hooks.getStepDelayMs?.() ?? 320) * 1.4);
  window.setTimeout(() => hooks.onAiDone?.(), endPause);
  } catch (err) {
    console.error('[AI Arrival Recovery]', err);
    hooks.onAiDone?.();
  }
}
