import express from 'express';
import { readFileSync } from 'node:fs';
import db from '../config/database.js';
import verifyToken from '../middleware/auth.js';
import { requireAdmin } from './adminController.js';

const dataset = JSON.parse(readFileSync(new URL('../../data/foods.json', import.meta.url))).at(-1);
const legacy=dataset.foods;
const legacyCatalogue = legacy.map(({id,name,category,price_inr,image_url}) => ({
  id,name,category,price:price_inr,image:image_url,provenance:'Legacy catalogue — nutrition not independently verified'
}));
const all = (sql, params=[]) => new Promise((resolve,reject)=>db.all(sql,params,(e,r)=>e?reject(e):resolve(r)));
const run = (sql,params=[]) => new Promise((resolve,reject)=>db.run(sql,params,function(e){e?reject(e):resolve(this.changes)}));
const route = fn => (req,res,next)=>Promise.resolve(fn(req,res,next)).catch(next);
const validDay = s => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s)) && new Date(s).toISOString().slice(0,10)===s;
const text = (x,max=120)=>typeof x==='string' && x.trim().length>0 && x.length<=max;
const num = (x,min,max)=>typeof x==='number' && Number.isFinite(x)&&x>=min&&x<=max;
const types = ['food','water','expense','weight'];
const cleanEvent = b => {
  if (!types.includes(b.kind)||!validDay(b.date)||!text(b.label)||!num(b.amount,0.01,100000)) return null;
  if (b.kind==='water' && b.amount>3000 || b.kind==='weight' && b.amount>500) return null;
  const nutrients = {};
  if(b.kind==='food'){
    const hasNutrition=['calories','protein','carbs','fats','fiber'].some(k=>b[k]!==null&&b[k]!==undefined);
    if(hasNutrition&&!text(b.source,500)) return null;
    if(!hasNutrition&&!text(b.source,500))b={...b,source:'Not recorded'};
    for(const k of ['calories','protein','carbs','fats','fiber']){
      if(b[k]!==null && b[k]!==undefined && !num(b[k],0,10000)) return null;
      nutrients[k]=b[k]??null;
    }
  }
  return {date:b.date,kind:b.kind,label:b.label.trim(),amount:b.amount,source:b.kind==='food'?b.source:null,...nutrients};
};
export { validDay,cleanEvent };
export const studio = express.Router();
studio.use(verifyToken);
studio.use(route(async(req,res,next)=>{
  const [user]=await all('SELECT role FROM users WHERE id=?',[req.user.userId]);
  if(!user)return res.status(401).json({error:'Account unavailable'});
  req.user.role=user.role;next();
}));
const units = ['g','kg','ml','L','pcs','cups','packs'];
const validItem = i => i && text(i.id,64) && text(i.name,80) &&
  units.includes(i.unit) && num(i.quantity,0.001,1000000) &&
  (i.expiry === '' || validDay(i.expiry)) && ['Shelf','Fridge','Freezer'].includes(i.place);

studio.get('/pantry',route(async(req,res)=>{
  const [row] = await all('SELECT revision,payload FROM pantry_state WHERE userId=?',[req.user.userId]);
  res.set('Cache-Control','private, no-store');
  res.json(row ? {...JSON.parse(row.payload),revision:row.revision} : {revision:0,items:[],shopping:[]});
}));

studio.put('/pantry',route(async(req,res)=>{
  const {revision,items,shopping} = req.body || {};
  if (!Number.isSafeInteger(revision) || revision<0 ||
      !Array.isArray(items) || items.length>300 || !items.every(validItem) ||
      new Set(items.map(i=>i.id)).size!==items.length ||
      !Array.isArray(shopping) || shopping.length>300 ||
      !shopping.every(i=>i && text(i.name,80) && typeof i.done==='boolean')) {
    return res.status(400).json({error:'Check ingredient names, quantities and dates. Limit each list to 300 entries.'});
  }
  const payload = JSON.stringify({
    items:items.map(({id,name,quantity,unit,place,expiry})=>({id,name:name.trim(),quantity,unit,place,expiry})),
    shopping:shopping.map(({name,done})=>({name:name.trim(),done}))
  });
  // Refuse stale writes from another device instead of losing a newer edit.
  const changed = revision === 0
    ? await run('INSERT INTO pantry_state (userId,revision,payload) VALUES (?,1,?) ON CONFLICT(userId) DO NOTHING',[req.user.userId,payload])
    : await run('UPDATE pantry_state SET payload=?, revision=revision+1 WHERE userId=? AND revision=?',[payload,req.user.userId,revision]);
  if (!changed) return res.status(409).json({error:'Pantry changed on another device. Refresh your list before editing.'});
  res.json({revision:revision+1});
}));

studio.get('/pantry-recipes',route(async(req,res)=>{
  const saved=await all('SELECT id,name,ingredients,cost,time,steps FROM recipes ORDER BY name');
  const list = value => {
    try { const rows=JSON.parse(value); return Array.isArray(rows) ? rows.filter(v=>typeof v==='string' && v.trim()) : []; }
    catch { return []; }
  };
  res.json([...saved.map(r=>({...r,ingredients:list(r.ingredients),steps:list(r.steps)})),
    ...dataset.recipes.map(r=>({id:r.id,name:r.name,cost:r.price_inr,time:r.total_time_mins,
      ingredients:r.ingredients.map(i=>i.item+' — '+i.quantity),steps:r.steps.map(s=>s.instruction)}))]);
}));
studio.get('/catalogue',route(async(req,res)=>{
  const records=await all('SELECT * FROM sourced_foods ORDER BY name');
  const q=String(req.query.q||'').toLowerCase();
  res.json({foods:[...records,...legacyCatalogue].filter(x=>x.name.toLowerCase().includes(q)),sourceBacked:records.length,legacy:legacyCatalogue.length});
}));
studio.post('/catalogue',requireAdmin,route(async(req,res)=>{
  const b=req.body;
  if(!text(b.name)||!text(b.category)||!text(b.reference,500)||!text(b.sourceId,100)||!['IFCT 2017','USDA FoodData Central','Product label'].includes(b.source)||
    !['raw','cooked','as sold'].includes(b.preparation)||!['calories','protein','carbs','fats','fiber'].every(k=>num(b[k],0,k==='calories'?1000:100))) return res.status(400).json({error:'Provide a traceable per-100g source record, preparation and all five nutrients.'});
  await run('INSERT INTO sourced_foods (name,category,source,sourceId,reference,preparation,calories,protein,carbs,fats,fiber) VALUES (?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(source,sourceId) DO UPDATE SET name=excluded.name,category=excluded.category,reference=excluded.reference,preparation=excluded.preparation,calories=excluded.calories,protein=excluded.protein,carbs=excluded.carbs,fats=excluded.fats,fiber=excluded.fiber',[b.name,b.category,b.source,b.sourceId,b.reference,b.preparation,b.calories,b.protein,b.carbs,b.fats,b.fiber]);
  res.status(201).json({ok:true});
}));
studio.get('/events',route(async(req,res)=>{
  const {from,to}=req.query;
  if(!validDay(from)||!validDay(to)||from>to) return res.status(400).json({error:'Invalid date range'});
  const rows=await all('SELECT id,date,kind,payload FROM wellness_events WHERE userId=? AND date BETWEEN ? AND ? ORDER BY date DESC,id DESC',[req.user.userId,from,to]);
  res.json(rows.map(r=>({...JSON.parse(r.payload),id:r.id})));
}));
studio.post('/events',route(async(req,res)=>{
  const body={...req.body};
  if(body.kind==='food' && body.catalogueId!==undefined){
    const [food]=await all('SELECT * FROM sourced_foods WHERE id=?',[body.catalogueId]);
    if(!food||!num(body.amount,0.01,10000))return res.status(400).json({error:'Invalid source food or food weight'});
    body.label=food.name;body.source=food.source+' '+food.sourceId+' — '+food.reference;
    for(const key of ['calories','protein','carbs','fats','fiber'])body[key]=food[key]*body.amount/100;
  }
  const event=cleanEvent(body);
  if(!event)return res.status(400).json({error:'Invalid journal entry. Food entries need a source or label.'});
  await run('INSERT INTO wellness_events (userId,date,kind,payload) VALUES (?,?,?,?)',[req.user.userId,event.date,event.kind,JSON.stringify(event)]);
  res.status(201).json({ok:true});
}));
studio.delete('/events/:id',route(async(req,res)=>{
  const changed=await run('DELETE FROM wellness_events WHERE id=? AND userId=?',[req.params.id,req.user.userId]);
  res.status(changed?200:404).json({ok:!!changed});
}));
studio.get('/choices',route(async(req,res)=>{
  const rows=await all('SELECT day,choice,mode FROM weekly_choices WHERE userId=?',[req.user.userId]);
  res.json(rows);
}));
studio.put('/choices/:day',route(async(req,res)=>{
  const day=req.params.day; const {choice,mode}=req.body;
  if(!validDay(day)|| (choice!==undefined && (typeof choice!=='string'||!/^\d{1,2}(?:-\d{1,2}){3}$/.test(choice)||choice.split('-').some((v,i)=>Number(v)!==0&&(Number(v)<i*4+1||Number(v)>i*4+4)))) ||(mode!==undefined&&!['cook','order'].includes(mode))||(choice===undefined&&mode===undefined))return res.status(400).json({error:'Invalid planner choice'});
  await run('INSERT INTO weekly_choices (userId,day,choice,mode) VALUES (?,?,?,?) ON CONFLICT(userId,day) DO UPDATE SET choice=COALESCE(excluded.choice,weekly_choices.choice),mode=COALESCE(excluded.mode,weekly_choices.mode)',[req.user.userId,day,choice??null,mode??null]);
  res.json({ok:true});
}));
studio.get('/preferences',route(async(req,res)=>{
  res.json((await all('SELECT mealId,liked FROM meal_feedback WHERE userId=?',[req.user.userId])));
}));
studio.put('/preferences/:id',route(async(req,res)=>{
  const id=Number(req.params.id);
  if(!Number.isInteger(id)||id<1||id>16||![0,1,-1].includes(req.body.liked))return res.status(400).json({error:'Invalid feedback'});
  await run('INSERT INTO meal_feedback (userId,mealId,liked) VALUES (?,?,?) ON CONFLICT(userId,mealId) DO UPDATE SET liked=excluded.liked',[req.user.userId,id,req.body.liked]);
  res.json({ok:true});
}));
const scanCalls=new Map();
studio.post('/scan',route(async(req,res)=>{
  if(!process.env.GEMINI_API_KEY)return res.status(503).json({error:'Food recognition is not configured on this server.'});
  const {mime,data}=req.body;
  if(!['image/jpeg','image/png','image/webp'].includes(mime)||typeof data!=='string'||data.length>1800000||!/^[A-Za-z0-9+/]+={0,2}$/.test(data))return res.status(400).json({error:'Upload a JPEG, PNG or WebP under 1.3 MB.'});
  const now=Date.now(), prior=scanCalls.get(req.user.userId)||[];
  for(const [id,times] of scanCalls)if(times.every(t=>now-t>3600000))scanCalls.delete(id);
  const recent=prior.filter(t=>now-t<3600000);
  if(recent.length>=10)return res.status(429).json({error:'Photo recognition limit reached. Try again later.'});
  scanCalls.set(req.user.userId,[...recent,now]);
  const model=process.env.GEMINI_MODEL||'gemini-2.5-flash';
  if(!/^gemini-[a-z0-9.-]+$/.test(model))throw Error('Invalid model configuration');
  const response=await fetch('https://generativelanguage.googleapis.com/v1beta/models/'+model+':generateContent',{
    method:'POST',headers:{'Content-Type':'application/json','x-goog-api-key':process.env.GEMINI_API_KEY},signal:AbortSignal.timeout(25000),
    body:JSON.stringify({contents:[{parts:[{text:'Identify visible foods only. Return a short JSON array of possible food names as strings (max five). Do not estimate portions, nutrients, health effects or allergens; use [] if uncertain.'},{inline_data:{mime_type:mime,data}}]}],generationConfig:{responseMimeType:'application/json'}})
  });
  if(!response.ok)return res.status(502).json({error:'Recognition provider unavailable.'});
  const result=await response.json(); let names;
  try{names=JSON.parse(result.candidates?.[0]?.content?.parts?.[0]?.text||'[]')}catch{return res.status(502).json({error:'Recognition returned an unreadable result.'})}
  if(!Array.isArray(names))return res.status(502).json({error:'Unexpected recognition response.'});
  res.json({suggestions:names.filter(x=>text(x)).slice(0,5)});
}));
