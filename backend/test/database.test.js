import test from 'node:test';
import assert from 'node:assert/strict';

test('fresh database is ready when imported', async () => {
  process.env.DATABASE_PATH = ':memory:';
  delete process.env.DEFAULT_ADMIN_EMAIL;
  const { default: db } = await import('../src/config/database.js');
  const rows = await new Promise((resolve, reject) =>
    db.all("SELECT name FROM sqlite_master WHERE type='table'", (err, rows) =>
      err ? reject(err) : resolve(rows)));
  db.close();
  for (const table of ['foods', 'saved_foods', 'user_profiles']) {
    assert.ok(rows.some(row => row.name === table));
  }
});
