import 'dotenv/config';
import { createPostgresAdapter, postgresPool } from './postgres.js';
const url=process.env.NUTRIWISE_DB_DATABASE_URL || process.env.DATABASE_URL;
if(process.env.VERCEL && !url) throw new Error('NutriWise PostgreSQL connection is not configured');
const db=url ? createPostgresAdapter(postgresPool(url)) : (await import('./sqlite.js')).default;
export default db;
