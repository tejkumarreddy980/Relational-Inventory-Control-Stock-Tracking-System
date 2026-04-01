const sqlite3 = require('sqlite3');
const { open } = require('sqlite');
const fs = require('fs');
const path = require('path');

const dbPromise = open({
  filename: path.join(__dirname, 'database.sqlite'),
  driver: sqlite3.Database
}).then(async (db) => {
  // Check if users table exists
  const table = await db.get("SELECT name FROM sqlite_master WHERE type='table' AND name='users'");
  if (!table) {
    console.log('Initializing SQLite database schema...');
    let schema = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf-8');
    
    // SQLite syntax replacements
    schema = schema.replace(/INT AUTO_INCREMENT PRIMARY KEY/gi, 'INTEGER PRIMARY KEY AUTOINCREMENT');
    schema = schema.replace(/AUTO_INCREMENT/gi, 'AUTOINCREMENT');
    schema = schema.replace(/ENUM\([^)]+\)/gi, 'TEXT');
    schema = schema.replace(/ON UPDATE CURRENT_TIMESTAMP/gi, '');
    schema = schema.replace(/CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci/gi, '');
    schema = schema.replace(/USE inventory_db;/gi, '');
    schema = schema.replace(/DROP DATABASE IF EXISTS inventory_db;/gi, '');
    schema = schema.replace(/CREATE DATABASE inventory_db/gi, '--');

    try {
      await db.exec(schema);
      console.log('✅ SQLite schema initialized and seeded');
    } catch (err) {
      console.error('❌ Error executing schema:', err);
    }
  }
  console.log('✅ Base DB connected');
  return db;
}).catch(err => {
  console.error('❌ SQLite connection failed:', err);
});

const pool = {
  getConnection: async () => {
    return {
      release: () => {},
      query: async (sql, params) => pool.query(sql, params)
    };
  },
  query: async (sql, params) => {
    const db = await dbPromise;
    const isSelect = sql.trim().toUpperCase().startsWith('SELECT');
    // Ensure params is array if missing to prevent sqlite errors
    const p = params || [];
    try {
      if (isSelect) {
        const rows = await db.all(sql, p);
        return [rows, null];
      } else {
        const result = await db.run(sql, p);
        return [{ insertId: result.lastID, affectedRows: result.changes }, null];
      }
    } catch(err) {
       console.error("Query Error", err);
       throw err;
    }
  }
};

module.exports = pool;
