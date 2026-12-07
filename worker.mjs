import { api, schema } from "./domain.mjs";
import assets from "./web-assets.json";
let ready = false;
export default {
  async fetch(req, env) {
    const path = new URL(req.url).pathname;
    if (path === "/transport") return new Response("poll");
    if (path !== "/api/state") {
      const file = Object.hasOwn(assets, path) ? assets[path] : null;
      if (!file) return new Response("Missing", { status: 404 });
      return new Response(
        Uint8Array.from(atob(file[1]), (c) => c.charCodeAt(0)),
        {
          headers: {
            "Content-Type": file[0],
            "X-Content-Type-Options": "nosniff",
          },
        },
      );
    }
    const db = env.DB;
    if (!ready) {
      await db.prepare(schema).run();
      ready = true;
    }
    return api(req, {
      async get(id, t) {
        const row = await db
          .prepare("SELECT body FROM demos WHERE id=? AND expires>?")
          .bind(id, t)
          .first();
        return row && JSON.parse(row.body);
      },
      async create(id, s, t) {
        await db.batch([
          db.prepare("DELETE FROM demos WHERE expires<?").bind(Date.now()),
          db
            .prepare("INSERT INTO demos VALUES(?,?,?,?)")
            .bind(id, 0, JSON.stringify(s), t),
        ]);
      },
      async save(id, v, s) {
        return (
          (
            await db
              .prepare(
                "UPDATE demos SET version=?,body=? WHERE id=? AND version=?",
              )
              .bind(s.version, JSON.stringify(s), id, v)
              .run()
          ).meta.changes === 1
        );
      },
    });
  },
};
