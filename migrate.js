// Explicit, offline, one-way data copy. The source remains read-only.
import { DatabaseSync } from "node:sqlite";
import { connect } from "./store.js";
if (!process.env.DATABASE_URL || !process.argv[2])
  throw Error("Set DATABASE_URL and pass a SQLite source path.");
const input = new DatabaseSync(process.argv[2], { readOnly: true });
const db = await connect();
const client = await db.pool.connect();
try {
  await client.query("BEGIN");
  await client.query("LOCK TABLE users IN ACCESS EXCLUSIVE MODE");
  if ((await client.query("SELECT id FROM users LIMIT 1")).rowCount)
    throw Error("Destination must be empty.");
  for (const table of [
    "users",
    "projects",
    "runs",
    "security",
    "identities",
    "revisions",
    "editors",
    "links",
    "keys_api",
  ]) {
    if (
      !input
        .prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?")
        .get(table)
    )
      continue;
    for (const row of input.prepare("SELECT * FROM " + table).iterate()) {
      const cols = Object.keys(row);
      if (cols.some((c) => !/^[a-z_]+$/.test(c)))
        throw Error("Unexpected column.");
      if (table === "security") row.pending = null;
      await client.query(
        "INSERT INTO " +
          table +
          "(" +
          cols.join(",") +
          ") VALUES(" +
          cols.map((_, i) => "$" + (i + 1)).join(",") +
          ")",
        Object.values(row),
      );
    }
    if (["users", "projects", "runs"].includes(table))
      await client.query(
        "SELECT setval(pg_get_serial_sequence('" +
          table +
          "','id'),COALESCE(MAX(id),0)+1,false) FROM " +
          table,
      );
  }
  await client.query("COMMIT");
  console.log("Imported workspace. Sessions and email tickets were omitted.");
} catch (e) {
  await client.query("ROLLBACK");
  throw e;
} finally {
  client.release();
  input.close();
  await db.close();
}
