import test from 'node:test';
import assert from 'node:assert/strict';
import { PGlite } from '@electric-sql/pglite';
import { createPostgresAdapter } from '../src/config/postgres.js';

test('PostgreSQL engine HTTP integration, persistence and account isolation',async()=>{
  process.env.NODE_ENV='test';process.env.DATABASE_PATH=':memory:';process.env.JWT_SECRET='test-secret-only-for-isolated-in-memory-database';
  const engine=new PGlite();
  const query=async(sql,args)=>sql.startsWith('CREATE TABLE IF NOT EXISTS users') ? (await engine.exec(sql),{rows:[]}) : engine.query(sql,args);
  const pool={query,connect:async()=>({query,release(){}}),end:async()=>{}};
  const adapter=createPostgresAdapter(pool);
  const {default:db}=await import('../src/config/database.js');
  await new Promise(resolve=>db.close(resolve));
  Object.assign(db,adapter);
  const {default:app}=await import('../src/index.js');
  const server=await new Promise(resolve=>{const s=app.listen(0,'127.0.0.1',()=>resolve(s))});
  const base='http://127.0.0.1:'+server.address().port+'/api';
  const call=async(path,method='GET',token,body,expected=200)=>{
    const r=await fetch(base+path,{method,headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},...(body!==undefined?{body:JSON.stringify(body)}:{})});
    const result=await r.json();assert.equal(r.status,expected,method+' '+path+' '+JSON.stringify(result));return result;
  };
  try {
    assert.equal((await call('/health')).database,'postgres');
    const credentials=n=>({username:n,email:n+'@example.test',password:'test-password',confirmPassword:'test-password'});
    const a=await call('/auth/register','POST',null,credentials('pg-a'),201);
    const b=await call('/auth/register','POST',null,credentials('pg-b'),201);
    const login=await call('/auth/login','POST',null,credentials('pg-a'));
    assert.equal(login.userId,a.userId);
    await call('/auth/login','POST',null,{email:'pg-a@example.test',password:'wrong'},401);
    await call('/auth/register','POST',null,credentials('pg-a'),409);
    const stockItem={id:'one',name:'Rice',quantity:2,unit:'kg',place:'Shelf',expiry:''};
    const list={revision:0,items:[stockItem],shopping:[{name:'Tomato',done:false}]};
    await call('/studio/pantry','GET',null,undefined,401);
    await call('/studio/pantry','PUT',a.token,list);
    assert.deepEqual(await call('/studio/pantry','GET',login.token),{...list,revision:1});
    assert.deepEqual((await call('/studio/pantry','GET',b.token)).items,[]);
    await call('/studio/pantry','PUT',a.token,list,409);
    await call('/studio/pantry','PUT',a.token,{...list,revision:1,items:[{...stockItem,quantity:-1}]},400);
    await call('/studio/pantry','PUT',a.token,{...list,revision:1,items:[]});
    await call('/studio/pantry','PUT',a.token,{...list,revision:1},409);
    assert.equal((await call('/studio/pantry','GET',login.token)).items.length,0);
    const t=login.token;
    assert.equal((await call('/profile/me','GET',t)).userId,a.userId);
    await call('/profile/update','PUT',t,{age:22,weight:70,height:1.7,gender:'male',activityLevel:'lightly'});
    assert.equal((await call('/profile/me','GET',t)).weight,70);
    await call('/admin/users','GET',t,undefined,403);
    await engine.query("UPDATE users SET role='admin' WHERE id=$1",[a.userId]);
    await call('/admin/users','GET',t);
    const food=await call('/admin/foods','POST',t,{name:'Test fixture',category:'Test',calories:10,protein:1,carbs:1,fats:1,fiber:1},201);
    const id=food.foodId;
    await call('/foods');await call('/foods/search?query=Test');await call('/foods/categories');await call('/foods/category/Test');await call('/foods/'+id);await call('/foods/nutrition/'+id,'GET',t);
    const date=new Date().toISOString().slice(0,10);
    const plan=await call('/meal-plans/create','POST',t,{name:'test',startDate:date,endDate:date},201);
    await call('/meal-plans','GET',t);await call('/meal-plans/'+plan.mealPlanId,'GET',t);
    const item=await call('/meal-plans/'+plan.mealPlanId+'/add-meal','POST',t,{foodId:id,mealType:'lunch',dayOfWeek:1,servingSize:1,unit:'serving'},201);
    await call('/meal-plans/'+plan.mealPlanId+'/remove-meal/'+item.itemId,'DELETE',b.token,undefined,404);
    await call('/meal-plans/'+plan.mealPlanId+'/remove-meal/'+item.itemId,'DELETE',t);
    await call('/meal-plans/'+plan.mealPlanId,'DELETE',t);
    const log=await call('/food-logs/log','POST',t,{foodId:id,date,mealType:'lunch',servingSize:1,unit:'serving'},201);
    await call('/food-logs','GET',t);await call('/food-logs/daily-nutrition','GET',t);await call('/food-logs/trends','GET',t);
    await call('/saved-foods/save','POST',t,{foodId:id},201);
    await call('/saved-foods','GET',t);await call('/saved-foods/check/'+id,'GET',t);
    await call('/dashboard','GET',t);await call('/dashboard/weekly-stats','GET',t);await call('/dashboard/health-metrics','GET',t);
    const cat=await call('/studio/catalogue','GET',t);assert.equal(cat.sourceBacked,37);
    await call('/studio/events','POST',t,{kind:'water',date,label:'Water',amount:200},201);
    await call('/studio/choices/'+date,'PUT',t,{mode:'cook'});
    await call('/studio/choices/'+date,'PUT',t,{choice:'1-5-9-13'});
    await call('/studio/preferences/1','PUT',t,{liked:1});
    await call('/studio/pantry-recipes','GET',t);
    // New adapter initialization against the same database simulates a separate function instance.
    Object.assign(db,createPostgresAdapter(pool));
    assert.equal((await call('/studio/events?from='+date+'&to='+date,'GET',t)).length,1);
    assert.equal((await call('/studio/events?from='+date+'&to='+date,'GET',b.token)).length,0);
    assert.equal((await call('/studio/choices','GET',t))[0].mode,'cook');
    assert.equal((await call('/studio/preferences','GET',t))[0].liked,1);
    await call('/admin/stats','GET',t);await call('/admin/recipes','GET',t);await call('/recipes');
    for(const [path,body] of [['seasonal-foods',{foodName:'Test',season:'Summer'}],['vitamin-sources',{vitaminName:'Test',foods:['Test']}],['nutrition-tips',{title:'Test',content:'Test'}]]){
      const row=await call('/admin/'+path,'POST',t,body,201);await call('/admin/'+path,'GET',t);await call('/admin/'+path+'/'+row.id,'PUT',t,body);await call('/admin/'+path+'/'+row.id,'DELETE',t);
    }
    await call('/food-logs/'+log.logId,'DELETE',t);
    await call('/saved-foods/'+id,'DELETE',t);
    await call('/admin/foods/'+id,'DELETE',t);
    await call('/auth/logout','POST',t);
  } finally {await new Promise(resolve=>server.close(resolve));await engine.close();}
});

test('SQLite import preserves IDs, hashes and relationships; rejects a populated target',async()=>{
  const {default:sqlite3}=await import('sqlite3');
  const {migrate}=await import('../scripts/migrate-sqlite.js');
  const source=await new Promise((resolve,reject)=>{const db=new sqlite3.Database(':memory:',e=>e?reject(e):resolve(db));});
  const engine=new PGlite();
  const query=async(sql,args)=>sql.startsWith('CREATE TABLE IF NOT EXISTS users') ? (await engine.exec(sql),{rows:[]}) : engine.query(sql,args);
  const pool={query,connect:async()=>({query,release(){}})};
  try{
    await new Promise((resolve,reject)=>source.exec(`CREATE TABLE users(id INTEGER PRIMARY KEY,username TEXT,email TEXT,password TEXT,role TEXT);
      CREATE TABLE user_profiles(id INTEGER PRIMARY KEY,userId INTEGER,age INTEGER);
      INSERT INTO users VALUES(42,'legacy','legacy@example.test','preserved-hash','user');
      INSERT INTO user_profiles VALUES(81,42,22);`,e=>e?reject(e):resolve()));
    assert.deepEqual(await migrate(source,pool),{users:1,user_profiles:1});
    assert.equal((await query('SELECT password FROM users WHERE id=42')).rows[0].password,'preserved-hash');
    assert.equal((await query('SELECT userid FROM user_profiles WHERE id=81')).rows[0].userid,42);
    await assert.rejects(migrate(source,pool),/Destination contains application rows/);
    const {rows}=await query("INSERT INTO users(username,email,password) VALUES ('new','new@example.test','test') RETURNING id");
    assert.equal(rows[0].id,43);
    assert.equal((await query('SELECT userid FROM user_profiles WHERE userid=43')).rows[0].userid,43);
  }finally{await new Promise(resolve=>source.close(resolve));await engine.close();}
});
