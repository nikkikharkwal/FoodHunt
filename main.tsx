import { useEffect, useRef, useState as use } from "react";
import { createRoot } from "react-dom/client";
import { shops, roles } from "./domain.mjs";
import "./style.css";
type Item = {
  id: number;
  shop: number;
  name: string;
  img: string;
  veg: boolean;
  price: number;
  stock: number;
};
type Line = { id: number; qty: number; price: number; name: string };
type Order = {
  id: number;
  shop: number;
  drop: string;
  status: string;
  time: number;
  lines: Line[];
  total: number;
  rating: number;
  review: string;
};
type State = {
  role: number;
  shop: number;
  version: number;
  open: boolean[];
  likes: number[];
  items: Item[];
  orders: Order[];
};
const money = (x: number) => "₹" + x.toLocaleString("en-IN"),
  photo = (s: string) => "/img/" + s + ".webp";
const actions: Record<string, string[]> = {
  "0Placed": ["Cancelled"],
  "1Placed": ["Preparing", "Rejected"],
  "1Preparing": ["Ready"],
  "2Ready": ["Assigned"],
  "2Assigned": ["On the way"],
  "2On the way": ["Delivered"],
};
const verbs: Record<string, string> = {
  Cancelled: "Cancel order",
  Preparing: "Accept & prepare",
  Rejected: "Reject order",
  Ready: "Ready for pickup",
  Assigned: "Claim delivery",
  "On the way": "Picked up",
  Delivered: "Mark delivered",
};
function App() {
  const [s, S] = use<State>(),
    [page, P] = use("Explore"),
    [shop, H] = use(-1),
    [q, Q] = use(""),
    [veg, V] = use(false),
    [fav, F] = use(false),
    [bag, B] = use<Line[]>([]),
    [drop, D] = use("Campus gate"),
    [err, E] = use(""),
    [busy, Z] = use(false),
    [edit, T] = use<Item | null>(null),
    [loaded, L] = use(false),
    [msg, M] = use("");
  const key = useRef(""),
    lock = useRef(false);
  function accept(data: State) {
    S((prev) => (!prev || data.version >= prev.version ? data : prev));
  }
  async function refresh() {
    try {
      const r = await fetch("/api/state", { cache: "no-store" });
      if (!r.ok) throw Error();
      accept(await r.json());
      L(true);
    } catch {
      L(false);
    }
  }
  useEffect(() => {
    refresh();
    let socket: WebSocket | undefined,
      dead = false;
    fetch("/transport")
      .then((r) => r.text())
      .then((t) => {
        if (t === "ws" && !dead) {
          socket = new WebSocket(
            location.origin.replace(/^http/, "ws") + "/events",
          );
          socket.onmessage = refresh;
        }
      })
      .catch(() => {});
    const timer = setInterval(() => {
      if (!document.hidden) refresh();
    }, 4000);
    return () => {
      dead = true;
      clearInterval(timer);
      socket?.close();
    };
  }, []);
  async function send(a: object, done?: () => void) {
    if (lock.current) return;
    lock.current = true;
    Z(true);
    E("");
    M("");
    try {
      const r = await fetch("/api/state", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...a, version: s?.version }),
      });
      const d = await r.json();
      if (!r.ok) throw Error(d.error);
      accept(d);
      done?.();
    } catch (e) {
      E(e instanceof Error ? e.message : "Try again");
      refresh();
    } finally {
      lock.current = false;
      Z(false);
    }
  }
  if (!s)
    return (
      <main>
        <h1>FoodHunt</h1>
        <p>
          {loaded
            ? "Opening your kitchen…"
            : "Connecting to the kitchen… If this persists, reload the page."}
        </p>
        <button onClick={() => location.reload()}>Reload</button>
      </main>
    );
  const { role, items, orders, open, likes } = s;
  const count = bag.reduce((n, i) => n + i.qty, 0),
    total = bag.reduce((n, i) => n + i.qty * i.price, 0);
  const relevant = orders.filter((o) =>
    role === 1
      ? o.shop === s.shop
      : role === 2
        ? ["Ready", "Assigned", "On the way", "Delivered"].includes(o.status)
        : true,
  );
  function go(p: string, h = -1) {
    P(p);
    H(h);
    Q("");
    V(false);
    F(false);
    E("");
    M("");
    T(null);
    window.scrollTo(0, 0);
  }
  function change(lines: Line[]) {
    key.current = crypto.randomUUID();
    B(lines);
    E("");
  }
  function add(i: Item, delta: number) {
    const existing = bag.find((l) => l.id === i.id),
      n = (existing?.qty || 0) + delta;
    if (delta > 0 && bag.length && items[bag[0].id].shop !== i.shop) {
      E(
        "Your bag is from another kitchen. Finish that order or empty your bag first.",
      );
      return;
    }
    if (delta > 0 && (n > i.stock || n > 20)) {
      E("No more portions available for this order.");
      return;
    }
    change(
      existing
        ? bag
            .map((l) =>
              l.id === i.id
                ? { ...l, qty: n, price: i.price, name: i.name }
                : l,
            )
            .filter((l) => l.qty > 0)
        : [...bag, { id: i.id, name: i.name, price: i.price, qty: 1 }],
    );
  }
  const qty = (i: Item) => bag.find((l) => l.id === i.id)?.qty || 0;
  function controls(i: Item) {
    return qty(i) ? (
      <div className="step">
        <button aria-label={"Remove one " + i.name} onClick={() => add(i, -1)}>
          −
        </button>
        {qty(i)}
        <button
          aria-label={"Add one " + i.name}
          disabled={qty(i) >= Math.min(20, i.stock) || !open[i.shop]}
          onClick={() => add(i, 1)}
        >
          +
        </button>
      </div>
    ) : (
      <button
        className="add"
        disabled={!i.stock || !open[i.shop]}
        onClick={() => add(i, 1)}
      >
        {!open[i.shop] ? "Closed" : i.stock ? "＋ Add" : "Sold out"}
      </button>
    );
  }
  function heart(i: number) {
    return (
      <button
        className="heart"
        aria-label={"Favourite " + shops[i].name}
        aria-pressed={likes.includes(i)}
        onClick={() => send({ type: "like", shop: i })}
      >
        {likes.includes(i) ? "♥" : "♡"}
      </button>
    );
  }
  const matches = (i: Item) =>
    (shop < 0 || i.shop === shop) &&
    (!veg || i.veg) &&
    (!fav || likes.includes(i.shop)) &&
    [i.name, shops[i.shop].name, shops[i.shop].type]
      .join(" ")
      .toLowerCase()
      .includes(q.trim().toLowerCase());
  const filtered = items.filter(matches);
  const reviews = orders.filter((o) => o.rating && o.shop === shop);
  const sales = relevant
    .filter((o) => o.status === "Delivered")
    .reduce((n, o) => n + o.total, 0);
  function card(i: Item) {
    return (
      <article key={i.id}>
        <img src={photo(i.img)} alt="" />
        <div className="pad">
          <small>
            {i.veg ? "🟢 Veg" : "Non-veg"} · {shops[i.shop].name}
          </small>
          <h3>{i.name}</h3>
          <div className="row">
            <b>{money(i.price)}</b>
            {role === 1 ? (
              <button onClick={() => T(i)}>Edit · {i.stock} left</button>
            ) : (
              controls(i)
            )}
          </div>
        </div>
      </article>
    );
  }
  function order(o: Order) {
    return (
      <article className="pad" key={o.id}>
        <div className="row">
          <b>
            #{o.id} · {shops[o.shop].name}
          </b>
          <span className="tag">{o.status}</span>
        </div>
        <p>
          {new Date(o.time).toLocaleString()} · {o.drop}
        </p>
        {o.lines.map((l) => (
          <div className="row" key={l.id}>
            <span>
              {l.qty} × {l.name}
            </span>
            {money(l.price * l.qty)}
          </div>
        ))}
        <hr />
        <div className="row">
          <b>{money(o.total)}</b>
          <small>Demo · No charge</small>
        </div>
        {o.rating > 0 && (
          <p>
            ★ {o.rating}/5 {o.review}
          </p>
        )}
        {(actions[role + o.status] || []).map((type) => (
          <button
            key={type}
            disabled={busy}
            onClick={() => send({ type, id: o.id })}
          >
            {verbs[type]}
          </button>
        ))}
        {role === 0 && (
          <>
            <button
              onClick={() => {
                if (bag.length && !confirm("Replace the current bag?")) return;
                change(
                  o.lines.map((l) => ({
                    ...l,
                    price: items[l.id].price,
                    name: items[l.id].name,
                  })),
                );
                go("Bag");
              }}
            >
              Order again
            </button>
            {o.status === "Delivered" && (
              <form
                className="line"
                onSubmit={(e) => {
                  e.preventDefault();
                  const f = new FormData(e.currentTarget);
                  send(
                    {
                      type: "review",
                      id: o.id,
                      rating: Number(f.get("rating")),
                      review: f.get("review"),
                    },
                    () => M("Review saved."),
                  );
                }}
              >
                <select
                  name="rating"
                  aria-label="Rating"
                  defaultValue={o.rating || 5}
                >
                  {[5, 4, 3, 2, 1].map((v) => (
                    <option key={v} value={v}>
                      {v} ★
                    </option>
                  ))}
                </select>
                <input
                  name="review"
                  aria-label="Review"
                  placeholder="How was it?"
                  maxLength={180}
                  defaultValue={o.review}
                />
                <button>Save review</button>
              </form>
            )}
          </>
        )}
      </article>
    );
  }
  const invalid = bag.some(
    (l) =>
      l.qty > items[l.id].stock ||
      l.price !== items[l.id].price ||
      !open[items[l.id].shop],
  );
  return (
    <>
      <header>
        <div className="wrap bar">
          <button className="logo" onClick={() => go("Explore")}>
            <span>F</span>FoodHunt
          </button>
          {role === 0 && (
            <nav>
              {["Explore", "Orders"].map((p) => (
                <button
                  key={p}
                  aria-current={page === p ? "page" : undefined}
                  onClick={() => go(p)}
                >
                  {p}
                </button>
              ))}
            </nav>
          )}
          <label className="role">
            Demo role{" "}
            <select
              aria-label="Demo role"
              value={role}
              disabled={busy}
              onChange={(e) =>
                send(
                  { type: "switch", role: +e.target.value, shop: s.shop },
                  () => go("Explore"),
                )
              }
            >
              {roles.map((r, i) => (
                <option key={r} value={i}>
                  {r}
                </option>
              ))}
            </select>
          </label>
          {role === 0 && (
            <button className="dark" onClick={() => go("Bag")}>
              Bag · {count}
            </button>
          )}
        </div>
      </header>
      <main>
        {!loaded && <p role="alert">Connection lost. Retrying…</p>}
        {err && (
          <div className="alert" role="alert">
            {err} <button onClick={() => E("")}>Dismiss</button>
          </div>
        )}
        {msg && <p role="status">{msg}</p>}
        {role === 0 && page === "Explore" && (
          <>
            {shop < 0 ? (
              <section className="hero">
                <div>
                  <small>● &nbsp; CAMPUS DELIVERY &nbsp; / &nbsp; DEMO</small>
                  <h1>
                    Big cravings.
                    <br />
                    Fast bites.
                  </h1>
                  <p>Five campus kitchens. One spot to order.</p>
                  <button
                    className="orange"
                    onClick={() => document.getElementById("search")?.focus()}
                  >
                    Find my food &nbsp; ↓
                  </button>
                </div>
              </section>
            ) : (
              <>
                <button onClick={() => go("Explore")}>← All kitchens</button>
                <h1>{shops[shop].name}</h1>
                <p>
                  {shops[shop].type} · {shops[shop].eta} min ·{" "}
                  {open[shop] ? "Open" : "Closed"} {heart(shop)}
                </p>
              </>
            )}
            <div className="filters">
              <input
                id="search"
                type="search"
                aria-label="Search dishes or kitchens"
                placeholder="Search dishes, kitchens or cuisines…"
                value={q}
                onChange={(e) => Q(e.target.value)}
              />
              <button aria-pressed={veg} onClick={() => V(!veg)}>
                ● Veg only
              </button>
              {shop < 0 && (
                <button aria-pressed={fav} onClick={() => F(!fav)}>
                  ♡ Favourites
                </button>
              )}
            </div>
            {shop < 0 && (
              <>
                <h2>Campus kitchens</h2>
                <div className="shops">
                  {shops.map(
                    (k, i) =>
                      filtered.some((a) => a.shop === i) && (
                        <article key={i}>
                          <button
                            className="shop"
                            onClick={() => go("Explore", i)}
                          >
                            <img src={photo(k.img)} alt="" />
                            <div className="pad">
                              <h3>{k.name}</h3>
                              <small>
                                {k.type} · {open[i] ? k.eta + " min" : "Closed"}
                              </small>
                            </div>
                          </button>
                          {heart(i)}
                        </article>
                      ),
                  )}
                </div>
              </>
            )}
            <h2>{shop < 0 ? "On the menu" : "Menu"}</h2>
            <div className="grid">{filtered.map(card)}</div>
            {!filtered.length && <p>No matches. Try clearing a filter.</p>}
            {reviews.length > 0 && (
              <>
                <h2>Reviews</h2>
                {reviews.map((o) => (
                  <p key={o.id}>
                    ★ {o.rating}/5 {o.review}
                  </p>
                ))}
              </>
            )}
            {count > 0 && (
              <button className="floating orange" onClick={() => go("Bag")}>
                View bag · {count} · {money(total)} →
              </button>
            )}
          </>
        )}
        {role === 0 && page === "Bag" && (
          <>
            <h1>Your bag</h1>
            {!count ? (
              <button onClick={() => go("Explore")}>
                Find something delicious →
              </button>
            ) : (
              <article className="pad">
                <h2>{shops[items[bag[0].id].shop].name}</h2>
                {bag.map((l) => (
                  <div className="row" key={l.id}>
                    <b>
                      {l.name} · {money(l.price * l.qty)}
                    </b>
                    {controls(items[l.id])}
                  </div>
                ))}
                <hr />
                <label>
                  Demo drop-off{" "}
                  <select value={drop} onChange={(e) => D(e.target.value)}>
                    <option>Campus gate</option>
                    <option>Library</option>
                    <option>Hostel lobby</option>
                  </select>
                </label>
                <p>
                  Simulated checkout. No money changes hands and no food is
                  dispatched.
                </p>
                {invalid && (
                  <p>
                    Check stock, prices and opening status. Remove unavailable
                    items and add changed items again.
                  </p>
                )}
                <button
                  disabled={busy || invalid}
                  className="orange"
                  onClick={() =>
                    send(
                      { type: "order", key: key.current, lines: bag, drop },
                      () => {
                        change([]);
                        go("Orders");
                      },
                    )
                  }
                >
                  Place demo order · {money(total)}
                </button>
                <button onClick={() => change([])}>Empty bag</button>
              </article>
            )}
          </>
        )}
        {role !== 0 && (
          <>
            <h1>{roles[role]} dashboard</h1>
            {role === 1 && (
              <select
                aria-label="Managed restaurant"
                value={s.shop}
                onChange={(e) =>
                  send({ type: "switch", role, shop: +e.target.value }, () =>
                    T(null),
                  )
                }
              >
                {shops.map((k, i) => (
                  <option key={i} value={i}>
                    {k.name}
                  </option>
                ))}
              </select>
            )}
            <p>
              {role === 1
                ? "Accept an order, prepare it, then mark it ready for pickup."
                : role === 2
                  ? "Claim a ready order, pick it up and mark it delivered."
                  : "Control which kitchens accept orders in this demo."}
            </p>
            <div className="stats">
              <b>
                {relevant.length} {relevant.length === 1 ? "order" : "orders"}
              </b>
              <b>
                {relevant.filter((o) => o.status === "Delivered").length}{" "}
                delivered
              </b>
              <b>{money(sales)} delivered value</b>
            </div>
          </>
        )}
        {role === 3 && (
          <article className="pad">
            {shops.map((k, i) => (
              <div className="row" key={i}>
                <b>
                  {k.name} · {open[i] ? "Open" : "Closed"}
                </b>
                <button onClick={() => send({ type: "open", shop: i })}>
                  {open[i] ? "Pause" : "Reopen"}
                </button>
              </div>
            ))}
          </article>
        )}
        {(role !== 0 || page === "Orders") && (
          <>
            <h2>{role === 0 ? "Your orders" : "Orders"}</h2>
            {role === 0 && (
              <p>
                To run the demo, switch to Restaurant and select the kitchen,
                then switch to Courier after pickup is ready. Return here to
                review a delivery.
              </p>
            )}
            {!relevant.length && <p>No orders here yet.</p>}
            <div className="orders">{relevant.map(order)}</div>
          </>
        )}
        {role === 1 && (
          <>
            <h2>Menu & stock</h2>
            <button
              onClick={() =>
                T({
                  id: -1,
                  name: "",
                  img: shops[s.shop].img,
                  price: 100,
                  stock: 10,
                  veg: true,
                  shop: s.shop,
                })
              }
            >
              ＋ New dish
            </button>
            {edit && (
              <dialog
                open
                ref={(el) => {
                  if (el && !el.matches(":modal")) {
                    el.close();
                    el.showModal();
                  }
                }}
                onCancel={() => T(null)}
              >
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    send({ type: "edit", ...edit }, () => T(null));
                  }}
                >
                  <h2>Dish details</h2>
                  <label>
                    Name
                    <input
                      required
                      maxLength={55}
                      value={edit.name}
                      onChange={(e) => T({ ...edit, name: e.target.value })}
                    />
                  </label>
                  {(["price", "stock"] as const).map((k) => (
                    <label key={k}>
                      {k === "price" ? "Price (₹)" : "Portions available"}
                      <input
                        type="number"
                        required
                        min={k === "price" ? 1 : 0}
                        max={k === "price" ? 9999 : 999}
                        value={edit[k]}
                        onChange={(e) => T({ ...edit, [k]: +e.target.value })}
                      />
                    </label>
                  ))}
                  <label>
                    <input
                      type="checkbox"
                      checked={edit.veg}
                      onChange={(e) => T({ ...edit, veg: e.target.checked })}
                    />{" "}
                    Vegetarian
                  </label>
                  {edit.id === -1 && (
                    <label>
                      Photo
                      <select
                        value={edit.img}
                        onChange={(e) => T({ ...edit, img: e.target.value })}
                      >
                        {[...new Set(items.map((i) => i.img))].map((k) => (
                          <option key={k}>{k}</option>
                        ))}
                      </select>
                    </label>
                  )}
                  {err && <p>{err}</p>}
                  <button className="orange" disabled={busy}>
                    Save dish
                  </button>
                  <button type="button" onClick={() => T(null)}>
                    Cancel
                  </button>
                </form>
              </dialog>
            )}
            <div className="grid">
              {items.filter((i) => i.shop === s.shop).map(card)}
            </div>
          </>
        )}
        <footer>
          FoodHunt · Portfolio demo by Nikhilesh Singh · Sample data resets
          after 24 hours. No real orders or payments.
        </footer>
      </main>
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
