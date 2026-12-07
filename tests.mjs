import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { seed, change } from "./domain.mjs";
const order = {
  type: "order",
  key: crypto.randomUUID(),
  drop: "Library",
  lines: [{ id: 0, price: 249, qty: 1 }],
  version: 0,
};
const act = (s, type, data = {}) =>
  change(s, { version: s.version, type, id: 1001, ...data });
const role = (s, role, shop = 0) => act(s, "switch", { role, shop });
const placed = () => change(seed(), order);
test("server totals and retry deduplication", () => {
  let s = placed();
  assert.equal(s.orders[0].total, 249);
  assert.equal(change(s, order), s);
  assert.equal(s.items[0].stock, 14);
});
test("reject tampered prices, duplicate lines and mixed kitchens", () => {
  for (const lines of [
    [{ id: 0, price: 1, qty: 1 }],
    order.lines.concat(order.lines),
    order.lines.concat({ id: 1, qty: 1, price: 329 }),
  ])
    assert.throws(() => change(seed(), { ...order, lines }));
});
test("cancellation restores stock once", () => {
  let s = act(placed(), "Cancelled");
  assert.equal(s.items[0].stock, 15);
  assert.throws(() => act(s, "Cancelled"));
});
test("rejection restores stock", () =>
  assert.equal(act(role(placed(), 1), "Rejected").items[0].stock, 15));
test("wrong kitchen, role and skipped transitions fail", () => {
  for (const s of [placed(), role(placed(), 1, 1), role(placed(), 3)])
    assert.throws(() => act(s, "Preparing"));
  assert.throws(() => act(role(placed(), 2), "Delivered"));
});
test("deliver then review", () => {
  let s = act(act(role(placed(), 1), "Preparing"), "Ready");
  s = role(s, 2);
  for (const a of ["Assigned", "On the way", "Delivered"]) s = act(s, a);
  assert.equal(
    act(role(s, 0), "review", { rating: 5, review: "Great" }).orders[0].rating,
    5,
  );
});
test("paused kitchen rejects orders", () => {
  const s = role(act(role(seed(), 3), "open", { shop: 0 }), 0);
  assert.throws(() => change(s, { ...order, version: s.version }));
});
test("historical prices survive menu updates", () => {
  const s = act(role(placed(), 1), "edit", { ...seed().items[0], price: 300 });
  assert.equal(s.orders[0].total, 249);
});
test("HTTP isolation, origin checks and concurrent final stock reservation", async (t) => {
  const child = spawn(process.execPath, ["server.mjs"], {
    env: {
      ...process.env,
      PORT: "0",
      DB_FILE: ":memory:",
      DATABASE_URL: process.env.TEST_DATABASE_URL || "",
    },
    stdio: ["ignore", "pipe", "inherit"],
  });
  t.after(() => child.kill());
  const origin =
      "http://127.0.0.1:" +
      String((await once(child.stdout, "data"))[0])
        .trim()
        .split(" ")
        .at(-1),
    url = origin + "/api/state";
  const session = async () => {
    const r = await fetch(url);
    assert.equal(r.status, 200);
    return r.headers.get("set-cookie").split(";")[0];
  };
  const a = await session(),
    b = await session();
  assert.notEqual(a, b);
  const post = (data, source = origin) =>
    fetch(url, {
      method: "POST",
      headers: {
        origin: source,
        cookie: a,
        "content-type": "application/json",
      },
      body: JSON.stringify(data),
    });
  assert.equal((await post(order, "https://invalid.example")).status, 403);
  const last = { ...order, lines: [{ id: 0, price: 249, qty: 15 }] };
  const results = await Promise.all([
    post(last),
    post({ ...last, key: crypto.randomUUID() }),
  ]);
  assert.equal(results.filter((r) => r.ok).length, 1);
  const read = async (cookie) =>
    (await fetch(url, { headers: { cookie } })).json();
  assert.equal((await read(a)).items[0].stock, 0);
  assert.equal((await read(b)).orders.length, 0);
});
