import { getCard } from '../data/cards';
import { getHeroByAvatarOrId } from '../data/characters';
import { evaluateDemonSeals, revealNextDemonSeal } from '../data/demonKing';
import { discoverCityQuest, evaluateQuestSteps, getCityQuest, getSecretQuestById } from '../data/quests';
import { NODE_MAP, SERVER_EVENTS, WORLD_BOSS, ZONE_MAP } from '../data/world';
import { ActiveServerEvent, BoardNode, GameState, PlayerState } from '../types/game';
import {
  awardFame,
  countSpecialCards,
  getBuyPrice,
  getCurrentPlayer,
  getPlayerScore,
  grantCardToPlayer,
  logEvent,
  playerHasCard,
  playerHasEquippedPassive,
  refreshAllShops,
  removeCardFromPlayer,
} from './gameState';

export function getReachableNodes(startNodeId: string, steps: number): string[] {
  const reachable = new Set<string>();
  const queue: { id: string; dist: number; prev: string | null }[] = [{ id: startNodeId, dist: 0, prev: null }];
  const visited = new Set([startNodeId + ':0']);

  while (queue.length > 0) {
    const cur = queue.shift()!;
    if (cur.dist === steps) {
      if (cur.id !== startNodeId) reachable.add(cur.id);
      continue;
    }
    const node = NODE_MAP[cur.id];
    for (const nextId of node.neighbors) {
      if (nextId === cur.prev && node.neighbors.length > 1) continue;
      const nextDist = cur.dist + 1;
      const nextNode = NODE_MAP[nextId];
      if (nextNode.kind === 'city' && nextId !== startNodeId) reachable.add(nextId);
      const key = nextId + ':' + nextDist;
      if (!visited.has(key)) {
        visited.add(key);
        queue.push({ id: nextId, dist: nextDist, prev: cur.id });
      }
    }
  }
  if (reachable.size === 0) NODE_MAP[startNodeId].neighbors.forEach((n) => reachable.add(n));
  return Array.from(reachable);
}

export function getValidNextSteps(currentNodeId: string, prevNodeId: string | null): string[] {
  const node = NODE_MAP[currentNodeId];
  if (!node) return [];
  const filtered = node.neighbors.filter((id) => id !== prevNodeId);
  return filtered.length > 0 ? filtered : node.neighbors.slice();
}

export interface ReachablePathInfo {
  nodeId: string;
  dist: number;
  /** Sequence of step nodeIds to click/pass to stepPlayerOneTile */
  stepClicks: string[];
}

/**
 * Computes every node reachable within 1..maxSteps (supporting voluntary mid-walk stops
 * and automatic border-gate zone crossing matching stepPlayerOneTile).
 */
export function getReachablePaths(
  startNodeId: string,
  maxSteps: number,
  initialPrevNodeId: string | null = null
): Record<string, ReachablePathInfo> {
  const best: Record<string, ReachablePathInfo> = {};
  if (maxSteps <= 0 || !NODE_MAP[startNodeId]) return best;

  const queue: { curId: string; prevId: string | null; dist: number; stepClicks: string[] }[] = [
    { curId: startNodeId, prevId: initialPrevNodeId, dist: 0, stepClicks: [] },
  ];
  const visitedState = new Set<string>([`${startNodeId}|${initialPrevNodeId ?? ''}`]);

  while (queue.length > 0) {
    const item = queue.shift()!;
    if (item.dist >= maxSteps) continue;

    const nextOptions = getValidNextSteps(item.curId, item.prevId);
    for (const clickId of nextOptions) {
      let landedId = clickId;
      let nextPrev = item.curId;
      const clickedNode = NODE_MAP[clickId];
      if (!clickedNode) continue;

      // Mirror stepPlayerOneTile auto-cross Border Gate logic
      if (clickedNode.kind === 'border') {
        const crossNeighbor = clickedNode.neighbors.find(
          (nid) => NODE_MAP[nid]?.zoneId !== clickedNode.zoneId && nid !== item.curId
        );
        if (crossNeighbor) {
          nextPrev = clickId;
          landedId = crossNeighbor;
        }
      }

      const nextDist = item.dist + 1;
      const nextClicks = [...item.stepClicks, clickId];

      if (landedId !== startNodeId && (!best[landedId] || nextDist < best[landedId].dist)) {
        best[landedId] = { nodeId: landedId, dist: nextDist, stepClicks: nextClicks };
      }

      const stateKey = `${landedId}|${nextPrev}`;
      if (nextDist < maxSteps && !visitedState.has(stateKey)) {
        visitedState.add(stateKey);
        queue.push({ curId: landedId, prevId: nextPrev, dist: nextDist, stepClicks: nextClicks });
      }
    }
  }

  return best;
}

export function rollDiceForPlayer(
  state: GameState,
  player: PlayerState,
  opts: { steps?: number; doubleDice?: boolean } = {}
): { total: number; dice: number[] } {
  let dice: number[] = [];
  let roll = 0;

  if (opts.doubleDice) {
    const d1 = Math.floor(Math.random() * 6) + 1;
    const d2 = Math.floor(Math.random() * 6) + 1;
    dice = [d1, d2];
    roll = d1 + d2;
  } else if (typeof opts.steps === 'number') {
    dice = [opts.steps];
    roll = opts.steps;
  } else {
    let d1 = Math.floor(Math.random() * 6) + 1;
    if (playerHasEquippedPassive(player, 'U01')) d1 = Math.max(3, d1);
    dice = [d1];
    roll = d1;
  }

  if (player.buffs.diceBonus > 0) {
    roll += player.buffs.diceBonus;
    player.buffs.diceBonus = 0;
  }
  const hero = getHeroByAvatarOrId(player.avatar);
  if (hero.id === 'kael' && NODE_MAP[player.nodeId]?.kind === 'city') {
    roll += 1;
  }
  if (player.buffs.bound) {
    roll = Math.min(2, roll);
    player.buffs.bound = false;
    logEvent(state, `⛓️ ${player.name} ติดโซ่ล็อกขา เดินได้สูงสุด ${roll} ก้าว!`, 'warn');
  }

  state.lastDiceRoll = roll;
  state.lastDiceValues = dice;
  state.stepsLeft = roll;
  state.prevStepNodeId = null;
  state.validNextSteps = getValidNextSteps(player.nodeId, null);
  state.reachableNodes = getReachableNodes(player.nodeId, roll);
  return { total: roll, dice };
}

export function stepPlayerOneTile(state: GameState, player: PlayerState, nextNodeId: string): boolean {
  if (state.stepsLeft <= 0 || !state.validNextSteps.includes(nextNodeId)) return false;

  const prevId = player.nodeId;
  state.prevStepNodeId = prevId;
  player.nodeId = nextNodeId;
  state.stepsLeft -= 1;

  let node = NODE_MAP[nextNodeId];

  // Auto-cross Border Gate directly into the destination Zone map!
  if (node.kind === 'border') {
    const crossNeighbor = node.neighbors.find((nid) => NODE_MAP[nid]?.zoneId !== node.zoneId && nid !== prevId);
    if (crossNeighbor) {
      state.prevStepNodeId = nextNodeId;
      player.nodeId = crossNeighbor;
      node = NODE_MAP[crossNeighbor];
      const destZone = ZONE_MAP[node.zoneId];
      logEvent(state, `🚪 ${player.avatar} ${player.name} ข้ามประตูชายแดนเข้าสู่เขต ${destZone?.icon ?? ''} ${destZone?.name ?? node.zoneId}!`, 'info');
    }
  }

  if (!player.visitedZones) player.visitedZones = ['z_dawn'];
  if (!player.visitedZones.includes(node.zoneId)) player.visitedZones.push(node.zoneId);

  if (node.kind === 'city') {
    player.lastCityId = node.id;
    if (!player.visitedCities.includes(node.id)) player.visitedCities.push(node.id);
    if (player.questBaselines) {
      Object.values(player.questBaselines).forEach((b) => {
        if (!b.visitedCitiesSince.includes(node.id)) b.visitedCitiesSince.push(node.id);
      });
    }
  }

  state.validNextSteps = state.stepsLeft > 0 ? getValidNextSteps(player.nodeId, state.prevStepNodeId) : [];
  return true;
}

export function undoPlayerStep(
  state: GameState,
  player: PlayerState,
  prevNodeId: string,
  prevStepNodeId: string | null
): void {
  player.nodeId = prevNodeId;
  state.stepsLeft += 1;
  state.prevStepNodeId = prevStepNodeId;
  state.validNextSteps = getValidNextSteps(prevNodeId, prevStepNodeId);
}

export function movePlayerToNode(state: GameState, player: PlayerState, targetNodeId: string): void {
  player.nodeId = targetNodeId;
  const node = NODE_MAP[targetNodeId];
  if (!player.visitedZones) player.visitedZones = ['z_dawn'];
  if (node && !player.visitedZones.includes(node.zoneId)) player.visitedZones.push(node.zoneId);
  if (node.kind === 'city') {
    player.lastCityId = targetNodeId;
    if (player.questBaselines) {
      Object.values(player.questBaselines).forEach((b) => {
        if (!b.visitedCitiesSince.includes(targetNodeId)) b.visitedCitiesSince.push(targetNodeId);
      });
    }
    const isNewCity = !player.visitedCities.includes(targetNodeId);
    if (isNewCity) {
      player.visitedCities.push(targetNodeId);
      // Exploring new cities uncovers hidden Royal Quest / Demon King Seals!
      const revealChance = player.isHuman ? (targetNodeId === 'aetherion' ? 1 : 0.65) : 0.25;
      if (state.demonKing && Math.random() < revealChance) {
        const revealed = revealNextDemonSeal(state, player, `สำรวจเมือง ${node.name}`);
        if (revealed) {
          logEvent(state, `🔍 [เบาะแสราชบัลลังก์!] ${player.name} สำรวจ ${node.name} — เปิดเผยผนึก [${revealed.title}]: ${revealed.desc}`, 'gold');
        }
      }
    }
    if (state.activeMiniEventCity === targetNodeId) {
      if (targetNodeId === 'aetherion') {
        player.gold += 120;
        logEvent(state, `🏛️ [Royal Tax Refund] ${player.name} รับโบนัส +120 G ที่เมืองหลวง!`, 'gold');
      } else if (targetNodeId === 'lunaris') {
        player.hp = player.maxHp;
        logEvent(state, `🌙 [Starlight Blessing] ${player.name} ฟื้นฟู HP เต็มฟรีที่ Lunaris!`, 'info');
      }
    }
  }
  logEvent(state, `${player.avatar} ${player.name} มาถึง ${node.icon} ${node.name}`, 'info');
  checkCollectorVictory(state, player);
}

export function checkCollectorVictory(state: GameState, player: PlayerState): boolean {
  if (state.winner) return true;
  if (!state.demonKing) return false;
  // Victory is now exclusively earned by slaying the Demon King in Aetherion Capital!
  if (state.demonKing.bossHp <= 0) {
    state.winner = player;
    state.phase = 'GAME_OVER';
    state.winReason = `👑👹 ${player.name} เปิดโปงพระราชาตัวปลอมและโค่นล้ม [ราชาปีศาจ Malakor] สำเร็จ ขึ้นครองบัลลังก์แห่ง ZENITH!`;
    logEvent(state, state.winReason, 'gold');
    return true;
  }
  const ev = evaluateDemonSeals(player, getPlayerScore(player), countSpecialCards(player), state.demonKing);
  if (player.isHuman && ev.allDone && player.nodeId === 'aetherion' && !state.demonKing.revealedTrueForm) {
    logEvent(state, `👑 เงื่อนไขราชบัลลังก์ครบทั้ง ${state.demonKing.seals.length} ผนึกแล้ว! กด [👑 เข้าเฝ้าพระราชา] ที่ Aetherion Capital เพื่อเผชิญหน้ากับความจริง!`, 'event');
  }
  return false;
}

export function isQuestReady(state: GameState, player: PlayerState, city: BoardNode): boolean {
  const q = getCityQuest(state, city.id);
  if (!q) return false;
  if (player.completedQuests.includes(q.id)) return false;
  if (state.cardRemaining[q.rewardCardId] <= 0) return false;
  if (!player.activeQuests.includes(q.id)) return false;

  return evaluateQuestSteps(player, q).allDone;
}

function recordQuestBaseline(player: PlayerState, questId: string): void {
  if (!player.questBaselines) player.questBaselines = {};
  const rarePlusCount = player.collection.filter((id) => {
    const r = getCard(id)?.rarity;
    return r === 'rare' || r === 'epic' || r === 'unique' || r === 'legend';
  }).length;
  player.questBaselines[questId] = {
    monstersKilled: player.stats.monstersKilled,
    battlesWon: player.stats.battlesWon,
    pvpWon: player.stats.pvpWon,
    visitedCitiesSince: [],
    collectionCount: player.collection.length,
    rarePlusCount,
  };
}

export function acceptQuest(state: GameState, player: PlayerState, cityId: string): boolean {
  const city = NODE_MAP[cityId];
  const q = getCityQuest(state, cityId);
  if (!city || !q) return false;
  // Separate slots: Max 1 active City Quest (Secret Quests have their own 1 slot!)
  const activeCityCount = player.activeQuests.filter((id) => !getSecretQuestById(id)).length;
  if (activeCityCount >= 1) return false;
  if (player.activeQuests.includes(q.id) || player.completedQuests.includes(q.id)) return false;
  if (state.cardRemaining[q.rewardCardId] <= 0) return false;
  if (player.isHuman) discoverCityQuest(state, cityId);
  player.activeQuests.push(q.id);
  recordQuestBaseline(player, q.id);
  logEvent(state, `📜 ${player.name} รับเควสเมือง [${q.title}] ที่ ${city.name} (เริ่มนับความคืบหน้าใหม่จาก 0)`, 'info');
  return true;
}

export function isProtectedPassiveCard(cardId: string): boolean {
  const c = getCard(cardId);
  return !!c?.passiveBoard;
}

export function acceptSecretQuest(state: GameState, player: PlayerState, secretQuestId: string): boolean {
  const q = getSecretQuestById(secretQuestId);
  if (!q) return false;
  // Separate slots: Max 1 active Secret Quest (independent from City Quest!)
  const activeSecretCount = player.activeQuests.filter((id) => !!getSecretQuestById(id)).length;
  if (activeSecretCount >= 1) return false;
  if (player.activeQuests.includes(q.id) || player.completedQuests.includes(q.id)) return false;
  player.activeQuests.push(q.id);
  recordQuestBaseline(player, q.id);
  logEvent(state, `✨ ${player.name} รับเควสลับ [${q.title}] จาก ${q.npcIcon} ${q.npcName}! (เริ่มนับความคืบหน้าใหม่จาก 0)`, 'gold');
  return true;
}

export function claimSecretQuest(state: GameState, player: PlayerState, secretQuestId: string): boolean {
  const q = getSecretQuestById(secretQuestId);
  if (!q || !player.activeQuests.includes(q.id) || player.completedQuests.includes(q.id)) return false;
  if (!evaluateQuestSteps(player, q).allDone) return false;
  if (q.steps) {
    q.steps.forEach((s) => {
      if (s.kind === 'pay_gold') player.gold = Math.max(0, player.gold - s.target);
    });
  }
  if (q.rewardGold) player.gold += q.rewardGold;
  player.completedQuests.push(q.id);
  player.activeQuests = player.activeQuests.filter((id) => id !== q.id);
  if (player.questBaselines) delete player.questBaselines[q.id];
  const granted = grantCardToPlayer(state, player, q.rewardCardId, false);
  if (granted) {
    const c = getCard(q.rewardCardId);
    awardFame(state, player, 150, `สำเร็จเควสลับ ${q.title}`);
    logEvent(state, `🌟 ${player.name} สำเร็จเควสลับ [${q.title}] ได้รับ ${c.rarity.toUpperCase()} [${c.name}]!`, 'gold');
    const revealed = revealNextDemonSeal(state, player, `สำเร็จเควสลับ ${q.title}`);
    if (revealed) logEvent(state, `🔍 [เบาะแสราชบัลลังก์!] ${player.name} ปลดล็อกผนึกลับ [${revealed.title}]: ${revealed.desc}`, 'gold');
    checkCollectorVictory(state, player);
  }
  return granted;
}

export function claimQuest(state: GameState, player: PlayerState, cityId: string): boolean {
  const city = NODE_MAP[cityId];
  const q = getCityQuest(state, cityId);
  if (!city || !q || !isQuestReady(state, player, city)) return false;
  // Deduct any pay_gold step requirements
  if (q.steps) {
    q.steps.forEach((s) => {
      if (s.kind === 'pay_gold') player.gold = Math.max(0, player.gold - s.target);
    });
  } else if (q.type === 'pay_gold' && q.target) {
    player.gold = Math.max(0, player.gold - q.target);
  }
  if (q.rewardGold) player.gold += q.rewardGold;
  player.completedQuests.push(q.id);
  player.activeQuests = player.activeQuests.filter((id) => id !== q.id);
  if (player.questBaselines) delete player.questBaselines[q.id];

  const granted = grantCardToPlayer(state, player, q.rewardCardId, true);
  if (granted) {
    awardFame(state, player, 120, `สำเร็จเควสเมือง ${q.title}`);
    logEvent(state, `🟡 ${player.name} สำเร็จเควส [${q.title}] ได้รับ Unique Card [${getCard(q.rewardCardId).name}]!`, 'gold');
    const revealed = revealNextDemonSeal(state, player, `สำเร็จเควสเมือง ${q.title}`);
    if (revealed) logEvent(state, `🔍 [เบาะแสราชบัลลังก์!] ${player.name} ปลดล็อกผนึกลับ [${revealed.title}]: ${revealed.desc}`, 'gold');
    checkCollectorVictory(state, player);
  }
  return granted;
}

export function buyShopSlot(state: GameState, player: PlayerState, cityId: string, slotIndex: number): boolean {
  const shop = state.shops[cityId];
  if (!shop?.[slotIndex] || shop[slotIndex].sold) return false;
  const slot = shop[slotIndex];
  const card = getCard(slot.cardId);
  const price = getBuyPrice(state, player, cityId, card);
  if (player.gold < price) return false;
  if (state.cardRemaining[card.id] <= 0) {
    slot.sold = true;
    return false;
  }

  player.gold -= price;
  grantCardToPlayer(state, player, card.id, true);
  slot.sold = true;
  logEvent(state, `🛒 ${player.name} ซื้อการ์ด [${card.name}] ราคา ${price} G`, 'info');
  return true;
}

export function triggerServerEvent(state: GameState): ActiveServerEvent | null {
  let chosen: (typeof SERVER_EVENTS)[number] & { activeRewardCardId: string } | null = null;
  for (let i = 0; i < SERVER_EVENTS.length; i++) {
    const ev = SERVER_EVENTS[(state.eventHistoryIndex + i) % SERVER_EVENTS.length];
    let rewardId = ev.rewardCardId;
    if (state.cardRemaining[rewardId] <= 0 && ev.altRewardCardId && state.cardRemaining[ev.altRewardCardId] > 0) {
      rewardId = ev.altRewardCardId;
    }
    if (state.cardRemaining[rewardId] > 0) {
      chosen = { ...ev, activeRewardCardId: rewardId };
      state.eventHistoryIndex = (state.eventHistoryIndex + i + 1) % SERVER_EVENTS.length;
      break;
    }
  }
  if (!chosen) return null;

  const active: ActiveServerEvent = {
    ...chosen,
    turnsLeft: chosen.duration,
    bossHp: chosen.id === 'world_boss' ? WORLD_BOSS.maxHp : 0,
    damageMap: {},
    huntPoints: {},
    auctionDone: false,
  };
  state.activeServerEvent = active;
  logEvent(state, `🔥 [SERVER EVENT] ${active.name} เริ่มขึ้นแล้ว! รางวัล: [${getCard(active.activeRewardCardId).name}]`, 'event');
  return active;
}

export interface ServerEventSummary {
  eventId: 'world_boss' | 'eclipse' | 'meteor_rush' | 'auction';
  eventName: string;
  eventIcon: string;
  scoreLabel: string;
  minThreshold: number;
  winnerId?: string;
  winnerName?: string;
  winnerAvatar?: string;
  topScore: number;
  rewardCardId?: string;
  standings: { id: string; name: string; avatar: string; score: number }[];
  note: string;
}

export function resolveServerEventEnd(state: GameState): ServerEventSummary | null {
  const ev = state.activeServerEvent;
  if (!ev) return null;

  let summary: ServerEventSummary | null = null;

  if (ev.id === 'world_boss') {
    const standings = state.players
      .map((p) => ({ id: p.id, name: p.name, avatar: p.avatar, score: ev.damageMap[p.id] || 0 }))
      .sort((a, b) => b.score - a.score);
    const top = standings[0];
    const topId = top && top.score > 0 ? top.id : null;
    const topDmg = top ? top.score : 0;

    if (topId && topDmg >= 120) {
      const winner = state.players.find((p) => p.id === topId)!;
      const granted = grantCardToPlayer(state, winner, ev.activeRewardCardId, true);
      awardFame(state, winner, 120, 'ทำดาเมจสูงสุด World Boss');
      if (granted) {
        logEvent(state, `🐉 [World Boss จบลง!] ${winner.name} ทำดาเมจสูงสุด (${topDmg} DMG) รับ Legend [${getCard(ev.activeRewardCardId).name}]!`, 'gold');
        checkCollectorVictory(state, winner);
      }
      summary = {
        eventId: 'world_boss',
        eventName: ev.name,
        eventIcon: ev.icon,
        scoreLabel: 'DMG',
        minThreshold: 120,
        winnerId: winner.id,
        winnerName: winner.name,
        winnerAvatar: winner.avatar,
        topScore: topDmg,
        rewardCardId: granted ? ev.activeRewardCardId : undefined,
        standings,
        note: `${winner.name} ทำดาเมจรวมสูงสุด ${topDmg} DMG คว้ารางวัลใหญ่แห่ง World Boss!`,
      };
    } else {
      logEvent(state, `🐉 Crimson Wyrm บินหนีไป! ไม่มีใครทำดาเมจถึงเกณฑ์ขั้นต่ำ 120 DMG (สูงสุด: ${topDmg} DMG)`, 'warn');
      summary = {
        eventId: 'world_boss',
        eventName: ev.name,
        eventIcon: ev.icon,
        scoreLabel: 'DMG',
        minThreshold: 120,
        topScore: topDmg,
        standings,
        note: `Crimson Wyrm บินหนีไป! ไม่มีผู้ใดทำดาเมจถึงเกณฑ์ขั้นต่ำ 120 DMG`,
      };
    }
  } else if (ev.id === 'eclipse') {
    const standings = state.players
      .map((p) => ({ id: p.id, name: p.name, avatar: p.avatar, score: ev.huntPoints[p.id] || 0 }))
      .sort((a, b) => b.score - a.score);
    const top = standings[0];
    const topId = top && top.score > 0 ? top.id : null;
    const topPts = top ? top.score : 0;

    if (topId && topPts >= 3) {
      const winner = state.players.find((p) => p.id === topId)!;
      const granted = grantCardToPlayer(state, winner, ev.activeRewardCardId, true);
      awardFame(state, winner, 120, 'ชนะศึกสูงสุดในคืน Eclipse');
      if (granted) {
        logEvent(state, `🌑 [Eclipse จบลง!] ${winner.name} ชนะศึกมากสุด (${topPts} ครั้ง) รับ Legend [${getCard(ev.activeRewardCardId).name}]!`, 'gold');
        checkCollectorVictory(state, winner);
      }
      summary = {
        eventId: 'eclipse',
        eventName: ev.name,
        eventIcon: ev.icon,
        scoreLabel: 'ชัยชนะ',
        minThreshold: 3,
        winnerId: winner.id,
        winnerName: winner.name,
        winnerAvatar: winner.avatar,
        topScore: topPts,
        rewardCardId: granted ? ev.activeRewardCardId : undefined,
        standings,
        note: `${winner.name} ครองตำแหน่งนักล่าแห่งคืนจันทรุปราคา (${topPts} ชัยชนะ)!`,
      };
    } else {
      logEvent(state, `🌑 คืนจันทรุปราคาสิ้นสุดลงโดยไม่มีผู้ใดชนะถึงเกณฑ์ 3 ครั้ง (สูงสุด: ${topPts} ครั้ง)`, 'warn');
      summary = {
        eventId: 'eclipse',
        eventName: ev.name,
        eventIcon: ev.icon,
        scoreLabel: 'ชัยชนะ',
        minThreshold: 3,
        topScore: topPts,
        standings,
        note: `คืนจันทรุปราคาสิ้นสุดลงโดยไม่มีผู้ใดชนะถึงเกณฑ์ 3 ครั้ง`,
      };
    }
  } else if (ev.id === 'meteor_rush') {
    logEvent(state, `☄️ ฝนดาวตกสงบลงแล้ว!`, 'info');
  }
  state.activeServerEvent = null;
  return summary;
}

export function startPlayerTurn(state: GameState): void {
  const p = getCurrentPlayer(state);
  const hero = getHeroByAvatarOrId(p.avatar);
  p.gold += 30 + (hero.turnGoldBonus ?? 0);
  if (hero.turnHealBonus) {
    p.hp = Math.min(p.maxHp, p.hp + hero.turnHealBonus);
  }
  p.rerolledCityTurn = false;
  p.shopRerollCount = 0;
  if (p.buffs.safeBubble > 0) p.buffs.safeBubble -= 1;
  if (p.buffs.rulerCd > 0) p.buffs.rulerCd -= 1;
  state.spellUsedThisTurn = false;
  state.diceCardUsedThisTurn = false;
  state.lastDiceRoll = null;
  state.lastDiceValues = [];
  state.stepsLeft = 0;
  state.prevStepNodeId = null;
  state.validNextSteps = [];
  state.reachableNodes = [];
  state.phase = 'PRE_MOVE';
  checkCollectorVictory(state, p);
}

export interface AdvanceTurnEvents {
  shopRestocked: boolean;
  miniEventCityId: string | null;
  triggeredEvent: ActiveServerEvent | null;
  endedEvent: ServerEventSummary | null;
}

export function advanceTurn(state: GameState): AdvanceTurnEvents {
  const result: AdvanceTurnEvents = {
    shopRestocked: false,
    miniEventCityId: null,
    triggeredEvent: null,
    endedEvent: null,
  };
  if (state.winner) return result;
  state.currentPlayerIndex = (state.currentPlayerIndex + 1) % state.players.length;
  if (state.currentPlayerIndex === 0) {
    state.round += 1;
    // Endless adventure until Demon King Malakor is defeated!

    state.shopRefreshCountdown -= 1;
    if (state.shopRefreshCountdown <= 0) {
      state.shopRefreshCountdown = 3;
      refreshAllShops(state);
      result.shopRestocked = true;
      result.miniEventCityId = state.activeMiniEventCity;
    }

    if (state.activeServerEvent) {
      state.activeServerEvent.turnsLeft -= 1;
      if (state.activeServerEvent.turnsLeft <= 0) {
        result.endedEvent = resolveServerEventEnd(state);
      }
    } else if (state.round > 15) {
      state.serverEventCountdown -= 1;
      // After round 15, enter unpredictable Server Event phase: 30% chance each round once cooldown <= 0 (guaranteed after 4 extra quiet rounds)
      if (state.serverEventCountdown <= 0 && (Math.random() < 0.30 || state.serverEventCountdown <= -4)) {
        state.serverEventCountdown = 2 + Math.floor(Math.random() * 5); // Next minimum gap: random 2–6 rounds
        result.triggeredEvent = triggerServerEvent(state);
      }
    } else {
      state.serverEventCountdown = Math.max(0, 15 - state.round);
    }

    // Update & Spawn Road '?' NPC Markers (0.1%–1% chance per road node, lasts 3–5 rounds)
    const existingMarkers = (state.roadNpcMarkers ?? [])
      .map((m) => ({ ...m, turnsLeft: m.turnsLeft - 1 }))
      .filter((m) => m.turnsLeft > 0);
    const occupiedIds = new Set(existingMarkers.map((m) => m.nodeId));
    const maxMarkers = 5;
    if (existingMarkers.length < maxMarkers) {
      const roadNodes = Object.values(NODE_MAP).filter((n) => n.kind === 'road' && !occupiedIds.has(n.id));
      const markerKinds: ('secret_npc' | 'roaming_city_npc' | 'peddler' | 'special_event')[] = [
        'secret_npc',
        'roaming_city_npc',
        'peddler',
        'special_event',
      ];
      for (const rn of roadNodes) {
        if (existingMarkers.length >= maxMarkers) break;
        const spawnChance = 0.001 + Math.random() * 0.009; // 0.1% – 1.0%
        if (Math.random() < spawnChance) {
          const ttl = 3 + Math.floor(Math.random() * 3); // 3 – 5 turns
          const pickKind = markerKinds[Math.floor(Math.random() * markerKinds.length)];
          existingMarkers.push({ nodeId: rn.id, turnsLeft: ttl, kind: pickKind });
          occupiedIds.add(rn.id);
          const z = ZONE_MAP[rn.zoneId];
          logEvent(
            state,
            `❓ พบเครื่องหมาย [?] ปริศนาปรากฏขึ้นบนทางเดินในเขต ${z?.icon ?? ''} ${z?.name ?? rn.zoneId}!`,
            'gold'
          );
        }
      }
    }
    state.roadNpcMarkers = existingMarkers;
  }
  startPlayerTurn(state);
  return result;
}

export function applyDisruptSpellEffect(state: GameState, spellId: string, caster: PlayerState, target: PlayerState): void {
  if (spellId === 'S05') {
    target.buffs.bound = true;
    logEvent(state, `⛓️ ${caster.name} ร่าย [Bind Chains] ล็อกขา ${target.name}!`, 'warn');
  } else if (spellId === 'S11') {
    target.hp = Math.max(10, target.hp - 18);
    target.buffs.battleStartPoison += 4;
    logEvent(state, `☠️ ${caster.name} ร่าย [Arcane Hex] สาป ${target.name} เสีย 18 HP และติดพิษในศึกถัดไป!`, 'warn');
  } else if (spellId === 'S07') {
    const stealAmt = Math.min(100, target.gold);
    if (stealAmt >= 50) {
      target.gold -= stealAmt;
      caster.gold += stealAmt;
      logEvent(state, `💰 ${caster.name} ใช้ [Pickpocket] ขโมยเงิน ${stealAmt} G จาก ${target.name}!`, 'warn');
    } else if (target.collection.length > 6) {
      const stealable = target.collection.filter((id) => !isProtectedPassiveCard(id));
      if (stealable.length > 0) {
        const stolenId = stealable[Math.floor(Math.random() * stealable.length)];
        removeCardFromPlayer(target, stolenId);
        grantCardToPlayer(state, caster, stolenId, false);
        logEvent(state, `🃏 ${caster.name} ใช้ [Pickpocket] ขโมยการ์ด [${getCard(stolenId).name}] จาก ${target.name}!`, 'warn');
      } else {
        logEvent(state, `🔒 การ์ด Passive ถาวรของ ${target.name} ป้องกันการถูกขโมยไว้ได้!`, 'info');
      }
    }
  } else if (spellId === 'S10') {
    const order: Record<string, number> = { legend: 5, unique: 4, epic: 3, rare: 2, common: 1 };
    const sorted = target.collection
      .filter((id) => !isProtectedPassiveCard(id))
      .sort((a, b) => order[getCard(b).rarity] - order[getCard(a).rarity]);
    if (sorted.length > 0 && target.collection.length > 6) {
      const bestId = sorted[0];
      removeCardFromPlayer(target, bestId);
      grantCardToPlayer(state, caster, bestId, false);
      logEvent(state, `🏴‍☠️ ${caster.name} ใช้ [Master Snatch] ชิงการ์ด [${getCard(bestId).name}] จาก ${target.name}!`, 'event');
      checkCollectorVictory(state, caster);
    } else {
      logEvent(state, `🔒 ไม่มีการ์ดที่สามารถชิงได้ (การ์ด Passive ถาวรจะไม่สูญหาย)!`, 'info');
    }
  }
}
