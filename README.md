<div align="center">

<img src="docs/foodhunt/ticket.svg" width="100%" alt="FoodHunt — Follow demo order #1001 from checkout to delivery">

### One burger. Four roles. Somehow you're on every shift.

A full-stack campus delivery simulator built by [Nikhilesh Singh](https://github.com/nikkikharkwal).

**[Run locally](#run-locally)**　·　**[Take the tour](#follow-the-burger)**　·　**[Break checkout](#the-last-burger-test)**　·　**[Read the code](#under-the-hood)**

[![FoodHunt CI](https://github.com/nikkikharkwal/FoodHunt/actions/workflows/check.yml/badge.svg?branch=main)](https://github.com/nikkikharkwal/FoodHunt/actions/workflows/check.yml)
![React](https://img.shields.io/badge/React-191915?logo=react)
![TypeScript](https://img.shields.io/badge/TypeScript-191915?logo=typescript)
![Node.js](https://img.shields.io/badge/Node.js_24-191915?logo=nodedotjs)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-191915?logo=postgresql&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-191915?logo=docker)

</div>

![Customer storefront with five campus kitchens, search, vegetarian filters and a shopping bag](docs/foodhunt/customer.webp)

You came for a double cheeseburger. Now you're managing stock, running deliveries and checking the day's numbers. Welcome to FoodHunt.

**Five kitchens · 16 dishes · Four playable roles · ₹0 actually charged**

## Follow the burger

Use **Demo role** in the top right to play every part of the same order. Each browser gets a separate 24-hour demo. Stick to sample details. Nobody is coming to the library with fries.

### 01　🍔　Customer · The craving

Open **Stack House**, add the **Double cheese stack** to your bag, choose **Library** and place the ₹249 demo order. Remember that price. We'll see it again.

### 02　🍳　Restaurant · You're on the grill

Switch to **Restaurant**, select **Stack House** and check the remaining portions. Accept the order, then mark it ready for pickup. You can also add dishes, change prices and update stock.

[![Stack House restaurant dashboard with the menu and stock controls](docs/foodhunt/restaurant.webp)](docs/foodhunt/restaurant.webp)

### 03　🛵　Courier · The side quest

The queue starts empty. Mark an order ready in the kitchen and it appears here. Claim it, pick it up and mark it delivered.

[![Courier dashboard before the first pickup is ready](docs/foodhunt/courier.webp)](docs/foodhunt/courier.webp)

### 04　📊　Admin · Show me the receipt

There's the **₹249**. The admin dashboard counts one delivery and shows its value. Pause Stack House, switch back to Customer and see what happens when you try to order again.

[![Admin dashboard showing one order, one delivery and ₹249 in delivered value](docs/foodhunt/admin.webp)](docs/foodhunt/admin.webp)

**Post-credits scene**　Reopen the kitchen, go to **Customer → Orders**, leave a review and hit **Order again**.

## The last burger test

Two tabs. One portion left. Both hit checkout.

The server reads the session version, validates the bag and writes the order and stock together. The database accepts the update only if that version still matches. Once the first checkout succeeds, the second has to refresh.

| What if… | What FoodHunt does |
| --- | --- |
| The browser retries the same checkout | Recognises the checkout key and keeps one order. |
| Someone edits the price in the request | Checks it against the kitchen menu and rejects the mismatch. |
| A customer cancels or a kitchen rejects a pending order | Restores the reserved portions once. |
| The kitchen raises prices after lunch | Keeps the original price on past orders. |
| A courier tries to skip straight to delivered | Checks the current role and order status before allowing the change. |

[Read the tests ↗](tests.mjs) · [Inspect the order rules ↗](domain.mjs)

## Run locally

Install **Node.js 24** and Git. SQLite works out of the box.

```bash
git clone https://github.com/nikkikharkwal/FoodHunt.git
cd FoodHunt
npm ci
npm test
npm run build
npm start
```

Open **[localhost:3000](http://localhost:3000)**. If you already cloned the repo, run the npm commands inside your existing FoodHunt folder. Rebuild after frontend changes.

<details>
<summary><b>🐳 Run with Docker</b></summary>

```bash
docker build -t foodhunt .
docker run --rm -p 3000:3000 -v foodhunt-data:/data foodhunt
```

The named volume keeps the SQLite database across container restarts. Demo sessions still expire after 24 hours.

</details>

<details>
<summary><b>🐘 Use PostgreSQL or run the database tests</b></summary>

Set <code>DATABASE_URL</code> in your environment before starting the server. Use a dedicated database. The server creates its demo table on startup.

For PostgreSQL integration tests, set <code>TEST_DATABASE_URL</code> to a separate disposable test database and run <code>npm test</code>. Keep connection strings out of Git.

The [CI workflow](.github/workflows/check.yml) runs the suite with SQLite and PostgreSQL, then builds the app.

</details>

## Under the hood

| Part | Implementation |
| --- | --- |
| [Storefront and dashboards](main.tsx) | React, TypeScript and Vite. One role selector lets you follow an order through all four views. |
| [API and updates](server.mjs) | Express checks requests and rate-limits the API. WebSockets tell connected tabs to refresh. Polling catches missed updates. |
| [Order rules](domain.mjs) | Server-side pricing, stock checks, checkout deduplication and allowed status changes. |
| [Worker adapter](worker.mjs) | An alternative runtime that uses D1 and polling with the same order rules. |

**The design trade-off**　Each demo stores its state in one versioned database row. That keeps a checkout atomic and makes the project easy to run. Two unrelated edits in the same session can conflict, and different visitors have independent inventories. Roles are selectable demo views. A production marketplace would need separate identities, permissions, shared stock and a payment provider.

<details>
<summary><b>📼 The 2022 origin story</b></summary>

FoodHunt started as a PHP and MySQL project about cutting campus food queues. The rebuild kept the original idea and added a question worth testing. What happens when two people want the last burger?

The original prototype remains in Git history. Use the current version for demonstrations. Keep historical account data out of deployments and rotate any real credentials that appeared in earlier commits.

[Photo credits](CREDITS.md) · [Security notes](SECURITY.md)

</details>

---

<div align="center">

**Order #1001 delivered. You can clock out now.**

[More projects by Nikhilesh Singh ↗](https://github.com/nikkikharkwal?tab=repositories)

</div>
