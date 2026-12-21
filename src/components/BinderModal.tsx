import React, { useState } from 'react';
import { CARDS, getCard, RARITIES } from '../data/cards';
import { getHeroCardAffinity } from '../data/characters';
import { NODE_MAP } from '../data/world';
import { countSpecialCards, getCardOwner, getCurrentPlayer } from '../engine/gameState';
import { GameState } from '../types/game';
import { sfx } from '../audio/sfx';
import { CardVisual } from './CardVisual';

interface Props {
  state: GameState;
  playerId?: string;
  onUpdate: () => void;
  onClose: () => void;
}

export const BinderModal: React.FC<Props> = ({ state, playerId, onUpdate, onClose }) => {
  const [tab, setTab] = useState<'deck' | 'equipped' | 'spells' | 'vault'>('deck');
  const [filter, setFilter] = useState<string>('ALL');
  const curP = getCurrentPlayer(state);
  const human =
    (playerId ? state.players.find((p) => p.id === playerId) : undefined) ??
    (curP.isHuman ? curP : (state.players.find((p) => p.isHuman) ?? state.players[0]));

  const counts = { PHY: 0, MAG: 0, CMB: 0, OTHER: 0 };
  human.battleDeck.forEach((id) => {
    const a = getCard(id).arch;
    if (a === 'PHY' || a === 'MAG' || a === 'CMB') counts[a]++;
    else counts.OTHER++;
  });

  const deckCounts: Record<string, number> = {};
  human.battleDeck.forEach((id) => (deckCounts[id] = (deckCounts[id] || 0) + 1));
  const legendInDeck = human.battleDeck.filter((id) => getCard(id).rarity === 'legend').length;
  const colCounts: Record<string, number> = {};
  human.collection.forEach((id) => (colCounts[id] = (colCounts[id] || 0) + 1));

  const uniqueColIds = Object.keys(colCounts).filter((id) => filter === 'ALL' || getCard(id).arch === filter);
  const specials = CARDS.filter((c) => c.rarity === 'unique' || c.rarity === 'legend');

  return (
    <div className="modal-backdrop">
      <div className="modal-box binder-grimoire-box">
        <div className="modal-header">
          <div className="modal-title">📘 NEXUS BINDER — สมุดการ์ดแห่ง Journey Nexus Zenith</div>
          <button className="btn btn-sm btn-ghost" onClick={onClose}>ปิด</button>
        </div>

        <div className="tabs">
          <button className={`tab-btn ${tab === 'deck' ? 'active' : ''}`} onClick={() => setTab('deck')}>
            ⚔️ จัดเด็ค ({human.battleDeck.length}/20)
          </button>
          <button className={`tab-btn ${tab === 'equipped' ? 'active' : ''}`} onClick={() => setTab('equipped')}>
            🃏 การ์ดที่ใส่อยู่ ({human.battleDeck.length}/20)
          </button>
          <button className={`tab-btn ${tab === 'spells' ? 'active' : ''}`} onClick={() => setTab('spells')}>
            🎴 Dice & ✨ Magic ({human.dicePocket.length + human.spellPocket.length})
          </button>
          <button className={`tab-btn ${tab === 'vault' ? 'active' : ''}`} onClick={() => setTab('vault')}>
            ★ Collection Vault ({countSpecialCards(human)}/{state.winTarget})
          </button>
        </div>

        {tab === 'equipped' && (() => {
          const equippedIds = Object.keys(deckCounts).filter((id) => filter === 'ALL' || getCard(id).arch === filter);
          return (
            <div className="binder-page" style={{ minHeight: 380 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, flexWrap: 'wrap', gap: 8 }}>
                <div>
                  <strong style={{ color: 'var(--gold-light)', fontSize: 15 }}>
                    🃏 การ์ดที่ใส่อยู่ใน Battle Deck ({human.battleDeck.length}/20 ใบ · ขั้นต่ำ 6 ใบ)
                  </strong>
                  <div style={{ fontSize: 12, color: 'var(--text-dim)', marginTop: 2 }}>
                    ⚔️ PHY: {counts.PHY} | ✨ MAG: {counts.MAG} | ⚙️ CMB: {counts.CMB} | 🛡️ อื่นๆ: {counts.OTHER} | <strong style={{ color: '#f97316' }}>🔥 Legend: {legendInDeck}/2</strong>
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 4 }}>
                  {['ALL', 'PHY', 'MAG', 'CMB', 'UNI'].map((f) => (
                    <button key={f} className={`btn btn-sm ${filter === f ? 'btn-roll' : 'btn-ghost'}`} onClick={() => setFilter(f)}>
                      {f}
                    </button>
                  ))}
                </div>
              </div>
              {equippedIds.length === 0 ? (
                <div style={{ color: 'var(--text-dim)', padding: 18, textAlign: 'center' }}>
                  ไม่มีการ์ดสาย {filter} ที่ใส่อยู่ในเด็ค
                </div>
              ) : (
                <div className="card-grid">
                  {equippedIds.map((id) => {
                    const c = getCard(id);
                    const inDeck = deckCounts[id] || 0;
                    const owned = colCounts[id] || inDeck;
                    const canRemove = inDeck > 0 && human.battleDeck.length > 6;
                    return (
                      <CardVisual
                        key={id}
                        card={c}
                        compact
                        affinity={getHeroCardAffinity(human.avatar, c).status}
                        badgeRight={inDeck > 1 ? `×${inDeck}` : undefined}
                        footerLeft={
                          <span style={{ color: '#6ee7b7', fontWeight: 700 }}>
                            ใส่อยู่ {inDeck}/{owned}
                          </span>
                        }
                        footerRight={
                          <button
                            className={`btn btn-sm ${canRemove ? 'btn-danger' : 'btn-ghost'}`}
                            style={{ padding: '2px 8px', fontSize: 11 }}
                            disabled={!canRemove}
                            onClick={() => {
                              const removeIdx = human.battleDeck.lastIndexOf(id);
                              if (removeIdx !== -1 && human.battleDeck.length > 6) {
                                sfx.playClick();
                                human.battleDeck.splice(removeIdx, 1);
                                onUpdate();
                              }
                            }}
                          >
                            เอาออก
                          </button>
                        }
                      />
                    );
                  })}
                </div>
              )}
            </div>
          );
        })()}

        {tab === 'deck' && (
          <div className="binder-grid">
            <div className="binder-page">
              <div style={{ fontWeight: 700, color: 'var(--gold-light)', marginBottom: 6 }}>
                ⚔️ Battle Deck ({human.battleDeck.length}/20 | ขั้นต่ำ 6)
              </div>
              <div style={{ fontSize: 12, color: 'var(--text-dim)', marginBottom: 6 }}>
                ⚔️ PHY: {counts.PHY} | ✨ MAG: {counts.MAG} | ⚙️ CMB: {counts.CMB} | 🛡️ อื่นๆ: {counts.OTHER} | <strong style={{ color: '#f97316' }}>🔥 Legend: {legendInDeck}/2</strong>
              </div>
              <div style={{ fontSize: 11.5, color: '#fde68a', marginBottom: 10 }}>
                ✦ การ์ด Passive ต้องใส่ไว้ใน Battle Deck จึงจะทำงาน (ไม่ขึ้นมือในฉากต่อสู้ · การ์ด Key/Value ก็ไม่ขึ้นมือตอนสู้)
              </div>
              {human.battleDeck.map((id, idx) => {
                const c = getCard(id);
                return (
                  <div key={`${id}-${idx}`} className="deck-row">
                    <span>
                      <strong style={{ color: RARITIES[c.rarity].color }}>[{c.ap}AP]</strong> {c.name}
                    </span>
                    <button
                      className="btn btn-sm btn-danger"
                      style={{ padding: '2px 9px', fontSize: 11.5 }}
                      disabled={human.battleDeck.length <= 6}
                      onClick={() => {
                        sfx.playClick();
                        human.battleDeck.splice(idx, 1);
                        onUpdate();
                      }}
                    >
                      เอาออก
                    </button>
                  </div>
                );
              })}
            </div>

            <div className="binder-page">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10, flexWrap: 'wrap', gap: 6 }}>
                <strong style={{ color: 'var(--gold-light)' }}>📚 คลังการ์ดต่อสู้ของคุณ</strong>
                <div style={{ display: 'flex', gap: 4 }}>
                  {['ALL', 'PHY', 'MAG', 'CMB', 'UNI'].map((f) => (
                    <button key={f} className={`btn btn-sm ${filter === f ? 'btn-roll' : 'btn-ghost'}`} onClick={() => setFilter(f)}>
                      {f}
                    </button>
                  ))}
                </div>
              </div>
              <div className="card-grid">
                {uniqueColIds.map((id) => {
                  const c = getCard(id);
                  const owned = colCounts[id];
                  const inDeck = deckCounts[id] || 0;
                  const isValueOnly = c.kind === 'value';
                  const legendBlocked = c.rarity === 'legend' && legendInDeck >= 2;
                  const canAdd = !isValueOnly && inDeck < owned && human.battleDeck.length < 20 && !legendBlocked;
                  const canRemove = !isValueOnly && inDeck > 0 && human.battleDeck.length > 6;
                  return (
                    <CardVisual
                      key={id}
                      card={c}
                      compact
                      affinity={getHeroCardAffinity(human.avatar, c).status}
                      footerLeft={
                        <span style={{ color: inDeck > 0 ? '#6ee7b7' : '#94a3b8', fontWeight: 700 }}>
                          {isValueOnly ? `ขาย ${c.sellPrice ?? 150}G` : `ในเด็ค ${inDeck}/${owned}`}
                        </span>
                      }
                      footerRight={
                        isValueOnly ? (
                          <span style={{ fontSize: 11, color: '#fde68a' }}>🗝️ กุญแจ/ขาย</span>
                        ) : (
                          <div style={{ display: 'flex', gap: 4 }}>
                            <button
                              className={`btn btn-sm ${canRemove ? 'btn-danger' : 'btn-ghost'}`}
                              style={{ padding: '2px 7px', fontSize: 11 }}
                              disabled={!canRemove}
                              title={human.battleDeck.length <= 6 ? 'เด็คต้องมีอย่างน้อย 6 ใบ' : 'เอาการ์ดใบนี้ออกจากเด็ค'}
                              onClick={() => {
                                const removeIdx = human.battleDeck.lastIndexOf(id);
                                if (removeIdx !== -1 && human.battleDeck.length > 6) {
                                  sfx.playClick();
                                  human.battleDeck.splice(removeIdx, 1);
                                  onUpdate();
                                }
                              }}
                            >
                              เอาออก
                            </button>
                            <button
                              className={`btn btn-sm ${canAdd ? 'btn-success' : 'btn-ghost'}`}
                              style={{ padding: '2px 7px', fontSize: 11 }}
                              disabled={!canAdd}
                              onClick={() => {
                                sfx.playClick();
                                human.battleDeck.push(id);
                                onUpdate();
                              }}
                            >
                              {legendBlocked ? 'เต็ม 2/2' : 'ใส่เด็ค'}
                            </button>
                          </div>
                        )
                      }
                    />
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {tab === 'spells' && (
          <>
            <h4 style={{ color: 'var(--gold-light)', marginBottom: 8 }}>🎴 Dice Cards ({human.dicePocket.length}/5) — ใช้ได้ 1 ใบในเฟส Roll Dice</h4>
            <div className="card-grid" style={{ marginBottom: 16 }}>
              {human.dicePocket.length === 0 ? (
                <div className="vault-slot-empty">ยังไม่มีการ์ดลูกเต๋า — หาซื้อ 1-6 Step / Double Dice ได้ในร้านค้าเมือง</div>
              ) : (
                human.dicePocket.map((id, i) => {
                  const c = getCard(id);
                  return (
                    <div key={`${id}-${i}`} className={`game-card rarity-${c.rarity}`}>
                      <div className="card-top"><span>🎲 DICE</span><span>{c.doubleDice ? '2d6!' : `${c.steps} ช่อง`}</span></div>
                      <div className="card-name">{c.name}</div>
                      <div className="card-desc">{c.desc}</div>
                    </div>
                  );
                })
              )}
            </div>
            <h4 style={{ color: '#c084fc', marginBottom: 8 }}>✨ Field Magic ({human.spellPocket.length}/5) — Buff / Debuff / Warp / Reactive Defense</h4>
            <div className="card-grid">
              {human.spellPocket.length === 0 ? (
                <div className="vault-slot-empty">ยังไม่มีการ์ดเวทแผนที่ — หาซื้อได้ในร้านค้าเมือง</div>
              ) : (
                human.spellPocket.map((id, i) => {
                  const c = getCard(id);
                  return (
                    <div key={`${id}-${i}`} className={`game-card rarity-${c.rarity}`}>
                      <div className="card-top"><span>📜 {c.spellType?.toUpperCase()}</span><span>{RARITIES[c.rarity].label}</span></div>
                      <div className="card-name">{c.name}</div>
                      <div className="card-desc">{c.desc}</div>
                    </div>
                  );
                })
              )}
            </div>
          </>
        )}

        {tab === 'vault' && (
          <>
            <p style={{ color: 'var(--text-dim)', marginBottom: 12 }}>
              ช่องสะสมการ์ดหายากระดับเกาะ (Specified Slots) — สะสมให้ครบ <strong>{state.winTarget} ใบ</strong> แล้วกลับไปที่{' '}
              <strong>🏛️ Aetherion Capital</strong> เพื่อชนะเกม!
            </p>
            <div className="card-grid">
              {specials.map((c, idx) => {
                const owner = getCardOwner(state, c.id);
                const isMine = owner && owner.id === human.id;
                if (isMine) {
                  return (
                    <CardVisual
                      key={c.id}
                      card={c}
                      badgeRight={`#${String(idx + 1).padStart(2, '0')}`}
                      footerLeft={<span style={{ color: '#86efac' }}>✅ ครอบครองแล้ว</span>}
                    />
                  );
                }
                return (
                  <div key={c.id} className="vault-slot-empty">
                    <div className="vault-slot-num">SLOT #{String(idx + 1).padStart(2, '0')}</div>
                    <div style={{ margin: '6px 0', color: RARITIES[c.rarity].color, fontWeight: 700 }}>{c.name}</div>
                    <div style={{ fontSize: 11 }}>แหล่งที่มา: {c.citySource ? NODE_MAP[c.citySource].name : 'Server Event'}</div>
                    <div style={{ marginTop: 8, fontSize: 11.5, color: owner ? '#fca5a5' : '#94a3b8' }}>
                      {owner ? `ผู้ถือครอง: ${owner.avatar} ${owner.name}` : 'ยังไม่มีใครครอบครอง'}
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>
    </div>
  );
};
