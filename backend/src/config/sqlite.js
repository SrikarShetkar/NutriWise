import 'dotenv/config';
import { mkdirSync, readFileSync } from 'node:fs';
import bcrypt from 'bcryptjs';
import sqlite3 from 'sqlite3';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DATABASE_PATH = process.env.DATABASE_PATH || path.join(__dirname, '../../data/nutriwise.db');

mkdirSync(path.dirname(DATABASE_PATH), { recursive: true });
// Finish schema creation before either the seed script or HTTP server can read it.
const db = await new Promise((resolve, reject) => {
  const connection = new sqlite3.Database(DATABASE_PATH, error => {
    if (error) reject(error);
    else resolve(connection);
  });
});
db.configure('busyTimeout', 5000);
// Keep the readiness query in the same serial queue as schema creation.
db.serialize();
initializeDatabase();
await new Promise((resolve, reject) => {
  db.get('SELECT id FROM foods LIMIT 1', error => error ? reject(error) : resolve());
});

const starter = JSON.parse(readFileSync(new URL('../../data/ifct-starter.json', import.meta.url)));
for (const [code,name,protein,fats,fiber,carbs,kj] of starter) {
  await new Promise((resolve,reject)=>db.run(
    'INSERT OR IGNORE INTO sourced_foods (name,category,source,sourceId,reference,preparation,calories,protein,carbs,fats,fiber) VALUES (?,?,?,?,?,?,?,?,?,?,?)',
    [name,code.startsWith('A')?'Cereals and millets':'Grain legumes','IFCT 2017',code,
      'ICMR-NIN IFCT 2017 Table 1, '+code+'; https://nin.res.in/ebooks/IFCT2017_16122024.pdf; per 100g edible portion; available carbohydrate; kJ converted to kcal',
      ['A012','A024','A014','A011','A021','A022','A023','A018'].includes(code)?'as sold':'raw',
      Math.round(kj/4.184*10)/10,protein,carbs,fats,fiber],
    err=>err?reject(err):resolve()));
}
db.parallelize();

function initializeDatabase() {
  db.serialize(() => {
    db.run(`CREATE TABLE IF NOT EXISTS pantry_state (
      userId INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      revision INTEGER NOT NULL, payload TEXT NOT NULL)`);
    db.run(`CREATE TABLE IF NOT EXISTS wellness_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT, userId INTEGER NOT NULL, date TEXT NOT NULL,
      kind TEXT NOT NULL, payload TEXT NOT NULL)`);
    db.run('CREATE INDEX IF NOT EXISTS wellness_user_date ON wellness_events(userId,date)');
    db.run(`CREATE TABLE IF NOT EXISTS weekly_choices (
      userId INTEGER NOT NULL, day TEXT NOT NULL, choice TEXT, mode TEXT,
      PRIMARY KEY(userId,day))`);
    db.run(`CREATE TABLE IF NOT EXISTS meal_feedback (
      userId INTEGER NOT NULL, mealId INTEGER NOT NULL, liked INTEGER NOT NULL,
      PRIMARY KEY(userId,mealId))`);
    db.run(`CREATE TABLE IF NOT EXISTS sourced_foods (
      id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, category TEXT NOT NULL,
      source TEXT NOT NULL, sourceId TEXT NOT NULL, reference TEXT NOT NULL, preparation TEXT NOT NULL,
      calories REAL NOT NULL, protein REAL NOT NULL, carbs REAL NOT NULL, fats REAL NOT NULL, fiber REAL NOT NULL,
      UNIQUE(source,sourceId))`);
    db.run(`CREATE TABLE IF NOT EXISTS seasonal_foods (id INTEGER PRIMARY KEY AUTOINCREMENT, foodName TEXT NOT NULL, season TEXT NOT NULL, benefits TEXT, tips TEXT, image TEXT, createdAt DATETIME DEFAULT CURRENT_TIMESTAMP)`);
    db.run(`CREATE TABLE IF NOT EXISTS vitamin_sources (id INTEGER PRIMARY KEY AUTOINCREMENT, vitaminName TEXT NOT NULL, foods TEXT NOT NULL, benefits TEXT, deficiencySymptoms TEXT, createdAt DATETIME DEFAULT CURRENT_TIMESTAMP)`);
    db.run(`CREATE TABLE IF NOT EXISTS nutrition_tips (id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT NOT NULL, content TEXT NOT NULL, category TEXT, icon TEXT, createdAt DATETIME DEFAULT CURRENT_TIMESTAMP)`);
    // 1. Users table
    db.run(`
      CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        username TEXT UNIQUE NOT NULL,
        email TEXT UNIQUE NOT NULL,
        password TEXT NOT NULL,
        role TEXT DEFAULT 'user',
        createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
        updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // 2. User profiles table
    db.run(`
      CREATE TABLE IF NOT EXISTS user_profiles (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        userId INTEGER UNIQUE NOT NULL,
        age INTEGER,
        gender TEXT,
        height REAL,
        weight REAL,
        activityLevel TEXT,
        dietaryRestrictions TEXT,
        allergies TEXT,
        budgetPerWeek REAL,
        healthGoals TEXT,
        medicalConditions TEXT,
        preferredCuisines TEXT,
        createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
        updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (userId) REFERENCES users(id)
      )
    `);

    db.run(`CREATE TRIGGER IF NOT EXISTS delete_pantry AFTER DELETE ON users BEGIN
      DELETE FROM pantry_state WHERE userId=OLD.id;
    END`);
    db.run(`CREATE TRIGGER IF NOT EXISTS delete_studio_data AFTER DELETE ON users BEGIN
      DELETE FROM wellness_events WHERE userId=OLD.id;
      DELETE FROM weekly_choices WHERE userId=OLD.id;
      DELETE FROM meal_feedback WHERE userId=OLD.id;
    END`);
    // 3. AUTOMATIC PROFILE TRIGGER
    // This solves the "User profile not found" error by creating a profile 
    // immediately after a user signs up.
    db.run(`
      CREATE TRIGGER IF NOT EXISTS create_profile_after_signup
      AFTER INSERT ON users
      BEGIN
        INSERT INTO user_profiles (userId) VALUES (NEW.id);
      END;
    `);

    // 4. Foods table
    db.run(`
      CREATE TABLE IF NOT EXISTS foods (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        category TEXT,
        calories REAL,
        protein REAL,
        carbs REAL,
        fats REAL,
        fiber REAL,
        vitamins TEXT,
        minerals TEXT,
        price REAL,
        storageLife TEXT,
        prepTime TEXT,
        healthBenefits TEXT,
        source TEXT
      )
    `);

    // Seed a default admin account if none exists
    db.get("SELECT COUNT(*) AS count FROM users WHERE role = 'admin'", async (err, row) => {
      if (err) {
        console.error('Failed to check admin account:', err);
        return;
      }

      const adminCount = row?.count || 0;
      if (adminCount === 0 && process.env.DEFAULT_ADMIN_EMAIL && process.env.DEFAULT_ADMIN_PASSWORD?.length >= 12) {
        const hashedPassword = await bcrypt.hash(process.env.DEFAULT_ADMIN_PASSWORD, 10);
        const adminEmail = process.env.DEFAULT_ADMIN_EMAIL;
        const adminUsername = process.env.DEFAULT_ADMIN_USERNAME || 'nutriadmin';

        db.run(
          'INSERT OR IGNORE INTO users (username, email, password, role) VALUES (?, ?, ?, ?)',
          [adminUsername, adminEmail, hashedPassword, 'admin'],
          function (insertErr) {
            if (insertErr) {
              console.error('Failed to seed default admin user:', insertErr);
            } else {
              console.log(`Created default admin account: ${adminEmail}`);
            }
          }
        );
      }
    });

    // 5. Recipes table (admin-managed)
    db.run(`
      CREATE TABLE IF NOT EXISTS recipes (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        category TEXT DEFAULT 'Main Course',
        cost REAL DEFAULT 0,
        time INTEGER DEFAULT 30,
        calories INTEGER DEFAULT 300,
        protein REAL DEFAULT 10,
        difficulty TEXT DEFAULT 'Easy',
        ingredients TEXT DEFAULT '[]',
        steps TEXT DEFAULT '[]',
        tips TEXT DEFAULT '[]',
        image TEXT DEFAULT '',
        videoLink TEXT DEFAULT '',
        videoChannel TEXT DEFAULT '',
        createdBy INTEGER,
        createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
        updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (createdBy) REFERENCES users(id)
      )
    `);

    // 5b. Meal plans table
    db.run(`
      CREATE TABLE IF NOT EXISTS meal_plans (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        userId INTEGER NOT NULL,
        name TEXT,
        startDate DATE,
        endDate DATE,
        type TEXT,
        totalCalories REAL,
        budget REAL,
        createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
        updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (userId) REFERENCES users(id)
      )
    `);

    // 6. Meal plan items table
    db.run(`
      CREATE TABLE IF NOT EXISTS meal_plan_items (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        mealPlanId INTEGER NOT NULL,
        foodId INTEGER NOT NULL,
        mealType TEXT,
        dayOfWeek INTEGER,
        servingSize REAL,
        unit TEXT,
        FOREIGN KEY (mealPlanId) REFERENCES meal_plans(id),
        FOREIGN KEY (foodId) REFERENCES foods(id)
      )
    `);

    // 7. Food log table
    db.run(`
      CREATE TABLE IF NOT EXISTS food_logs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        userId INTEGER NOT NULL,
        foodId INTEGER NOT NULL,
        date DATE,
        mealType TEXT,
        servingSize REAL,
        unit TEXT,
        calories REAL,
        protein REAL,
        carbs REAL,
        fats REAL,
        fiber REAL,
        createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (userId) REFERENCES users(id),
        FOREIGN KEY (foodId) REFERENCES foods(id)
      )
    `);

    // 8. Saved foods table
    db.run(`
      CREATE TABLE IF NOT EXISTS saved_foods (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        userId INTEGER NOT NULL,
        foodId INTEGER NOT NULL,
        isFavorite BOOLEAN DEFAULT 0,
        createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (userId) REFERENCES users(id),
        FOREIGN KEY (foodId) REFERENCES foods(id),
        UNIQUE(userId, foodId)
      )
    `);
  });
}

export default db;