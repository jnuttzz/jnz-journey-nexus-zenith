import React, { useState } from 'react';
import { getCard } from '../data/cards';
import { evaluateDemonSeals, revealNextDemonSeal } from '../data/demonKing';
import { CITY_NPCS } from '../data/npcs';
import { discoverCityQuest, evaluateQuestSteps, getCityQuest, getSecretQuestById } from '../data/quests';
import { NODE_MAP } from '../data/world';
import { buyShopSlot, claimQuest, claimSecretQuest, isQuestReady } from '../engine/boardEngine';
import { countSpecialCards, generateCityShop, getBuyPrice, getCurrentPlayer, getPlayerScore, logEvent, removeCardFromPlayer } from '../engine/gameState';
import { GameState } from '../types/game';
import { sfx } from '../audio/sfx';
import { CardVisual } from './CardVisual';

interface Props {
  state: GameState;
  playerId?: string;
  cityId: string;
  onUpdate: () => void;
  onClose: () => void;
  onEndTurn: () => void;
  onChallengeDemonKing?: () => void;
  onFocusCity?: (cityId: string) => void;
  onTalkNpc?: (cityId: string) => void;
}

export const CityModal: React.FC<Props> = ({ state, playerId, cityId, onUpdate, onClose, onEndTurn, onChallengeDemonKing, onFocusCity, onTalkNpc }) => {
  const [tab, setTab] = useState<'shop' | 'quest' | 'sell' | 'king'>('shop');
  const curP = getCurrentPlayer(state);
  const human =
    (playerId ? state.players.find((p) => p.id === playerId) : undefined) ??
    (curP.isHuman ? curP : (state.players.find((p) => p.isHuman) ?? state.players[0]));
  const city = NODE_MAP[cityId];
  if (!city) return null;

  const isMini = state.activeMiniEventCity === cityId;
  const shop = state.shops[cityId] || [];
  const q = getCityQuest(state, cityId);
  const qEval = q ? evaluateQuestSteps(human, q) : null;
  const qAccepted = q ? human.activeQuests.includes(q.id) : false;
  const qCompleted = q ? human.completedQuests.includes(q.id) : false;
  const hasOtherActiveCityQuest = human.activeQuests.some((id) => !getSecretQuestById(id) && id !== q?.id);
  const qReady = q ? isQuestReady(state, human, city) : false;
  const qCard = q ? getCard(q.rewardCardId) : null;
  const rem = q ? state.cardRemaining[q.rewardCardId] : 0;
  const readySecretQuest = human.activeQuests
    .map((qid) => getSecretQuestById(qid))
    .find((sq) => sq && sq.id !== 'sq_sanctuary_vow' && evaluateQuestSteps(human, sq).allDone);

  return (
    <div className="modal-backdrop">
      <div className="modal-box">
        <div className="modal-header">
          <div>
            <div className="modal-title">
              {city.icon} {city.name} <span style={{ fontSize: 13, color: 'var(--text-dim)' }}>({city.thaiName})</span>
            </div>
            {isMini && city.miniEvent && (
              <div style={{ fontSize: 12, color: '#fde68a', marginTop: 2 }}>
                ✨ Mini-Event: {city.miniEvent.name} — {city.miniEvent.desc}
              </div>
            )}
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button className="btn btn-sm btn-ghost" onClick={onClose}>ปิดหน้าต่าง</button>
            {state.phase === 'CITY_ACTION' && (
              <button className="btn btn-sm btn-roll" onClick={onEndTurn}>✅ จบเทิร์น</button>
            )}
          </div>
        </div>

        {readySecretQuest && (
          <div
            className="panel"
            style={{
              marginBottom: 12,
              borderColor: '#f59e0b',
              background: 'linear-gradient(90deg, rgba(245,158,11,0.18), rgba(16,185,129,0.16))',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 12,
              flexWrap: 'wrap',
            }}
          >
            <div>
              <strong style={{ color: '#fde68a', fontSize: 14 }}>
                ✨ เควสลับสำเร็จแล้ว: [{readySecretQuest.title}]
              </strong>
              <div style={{ fontSize: 12.5, color: '#cbd5e1', marginTop: 2 }}>
                ส่งเควสลับผ่านกิลด์นักผจญภัยประจำเมือง {city.name} เพื่อเปิดรับรางวัลลับ!
              </div>
            </div>
            <button
              className="btn btn-roll"
              onClick={() => {
                if (claimSecretQuest(state, human, readySecretQuest.id)) {
                  sfx.playFanfare();
                  onUpdate();
                }
              }}
            >
              🏆 ส่งเควสลับเปิดรับรางวัล!
            </button>
          </div>
        )}

        <div className="tabs">
          <button className={`tab-btn ${tab === 'shop' ? 'active' : ''}`} onClick={() => setTab('shop')}>🏪 ร้านค้าการ์ด</button>
          {cityId === 'aetherion' && state.demonKing && (
            <button
              className={`tab-btn ${tab === 'king' ? 'active' : ''}`}
              style={{ borderColor: state.demonKing.revealedTrueForm ? '#ef4444' : '#f59e0b', color: state.demonKing.revealedTrueForm ? '#fca5a5' : '#fef08a' }}
              onClick={() => {
                sfx.playClick();
                if (state.demonKing && state.demonKing.seals.every((s) => !s.revealed)) {
                  const first = revealNextDemonSeal(state, human, 'เข้าเฝ้าพระราชาที่ Aetherion Capital');
                  if (first) logEvent(state, `👑 พระราชาทรงใบ้ผนึกแรก [${first.title}]: ${first.desc}`, 'gold');
                  onUpdate();
                }
                setTab('king');
              }}
            >
              {state.demonKing.revealedTrueForm ? '🌋 บัลลังก์ว่างเปล่า' : '👑 เข้าเฝ้าพระราชา'}
            </button>
          )}
          {cityId === 'obsidian' && state.demonKing?.revealedTrueForm && (
            <button
              className={`tab-btn ${tab === 'king' ? 'active' : ''}`}
              style={{ borderColor: '#ef4444', color: '#fca5a5', boxShadow: '0 0 12px rgba(239,68,68,0.4)' }}
              onClick={() => {
                sfx.playClick();
                setTab('king');
              }}
            >
              👹 วิหารจอมมาร (ท้าดวล!)
            </button>
          )}
          {q && qAccepted && (
            <button
              className={`tab-btn ${tab === 'quest' ? 'active' : ''}`}
              onClick={() => {
                sfx.playClick();
                discoverCityQuest(state, cityId);
                setTab('quest');
                onUpdate();
              }}
            >
              📜 ส่งเควสเมือง {qReady ? '🔔' : ''}
            </button>
          )}
          <button className={`tab-btn ${tab === 'sell' ? 'active' : ''}`} onClick={() => setTab('sell')}>💰 ขายการ์ด</button>
          {onTalkNpc && (() => {
            const cityNpc = CITY_NPCS[cityId];
            return (
              <button
                className="tab-btn"
                style={{ borderColor: '#00f0ff', color: '#67e8f9', display: 'inline-flex', alignItems: 'center', gap: 6 }}
                onClick={() => {
                  sfx.playClick();
                  onTalkNpc(cityId);
                }}
              >
                {cityNpc?.portrait && (
                  <img
                    src={cityNpc.portrait}
                    alt={cityNpc.name}
                    style={{ width: 20, height: 20, borderRadius: '50%', objectFit: 'cover', border: `1px solid ${cityNpc.accent}` }}
                  />
                )}
                💬 สนทนา {cityNpc ? cityNpc.name.split(' (')[0] : 'NPC'}
              </button>
            );
          })()}
        </div>

        {tab === 'shop' && (
          <>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <span style={{ color: 'var(--text-dim)', fontSize: 13 }}>
                รีสต็อกใหม่ในอีก {state.shopRefreshCountdown} รอบ | 💰 เงินของคุณ: <strong style={{ color: '#fcd34d' }}>{human.gold} G</strong>
              </span>
              {(() => {
                const rerollCount = human.shopRerollCount ?? 0;
                const rerollCost = 50 * Math.pow(2, rerollCount);
                return (
                  <button
                    className="btn btn-sm btn-ghost"
                    disabled={human.gold < rerollCost}
                    onClick={() => {
                      if (human.gold >= rerollCost) {
                        sfx.playDiceRoll();
                        human.gold -= rerollCost;
                        human.shopRerollCount = rerollCount + 1;
                        human.rerolledCityTurn = true;
                        state.shops[cityId] = generateCityShop(state, city);
                        logEvent(state, `🎲 คุณจ่าย ${rerollCost} G เพื่อ Reroll ร้านค้าเมือง ${city.name} (ครั้งที่ ${rerollCount + 1})`, 'info');
                        onUpdate();
                      }
                    }}
                  >
                    🎲 Reroll ร้านค้า ({rerollCost} G{rerollCount > 0 ? ` · x${Math.pow(2, rerollCount)}` : ''})
                  </button>
                );
              })()}
            </div>
            <div className="card-grid">
              {shop.map((slot, i) => {
                const c = getCard(slot.cardId);
                const price = getBuyPrice(state, human, cityId, c);
                const canBuy = !slot.sold && human.gold >= price && state.cardRemaining[c.id] > 0;
                return (
                  <CardVisual
                    key={i}
                    card={c}
                    disabled={slot.sold}
                    badgeRight={slot.isSpecialty ? '⭐ เมือง' : undefined}
                    footerLeft={<strong style={{ color: '#fcd34d' }}>{price} G</strong>}
                    footerRight={
                      <button
                        className={`btn btn-sm ${canBuy ? 'btn-success' : 'btn-ghost'}`}
                        disabled={!canBuy}
                        onClick={() => {
                          if (buyShopSlot(state, human, cityId, i)) {
                            sfx.playCoin();
                            onUpdate();
                          }
                        }}
                      >
                        {slot.sold ? 'ขายแล้ว' : 'ซื้อการ์ด'}
                      </button>
                    }
                  />
                );
              })}
            </div>
          </>
        )}

        {tab === 'quest' && q && (qAccepted || qCompleted) && qCard && qEval && (
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 220px', gap: 16, alignItems: 'start' }}>
            <div className="panel">
              <h3 style={{ color: 'var(--gold-light)', marginBottom: 6 }}>📜 {q.title}</h3>
              {q.story && (
                <p style={{ fontSize: 13, color: '#cbd5e1', fontStyle: 'italic', marginBottom: 10, lineHeight: 1.55 }}>
                  “{q.story}”
                </p>
              )}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginBottom: 12 }}>
                <strong style={{ fontSize: 12.5, color: '#00f0ff' }}>
                  🎯 เงื่อนไขหลายขั้นตอน ({qEval.completedCount}/{qEval.totalCount} ขั้น):
                </strong>
                {qEval.results.map((r, idx) => (
                  <div
                    key={idx}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 8,
                      padding: '6px 10px',
                      borderRadius: 8,
                      fontSize: 12.5,
                      background: r.done ? 'rgba(16,185,129,0.14)' : 'rgba(15,23,42,0.75)',
                      border: `1px solid ${r.done ? 'rgba(16,185,129,0.55)' : 'rgba(148,163,184,0.25)'}`,
                      color: r.done ? '#86efac' : '#e2e8f0',
                    }}
                  >
                    <span>{r.done ? '✅' : `🔸 ขั้น ${idx + 1}:`} {r.step.label}</span>
                    <strong style={{ color: r.done ? '#34d399' : '#fcd34d', flexShrink: 0 }}>{r.progressText}</strong>
                  </div>
                ))}
              </div>
              {qCompleted ? (
                <p style={{ fontSize: 13, color: 'var(--text-dim)', marginBottom: 14 }}>
                  🎉 รางวัลที่ได้รับ: <strong style={{ color: '#eab308' }}>[{qCard.name}]</strong> {q.rewardGold ? `+ 💰 ${q.rewardGold} G` : ''}
                </p>
              ) : (
                <p style={{ fontSize: 13, color: '#fde68a', marginBottom: 14 }}>
                  🎁 รางวัล: <strong>รางวัลปริศนา (เปิดเผยเมื่อส่งเควสสำเร็จ!)</strong>
                  <br />
                  <span style={{ color: 'var(--text-dim)', fontSize: 12 }}>
                    สถานะโควต้ารางวัลบนเกาะ: เหลือ <strong>{rem}/{qCard.limit}</strong> สิทธิ์
                  </span>
                </p>
              )}
              {qCompleted ? (
                <span className="pill" style={{ borderColor: '#10b981', color: '#6ee7b7' }}>✅ คุณส่งเควสนี้และรับรางวัลเรียบร้อยแล้ว</span>
              ) : rem <= 0 ? (
                <span className="pill">❌ รางวัลของเมืองนี้ถูกผู้เล่นอื่นรับไปแล้ว</span>
              ) : qReady ? (
                <button
                  className="btn btn-roll"
                  onClick={() => {
                    if (claimQuest(state, human, cityId)) {
                      sfx.playFanfare();
                      onUpdate();
                    }
                  }}
                >
                  🏆 ส่งเควสเปิดรับรางวัล!
                </button>
              ) : qAccepted ? (
                <span className="pill">⏳ รับเควสแล้ว — กำลังดำเนินการตามเงื่อนไข</span>
              ) : hasOtherActiveCityQuest ? (
                <span className="pill" style={{ borderColor: '#f59e0b', color: '#fde68a' }}>
                  🔒 คุณมีเควสเมืองที่กำลังทำอยู่แล้ว (รับเควสเมืองได้ทีละ 1 เควส · แยกจากเควสลับ)
                </span>
              ) : (
                <div
                  style={{
                    padding: '10px 12px',
                    borderRadius: 10,
                    background: 'rgba(168,85,247,0.14)',
                    border: '1px solid rgba(168,85,247,0.45)',
                    color: '#e9d5ff',
                    fontSize: 13.5,
                    lineHeight: 1.55,
                  }}
                >
                  🔒 <strong>ไม่สามารถรับเควสโดยตรงในเมืองได้แล้ว!</strong>
                  <br />
                  ออกตามหา <strong>NPC ลับ</strong> หรือ <strong>NPC เมืองที่ออกเดินนอกเมือง</strong> ตามเส้นทางและจุดปริศนาเพื่อสนทนาและรับเควส — เมื่อทำครบเงื่อนไขค่อยกลับมาส่งเควสที่นี่!
                </div>
              )}
            </div>
            {qCompleted ? (
              <CardVisual card={qCard} footerLeft={<span>🎉 ได้รับแล้ว!</span>} />
            ) : (
              <div
                className="panel"
                style={{
                  minHeight: 240,
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  textAlign: 'center',
                  gap: 10,
                  borderColor: 'rgba(245, 158, 11, 0.55)',
                  background: 'radial-gradient(circle at 50% 35%, rgba(245,158,11,0.16), rgba(9,15,29,0.92))',
                }}
              >
                <div style={{ fontSize: 48, filter: 'drop-shadow(0 0 14px rgba(245,158,11,0.75))' }}>🎁</div>
                <strong style={{ color: '#fef08a', fontSize: 15 }}>รางวัลปริศนา</strong>
                <span style={{ fontSize: 12, color: '#94a3b8', lineHeight: 1.5 }}>
                  การ์ดพิเศษและทองรางวัลจะถูกเปิดเผยเมื่อคุณทำเควสครบและกดส่งเควส!
                </span>
              </div>
            )}
          </div>
        )}

        {tab === 'king' && (cityId === 'aetherion' || (cityId === 'obsidian' && state.demonKing?.revealedTrueForm)) && state.demonKing && (() => {
          const dk = state.demonKing;
          const ev = evaluateDemonSeals(human, getPlayerScore(human), countSpecialCards(human), dk);
          const isObsidianTemple = cityId === 'obsidian' && dk.revealedTrueForm;
          const hpPct = Math.round((dk.bossHp / Math.max(1, dk.bossMaxHp)) * 100);
          return (
            <div className="panel" style={{ borderColor: dk.revealedTrueForm ? '#ef4444' : '#f59e0b' }}>
              <div style={{ display: 'flex', gap: 16, alignItems: 'center', marginBottom: 14, flexWrap: 'wrap' }}>
                {dk.revealedTrueForm ? (
                  <img
                    src="/assets/heroes/demon_king.jpg"
                    alt="Demon King Malakor"
                    style={{ width: 92, height: 92, borderRadius: '50%', objectFit: 'cover', border: '2.5px solid #ef4444', boxShadow: '0 0 20px rgba(239,68,68,0.65)' }}
                  />
                ) : (
                  <img
                    src="/assets/npcs/npc_king.jpg"
                    alt="King of Aetherion"
                    style={{ width: 92, height: 92, borderRadius: '50%', objectFit: 'cover', border: '2.5px solid #f59e0b', boxShadow: '0 0 18px rgba(245,158,11,0.55)' }}
                  />
                )}
                <div style={{ flex: 1, minWidth: 220 }}>
                  <h3 style={{ color: dk.revealedTrueForm ? '#fca5a5' : '#fef08a', fontSize: 18, marginBottom: 4 }}>
                    {isObsidianTemple
                      ? '🌋 วิหารจอมมาร — ราชาปีศาจ Malakor'
                      : dk.revealedTrueForm
                      ? '🌋 ราชบัลลังก์ว่างเปล่า — จอมมารหนีไป Obsidian Peak แล้ว!'
                      : '👑 พระราชาแห่งเอเธอเรียน — ภารกิจราชบัลลังก์'}
                  </h3>
                  <p style={{ fontSize: 14.5, color: '#e2e8f0', fontStyle: 'italic', lineHeight: 1.65 }}>
                    {isObsidianTemple
                      ? '“ฮ่าๆๆ! ในที่สุดเจ้าก็ตามมาถึงวิหารจอมมารแห่ง Obsidian Peak จนได้! จงร่วมมือหรือหักหลังคู่แข่งให้พอ แล้วมาวัดพลังกับข้า ราชาปีศาจ Malakor ซะ!”'
                      : dk.revealedTrueForm
                      ? '“ราชบัลลังก์แห่งเอเธอเรียนเหลือเพียงรอยไหม้สีดำ — ราชาปีศาจ Malakor ได้หลบหนีไปยัง 🌋 วิหารจอมมาร ณ Obsidian Peak แล้ว จงเดินทางตามไปปราบมันที่นั่น!”'
                      : ev.allDone
                      ? '“โอ้! เจ้าพิชิตผนึกทั้ง 4 แห่งราชบัลลังก์จนครบแล้วงั้นรึ... จงก้าวเข้ามาใกล้บัลลังก์เพื่อรับพระราชโองการสุดท้ายเถิด!”'
                      : '“ผู้กล้าเอ๋ย... หากเจ้าปรารถนาเกียรติยศสูงสุดแห่งเกาะ Zenith จงออกตามหาและพิชิต 4 ผนึกปริศนาแห่งราชบัลลังก์ให้ครบ แล้วกลับมาเข้าเฝ้าข้าที่นี่...”'}
                  </p>
                </div>
              </div>

              {/* 4 Randomized Secret Seals (closed automatically once Demon King reveals true form!) */}
              {!dk.revealedTrueForm && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginBottom: 14 }}>
                  <strong style={{ fontSize: 13, color: '#00f0ff' }}>
                    🔮 เงื่อนไขราชบัลลังก์ (เงื่อนไขทุกคนเห็นเหมือนกัน · นับความคืบหน้ารายบุคคลของ {human.name}: {ev.completedCount}/{dk.seals.length} ผนึก):
                  </strong>
                  {ev.results.map((r, idx) => (
                    <div
                      key={r.seal.id}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: 8,
                        padding: '7px 11px',
                        borderRadius: 8,
                        fontSize: 12.5,
                        background: r.done ? 'rgba(16,185,129,0.15)' : 'rgba(15,23,42,0.8)',
                        border: `1px solid ${r.done ? 'rgba(16,185,129,0.55)' : r.seal.revealed ? 'rgba(0,240,255,0.35)' : 'rgba(148,163,184,0.22)'}`,
                      }}
                    >
                      {r.seal.revealed || r.done ? (
                        <>
                          <span style={{ color: r.done ? '#86efac' : '#f8fafc' }}>
                            {r.done ? '✅' : `🔸 ผนึก ${idx + 1} (${r.seal.title}):`} {r.seal.desc}
                          </span>
                          <strong style={{ color: r.done ? '#34d399' : '#fcd34d', flexShrink: 0 }}>{r.progressText}</strong>
                        </>
                      ) : (
                        <span style={{ color: '#94a3b8' }}>
                          ❓ <strong>ผนึกปริศนา #{idx + 1} (ยังไม่ค้นพบ)</strong> — สำรวจเมืองใหม่, จุดปริศนา ❓ หรือทำเควสเมืองให้สำเร็จเพื่อหาเบาะแส!
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {/* Persistent Demon King HP Bar (shown once True Form is revealed — open to ALL players!) */}
              {dk.revealedTrueForm && (
                <div style={{ marginBottom: 14, padding: '10px 12px', borderRadius: 10, background: 'rgba(127,29,29,0.28)', border: '1px solid rgba(239,68,68,0.55)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, marginBottom: 5, flexWrap: 'wrap', gap: 6 }}>
                    <strong style={{ color: '#fca5a5' }}>❤️ พลังชีวิตราชาปีศาจ ณ วิหารจอมมาร Obsidian Peak (คงอยู่ร่วมกันทั้งเกาะ):</strong>
                    <strong style={{ color: '#fef08a' }}>{dk.bossHp} / {dk.bossMaxHp} HP</strong>
                  </div>
                  <div className="bar-track" style={{ width: '100%', height: 12 }}>
                    <div className="bar-fill hp-fill" style={{ width: `${hpPct}%` }} />
                  </div>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 8, alignItems: 'center' }}>
                    <span className="pill" style={{ borderColor: '#f97316', color: '#fdba74', fontSize: 11.5 }}>
                      🔥 ต้านทานสถานะเผาไหม้ (Burn Immune)
                    </span>
                    <span className="pill" style={{ borderColor: '#34d399', color: '#86efac', fontSize: 11.5 }}>
                      ⚔️ ปิดเฟสปลดผนึกแล้ว — ผู้เล่นทุกคนเข้าสู้ได้เลย!
                    </span>
                  </div>
                  <div style={{ fontSize: 11.5, color: '#cbd5e1', marginTop: 6 }}>
                    💡 <strong>ร่วมมือหรือหักหลังก็ได้:</strong> ดาเมจที่ทุกคนทำจะลด HP ราชาปีศาจถาวร — <strong>ผู้ที่ปิดฉากสังหารราชาปีศาจได้คนแรกชนะเกมทันที!</strong>
                  </div>
                </div>
              )}

              {isObsidianTemple && onChallengeDemonKing ? (
                <button
                  className="btn btn-danger"
                  style={{ width: '100%', fontSize: 15, padding: '11px 16px' }}
                  onClick={() => {
                    sfx.playDragon();
                    onChallengeDemonKing();
                  }}
                >
                  ⚔️ เปิดศึกโค่นล้ม ราชาปีศาจ Malakor ที่วิหารจอมมาร! (เหลือ {dk.bossHp} HP)
                </button>
              ) : !dk.revealedTrueForm && ev.allDone && onChallengeDemonKing ? (
                <button
                  className="btn btn-roll"
                  style={{ width: '100%', fontSize: 15, padding: '11px 16px' }}
                  onClick={() => {
                    sfx.playFanfare();
                    onChallengeDemonKing();
                  }}
                >
                  👑 เข้าเฝ้าพระราชาเพื่อปลดผนึกทั้ง 4!
                </button>
              ) : dk.revealedTrueForm ? (
                <button
                  className="btn btn-danger"
                  style={{ width: '100%', fontSize: 14.5, padding: '11px 16px' }}
                  onClick={() => {
                    sfx.playClick();
                    if (onFocusCity) onFocusCity('obsidian');
                    else onClose();
                  }}
                >
                  🌋 ตามล่าจอมมารไปยัง Obsidian Peak (วิหารจอมมาร)!
                </button>
              ) : (
                <span className="pill" style={{ borderColor: '#f59e0b', color: '#fde68a', fontSize: 14, padding: '8px 16px' }}>
                  🔒 พิชิตเงื่อนไขให้ครบทั้ง {dk.seals.length} ผนึกก่อน จึงจะได้รับสิทธิ์เข้าเฝ้าพระราชาอย่างเป็นทางการ!
                </span>
              )}
            </div>
          );
        })()}

        {tab === 'sell' && (
          <>
            <p style={{ color: 'var(--text-dim)', fontSize: 13, marginBottom: 10 }}>
              ขายการ์ดปกติคืนร้านได้ 50% · การ์ดล้ำค่า/กุญแจ (🗝️ Value Card) ขายได้ราคาสูงพิเศษ! (แต่ระวังอาจเป็นกุญแจลับ!)
            </p>
            <div className="card-grid">
              {human.collection
                .filter((id) => getCard(id).price > 0)
                .map((id, i) => {
                  const c = getCard(id);
                  const refund = c.sellPrice ?? Math.floor(c.price * 0.5);
                  return (
                    <CardVisual
                      key={`${id}-${i}`}
                      card={c}
                      compact
                      footerLeft={<strong style={{ color: '#fcd34d' }}>+{refund} G</strong>}
                      footerRight={
                        <button
                          className="btn btn-sm btn-danger"
                          disabled={human.collection.length <= 6}
                          onClick={() => {
                            if (removeCardFromPlayer(human, id)) {
                              sfx.playCoin();
                              human.gold += refund;
                              onUpdate();
                            }
                          }}
                        >
                          ขาย
                        </button>
                      }
                    />
                  );
                })}
            </div>
          </>
        )}
      </div>
    </div>
  );
};
