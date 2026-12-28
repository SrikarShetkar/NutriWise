import test from 'node:test';
import assert from 'node:assert/strict';
import { key, matchDishes, addShopping } from '../src/app/pantry.ts';
test('ingredient names match aliases but not fragments or distinct preparations', () => {
  assert.equal(key('Tomatoes — 2 medium'), key('tomato'));
  assert.equal(key('Cooked rice'), key('chawal'));
  assert.notEqual(key('rice'), key('rice flour'));
  assert.notEqual(key('onions'), key('spring onion'));
});
test('ignore expired stock and prioritize near dates on ties', () => {
  const dishes = ['Eggs', 'Tomatoes', 'Onion'].map((name) => ({ name, ingredients: [name], time: 5 }));
  const stock = [
    { name: 'egg', expiry: '2026-12-27' },
    { name: 'tomato', expiry: '' },
    { name: 'onion', expiry: '2026-12-28' },
  ];
  assert.deepEqual(
    matchDishes(dishes, stock, '2026-12-28', '2026-12-31').map((m) => m.name),
    ['Onion', 'Tomatoes'],
  );
});
test('shopping list merges duplicate ingredients and reopens checked ones', () => {
  assert.deepEqual(addShopping([{ name: 'Potatoes', done: true }], ['Aloo', 'Potato']), [
    { name: 'Potato', done: false },
  ]);
});
