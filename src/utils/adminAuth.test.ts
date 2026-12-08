import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DESK_ADMIN_EMAIL,
  formatAdminDisplayId,
  resolveAdminLoginEmail,
} from './adminAuth.ts';

test('resolveAdminLoginEmail converts bare admin ID to coreegin.com email', () => {
  assert.equal(resolveAdminLoginEmail('carnivaladmin'), DESK_ADMIN_EMAIL);
  assert.equal(resolveAdminLoginEmail('  CarnivalAdmin  '), 'carnivaladmin@coreegin.com');
});

test('resolveAdminLoginEmail preserves full email addresses and handles empty input', () => {
  assert.equal(resolveAdminLoginEmail('parkarsaad350@gmail.com'), 'parkarsaad350@gmail.com');
  assert.equal(resolveAdminLoginEmail('   '), '');
});

test('formatAdminDisplayId shortens coreegin.com desk IDs and keeps external emails intact', () => {
  assert.equal(formatAdminDisplayId('carnivaladmin@coreegin.com'), 'carnivaladmin');
  assert.equal(formatAdminDisplayId('parkarsaad350@gmail.com'), 'parkarsaad350@gmail.com');
  assert.equal(formatAdminDisplayId(null), '');
});
