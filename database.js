import { DatabaseSync } from "node:sqlite";
export function database(path) {
  const db = new DatabaseSync(path);
  db.exec(
    "PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000",
  );
  if (db.prepare("pragma user_version").get().user_version === 0) {
    db.exec(`BEGIN IMMEDIATE;
 CREATE TABLE users (
  id INTEGER PRIMARY KEY, username TEXT NOT NULL UNIQUE, display TEXT NOT NULL, salt TEXT NOT NULL, hash BLOB NOT NULL
 );
 CREATE TABLE sessions (
  token TEXT PRIMARY KEY, owner INTEGER NOT NULL REFERENCES users ON DELETE CASCADE, expires INTEGER NOT NULL
 );
 CREATE INDEX session_owner ON sessions(owner);
 CREATE TABLE projects (
  id INTEGER PRIMARY KEY AUTOINCREMENT, owner INTEGER NOT NULL REFERENCES users ON DELETE CASCADE,
  name TEXT NOT NULL, data TEXT NOT NULL, version INTEGER NOT NULL DEFAULT 1, updated INTEGER NOT NULL
 );
 CREATE INDEX project_owner ON projects(owner,updated DESC);
 CREATE TABLE runs (
  id INTEGER PRIMARY KEY AUTOINCREMENT, owner INTEGER NOT NULL REFERENCES users ON DELETE CASCADE,
  name TEXT NOT NULL, data TEXT NOT NULL, updated INTEGER NOT NULL
 );
 CREATE INDEX run_owner ON runs(owner,id DESC);
 PRAGMA user_version=2;
 COMMIT;`);
  }
  return db;
}
