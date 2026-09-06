/* ============================================================
 * ZoneEvidence — the honesty gate for the evidence ledger
 * (round E, WO-10).
 *
 * docs/ETHICS.md §4: exact language, no false promises. This
 * suite pins the ledger to that language: every zone covered,
 * every EF value from the honest union, and every parent-facing
 * string scanned against a local banned-claims list (Hebrew +
 * English) built straight from the §4 table. A far-transfer
 * claim can no longer sneak into the Parent Lens or the shelf.
 * ============================================================ */

import { describe, it, expect } from 'vitest';
import { ZONES } from '../data/garden';
import {
  ZONE_EVIDENCE,
  EF_LABEL,
  evidenceFor,
  evidenceLine,
  type ExecutiveFunction,
} from '../content/zoneEvidence';

/* niqqud + teamim stripped, dashes → spaces, latin lowercased —
   so a claim cannot hide behind vocalization or punctuation */
function normalize(s: string): string {
  return s
    .replace(/[\u0591-\u05C7]/g, '')
    .replace(/[-\u2013\u2014]/g, ' ')
    .replace(/\s+/g, ' ')
    .toLowerCase();
}

/* The ETHICS §4 claims-language table, as a scanner: Hebrew + English */
const BANNED_CLAIMS: string[] = [
  /* brainwaves / "synchronization" */
  'גלי מוח',
  'סנכרן',
  'סנכרון',
  /* brain improvement / development promises */
  'משפר את המוח',
  'משפר מוח',
  'שיפור המוח',
  'מפתח את המוח',
  'מפתח מוח',
  'פיתוח המוח',
  /* therapy */
  'טיפול',
  'רפואי',
  /* "scientifically proven" */
  'מוכח מדעית',
  'מדעית מוכח',
  'הוכח מדעית',
  /* outcomes / grades */
  'משפר ציונים',
  'שיפור ציונים',
  'מבטיח',
  /* subliminal */
  'תת מודע',
  /* English claim vocabulary */
  'brainwave',
  'entrainment',
  'therapy',
  'therapeutic',
  'treatment',
  'subliminal',
  'scientifically proven',
  'proven',
  'develops the brain',
  'brain training',
  'cure',
  'guaranteed',
  'iq',
];

describe('ZONE_EVIDENCE — full, honest coverage of the garden', () => {
  it('covers exactly the 10 real zones — no gaps, no ghosts', () => {
    expect(ZONE_EVIDENCE).toHaveLength(ZONES.length);
    const ids = ZONE_EVIDENCE.map((e) => e.zone).sort();
    expect(ids).toEqual([...ZONES.map((z) => z.id)].sort());
    expect(new Set(ids).size).toBe(ZONES.length);
  });

  it('every zone id is a real ZoneId of the garden', () => {
    const real = new Set(ZONES.map((z) => z.id as string));
    for (const entry of ZONE_EVIDENCE) {
      expect(real.has(entry.zone as string), `unknown zone id: ${entry.zone}`).toBe(true);
    }
  });

  it('every entry is fully filled (skills, sentence, sources)', () => {
    for (const entry of ZONE_EVIDENCE) {
      expect(entry.skills.length, entry.zone).toBeGreaterThan(0);
      for (const skill of entry.skills) expect(skill.trim().length, entry.zone).toBeGreaterThan(0);
      expect(entry.sentence.trim().length, entry.zone).toBeGreaterThan(0);
      expect(entry.sources.trim().length, entry.zone).toBeGreaterThan(0);
    }
  });

  it('every sentence speaks the practice register — what the child PRACTICES', () => {
    for (const entry of ZONE_EVIDENCE) {
      expect(normalize(entry.sentence).startsWith('כאן מתאמנים'), entry.zone).toBe(true);
    }
  });
});

describe('ZONE_EVIDENCE — the ETHICS §4 claims gate', () => {
  it('no forbidden-claim phrase hides in any Hebrew string', () => {
    for (const entry of ZONE_EVIDENCE) {
      const texts = [...entry.skills, entry.sentence, entry.sources].map(normalize);
      for (const text of texts) {
        for (const banned of BANNED_CLAIMS) {
          if (/[a-z]/.test(banned)) {
            expect(text.includes(banned), `${entry.zone}: "${banned}" in "${text}"`).toBe(false);
          } else {
            expect(text, `${entry.zone}: "${banned}" found`).not.toContain(banned);
          }
        }
      }
    }
  });
});

describe('ZONE_EVIDENCE — executive functions stay in the honest union', () => {
  const ALLOWED: ExecutiveFunction[] = ['inhibition', 'working-memory', 'flexibility'];

  it('every ef value is from the allowed union', () => {
    for (const entry of ZONE_EVIDENCE) {
      for (const ef of entry.ef) {
        expect(ALLOWED, `${entry.zone}: unknown ef "${ef}"`).toContain(ef);
      }
    }
  });

  it('every ef badge has a Hebrew label; every label is filled niqqud Hebrew', () => {
    for (const entry of ZONE_EVIDENCE) {
      for (const ef of entry.ef) {
        expect(EF_LABEL[ef].trim().length, ef).toBeGreaterThan(0);
        expect(/\p{Script=Hebrew}/u.test(EF_LABEL[ef]), ef).toBe(true);
      }
    }
  });
});

describe('evidenceFor / evidenceLine — one source of truth', () => {
  it('looks zones up by their string id and returns undefined for ghosts', () => {
    expect(evidenceFor('memory-hill')?.zone).toBe('memory-hill');
    expect(evidenceFor('no-such-zone')).toBeUndefined();
  });

  it('the shelf line is the zone skills joined — never invented per card', () => {
    expect(evidenceLine('memory-hill')).toBe(evidenceFor('memory-hill')!.skills.join(' · '));
    expect(evidenceLine('no-such-zone')).toBe('');
  });
});
