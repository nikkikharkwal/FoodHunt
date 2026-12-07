<div align="center">

# 🍔 FoodHunt

**One burger. Four roles. Take an order all the way to delivery.**

<img src="public/img/burger.webp" width="220" alt="Stack House burger"> <img src="public/img/pizza.webp" width="220" alt="Dough Club pizza"> <img src="public/img/bowl.webp" width="220" alt="Harvest bowl">

React · TypeScript · Node.js · Express · SQLite / PostgreSQL

</div>

## Take the two-minute tour

This campus delivery simulator gives each browser its own five kitchens. Switch roles in the header to follow the same order from both sides of the counter.

| Role | Try this |
| --- | --- |
| Customer | Order a double cheese stack from Stack House and choose the library drop-off. |
| Restaurant | Select Stack House, accept the order and mark it ready. Check how many burgers remain. |
| Courier | Claim the delivery, pick it up and mark it delivered. |
| Admin | Check delivered value and pause a kitchen. |
| Customer | Open Orders, review your meal or order it again. |

Everything is simulated. No payment, real address or dispatch is involved. Roles are selectable within each visitor's sandbox. Sessions expire after 24 hours. Don't enter personal details.

## Run locally

Use Node 24. From the repository root run the following commands.

```sh
npm ci
npm test
npm run build
npm start
```

Open [localhost:3000](http://localhost:3000). Rebuild after editing the frontend.

## What happens if two tabs order the last burger?

The server checks price, stock, kitchen ownership and order status. It updates the order and stock together using a version check on one database row per demo. Only one competing write can succeed. A checkout key prevents a retried order from charging inventory twice. Cancelling or rejecting a pending order returns the stock. Historical orders retain their original prices.

The [tests](tests.mjs) cover conflicting requests, invalid transitions, isolation, pricing and retries. The [domain logic](domain.mjs) is shared across both server adapters. The Express server sends WebSocket refresh notifications and rate-limits API requests. Polling keeps views updated when a socket is unavailable. The separate Worker adapter uses D1 and polling.

## Hosting

The app needs a server. GitHub Pages alone cannot run the API.

- **Docker** — Run `docker build -t foodhunt .` and `docker run --rm -p 3000:3000 -v foodhunt-data:/data foodhunt`.
- **PostgreSQL** — Set DATABASE_URL to a dedicated database connection string in the host environment. The server creates the demos table at startup. Without this variable, it uses SQLite.
- **Render** — Import render.yaml as a Blueprint, supply DATABASE_URL and review the hosting plan before deploying. TRUST_PROXY=1 assumes one trusted reverse proxy that sets forwarding headers. Verify that assumption on your host. Add the deployed URL to the repository About panel.
- **CI** — GitHub Actions tests SQLite and PostgreSQL and builds the app. The workflow does not publish it.

## Scope and history

FoodHunt began as a PHP/MySQL project in 2022. This edition replaces the old web root and sample database. The earlier code remains in Git history. Never deploy that database or reuse any credentials it contained.

The demo shares one role across tabs in a browser. It caps each session at 100 orders and 100 menu items. Expired records are cleaned up when a new session starts. A real marketplace would need verified accounts, independent role grants, shared inventory across customers, payment reconciliation and operational monitoring.

Food photography comes from the original FoodHunt project and Unsplash. Images illustrate sample dishes. See [credits](CREDITS.md).

Built by [Nikhilesh Singh](https://github.com/nikkikharkwal).
