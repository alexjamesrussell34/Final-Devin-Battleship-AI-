import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { Board } from './Board';
import { ResultOverlay } from './Screens';
import type { Ship } from '../game/types';
import { boardView } from '../state/boardView';

const cruiser: Ship = {
  name: 'Cruiser',
  length: 3,
  cells: [
    { row: 4, col: 2 },
    { row: 5, col: 2 },
    { row: 6, col: 2 },
  ],
  hits: 3,
};

describe('sunk ship art', () => {
  it('draws one wreck per sunk ship, positioned over its cells', () => {
    const board = { ships: [cruiser], shots: cruiser.cells };
    const { container } = render(
      <Board
        title="Enemy waters"
        cells={boardView(board, { hideShips: true })}
        interactive={false}
        sunkShips={[cruiser]}
      />,
    );

    const wrecks = container.querySelectorAll('.wreck');
    expect(wrecks).toHaveLength(1);
    const wreck = wrecks[0] as HTMLElement;
    expect(wreck.className).toContain('wreck-vertical');
    expect(wreck.style.top).toBe('calc(6px + 5 * calc(var(--cell) + var(--cell-gap)))');
    expect(wreck.style.left).toBe('calc(6px + 3 * calc(var(--cell) + var(--cell-gap)))');
    expect(wreck.style.height).toBe('calc(3 * var(--cell) + 2 * var(--cell-gap))');
  });

  it('draws no wreck while every ship is afloat', () => {
    const board = { ships: [{ ...cruiser, hits: 1 }], shots: [] };
    const { container } = render(
      <Board title="Your fleet" cells={boardView(board, { hideShips: false })} interactive={false} />,
    );
    expect(container.querySelectorAll('.wreck')).toHaveLength(0);
  });
});

describe('ResultOverlay', () => {
  const props = { playerShots: 17, aiShots: 40, onPlayAgain: () => {}, onDismiss: () => {} };

  it('announces victory across the screen and can be dismissed', () => {
    const onDismiss = vi.fn();
    render(<ResultOverlay {...props} winner="player" onDismiss={onDismiss} />);

    expect(screen.getByRole('alertdialog', { name: /victorious/i })).toBeDefined();
    expect(screen.getByText('You are Victorious!')).toBeDefined();
    fireEvent.click(screen.getByRole('button', { name: /view the boards/i }));
    expect(onDismiss).toHaveBeenCalledOnce();
  });

  it('announces defeat and dismisses on Escape', () => {
    const onDismiss = vi.fn();
    render(<ResultOverlay {...props} winner="ai" onDismiss={onDismiss} />);

    expect(screen.getByText('You Lost')).toBeDefined();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onDismiss).toHaveBeenCalledOnce();
  });
});
