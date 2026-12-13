# IncidentDesk: plan and progress

**Assessment:** Frigga Cloud, Software Developer Intern (MERN). Submission deadline: Mon 14 Dec 2026, ~16:15 IST. Target: submit by 12:00.

## Goal
A working, secure, well-documented incident management app: report → acknowledge → investigate → resolve (with reopen), an activity timeline, roles, and a dashboard with response metrics. Scope was kept to a solid MVP plus the most valuable extras, so it could be finished and tested properly within the deadline.

## Progress log

| Phase | Status | Notes |
|---|---|---|
| 1. Repository inspection and backup | ✅ Done (13 Dec) | Found `client/` and `server/` never committed: committed as baseline `7cbe10e`. `.env` confirmed ignored. |
| 2. Fix the existing Resolve bug | ✅ Done | Root cause: Express sends its **HTML** 404 page when no route matches; the client parsed it as JSON (`Unexpected token '<'`). The running server was a plain `node index.js` process that didn't reload after route changes. Fix: JSON 404 handler and central error handler on the server; a client request layer that never parses non-JSON; `nodemon` for `npm run dev`. Also fixed the `PORT` fallback typo (50001 → 5001). |
| 3. Backend architecture | ✅ Done | Layered Express app (config/models/middleware/validators/services/controllers/routes), Zod validation, ObjectId checks, pagination, filtering, indexes, consistent response format. |
| 4. Auth and authorization | ✅ Done | bcrypt, JWT, 4 roles (admin, manager, responder, viewer), user management, login rate limiting. |
| 5–6. Frontend + integration | ✅ Done | React Router app: auth pages, dashboard, list, detail, team, profile. |
| 7. Testing | ✅ Done | 46 automated backend tests passing; lint and production build clean; manual end-to-end run in the browser against Atlas (see README). |
| 8. UI polish | ✅ Done | Dark navy/purple design system, responsive layout, loading/empty/error states, accessibility pass. |
| 9. Documentation | ✅ Done | README, this plan, CODE0_NOTES. |
| 10. Deployment preparation | ✅ Done (not deployed) | `render.yaml` for the API, `client/vercel.json`, env examples, CORS allow-list via `CLIENT_URL`. |

## Key decisions
- **Statuses and severities stay as in the original app** (`Open/Acknowledged/Investigating/Resolved`, `Low/Medium/High/Critical`), so existing data keeps working.
- **Workflow rules live on the server** (`server/src/services/workflow.js`). The client shows only the actions the server lists in `allowedActions`.
- **Atomic transitions** (`findOneAndUpdate` filtered on the current status) prevent double updates when two people act at once.
- **Activity is embedded** in each incident: one read, atomic writes; the 16 MB document limit is not a practical concern here.
- **No destructive migrations:** older incidents without a number or reporter still display; the seed script only adds data.
- **Tests use Vitest instead of Jest:** Jest's sandbox broke the MongoDB driver's handshake (`Missing required sub-document 'driver'`); the same test code runs cleanly under Vitest.
- **No chart library:** two small SVG charts keep the bundle smaller.
- **Notifications were not built:** they weren't needed for the core workflow and were cut to protect the deadline (listed as future work).

## Remaining work before submission (for the author)
1. **Use CodeZero for 3–5 real tasks** and record them in `CODE0_NOTES.md` (the assessment requires it and grades it at 15%). Suggestions are in that file.
2. **Read through the code** until you can explain every file: the request flow, the workflow rules, the atomic transition, the aggregation pipeline, auth middleware, and the `useApi` hook.
3. **Ask the recruiter** whether using other AI tools alongside Code0 is acceptable, since README credits Claude Code for most of the implementation.
4. Push to GitHub (`git push origin main`), check the repo is public and `.env` is not in it, then send the link.
5. Optional: deploy (README → Deployment) and add the live URL to the README.

## Future work
- In-app notifications (new incident, assignment, status change, critical alerts) and email/Slack integrations
- Real-time updates with WebSockets
- SLA timers and escalation for SEV/Critical incidents
- httpOnly cookie sessions with CSRF protection; refresh tokens and server-side logout
- Frontend component tests (Vitest + Testing Library) and Playwright end-to-end tests
- Backfill `INC-` numbers for incidents created before this version (a one-off migration)
