import { DatabaseSync, backup } from "node:sqlite";
import { existsSync } from "node:fs";
const target = process.argv[2];
if (!target || existsSync(target))
  throw Error("Provide a new backup filename.");
process.umask(0o077);
const db = new DatabaseSync(process.env.DB_PATH || "lab.sqlite", {
  readOnly: true,
});
await backup(db, target);
db.close();
const copy = new DatabaseSync(target);
if (
  copy
    .prepare(
      "SELECT name FROM sqlite_master WHERE type='table' AND name='sessions'",
    )
    .get()
)
  copy.exec("DELETE FROM sessions; VACUUM");
if (copy.prepare("PRAGMA integrity_check").get().integrity_check !== "ok")
  throw Error("Integrity check failed.");
copy.close();
console.log("Verified backup saved to " + target);
