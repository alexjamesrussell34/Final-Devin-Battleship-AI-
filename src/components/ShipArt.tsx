import type { CSSProperties, ReactNode } from 'react';
import type { ShipName } from '../game/types';

/** One board cell is UNIT wide in the icons' user space, so a ship is length × UNIT. */
const UNIT = 20;
const DETAIL = 'rgba(4, 20, 38, 0.45)';

interface ShipIconProps {
  readonly name: ShipName;
  readonly length: number;
  readonly className?: string;
  readonly style?: CSSProperties;
}

/**
 * Top-down silhouette of a ship, drawn bow-right in `currentColor` so the caller
 * decides the colour (pale in the tray, red once sunk on the board).
 */
export function ShipIcon({ name, length, className, style }: ShipIconProps) {
  const width = length * UNIT;
  return (
    <svg
      className={className}
      style={style}
      viewBox={`0 0 ${width} ${UNIT}`}
      preserveAspectRatio="none"
      aria-hidden="true"
      focusable="false"
    >
      <path d={hull(name, width)} fill="currentColor" />
      {superstructure(name, width)}
    </svg>
  );
}

function hull(name: ShipName, width: number): string {
  if (name === 'Submarine') {
    const radius = UNIT / 2 - 3;
    return [
      `M 6 3`,
      `H ${width - 6}`,
      `a ${radius} ${radius} 0 0 1 0 ${UNIT - 6}`,
      `H 6`,
      `a ${radius} ${radius} 0 0 1 0 -${UNIT - 6}`,
      'Z',
    ].join(' ');
  }
  return [
    `M 3 4`,
    `Q 0.5 ${UNIT / 2} 3 ${UNIT - 4}`,
    `H ${width - 11}`,
    `Q ${width - 1} ${UNIT / 2} ${width - 11} 4`,
    'Z',
  ].join(' ');
}

function superstructure(name: ShipName, width: number): ReactNode {
  switch (name) {
    case 'Carrier':
      return (
        <>
          <rect x={7} y={UNIT / 2 - 1} width={width - 20} height={2} fill={DETAIL} rx={1} />
          <rect x={width * 0.52} y={2} width={9} height={5} fill="currentColor" rx={1} />
          <rect x={width * 0.55} y={0.5} width={2} height={3} fill="currentColor" />
        </>
      );
    case 'Battleship':
      return (
        <>
          <circle cx={width * 0.28} cy={UNIT / 2} r={2.8} fill={DETAIL} />
          <circle cx={width * 0.72} cy={UNIT / 2} r={2.8} fill={DETAIL} />
          <rect x={width * 0.42} y={5} width={8} height={UNIT - 10} fill={DETAIL} rx={1.5} />
          <rect x={width * 0.45} y={1.5} width={2} height={4} fill={DETAIL} />
        </>
      );
    case 'Cruiser':
      return (
        <>
          <circle cx={width * 0.3} cy={UNIT / 2} r={2.6} fill={DETAIL} />
          <rect x={width * 0.48} y={5.5} width={7} height={UNIT - 11} fill={DETAIL} rx={1.5} />
        </>
      );
    case 'Submarine':
      return (
        <>
          <rect x={width * 0.42} y={4} width={9} height={5} fill="currentColor" rx={1.5} />
          <rect x={width * 0.45} y={1} width={1.8} height={4} fill="currentColor" />
          <rect x={10} y={UNIT / 2 - 0.75} width={width - 20} height={1.5} fill={DETAIL} rx={0.75} />
        </>
      );
    case 'Destroyer':
      return (
        <>
          <circle cx={width * 0.26} cy={UNIT / 2} r={2.4} fill={DETAIL} />
          <rect x={width * 0.46} y={5} width={5} height={UNIT - 10} fill={DETAIL} rx={1.5} />
        </>
      );
  }
}
