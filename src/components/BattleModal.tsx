import React, { useEffect, useRef, useState } from 'react';
import { sfx } from '../audio/sfx';
import { getCardArtUrl, getHeroPoseSprite, isHeroAvatar, STATUS_ICONS } from '../data/assets';
import { ARCHETYPES, getCard } from '../data/cards';
import { getHeroByAvatarOrId, getHeroCardAffinity } from '../data/characters';
import {
  applyHandReaction,
  canPlayBattleCard,
  chooseNextEnemyBattleCardIndex,
  endBattleTurn,
  getCardPreview,
  getEffectiveAp,
  getReactiveHandIndices,
  isAttackCard,
  playBattleCard,
} from '../engine/battleEngine';
import { BattleState, CardDef, FighterStatus } from '../types/game';
import { BattleVfxCanvas, VfxBurst } from './BattleVfxCanvas';
import { CardVisual } from './CardVisual';
import { JnzLogo } from './JnzLogo';

interface Props {
  battle: BattleState;
  onlineLocalPlayerId?: string;
  onUpdate: () => void;
  onConclude: () => void;
}

function StatusRow({ status }: { status: FighterStatus }) {
  const chips: { icon: string; label: string; color: string }[] = [];
  if (status.mark > 0) chips.push({ icon: STATUS_ICONS.mark, label: `Mark x${status.mark}`, color: '#10b981' });
  if (status.burn > 0) chips.push({ icon: STATUS_ICONS.burn, label: `Burn x${status.burn}`, color: '#f97316' });
  if (status.poison > 0) chips.push({ icon: STATUS_ICONS.poison, label: `Poison x${status.poison}`, color: '#22c55e' });
  if (status.chill > 0) chips.push({ icon: STATUS_ICONS.chill, label: 'Chill', color: '#38bdf8' });
  if (status.silence > 0) chips.push({ icon: STATUS_ICONS.silence, label: 'Silence', color: '#c084fc' });
  if (chips.length === 0) return null;
  return (
    <div className="status-row">
      {chips.map((c, i) => (
        <span key={i} className="status-chip" style={{ borderColor: `${c.color}88`, display: 'inline-flex', alignItems: 'center', gap: 4 }}>
          <img src={c.icon} alt={c.label} className="pixel-art" style={{ width: 15, height: 15 }} />
          {c.label}
        </span>
      ))}
    </div>
  );
}

export const BattleModal: React.FC<Props> = ({ battle, onlineLocalPlayerId, onUpdate, onConclude }) => {
  const [vfxBurst, setVfxBurst] = useState<VfxBurst | null>(null);
  const [shakeClass, setShakeClass] = useState<string>('');
  const [enemyRecoil, setEnemyRecoil] = useState<'' | 'light' | 'heavy'>('');
  const [playerRecoil, setPlayerRecoil] = useState<'' | 'light' | 'heavy'>('');
  const [enemyLunge, setEnemyLunge] = useState(false);
  const [playerLunge, setPlayerLunge] = useState(false);
  const [enemyHitStop, setEnemyHitStop] = useState(false);
  const [playerHitStop, setPlayerHitStop] = useState(false);
  const [playerCastLock, setPlayerCastLock] = useState(false);
  const [flashCard, setFlashCard] = useState<CardDef | null>(null);
  const [enemyPickingIdx, setEnemyPickingIdx] = useState<number | null>(null);
  const [enemyStatusBanner, setEnemyStatusBanner] = useState<string>('');
  const [enemyRevealedCard, setEnemyRevealedCard] = useState<{ card: CardDef; badge: string; seq: number } | null>(null);
  const [pendingEnemyAttack, setPendingEnemyAttack] = useState<{ handIdx: number; card: CardDef; stepsGuard: number } | null>(null);
  const [hotseatHandoffTo, setHotseatHandoffTo] = useState<'player' | 'enemy' | null>(null);
  const [confirmSurrender, setConfirmSurrender] = useState(false);
  const [pendingHotseatReact, setPendingHotseatReact] = useState<{
    attackerSide: 'player' | 'enemy';
    defenderSide: 'player' | 'enemy';
    handIdx: number;
    card: CardDef;
    revealed: boolean;
  } | null>(null);
  const enemyReactedTurnRef = useRef<number>(-1);
  const burstSeq = useRef(1);
  const revealSeq = useRef(1);
  const aiLoopRunning = useRef(false);
  const timersRef = useRef<number[]>([]);

  useEffect(() => {
    if (!battle.finished && battle.activeSide === 'enemy' && !aiLoopRunning.current) {
      triggerEnemyTurnIfNeeded();
    }
    return () => {
      timersRef.current.forEach((id) => window.clearTimeout(id));
      timersRef.current = [];
    };
  }, []);

  const schedule = (fn: () => void, ms: number) => {
    const id = window.setTimeout(() => {
      timersRef.current = timersRef.current.filter((t) => t !== id);
      fn();
    }, ms);
    timersRef.current.push(id);
  };

  const isHotseat = Boolean(battle.isHotseatPvp);
  const isOnlinePvp = Boolean(
    onlineLocalPlayerId &&
      isHotseat &&
      (battle.player.id === onlineLocalPlayerId || battle.enemyPlayerId === onlineLocalPlayerId)
  );
  const myOnlineSide: 'player' | 'enemy' | null = isOnlinePvp
    ? battle.player.id === onlineLocalPlayerId
      ? 'player'
      : 'enemy'
    : null;
  const actorSide: 'player' | 'enemy' = isOnlinePvp && myOnlineSide ? myOnlineSide : isHotseat ? battle.activeSide : 'player';
  const oppSide: 'player' | 'enemy' = actorSide === 'player' ? 'enemy' : 'player';
  const isMyTurn = isOnlinePvp ? battle.activeSide === myOnlineSide : !isHotseat ? battle.activeSide === 'player' : true;
  const p = battle[actorSide];
  const e = battle[oppSide];
  const stripParens = (name: string) => name.replace(/\s*\([^)]*\)/g, '').trim() || name;
  const eDisplayName = stripParens(e.name);
  const eHpPct = Math.round((e.hp / e.maxHp) * 100);
  const pHpPct = Math.round((p.hp / p.maxHp) * 100);
  const eShieldPct = Math.min(100, Math.round((e.shield / 50) * 100));
  const eWardPct = Math.min(100, Math.round((e.ward / 50) * 100));
  const pShieldPct = Math.min(100, Math.round((p.shield / 50) * 100));
  const pWardPct = Math.min(100, Math.round((p.ward / 50) * 100));

  const getSkillElementKind = (card: CardDef): VfxBurst['kind'] => {
    const lower = card.name.toLowerCase();
    if (card.element === 'fire') return 'fire';
    if (card.element === 'ice') return 'ice';
    if (card.element === 'lightning') return 'lightning';
    if (card.element === 'wind') return 'cmb';
    if (card.element === 'water') return 'mag';
    if (card.element === 'earth') return 'def';
    if (card.type === 'counter') return 'cnt';
    if (card.type === 'defense') return 'def';
    if (card.fullHeal || card.heal || card.cleanse) return 'heal';
    if (card.applyChill || lower.includes('frost') || lower.includes('blizzard') || lower.includes('zero')) return 'ice';
    if (lower.includes('lightning') || lower.includes('spellblade') || lower.includes('overdrive') || lower.includes('conduit') || card.id === 'L05') {
      return 'lightning';
    }
    if (card.applyBurn || lower.includes('fire') || lower.includes('inferno') || lower.includes('meteor') || lower.includes('cinder')) {
      return 'fire';
    }
    if (card.applyPoison || card.doublePoison || lower.includes('venom') || lower.includes('toxic')) return 'poison';
    if (card.rarity === 'legend') return 'legend';
    if (card.arch === 'MAG') return 'mag';
    if (card.arch === 'CMB') return 'cmb';
    if (card.type === 'skill') return 'mag';
    return 'phy';
  };

  const fireJuice = (card: CardDef, side: 'player' | 'enemy') => {
    const isLegend = card.rarity === 'legend';
    const isHeavy = isLegend || card.rarity === 'epic' || card.rarity === 'unique' || (card.dmg ?? 0) >= 24;
    const isSelfTarget =
      card.type === 'defense' ||
      card.type === 'counter' ||
      !!card.heal ||
      !!card.fullHeal ||
      !!card.cleanse ||
      (card.type === 'skill' && !card.dmg && !card.applyMark && !card.applyPoison && !card.doublePoison && !card.applyBurn && !card.applyChill);
    const target: 'enemy' | 'player' = isSelfTarget ? side : side === 'player' ? 'enemy' : 'player';
    const kind = getSkillElementKind(card);

    setVfxBurst({ id: burstSeq.current++, kind, target, heavy: isHeavy });
    setFlashCard(card);
    schedule(() => setFlashCard(null), 1150);

    if (side === 'enemy') {
      const seq = revealSeq.current++;
      const badge = card.type === 'counter' ? '⚡ ศัตรูโต้กลับ!' : card.type === 'defense' ? '🛡️ ศัตรูป้องกัน!' : '🔥 ศัตรูใช้การ์ด!';
      setEnemyRevealedCard({ card, badge, seq });
      schedule(() => {
        setEnemyRevealedCard((prev) => (prev && prev.seq === seq ? null : prev));
      }, 1550);
    }

    // OpenGame game-feel-craft.md: Proportional Per-Actor Hit-Stop + Attacker Lunge + Reciprocal Victim Recoil
    const hitStopMs = isLegend ? 95 : isHeavy ? 72 : 45;
    if (target === 'enemy' && side === 'player') {
      if (isHeavy) sfx.duckBgm(0.5);
      setPlayerLunge(true);
      schedule(() => setPlayerLunge(false), 230);
      setEnemyHitStop(true);
      schedule(() => {
        setEnemyHitStop(false);
        setEnemyRecoil(isHeavy ? 'heavy' : 'light');
        schedule(() => setEnemyRecoil(''), 320);
      }, hitStopMs);
      setShakeClass(isLegend ? 'arena-shake-heavy' : isHeavy ? 'arena-shake-med' : 'arena-shake-light');
      schedule(() => setShakeClass(''), 360);
    } else if (target === 'player' && side === 'enemy') {
      if (isHeavy) sfx.duckBgm(0.5);
      setEnemyLunge(true);
      schedule(() => setEnemyLunge(false), 230);
      setPlayerHitStop(true);
      schedule(() => {
        setPlayerHitStop(false);
        setPlayerRecoil(isHeavy ? 'heavy' : 'light');
        schedule(() => setPlayerRecoil(''), 320);
      }, hitStopMs);
      setShakeClass(isLegend ? 'arena-shake-heavy' : isHeavy ? 'arena-shake-med' : 'arena-shake-light');
      schedule(() => setShakeClass(''), 360);
    }
  };

  const playCardSfx = (played: CardDef, chainCount: number) => {
    const id = played.id;
    const lower = played.name.toLowerCase();
    const isHeavy = played.rarity === 'legend' || played.rarity === 'epic' || played.rarity === 'unique' || (played.dmg ?? 0) >= 24;

    // 1. Signature Legend & Unique cards
    if (id === 'L02') { sfx.playDragon(); return; }
    if (id === 'L03') { sfx.playChronos(); return; }
    if (id === 'L05') { sfx.playLightning(true); sfx.playSlash(true); return; }

    // 2. Counter / Trap cards (metallic lock & chain snap)
    if (played.type === 'counter') { sfx.playTrap(); return; }

    // 3. Defense / Shield / Barrier cards
    if (played.type === 'defense') { sfx.playShield(); return; }

    // 4. Heal / Purify / Phoenix / Archangel
    if (played.fullHeal || played.heal || played.cleanse) { sfx.playHeal(isHeavy || !!played.fullHeal); return; }

    // 5. Elemental Magic & Status-specific attacks
    if (played.applyChill || lower.includes('frost') || lower.includes('blizzard') || lower.includes('zero')) {
      sfx.playIce(isHeavy);
      return;
    }
    if (lower.includes('lightning') || lower.includes('spellblade') || lower.includes('overdrive') || lower.includes('conduit')) {
      sfx.playLightning(isHeavy);
      return;
    }
    if (played.applyBurn || lower.includes('fire') || lower.includes('inferno') || lower.includes('meteor') || lower.includes('cinder')) {
      sfx.playFire(isHeavy);
      return;
    }
    if (played.applyPoison || played.doublePoison || lower.includes('venom') || lower.includes('toxic')) {
      sfx.playPoison(isHeavy);
      return;
    }

    // 6. Weapon / Multi-hit / Dagger / Combo / Arcane Study
    if (played.hits && played.hits >= 2) { sfx.playDoubleSlash(); return; }
    if (lower.includes('knife') || lower.includes('phantom') || lower.includes('finisher') || lower.includes('snap')) {
      sfx.playDagger(isHeavy || chainCount >= 2);
      if (chainCount >= 2) sfx.playCombo(chainCount);
      return;
    }
    if (played.arch === 'CMB') { sfx.playCombo(chainCount); return; }
    if (lower.includes('study') || lower.includes('echo') || lower.includes('lamp')) { sfx.playBookCast(); return; }
    if (played.arch === 'MAG' || played.type === 'skill') { sfx.playMagic(isHeavy); return; }

    // 7. Physical sword/axe/hammer slashes
    sfx.playSlash(isHeavy);
  };

  // Choreographed step-by-step AI battle turn with facedown card-back selection motion
  const runNextEnemyStep = (stepsGuard = 10) => {
    if (battle.finished || battle.activeSide !== 'enemy' || stepsGuard <= 0) {
      aiLoopRunning.current = false;
      setEnemyPickingIdx(null);
      setEnemyStatusBanner('');
      if (!battle.finished && battle.activeSide === 'enemy') {
        endBattleTurn(battle);
        onUpdate();
      }
      return;
    }

    const nextIdx = chooseNextEnemyBattleCardIndex(battle);
    if (nextIdx === -1) {
      setEnemyStatusBanner(`⏳ ${battle.enemy.name} จบเทิร์น...`);
      schedule(() => {
        aiLoopRunning.current = false;
        setEnemyPickingIdx(null);
        setEnemyStatusBanner('');
        endBattleTurn(battle);
        onUpdate();
      }, 480);
      return;
    }

    // Phase 1: Highlight & lift the chosen facedown card back in AI's hand
    setEnemyStatusBanner(`🤔 ${battle.enemy.name} กำลังเลือกการ์ด...`);
    setEnemyPickingIdx(nextIdx);
    sfx.playCardHover();

    // Phase 2: Check if incoming enemy card is an Attack & player has Reactive Guard/Evade/Counter cards!
    schedule(() => {
      setEnemyPickingIdx(null);
      const upcomingItem = battle.enemy.hand[nextIdx];
      const upcomingCard = upcomingItem ? getCard(upcomingItem.id) : null;
      const playerReactIndices = getReactiveHandIndices(battle, 'player');

      if (upcomingCard && isAttackCard(upcomingCard) && !upcomingCard.uncounterable && playerReactIndices.length > 0) {
        sfx.playAlert();
        setEnemyStatusBanner(`⚡ ${battle.enemy.name} กำลังโจมตีด้วย [${upcomingCard.name}]! เลือกการ์ดตอบโต้ได้ทันที!`);
        setPendingEnemyAttack({ handIdx: nextIdx, card: upcomingCard, stepsGuard });
        return;
      }

      resolveEnemyCardStep(nextIdx, stepsGuard);
    }, 950);
  };

  const resolveEnemyCardStep = (handIdx: number, stepsGuard: number) => {
    const played = playBattleCard(battle, 'enemy', handIdx);
    if (played) {
      playCardSfx(played, battle.enemy.turnFlags.chain);
      fireJuice(played, 'enemy');
      setEnemyStatusBanner(`🃏 ${battle.enemy.name} ใช้การ์ด [${played.name}]!`);
    }
    if (battle.finished && battle.winner === 'player') sfx.playFanfare();
    onUpdate();

    schedule(() => {
      runNextEnemyStep(stepsGuard - 1);
    }, 1650);
  };

  const handlePlayerReactionChoice = (reactHandIdx: number | null) => {
    if (!pendingEnemyAttack) return;
    const pending = pendingEnemyAttack;
    setPendingEnemyAttack(null);

    if (reactHandIdx !== null) {
      const outcome = applyHandReaction(battle, 'player', reactHandIdx, pending.card);
      if (outcome) {
        playCardSfx(outcome.card, 1);
        fireJuice(outcome.card, 'player');
        setEnemyStatusBanner(
          outcome.kind === 'evade'
            ? `💨 คุณหลบหลีก [${pending.card.name}] ด้วย [${outcome.card.name}]!`
            : outcome.kind === 'counter'
            ? `⚡ คุณโต้กลับ [${pending.card.name}] ด้วย [${outcome.card.name}]!`
            : `🛡️ คุณป้องกัน [${pending.card.name}] ด้วย [${outcome.card.name}]!`
        );
        onUpdate();
        if (battle.finished) {
          aiLoopRunning.current = false;
          if (battle.winner === 'player') sfx.playFanfare();
          return;
        }
        schedule(() => resolveEnemyCardStep(pending.handIdx, pending.stepsGuard), 720);
        return;
      }
    }

    resolveEnemyCardStep(pending.handIdx, pending.stepsGuard);
  };

  const triggerEnemyTurnIfNeeded = () => {
    if (isHotseat) {
      if (!battle.finished) {
        setHotseatHandoffTo(battle.activeSide);
      }
      return;
    }
    if (!battle.finished && battle.activeSide === 'enemy' && !aiLoopRunning.current) {
      aiLoopRunning.current = true;
      setEnemyStatusBanner(`⚔️ เทิร์นของ ${battle.enemy.name}...`);
      schedule(() => runNextEnemyStep(10), 750);
    }
  };

  const commitPlayedCard = (side: 'player' | 'enemy', idx: number) => {
    const played = playBattleCard(battle, side, idx);
    if (!played) return;
    setPlayerCastLock(true);
    schedule(() => setPlayerCastLock(false), 540);
    playCardSfx(played, battle[side].turnFlags.chain);

    fireJuice(played, side);
    if (battle.finished) sfx.playFanfare();
    onUpdate();
    if (!isHotseat) {
      triggerEnemyTurnIfNeeded();
    } else if (!isOnlinePvp && !battle.finished && battle.activeSide !== side) {
      setHotseatHandoffTo(battle.activeSide);
    }
  };

  const handleOnlineReactionChoice = (reactHandIdx: number | null) => {
    const pending = battle.pendingOnlineReaction;
    if (!pending) return;
    battle.pendingOnlineReaction = null;
    const atkCard = getCard(pending.cardId);

    if (reactHandIdx !== null && atkCard) {
      const outcome = applyHandReaction(battle, pending.defenderSide, reactHandIdx, atkCard);
      if (outcome) {
        playCardSfx(outcome.card, 1);
        fireJuice(outcome.card, pending.defenderSide);
        setEnemyStatusBanner(
          `⚡ ${battle[pending.defenderSide].name} ตอบโต้ [${atkCard.name}] ด้วย [${outcome.card.name}]!`
        );
        if (battle.finished) {
          sfx.playFanfare();
          onUpdate();
          return;
        }
      }
    }
    commitPlayedCard(pending.attackerSide, pending.handIdx);
  };

  const handleHotseatReactionChoice = (reactHandIdx: number | null) => {
    if (!pendingHotseatReact) return;
    const pending = pendingHotseatReact;
    setPendingHotseatReact(null);

    if (reactHandIdx !== null) {
      const outcome = applyHandReaction(battle, pending.defenderSide, reactHandIdx, pending.card);
      if (outcome) {
        playCardSfx(outcome.card, 1);
        fireJuice(outcome.card, pending.defenderSide);
        setEnemyStatusBanner(
          `⚡ ${battle[pending.defenderSide].name} ตอบโต้ [${pending.card.name}] ด้วย [${outcome.card.name}]!`
        );
        onUpdate();
        if (battle.finished) {
          sfx.playFanfare();
          return;
        }
        schedule(() => commitPlayedCard(pending.attackerSide, pending.handIdx), 560);
        return;
      }
    }
    commitPlayedCard(pending.attackerSide, pending.handIdx);
  };

  const handlePlayCard = (idx: number) => {
    if (pendingEnemyAttack || pendingHotseatReact || hotseatHandoffTo || playerCastLock || battle.pendingOnlineReaction) return;
    if (isOnlinePvp && !isMyTurn) return;
    const item = battle[actorSide].hand[idx];
    const previewCard = item ? getCard(item.id) : null;

    if (isOnlinePvp) {
      if (previewCard && isAttackCard(previewCard) && !previewCard.uncounterable) {
        const oppReacts = getReactiveHandIndices(battle, oppSide);
        if (oppReacts.length > 0) {
          sfx.playAlert();
          battle.pendingOnlineReaction = {
            attackerSide: actorSide,
            defenderSide: oppSide,
            handIdx: idx,
            cardId: previewCard.id,
          };
          onUpdate();
          return;
        }
      }
      commitPlayedCard(actorSide, idx);
      return;
    }

    if (isHotseat) {
      if (previewCard && isAttackCard(previewCard) && !previewCard.uncounterable) {
        const oppReacts = getReactiveHandIndices(battle, oppSide);
        if (oppReacts.length > 0) {
          sfx.playAlert();
          setPendingHotseatReact({
            attackerSide: actorSide,
            defenderSide: oppSide,
            handIdx: idx,
            card: previewCard,
            revealed: false,
          });
          return;
        }
      }
      commitPlayedCard(actorSide, idx);
      return;
    }

    // Two-Way Battle Reaction: Enemy AI may counter/evade/guard if it holds a reactive card!
    if (
      previewCard &&
      isAttackCard(previewCard) &&
      !previewCard.uncounterable &&
      enemyReactedTurnRef.current !== battle.turn
    ) {
      const enemyReacts = getReactiveHandIndices(battle, 'enemy');
      const heavyAtk = (previewCard.dmg ?? 0) >= 18 || previewCard.rarity === 'epic' || previewCard.rarity === 'legend';
      if (enemyReacts.length > 0 && Math.random() < (heavyAtk ? 0.62 : 0.4)) {
        enemyReactedTurnRef.current = battle.turn;
        const pickIdx = enemyReacts[Math.floor(Math.random() * enemyReacts.length)];
        const reactOut = applyHandReaction(battle, 'enemy', pickIdx, previewCard);
        if (reactOut) {
          playCardSfx(reactOut.card, 1);
          fireJuice(reactOut.card, 'enemy');
          setEnemyStatusBanner(`⚡ ${battle.enemy.name} ตอบโต้ทันทีด้วย [${reactOut.card.name}]!`);
        }
      }
    }

    commitPlayedCard('player', idx);
  };

  const handleEndTurn = () => {
    if (hotseatHandoffTo || pendingHotseatReact || battle.pendingOnlineReaction) return;
    if (isOnlinePvp && !isMyTurn) return;
    setConfirmSurrender(false);
    sfx.playClick();
    endBattleTurn(battle);
    onUpdate();
    if (!isOnlinePvp) triggerEnemyTurnIfNeeded();
  };

  const handleSurrender = () => {
    if (battle.finished) return;
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
    aiLoopRunning.current = false;
    setPendingEnemyAttack(null);
    setPendingHotseatReact(null);
    setHotseatHandoffTo(null);
    setConfirmSurrender(false);
    battle.pendingOnlineReaction = undefined;
    const loserSide = actorSide;
    battle[loserSide].hp = 0;
    battle.finished = true;
    battle.winner = loserSide === 'player' ? 'enemy' : 'player';
    battle.logs.push(`🏳️ ${battle[loserSide].name} ยกธงขาวยอมแพ้!`);
    sfx.playAlert();
    onUpdate();
  };

  const enemyPopups = battle.popups.filter((x) => x.side === oppSide).slice(-3);
  const playerPopups = battle.popups.filter((x) => x.side === actorSide).slice(-3);

  return (
    <div className="modal-backdrop">
      <div className={`modal-box battle-modal-box ${shakeClass}`}>
        <div className="battle-arena rune-arena-bg">
          {/* VFX Canvas Overlay */}
          <BattleVfxCanvas burst={vfxBurst} />

          {/* Header */}
          <div className="modal-header" style={{ marginBottom: 0, position: 'relative', zIndex: 3 }}>
            <div className="modal-title">
              ⚔️{' '}
              {isOnlinePvp
                ? `🌐 ONLINE HERO DUEL (${battle[battle.activeSide].name} กำลังเล่น)`
                : isHotseat
                ? `HOTSEAT HERO DUEL (${p.name} กำลังเล่น)`
                : battle.mode === 'demon_king'
                ? 'DEMON KING RAID'
                : battle.mode === 'boss'
                ? 'WORLD BOSS RAID'
                : battle.mode === 'meteor'
                ? 'METEOR GUARDIAN RAID'
                : battle.enemy.name.includes('(Arena)') || battle.enemy.id === 'arena_champ'
                ? 'ARENA DUEL'
                : battle.mode === 'pvp'
                ? 'HERO DUEL (PvP)'
                : 'MONSTER BATTLE'}{' '}
              — Turn {battle.turn}
              {battle.maxTurns < 99 ? `/${battle.maxTurns}` : ''}
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <span
                className="pill"
                style={{ borderColor: '#10b981', color: '#6ee7b7', cursor: 'help' }}
                title="Chain คือจำนวนการ์ดที่คุณใช้ไปแล้วในเทิร์นนี้ (รีเซ็ตเป็น 0 เมื่อจบเทิร์น) — ยิ่ง Chain สูง การ์ดสาย Combo เช่น Throwing Knife, Mark Harvest, Combo Finisher, Phantom Combo จะแรงและได้โบนัสเพิ่ม!"
              >
                🔗 Chain: {p.turnFlags.chain}
              </span>
              <span className="pill">📚 {p.drawPile.length} | 🗑️ {p.discard.length}</span>
            </div>
          </div>

          {/* ENEMY ZONE */}
          <div
            className={`fighter-box enemy-box ${enemyRecoil === 'heavy' ? 'hit-recoil-heavy' : enemyRecoil === 'light' ? 'hit-recoil' : ''} ${enemyLunge ? 'enemy-lunge' : ''} ${enemyHitStop ? 'actor-hitstop' : ''}`}
            style={{ position: 'relative', zIndex: 3 }}
          >
            <div className="popup-anchor">
              {enemyPopups.map((pop) => (
                <span key={pop.id} className="combat-popup" style={{ color: pop.color }}>{pop.text}</span>
              ))}
            </div>
            <div className="fighter-id">
              <div className="fighter-portrait enemy-portrait">
                <img
                  src={getHeroPoseSprite(
                    e.avatar,
                    enemyHitStop || enemyRecoil ? 'hit' : enemyLunge ? 'attack' : 'idle'
                  )}
                  alt={e.name}
                  style={{
                    width: isHeroAvatar(e.avatar) ? 84 : 74,
                    height: isHeroAvatar(e.avatar) ? 84 : 74,
                    borderRadius: isHeroAvatar(e.avatar) ? 0 : '50%',
                    objectFit: isHeroAvatar(e.avatar) ? 'contain' : 'cover',
                  }}
                />
              </div>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'wrap' }}>
                  <strong style={{ fontSize: 17, color: '#fca5a5' }}>{eDisplayName}</strong>
                  {battle.enemyTier && (
                    <span
                      className="pill"
                      style={{
                        fontSize: 10.5,
                        padding: '1px 8px',
                        borderColor:
                          battle.enemyTier === 1
                            ? '#10b981'
                            : battle.enemyTier === 2
                            ? '#00f0ff'
                            : battle.enemyTier === 3
                            ? '#f97316'
                            : '#ef4444',
                        color:
                          battle.enemyTier === 1
                            ? '#6ee7b7'
                            : battle.enemyTier === 2
                            ? '#67e8f9'
                            : battle.enemyTier === 3
                            ? '#fdba74'
                            : '#fca5a5',
                      }}
                    >
                      {battle.enemyTier === 1
                        ? 'Tier 1 · ง่าย'
                        : battle.enemyTier === 2
                        ? 'Tier 2 · ปานกลาง'
                        : battle.enemyTier === 3
                        ? 'Tier 3 · ท้าทาย'
                        : 'Tier 4 · BOSS'}
                    </span>
                  )}
                </div>
                <div style={{ fontSize: 11.5, color: '#7dd3fc', marginTop: 2 }}>
                  ⚡ AI Aura: {e.aura}/{e.maxAura}
                  {battle.enemyMaxCardsPerTurn ? ` · 🃏 สูงสุด ${battle.enemyMaxCardsPerTurn} ใบ/เทิร์น` : ''}
                </div>
                <StatusRow status={e.status} />
                {e.equippedPassives && e.equippedPassives.length > 0 && (
                  <div className="battle-passive-row">
                    {e.equippedPassives.map((pid) => {
                      const pc = getCard(pid);
                      if (!pc) return null;
                      const art = getCardArtUrl(pid);
                      return (
                        <span key={pid} className="battle-passive-chip" title={pc.desc}>
                          {art && <img src={art} alt={pc.name} className="battle-passive-thumb" />}
                          <span>✦ {pc.name}</span>
                        </span>
                      );
                    })}
                  </div>
                )}
              </div>
              {e.traps.length > 0 && (
                <div className="facedown-trap-slot jnz-cardback-slot" title="การ์ดกับดักหมอบไว้ (JNZ Card Back)">
                  <JnzLogo variant="cardback" size={30} />
                  <small>x{e.traps.length}</small>
                </div>
              )}
            </div>

            {/* AI Facedown Hand (Card Back View with Selection Motion!) */}
            <div className="enemy-cardback-hand" title="มือการ์ดของคู่แข่ง (ด้านหลังการ์ด)">
              {e.hand.map((_, idx) => {
                const isPicking = enemyPickingIdx === idx;
                return (
                  <div key={idx} className={`enemy-cardback ${isPicking ? 'ai-card-selecting' : ''}`}>
                    <JnzLogo variant="cardback" size={26} />
                  </div>
                );
              })}
            </div>
            <div className="fighter-bars">
              <div className="stat-line">
                <span>❤️</span>
                <div className="bar-track"><div className="bar-fill hp-fill" style={{ width: `${eHpPct}%` }} /></div>
                <strong>{e.hp}/{e.maxHp}</strong>
              </div>
              <div className="dual-def-bars">
                <div className="mini-bar-group">
                  <span>🛡️ {e.shield}</span>
                  <div className="mini-track"><div className="bar-fill shield-fill" style={{ width: `${eShieldPct}%` }} /></div>
                </div>
                <div className="mini-bar-group">
                  <span style={{ color: '#67e8f9' }}>🔮 {e.ward}</span>
                  <div className="mini-track"><div className="bar-fill ward-fill" style={{ width: `${eWardPct}%` }} /></div>
                </div>
              </div>
            </div>
          </div>

          {/* ENEMY PLAYED CARD FRONT REVEAL (Center Arena Showcase) */}
          {enemyRevealedCard && !pendingEnemyAttack && (
            <div key={enemyRevealedCard.seq} className="enemy-played-card-stage">
              <div className="enemy-played-card-badge">{enemyRevealedCard.badge}</div>
              <div style={{ width: 176 }}>
                <CardVisual
                  card={enemyRevealedCard.card}
                  compact
                  empowered
                  badgeRight={`${battle.enemy.name}`}
                />
              </div>
            </div>
          )}

          {/* CENTER ARENA CLASH CALLOUT */}
          <div className="battle-center" style={{ position: 'relative', zIndex: 3 }}>
            {flashCard ? (
              <div className="flash-card-callout">
                ✨ <strong>{flashCard.name}</strong> — {flashCard.desc}
              </div>
            ) : enemyStatusBanner ? (
              <div style={{ color: '#00f0ff', fontWeight: 600 }}>{enemyStatusBanner}</div>
            ) : (
              battle.lastActionText
            )}
          </div>

          {/* PLAYER ZONE */}
          <div
            className={`fighter-box player-box ${playerRecoil === 'heavy' ? 'hit-recoil-heavy' : playerRecoil === 'light' ? 'hit-recoil' : ''} ${playerLunge ? 'player-lunge' : ''} ${playerHitStop ? 'actor-hitstop' : ''}`}
            style={{ position: 'relative', zIndex: 3 }}
          >
            <div className="popup-anchor">
              {playerPopups.map((pop) => (
                <span key={pop.id} className="combat-popup" style={{ color: pop.color }}>{pop.text}</span>
              ))}
            </div>
            <div className="fighter-id">
              <div className="fighter-portrait player-portrait">
                <img
                  src={getHeroPoseSprite(
                    p.avatar,
                    playerHitStop || playerRecoil ? 'hit' : playerLunge ? 'attack' : 'idle'
                  )}
                  alt={p.name}
                  style={{
                    width: isHeroAvatar(p.avatar) ? 86 : 74,
                    height: isHeroAvatar(p.avatar) ? 86 : 74,
                    borderRadius: isHeroAvatar(p.avatar) ? 0 : '50%',
                    objectFit: isHeroAvatar(p.avatar) ? 'contain' : 'cover',
                  }}
                />
              </div>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <strong style={{ fontSize: 17, color: '#86efac' }}>{p.name}</strong>
                  {isHeroAvatar(p.avatar) && (() => {
                    const ph = getHeroByAvatarOrId(p.avatar);
                    return (
                      <span style={{ display: 'inline-flex', gap: 5, fontSize: 10.5 }}>
                        <span className="pill" style={{ padding: '1px 7px', borderColor: '#4ade80', color: '#86efac' }}>
                          ▲ {ARCHETYPES[ph.favoredArch].icon} {ph.favoredArch} +20%
                        </span>
                        <span className="pill" style={{ padding: '1px 7px', borderColor: '#f87171', color: '#fca5a5' }}>
                          ▼ {ARCHETYPES[ph.weakArch].icon} {ph.weakArch} -20%
                        </span>
                      </span>
                    );
                  })()}
                </div>
                <div className="aura-orbs" style={{ marginTop: 4 }}>
                  ⚡ AURA:{' '}
                  {Array.from({ length: p.maxAura }, (_, i) => (
                    <span key={i} className={`orb ${i < p.aura ? 'filled' : ''}`} />
                  ))}
                  <span>({p.aura}/{p.maxAura})</span>
                </div>
                <StatusRow status={p.status} />
                {p.equippedPassives && p.equippedPassives.length > 0 && (
                  <div className="battle-passive-row">
                    {p.equippedPassives.map((pid) => {
                      const pc = getCard(pid);
                      if (!pc) return null;
                      const art = getCardArtUrl(pid);
                      const bonusText =
                        pid === 'U01'
                          ? '+8 SHD'
                          : pid === 'U04'
                          ? '+1 Aura'
                          : pid === 'U07'
                          ? '+10 HP · +6 BAR'
                          : pid === 'L04'
                          ? '+10 SHD · +10 BAR'
                          : 'Passive';
                      return (
                        <span key={pid} className="battle-passive-chip active" title={pc.desc}>
                          {art && <img src={art} alt={pc.name} className="battle-passive-thumb" />}
                          <strong>✦ {pc.name}</strong>
                          <small>({bonusText})</small>
                        </span>
                      );
                    })}
                  </div>
                )}
                {p.traps.length > 0 && (
                  <div className="status-row">
                    {p.traps.map((t, i) => (
                      <span key={i} className="status-chip" style={{ borderColor: '#a855f7' }}>⚡ {t.name}</span>
                    ))}
                  </div>
                )}
              </div>
            </div>
            <div className="fighter-bars">
              <div className="stat-line">
                <span>❤️</span>
                <div className="bar-track"><div className="bar-fill hp-fill" style={{ width: `${pHpPct}%` }} /></div>
                <strong>{p.hp}/{p.maxHp}</strong>
              </div>
              <div className="dual-def-bars">
                <div className="mini-bar-group">
                  <span>🛡️ {p.shield}</span>
                  <div className="mini-track"><div className="bar-fill shield-fill" style={{ width: `${pShieldPct}%` }} /></div>
                </div>
                <div className="mini-bar-group">
                  <span style={{ color: '#67e8f9' }}>🔮 {p.ward}</span>
                  <div className="mini-track"><div className="bar-fill ward-fill" style={{ width: `${pWardPct}%` }} /></div>
                </div>
              </div>
            </div>
          </div>

          {/* INTERACTIVE REACTION WINDOW (Player Counter / Evade / Guard Interrupt!) */}
          {pendingEnemyAttack && !battle.finished && (() => {
            const reactIndices = getReactiveHandIndices(battle, 'player');
            return (
              <div className="reaction-overlay" style={{ position: 'relative', zIndex: 8 }}>
                <div className="reaction-header">
                  <div>
                    <strong style={{ color: '#fef08a', fontSize: 15 }}>
                      ⚡ จังหวะตอบโต้! — {battle.enemy.name} กำลังโจมตีด้วย [{pendingEnemyAttack.card.name}]!
                    </strong>
                    <div style={{ fontSize: 12, color: '#cbd5e1', marginTop: 2 }}>
                      {pendingEnemyAttack.card.desc} — เลือกการ์ด ป้องกัน / หลบหลีก / โต้กลับ จากมือได้ฟรี (0 AP)!
                    </div>
                  </div>
                  <button className="btn btn-sm btn-danger" onClick={() => handlePlayerReactionChoice(null)}>
                    รับดาเมจตรงๆ (ข้าม)
                  </button>
                </div>

                <div className="reaction-split-row">
                  <div className="reaction-incoming-col">
                    <div className="reaction-col-label" style={{ color: '#fca5a5' }}>⚔️ การ์ดที่ศัตรูกำลังโจมตี</div>
                    <div style={{ width: 168 }}>
                      <CardVisual
                        card={pendingEnemyAttack.card}
                        compact
                        badgeRight="ศัตรู"
                      />
                    </div>
                  </div>
                  <div className="reaction-divider">VS</div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div className="reaction-col-label" style={{ color: '#67e8f9' }}>⚡ การ์ดตอบโต้ของคุณ (ฟรี 0 AP)</div>
                    <div className="reaction-cards-row">
                      {reactIndices.map((hIdx) => {
                        const rc = getCard(battle.player.hand[hIdx].id);
                        const rk = rc.reactionKind ?? (rc.evade ? 'evade' : rc.type === 'counter' ? 'counter' : 'guard');
                        const badge = rk === 'evade' ? '💨 หลบ 100%' : rk === 'counter' ? '⚡ โต้กลับ' : '🛡️ ป้องกัน';
                        return (
                          <div key={`react-${hIdx}`} style={{ width: 168, flexShrink: 0 }}>
                            <CardVisual
                              card={rc}
                              compact
                              playable
                              empowered
                              affinity={getHeroCardAffinity(p.avatar, rc).status}
                              previewLabel={badge}
                              onMouseEnter={() => sfx.playCardHover()}
                              onClick={() => handlePlayerReactionChoice(hIdx)}
                            />
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>
            );
          })()}

          {/* FANNED HAND OR FINISH */}
          {battle.finished ? (
            <div style={{ textAlign: 'center', padding: 14, position: 'relative', zIndex: 4 }}>
              <h3
                style={{
                  color:
                    !isHotseat && battle.winner === 'enemy'
                      ? '#fca5a5'
                      : battle.winner === 'pve_pause' || battle.winner === 'pvp_timeout'
                      ? '#fde047'
                      : '#86efac',
                  marginBottom: 12,
                  fontSize: 20,
                }}
              >
                {battle.winner === 'pve_pause'
                  ? `⏳ ครบ ${battle.maxTurns} เทิร์น — พักศึกชั่วคราว! (HP ศัตรูเหลือ ${battle.enemy.hp}/${battle.enemy.maxHp})`
                  : battle.winner === 'pvp_timeout'
                  ? `⏳ ครบ ${battle.maxTurns} เทิร์น PvP — จบรอบดวล! (${battle.player.name} ${battle.player.hp} HP vs ${battle.enemy.name} ${battle.enemy.hp} HP)`
                  : battle.winner === 'boss_timeout'
                  ? `⏱️ ครบ ${battle.maxTurns} เทิร์นตีบอส!`
                  : isHotseat
                  ? `🏆 ชัยชนะเป็นของ ${battle.winner === 'player' ? battle.player.name : battle.enemy.name}!`
                  : battle.winner === 'player'
                  ? '🏆 ชัยชนะเป็นของคุณ!'
                  : '💀 พ่ายแพ้ในการต่อสู้'}
              </h3>
              {isOnlinePvp && myOnlineSide === 'enemy' ? (
                <div className="pill" style={{ borderColor: '#38bdf8', color: '#7dd3fc', display: 'inline-block', padding: '8px 16px' }}>
                  ⏳ กำลังรอ {battle.player.name} กดดำเนินการต่อ...
                </div>
              ) : (
                <button className="btn btn-roll" onClick={onConclude}>
                  {battle.winner === 'pve_pause' || battle.winner === 'pvp_timeout' ? '⏳ จบรอบ & ส่งเทิร์นถัดไป' : 'ดำเนินการต่อ'}
                </button>
              )}
            </div>
          ) : isOnlinePvp && battle.pendingOnlineReaction ? (() => {
            const pend = battle.pendingOnlineReaction!;
            const atkFighter = battle[pend.attackerSide];
            const defFighter = battle[pend.defenderSide];
            const atkCard = getCard(pend.cardId);
            const iAmDefender = pend.defenderSide === myOnlineSide;
            const reactIndices = getReactiveHandIndices(battle, pend.defenderSide);
            return (
              <div
                style={{
                  textAlign: 'center',
                  padding: '16px 14px',
                  borderRadius: 16,
                  background: 'rgba(30, 14, 18, 0.95)',
                  border: '2px solid rgba(251, 191, 36, 0.85)',
                  position: 'relative',
                  zIndex: 5,
                }}
              >
                <div style={{ fontSize: 13.5, fontWeight: 800, color: '#fde047', marginBottom: 8 }}>
                  ⚡ จังหวะตอบโต้ 0 AP — {atkFighter.name} กำลังโจมตีด้วย [{atkCard.name}]!
                </div>
                {iAmDefender ? (
                  <>
                    <div style={{ display: 'flex', justifyContent: 'center', gap: 10, flexWrap: 'wrap', marginBottom: 10 }}>
                      {reactIndices.map((rIdx) => {
                        const rc = getCard(defFighter.hand[rIdx].id);
                        return (
                          <div key={`or-${rIdx}`} style={{ width: 150, cursor: 'pointer' }} onClick={() => handleOnlineReactionChoice(rIdx)}>
                            <CardVisual card={rc} effectiveAp={0} playable compact />
                          </div>
                        );
                      })}
                    </div>
                    <button className="btn btn-ghost btn-sm" onClick={() => handleOnlineReactionChoice(null)}>
                      ⏭️ ไม่ใช้การ์ดตอบโต้ (รับการโจมตี)
                    </button>
                  </>
                ) : (
                  <p style={{ fontSize: 14, color: '#cbd5e1', margin: '6px 0' }}>
                    ⏳ กำลังรอ <strong style={{ color: '#7dd3fc' }}>{defFighter.name}</strong> เลือกใช้การ์ดตอบโต้ 0 AP บนเครื่องของเขา...
                  </p>
                )}
              </div>
            );
          })() : hotseatHandoffTo ? (
            <div
              style={{
                textAlign: 'center',
                padding: '22px 16px',
                borderRadius: 16,
                background: 'rgba(10, 18, 36, 0.94)',
                border: '2px solid rgba(56, 189, 248, 0.7)',
                position: 'relative',
                zIndex: 5,
              }}
            >
              <div style={{ fontSize: 12, fontWeight: 800, letterSpacing: '0.14em', color: '#38bdf8', marginBottom: 6 }}>
                🔄 HOTSEAT PvP · สลับมือการ์ดผู้เล่น
              </div>
              <h3 style={{ margin: '0 0 8px', fontSize: 20, color: '#fef08a' }}>
                ถึงเทิร์นของ {battle[hotseatHandoffTo].name}!
              </h3>
              <p style={{ fontSize: 13.5, color: '#cbd5e1', marginBottom: 14 }}>
                ซ่อนการ์ดบนมือชั่วคราวเพื่อความเป็นธรรม — กดปุ่มด้านล่างเมื่อส่งหน้าจอให้ <strong>{battle[hotseatHandoffTo].name}</strong> แล้ว
              </p>
              <button
                className="btn btn-roll"
                onClick={() => {
                  sfx.playClick();
                  setHotseatHandoffTo(null);
                }}
              >
                👁️ พร้อมแล้ว — เปิดการ์ดในมือของ {battle[hotseatHandoffTo].name}!
              </button>
            </div>
          ) : pendingHotseatReact ? (() => {
            const defFighter = battle[pendingHotseatReact.defenderSide];
            const atkFighter = battle[pendingHotseatReact.attackerSide];
            const reactIndices = getReactiveHandIndices(battle, pendingHotseatReact.defenderSide);
            return (
              <div
                style={{
                  textAlign: 'center',
                  padding: '16px 14px',
                  borderRadius: 16,
                  background: 'rgba(30, 14, 18, 0.95)',
                  border: '2px solid rgba(251, 191, 36, 0.8)',
                  position: 'relative',
                  zIndex: 5,
                }}
              >
                <div style={{ fontSize: 13, fontWeight: 800, color: '#fde047', marginBottom: 6 }}>
                  ⚡ จังหวะตอบโต้ 0 AP — {atkFighter.name} กำลังโจมตีด้วย [{pendingHotseatReact.card.name}]!
                </div>
                {!pendingHotseatReact.revealed ? (
                  <>
                    <p style={{ fontSize: 13.5, color: '#e2e8f0', marginBottom: 12 }}>
                      ส่งหน้าจอให้ <strong>{defFighter.name}</strong> เพื่อเลือกใช้การ์ด ป้องกัน / หลบหลีก / โต้กลับ ฟรี 0 AP!
                    </p>
                    <button
                      className="btn btn-roll"
                      onClick={() => {
                        sfx.playClick();
                        setPendingHotseatReact({ ...pendingHotseatReact, revealed: true });
                      }}
                    >
                      🛡️ เปิดการ์ดตอบโต้ของ {defFighter.name}
                    </button>
                  </>
                ) : (
                  <>
                    <div style={{ display: 'flex', justifyContent: 'center', gap: 10, flexWrap: 'wrap', marginBottom: 10 }}>
                      {reactIndices.map((rIdx) => {
                        const rc = getCard(defFighter.hand[rIdx].id);
                        return (
                          <div key={`hr-${rIdx}`} style={{ width: 150, cursor: 'pointer' }} onClick={() => handleHotseatReactionChoice(rIdx)}>
                            <CardVisual card={rc} effectiveAp={0} playable compact />
                          </div>
                        );
                      })}
                    </div>
                    <button className="btn btn-ghost btn-sm" onClick={() => handleHotseatReactionChoice(null)}>
                      ⏭️ ไม่ใช้การ์ดตอบโต้ (รับการโจมตี)
                    </button>
                  </>
                )}
              </div>
            );
          })() : (
            <div style={{ position: 'relative', zIndex: 4 }}>
              <div className="fanned-hand">
                {p.hand.map((item, idx) => {
                  const c = getCard(item.id);
                  const cost = getEffectiveAp(battle, actorSide, idx);
                  const playable = isMyTurn && canPlayBattleCard(battle, actorSide, idx);
                  const prev = getCardPreview(battle, actorSide, idx);
                  const mid = (p.hand.length - 1) / 2;
                  const offset = idx - mid;
                  const rot = offset * 3.2;
                  const ty = Math.abs(offset) * 5;
                  return (
                    <div
                      key={`${actorSide}-${item.id}-${idx}`}
                      className="fan-slot"
                      style={{ '--fan-rot': `${rot}deg`, '--fan-y': `${ty}px` } as React.CSSProperties}
                    >
                      <CardVisual
                        card={c}
                        effectiveAp={cost}
                        playable={playable}
                        disabled={!playable}
                        empowered={prev.empowered}
                        affinity={prev.affinity}
                        previewLabel={prev.label}
                        onMouseEnter={() => playable && sfx.playCardHover()}
                        onClick={() => playable && handlePlayCard(idx)}
                      />
                    </div>
                  );
                })}
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 6, gap: 10, flexWrap: 'wrap' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  {confirmSurrender ? (
                    <>
                      <button type="button" className="btn btn-sm btn-danger" onClick={handleSurrender}>
                        ⚠️ ยืนยันยอมแพ้ ({p.name})
                      </button>
                      <button type="button" className="btn btn-sm btn-ghost" onClick={() => setConfirmSurrender(false)}>
                        ✕ ยกเลิก
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      className="btn btn-sm btn-danger"
                      style={{ opacity: 0.9 }}
                      onClick={() => {
                        sfx.playClick();
                        setConfirmSurrender(true);
                      }}
                    >
                      🏳️ ยอมแพ้
                    </button>
                  )}
                  {isOnlinePvp && !isMyTurn && (
                    <span className="pill" style={{ borderColor: '#38bdf8', color: '#7dd3fc', fontSize: 13, fontWeight: 700 }}>
                      🌐 กำลังรอเทิร์นของ {battle[battle.activeSide].name}...
                    </span>
                  )}
                </div>
                <button className="btn btn-roll" disabled={!isMyTurn || battle.activeSide !== actorSide} onClick={handleEndTurn}>
                  ⚔️ END TURN ({isOnlinePvp ? `จบเทิร์น ${p.name}` : isHotseat ? `จบเทิร์น ${p.name}` : 'จบเทิร์น'})
                </button>
              </div>
            </div>
          )}

          <div className="battle-log-strip" style={{ position: 'relative', zIndex: 3 }}>
            {battle.logs.slice(-5).reverse().map((l, i) => (
              <div key={i}>{l}</div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
