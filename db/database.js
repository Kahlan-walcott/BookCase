// Database layer: SQLite file at db/data/hobbyshelf.db (created on first run).
const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite'); // built into Node 22.5+

const dir = path.join(__dirname, 'data');
fs.mkdirSync(dir, { recursive: true });

const db = new DatabaseSync(path.join(dir, 'hobbyshelf.db'));
db.exec('PRAGMA foreign_keys = ON;');
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    email      TEXT NOT NULL UNIQUE,
    name       TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE TABLE IF NOT EXISTS books (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title      TEXT NOT NULL,
    author     TEXT NOT NULL DEFAULT '',
    isbn       TEXT NOT NULL DEFAULT '',
    cover      TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE INDEX IF NOT EXISTS books_by_user ON books(user_id);
`);

// Adds the category column to databases created before sorting existed.
const bookColumns = db.prepare('PRAGMA table_info(books)').all().map((c) => c.name);
if (!bookColumns.includes('category')) {
  db.exec("ALTER TABLE books ADD COLUMN category TEXT NOT NULL DEFAULT ''");
}

const COLUMNS = 'id, title, author, isbn, cover, category';
const EDITABLE = ['title', 'author', 'isbn', 'cover', 'category'];

const users = {
  // Creates the user if the email is new; otherwise returns the existing one.
  upsert(email, name) {
    db.prepare('INSERT OR IGNORE INTO users (email, name) VALUES (?, ?)').run(email, name);
    return db.prepare('SELECT id, email, name FROM users WHERE email = ?').get(email);
  },
  find(id) {
    return db.prepare('SELECT id, email, name FROM users WHERE id = ?').get(id);
  }
};

const books = {
  listForUser(userId) {
    return db.prepare(
      `SELECT ${COLUMNS} FROM books WHERE user_id = ? ORDER BY created_at, id`
    ).all(userId);
  },
  add(userId, { title, author = '', isbn = '', cover = null, category = '' }) {
    const result = db.prepare(
      'INSERT INTO books (user_id, title, author, isbn, cover, category) VALUES (?, ?, ?, ?, ?, ?)'
    ).run(userId, title, author, isbn, cover, category);
    return db.prepare(`SELECT ${COLUMNS} FROM books WHERE id = ?`).get(result.lastInsertRowid);
  },
  // Changes only the fields given in `fields`. Returns the updated book, or null if it isn't this user's.
  update(userId, id, fields) {
    const current = db.prepare(
      `SELECT ${COLUMNS} FROM books WHERE id = ? AND user_id = ?`
    ).get(id, userId);
    if (!current) return null;

    const next = { ...current };
    for (const key of EDITABLE) {
      if (key in fields) next[key] = fields[key];
    }
    db.prepare(
      'UPDATE books SET title = ?, author = ?, isbn = ?, cover = ?, category = ? WHERE id = ? AND user_id = ?'
    ).run(next.title, next.author, next.isbn, next.cover, next.category, id, userId);
    return next;
  },
  remove(userId, id) {
    return db.prepare('DELETE FROM books WHERE id = ? AND user_id = ?')
      .run(id, userId).changes > 0;
  }
};

module.exports = { db, users, books };