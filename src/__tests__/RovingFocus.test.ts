/* ============================================================
 * RovingFocus — the keyboard walk across the garden's zone
 * cards (round E, WO-08). The move math is pure: keys → moves,
 * moves → next index (RTL-aware, row-aware, edge-honest).
 * ============================================================ */

import { describe, it, expect } from 'vitest';
import { rovingMove, rovingTarget } from '../ui/components/rovingFocus';

describe('rovingMove — keys map to moves', () => {
  it('the four arrows + Home/End are roving keys', () => {
    expect(rovingMove('ArrowRight')).toBe('prev'); /* RTL: right = previous in DOM */
    expect(rovingMove('ArrowLeft')).toBe('next'); /* RTL: left = next in DOM */
    expect(rovingMove('ArrowUp')).toBe('up');
    expect(rovingMove('ArrowDown')).toBe('down');
    expect(rovingMove('Home')).toBe('first');
    expect(rovingMove('End')).toBe('last');
  });

  it('every other key stays native (Tab, Enter, Space, letters)', () => {
    expect(rovingMove('Tab')).toBeNull();
    expect(rovingMove('Enter')).toBeNull();
    expect(rovingMove(' ')).toBeNull();
    expect(rovingMove('a')).toBeNull();
    expect(rovingMove('Shift')).toBeNull();
  });
});

describe('rovingTarget — RTL arrows walk the DOM order honestly', () => {
  const count = 10;
  const cols = 1;

  it('ArrowRight (prev) steps back, and stops at the first card', () => {
    expect(rovingTarget('prev', 3, count, cols)).toBe(2);
    expect(rovingTarget('prev', 0, count, cols)).toBe(-1);
  });

  it('ArrowLeft (next) steps forward, and stops at the last card', () => {
    expect(rovingTarget('next', 3, count, cols)).toBe(4);
    expect(rovingTarget('next', count - 1, count, cols)).toBe(-1);
  });

  it('Home jumps to the first, End to the last', () => {
    expect(rovingTarget('first', 7, count, cols)).toBe(0);
    expect(rovingTarget('last', 2, count, cols)).toBe(9);
    /* already there: an honest no-op */
    expect(rovingTarget('first', 0, count, cols)).toBe(-1);
    expect(rovingTarget('last', 9, count, cols)).toBe(-1);
  });
});

describe('rovingTarget — the desktop grid moves a row at a time', () => {
  const count = 10;
  const cols = 2;

  it('up/down move by columns, never off the grid', () => {
    /* two columns: down = index + 2 */
    expect(rovingTarget('down', 0, count, cols)).toBe(2);
    expect(rovingTarget('down', 7, count, cols)).toBe(9);
    expect(rovingTarget('down', 8, count, cols)).toBe(-1); /* the last row */
    expect(rovingTarget('up', 9, count, cols)).toBe(7);
    expect(rovingTarget('up', 1, count, cols)).toBe(-1); /* the first row */
  });

  it('left/right still walk one card at a time (RTL: right = back)', () => {
    expect(rovingTarget('prev', 4, count, cols)).toBe(3);
    expect(rovingTarget('next', 4, count, cols)).toBe(5);
  });
});

describe('rovingTarget — hostile inputs stay safe', () => {
  it('an empty or bogus list never produces an index', () => {
    expect(rovingTarget('next', 0, 0, 1)).toBe(-1);
    expect(rovingTarget('prev', 0, 0, 1)).toBe(-1);
  });

  it('bogus column counts collapse to a single safe column', () => {
    expect(rovingTarget('down', 0, 3, -5)).toBe(1);
    expect(rovingTarget('down', 0, 3, Number.NaN)).toBe(1);
    expect(rovingTarget('down', 0, 3, 1.9)).toBe(1); /* fractional cols floor to 1 */
  });
});
