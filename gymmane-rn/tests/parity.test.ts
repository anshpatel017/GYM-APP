import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';

/**
 * A guard rail on the parity report itself. docs/PARITY_TASKS.md is prose I
 * wrote and then checked against my own memory, and it was wrong twice —
 * features marked done that were half-built. This derives the list from both
 * codebases instead, and fails if the number of unaccounted-for gaps grows.
 *
 * Lower BUDGET as gaps are closed; never raise it without saying why.
 */
const BUDGET = 0;

const flutter = resolve(__dirname, '..', '..', 'GymMane');

(existsSync(flutter) ? describe : describe.skip)('parity audit', () => {
  test('no new unexplained gaps against the Flutter source', () => {
    const out = execFileSync('node', [resolve(__dirname, '..', 'scripts', 'parity-audit.mjs')], {
      encoding: 'utf8',
    });
    const m = /UNEXPLAINED\s*:\s*(\d+)/.exec(out);
    expect(m).not.toBeNull();
    const count = Number(m![1]);
    expect(count).toBeLessThanOrEqual(BUDGET);
  });
});
