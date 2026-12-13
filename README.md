# Event Ticket Booking System

A small box office: people sign up, find upcoming concerts, talks, matches and plays, book tickets and cancel them before the show. Admins create, edit and delete events and add seats. Built test first for the Incubyte TDD kata.

## Urls

- Frontend: `[https://incubyte-web.netlify.app]`: [Frontend Live]([https://incubyte-web.netlify.app])
- Backend: `[https://incubyte-api.render.com]/health`: [Backend Health]([https://incubyte-api.render.com]/health)

## What it does
- Register and log in. Sessions live in httpOnly cookies, so no token ever reaches JavaScript.
- Upcoming events, soonest first. Search by name and filter by venue, category, date range and price range, all at once.
- Book any whole number of tickets up to the seats left. The Book button is disabled when an event is sold out or has started.
- My bookings shows every booking with its total and status, and cancels one while the event hasn't started. The seats go back on sale.
- Admins create, edit and delete events and add seats. Deleting cancels the event and its bookings instead of erasing them.

## Stack
- Express 5 and TypeScript: the REST API
- PostgreSQL with Prisma 7: the database
- Zod 4: request validation
- Vitest and Supertest: tests against a real Postgres database
- React 19, React Router and Vite: the single page app
- Tailwind CSS 4: styling


## Run it locally

```bash
cd api && npm i && cp .env.example .env && cp .env.test.example .env.test
npm run generate && npm run migrate -- --name init && npm run seed
npm run dev
```

The seed prints an admin email and a fresh password once, and adds nine sample events. Run it again to get a new password. The API listens on `http://localhost:3000`.

```bash
cd web && npm i && cp .env.example .env
npm run dev
```

Open `http://localhost:5173`. `VITE_API` in `web/.env` points the app at the API.

## Screenshots

| | |
| --- | --- |
| ![Booking from the events list](screenshots/booked.png) | ![My bookings with a cancelled booking](screenshots/bookings.png) |
| ![Admin editing an event](screenshots/admin-edit.png) | ![Log in](screenshots/login.png) |

![Events on a phone](screenshots/phone-events.png)

## API

| Method | Path | Who |
| --- | --- | --- |
| POST | `/api/auth/register`, `/api/auth/login`, `/api/auth/refresh`, `/api/auth/logout` | anyone |
| GET | `/api/auth/me` | logged in |
| GET | `/api/events`, `/api/events/search?name=&venue=&category=&from=&to=&minPrice=&maxPrice=` | logged in |
| POST | `/api/events/:id/book` with `{ "tickets": 2 }` | logged in |
| GET | `/api/bookings/me` | logged in |
| POST | `/api/bookings/:id/cancel` | the booking's owner |
| POST, PUT, DELETE | `/api/events`, `/api/events/:id` | admin |
| POST | `/api/events/:id/add-seats` with `{ "seats": 50 }` | admin |

Every error is JSON shaped `{ "error": ... }`. A validation error carries the field messages from Zod.

## Things:
- **The last seat is never sold twice.** Booking is one conditional update that takes the seats only while the event is active, hasn't started and has enough left. Two requests racing for the last seat get one booking and one clear refusal, and a test fires them at the same moment to prove it. Cancelling uses the same idea, so a double click can't return seats twice.
- **The total is fixed at booking time.** Price times tickets is stored on the booking, so a later price change doesn't rewrite history.
- **Delete means cancel.** An event with bookings is marked cancelled, along with its bookings, so people keep their history and see why.
- **Cookies, not bearer headers.** A 15 minute access token and a 7 day refresh token, both httpOnly. Refresh tokens are stored hashed, rotated on every use and deleted on logout. The app refreshes once on a 401 and retries.
- **Tests hit a real database.** No mocked repositories. The suite runs against `incubyte_test`, so constraints, transactions and SQL are tested as they run in production.
- **Times are stored in UTC, whatever the server's zone.** A test caught that Prisma's Postgres adapter drops the offset when the database runs in IST, which saved every start time 5.5 hours early. Each connection now runs in UTC.
- **Admins can set past dates and edit seats**, but seats never go below 0.

Not built yet: rate limiting, idempotency keys for booking (the button is disabled while a request is in flight, which covers a double click but not a retrying client) and revoking an access token before its 15 minutes run out.

## Test report

69 tests in 4 files, all passing. Coverage gate is 80%.

```text
 Test Files  4 passed (4)
      Tests  69 passed (69)

File           | % Stmts | % Branch | % Funcs | % Lines
---------------|---------|----------|---------|--------
All files      |   97.57 |    91.95 |     100 |   98.78
 src/auth      |     100 |    88.88 |     100 |     100
 src/bookings  |     100 |    96.15 |     100 |     100
 src/infra     |    90.90 |    82.60 |     100 |   95.34
```

The commit history shows each rule arriving as a failing `test:` commit first, followed by the `feat:` commit that makes it pass. Run the suite with `cd api && npm test`.

The frontend has no unit tests. Lint, type checks and the build pass, and every flow (sign up, search, book, cancel, each admin action, phone width) was walked through in Chrome with a Playwright script during development.

## My AI Usage

**Tool:** Claude (Anthropic), in the Claude app, for the whole project.

**How I used it:**

- Asked it to question me before writing anything, then made the calls myself: Node and TypeScript, Postgres, cookie sessions, delete as cancel, seats editable but never below 0, admins allowed past dates, and the admin login printed by the seed instead of stored in env.
- Had it write the failing tests from the kata's rules, then the code to pass them, one rule at a time. That is the red-green history in the commits.
- Had it build a clickable prototype of every screen before any frontend code. I sent it back once to make it plainer: one font, small flat buttons, email and password on one screen, booking inside each row.
- Had it write the frontend from the approved prototype, check every flow in a browser and write the commit messages.
- Every commit it helped with carries the `Co-authored-by: Claude` trailer, and the full chat history is in `prompts/`.

**Reflection:** Claude wrote most of the code, so my job moved to deciding, reviewing and steering. The test-first rhythm kept that honest: each rule was pinned by a test before any code existed, so I could check behaviour instead of trusting it. The best moment was the time zone bug. It only showed up because Claude compared the seed output with the database, and it would have shipped wrong start times on my own IST Postgres. Where I had to push back was the UI: its first prototype looked more designed than I wanted, and it changed course as soon as I said so.

Thanks.