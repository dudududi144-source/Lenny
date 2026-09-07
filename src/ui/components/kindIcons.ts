/* ============================================================
 * Kind icons — one hand-written glyph per GameKind, so a shelf
 * reads as a shelf of DIFFERENT games (the owner's roast: every
 * card in a zone wore the same zone art — a wall of clones).
 * Stroke art in currentColor; the card's --sc tint colors them.
 * ============================================================ */

const S = 'fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"';

const wrap = (inner: string): string =>
  `<svg viewBox="0 0 24 24" aria-hidden="true"><g ${S}>${inner}</g></svg>`;

export const KIND_ICONS: Record<string, string> = {
  /* two overlapping cards, one flipped */
  'memory-pairs': wrap(
    '<rect x="4" y="6.5" width="9.5" height="12" rx="2.4"/><path d="M9.5 4.2 17.6 5.5a2.4 2.4 0 0 1 2 2.7l-1.2 7.6"/><circle cx="8.7" cy="12.5" r="2"/>',
  ),
  /* the golden fish under a magnifier */
  'find-target': wrap(
    '<circle cx="10.5" cy="10.5" r="6.2"/><path d="m15.2 15.2 5 5"/><path d="M7.4 10.5c1.2-1.6 3-2.4 4.6-2.4M7.4 10.5c1.2 1.6 3 2.4 4.6 2.4"/><circle cx="14.6" cy="10.5" r="0.5" fill="currentColor"/>',
  ),
  /* ordered bars (small → large) */
  'sort-order': wrap(
    '<path d="M5 18v-3M10 18v-7M15 18v-5M20 18V6"/>',
  ),
  /* shape and its shadow */
  'match-shadow': wrap(
    '<circle cx="9" cy="9" r="4.6"/><path d="M14.6 19.4h6.2l-3.1-5.4Z" fill="currentColor" stroke="none" opacity="0.55"/>',
  ),
  /* a little drum with sticks */
  'rhythm-tap': wrap(
    '<ellipse cx="12" cy="8.6" rx="7" ry="2.8"/><path d="M5 8.6v6.8c0 1.6 3.1 2.9 7 2.9s7-1.3 7-2.9V8.6"/><path d="m9 2.8 2.2 4M15 2.8l-2.2 4"/>',
  ),
  /* brush with a paint drop */
  'paint-fill': wrap(
    '<path d="M15.5 3.5 20 8l-8.6 8.6a2.7 2.7 0 0 1-3.8-3.8Z"/><path d="M6.4 14.2c-2 .6-3 2-3 4.3 2.3 0 3.7-1 4.3-3"/><path d="M13 6l4.6 4.6"/>',
  ),
  /* a feeling face */
  'emotion-name': wrap(
    '<circle cx="12" cy="12" r="8.2"/><path d="M8.6 10.2v.8M15.4 10.2v.8"/><path d="M8.4 14.6c1 1.4 2.3 2 3.6 2s2.6-.6 3.6-2"/>',
  ),
  /* a letter tile */
  'letter-find': wrap(
    '<rect x="4" y="4" width="16" height="16" rx="3.4"/><path d="M14.6 8.2a3 3 0 1 0 0 7.6M9.4 8.2v7.6"/>',
  ),
  /* slow breath waves */
  'breath-guide': wrap(
    '<circle cx="12" cy="12" r="3.2"/><path d="M12 4.4a7.6 7.6 0 0 1 0 15.2M12 4.4a7.6 7.6 0 0 0 0 15.2" opacity="0.65"/><path d="M12 1.8v1.4M12 20.8v1.4" opacity="0.5"/>',
  ),
  /* free creation: palette + spark */
  'open-create': wrap(
    '<path d="M12 3.6c4.8 0 8.4 3.3 8.4 7.5 0 2.6-2 4.1-4.2 4.1h-1.6c-1.2 0-2 .9-2 1.9 0 .6.3 1 .3 1.6 0 1-.8 1.7-1.9 1.7-4.6 0-7.4-3.6-7.4-8.2C3.6 7.4 7.2 3.6 12 3.6Z"/><circle cx="8.2" cy="10" r="0.6" fill="currentColor"/><circle cx="12" cy="7.8" r="0.6" fill="currentColor"/><circle cx="15.8" cy="10" r="0.6" fill="currentColor"/>',
  ),
  /* echo sequence: soundwave dots */
  'sequence-echo': wrap(
    '<circle cx="5" cy="12" r="1.4" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="2.2" fill="currentColor" stroke="none"/><circle cx="19" cy="12" r="1.4" fill="currentColor" stroke="none"/><path d="M8.4 8.8a4.6 4.6 0 0 1 0 6.4M15.6 8.8a4.6 4.6 0 0 0 0 6.4" opacity="0.7"/>',
  ),
  /* tap-to-count: three lantern dots */
  'count-tap': wrap(
    '<circle cx="6" cy="15" r="1.7"/><circle cx="12" cy="15" r="1.7"/><circle cx="18" cy="15" r="1.7"/><path d="M12 9.6V4.6"/><path d="m9.6 6.8 2.4-2.2 2.4 2.2"/>',
  ),
  /* dotted trail with a star at its end */
  'trace-path': wrap(
    '<path d="M4.4 18.6c3.4-.6 3.8-4.4 7-5.4 2.8-.9 5 .6 8.2-1.8" stroke-dasharray="0.1 3.4"/><path d="m19.6 7.2.8 1.9 2 .3-1.5 1.4.4 2-1.7-1-1.7 1 .4-2-1.5-1.4 2-.3Z" fill="currentColor" stroke="none" transform="translate(-1.5 -1.5) scale(0.82)"/>',
  ),
  /* which pad hid the critter — cups + note */
  'sound-hunt': wrap(
    '<path d="M4.6 10.4h5.6v3.2a2.8 2.8 0 0 1-5.6 0ZM13.8 10.4h5.6v3.2a2.8 2.8 0 0 1-5.6 0Z"/><path d="M10.4 12h3.2"/><path d="M17.4 4.6v3.1M15.9 6.4a1.6 1.6 0 1 0 3 0" opacity="0.8"/>',
  ),
  /* rhyming pair: two speech bubbles */
  'rhyme-pick': wrap(
    '<path d="M4 6.6A2.6 2.6 0 0 1 6.6 4h6.8A2.6 2.6 0 0 1 16 6.6v3A2.6 2.6 0 0 1 13.4 12H8.4L4.8 15v-3A2.6 2.6 0 0 1 4 9.6Z"/><path d="M18.6 9.4h.2A2.2 2.2 0 0 1 21 11.6v2.6a2.2 2.2 0 0 1-2.2 2.2v2.4l-3-2.4h-2.4"/>',
  ),
  /* building syllables: three stacked stones */
  'syllable-build': wrap(
    '<rect x="8.6" y="4" width="6.8" height="4.4" rx="2.2"/><rect x="6" y="10" width="12" height="4.4" rx="2.2"/><rect x="8.6" y="16" width="6.8" height="4.4" rx="2.2"/>',
  ),
  /* the number line: flagged lanterns 1·2·3 */
  'number-line': wrap(
    '<path d="M3.6 19h16.8"/><circle cx="7" cy="14.6" r="2.4"/><circle cx="12" cy="14.6" r="2.4"/><circle cx="17" cy="14.6" r="2.4"/><path d="M7 12.2V6.4l3.4-1.6" opacity="0.65"/>',
  ),
};

/** A card glyph for a spec: its kind's own icon, or a soft default. */
export function kindIcon(kind: string | undefined): string {
  return (kind && KIND_ICONS[kind]) || KIND_ICONS['open-create'];
}
