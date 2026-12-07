import express from "express";
import { rateLimit } from "express-rate-limit";
import { WebSocketServer } from "ws";
import { createServer } from "node:http";
import { DatabaseSync } from "node:sqlite";
import pg from "pg";
import { api, schema } from "./domain.mjs";
const pool = process.env.DATABASE_URL
  ? new pg.Pool({ connectionString: process.env.DATABASE_URL })
  : null;
const sqlite = pool
  ? null
  : new DatabaseSync(process.env.DB_FILE || "food.sqlite");
async function sql(q, ...args) {
  if (pool) {
    let n = 0;
    return pool.query(
      q.replace(/\?/g, () => "$" + ++n),
      args,
    );
  }
  const st = sqlite.prepare(q);
  return q.startsWith("SELECT")
    ? { rows: st.all(...args) }
    : { rowCount: Number(st.run(...args).changes) };
}
await sql(schema);
const db = {
  async get(id, t) {
    const row = (
      await sql("SELECT body FROM demos WHERE id=? AND expires>?", id, t)
    ).rows[0];
    return row && JSON.parse(row.body);
  },
  async create(id, s, t) {
    await sql("DELETE FROM demos WHERE expires<?", Date.now());
    await sql("INSERT INTO demos VALUES(?,?,?,?)", id, 0, JSON.stringify(s), t);
  },
  async save(id, v, s) {
    return (
      (
        await sql(
          "UPDATE demos SET version=?,body=? WHERE id=? AND version=?",
          s.version,
          JSON.stringify(s),
          id,
          v,
        )
      ).rowCount === 1
    );
  },
};
const app = express(),
  server = createServer(app),
  ws = new WebSocketServer({ server, path: "/events", maxPayload: 512 });
app.disable("x-powered-by");
if (process.env.TRUST_PROXY === "1") app.set("trust proxy", 1);
ws.on("connection", (socket, req) => {
  if (
    !req.headers.cookie ||
    !["https://" + req.headers.host, "http://" + req.headers.host].includes(
      req.headers.origin,
    )
  )
    return socket.close();
  socket.session = req.headers.cookie;
});
app.use(
  "/api",
  rateLimit({ windowMs: 60000, limit: 160 }),
  express.text({ type: "application/json", limit: "8kb" }),
);
app.all("/api/state", async (req, res) => {
  const result = await api(
    new Request(req.protocol + "://" + req.get("host") + "/api/state", {
      method: req.method,
      headers: req.headers,
      body: req.method === "POST" ? req.body : undefined,
    }),
    db,
  );
  if (req.method === "POST" && result.ok)
    for (const c of ws.clients)
      if (c.session === req.headers.cookie && c.readyState === 1)
        c.send("refresh");
  res
    .status(result.status)
    .set(Object.fromEntries(result.headers))
    .send(await result.text());
});
app.get("/transport", (_, res) => res.send("ws"));
app.use(express.static("web"));
server.listen(Number(process.env.PORT || 3000), () =>
  console.log("FoodHunt listening on " + server.address().port),
);
