# Krikbuzz Live

A work-in-progress cricket match centre using Next.js, Express, PostgreSQL, Prisma, Redis and WebSockets.

## Implementation status

The repository contains a persistent demo simulator, scorecard aggregation, ordered ball replay, Redis event distribution, a responsive match centre, grounded question answering, background commentary processing, innings highlights, prediction scoring and read-only community views.

The application is **not production-ready**. Account signup/login, authenticated prediction and chat routes, administrator controls, profile pages and their integration tests remain unimplemented. Prediction submission and chat moderation services exist without public submission routes. The local 50-client load test passed as described below. Docker and hosted deployments have not been verified. The community views will remain empty until records are provisioned by an application integration.

## Local Compose

Install Docker with Compose. Copy `.env.example` to `.env` and set `POSTGRES_PASSWORD` to a local URL-safe password. Optionally set `GEMINI_API_KEY`. Then run

```sh
docker compose up --build
```

Open http://localhost:3000. The API listens on http://localhost:4000. Compose runs migrations and seeds the demo match before starting the API. PostgreSQL data is stored in a named volume.

## Development

Install Node 22 or newer, PostgreSQL and Redis. Set `DATABASE_URL`, `REDIS_URL`, and optionally `WEB_ORIGIN`, `PORT` and `GEMINI_API_KEY` in the API process environment. Set `NEXT_PUBLIC_API_URL` in the web process environment if the API is not on localhost:4000.

```sh
npm install
npx prisma generate
npx prisma migrate deploy
npx tsx prisma/seed.ts
npm run dev:api
# In another terminal
npm run dev:web
```

## API

- `GET /api/health`
- `GET /api/metrics`
- `GET /api/matches`
- `GET /api/matches/:id`
- `GET /api/matches/:id/balls?since=0`
- `GET /api/matches/:id/scorecard`
- `GET /api/matches/:id/overs?innings=1`
- `GET /api/matches/:id/innings/:innings/summary`
- `GET /api/matches/:id/leaderboard`
- `GET /api/matches/:id/chat`
- `POST /api/matches/:id/ask` with `{"question":"Who is the top scorer?"}`
- `WS /ws?matchId=demo&since=0`

The question handler supports current run rate, wickets, bowler, sixes, top scorer and the last completed over. Unsupported questions receive an explicit unavailable response. The commentary worker asks Gemini to choose from delivery based lines. It uses deterministic factual text when Gemini is unavailable or its response cannot be verified. Ask the Match also supports boundaries for the current batter and counts of fours.

## Tests

```sh
npm test
CLIENTS=50 DURATION_MS=20000 node tests/load/ws.mjs
```

The load script requires a running API. It interrupts each client halfway through the run, reconnects using the last sequence, and reports observed gaps, duplicates, ordering and delivery age. The sent count measures published deliveries, while the received count includes replay across all clients. Latency is measured from the persisted creation timestamp for deliveries created during the test.

A local macOS run with PostgreSQL 16, Redis 7.4.2 and 50 clients over 20 seconds recorded 7 published deliveries, 6,500 received frames including historical replay, 50 reconnects, and zero missing, duplicate or out-of-order messages. Average delivery age was 1.97 ms, P95 was 3 ms, and P99 was 4 ms. This short local run does not establish production capacity.

The production builds, Prisma validation and migrations, 12 Vitest tests and one Playwright browser test passed locally. For browser testing, start the web app and API, install Chromium with `npx playwright install chromium`, then run `npm run test:e2e`.

## Deployment notes

The web application can be built on Vercel with the workspace root and `apps/web` as the application. Set `NEXT_PUBLIC_API_URL` to the public HTTPS API origin at build time. Deploy the API on Render or Railway with a hosted PostgreSQL database and Redis-compatible service. Configure `DATABASE_URL`, `REDIS_URL`, `WEB_ORIGIN` and the optional Gemini key in the deployment environment. Run Prisma migrations and the seed script before starting the API. Use a WebSocket-capable host and HTTPS/WSS. The current Dockerfiles provide build entry points.

Complete the missing account, community and administration features and run integration, browser and load tests before public deployment.

## Innings highlights

At the end of each innings, the simulator queues a summary in the same database transaction as the final delivery. A background worker calculates factual highlights from stored balls. When Gemini is configured, it selects three highlights from those facts. The worker uses the first three facts when Gemini is unavailable. The match centre displays the latest completed innings once its summary is ready. The migration also queues previously completed innings for processing.

## Live updates

Live ball messages include the updated match scoreboard, current batters, bowler and partnership. The partnership migration fills the current values from stored deliveries. The browser uses this snapshot immediately and refreshes it on reconnect. New visits request the most recent 200 deliveries for the timeline. Scorecards and community panels refresh every 15 seconds and when the innings changes.

The demo alternates first and second innings. The second innings has a target based on the first innings total, and ends when the chase succeeds, ten wickets fall, or 120 legal balls are bowled. The scoreboard shows the required rate during a chase.

The match centre shows the six most recent completed over results. Community panels refresh when an over finishes, and incoming chat events appear immediately when the chat service publishes them.

## Account-dependent workspace panels

The project includes reusable voting, chat composer, profile and administrator panels in
'WorkspacePanels.tsx'. The voting panel is displayed in read-only mode until an account
integration supplies its submission callback. The API contains internal profile, prediction
and simulator services in 'workspace-services.ts'. These services are not exposed as
authenticated HTTP routes. Account integration must connect the panels and services before
fans can submit votes or chat or administrators can control the simulator.

<!-- CI automation test -->
