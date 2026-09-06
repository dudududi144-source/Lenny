#!/usr/bin/env node
/* ============================================================
 * ethics-gate — the charter as a mechanical CI step (round E WO-06).
 *
 * docs/ETHICS.md §10: "כל שינוי בקוד חייב לעבור מול מסמך זה."
 * EthicsContract.test.ts guards the production tree from inside the
 * unit run; THIS script is the standalone gate wired into CI after
 * typecheck and before build, so a charter violation cannot even
 * reach the build. Five scan categories:
 *
 *   1. network      — no network APIs in src (the one same-origin
 *                     exception: versionWatch's own version.json).
 *   2. storage      — every localStorage/sessionStorage key must be
 *                     `lenny`-prefixed AND whitelisted, with a
 *                     justification, in ethics-gate.config.json.
 *   3. dark patterns— no streak/urgency/loot/leaderboard vocabulary
 *                     or co-occurrences; legitimate uses live in the
 *                     config's allowlist with justifications.
 *   4. flicker      — no repeating interval or pulse period fast
 *                     enough to flash (WCAG 2.3.1; >= 3 flashes/sec
 *                     is danger, so periods < 334ms fail and glow
 *                     pulses hold the contract's stricter 400ms).
 *   5. claims       — none of the banned claim phrases (ETHICS §2#2/
 *                     §4, Hebrew + English) in src strings OR docs;
 *                     explicit negations ("It is NOT a medical
 *                     device") are the honest exception.
 *
 * Exit 0 = clean. Exit 1 = violations, printed as a report.
 * The banned phrases and every allowlist entry live in
 * scripts/ethics-gate.config.json — the findings file.
 * ============================================================ */

import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { argv, exit, stdout } from 'node:process';

const SCRIPT_DIR = dirname(fileURLToPath(import.meta.url));
const CONFIG = JSON.parse(readFileSync(join(SCRIPT_DIR, 'ethics-gate.config.json'), 'utf-8'));

/* ---------- CLI: --root <dir> (fixture runs default to the repo) ---------- */

const rootArg = argv.indexOf('--root');
const ROOT = rootArg >= 0 ? resolve(argv[rootArg + 1]) : resolve(SCRIPT_DIR, '..');

/* ---------- file collection ---------- */

function walk(relDir, exts, excludes) {
  const out = [];
  const abs = join(ROOT, relDir);
  if (!existsSync(abs)) return out;
  for (const name of readdirSync(abs)) {
    const rel = relDir ? `${relDir}/${name}` : name;
    if (excludes.some((x) => rel === x || rel.startsWith(`${x}/`))) continue;
    const st = statSync(join(abs, name));
    if (st.isDirectory()) out.push(...walk(rel, exts, excludes));
    else if (exts.some((e) => name.endsWith(e))) out.push(rel);
  }
  return out;
}

function readRepo(rel) {
  return readFileSync(join(ROOT, rel), 'utf-8');
}

/** Strip line + block comments (same string-hostile contract as the
 *  unit contract: a banned word inside a comment explaining WHY it is
 *  banned must not fail the scan). Block comments are blanked char by
 *  char but keep their newlines, so reported file:line stays honest. */
function stripComments(src) {
  return src
    .replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' '))
    .replace(/(^|[^:])\/\/[^\n]*/g, '$1 ');
}

/** Niqqud/teamim off — banned Hebrew phrases must match bare letters. */
function stripNiqqud(src) {
  return src.replace(/[\u0591-\u05C7]/g, '');
}

function lineOf(text, idx) {
  return text.slice(0, idx).split('\n').length;
}

/* ---------- violations ---------- */

const violations = [];
const notes = [];
const seenNotes = new Set();

function violation(category, file, line, rule, match, hint) {
  violations.push({ category, file, line, rule, match, hint });
}

function note(file, line, rule, detail) {
  /* an allowance fires once per (file, rule, detail) — the same
     whitelisted vocabulary at twenty call sites is one audit line,
     not twenty (the config entry remains the source of truth) */
  const key = `${file}:${rule}:${detail}`;
  if (seenNotes.has(key)) return;
  seenNotes.add(key);
  notes.push({ file, line, rule, detail });
}

/* ---------- 1. network ---------- */

function scanNetwork(files) {
  /* every pattern is global: the exec loop below relies on lastIndex
     advancing — a non-global regex here would loop the scan forever */
  const patterns = [
    ['fetch', /\bfetch\s*\(/g],
    ['XMLHttpRequest', /\bXMLHttpRequest\b/g],
    ['WebSocket', /\bnew\s+WebSocket\b/g],
    ['EventSource', /\bnew\s+EventSource\b/g],
    ['sendBeacon', /\bsendBeacon\s*\(/g],
    ['importScripts', /\bimportScripts\s*\(/g],
    ['dynamic-import-of-absolute-url', /\bimport\s*\(\s*['"`]\s*https?:/gi],
    ['absolute-url-literal', /['"`]https?:\/\//gi],
  ];
  const allowedFiles = new Map(CONFIG.network.allowedFiles.map((a) => [a.file, a.justification]));
  const allowedUrls = new Map(CONFIG.network.allowedUrls.map((a) => [a.url, a.justification]));

  for (const rel of files) {
    const code = stripComments(readRepo(rel));
    const allowed = allowedFiles.get(rel);
    for (const [rule, re] of patterns) {
      re.lastIndex = 0;
      let m;
      while ((m = re.exec(code)) !== null) {
        if (rule === 'absolute-url-literal') {
          const url = code.slice(m.index).match(/['"`](https?:\/\/[^'"`\s]+)/i)?.[1] ?? '';
          if (allowedUrls.has(url)) {
            note(rel, lineOf(code, m.index), rule, `allowed URL: ${url} — ${allowedUrls.get(url)}`);
            continue;
          }
        }
        if (allowed) {
          note(rel, lineOf(code, m.index), rule, `allowed file — ${allowed}`);
          continue;
        }
        violation(
          'network', rel, lineOf(code, m.index), rule,
          code.slice(m.index, m.index + 80).split('\n')[0],
          'ETHICS §2#3/§8: zero tracking, zero third-party requests. ' +
            'No network APIs in src — if this is a same-origin necessity, ' +
            'justify it in scripts/ethics-gate.config.json, otherwise delete it.',
        );
      }
    }
  }
}

/* ---------- 2. storage ---------- */

/** First top-level argument source of a get/set/removeItem call. */
function firstArg(code, callStart) {
  let depth = 0;
  let arg = '';
  for (let i = callStart; i < code.length && i < callStart + 400; i++) {
    const ch = code[i];
    if (ch === '(') {
      depth++;
      if (depth > 1) arg += ch; /* nested call kept readable: bestKey(zone) */
      continue; /* the call's own open paren is not part of the argument */
    }
    if (ch === ')') {
      depth--;
      if (depth === 0) break;
      arg += ch;
      continue;
    }
    if (ch === ',' && depth === 1) break;
    arg += ch;
  }
  return arg.trim();
}

/** Resolve a single-hop file-local `const NAME = 'key'` / template. */
function resolveConst(code, name) {
  const re = new RegExp(
    `const\\s+${name.replace(/\$/g, '\\$')}\\b[^\\n]*?=\\s*(['"\`])([\\s\\S]*?)\\1`,
  );
  const m = code.match(re);
  return m ? m[2] : undefined;
}

function scanStorage(files) {
  const callRe = /(?:getItem|setItem|removeItem)\s*\(/g;
  const exact = new Map(CONFIG.storage.allowedKeys.map((a) => [a.key, a.justification]));
  const prefixes = CONFIG.storage.allowedPrefixes.map((a) => [a.prefix, a.justification]);
  const requirePrefix = CONFIG.storage.requireKeyPrefix;

  const checkPrefixGuard = (key, rel, line) => {
    if (requirePrefix && !key.startsWith(requirePrefix)) {
      violation(
        'storage', rel, line, 'foreign-key-prefix', key,
        `Every storage key must start with "${requirePrefix}" — a foreign key is a ` +
          'third-party footprint (ETHICS §2#3/§8) or a typo, never ours.',
      );
    }
  };

  const checkKey = (key, isPrefix, rel, line) => {
    const why = isPrefix
      ? prefixes.find(([p]) => key.startsWith(p))?.[1]
      : exact.get(key);
    if (why) {
      note(rel, line, isPrefix ? 'storage-key-prefix' : 'storage-key', `${key} — ${why}`);
      return;
    }
    violation(
      'storage', rel, line, isPrefix ? 'unwhitelisted-key-prefix' : 'unwhitelisted-key', key,
      'ETHICS §2#3/§8: progress stays on-device, local only. Every storage ' +
        'key must be lenny-prefixed and whitelisted with a justification in ' +
        'scripts/ethics-gate.config.json.',
    );
  };

  for (const rel of files) {
    const code = stripComments(readRepo(rel));
    callRe.lastIndex = 0;
    let m;
    while ((m = callRe.exec(code)) !== null) {
      const arg = firstArg(code, m.index + m[0].indexOf('('));
      const line = lineOf(code, m.index);
      if (/^(['"`])([\s\S]*)\1$/.test(arg)) {
        const raw = arg.slice(1, -1);
        const dyn = raw.split(/\$\{/)[0];
        if (dyn !== raw) {
          checkKey(dyn, true, rel, line);
        } else {
          checkPrefixGuard(raw, rel, line);
          checkKey(raw, false, rel, line);
        }
      } else if (/^[A-Za-z_$][\w$]*$/.test(arg)) {
        const val = resolveConst(code, arg);
        if (val === undefined) {
          note(rel, line, 'storage-key-unresolved', `${arg} — could not resolve statically`);
          continue;
        }
        const dyn = val.split(/\$\{/)[0];
        if (dyn !== val) checkKey(dyn, true, rel, line);
        else {
          checkPrefixGuard(val, rel, line);
          checkKey(val, false, rel, line);
        }
      } else {
        note(rel, line, 'storage-key-unresolved', `${arg} — could not resolve statically`);
      }
    }
    /* dynamic keys built as template literals or concat — a key that
       never appears at a call site still cannot hide */
    for (const tpl of code.matchAll(/`([^`]*)`/g)) {
      if (!/^lenny/i.test(tpl[1])) continue;
      const dyn = tpl[1].split(/\$\{/)[0];
      const line = lineOf(code, tpl.index);
      if (dyn !== tpl[1]) checkKey(dyn, true, rel, line);
      else {
        checkPrefixGuard(dyn, rel, line);
        checkKey(dyn, false, rel, line);
      }
    }
    for (const cat of code.matchAll(/(['"])lenny[^'""]*\1\s*\+/g)) {
      const lit = cat[0].replace(/\s*\+\s*$/, '').replace(/^['"]|['"]$/g, '');
      checkKey(lit, true, rel, lineOf(code, cat.index));
    }
  }
}

/* ---------- 3. dark patterns ---------- */

function scanDarkPatterns(files) {
  const cfg = CONFIG.darkPatterns;
  const allowedByFile = new Map();
  for (const a of cfg.allowed) {
    if (!allowedByFile.has(a.file)) allowedByFile.set(a.file, []);
    allowedByFile.get(a.file).push(a);
  }
  /* built-in co-occurrence rules — the combos the charter names */
  const coRules = [
    ['streak+day', (t) => /\bstreak/i.test(t) && /\b(daily|day)\b/i.test(t),
      'a streak plus day/daily vocabulary reads as day-streak retention (ETHICS §2#6)'],
    ['countdown+pressure', (t) => /\bcountdown/i.test(t) && /\b(force|forced|forces|lose|loss|pressure|urgent|urgency|hurry)\b/i.test(t),
      'a countdown paired with pressure/loss vocabulary is urgency dark-pattern (ETHICS §2#5)'],
    ['random+reward', (t) => /\brandom/i.test(t) && /\b(rewards?|prizes?|loot)\b/i.test(t),
      'randomized rewards are loot-box mechanics (ETHICS §2#5/#6)'],
  ];

  for (const rel of files) {
    const code = stripComments(readRepo(rel));
    const allows = allowedByFile.get(rel) ?? [];

    for (const b of cfg.bannedPatterns) {
      const re = new RegExp(b.pattern, b.flags ?? 'gi');
      let m;
      while ((m = re.exec(code)) !== null) {
        const hit = allows.find((a) => a.pattern && new RegExp(a.pattern, 'i').test(m[0]));
        if (hit) {
          note(rel, lineOf(code, m.index), b.name, `${m[0]} — ${hit.justification}`);
          continue;
        }
        violation(
          'dark-pattern', rel, lineOf(code, m.index), b.name,
          code.slice(m.index, m.index + 80).split('\n')[0],
          `${b.why} If this is genuinely legitimate, whitelist it with a ` +
            'justification in scripts/ethics-gate.config.json — otherwise rename or remove it.',
        );
      }
    }

    for (const [rule, test, why] of coRules) {
      if (!test(code)) continue;
      const hit = allows.find((a) => a.rule === rule);
      if (hit) {
        note(rel, 0, rule, `allowed — ${hit.justification}`);
        continue;
      }
      violation(
        'dark-pattern', rel, 0, rule,
        `${rule} vocabulary co-occurs in this file`,
        `${why} If legitimate, whitelist this file+rule with a justification ` +
          'in scripts/ethics-gate.config.json.',
      );
    }
  }
}

/* ---------- 4. flicker (photosensitivity, WCAG 2.3.1) ---------- */

/** Split the top-level argument list of a call whose '(' sits at idx. */
function splitArgs(code, openParenIdx) {
  const args = [];
  let depth = 0;
  let cur = '';
  for (let i = openParenIdx; i < code.length; i++) {
    const ch = code[i];
    if (ch === '(') {
      depth++;
      if (depth === 1) continue;
    } else if (ch === ')') {
      depth--;
      if (depth === 0) {
        if (cur.trim()) args.push(cur.trim());
        return args;
      }
    } else if (ch === ',' && depth === 1) {
      args.push(cur.trim());
      cur = '';
      continue;
    }
    cur += ch;
  }
  if (cur.trim()) args.push(cur.trim());
  return args;
}

function numericOf(expr, code) {
  if (/^\d[\d_]*$/.test(expr)) return Number(expr.replace(/_/g, ''));
  const id = expr.match(/^[A-Za-z_$][\w$]*$/);
  if (id) {
    const m = code.match(
      new RegExp(`const\\s+${id[0].replace(/\$/g, '\\$')}\\b[^\\n]*?\\b(\\d[\\d_]*)\\b`),
    );
    if (m) return Number(m[1].replace(/_/g, ''));
  }
  return undefined; /* member expressions etc. — unresolved, noted */
}

function scanFlicker(files) {
  const minPulse = CONFIG.flicker.minPulsePeriodMs;
  const minInterval = CONFIG.flicker.minIntervalPeriodMs;
  const allowedByFile = new Map();
  for (const a of CONFIG.flicker.allowed) {
    if (!allowedByFile.has(a.file)) allowedByFile.set(a.file, []);
    allowedByFile.get(a.file).push(a);
  }
  const togglesVisual = (t) =>
    /\.alpha\s*[=+)]|\balpha\s*=|opacity|\.visible\s*=|classList\s*\.\s*(?:add|remove|toggle)\s*\(\s*['"`](?:hidden|visible)/.test(t);

  for (const rel of files) {
    const code = stripComments(readRepo(rel));
    const allowed = allowedByFile.get(rel) ?? [];
    /* the file-level flash test: does THIS file toggle opacity/alpha/
       visibility? a fast tick in a file with no visual toggles is not
       a flash driver (an audio scheduler, a cull pass, a diary beat) */
    const flashes = togglesVisual(code);

    /* glow/pulse periods hold the contract's 400ms floor */
    for (const m of code.matchAll(/(?:periodMs|PULSE_PERIOD|PULSE_MS)\s*[:=]\s*(\d+)/g)) {
      const ms = Number(m[1]);
      if (ms >= minPulse) continue;
      violation(
        'flicker', rel, lineOf(code, m.index), 'pulse-period-too-fast', `${ms}ms`,
        `Glow pulses must hold >= ${minPulse}ms — WCAG 2.3.1 photosensitivity ` +
          '(ETHICS §9). Slow the period or remove the pulse.',
      );
    }

    /* repeating intervals faster than ~3Hz that share a file with
       visual toggles are flash drivers; one-shot transitions (after/
       setTimeout) are not flashes and are deliberately not scanned */
    for (const m of code.matchAll(/(?:window\.)?setInterval\s*\(/g)) {
      const open = m.index + m[0].indexOf('(');
      const args = splitArgs(code, open);
      if (args.length === 0) continue;
      const ms = numericOf(args[args.length - 1], code);
      if (ms === undefined) {
        note(rel, lineOf(code, m.index), 'interval-period-unresolved',
          `setInterval period "${args[args.length - 1]}" could not be resolved statically`);
        continue;
      }
      if (ms >= minInterval || !flashes) continue;
      const hit = allowed.find((a) => a.rule === 'fast-interval');
      if (hit) {
        note(rel, lineOf(code, m.index), 'fast-interval', `${ms}ms — ${hit.justification}`);
        continue;
      }
      violation(
        'flicker', rel, lineOf(code, m.index), 'fast-interval', `${ms}ms`,
        `A repeating interval under ${minInterval}ms (>3Hz) inside a file that ` +
          'toggles opacity/visibility is a flash driver (WCAG 2.3.1, ETHICS §9). ' +
          'Slow it down, decouple it from visual toggles, or whitelist with a justification.',
      );
    }
  }
}

/* ---------- 5. banned claims ---------- */

function scanClaims(files) {
  const cfg = CONFIG.bannedClaims;
  const allowedFiles = new Map(cfg.allowedFiles.map((a) => [a.file, a.justification]));
  const negateEn = new RegExp(cfg.negationTokens.en, 'i');
  const negateHe = new RegExp(cfg.negationTokens.he, '');

  for (const rel of files) {
    const raw = readRepo(rel);
    const isDocs = rel.endsWith('.md');
    const text = isDocs ? raw : stripComments(raw);
    const plain = stripNiqqud(text);
    const fileAllowed = allowedFiles.get(rel);

    const scan = (list, label) => {
      for (const pattern of list) {
        const re = new RegExp(pattern, 'gi');
        let m;
        while ((m = re.exec(plain)) !== null) {
          const line = lineOf(plain, m.index);
          const lineText = plain.split('\n')[line - 1] ?? '';
          const negated = negateEn.test(lineText) || negateHe.test(lineText);
          if (negated) {
            note(rel, line, `claim:${label}`, `negated disclaimer — "${m[0]}"`);
            continue;
          }
          if (fileAllowed) {
            note(rel, line, `claim:${label}`, `"${m[0]}" — ${fileAllowed}`);
            continue;
          }
          violation(
            'claims', rel, line, `claim:${label}`, m[0],
            'ETHICS §2#2/§4: no medical, therapeutic, brain-improvement or ' +
              'brainwave claims — in code strings or in docs. State what the ' +
              'product IS (a calm play ritual), never what it "fixes".',
          );
        }
      }
    };
    scan(cfg.en, 'en');
    scan(cfg.he, 'he');
  }
}

/* ---------- main ---------- */

const srcExts = CONFIG.scan.srcExtensions;
const srcFiles = CONFIG.scan.srcDirs.flatMap((d) => walk(d, srcExts, CONFIG.scan.excludes));
const docFiles = CONFIG.scan.docs
  .flatMap((d) => (existsSync(join(ROOT, d)) && statSync(join(ROOT, d)).isDirectory()
    ? walk(d, ['.md'], CONFIG.scan.excludes)
    : (existsSync(join(ROOT, d)) ? [d] : [])));

scanNetwork(srcFiles);
scanStorage(srcFiles);
scanDarkPatterns(srcFiles);
scanFlicker(srcFiles);
scanClaims([...srcFiles, ...docFiles]);

for (const v of violations) {
  stdout.write(
    `[FAIL] ${v.category} · ${v.file}:${v.line} · ${v.rule}\n` +
      `       match: ${v.match}\n       why:   ${v.hint}\n`,
  );
}
for (const n of notes) {
  stdout.write(`[note] ${n.file}:${n.line} · ${n.rule} · ${n.detail}\n`);
}

const scope = `${srcFiles.length} src files, ${docFiles.length} docs files`;
if (violations.length > 0) {
  stdout.write(
    `\nethics-gate: ${violations.length} violation(s), ${notes.length} note(s) — ${scope}\n` +
      'The charter (docs/ETHICS.md) is a threshold condition, not a wishlist.\n',
  );
  exit(1);
}
stdout.write(
  `ethics-gate: clean — ${scope} ` +
    '(network / storage / dark-patterns / flicker / claims all pass)\n',
);
exit(0);
