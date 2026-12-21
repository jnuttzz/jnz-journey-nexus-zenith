import React, { useState } from 'react';
import { sfx } from '../audio/sfx';
import { getCard } from '../data/cards';
import { evaluateDemonSeals } from '../data/demonKing';
import { evaluateQuestSteps, getCityQuest, getSecretQuestById, isCityQuestDiscovered, SECRET_NPC_QUESTS } from '../data/quests';
import { CITIES } from '../data/world';
import { claimQuest, claimSecretQuest, isQuestReady } from '../engine/boardEngine';
import { countSpecialCards, getPlayerScore } from '../engine/gameState';
import { GameState } from '../types/game';
import { CardVisual } from './CardVisual';

interface Props {
  state: GameState;
  playerId?: string;
  onUpdate: () => void;
  onFocusCity: (cityId: string) => void;
  onClose: () => void;
}

export const QuestModal: React.FC<Props> = ({ state, playerId, onUpdate, onFocusCity, onClose }) => {
  const [claimedReward, setClaimedReward] = useState<{ title: string; cardId: string; gold: number } | null>(null);
  const human = (playerId ? state.players.find((p) => p.id === playerId) : undefined) ?? state.players[0];
  const questCities = CITIES.filter((c) => !!getCityQuest(state, c.id));
  const activeSecretId = human.activeQuests.find((id) => !!getSecretQuestById(id)) ?? null;
  const activeCityQuestId = human.activeQuests.find((id) => !getSecretQuestById(id)) ?? null;
  const activeSecretQuest = activeSecretId ? getSecretQuestById(activeSecretId) ?? null : null;
  const activeCity = activeCityQuestId
    ? questCities.find((c) => getCityQuest(state, c.id)?.id === activeCityQuestId) ?? null
    : null;
  const activeCityQuest = activeCity ? getCityQuest(state, activeCity.id) ?? null : null;
  const completedSecretCount = SECRET_NPC_QUESTS.filter((sq) => human.completedQuests.includes(sq.id)).length;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-box" style={{ maxWidth: 850 }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="modal-title">📜 QUEST LOG — กระดานเควสประจำเกาะ (สุ่มใหม่ทุกเกม)</div>
          <button className="btn btn-sm btn-ghost" onClick={onClose}>ปิด</button>
        </div>

        {/* REWARD REVEAL BANNER AFTER TURNING IN A QUEST */}
        {claimedReward && (() => {
          const revCard = getCard(claimedReward.cardId);
          return (
            <div
              className="panel"
              style={{
                marginBottom: 16,
                display: 'grid',
                gridTemplateColumns: '1fr 195px',
                gap: 16,
                alignItems: 'center',
                borderColor: '#f59e0b',
                background: 'linear-gradient(135deg, rgba(245,158,11,0.18), rgba(15,23,42,0.95))',
              }}
            >
              <div>
                <div style={{ fontSize: 16, fontWeight: 800, color: '#fef08a', marginBottom: 6 }}>
                  🎉 ส่งเควสสำเร็จ! เปิดเผยรางวัลจาก [{claimedReward.title}]
                </div>
                <p style={{ fontSize: 13.5, color: '#e2e8f0', marginBottom: 10 }}>
                  คุณได้รับ <strong style={{ color: '#f59e0b' }}>[{revCard.name}]</strong>
                  {claimedReward.gold > 0 ? ` + 💰 ${claimedReward.gold} G` : ''}!
                </p>
                <button className="btn btn-sm btn-ghost" onClick={() => setClaimedReward(null)}>
                  รับทราบ
                </button>
              </div>
              <CardVisual card={revCard} compact footerLeft={<span>🎉 รางวัลเควส!</span>} />
            </div>
          );
        })()}

        {/* MAIN VICTORY QUEST: ROYAL AUDIENCE / DEMON KING 3-SEAL TRACKER */}
        {state.demonKing && (() => {
          const dk = state.demonKing;
          const ev = evaluateDemonSeals(human, getPlayerScore(human), countSpecialCards(human), dk);
          return (
            <div className="panel" style={{ marginBottom: 16, borderColor: dk.revealedTrueForm ? '#ef4444' : '#f59e0b', background: 'rgba(15,23,42,0.92)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 4 }}>
                <strong style={{ color: dk.revealedTrueForm ? '#fca5a5' : '#fef08a', fontSize: 15 }}>
                  {dk.revealedTrueForm
                    ? `🌋 เควสหลักชี้ชะตา: ตามไปปราบราชาปีศาจ Malakor ที่วิหารจอมมาร Obsidian Peak (HP ${dk.bossHp}/${dk.bossMaxHp})`
                    : `👑 เควสหลักแห่งราชบัลลังก์: ${dk.seals.length} ผนึกปริศนาของพระราชา (${ev.completedCount}/${dk.seals.length})`}
                </strong>
                <button
                  className="btn btn-sm btn-ghost"
                  onClick={() => { sfx.playClick(); onFocusCity(dk.revealedTrueForm ? 'obsidian' : 'aetherion'); onClose(); }}
                >
                  {dk.revealedTrueForm ? '🌋 ไปวิหารจอมมาร (Obsidian Peak)' : '🏛️ ไป Aetherion Capital'}
                </button>
              </div>
              {dk.revealedTrueForm ? (
                <div style={{ padding: '12px 14px', borderRadius: 10, background: 'rgba(127,29,29,0.26)', border: '1px solid rgba(239,68,68,0.55)' }}>
                  <div style={{ fontSize: 13.5, color: '#fecaca', marginBottom: 8, lineHeight: 1.55 }}>
                    ⚔️ <strong>เฟสปลดผนึกสิ้นสุดลงแล้ว!</strong> ผู้เล่นทุกคนสามารถมุ่งหน้าไปที่ <strong>🌋 วิหารจอมมาร (Obsidian Peak)</strong> เพื่อเปิดศึกโค่นล้ม <strong>ราชาปีศาจ Malakor</strong> ได้ทันที! (ต้านทานสถานะ Burn · ใครสังหารได้คนแรกชนะเกมทันที!)
                  </div>
                  <div className="bar-track" style={{ width: '100%', height: 11 }}>
                    <div className="bar-fill hp-fill" style={{ width: `${Math.round((dk.bossHp / Math.max(1, dk.bossMaxHp)) * 100)}%` }} />
                  </div>
                </div>
              ) : (
                <>
                  <div style={{ fontSize: 12.5, color: '#94a3b8', marginBottom: 10 }}>
                    👤 ความคืบหน้ารายบุคคลของ <strong style={{ color: '#e2e8f0' }}>{human.name}</strong> — ผนึกที่เปิดเผยแล้วทุกคนจะเห็นเงื่อนไขเหมือนกัน แต่ต้องทำภารกิจแยกกันรายคน (ไม่นับรวมกัน)
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 12 }}>
                    {ev.results.map((r, i) => (
                      <div
                        key={r.seal.id}
                        style={{
                          padding: '14px 16px',
                          borderRadius: 12,
                          fontSize: 14.5,
                          lineHeight: 1.55,
                          background: r.done ? 'rgba(16,185,129,0.16)' : 'rgba(9,15,29,0.82)',
                          border: `1.5px solid ${r.done ? 'rgba(16,185,129,0.6)' : 'rgba(245,158,11,0.32)'}`,
                        }}
                      >
                        {r.seal.revealed || r.done ? (
                          <>
                            <div style={{ color: r.done ? '#86efac' : '#fef08a', fontWeight: 800, fontSize: 15.5, marginBottom: 6 }}>
                              {r.done ? '✅' : `🔸 ผนึก ${i + 1}:`} {r.seal.title} ({r.progressText})
                            </div>
                            <div style={{ fontSize: 14, color: '#e2e8f0', lineHeight: 1.55 }}>{r.seal.desc}</div>
                            {r.seal.requiredCardIds && r.seal.requiredCardIds.length > 0 && (
                              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 8 }}>
                                {r.seal.requiredCardIds.map((cid) => {
                                  const owned = human.collection.includes(cid);
                                  return (
                                    <span
                                      key={cid}
                                      className="pill"
                                      style={{
                                        fontSize: 11.5,
                                        borderColor: owned ? '#34d399' : 'rgba(245,158,11,0.45)',
                                        color: owned ? '#86efac' : '#fde68a',
                                        background: owned ? 'rgba(16,185,129,0.18)' : 'rgba(15,23,42,0.75)',
                                      }}
                                    >
                                      {owned ? '✅' : '🗝️'} {getCard(cid).name}
                                    </span>
                                  );
                                })}
                              </div>
                            )}
                          </>
                        ) : (
                          <div style={{ color: '#cbd5e1', fontSize: 14.5 }}>
                            ❓ <strong style={{ color: '#fde68a' }}>ผนึกปริศนา #{i + 1}</strong> — สำรวจเมือง, จุด ❓ หรือทำเควสเพื่อเปิดเบาะแส!
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>
          );
        })()}

        {/* ACTIVE QUESTS SECTION (1 City Quest + 1 Secret Quest simultaneously!) */}
        <div style={{ marginBottom: 18, display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
            <strong style={{ color: 'var(--gold-light)', fontSize: 15 }}>
              🔥 เควสที่กำลังทำอยู่ — เควสเมือง ({activeCityQuest ? '1/1' : '0/1'}) · เควสลับ ({activeSecretQuest ? '1/1' : '0/1'})
            </strong>
            <span style={{ fontSize: 12, color: 'var(--text-dim)' }}>รับพร้อมกันได้: เควสเมือง 1 + เควสลับ 1</span>
          </div>

          {/* SLOT 1: CITY QUEST */}
          {!activeCityQuest || !activeCity ? (
            <div className="vault-slot-empty" style={{ padding: '14px 14px', fontSize: 14 }}>
              🏛️ <strong>สล็อตเควสเมือง (0/1):</strong> ว่าง — ออกตามหา <strong>NPC เมืองที่ออกเดินนอกเมือง</strong> ตามเส้นทางเพื่อรับเควส แล้วนำกลับมาส่งที่เมืองนั้น!
            </div>
          ) : (() => {
            const qEval = evaluateQuestSteps(human, activeCityQuest);
            const pct = Math.min(100, Math.round((qEval.completedCount / Math.max(1, qEval.totalCount)) * 100));
            const ready = isQuestReady(state, human, activeCity);
            const atCity = human.nodeId === activeCity.id;
            const rewardCard = getCard(activeCityQuest.rewardCardId);

            return (
              <div className="panel" style={{ display: 'grid', gridTemplateColumns: '1fr 205px', gap: 16, alignItems: 'center', borderColor: ready ? '#10b981' : '#00f0ff' }}>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4, flexWrap: 'wrap' }}>
                    <span style={{ fontSize: 20 }}>{activeCity.icon}</span>
                    <h3 style={{ color: 'var(--gold-light)', fontSize: 16.5 }}>{activeCityQuest.title}</h3>
                    <span className="pill" style={{ fontSize: 11, borderColor: '#00f0ff', color: '#67e8f9' }}>
                      🏛️ เควสเมือง: {activeCity.name}
                    </span>
                  </div>
                  {activeCityQuest.story && (
                    <p style={{ fontSize: 12.5, color: '#cbd5e1', fontStyle: 'italic', marginBottom: 8 }}>
                      “{activeCityQuest.story}”
                    </p>
                  )}

                  <div style={{ display: 'flex', flexDirection: 'column', gap: 5, marginBottom: 10 }}>
                    {qEval.results.map((r, idx) => (
                      <div
                        key={idx}
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          gap: 8,
                          padding: '5px 9px',
                          borderRadius: 7,
                          fontSize: 12,
                          background: r.done ? 'rgba(16,185,129,0.14)' : 'rgba(15,23,42,0.72)',
                          border: `1px solid ${r.done ? 'rgba(16,185,129,0.5)' : 'rgba(148,163,184,0.22)'}`,
                          color: r.done ? '#86efac' : '#e2e8f0',
                        }}
                      >
                        <span>{r.done ? '✅' : `🔸 ขั้น ${idx + 1}:`} {r.step.label}</span>
                        <strong style={{ color: r.done ? '#34d399' : '#00f0ff', flexShrink: 0 }}>{r.progressText}</strong>
                      </div>
                    ))}
                  </div>

                  <div style={{ marginBottom: 10 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginBottom: 4 }}>
                      <span style={{ color: '#94a3b8' }}>ความคืบหน้ารวม:</span>
                      <strong style={{ color: ready ? '#10b981' : '#00f0ff' }}>
                        สำเร็จแล้ว {qEval.completedCount} / {qEval.totalCount} ขั้นตอน
                      </strong>
                    </div>
                    <div className="bar-track" style={{ width: '100%', height: 9 }}>
                      <div
                        className="bar-fill"
                        style={{
                          width: `${pct}%`,
                          background: ready
                            ? 'linear-gradient(90deg, #059669, #10b981)'
                            : 'linear-gradient(90deg, #0284c7, #00f0ff)',
                        }}
                      />
                    </div>
                  </div>

                  <div style={{ fontSize: 12.5, color: '#fde68a', marginBottom: 10 }}>
                    🎁 รางวัล: <strong>รางวัลปริศนา (เปิดเผยเมื่อส่งเควสสำเร็จ!)</strong>
                  </div>

                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    {ready && (
                      <span className="pill" style={{ borderColor: '#10b981', color: '#6ee7b7' }}>
                        ✅ เงื่อนไขครบ! เดินทางเข้าเมือง {activeCity.name} เพื่อเปิดหน้าต่างเมืองส่งเควส
                      </span>
                    )}
                    <button
                      className="btn btn-sm btn-ghost"
                      onClick={() => {
                        sfx.playClick();
                        onFocusCity(activeCity.id);
                        onClose();
                      }}
                    >
                      🎯 ดูเมือง {activeCity.name} บนแผนที่
                    </button>
                  </div>
                </div>

                <div
                  className="panel"
                  style={{
                    minHeight: 205,
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    textAlign: 'center',
                    gap: 8,
                    borderColor: 'rgba(245, 158, 11, 0.5)',
                    background: 'radial-gradient(circle at 50% 35%, rgba(245,158,11,0.14), rgba(9,15,29,0.92))',
                  }}
                >
                  <div style={{ fontSize: 40 }}>🎁</div>
                  <strong style={{ color: '#fef08a', fontSize: 13.5 }}>รางวัลปริศนา</strong>
                  <span style={{ fontSize: 11, color: '#94a3b8', lineHeight: 1.45 }}>
                    เปิดเผยเมื่อส่งเควสสำเร็จ
                  </span>
                </div>
              </div>
            );
          })()}

          {/* SLOT 2: SECRET NPC QUEST */}
          {!activeSecretQuest ? (
            <div className="vault-slot-empty" style={{ padding: '14px 14px', fontSize: 13 }}>
              ✨ <strong>สล็อตเควสลับ (0/1):</strong> ว่าง — ออกเดินบนช่องทางเดินเพื่อลุ้นพบ <strong>NPC เควสลับ (1%)</strong> แล้วสนทนาให้ถูกใจเพื่อรับภารกิจพิเศษ!
            </div>
          ) : (() => {
            const qEval = evaluateQuestSteps(human, activeSecretQuest);
            const pct = Math.min(100, Math.round((qEval.completedCount / Math.max(1, qEval.totalCount)) * 100));
            const ready = qEval.allDone;

            return (
              <div className="panel" style={{ display: 'grid', gridTemplateColumns: '1fr 205px', gap: 16, alignItems: 'center', borderColor: ready ? '#10b981' : '#f59e0b' }}>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 6, flexWrap: 'wrap' }}>
                    <img
                      src={activeSecretQuest.npcPortrait}
                      alt={activeSecretQuest.npcName}
                      style={{ width: 44, height: 48, borderRadius: 8, objectFit: 'cover', border: '1.5px solid #f59e0b' }}
                    />
                    <div>
                      <h3 style={{ color: '#fef08a', fontSize: 16.5 }}>{activeSecretQuest.title}</h3>
                      <span className="pill" style={{ fontSize: 11, borderColor: '#f59e0b', color: '#fde68a' }}>
                        ✨ เควสลับจาก {activeSecretQuest.npcName}
                      </span>
                    </div>
                  </div>
                  {activeSecretQuest.story && (
                    <p style={{ fontSize: 12.5, color: '#cbd5e1', fontStyle: 'italic', marginBottom: 8 }}>
                      “{activeSecretQuest.story}”
                    </p>
                  )}

                  <div style={{ display: 'flex', flexDirection: 'column', gap: 5, marginBottom: 10 }}>
                    {qEval.results.map((r, idx) => (
                      <div
                        key={idx}
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          gap: 8,
                          padding: '5px 9px',
                          borderRadius: 7,
                          fontSize: 12,
                          background: r.done ? 'rgba(16,185,129,0.14)' : 'rgba(15,23,42,0.72)',
                          border: `1px solid ${r.done ? 'rgba(16,185,129,0.5)' : 'rgba(148,163,184,0.22)'}`,
                          color: r.done ? '#86efac' : '#e2e8f0',
                        }}
                      >
                        <span>{r.done ? '✅' : `🔸 ขั้น ${idx + 1}:`} {r.step.label}</span>
                        <strong style={{ color: r.done ? '#34d399' : '#f59e0b', flexShrink: 0 }}>{r.progressText}</strong>
                      </div>
                    ))}
                  </div>

                  <div style={{ marginBottom: 10 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginBottom: 4 }}>
                      <span style={{ color: '#94a3b8' }}>ความคืบหน้ารวม:</span>
                      <strong style={{ color: ready ? '#10b981' : '#f59e0b' }}>
                        สำเร็จแล้ว {qEval.completedCount} / {qEval.totalCount} ขั้นตอน
                      </strong>
                    </div>
                    <div className="bar-track" style={{ width: '100%', height: 9 }}>
                      <div
                        className="bar-fill"
                        style={{
                          width: `${pct}%`,
                          background: ready
                            ? 'linear-gradient(90deg, #059669, #10b981)'
                            : 'linear-gradient(90deg, #d97706, #f59e0b)',
                        }}
                      />
                    </div>
                  </div>

                  <div style={{ fontSize: 12.5, color: '#fde68a', marginBottom: 10 }}>
                    🎁 รางวัลลับ: <strong>รางวัลปริศนา (เปิดเผยเมื่อส่งเควสสำเร็จ!)</strong>
                  </div>

                  {ready && (
                    <span className="pill" style={{ borderColor: '#10b981', color: '#6ee7b7', display: 'inline-block' }}>
                      {activeSecretQuest.id === 'sq_sanctuary_vow'
                        ? '✅ เงื่อนไขครบ! เดินทางไปที่ ⛪ โบสถ์ใดก็ได้ เพื่อส่งเควสกับบาทหลวงลูเชียน'
                        : '✅ เงื่อนไขครบ! เดินทางเข้า 🏙️ เมืองใดก็ได้ เพื่อส่งเควสลับรับรางวัล'}
                    </span>
                  )}
                </div>

                <div
                  className="panel"
                  style={{
                    minHeight: 205,
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    textAlign: 'center',
                    gap: 8,
                    borderColor: 'rgba(245, 158, 11, 0.5)',
                    background: 'radial-gradient(circle at 50% 35%, rgba(245,158,11,0.14), rgba(9,15,29,0.92))',
                  }}
                >
                  <div style={{ fontSize: 40 }}>🎁</div>
                  <strong style={{ color: '#fef08a', fontSize: 13.5 }}>รางวัลลับปริศนา</strong>
                  <span style={{ fontSize: 11, color: '#94a3b8', lineHeight: 1.45 }}>
                    เปิดเผยเมื่อส่งเควสสำเร็จ
                  </span>
                </div>
              </div>
            );
          })()}
        </div>

        {/* ALL ISLAND CITY QUESTS OVERVIEW (Hidden until player opens that city's Quest panel!) */}
        <div>
          <strong style={{ color: 'var(--gold-light)', fontSize: 14, display: 'block', marginBottom: 8 }}>
            🗺️ เควสประจำเมืองหลักทั้ง 6 แห่ง · ✨ เควสลับสำเร็จแล้ว {completedSecretCount}/{SECRET_NPC_QUESTS.length}
          </strong>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(250px, 1fr))', gap: 10 }}>
            {questCities.map((city) => {
              const q = getCityQuest(state, city.id)!;
              const done = human.completedQuests.includes(q.id);
              const isAct = activeCityQuestId === q.id;
              const discovered = done || isAct || isCityQuestDiscovered(state, city.id);
              const rem = state.cardRemaining[q.rewardCardId];
              const rewardCard = getCard(q.rewardCardId);

              return (
                <div
                  key={city.id}
                  className="panel"
                  style={{
                    borderColor: isAct ? '#00f0ff' : done ? '#10b981' : 'rgba(148,163,184,0.28)',
                    opacity: !done && rem <= 0 ? 0.55 : 1,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 6,
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                    <strong style={{ fontSize: 13.5, color: city.color || 'var(--gold-light)' }}>
                      {city.icon} {city.name}
                    </strong>
                    {done ? (
                      <span className="pill" style={{ fontSize: 10.5, borderColor: '#10b981', color: '#6ee7b7' }}>✅ สำเร็จ</span>
                    ) : isAct ? (
                      <span className="pill" style={{ fontSize: 10.5, borderColor: '#00f0ff', color: '#67e8f9' }}>🔥 กำลังทำ</span>
                    ) : rem <= 0 ? (
                      <span className="pill" style={{ fontSize: 10.5 }}>❌ หมดแล้ว</span>
                    ) : discovered ? (
                      <span className="pill" style={{ fontSize: 10.5, borderColor: '#f59e0b', color: '#fde68a' }}>📜 เปิดเผยแล้ว</span>
                    ) : (
                      <span className="pill" style={{ fontSize: 10.5 }}>🔒 ยังไม่เปิดเผย</span>
                    )}
                  </div>

                  {discovered ? (
                    <>
                      <div style={{ fontSize: 13, fontWeight: 700, color: '#f8fafc' }}>{q.title}</div>
                      <div style={{ fontSize: 11.5, color: 'var(--text-dim)', lineHeight: 1.45 }}>
                        เงื่อนไข {q.steps?.length ?? 1} ขั้นตอน ·{' '}
                        {done ? (
                          <>รางวัลที่ได้รับ: <strong style={{ color: '#eab308' }}>[{rewardCard.name}]</strong></>
                        ) : (
                          <>รางวัล: <strong style={{ color: '#fde68a' }}>🎁 ปริศนา (เปิดเผยเมื่อส่งเควส)</strong></>
                        )}
                      </div>
                    </>
                  ) : (
                    <div style={{ fontSize: 12, color: '#94a3b8', lineHeight: 1.45 }}>
                      ❓ <strong>เควสลับประจำเมือง</strong> — เดินทางไปที่ {city.name} แล้วเปิดแท็บ <em>📜 เควสเมือง</em> เพื่อดูรายละเอียดและรับเควส
                    </div>
                  )}

                  <button
                    className="btn btn-sm btn-ghost"
                    style={{ marginTop: 'auto', fontSize: 11.5 }}
                    onClick={() => {
                      sfx.playClick();
                      onFocusCity(city.id);
                      onClose();
                    }}
                  >
                    🎯 ดูเมืองบนแผนที่
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
