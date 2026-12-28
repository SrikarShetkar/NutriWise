export type Item = {
  id: string;
  name: string;
  quantity: number;
  unit: string;
  place: string;
  expiry: string;
};
export type Purchase = { name: string; done: boolean };
export type Pantry = { revision: number; items: Item[]; shopping: Purchase[] };
export type Dish = { name: string; ingredients: string[]; steps: string[]; time: number; cost: number };
const aliases = new Map<string, string>();
for (const group of [
  ['onion', 'onions', 'pyaaz'],
  ['tomato', 'tomatoes', 'tamatar'],
  ['potato', 'potatoes', 'aloo'],
  ['egg', 'eggs'],
  ['banana', 'bananas'],
  ['carrot', 'carrots'],
  ['peanut', 'peanuts', 'groundnuts'],
  ['cashew', 'cashews'],
  ['capsicum', 'bell peppers', 'bell pepper'],
  ['chickpeas', 'chana', 'chole'],
  ['curd', 'yoghurt', 'yogurt', 'dahi'],
  ['rajma', 'kidney beans'],
  ['spinach', 'palak'],
  ['okra', 'bhindi'],
  ['semolina', 'rava', 'sooji', 'suji'],
  ['rice', 'chawal'],
  ['wheat flour', 'atta'],
  ['chickpea flour', 'besan', 'gram flour'],
  ['cumin seeds', 'jeera'],
  ['turmeric', 'haldi'],
  ['coriander', 'cilantro', 'coriander leaves', 'dhania'],
  ['green chili', 'green chillies', 'green chilies', 'green chilli'],
  ['poha', 'flattened rice'],
  ['spring onion', 'spring onions'],
])
  for (const word of group) aliases.set(word, group[0]);

export function label(raw: string) {
  return raw
    .split(' — ')[0]
    .replace(/\s*\([^)]*\)/g, '')
    .trim();
}
export function key(raw: string) {
  const word = label(raw)
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .replace(/^(boiled|cooked|fresh|chopped|sliced) /, '');
  return aliases.get(word) || word;
}
export function matchDishes(dishes: Dish[], items: Item[], today: string, soon: string) {
  const available = new Set<string>(),
    urgent = new Set<string>();
  for (const item of items) {
    if (item.expiry && item.expiry < today) continue;
    available.add(key(item.name));
    if (item.expiry && item.expiry <= soon) urgent.add(key(item.name));
  }
  return dishes
    .map((dish) => {
      const ingredients = [
        ...new Map(dish.ingredients.filter((i) => key(i)).map((i) => [key(i), i])).values(),
      ];
      const matched = ingredients.filter((i) => available.has(key(i)));
      const missing = ingredients.filter((i) => !available.has(key(i)));
      const priority = matched.filter((i) => urgent.has(key(i)));
      return {
        ...dish,
        ingredients,
        matched,
        missing,
        priority,
        score: matched.length / (ingredients.length || 1),
      };
    })
    .filter((d) => d.matched.length)
    .sort((a, b) => b.score - a.score || b.priority.length - a.priority.length || a.time - b.time);
}
export function addShopping(list: Purchase[], names: string[]) {
  const next = new Map(list.map((i) => [key(i.name), i]));
  for (const name of names) if (key(name)) next.set(key(name), { name: label(name), done: false });
  return [...next.values()];
}
