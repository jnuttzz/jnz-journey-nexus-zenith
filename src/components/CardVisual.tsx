import React from 'react';
import { getCardArtUrl, getCardSprite } from '../data/assets';
import { ARCHETYPES, RARITIES } from '../data/cards';
import { CardAffinityStatus } from '../data/characters';
import { CardDef } from '../types/game';

interface Props {
  card: CardDef;
  effectiveAp?: number;
  playable?: boolean;
  disabled?: boolean;
  empowered?: boolean;
  affinity?: CardAffinityStatus;
  previewLabel?: string;
  badgeRight?: string;
  footerLeft?: React.ReactNode;
  footerRight?: React.ReactNode;
  compact?: boolean;
  style?: React.CSSProperties;
  onClick?: () => void;
  onMouseEnter?: () => void;
}

function getCardRoleBadge(card: CardDef): { icon: string; label: string; bg: string; border: string } {
  if (card.kind === 'value') return { icon: '🗝️', label: 'กุญแจ', bg: 'rgba(161, 98, 7, 0.92)', border: '#fef08a' };
  if (card.kind === 'dice') return { icon: '🎲', label: 'ลูกเต๋า', bg: 'rgba(180, 83, 9, 0.92)', border: '#fde68a' };
  if (card.kind === 'spell') return { icon: '🪄', label: 'เวทแผนที่', bg: 'rgba(126, 34, 206, 0.92)', border: '#d8b4fe' };
  if (card.type === 'attack') return { icon: '⚔️', label: 'โจมตี', bg: 'rgba(220, 38, 38, 0.92)', border: '#fca5a5' };
  if (card.type === 'defense') return { icon: '🛡️', label: 'ป้องกัน', bg: 'rgba(2, 132, 199, 0.92)', border: '#7dd3fc' };
  if (card.type === 'counter') {
    return card.evade
      ? { icon: '💨', label: 'หลบหลีก', bg: 'rgba(5, 150, 105, 0.92)', border: '#6ee7b7' }
      : { icon: '🔄', label: 'โต้กลับ', bg: 'rgba(217, 119, 6, 0.92)', border: '#fde68a' };
  }
  if (card.heal || card.fullHeal) return { icon: '💚', label: 'ฟื้นฟู', bg: 'rgba(22, 163, 74, 0.92)', border: '#86efac' };
  return { icon: '✨', label: 'เสริมพลัง', bg: 'rgba(126, 34, 206, 0.92)', border: '#d8b4fe' };
}

// Bespoke glowing vector card illustration matching our anime dark-fantasy concept art
function CardArtSvg({
  card,
  previewLabel,
  affinity,
}: {
  card: CardDef;
  previewLabel?: string;
  affinity?: CardAffinityStatus;
}) {
  const arch = card.arch;
  const roleBadge = getCardRoleBadge(card);

  const tierColors: Record<CardDef['rarity'], { main: string; glow: string }> = {
    common: { main: '#94A3B8', glow: '#64748B' },
    rare: { main: '#38BDF8', glow: '#2563EB' },
    epic: { main: '#C084FC', glow: '#9333EA' },
    unique: { main: '#F59E0B', glow: '#FEF08A' },
    legend: { main: '#F97316', glow: '#EF4444' },
  };

  const bgGradId = `bg-${card.id}`;
  const accent = tierColors[card.rarity].main;
  const glow = tierColors[card.rarity].glow;
  const artUrl = getCardArtUrl(card.id);
  const spriteUrl = getCardSprite(card);

  return (
    <div className="card-art-frame" style={{ borderColor: accent, boxShadow: `inset 0 0 14px rgba(0,0,0,0.85), 0 0 8px ${glow}40` }}>
      {artUrl ? (
        <>
          <img src={artUrl} alt={card.name} className="card-art-img" loading="lazy" />
          <svg viewBox="0 0 140 84" className="card-art-overlay" aria-hidden="true">
            <rect x="0" y="0" width="140" height="84" fill="none" stroke={accent} strokeOpacity="0.28" strokeWidth="1" />
            {card.kind === 'dice' && (
              <text x="70" y="75" textAnchor="middle" fill="#FEF08A" fontSize="13" fontWeight="800" stroke="#0F172A" strokeWidth="2.5" paintOrder="stroke">
                {card.doubleDice ? 'DOUBLE 2d6' : `${card.steps} STEP`}
              </text>
            )}
            <path d="M3,12 L3,3 L12,3" fill="none" stroke={accent} strokeWidth="1.6" strokeOpacity="0.9" />
            <path d="M128,3 L137,3 L137,12" fill="none" stroke={accent} strokeWidth="1.6" strokeOpacity="0.9" />
            <path d="M3,72 L3,81 L12,81" fill="none" stroke={accent} strokeWidth="1.6" strokeOpacity="0.9" />
            <path d="M128,81 L137,81 L137,72" fill="none" stroke={accent} strokeWidth="1.6" strokeOpacity="0.9" />
          </svg>
        </>
      ) : (
        <svg viewBox="0 0 140 84" className="card-art-svg">
          <defs>
            <radialGradient id={bgGradId} cx="50%" cy="45%" r="65%">
              <stop offset="0%" stopColor={ARCHETYPES[arch].color} stopOpacity="0.45" />
              <stop offset="65%" stopColor="#1e293b" stopOpacity="0.92" />
              <stop offset="100%" stopColor="#090f1d" stopOpacity="1" />
            </radialGradient>
          </defs>
          <rect x="0" y="0" width="140" height="84" fill={`url(#${bgGradId})`} />
          <circle cx="70" cy="42" r="30" fill="none" stroke={accent} strokeOpacity="0.38" strokeWidth="1.3" strokeDasharray="4 3" />
          <circle cx="70" cy="42" r="21" fill={ARCHETYPES[arch].color} fillOpacity="0.14" stroke={accent} strokeOpacity="0.6" strokeWidth="1.2" />

          {/* Real Kenney Tiny-Dungeon Sprite Artwork */}
          <image href={spriteUrl} x="46" y="18" width="48" height="48" className="pixel-art" />

          {/* Dice Value Overlay for Dice Cards */}
          {card.kind === 'dice' && (
            <text x="70" y="75" textAnchor="middle" fill="#FEF08A" fontSize="13" fontWeight="800" stroke="#0F172A" strokeWidth="2.5" paintOrder="stroke">
              {card.doubleDice ? 'DOUBLE 2d6' : `${card.steps} STEP`}
            </text>
          )}

          {/* Corner filigree accents */}
          <path d="M3,12 L3,3 L12,3" fill="none" stroke={accent} strokeWidth="1.6" strokeOpacity="0.85" />
          <path d="M128,3 L137,3 L137,12" fill="none" stroke={accent} strokeWidth="1.6" strokeOpacity="0.85" />
          <path d="M3,72 L3,81 L12,81" fill="none" stroke={accent} strokeWidth="1.6" strokeOpacity="0.85" />
          <path d="M128,81 L137,81 L137,72" fill="none" stroke={accent} strokeWidth="1.6" strokeOpacity="0.85" />
        </svg>
      )}

      <span
        className="card-role-pill"
        style={{ background: roleBadge.bg, borderColor: roleBadge.border }}
      >
        {roleBadge.icon} {roleBadge.label}
      </span>
      {card.limit <= 2 && <span className="card-limit-pill">{card.limit === 1 ? '1/1' : `LIMIT ${card.limit}`}</span>}
      {affinity === 'favored' && (
        <span className="card-affinity-pill favored">▲ +20% ถนัด</span>
      )}
      {affinity === 'weak' && (
        <span className="card-affinity-pill weak">▼ -20% ไม่ถนัด</span>
      )}
      {previewLabel && <span className="card-art-preview">{previewLabel}</span>}
    </div>
  );
}

export const CardVisual: React.FC<Props> = ({
  card,
  effectiveAp,
  playable,
  disabled,
  empowered,
  affinity,
  previewLabel,
  badgeRight,
  footerLeft,
  footerRight,
  compact,
  style,
  onClick,
  onMouseEnter,
}) => {
  const roleBadge = getCardRoleBadge(card);
  const apLabel =
    card.kind === 'value'
      ? '🗝️ KEY'
      : card.kind === 'spell'
      ? 'MAGIC'
      : card.kind === 'dice'
      ? card.doubleDice
        ? '2d6'
        : `${card.steps} STEP`
      : `${effectiveAp ?? card.ap ?? 0} AP`;

  return (
    <div
      className={`game-card rarity-${card.rarity} ${playable ? 'playable' : ''} ${disabled ? 'disabled' : ''} ${
        empowered ? 'empowered' : ''
      } ${affinity === 'favored' ? 'affinity-favored' : affinity === 'weak' ? 'affinity-weak' : ''} ${compact ? 'compact' : ''}`}
      style={style}
      onClick={onClick}
      onMouseEnter={onMouseEnter}
    >
      <div className="card-top">
        <span className="ap-gem">{apLabel}</span>
        <span className="arch-pill" style={{ color: ARCHETYPES[card.arch].color }}>
          {ARCHETYPES[card.arch].icon} {badgeRight ?? card.arch}
        </span>
      </div>

      <CardArtSvg card={card} previewLabel={previewLabel} affinity={affinity} />

      <div className="card-name">{card.name}</div>
      <div className="card-type-line">
        <span className={`tier-pill tier-${card.rarity}`}>{RARITIES[card.rarity].label.toUpperCase()}</span>
        <span style={{ fontWeight: 700, color: roleBadge.border }}>
          {roleBadge.icon} {roleBadge.label}
        </span>
      </div>
      <div className="card-desc">{card.desc}</div>

      {(footerLeft || footerRight) && (
        <div className="card-footer">
          <div>{footerLeft}</div>
          <div>{footerRight}</div>
        </div>
      )}
    </div>
  );
};
