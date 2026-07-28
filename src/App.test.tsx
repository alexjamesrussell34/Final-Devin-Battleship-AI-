import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import App from './App';

describe('App', () => {
  it('renders the placement screen with the difficulty selector', () => {
    render(<App />);
    expect(screen.getByRole('heading', { name: 'Battleship AI' })).toBeDefined();
    expect(screen.getByRole('radio', { name: /hard/i })).toBeDefined();
    expect(screen.getByRole('radio', { name: /medium/i })).toBeDefined();
    expect(screen.getByRole('radio', { name: /easy/i })).toBeDefined();
    expect(screen.getByRole('button', { name: /start game/i }).getAttribute('disabled')).not.toBeNull();
    expect(screen.queryByLabelText(/seed/i)).toBeNull();
  });

  it('labels every cell of the player grid', () => {
    render(<App />);
    const grid = screen.getByRole('grid', { name: 'Your fleet' });
    expect(within(grid).getAllByRole('gridcell')).toHaveLength(100);
    expect(within(grid).getByRole('gridcell', { name: /^B4, unknown$/ })).toBeDefined();
  });
});
