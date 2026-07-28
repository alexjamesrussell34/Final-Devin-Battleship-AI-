import { fireEvent, render, screen, within } from '@testing-library/react';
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

  it('draws the logo and a silhouette for every ship in the tray', () => {
    const { container } = render(<App />);
    expect(container.querySelectorAll('.logo-art')).toHaveLength(1);
    expect(container.querySelectorAll('.tray-ship')).toHaveLength(5);
  });

  it('marks the placement layout so a single board can size itself larger', () => {
    const { container } = render(<App />);
    const app = container.querySelector('main');
    expect(app?.className).toContain('app-placement');

    fireEvent.click(screen.getByRole('button', { name: /random/i }));
    fireEvent.click(screen.getByRole('button', { name: /start game/i }));
    expect(app?.className).not.toContain('app-placement');
  });
});
