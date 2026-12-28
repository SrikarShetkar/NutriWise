import test from 'node:test';
import assert from 'node:assert/strict';
test('studio HTTP integration: authentication, source data, user isolation, saved plans and journal',async()=>{
 process.env.NODE_ENV='test';process.env.DATABASE_PATH=':memory:';process.env.JWT_SECRET='test-secret-only-for-isolated-in-memory-database';delete process.env.GEMINI_API_KEY;
 const {default:app}=await import('../src/index.js');const {default:db}=await import('../src/config/database.js');
 const server=await new Promise(resolve=>{const s=app.listen(0,'127.0.0.1',()=>resolve(s))});
 try{
  const base='http://127.0.0.1:'+server.address().port+'/api';
  const call=async(path,method='GET',token,body)=>{
   const r=await fetch(base+path,{method,headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},...(body!==undefined?{body:JSON.stringify(body)}:{})});return [r.status,await r.json()];
  };
  assert.equal((await call('/studio/catalogue'))[0],401);
  const register=async(n)=>{const [s,r]=await call('/auth/register','POST',null,{username:n,email:n+'@example.test',password:'test-password',confirmPassword:'test-password'});assert.equal(s,201);return r.token};
  const a=await register('studio-a'),b=await register('studio-b');
  const [status,cat]=await call('/studio/catalogue','GET',a);assert.equal(status,200);assert.equal(cat.sourceBacked,37);assert.equal(cat.legacy,171);
  const ragi=cat.foods.find(f=>f.sourceId==='A010');assert.equal(ragi.protein,7.16);assert.equal(ragi.calories,320.7);
  assert.equal((await call('/studio/catalogue','POST',a,{}))[0],403);
  const date='2026-12-28',range='/studio/events?from='+date+'&to='+date;
  assert.equal((await call('/studio/events','POST',a,{date,kind:'water',amount:-1,label:'Water'}))[0],400);
  assert.equal((await call('/studio/events','POST',a,{date,kind:'food',amount:50,catalogueId:ragi.id}))[0],201);
  assert.equal((await call('/studio/events','POST',a,{date,kind:'expense',amount:45,label:'Lunch'}))[0],201);
  assert.equal((await call('/studio/events','POST',a,{date,kind:'water',amount:250,label:'Water'}))[0],201);
  assert.equal((await call('/studio/events','POST',a,{date,kind:'weight',amount:70,label:'Weight'}))[0],201);
  const entries=(await call(range,'GET',a))[1];assert.equal(entries.length,4);assert.equal(entries.find(e=>e.kind==='food').protein,3.58);
  assert.equal((await call(range,'GET',b))[1].length,0);
  assert.equal((await call('/studio/events/'+entries[0].id,'DELETE',b))[0],404);
  assert.equal((await call('/studio/events/'+entries[0].id,'DELETE',a))[0],200);
  assert.equal((await call('/studio/choices/'+date,'PUT',a,{choice:'1-5-9-13'}))[0],200);
  assert.equal((await call('/studio/choices/'+date,'PUT',a,{mode:'order'}))[0],200);
  assert.deepEqual((await call('/studio/choices','GET',a))[1],[{day:date,choice:'1-5-9-13',mode:'order'}]);
  assert.deepEqual((await call('/studio/choices','GET',b))[1],[]);
  assert.equal((await call('/studio/preferences/1','PUT',a,{liked:-1}))[0],200);
  assert.deepEqual((await call('/studio/preferences','GET',a))[1],[{mealId:1,liked:-1}]);
  assert.equal((await call('/studio/scan','POST',a,{}))[0],503);
  assert.ok((await call('/studio/pantry-recipes','GET',a))[1].length>=10);
 }finally{await new Promise(resolve=>server.close(resolve));await new Promise(resolve=>db.close(resolve))}
});
