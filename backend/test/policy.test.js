import test from 'node:test';
import assert from 'node:assert/strict';
import { signingSecret, registrationFields } from '../src/config/policy.js';

test('self-registration creates ordinary users only', () => {
  assert.equal(registrationFields({ role: 'admin' }).role, 'user');
});

test('missing or placeholder signing keys prevent startup', () => {
  for (const JWT_SECRET of [undefined, 'secret', 'your-' + 'x'.repeat(40)]) {
    assert.throws(() => signingSecret({ JWT_SECRET }), /JWT_SECRET/);
  }
  const key = 'x'.repeat(40);
  assert.equal(signingSecret({ JWT_SECRET: key }), key);
});

import { validateRegistration } from '../src/middleware/validate.js';

test('registration rejects missing, non-text and whitespace-only fields', () => {
  const valid = { username: 'user', email: 'user@example.org', password: 'abcdef', confirmPassword: 'abcdef' };
  for (const body of [null, { ...valid, username: '  ' }, { ...valid, email: [] }]) {
    const res = { status(code) { assert.equal(code, 400); return this; }, json() {} };
    validateRegistration({ body }, res, () => assert.fail('invalid registration accepted'));
  }
});
