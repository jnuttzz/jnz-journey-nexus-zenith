import React from 'react';

interface Props {
  variant?: 'full' | 'compact' | 'cardback';
  size?: number;
}

export const JnzLogo: React.FC<Props> = ({ variant = 'full', size }) => {
  if (variant === 'cardback') {
    return (
      <img
        src="/assets/ui/jnz_card_back.jpg"
        alt="JNZ Luxury Card Back"
        className="jnz-cardback-art"
        draggable={false}
        style={{
          width: '100%',
          height: '100%',
          objectFit: 'cover',
          display: 'block',
          borderRadius: 6,
        }}
      />
    );
  }

  const emblemSize = size ?? (variant === 'full' ? 148 : 44);
  const emblemImg = (
    <img
      src="/assets/ui/jnz_logo.png"
      alt="JNZ Emblem"
      width={emblemSize}
      height={emblemSize}
      draggable={false}
      className={`jnz-emblem jnz-emblem-${variant}`}
      style={{
        width: emblemSize,
        height: emblemSize,
        objectFit: 'contain',
        filter:
          variant === 'full'
            ? 'drop-shadow(0 0 18px rgba(0, 240, 255, 0.45)) drop-shadow(0 8px 18px rgba(0, 0, 0, 0.78))'
            : 'drop-shadow(0 0 6px rgba(251, 191, 36, 0.45)) drop-shadow(0 2px 5px rgba(0, 0, 0, 0.75))',
      }}
    />
  );

  if (variant === 'compact') {
    return emblemImg;
  }

  return (
    <div className="jnz-full-logo">
      {emblemImg}
      <div className="jnz-subtitle-typo">JOURNEY NEXUS ZENITH</div>
    </div>
  );
};
