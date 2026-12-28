import test from 'node:test';
import assert from 'node:assert/strict';
import { optionsFor, price, slots, swaps, dayPlan, planId, groceryList } from '../src/app/planner.ts';

const profile = { dietaryRestrictions: 'vegetarian', budgetPerWeek: 700 };

test('combines four meals under ₹100 and preserves nutrients', () => {
  const { best } = optionsFor(profile);
  for (const plan of best) {
    assert.deepEqual(Object.keys(plan), slots);
    assert.ok(price(plan) <= 100);
    assert.ok(Object.values(plan).every(food => food.carbs && food.fats));
  }
});

test('all swaps fit the daily limit and remain eligible after reload', () => {
  for (const budgetPerWeek of [50, 600, 699, 780, 1400]) {
    const { best, foods, limit } = optionsFor({ ...profile, budgetPerWeek });
    const ids = new Set(best.map(planId));
    for (const plan of best) {
      assert.ok(price(plan) * 7 <= budgetPerWeek);
      for (const slot of Object.keys(plan)) {
        for (const meal of swaps(plan, slot, foods, limit)) {
          assert.ok(ids.has(planId({ ...plan, [slot]: meal })));
        }
      }
    }
  }
});

test('profile fields from SQLite exclude listed ingredients', () => {
  const { foods } = optionsFor({ ...profile, allergies: '["Peanuts","Milk / Dairy","Wheat / Gluten"]',
    medicalConditions: '["Kidney Disease"]' });
  assert.deepEqual(foods.map(food => food.id), [7, 11, 12]);
});

test('stored choices are revalidated when diet changes', () => {
  const date = new Date(2027, 0, 1);
  const { best } = optionsFor({ ...profile, budgetPerWeek: 1400, dietaryRestrictions: 'nonveg' });
  const id = planId(best.find(plan => plan.lunch.id === 6));
  assert.equal(planId(dayPlan(best, date, id)), id);
  const vegan = optionsFor({ ...profile, dietaryRestrictions: 'vegan' });
  assert.notEqual(planId(dayPlan(vegan.best, date, id)), id);
  assert.ok(vegan.foods.every(food => ![1,2,6,8,10,13,15].includes(food.id)));
});

test('impossible budgets return empty plans and invalid profiles fail closed', () => {
  assert.deepEqual(optionsFor({ ...profile, budgetPerWeek: 5 }).best, [{}]);
  assert.throws(() => optionsFor({ ...profile, allergies: 'invalid' }));
  assert.throws(() => optionsFor({ ...profile, budgetPerWeek: -5 }));
});

test('groceries consolidate known quantities and omit order days',()=>{
 const {best}=optionsFor({dietaryRestrictions:'vegetarian',budgetPerWeek:1400});
 const plan=best.find(p=>p.breakfast?.id===1);
 const list=groceryList([{plan},{plan},{plan,mode:'order'}]);
 assert.ok(list.some(x=>x.name.toLowerCase()==='banana'&&x.quantity===2&&x.unit==='piece'));
 assert.ok(list.some(x=>x.name.toLowerCase()==='milk'&&x.quantity===400&&x.unit==='ml'));
 assert.ok(list.every(x=>x.uses<=2 || x.name.toLowerCase().includes('rice')));
});
