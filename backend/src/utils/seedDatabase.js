import db from '../config/database.js';
import { readFileSync } from 'node:fs';
const get=(sql)=>new Promise((resolve,reject)=>db.get(sql,(e,r)=>e?reject(e):resolve(r)));
const run=(sql,args)=>new Promise((resolve,reject)=>db.run(sql,args,e=>e?reject(e):resolve()));
try {
  const {count}=await get('SELECT COUNT(*) AS count FROM foods');
  if(count) console.log('Existing foods preserved; skipping legacy seed.');
  else {
    const foods=JSON.parse(readFileSync(new URL('../../data/foods.json',import.meta.url))).filter(f=>typeof f.name==='string');
    for(const f of foods) await run('INSERT INTO foods (name,category,calories,protein,carbs,fats,fiber,vitamins,minerals,price,storageLife,prepTime,healthBenefits,source) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)',
      [f.name,f.category,f.calories,f.protein,f.carbs,f.fats,f.fiber,f.vitamins?JSON.stringify(f.vitamins):null,f.minerals?JSON.stringify(f.minerals):null,f.price,f.storageLife,f.prepTime,f.healthBenefits,f.source||'Legacy, unverified']);
    console.log('Imported existing legacy catalogue records:',foods.length);
  }
} catch(e){console.error('Legacy seed failed:',e.code||'database error');process.exitCode=1;}
finally{await new Promise(resolve=>db.close(resolve));}
