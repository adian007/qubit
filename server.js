import { connect } from "./store.js";
import { createApp } from "./app.js";
const db = await connect();
const server = createApp(db, process.env.SECURE_COOKIES !== "false").listen(
  Number(process.env.PORT || 3000),
  "0.0.0.0",
);
for (const signal of ["SIGINT", "SIGTERM"])
  process.on(signal, () => server.close(() => db.close()));
