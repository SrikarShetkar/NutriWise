import 'dotenv/config';
import { existsSync } from 'node:fs';
import sqlite3 from 'sqlite3';
import { initializePostgres, postgresPool } from '../src/config/postgres.js';

const tables=['users','user_profiles','foods','recipes','meal_plans','meal_plan_items','food_logs','saved_foods','wellness_events','weekly_choices','pantry_state','meal_feedback','sourced_foods','seasonal_foods','vitamin_sources','nutrition_tips'];
export async function migrate(source,pool) {
  const all=(sql)=>new Promise((resolve,reject)=>source.all(sql,(err,rows)=>err?reject(err):resolve(rows)));
  await initializePostgres(pool,{seed:false});
  const client=await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('SELECT pg_advisory_xact_lock(231987451)');
    // Reject any pre-existing application data; never truncate/overwrite a live database.
    for(const table of tables) {
      const {rows}=await client.query('SELECT count(*)::integer AS count FROM '+table);
      if(rows[0].count) throw new Error('Destination contains application rows; stop and arrange a reviewed merge.');
    }
    // Preserve original profile IDs and missing profiles rather than firing the new-user trigger.
    await client.query('ALTER TABLE users DISABLE TRIGGER create_profile_after_signup');
    const sourceTables=(await all("SELECT name FROM sqlite_master WHERE type='table'")).map(r=>r.name);
    const unknown=sourceTables.filter(t=>!tables.includes(t)&&!t.startsWith('sqlite_'));
    if(unknown.length) throw new Error('Unrecognized source tables; review schema before importing.');
    const counts={};
    for(const table of tables) {
      if(!sourceTables.includes(table)) continue;
      const rows=await all('SELECT * FROM "'+table+'"');
      const {rows:columns}=await client.query("SELECT column_name FROM information_schema.columns WHERE table_schema=current_schema() AND table_name=$1",[table]);
      const allowed=new Set(columns.map(r=>r.column_name));
      for(const row of rows) {
        const keys=Object.keys(row).map(k=>k.toLowerCase());
        if(keys.some(k=>!allowed.has(k))) throw new Error('Unexpected source columns in '+table+'; review schema.');
        await client.query('INSERT INTO '+table+' ('+keys.map(k=>'"'+k+'"').join(',')+') VALUES ('+keys.map((_,i)=>'$'+(i+1)).join(',')+')',Object.values(row));
      }
      const result=await client.query('SELECT count(*)::integer AS count FROM '+table);
      if(result.rows[0].count!==rows.length) throw new Error('Row-count mismatch in '+table);
      if(allowed.has('id') && rows.length) await client.query("SELECT setval(pg_get_serial_sequence($1,'id'), (SELECT MAX(id) FROM "+table+"),true)",[table]);
      counts[table]=rows.length;
    }
    await client.query('ALTER TABLE users ENABLE TRIGGER create_profile_after_signup');
    await client.query('COMMIT');
    return counts;
  } catch(e) { await client.query('ROLLBACK'); throw e; } finally {client.release();}
}
if(process.argv[1]?.endsWith('/migrate-sqlite.js')){
  const file=process.argv[2],url=process.env.NUTRIWISE_DB_DATABASE_URL_UNPOOLED||process.env.NUTRIWISE_DB_DATABASE_URL;
  if(!file||!existsSync(file)||!url){console.error('Usage: configure the dedicated Neon URL privately and run npm run migrate:sqlite -- /path/to/backup.db');process.exitCode=1;}
  else {
    const source=await new Promise((resolve,reject)=>{const db=new sqlite3.Database(file,sqlite3.OPEN_READONLY,e=>e?reject(e):resolve(db));});
    const pool=postgresPool(url);
    try {console.log('Imported row counts:',await migrate(source,pool));}
    catch(e){console.error('Import rolled back:',e.code||e.message.split('\n')[0]);process.exitCode=1;}
    finally{await pool.end();await new Promise(resolve=>source.close(resolve));}
  }
}
