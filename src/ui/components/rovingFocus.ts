/* ============================================================
   rovingFocus — keyboard roving tabindex for the garden's zone
   grid (round E, WO-08).

   The garden map's zone cards are real <button>s, so Enter and
   Space already work natively. What was missing is INTRA-group
   arrow navigation: a keyboard-only child had to Tab through
   every card (and every locked gate) to cross the garden.

   The W3C APG "grid / list" pattern: ONE card is tabbable
   (tabindex=0), the rest carry tabindex=-1 and receive focus
   through the arrows. Home/End jump to the first/last card.

   RTL honesty: the page (and the desktop grid) is RTL — the
   first column is on the RIGHT. So ArrowRight moves to the
   PREVIOUS card in DOM order and ArrowLeft to the NEXT one;
   ArrowUp/ArrowDown move a whole row (cols per row) at a time.
   On the phone layout (one column) that collapses gracefully:
   all four arrows step one card at a time.

   The move math is pure and unit-tested without a DOM; the two
   DOM probes (which cards exist, how many grid columns render)
   live at the call site (GardenMap).
   ============================================================ */

export type RovingMove = 'prev' | 'next' | 'up' | 'down' | 'first' | 'last';

/**
 * Map a keyboard event's key to a roving move.
 * Returns null for keys that are not roving keys (the caller
 * must not consume those — Tab, Enter, Space stay native).
 */
export function rovingMove(key: string): RovingMove | null {
  switch (key) {
    case 'ArrowRight': /* RTL: the previous card sits to the right */
      return 'prev';
    case 'ArrowLeft': /* RTL: the next card sits to the left */
      return 'next';
    case 'ArrowUp':
      return 'up';
    case 'ArrowDown':
      return 'down';
    case 'Home':
      return 'first';
    case 'End':
      return 'last';
    default:
      return null;
  }
}

/**
 * The next index to focus, or -1 when the move cannot happen
 * (an edge of the list). Never wraps around silently — a child
 * who reaches the end of the garden feels the edge, and Tab
 * still exits the group from there.
 */
export function rovingTarget(move: RovingMove, index: number, count: number, cols: number): number {
  if (count <= 0) return -1;
  const columns = Number.isFinite(cols) && cols >= 1 ? Math.floor(cols) : 1;
  switch (move) {
    case 'prev':
      return index > 0 ? index - 1 : -1;
    case 'next':
      return index < count - 1 ? index + 1 : -1;
    case 'up':
      return index - columns >= 0 ? index - columns : -1;
    case 'down':
      return index + columns < count ? index + columns : -1;
    case 'first':
      return index === 0 ? -1 : 0;
    case 'last':
      return index === count - 1 ? -1 : count - 1;
  }
}

/**
 * The DOM half of the pattern: make exactly one card tabbable.
 * Locked cards stay focusable — a screen reader must find the
 * locked gates (their aria-label already says נָעוּל).
 */
export function applyRovingTabindex(cards: ArrayLike<HTMLElement>, index: number): void {
  const clamped = cards.length > 0 ? Math.min(Math.max(index, 0), cards.length - 1) : 0;
  for (let i = 0; i < cards.length; i++) {
    cards[i].tabIndex = i === clamped ? 0 : -1;
  }
}

/**
 * How many cards sit per visual row: the desktop map is a real
 * CSS grid (media query), the phone map a single column — read
 * the truth from the layout itself instead of duplicating the
 * breakpoints. Anything that is not a multi-track grid is one
 * column.
 */
export function columnsOf(list: HTMLElement, view: Window = window): number {
  const display = view.getComputedStyle(list).display;
  if (!display.includes('grid')) return 1;
  const tracks = view.getComputedStyle(list).gridTemplateColumns.trim().split(/\s+/);
  const real = tracks.filter((t) => t.length > 0 && t !== '0px' && t !== 'none');
  return real.length > 0 ? real.length : 1;
}
