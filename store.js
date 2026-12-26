import pg from "pg";
import { database } from "./database.js";
pg.types.setTypeParser(20, Number);
const base = `
CREATE TABLE IF NOT EXISTS users(id SERIAL PRIMARY KEY,username TEXT NOT NULL UNIQUE,display TEXT NOT NULL,salt TEXT NOT NULL,hash BYTEA NOT NULL);
CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY,owner INTEGER NOT NULL REFERENCES users ON DELETE CASCADE,expires BIGINT NOT NULL);
CREATE TABLE IF NOT EXISTS projects(id SERIAL PRIMARY KEY,owner INTEGER NOT NULL REFERENCES users ON DELETE CASCADE,name TEXT NOT NULL,data TEXT NOT NULL,version INTEGER NOT NULL DEFAULT 1,updated BIGINT NOT NULL);
CREATE TABLE IF NOT EXISTS runs(id SERIAL PRIMARY KEY,owner INTEGER NOT NULL REFERENCES users ON DELETE CASCADE,name TEXT NOT NULL,data TEXT NOT NULL,updated BIGINT NOT NULL);
CREATE INDEX IF NOT EXISTS project_owner ON projects(owner,updated DESC);
CREATE INDEX IF NOT EXISTS run_owner ON runs(owner,id DESC);`;
const extension = `
CREATE TABLE IF NOT EXISTS revisions(project INTEGER REFERENCES projects ON DELETE CASCADE,version INTEGER,name TEXT,data TEXT,updated BIGINT,PRIMARY KEY(project,version));
CREATE TABLE IF NOT EXISTS editors(project INTEGER REFERENCES projects ON DELETE CASCADE,member INTEGER REFERENCES users ON DELETE CASCADE,PRIMARY KEY(project,member));
CREATE TABLE IF NOT EXISTS links(project INTEGER PRIMARY KEY REFERENCES projects ON DELETE CASCADE,token TEXT UNIQUE NOT NULL);
CREATE TABLE IF NOT EXISTS keys_api(owner INTEGER PRIMARY KEY REFERENCES users ON DELETE CASCADE,token TEXT UNIQUE NOT NULL);
CREATE TABLE IF NOT EXISTS security(owner INTEGER PRIMARY KEY REFERENCES users ON DELETE CASCADE,secret TEXT, pending TEXT,email TEXT UNIQUE,used BIGINT);
CREATE TABLE IF NOT EXISTS tickets(token TEXT PRIMARY KEY,owner INTEGER REFERENCES users ON DELETE CASCADE,kind TEXT,value TEXT,expires BIGINT);
CREATE TABLE IF NOT EXISTS identities(provider TEXT,subject TEXT,owner INTEGER REFERENCES users ON DELETE CASCADE,PRIMARY KEY(provider,subject));`;
const archive = `INSERT INTO revisions VALUES(OLD.id,OLD.version,OLD.name,OLD.data,OLD.updated);
DELETE FROM revisions WHERE project=OLD.id AND version<=OLD.version-50;`;
export function sqliteStore(db) {
  db.exec(
    extension +
      "CREATE TRIGGER IF NOT EXISTS archive BEFORE UPDATE ON projects BEGIN " +
      archive +
      " END;",
  );
  return {
    get: (sql, ...args) => db.prepare(sql).get(...args),
    all: (sql, ...args) => db.prepare(sql).all(...args),
    run: (sql, ...args) => db.prepare(sql).run(...args).changes,
    close: () => db.close(),
  };
}
export async function connect(url = process.env.DATABASE_URL) {
  if (!url) return sqliteStore(database(process.env.DB_PATH || "lab.sqlite"));
  const pool = new pg.Pool({
    connectionString: url,
    max: 10,
    connectionTimeoutMillis: 6000,
  });
  await pool.query(
    base +
      extension +
      `
 CREATE OR REPLACE FUNCTION keep_history() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN ${archive} RETURN NEW; END $$;
 CREATE OR REPLACE TRIGGER archive BEFORE UPDATE ON projects FOR EACH ROW EXECUTE FUNCTION keep_history();`,
  );
  async function query(sql, ...args) {
    let i = 0;
    return pool.query(
      sql.replaceAll("?", () => "$" + ++i),
      args,
    );
  }
  return {
    get: async (...a) => (await query(...a)).rows[0],
    all: async (...a) => (await query(...a)).rows,
    run: async (...a) => (await query(...a)).rowCount,
    close: () => pool.end(),
    pool,
  };
}
