/* ============================================================
 * EthicsContract — the charter as a test (ROADMAP P4 #13).
 *
 * docs/ETHICS.md §10: "כל שינוי בקוד חייב לעבור מול מסמך זה."
 * Until now that was a human promise. This suite makes it a CI
 * gate: a charter violation can never merge quietly again.
 *
 * What is mechanically checkable in src/:
 *   1. §2#3/§8  — no tracking, no third-party requests: no network
 *      APIs at all (the one same-origin exception is versionWatch,
 *      which fetches THIS app's own version.json, no-store).
 *   2. §2#4/§5 — no dark patterns: no streak/urgency/pressure
 *      vocabulary, no hidden messages by construction (a scan for
 *      the vocabulary of manipulation).
 *   3. §9 — photosensitivity: every glow pulse period in the code
 *      stays far above flash-danger territory (>= 400ms).
 *   4. §9 — audio is silent by default: the sfx bus mutes itself
 *      unless an explicit, remembered choice says otherwise, and
 *      the MusicEngine starts unrun (an explicit toggle turns it on).
 *   5. §5 — encouragement is visible for real: the results
 *      ceremony holds the screen for well over the ~2.5s charter
 *      minimum before any auto-advance.
 *
 * The scanner strips comments first — a banned word in a comment
 * explaining WHY it is banned must not fail the scan.
 * ============================================================ */

import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

/* vitest runs ESM — no __dirname; the suite always runs from the repo root */
const ROOT = process.cwd();

function walk(dir: string): string[] {
  const out: string[] = [];
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    const st = statSync(p);
    if (st.isDirectory()) out.push(...walk(p));
    else if (p.endsWith('.ts')) out.push(p);
  }
  return out;
}

/** Strip line + block comments (string-hostile but fine for a scan). */
function stripComments(src: string): string {
  return src
    .replace(/\/\*[\s\S]*?\*\//g, ' ')
    .replace(/(^|[^:])\/\/[^\n]*/g, '$1 ');
}

function srcFiles(): Array<{ rel: string; code: string }> {
  return walk(join(ROOT, 'src'))
    .filter((p) => !p.includes('__tests__'))
    .map((p) => ({ rel: p.slice(ROOT.length + 1), code: stripComments(readFileSync(p, 'utf-8')) }));
}

describe('EthicsContract — §2#3/§8: zero tracking, zero third-party requests', () => {
  it('no network APIs anywhere in src', () => {
    for (const { code } of srcFiles()) {
      expect(code).not.toMatch(/\bXMLHttpRequest\b/);
      expect(code).not.toMatch(/\bsendBeacon\s*\(/);
      expect(code).not.toMatch(/\bEventSource\s*\(/);
      expect(code).not.toMatch(/\bWebSocket\s*\(/);
      expect(code).not.toMatch(/\bimportScripts\s*\(/);
    }
  });

  it('fetch() appears ONLY in versionWatch, and only same-origin', () => {
    const fetchers = srcFiles().filter(({ code }) => /\bfetch\s*\(/.test(code));
    expect(fetchers.map((f) => f.rel)).toEqual(['src/versionWatch.ts']);
    const code = fetchers[0].code;
    /* the fetched URL is built from BASE_URL — same origin, no host */
    expect(code).not.toMatch(/fetch\s*\(\s*['"`]https?:\/\//);
  });

  it('no external URLs baked into src code (the SVG namespace is an XML id, not a request)', () => {
    for (const { rel, code } of srcFiles()) {
      const stripped = code.replace(/http:\/\/www\.w3\.org\/2000\/svg/g, '');
      expect(stripped, rel).not.toMatch(/https?:\/\//);
    }
  });
});

describe('EthicsContract — §2#4/#5: no dark patterns, no pressure vocabulary', () => {
  it('no streak/urgency/manipulation vocabulary in child-facing code', () => {
    const banned = [
      /dailyStreak/i,
      /day[-_]?streak/i,
      /streak[-_]?day/i,
      /רצף ימים/,
      /subliminal/i,
      /תת[- ]מודע/,
      /limited[-_ ]time/i,
      /act[-_ ]now/i,
      /don'?t miss/i,
      /last chance/i,
    ];
    for (const { rel, code } of srcFiles()) {
      for (const re of banned) {
        expect(re.test(code), `${rel} matches banned pattern ${re}`).toBe(false);
      }
    }
  });
});

describe('EthicsContract — §9: photosensitivity + silent by default', () => {
  it('every glow pulse period stays at or above 400ms', () => {
    for (const { rel, code } of srcFiles()) {
      const re = /periodMs\s*:\s*(\d+)/g;
      let m: RegExpExecArray | null;
      while ((m = re.exec(code)) !== null) {
        expect(Number(m[1]), `${rel} pulse period ${m[1]}ms is too fast`).toBeGreaterThanOrEqual(400);
      }
    }
  });

  it('the sfx bus is muted unless an explicit, remembered choice unmutes it', () => {
    const code = stripComments(readFileSync(join(ROOT, 'src/games/engine/AudioEngine.ts'), 'utf-8'));
    /* the constructor reads the persisted choice; no key -> muted */
    expect(code).toMatch(/getItem\('lenny-muted'\)\s*!==\s*'0'/);
  });

  it('the music engine starts unrun — sound on is an explicit act', () => {
    const code = stripComments(readFileSync(join(ROOT, 'src/audio/MusicEngine.ts'), 'utf-8'));
    expect(code).toMatch(/desiredRunning\s*[:=]\s*false/);
  });
});

describe('EthicsContract — §5: encouragement is visible for real', () => {
  it('the results ceremony holds well beyond the ~2.5s charter floor', () => {
    const code = stripComments(readFileSync(join(ROOT, 'src/games/engine/GameScene.ts'), 'utf-8'));
    /* armCeremony's auto-advance delay (ms) must exceed 2500 */
    const m = code.match(/anim\.after\((\d{3,}),\s*\(\)\s*=>\s*\{\s*\n?\s*if \(this\.tornDown \|\| !ceremony\.isOpen\(\)\) return;/);
    expect(m, 'ceremony auto-advance timer not found').not.toBeNull();
    expect(Number(m![1])).toBeGreaterThanOrEqual(2500);
  });
});
