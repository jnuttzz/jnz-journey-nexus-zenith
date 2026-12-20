import React, { useEffect, useState } from 'react';

interface Props {
  dice: number[];
  total: number;
  bonus?: number;
  label?: string;
  rolling: boolean;
}

const PIP_LAYOUTS: Record<number, number[]> = {
  1: [4],
  2: [0, 8],
  3: [0, 4, 8],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
};

function DieFace({ value, rolling, idx }: { value: number; rolling: boolean; idx: number }) {
  const [displayVal, setDisplayVal] = useState(value);

  useEffect(() => {
    if (!rolling) {
      setDisplayVal(value);
      return;
    }
    const id = window.setInterval(() => {
      setDisplayVal(1 + Math.floor(Math.random() * 6));
    }, 65);
    return () => window.clearInterval(id);
  }, [rolling, value]);

  const pips = PIP_LAYOUTS[Math.max(1, Math.min(6, displayVal))] ?? PIP_LAYOUTS[1];

  return (
    <div className={`lgr-die ${rolling ? 'rolling' : 'landed'} ${idx === 1 ? 'die-second' : ''}`}>
      <div className="lgr-die-inner">
        {Array.from({ length: 9 }, (_, cell) => (
          <span
            key={cell}
            className={`lgr-pip ${pips.includes(cell) ? 'on' : ''} ${displayVal === 1 && cell === 4 ? 'pip-red' : ''}`}
          />
        ))}
      </div>
    </div>
  );
}

export const DiceRollOverlay: React.FC<Props> = ({ dice, total, bonus, label, rolling }) => {
  const isDouble = dice.length === 2 && dice[0] === dice[1];

  return (
    <div className="lgr-dice-overlay" aria-live="polite">
      <div className={`lgr-dice-stage ${rolling ? 'is-rolling' : 'is-landed'}`}>
        <div className="lgr-dice-ring" />
        <div className="lgr-dice-pair">
          {dice.map((v, i) => (
            <DieFace key={i} value={v} rolling={rolling} idx={i} />
          ))}
        </div>

        {!rolling && (
          <div className="lgr-dice-result">
            {isDouble && <div className="lgr-double-tag">⚡ DOUBLE! ⚡</div>}
            <div className="lgr-total-num">
              +{total} <span>ก้าว</span>
            </div>
            {bonus && bonus > 0 ? (
              <div className="lgr-bonus-tag">✨ รวมโบนัส +{bonus} ก้าว</div>
            ) : label ? (
              <div className="lgr-bonus-tag">{label}</div>
            ) : null}
          </div>
        )}
      </div>
    </div>
  );
};
