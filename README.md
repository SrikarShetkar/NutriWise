# NutriWise – Full-Stack Nutrition & Budget Planning Platform

## Overview
NutriWise is a full-stack web application that generates personalized meal plans based on a user's BMI, calorie requirements, and budget. It helps users make healthier and cost-effective food choices while simplifying grocery planning.

## Features
- Personalized meal recommendations
- BMI and daily calorie analysis
- Budget-based meal planning
- Responsive user interface
- RESTful backend APIs
- Secure data storage

## Tech Stack

The frontend uses React and Vite. The Express backend stores records in SQLite.

## Installation

Run `npm ci` in each of `backend` and `frontend`. In the backend, copy `.env.example` to `.env` and set JWT_SECRET to a unique random value generated with `openssl rand -hex 32`. Set ALLOWED_ORIGINS to the actual frontend origin. The server rejects a missing signing secret.

Run `npm run seed` in the backend to load foods, then `npm start`. Run `npm run dev` in the frontend. Run `npm test` in the backend to check account policy.

To provision a first administrator, set DEFAULT_ADMIN_EMAIL and DEFAULT_ADMIN_PASSWORD (12 or more characters) for one startup and then remove them. Existing databases retain their accounts. Back up existing data before updating and reset any previously shared administrator credentials. Rotating JWT_SECRET ends existing sessions.

## Future Improvements
- AI-powered meal recommendations
- Barcode-based food scanning
- Nutrition analytics dashboard
- Multi-language support
- Mobile application

## Contributors
- Srikar Shetkar

## Author

**Srikar Shetkar**

- LinkedIn: https://linkedin.com/in/srikar-shetkar0725
- GitHub: https://github.com/SrikarShetkar

## NutriWise 2.0 review build

Use Node.js 22+ (Node 24 used for tests). The planner is at /dashboard; Wellness Studio is at /wellness and in the More menu. The existing recipes, analyzer, comparison, swaps, tips, seasonal, vitamin, health guide and admin routes remain available.

### Start and deploy
1. Install with npm ci separately in backend and frontend, and configure backend/.env from its example. Use a persistent DATABASE_PATH; make a backup before upgrading. Schema changes are additive.
2. Run npm start in backend and npm run dev in frontend. The Vite development proxy forwards /api to port 5000. For separated production deployments, set VITE_API_BASE_URL (including /api) and ALLOWED_ORIGINS to the actual frontend origin; build with npm run build.
3. Deploy Express to a persistent process with an attached disk for SQLite. A stateless Vercel function cannot safely persist SQLite writes. Supabase migration and production deployment are not performed by this PR.
4. Optional: configure GEMINI_API_KEY and GEMINI_MODEL on the server. Image recognition returns candidate names, not nutritional values. Confirm identity/portion manually. API calls transmit the image to Google.
5. Tests: backend npm test; frontend node --experimental-strip-types --test test/planner.test.mjs; npm run build.

### Data and limitations
- Starter: 37 source-checked cereal/millet/legume records from ICMR-NIN, Indian Food Composition Tables 2017, Table 1 (https://nin.res.in/ebooks/IFCT2017_16122024.pdf). Source codes retained. Data shape: food code, name, protein, fat, total dietary fibre, available carbohydrate (grams), energy (kJ) per 100g edible portion. Energy converted using 4.184 kJ/kcal. Values are reported means, not values for cooked dishes; distinguish raw and as-sold.
- 171 existing mixed food listings are searchable with legacy prices labeled estimates, but without unverified nutrients in the new catalogue. The existing legacy pages have not been audited against IFCT. The 300+ verified-item target is not met.
- Admin Sources form accepts source-linked per-100g data. Attribution does not automatically establish accuracy. Food log nutrients are calculated on the server for source-backed records; manual label entries remain user-provided.
- Account-scoped weekly choices, likes/dislikes, journal, expenses, weight and water entries persist in SQLite. Old local choices remain as a local fallback until individually saved. Cross-device use requires a shared running backend.
- Planner ranks legacy meal ideas by budget/coverage and user preference, with a student fast-prep toggle; it does not prescribe calorie targets or claim medical/dietary adequacy. Complete recipe quantities for every item, fully personalized nutrition optimization, nutrition adequacy score, delivery-price integrations, advanced cloud sync and applied medical validation are outstanding. Grocery checklist consolidates explicit quantities for matching ingredient names and units, keeps unspecified amounts as meal-use counts, excludes order days, and shows home meal cost estimates and actual logged spending. Delivery costs must be entered as actual expenses.
- The scan integration needs a real provider key and live validation; no provider key used in automated tests. The browser runtime could not be launched in the review environment; visual/device checks remain required.

### Neon PostgreSQL and Vercel deployment
- The root Vercel project serves the Vite frontend and Express API at the same origin under `/api`. Set root directory to repository root, use Vite framework, Node 22, and the checked-in `vercel.json` build settings.
- Set `NUTRIWISE_DB_DATABASE_URL` (pooled Neon connection) and `JWT_SECRET` (random, at least 32 characters) as server-only Vercel sensitive variables. No credentials belong in the frontend or Git. Vercel fails closed if the database URL is absent. Local development without a URL keeps SQLite.
- Schema and the existing IFCT starter records initialize transactionally at first use. `/api/health` performs a database query and reports the active driver. Existing legacy food records may be seeded explicitly with `npm --prefix backend run seed`; they are not independently verified.
- To import an actual SQLite database, stop writes, make a consistent SQLite backup (including WAL changes), set the dedicated Neon **unpooled** connection privately, then run `npm --prefix backend run migrate:sqlite -- /absolute/path/to/backup.db` **before opening a new deployment**. The importer preserves original IDs, password hashes, timestamps and application rows, validates row counts, advances sequences, and rolls back on errors. It refuses a destination containing any application data, including automatically seeded rows, or unexpected source tables/columns. If either database has live writes, arrange a reviewed merge instead of deleting or overwriting rows. Never commit or upload real user data to Git.
- The repository contains no active SQLite database backup; this migration cannot restore unavailable accounts. PostgreSQL integration tests use an isolated embedded PostgreSQL engine (PGlite), not the live Neon service.
