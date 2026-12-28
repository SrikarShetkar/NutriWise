// Food database with health tags and nutrition info
const foodDatabase = [
  // Breakfast items
  { id: 1, name: 'Banana + Milk', category: 'breakfast', items: ['1 Banana', '200ml Milk'], cost: 20, calories: 250, protein: 8, carbs: 45, fats: 2, time: '5 min', timing: '7:00 AM - 9:00 AM', idealTime: '8:00 AM', tags: ['high-protein', 'low-cost'], avoid: [] },
  { id: 2, name: 'Oats + Fruits', category: 'breakfast', items: ['1 cup Oats', 'Seasonal Fruits', 'Honey'], cost: 25, calories: 280, protein: 10, carbs: 50, fats: 5, time: '8 min', timing: '7:00 AM - 9:00 AM', idealTime: '8:00 AM', tags: ['high-fiber', 'diabetes-friendly'], avoid: [] },
  { id: 3, name: 'Vegetable Upma', category: 'breakfast', items: ['Rava', 'Vegetables', 'Mustard Seeds'], cost: 20, calories: 180, protein: 6, carbs: 35, fats: 4, time: '15 min', timing: '7:00 AM - 9:00 AM', idealTime: '8:00 AM', tags: ['low-cost', 'nutritious'], avoid: [] },
  { id: 4, name: 'Poha', category: 'breakfast', items: ['Flattened Rice', 'Peanuts', 'Curry Leaves'], cost: 18, calories: 220, protein: 7, carbs: 40, fats: 6, time: '12 min', timing: '7:00 AM - 9:00 AM', idealTime: '8:00 AM', tags: ['low-cost', 'light'], avoid: [] },

  // Lunch items
  { id: 5, name: 'Rice + Dal + Spinach', category: 'lunch', items: ['1 cup Rice', '1 cup Dal', 'Spinach Sabzi'], cost: 40, calories: 450, protein: 18, carbs: 75, fats: 8, time: '20 min', timing: '12:00 PM - 2:00 PM', idealTime: '1:00 PM', tags: ['high-protein', 'iron-rich'], avoid: ['kidney-disease'] },
  { id: 6, name: 'Roti + Chicken Curry', category: 'lunch', items: ['2 Rotis', '100g Chicken', 'Curry'], cost: 60, calories: 500, protein: 28, carbs: 55, fats: 15, time: '30 min', timing: '12:00 PM - 2:00 PM', idealTime: '1:00 PM', tags: ['high-protein'], avoid: ['vegetarian'] },
  { id: 7, name: 'Vegetable Khichdi', category: 'lunch', items: ['Rice', 'Moong Dal', 'Mixed Vegetables'], cost: 30, calories: 350, protein: 14, carbs: 60, fats: 6, time: '20 min', timing: '12:00 PM - 2:00 PM', idealTime: '1:00 PM', tags: ['easy-digest', 'low-cost'], avoid: [] },
  { id: 8, name: 'Curd Rice + Pickle', category: 'lunch', items: ['Rice', 'Curd', 'Pickle', 'Pomegranate'], cost: 25, calories: 300, protein: 10, carbs: 50, fats: 5, time: '10 min', timing: '12:00 PM - 2:00 PM', idealTime: '1:00 PM', tags: ['probiotic', 'cooling'], avoid: [] },

  // Snacks
  { id: 9, name: 'Peanuts', category: 'snack', items: ['50g Roasted Peanuts'], cost: 10, calories: 150, protein: 7, carbs: 15, fats: 10, time: '0 min', timing: '4:00 PM - 6:00 PM', idealTime: '5:00 PM', tags: ['high-protein', 'low-cost'], avoid: ['peanut-allergy'] },
  { id: 10, name: 'Banana Smoothie', category: 'snack', items: ['Banana', 'Milk', 'Honey'], cost: 20, calories: 200, protein: 8, carbs: 35, fats: 3, time: '5 min', timing: '4:00 PM - 6:00 PM', idealTime: '5:00 PM', tags: ['energy-boost'], avoid: [] },
  { id: 11, name: 'Chickpea Salad', category: 'snack', items: ['Boiled Chickpeas', 'Onion', 'Tomato', 'Lemon'], cost: 20, calories: 180, protein: 12, carbs: 25, fats: 4, time: '10 min', timing: '4:00 PM - 6:00 PM', idealTime: '5:00 PM', tags: ['high-protein', 'low-fat'], avoid: [] },
  { id: 12, name: 'Sprouts Chaat', category: 'snack', items: ['Mixed Sprouts', 'Onion', 'Tomato', 'Chaat Masala'], cost: 15, calories: 140, protein: 10, carbs: 20, fats: 2, time: '5 min', timing: '4:00 PM - 6:00 PM', idealTime: '5:00 PM', tags: ['high-protein', 'low-fat'], avoid: [] },

  // Dinner
  { id: 13, name: 'Roti + Egg Curry', category: 'dinner', items: ['2 Rotis', '2 Eggs', 'Onion Curry'], cost: 30, calories: 400, protein: 20, carbs: 50, fats: 12, time: '25 min', timing: '7:00 PM - 9:00 PM', idealTime: '8:00 PM', tags: ['high-protein'], avoid: ['egg-allergy', 'vegetarian'] },
  { id: 14, name: 'Dal + Roti + Vegetables', category: 'dinner', items: ['Dal', '2 Rotis', 'Mixed Vegetables'], cost: 35, calories: 380, protein: 16, carbs: 60, fats: 8, time: '30 min', timing: '7:00 PM - 9:00 PM', idealTime: '8:00 PM', tags: ['balanced', 'nutritious'], avoid: [] },
  { id: 15, name: 'Paneer Bhurji + Roti', category: 'dinner', items: ['Paneer', '2 Rotis', 'Spices'], cost: 50, calories: 420, protein: 22, carbs: 48, fats: 16, time: '20 min', timing: '7:00 PM - 9:00 PM', idealTime: '8:00 PM', tags: ['high-protein'], avoid: ['lactose-intolerance'] },
  { id: 16, name: 'Vegetable Soup + Bread', category: 'dinner', items: ['Mixed Vegetable Soup', '2 Bread Slices'], cost: 28, calories: 280, protein: 8, carbs: 45, fats: 6, time: '15 min', timing: '7:00 PM - 9:00 PM', idealTime: '8:00 PM', tags: ['light', 'low-calorie'], avoid: [] },
];

export type Meal = typeof foodDatabase[number];
export type Plan = Record<string, Meal>;
export const slots = ['breakfast', 'lunch', 'snack', 'dinner'];
type Profile = {
  dietaryRestrictions?: string;
  dietaryPreference?: string;
  allergies?: string | string[] | null;
  medicalConditions?: string | string[] | null;
  budgetPerWeek?: number | string;
};

// Explicit exclusions for the current catalogue, including ingredients in mixed dishes.
const exclusions: Record<string, number[]> = {
  vegetarian: [6, 13], vegan: [1, 2, 6, 8, 10, 13, 15],
  eggetarian: [6], pescatarian: [6, 13], nonveg: [], flexitarian: [],
  peanuts: [4, 9], eggs: [13], 'milk / dairy': [1, 8, 10, 15],
  'wheat / gluten': [2, 3, 6, 13, 14, 15, 16],
  'peanut-allergy': [4, 9], 'egg-allergy': [13], 'lactose-intolerance': [1, 8, 10, 15],
  soy: [], shellfish: [], 'tree nuts': [], none: [],
};

function labels(raw: string | string[] | null = []) {
  const values = typeof raw === 'string' ? JSON.parse(raw || '[]') : raw ?? [];
  if (!Array.isArray(values)) throw Error('Invalid profile selections');
  return values.map(value => value.trim().toLowerCase());
}

export function price(plan: Plan) {
  return Object.values(plan).reduce((sum, meal) => sum + meal.cost, 0);
}

export function optionsFor(profile: Profile) {
  const diet = (profile.dietaryRestrictions || profile.dietaryPreference || '').trim().toLowerCase();
  const restrictions = [diet, ...labels(profile.allergies)];
  const weekly = Number(profile.budgetPerWeek);
  if (!Number.isFinite(weekly) || weekly <= 0 ||
      restrictions.some(key => !Object.hasOwn(exclusions, key))) {
    throw Error('Review your diet, allergies and weekly budget in your profile.');
  }
  const blocked = new Set(restrictions.flatMap(key => exclusions[key]));
  const conditions = labels(profile.medicalConditions).map(label => label.replaceAll(' ', '-'));
  const foods = foodDatabase.filter(food => !blocked.has(food.id) &&
    !food.avoid.some(tag => conditions.includes(tag)));
  const limit = Math.floor(weekly / 7);
  // At most 5^4 combinations. Allow gaps only if complete plans are impossible.
  let plans: Plan[] = [{}];
  for (const slot of slots) {
    const choices = foods.filter(food => food.category === slot);
    plans = plans.flatMap(plan => [plan, ...choices
      .filter(food => price(plan) + food.cost <= limit)
      .map(food => ({ ...plan, [slot]: food }))]);
  }
  const coverage = Math.max(...plans.map(plan => Object.keys(plan).length));
  const score = (plan: Plan) => Object.values(plan).reduce((sum, meal) =>
    sum + (meal.category === 'snack' ? 0 : 1000) - meal.cost / 10, 0);
  const best = plans.filter(plan => Object.keys(plan).length === coverage)
    .sort((a,b) => score(b) - score(a));
  return { best, foods, weekly, limit };
}

export function planId(plan: Plan) {
  return slots.map(slot => plan[slot]?.id ?? 0).join('-');
}

export function dayPlan(best: Plan[], date: Date, saved?: string) {
  const day = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000;
  return best.find(plan => planId(plan) === saved) ?? best[day % Math.min(best.length, 14)];
}

export function swaps(plan: Plan, slot: string, foods: Meal[], limit: number) {
  return foods.filter(food => food.category === slot && food.id !== plan[slot].id &&
    price(plan) - plan[slot].cost + food.cost <= limit);
}

// Quantities are aggregated only when explicitly present in the legacy meal item text.
// Unknown amounts remain separate and never silently become grams or shopping quantities.
export function groceryList(days: {plan: Plan; mode?:string}[]) {
  const result = new Map<string,{name:string;unit:string;quantity:number;uses:number}>();
  for(const day of days) if(day.mode!=='order') for(const meal of Object.values(day.plan)) for(const raw of meal.items){
    const match=raw.match(/^(\d+(?:\.\d+)?)\s*(ml|g|cups?|slices?|rotis?|eggs?|bananas?)?\s*(.*)$/i);
    let name=raw.trim(),unit='',quantity=0;
    if(match){
      const [,count,token,rest]=match;
      if(token && /^(ml|g|cups?|slices?)$/i.test(token)){
        name=rest.trim(); unit=token.toLowerCase().replace(/s$/,''); quantity=Number(count);
      }else if(token && /^(rotis?|eggs?|bananas?)$/i.test(token)){
        name=token.toLowerCase().replace(/s$/,'')+(rest?' '+rest:'');unit='piece';quantity=Number(count);
      }else if(rest){name=rest.trim();unit='piece';quantity=Number(count);}
      if(!name){name=raw.trim();unit='';quantity=0}
    }
    const key=name.toLowerCase()+'|'+unit;
    const old=result.get(key);
    result.set(key,{name:old?.name||name,unit,quantity:(old?.quantity||0)+quantity,uses:(old?.uses||0)+1});
  }
  return [...result.values()].sort((a,b)=>a.name.localeCompare(b.name));
}
