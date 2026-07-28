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

/** A profile is drawn PROFILE_H tall with each board cell PROFILE_UNIT wide. */
const PROFILE_H = 46;
const PROFILE_UNIT = 34;

/**
 * Side profile of a ship class, bow right — recognisable enough to tell a carrier
 * from a destroyer, used in the ship trays, the logo and the result banner.
 */
export function ShipProfile({ name, length, className, style }: ShipIconProps) {
  const w = length * PROFILE_UNIT;
  return (
    <svg
      className={className}
      style={style}
      viewBox={`0 0 ${w} ${PROFILE_H}`}
      aria-hidden="true"
      focusable="false"
    >
      {name === 'Submarine' ? (
        <rect x={6} y={26} width={w - 12} height={14} rx={7} fill="currentColor" />
      ) : (
        <polygon points={`8,26 ${w - 6},26 ${w - 16},40 20,40`} fill="currentColor" />
      )}
      <rect x={4} y={40} width={w - 8} height={3} rx={1.5} fill={DETAIL} />
      {profile(name, w)}
    </svg>
  );
}

function profile(name: ShipName, w: number): ReactNode {
  switch (name) {
    case 'Carrier':
      return (
        <>
          <rect x={2} y={21} width={w - 4} height={6} rx={1} fill="currentColor" />
          <rect x={w * 0.62} y={7} width={w * 0.11} height={14} fill="currentColor" />
          <rect x={w * 0.655} y={0} width={2.5} height={8} fill="currentColor" />
        </>
      );
    case 'Battleship':
      return (
        <>
          <rect x={w * 0.05} y={19} width={w * 0.12} height={2.5} fill="currentColor" />
          <rect x={w * 0.14} y={16} width={w * 0.13} height={10} rx={2} fill="currentColor" />
          <rect x={w * 0.36} y={6} width={w * 0.16} height={20} fill="currentColor" />
          <rect x={w * 0.42} y={0} width={2.5} height={8} fill="currentColor" />
          <rect x={w * 0.38} y={2} width={w * 0.1} height={2} fill="currentColor" />
          <rect x={w * 0.58} y={5} width={w * 0.08} height={21} rx={2} fill="currentColor" />
          <rect x={w * 0.72} y={16} width={w * 0.13} height={10} rx={2} fill="currentColor" />
          <rect x={w * 0.83} y={19} width={w * 0.13} height={2.5} fill="currentColor" />
        </>
      );
    case 'Cruiser':
      return (
        <>
          <rect x={w * 0.34} y={8} width={w * 0.16} height={18} fill="currentColor" />
          <rect x={w * 0.4} y={2} width={2.5} height={7} fill="currentColor" />
          <rect x={w * 0.56} y={8} width={w * 0.07} height={18} rx={2} fill="currentColor" />
          <rect x={w * 0.7} y={17} width={w * 0.14} height={9} rx={2} fill="currentColor" />
          <rect x={w * 0.82} y={20} width={w * 0.14} height={2.5} fill="currentColor" />
        </>
      );
    case 'Submarine':
      return (
        <>
          <rect x={w * 0.42} y={14} width={w * 0.14} height={13} rx={2} fill="currentColor" />
          <rect x={w * 0.47} y={7} width={2} height={8} fill="currentColor" />
        </>
      );
    case 'Destroyer':
      return (
        <>
          <rect x={w * 0.34} y={10} width={w * 0.2} height={16} fill="currentColor" />
          <rect x={w * 0.42} y={4} width={2.5} height={7} fill="currentColor" />
          <rect x={w * 0.6} y={9} width={w * 0.09} height={17} rx={2} fill="currentColor" />
          <rect x={w * 0.74} y={18} width={w * 0.16} height={8} rx={2} fill="currentColor" />
          <rect x={w * 0.87} y={20} width={w * 0.12} height={2.5} fill="currentColor" />
        </>
      );
  }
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
