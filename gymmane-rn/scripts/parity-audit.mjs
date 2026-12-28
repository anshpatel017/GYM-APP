#!/usr/bin/env node
/**
 * Derive a parity report from BOTH sources rather than from a hand-written
 * checklist. For every public method on Flutter's state classes, look for a
 * counterpart in the RN store — directly, through an explicit rename, or
 * through an entry in the allowlist that says why it is absent.
 *
 * Anything left over is a gap nobody has accounted for. The point is that the
 * list is regenerated from the two codebases, so it cannot quietly drift the
 * way docs/PARITY_TASKS.md did.
 *
 *   node scripts/parity-audit.mjs            # report
 *   node scripts/parity-audit.mjs --strict   # exit 1 when anything is unaccounted for
 */
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const rnRoot = resolve(here, '..');
const flutterRoot = resolve(rnRoot, '..', 'GymMane');

if (!existsSync(flutterRoot)) {
  console.error(`Flutter source not found at ${flutterRoot} — nothing to audit against.`);
  process.exit(2);
}

const map = JSON.parse(readFileSync(join(here, 'parity-map.json'), 'utf8'));

/** Public method names on a Dart state class: `void foo(`, `Future<x> bar(`, … */
function dartMethods(src) {
  const out = new Set();
  const re = /^\s{2}(?:static\s+)?(?:void|bool|int|double|num|String|Future<[^>]*>|List<[^>]*>|Map<[^>]*>|Set<[^>]*>|[A-Z][A-Za-z0-9_]*\??)\s+(_?[a-z][A-Za-z0-9_]*)\s*\(/gm;
  let m;
  while ((m = re.exec(src)) != null) {
    const name = m[1];
    if (!name.startsWith('_')) out.add(name); // private helpers are not API
  }
  return out;
}

/** Getters count as API too: `bool get foo =>`, `List<X> get bar {` */
function dartGetters(src) {
  const out = new Set();
  const re = /^\s{2}(?:[A-Za-z0-9_<>?,\s]+)\s+get\s+(_?[a-z][A-Za-z0-9_]*)/gm;
  let m;
  while ((m = re.exec(src)) != null) if (!m[1].startsWith('_')) out.add(m[1]);
  return out;
}

/** Everything callable on the RN side: store actions, and exported functions. */
function rnNames() {
  const out = new Set();
  const store = readFileSync(join(rnRoot, 'src/state/store.ts'), 'utf8');
  for (const m of store.matchAll(/^\s{2,4}([a-z][A-Za-z0-9]*)\s*[(:]/gm)) out.add(m[1]);

  const walk = (dir) => {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      const p = join(dir, e.name);
      if (e.isDirectory()) walk(p);
      else if (/\.tsx?$/.test(e.name)) {
        const src = readFileSync(p, 'utf8');
        for (const m of src.matchAll(/export (?:async )?function ([a-z][A-Za-z0-9]*)/g)) out.add(m[1]);
        for (const m of src.matchAll(/export const ([a-z][A-Za-z0-9]*)/g)) out.add(m[1]);
        // class getters and methods, e.g. Units.distanceValue
        for (const m of src.matchAll(/^\s{2}(?:get\s+)?([a-z][A-Za-z0-9]*)\s*[(:]/gm)) out.add(m[1]);
      }
    }
  };
  walk(join(rnRoot, 'src'));
  return out;
}

const rn = rnNames();
const allow = new Map(Object.entries(map.allow));
/** Pattern rules, so whole structural categories need one entry, not fifty. */
const allowPatterns = Object.entries(map.allowPattern ?? {}).map(([k, why]) => {
  const i = k.indexOf(':');
  // "file.dart:^pattern" scopes a rule to one state file; a bare pattern is global.
  return i > 0 && k.slice(0, i).endsWith('.dart')
    ? { file: k.slice(0, i), re: new RegExp(k.slice(i + 1)), why }
    : { file: null, re: new RegExp(k), why };
});
const allowReason = (name, file) => {
  if (allow.has(name)) return allow.get(name);
  for (const r of allowPatterns) {
    if (r.file != null && r.file !== file) continue;
    if (r.re.test(name)) return r.why;
  }
  return null;
};
const rename = new Map(Object.entries(map.rename));

/**
 * Only count state API that Flutter's own screens and widgets call. An
 * internal helper nobody wires to a button is not a parity gap; a method
 * behind a tap is. This is what keeps the report small enough to act on.
 */
function flutterCallSites() {
  const used = new Set();
  const walk = (dir) => {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      const p = join(dir, e.name);
      if (e.isDirectory()) walk(p);
      else if (e.name.endsWith('.dart')) {
        const src = readFileSync(p, 'utf8');
        for (const m of src.matchAll(/\bfit\.([a-z][A-Za-z0-9_]*)/g)) used.add(m[1]);
      }
    }
  };
  for (const d of ['lib/screens', 'lib/widgets', 'lib/app']) {
    const full = join(flutterRoot, d);
    if (existsSync(full)) walk(full);
  }
  return used;
}

const wired = flutterCallSites();
if (process.env.PARITY_DEBUG) console.log('wired names:', wired.size);

const rows = [];
for (const file of readdirSync(join(flutterRoot, 'lib/state'))) {
  if (!file.endsWith('.dart')) continue;
  const src = readFileSync(join(flutterRoot, 'lib/state', file), 'utf8');
  const api = new Set([...dartMethods(src), ...dartGetters(src)]);
  for (const name of [...api].sort()) {
    if (!wired.has(name)) continue; // not reachable from any screen
    if (rn.has(name)) continue;
    const alias = rename.get(name);
    if (alias != null && rn.has(alias)) continue;
    rows.push({ file, name, reason: allowReason(name, file) });
  }
}

const unexplained = rows.filter((r) => r.reason == null);
const explained = rows.filter((r) => r.reason != null);

console.log(`Flutter state API used by a screen but missing in RN: ${rows.length}`);
console.log(`  accounted for : ${explained.length}`);
console.log(`  UNEXPLAINED   : ${unexplained.length}`);
if (unexplained.length > 0) {
  console.log('\nUnexplained — either port it, rename-map it, or allowlist it with a reason:\n');
  let last = '';
  for (const r of unexplained) {
    if (r.file !== last) {
      console.log(`  ${r.file}`);
      last = r.file;
    }
    console.log(`      ${r.name}`);
  }
}
if (process.argv.includes('--strict') && unexplained.length > 0) process.exit(1);
