import { readFileSync } from 'node:fs';
import pg from 'pg';
import bcrypt from 'bcryptjs';

const schema = readFileSync(new URL('./postgres-schema.sql', import.meta.url), 'utf8');
const starter = JSON.parse(readFileSync(new URL('../../data/ifct-starter.json', import.meta.url)));
const camel = new Map([...new Set((schema+' totalUsers totalRecipes totalFoods totalProfiles totalProtein totalCarbs totalFats totalFiber mealCount').match(/\b[a-z]+[A-Z][A-Za-z]*\b/g)||[])].map(k=>[k.toLowerCase(),k]));
const rowFromPg = row=>Object.fromEntries(Object.entries(row).map(([k,v])=>[camel.get(k)||k,v]));
const idTables = new Set(['users','user_profiles','foods','recipes','meal_plans','meal_plan_items','food_logs','saved_foods','wellness_events','sourced_foods','seasonal_foods','vitamin_sources','nutrition_tips']);
export function postgresQuery(sql, write=false) {
  let i=0;
  let query=sql.trim().replace(/\?/g,()=>'$'+(++i));
  query=query.replace(/\bLIKE\b/gi,'ILIKE');
  query=query.replace(/COUNT\(\*\)/gi,'COUNT(*)::integer');
  const table=query.match(/^INSERT INTO (\w+)/i)?.[1];
  if(write && idTables.has(table) && !/\bRETURNING\b/i.test(query)) query+=' RETURNING id';
  return query;
}
export async function initializePostgres(pool, { seed=true }={}) {
  const client=await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('SELECT pg_advisory_xact_lock(231987451)');
    await client.query('CREATE TABLE IF NOT EXISTS nutriwise_schema_version (version integer PRIMARY KEY)');
    const existing=await client.query('SELECT version FROM nutriwise_schema_version WHERE version=1');
    if (!existing.rows.length) {
      await client.query(schema);
      await client.query('INSERT INTO nutriwise_schema_version VALUES (1)');
    }
    // Existing databases already have the base schema.
    await client.query(`CREATE TABLE IF NOT EXISTS pantry_state (
      userId INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      revision INTEGER NOT NULL, payload TEXT NOT NULL)`);
    const seeded=await client.query('SELECT version FROM nutriwise_schema_version WHERE version=2');
    if(seed && !seeded.rows.length) {
      for (const [code,name,protein,fats,fiber,carbs,kj] of starter) {
        await client.query(`INSERT INTO sourced_foods (name,category,source,sourceId,reference,preparation,calories,protein,carbs,fats,fiber)
          VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) ON CONFLICT(source,sourceid) DO NOTHING`,
          [name,code.startsWith('A')?'Cereals and millets':'Grain legumes','IFCT 2017',code,
          'ICMR-NIN IFCT 2017 Table 1, '+code+'; https://nin.res.in/ebooks/IFCT2017_16122024.pdf; per 100g edible portion; available carbohydrate; kJ converted to kcal',
          ['A012','A024','A014','A011','A021','A022','A023','A018'].includes(code)?'as sold':'raw',
          Math.round(kj/4.184*10)/10,protein,carbs,fats,fiber]);
      }
      await client.query('INSERT INTO nutriwise_schema_version VALUES (2)');
    }
    if(seed) {
      if(process.env.DEFAULT_ADMIN_EMAIL && process.env.DEFAULT_ADMIN_PASSWORD?.length>=12) {
        const exists=await client.query("SELECT id FROM users WHERE role='admin' LIMIT 1");
        if(!exists.rows.length) await client.query("INSERT INTO users (username,email,password,role) VALUES ($1,$2,$3,'admin') ON CONFLICT DO NOTHING",
          [process.env.DEFAULT_ADMIN_USERNAME||'nutriadmin',process.env.DEFAULT_ADMIN_EMAIL.toLowerCase(),await bcrypt.hash(process.env.DEFAULT_ADMIN_PASSWORD,10)]);
      }
    }
    await client.query('COMMIT');
  } catch(e) { await client.query('ROLLBACK'); throw e; } finally { client.release(); }
}
export function createPostgresAdapter(pool) {
  let ready;
  const ensure=()=>ready ||= initializePostgres(pool).catch(e=>{ready=undefined;throw e});
  const invoke=(method,sql,params,cb)=>{
    if(typeof params==='function'){cb=params;params=[];}
    params=(params||[]).map(x=>x===undefined?null:x);
    ensure().then(()=>pool.query(postgresQuery(sql,method==='run'),params)).then(result=>{
      const rows=result.rows.map(rowFromPg);
      if(method==='run') cb?.call({lastID:rows[0]?.id,changes:result.rowCount},null);
      else cb?.(null,method==='get'?rows[0]:rows);
    },e=>cb?.(e));
  };
  return {kind:'postgres',get:(...args)=>invoke('get',...args),all:(...args)=>invoke('all',...args),run:(...args)=>invoke('run',...args),close:cb=>pool.end().then(()=>cb?.(),cb),ready:ensure};
}
export function postgresPool(url){return new pg.Pool({connectionString:url,max:3,connectionTimeoutMillis:10000,idleTimeoutMillis:10000,allowExitOnIdle:true});}
