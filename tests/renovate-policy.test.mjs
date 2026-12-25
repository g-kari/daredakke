import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const policy = JSON.parse(readFileSync(new URL('../renovate.json', import.meta.url), 'utf8'));

test('Renovate keeps automatic PR merges but waits for CI itself', () => {
  assert.equal(policy.automerge, true, 'automatic dependency merging must remain enabled');
  assert.equal(policy.automergeType, 'pr');
  assert.equal(policy.platformAutomerge, false, 'do not queue a native platform merge before checks report');
  assert.equal(policy.ignoreTests, false, 'check results must not be ignored');
  assert.equal(policy.rebaseWhen, 'behind-base-branch');
});

test('package overrides cannot bypass the CI-gated merge policy', () => {
  for (const [index, rule] of (policy.packageRules ?? []).entries()) {
    assert.notEqual(rule.platformAutomerge, true, `rule ${index + 1} enables early platform merging`);
    assert.notEqual(rule.ignoreTests, true, `rule ${index + 1} ignores checks`);
    if (rule.automergeType !== undefined) assert.equal(rule.automergeType, 'pr');
  }
  assert.equal(policy.vulnerabilityAlerts.automerge, false, 'security updates remain separately reviewed');
  assert.equal(policy.lockFileMaintenance.automerge, false);
});
