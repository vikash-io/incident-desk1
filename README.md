# IncidentDesk

**IncidentDesk** is a full-stack (MERN) incident management app for engineering teams. When something breaks in production, the team reports it, takes ownership, works through a controlled workflow and records how it was fixed. Every step is logged on a timeline, and the dashboard shows how quickly the team responds.

**The problem it solves:** many small teams coordinate outages in chat groups. Nobody is sure who owns a problem, history gets lost, incidents get closed without a confirmed fix, and nobody can answer "how fast do we fix things?". IncidentDesk gives every incident an owner, an enforced lifecycle, an audit trail and response metrics.

![Dashboard](docs/screenshots/dashboard.jpg)

---

## Features

**Incident lifecycle (enforced on the server)**

```
OPEN ──acknowledge──► ACKNOWLEDGED ──investigate──► INVESTIGATING ──resolve──► RESOLVED
  ▲                                                                              │
  └──────────────────────────── reopen (reason required) ───────────────────────┘
```

- Steps can't be skipped: for example Open → Resolved returns `409 INVALID_TRANSITION`.
- Resolving requires resolution notes; reopening requires a reason.
- **Race-safe:** each status change is a single atomic MongoDB update that only matches if the status is still what the user saw. If two people click *Acknowledge* at the same moment, one succeeds and the other gets `409 STALE_STATE`, and the UI reloads.
- Every change (created, status change, note, assignment, edit) is written to the incident's **activity timeline** with who did it and when.

**Incident management**
- Report, view, edit (while unresolved) and delete (admin, with a confirmation dialog) incidents
- Human-friendly IDs (`INC-0001`), severity (Low/Medium/High/Critical), category, reporter, assignee, timestamps
- Investigation notes, resolution details, assignment to responders
- Search (title, description, category, or `INC-0001`), filters (status, severity, category, assignee), sorting (newest, highest severity, recently updated, oldest) and pagination. Filters live in the URL, so they survive refreshes.

**Dashboard**
- Total, Open, Acknowledged, Investigating, Resolved, and Critical-open counts
- **MTTA** (mean time to acknowledge) and **MTTR** (mean time to resolve)
- 14-day trend of reported vs resolved incidents, severity distribution, recent activity feed

**Authentication and roles**
- Register, log in, log out; passwords hashed with bcrypt; JWT sessions; login rate limiting
- Four roles, checked on every API request:

| Role | Can do |
|---|---|
| **Administrator** | Everything, plus manage user roles and access, and delete incidents |
| **Incident Manager** | Assign incidents and move any incident through the workflow; edit any unresolved incident |
| **Responder** | Report incidents, acknowledge them (self-assigns), progress and edit their own incidents, add notes, reopen ones they reported or own |
| **Viewer** | Read-only access to incidents and the dashboard |

New sign-ups are Responders; an administrator can change roles on the **Team** page.

**UI**
- Minimal light design (off-white canvas, one blue accent, muted status colours), responsive down to phone width
- Loading skeletons, empty states, error states with retry, toasts, confirmation dialogs
- Accessible forms (labels, inline errors linked with `aria-describedby`), keyboard-navigable table rows, Escape-to-close dialogs, reduced-motion support

| Incident list | Incident detail | Mobile |
|---|---|---|
| ![List](docs/screenshots/incidents-list.jpg) | ![Detail](docs/screenshots/incident-resolved.jpg) | ![Mobile](docs/screenshots/mobile-incidents.jpg) |

More in [`docs/screenshots`](docs/screenshots).

---

## Technology stack

| Layer | Technology | Why |
|---|---|---|
| Frontend | React 19, Vite, React Router | Fast dev server, simple routing |
| Icons | lucide-react | One consistent icon set |
| Charts | Hand-written SVG | No chart library needed for two small charts |
| Backend | Node.js, Express 5 | Express 5 forwards errors from async handlers to the error middleware automatically |
| Database | MongoDB Atlas + Mongoose 9 | Schemas, validation, aggregation for the dashboard |
| Validation | Zod | One schema per request, with field-level error messages |
| Auth | jsonwebtoken, bcryptjs | Stateless JWT sessions, salted password hashes |
| Security | helmet, CORS allow-list, express-rate-limit, 100 kB JSON limit | Sensible API hardening |
| Tests | Vitest, Supertest, mongodb-memory-server, `node:test`, jsdom | Backend API/workflow tests against in-memory MongoDB; frontend regression tests |

---

## Architecture

```
incident-desk/
├── client/                      React app (Vite)
│   └── src/
│       ├── api/                 client.js (fetch wrapper, safe JSON handling), endpoints.js
│       ├── context/             AuthProvider, ToastProvider, contexts + hooks
│       ├── hooks/useApi.js      data loading with loading/error/reload
│       ├── components/
│       │   ├── layout/          AppLayout (sidebar), route guards
│       │   ├── ui/              Badges, Modal, ConfirmDialog, Field, StatCard, Pagination, States
│       │   ├── incidents/       IncidentTable, IncidentForm, TransitionDialog, ActivityTimeline
│       │   └── dashboard/       TrendChart, SeverityBreakdown
│       ├── pages/               Auth, Dashboard, Incidents, IncidentDetail, Team, Profile
│       ├── utils/               constants, formatting
│       └── styles/index.css     design tokens + components
├── server/                      Express API
│   ├── src/
│   │   ├── config/              env, db, constants (roles, statuses…)
│   │   ├── models/              User, Incident (embedded activity), Counter
│   │   ├── middleware/          auth (JWT + roles), validate (Zod, ObjectId), errorHandler (JSON 404 + errors)
│   │   ├── validators/          Zod request schemas
│   │   ├── services/            workflow (state machine + permissions), incident.service, stats.service
│   │   ├── controllers/         auth, user, incident
│   │   ├── routes/index.js      all routes with their middleware
│   │   ├── app.js               Express app (imported by tests)
│   │   └── server.js            connects to MongoDB, starts listening
│   ├── scripts/seed.js          non-destructive demo data
│   └── tests/                   workflow, auth, incidents/stats tests
├── docs/screenshots/
└── render.yaml                  Render deployment blueprint
```

**Request flow**

```
Request → route → authenticate (JWT) → authorize (role) → validate (Zod / ObjectId)
        → controller → service (business rules) → Mongoose model → MongoDB
                              │ any error
                              ▼
              errorHandler → { success: false, error: { message, code, details } }
```

**Design decisions**
- **Business rules live in `services/workflow.js`**: one place defines valid transitions and who may perform them. The API returns `allowedActions` with each incident so the UI only shows valid buttons, but the server re-checks every request.
- **Embedded activity timeline:** an incident's history is always read with the incident and belongs only to it, so it's an embedded array. That means one query and atomic updates. Trade-off: MongoDB's 16 MB document limit, which is far beyond any realistic incident history.
- **No HTML responses:** unknown routes return a JSON 404 and every error goes through one handler. The client's `request()` never parses a body as JSON unless the server says it is JSON. This is what fixed the original *"Unexpected token '<'"* bug, which was Express's default HTML 404 page reaching the client.
- **Reporter and actor come from the token**, never from the request body.
- **Incidents created before this version** (without a number or reporter) still display, with a short-ID fallback like `#E856B3`.

---

## Setup

### Prerequisites
- Node.js 20 or newer (developed on Node 26)
- A MongoDB Atlas cluster (the free M0 tier is enough), or a local MongoDB

### MongoDB Atlas
1. Create a cluster at <https://cloud.mongodb.com>.
2. **Database Access:** add a database user with a password.
3. **Network Access:** allow your IP address (and, when deploying, the backend host's outbound IPs or `0.0.0.0/0`).
4. **Connect → Drivers:** copy the connection string and add a database name, for example `.../incidentdesk?retryWrites=true&w=majority`.

### Install
```bash
git clone https://github.com/vikash-io/incident-desk1.git
cd incident-desk1
cd server && npm install
cd ../client && npm install
```

### Environment variables

`server/.env` (copy from `server/.env.example`; never commit it):

| Variable | Required | Description |
|---|---|---|
| `PORT` | no | API port, default `5001` |
| `MONGODB_URI` | **yes** | MongoDB connection string |
| `JWT_SECRET` | **yes** | Long random string for signing tokens: `openssl rand -hex 32` |
| `JWT_EXPIRES_IN` | no | Session length, default `1d` |
| `CLIENT_URL` | no | Allowed frontend origin(s), comma-separated; default `http://localhost:5173` |
| `SEED_PASSWORD` | for `npm run seed` | Password for the demo accounts (at least 12 characters) |

`client/.env` (optional, copy from `client/.env.example`):

| Variable | Description |
|---|---|
| `VITE_API_URL` | API base URL, default `http://localhost:5001/api` |

---

## Running the application

```bash
# 1. API (terminal 1)
cd server
npm run dev            # http://localhost:5001  (health: /api/health)

# 2. Optional: demo users, and sample incidents for the dashboard (never deletes data)
npm run seed -- --incidents

# 3. Frontend (terminal 2)
cd client
npm run dev            # http://localhost:5173
```

**Demo accounts** (created by the seed script): `admin@incidentdesk.test`, `manager@incidentdesk.test`, `responder@incidentdesk.test`, `responder2@incidentdesk.test`, `viewer@incidentdesk.test`. They all use the password you put in `SEED_PASSWORD` (required, at least 12 characters; the repository contains no default). To change the password of demo accounts that already exist, update `SEED_PASSWORD` and run `npm run seed -- --reset-passwords`. Don't create demo accounts on a public deployment, or deactivate them from the Team page.

Production build of the client: `cd client && npm run build` (output in `client/dist`).

---

## API

Base URL `/api`. Every response uses the same shape:

```json
{ "success": true, "data": { } }
{ "success": false, "error": { "message": "…", "code": "VALIDATION_ERROR", "details": [{ "field": "title", "message": "…" }] } }
```

Authenticated routes need `Authorization: Bearer <token>`.

| Method | Endpoint | Access | Description |
|---|---|---|---|
| GET | `/health` | public | API and database status |
| POST | `/auth/register` | public | Create account (always Responder) → `{ user, token }` |
| POST | `/auth/login` | public | → `{ user, token }`; same 401 message for unknown email or wrong password |
| GET | `/auth/me` | logged in | Current user |
| PATCH | `/auth/me` | logged in | Update display name |
| GET | `/users?assignable=true` | manager, admin | List users (optionally only assignable ones) |
| PATCH | `/users/:id` | admin | Change `role` or `isActive` (not your own) |
| GET | `/incidents` | logged in | Query: `status, severity, category, assignee (me\|unassigned\|id), q, sort (newest\|oldest\|priority\|updated), page, limit` → `{ items, page, limit, total, totalPages }` |
| POST | `/incidents` | responder+ | Create incident |
| GET | `/incidents/:id` | logged in | Incident with populated users, activity and `allowedActions` |
| PATCH | `/incidents/:id` | reporter/assignee, manager, admin | Edit title, description, category, severity (unresolved only) |
| DELETE | `/incidents/:id` | admin | Permanently delete |
| POST | `/incidents/:id/status` | depends on step | `{ status, note? }`: workflow transition |
| PATCH | `/incidents/:id/assign` | manager, admin | `{ assigneeId \| null }` |
| POST | `/incidents/:id/notes` | responder+ | `{ message }`: add investigation note |
| GET | `/stats/summary?days=14&tz=Asia/Kolkata` | logged in | Dashboard counts, trend, MTTA, MTTR, recent activity |

**Status codes:** 400 invalid input or id · 401 not logged in / expired session · 403 role not allowed · 404 not found · 409 invalid transition, stale state, duplicate, or resolved incident · 413 body too large · 429 too many login attempts · 500 unexpected (details only in server logs).

---

## Testing

```bash
cd server && npm test        # Backend: 67 tests (Vitest + Supertest against in-memory MongoDB)
cd client && npm test        # Frontend: 10 regression tests (node:test + jsdom)
cd client && npm run lint    # Frontend lint
cd client && npm run build   # Frontend production build
```

`cd server && npm test` downloads a MongoDB binary (8.0) the first time. The backend suite has **67 tests** and the frontend regression suite has **10 tests** (covering authentication, `useApi` behavior, and API client error/abort handling). Backend coverage includes:
- the state machine and permission rules (unit tests)
- health check, JSON 404s for unknown routes, malformed JSON bodies
- registration, login, duplicate emails, field-level validation, token checks, role escalation attempts
- user management: admin-only role changes, no self-demotion, disabled accounts lose access
- incident create/read, viewer restrictions, invalid input, malformed and unknown ids
- list filters, search (including `INC-0002` lookups and regex-unsafe input), priority sort, pagination
- the full lifecycle with timeline entries, skipped steps, required notes, ownership rules
- **two simultaneous acknowledges, and two simultaneous resolves: exactly one succeeds**
- invalid, same-status and backward transitions; note and reason length boundaries; unauthenticated status changes
- edit logging, no edits after resolve, assignment rules, notes, admin-only delete
- MTTR/MTTA calculation with fixed timestamps, invalid time zone rejection

**Manual end-to-end check** (done in the browser against MongoDB Atlas): login validation and wrong-password message; dashboard; incident list with priority sort; report-incident validation and creation; Acknowledge → Investigate → Resolve (with and without notes) → Reopen; adding a note; viewer sees no actions and can't open the Team page; admin Team page; admin delete with confirmation; phone-width layout.

---

## Deployment

The project is ready to deploy but **has not been deployed**.

**Backend on Render**
1. Push the repo to GitHub. In Render choose **New → Blueprint** and select the repo: `render.yaml` creates the `incidentdesk-api` web service (root `server/`, `npm ci`, `npm start`, health check `/api/health`).
2. When asked, set `MONGODB_URI` and `CLIENT_URL` (your Vercel URL, e.g. `https://incidentdesk.vercel.app`). `JWT_SECRET` is generated automatically.
3. In MongoDB Atlas → Network Access, allow Render's outbound IPs (or `0.0.0.0/0`).

**Frontend on Vercel**
1. Import the repo and set **Root Directory** to `client` (Vite is detected automatically).
2. Add the environment variable `VITE_API_URL=https://<your-render-service>.onrender.com/api`.
3. Deploy. `client/vercel.json` rewrites all paths to `index.html`, so deep links such as `/incidents/123` work.
4. Make sure the backend's `CLIENT_URL` matches the Vercel URL exactly (no trailing slash), otherwise the browser will block requests (CORS).

Not recommended for a public deployment: the seed script creates an **admin** demo account. If you do seed a deployed database, use a strong, unique `SEED_PASSWORD` and deactivate the demo accounts afterwards.

---

## Known limitations

- **No real-time updates:** other users' changes appear on refresh or the next action (conflicting changes are detected and the page reloads).
- **No email/Slack notifications** or in-app notification centre yet; no SLA timers or escalation.
- **JWT is stored in `localStorage`:** simple, but readable by injected scripts. httpOnly cookies would be safer but need CSRF protection and cross-site cookie setup between Vercel and Render.
- **Open registration:** anyone who can reach a deployed instance can sign up as a Responder (and report or acknowledge incidents). For a real team, disable public sign-up or add invitations or email-domain checks.
- **Account enumeration:** registering with an existing email returns "already exists" (login itself does not reveal whether an email exists).
- **Logout is client-side:** a token stays valid until it expires (1 day), unless the account is deactivated (checked on every request).
- **MTTR for reopened incidents** measures from first report to the latest resolution.
- **Search uses case-insensitive regex**, which is fine at this scale; a text or Atlas Search index would be better for large datasets.
- **Incidents created before this version** have no `INC-` number or reporter; they still work, with a short-ID fallback.
- **Frontend unit tests:** automated frontend regression tests for auth, hooks, and API client error handling run via `npm test` in `client/`, alongside ESLint, Vite production build, and manual browser verification.

---

## AI-assisted development

Each tool is credited only for work it actually did. The commit hashes below point to the work in the Git history.

### CodeZero (Code0)

CodeZero is the primary assistant for ongoing development. Full entries, including what was independently verified, are in [CODE0_NOTES.md](CODE0_NOTES.md).

| # | Task | How CodeZero helped | Verified | Outcome |
|---|---|---|---|---|
| 1 | **Repository walkthrough** (application understanding) | Inspected the checkout read-only and explained the repository structure and Git state | Its tool calls were read-only (`list_dir`, `read_file`, `git_status`) | No files changed |
| 2 | **Protect reporter and assignee email privacy** (security review, API, testing) | During a security review of the backend, identified that incident responses exposed the email of every reporter and assignee to any logged-in user, including Viewers. Changed the populated fields in `server/src/services/incident.service.js` from `name email role` to `name role` and added a regression test in `server/tests/incidents.test.js`. Its Bug Hunter and Security Reviewer agents were consulted, and their claims checked against the code | Client checked first for any use of these emails; 47/47 backend tests pass; `git diff --check` clean | Commit `ea4673b` |
| 3 | **Security review of the auth middleware** (debugging, security) | The Bug Hunter agent reported 7 issues, including a "Critical" JWT algorithm bypass. The lead agent checked it against the `jsonwebtoken` 9 source and refuted it: a string secret already restricts tokens to HS algorithms. A Security Reviewer agent was also run | Re-read `jsonwebtoken/verify.js` myself; confirmed login and register are already rate-limited | False positives filtered out; the real issue it found became task 2 |
| 4 | **Workflow regression tests** (testing) | Found untested boundary and negative branches in the incident lifecycle and added 20 tests: invalid and backward transitions, note-length boundaries, ownership rules, unauthenticated requests and a concurrent-resolve race. A Test Writer agent drafted cases in parallel | 67/67 tests pass; no application code changed | Commit `8bf3175` |

### Original app

The original v1 app (a small Express API and a single-page React dashboard) is in the baseline commit `7cbe10e`.
