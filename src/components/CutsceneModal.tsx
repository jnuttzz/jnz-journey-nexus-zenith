import React, { useState } from 'react';
import { sfx } from '../audio/sfx';
import { CutsceneSlide, getFameRankLabel } from '../data/npcs';

interface Props {
  title: string;
  slides: CutsceneSlide[];
  fame?: number;
  rewardNotice?: string;
  onFinish: () => void;
}

export const CutsceneModal: React.FC<Props> = ({ title, slides, fame, rewardNotice, onFinish }) => {
  const [idx, setIdx] = useState(0);
  if (slides.length === 0) return null;
  const slide = slides[Math.min(idx, slides.length - 1)];
  const isLast = idx >= slides.length - 1;
  const fameInfo = fame !== undefined ? getFameRankLabel(fame) : null;
  const accent = slide.accent || '#00F0FF';

  const handleNext = () => {
    sfx.playClick();
    if (isLast) {
      onFinish();
    } else {
      setIdx(idx + 1);
    }
  };

  return (
    <div className="modal-backdrop" style={{ background: 'rgba(2, 6, 23, 0.86)' }}>
      <div
        className="modal-box"
        style={{
          maxWidth: 720,
          borderColor: accent,
          boxShadow: `0 24px 72px rgba(0,0,0,0.9), 0 0 32px ${accent}44`,
          background: 'linear-gradient(180deg, rgba(15,23,42,0.98), rgba(7,12,26,0.99))',
        }}
      >
        <div className="modal-header" style={{ borderBottomColor: `${accent}44` }}>
          <div className="modal-title" style={{ color: accent, fontSize: 15.5 }}>
            🎬 {title}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            {fameInfo && (
              <span className="pill" style={{ fontSize: 11, borderColor: fameInfo.color, color: fameInfo.color }}>
                🌟 ชื่อเสียง: {fame} · {fameInfo.label}
              </span>
            )}
            <button className="btn btn-sm btn-ghost" onClick={onFinish}>ข้าม ⏭</button>
          </div>
        </div>

        <div style={{ display: 'flex', gap: 18, alignItems: 'center', padding: '14px 4px 18px', flexWrap: 'wrap' }}>
          {slide.portrait ? (
            <img
              src={slide.portrait}
              alt={slide.speaker}
              style={{
                width: 110,
                height: 110,
                borderRadius: 16,
                objectFit: 'cover',
                border: `2.5px solid ${accent}`,
                boxShadow: `0 0 22px ${accent}66`,
                flexShrink: 0,
              }}
            />
          ) : (
            <div
              style={{
                width: 96,
                height: 96,
                borderRadius: 16,
                background: `${accent}18`,
                border: `2px solid ${accent}`,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: 46,
                flexShrink: 0,
                boxShadow: `0 0 18px ${accent}44`,
              }}
            >
              {slide.emoji || '💬'}
            </div>
          )}

          <div style={{ flex: 1, minWidth: 260 }}>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, marginBottom: 6, flexWrap: 'wrap' }}>
              <strong style={{ fontSize: 18, color: accent }}>{slide.speaker}</strong>
              {slide.role && <span style={{ fontSize: 12, color: '#94a3b8' }}>— {slide.role}</span>}
            </div>
            <div
              style={{
                background: 'rgba(2, 6, 23, 0.72)',
                border: `1px solid ${accent}44`,
                borderRadius: 12,
                padding: '14px 16px',
                fontSize: 15,
                lineHeight: 1.7,
                color: '#f8fafc',
                minHeight: 88,
              }}
            >
              {slide.text}
            </div>
            {isLast && rewardNotice && (
              <div
                style={{
                  marginTop: 10,
                  padding: '8px 12px',
                  borderRadius: 9,
                  background: 'rgba(16, 185, 129, 0.16)',
                  border: '1px solid rgba(16, 185, 129, 0.55)',
                  color: '#86efac',
                  fontSize: 13,
                  fontWeight: 600,
                }}
              >
                {rewardNotice}
              </div>
            )}
          </div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: 8, borderTop: '1px solid rgba(148,163,184,0.18)' }}>
          <span style={{ fontSize: 12, color: '#94a3b8' }}>
            ฉากสนทนา {idx + 1} / {slides.length}
          </span>
          <button className="btn btn-roll" onClick={handleNext}>
            {isLast ? '✅ จบบทสนทนา' : 'ถัดไป ▶'}
          </button>
        </div>
      </div>
    </div>
  );
};
