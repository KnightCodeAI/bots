import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, realpathSync } from 'node:fs';
import { join, relative } from 'node:path';
import { test } from 'vitest';
import { checkout, removeCheckout } from '../src/ref-checkout.ts';

const repository = join(import.meta.dirname, '..', '..', '..');

test('a ref checkout runs that revision of the app code, and removing it leaves this one whole', async () => {
  const modules = readdirSync(join(repository, 'node_modules')).length;
  const sdk = readdirSync(join(repository, 'node_modules', '@anthropic-ai', 'sdk')).length;
  const source = await checkout(execFileSync('git', ['rev-parse', 'HEAD'], { cwd: repository, encoding: 'utf8' }).trim());
  const outside: string[] = [];
  try {
    for (const name of ['core', 'adapters', 'api', 'db', 'protocol']) {
      const resolved = realpathSync(join(source, 'node_modules', '@heygofer', name));
      if (relative(realpathSync(source), resolved).startsWith('..')) outside.push(`@heygofer/${name} -> ${resolved}`);
    }
  } finally {
    await removeCheckout(source);
  }
  assert.deepEqual(outside, [], `the checkout runs this revision's packages instead of its own`);
  assert.equal(existsSync(source), false);
  assert.equal(readdirSync(join(repository, 'node_modules')).length, modules);
  assert.equal(readdirSync(join(repository, 'node_modules', '@anthropic-ai', 'sdk')).length, sdk);
  assert.ok(readdirSync(join(repository, 'vendor', 'knightcode', 'packages')).length > 0);
});
