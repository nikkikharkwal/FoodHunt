export const shops = [
  { name: "Stack House", type: "Burgers", eta: 22, img: "burger" },
  { name: "Dough Club", type: "Italian", eta: 30, img: "pizza" },
  { name: "Gully Kitchen", type: "North Indian", eta: 26, img: "curry" },
  { name: "The Green Room", type: "Bowls", eta: 18, img: "bowl" },
  { name: "Crumb & Bean", type: "Café", eta: 20, img: "cake" },
];
const menu = [
  [0, "Double cheese stack", "burger", 249, false],
  [1, "Garden pizza", "pizza", 329, true],
  [2, "House curry & rice", "curry", 269, true],
  [3, "Harvest bowl", "bowl", 219, false],
  [4, "Chocolate fudge cake", "cake", 159, true],
  [0, "Loaded fries", "fries", 129, true],
  [0, "Vanilla shake", "shake", 109, true],
  [1, "Basil farfalle", "pasta", 239, true],
  [1, "Tomato penne", "penne", 199, true],
  [2, "Shahi paneer", "paneer", 239, true],
  [2, "Malai kofta", "kofta", 229, true],
  [2, "Naan & chole", "naan", 169, true],
  [3, "Pesto pasta salad", "pasta", 189, true],
  [3, "Cold coffee", "coffee", 99, true],
  [4, "Café latte", "coffee", 119, true],
  [4, "Caramel cake", "slice", 139, true],
];
export const roles = ["Customer", "Restaurant", "Courier", "Admin"];
export function seed() {
  return {
    version: 0,
    role: 0,
    shop: 0,
    open: shops.map(() => true),
    likes: [],
    orders: [],
    items: menu.map(([shop, name, img, price, veg], id) => ({
      id,
      shop,
      name,
      img,
      price,
      veg,
      stock: 15,
    })),
  };
}
export class Invalid extends Error {}
const check = (v, msg = "Invalid request") => {
  if (!v) throw new Invalid(msg);
};
const int = (x, min, max) => Number.isSafeInteger(x) && x >= min && x <= max;
const label = (x) =>
  typeof x === "string" && x.trim().length > 0 && x.length <= 55;
export const schema =
  "CREATE TABLE IF NOT EXISTS demos (id TEXT PRIMARY KEY, version INTEGER NOT NULL, body TEXT NOT NULL, expires BIGINT NOT NULL)";
export function change(old, a) {
  const s = structuredClone(old),
    r = s.role;
  check(a && typeof a === "object");
  if (a.type === "order" && r === 0 && s.orders.some((o) => o.key === a.key))
    return old;
  check(
    a.version === s.version,
    "Another tab changed this demo. Review and retry.",
  );
  if (a.type === "switch") {
    check(int(a.role, 0, 3) && int(a.shop, 0, 4));
    s.role = a.role;
    s.shop = a.shop;
  } else if (a.type === "like") {
    check(r === 0 && int(a.shop, 0, 4));
    s.likes = s.likes.includes(a.shop)
      ? s.likes.filter((i) => i !== a.shop)
      : [...s.likes, a.shop];
  } else if (a.type === "open") {
    check(r === 3 && int(a.shop, 0, 4));
    s.open[a.shop] = !s.open[a.shop];
  } else if (a.type === "edit") {
    check(
      r === 1 &&
        label(a.name) &&
        int(a.price, 1, 9999) &&
        int(a.stock, 0, 999) &&
        typeof a.veg === "boolean",
    );
    if (a.id === -1) {
      check(s.items.length < 100 && menu.some((m) => m[2] === a.img));
      s.items.push({ id: s.items.length, shop: s.shop, img: a.img });
    }
    const i = s.items[a.id === -1 ? s.items.length - 1 : a.id];
    check(i && i.shop === s.shop);
    Object.assign(i, {
      name: a.name.trim(),
      price: a.price,
      stock: a.stock,
      veg: a.veg,
    });
  } else if (a.type === "order") {
    check(
      r === 0 &&
        s.orders.length < 100 &&
        typeof a.key === "string" &&
        /^[a-z0-9-]{16,50}$/i.test(a.key) &&
        ["Campus gate", "Library", "Hostel lobby"].includes(a.drop) &&
        Array.isArray(a.lines) &&
        a.lines.length > 0 &&
        a.lines.length <= 30,
    );
    let total = 0,
      shop = -1;
    const seen = new Set();
    const lines = a.lines.map((l) => {
      check(
        l &&
          int(l.id, 0, s.items.length - 1) &&
          !seen.has(l.id) &&
          int(l.qty, 1, 20),
      );
      seen.add(l.id);
      const i = s.items[l.id];
      check(
        (shop === -1 || shop === i.shop) && s.open[i.shop],
        "Choose one open restaurant per order.",
      );
      shop = i.shop;
      check(
        i.stock >= l.qty && i.price === l.price,
        "Price or availability changed. Review your bag.",
      );
      i.stock -= l.qty;
      total += l.qty * i.price;
      return { id: i.id, name: i.name, qty: l.qty, price: i.price };
    });
    s.orders.unshift({
      id: 1001 + s.orders.length,
      key: a.key,
      lines,
      total,
      shop,
      drop: a.drop,
      status: "Placed",
      time: Date.now(),
      rating: 0,
      review: "",
    });
  } else {
    const o = s.orders.find((o) => o.id === a.id);
    check(o, "Order not found");
    if (a.type === "review") {
      check(
        r === 0 &&
          o.status === "Delivered" &&
          int(a.rating, 1, 5) &&
          typeof a.review === "string" &&
          a.review.length <= 180,
      );
      o.rating = a.rating;
      o.review = a.review.trim();
    } else {
      const next = roles[r] + "|" + o.status + "|" + a.type;
      check(
        [
          "Customer|Placed|Cancelled",
          "Restaurant|Placed|Rejected",
          "Restaurant|Placed|Preparing",
          "Restaurant|Preparing|Ready",
          "Courier|Ready|Assigned",
          "Courier|Assigned|On the way",
          "Courier|On the way|Delivered",
        ].includes(next) &&
          (r !== 1 || s.shop === o.shop),
        "This action is unavailable for the current role or order.",
      );
      if (["Rejected", "Cancelled"].includes(a.type))
        for (const l of o.lines) s.items[l.id].stock += l.qty;
      o.status = a.type;
    }
  }
  s.version++;
  return s;
}
export async function api(req, db) {
  const url = new URL(req.url),
    headers = {
      "Cache-Control": "no-store",
      "Content-Type": "application/json",
    };
  const reply = (v, status = 200) =>
    new Response(JSON.stringify(v), { status, headers });
  try {
    const write = req.method === "POST";
    if (!write && req.method !== "GET")
      return reply({ error: "Method unavailable" }, 405);
    if (
      write &&
      (req.headers.get("origin") !== url.origin ||
        req.headers.get("content-type") !== "application/json")
    )
      return reply({ error: "Invalid origin or content type" }, 403);
    let id = req.headers
      .get("cookie")
      ?.match(/(?:^|; *)fh=([a-f0-9-]{36})(?:;|$)/)?.[1];
    const now = Date.now(),
      expires = now + 86400000;
    let row = id && (await db.get(id, now));
    if (!row) {
      if (write)
        return reply({ error: "Demo expired. Reload to start again." }, 401);
      id = crypto.randomUUID();
      row = seed();
      await db.create(id, row, expires);
      headers["Set-Cookie"] =
        "fh=" +
        id +
        "; HttpOnly; SameSite=Strict; Path=/; Max-Age=86400" +
        (url.protocol === "https:" ? "; Secure" : "");
    }
    if (!write) return reply(row);
    const raw = await req.text();
    check(raw.length < 8192);
    const updated = change(row, JSON.parse(raw));
    if (updated !== row && !(await db.save(id, row.version, updated)))
      return reply(
        { error: "Another tab updated the order. Refresh and retry." },
        409,
      );
    return reply(updated);
  } catch (e) {
    if (e instanceof Invalid || e instanceof SyntaxError)
      return reply({ error: e.message }, 400);
    console.error(e.name);
    return reply({ error: "Unable to load the demo. Please retry." }, 503);
  }
}
