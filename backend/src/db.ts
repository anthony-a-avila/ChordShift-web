import sqlite3 from "sqlite3";

// Use verbose mode for better stack traces during development
sqlite3.verbose();

// The database file will live under backend/db/chordshift.sqlite.
// When you run `npm run dev` or `npm start` from the backend folder,
// this relative path will resolve correctly.
const DB_PATH = "./db/chordshift.sqlite";

export const db = new sqlite3.Database(DB_PATH);

export function initDb(): void {
  db.serialize(() => {
    db.run(
      `
      CREATE TABLE IF NOT EXISTS progressions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT,
        progression_json TEXT NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `,
    );
  });
}
