# CodeZero (Code0) development notes

This file records **only work that was actually performed with CodeZero**, as the assessment requires.

## Status as of 13 Dec 2026 (latest documentation update)

**Four CodeZero activities are recorded below: one walkthrough, one security review, one code change and one set of regression tests.** Each entry is backed by CodeZero's own session log.

- The restructuring and new features in commits `c35b648` (server) and `08f0ef7` (client), plus the documentation, were not written by CodeZero.
- The baseline commit `7cbe10e` contains the original app as it existed before restructuring. Its authorship (by hand, or with any AI tool) is not recorded here. If parts of it were produced with CodeZero, the author should add an entry below describing what was actually done.

## How to add an entry

Use CodeZero for a real task (for example its **Test Writer**, **Bug Hunter**, **Security Reviewer** or **PR Reviewer** agents on this codebase), then record it right away:

```markdown
### <number>. <short task name>  (<date>)
- **Task:** what you needed to do and which files were involved
- **Prompt / agent used:** the CodeZero mode or agent and what you asked
- **How CodeZero helped:** what it produced or found
- **What I verified or changed myself:** how you checked it (tests, manual run, reading the code) and anything it got wrong
- **Outcome:** what changed in the project (commit hash if any)
```

Suggested genuine tasks with CodeZero (pick 3–5):
1. **Security review:** run the Security Reviewer on `server/src/middleware/auth.js`, `server/src/routes/index.js` and `server/src/services/incident.service.js`; verify each finding before changing anything.
2. **Test gaps:** ask the Test Writer for additional tests (for example the profile update endpoint and `GET /users?assignable=true`), run `npm test`, and keep only the passing, meaningful tests.
3. **Code review:** run the PR Reviewer over the client `src/pages/IncidentDetailPage.jsx` and fix what you agree with.
4. **Bug hunting:** ask the Bug Hunter to look for edge cases in `useApi.js` or the workflow rules, then reproduce any claimed bug before fixing it.
5. **Code understanding:** ask CodeZero to explain the atomic `findOneAndUpdate` transition and the stats aggregation pipeline, and check its explanation against the code and tests.

## Entries

### 1. Read-only repository walkthrough (13 Dec 2026)

- **Task:** Explain the current IncidentDesk repository structure without modifying any files.
- **Prompt / agent used:** Lead Code-Zero agent with read-only file inspection.
- **How CodeZero helped:** Inspected the checkout (working tree and git status), reporting that the repository then contained only the intended `client/`, `server/` and `docs/` directories plus placeholder documentation files, with no commits yet on `main`.
- **What I verified or changed myself:** Nothing was modified. This was an explanatory activity only and produced no application code.
- **Outcome:** No project files changed. The application code that exists today was not implemented by CodeZero in this activity.

### 2. Prevent unnecessary exposure of reporter and assignee email addresses (13 Dec 2026)

- **Task:** Prevent unnecessary exposure of reporter and assignee email addresses in incident API responses.
- **Prompt / agent used:** Lead Code-Zero agent (manual security review, verified against the code); specialist helpers were consulted during the wider review and their claims were independently checked.
- **Implementation:** Updated `server/src/services/incident.service.js` to exclude `email` from the populated reporter and assignee fields (`USER_FIELDS` changed from `"name email role"` to `"name role"`) while preserving `name` and `role`. Authentication, registration responses and unrelated functionality were not changed.
- **Tests:** Added regression coverage in `server/tests/incidents.test.js` asserting that, using a Viewer account, both `GET /incidents` and `GET /incidents/:id` return reporter/assignee objects with `name` and `role` but no `email`. The client was checked first and does not depend on these email fields.
- **Verification:** 47 backend tests passed, 0 failed; `git diff --check` passed. Committed and pushed to origin/main as ea4673b9c773b3e60e95a5e724e66071c2605505.
- **Outcome:** This is a genuine CodeZero implementation completed on **13 December 2026**. CodeZero did not implement the earlier application features recorded in the status note above.

### 3. Security review of the authentication middleware (13 Dec 2026)

- **Task:** Check `server/src/middleware/auth.js` and the wider backend for security vulnerabilities, and separate real issues from false alarms.
- **Prompt / agent used:** CodeZero's **Bug Hunter** agent ("Analyze server/src/middleware/auth.js for security vulnerabilities"), then the lead agent and a **Security Reviewer** agent asked to mark each claim CONFIRMED, PARTIAL or REFUTED with file and line evidence.
- **How CodeZero helped:** The Bug Hunter reported 7 issues, rating "missing algorithm validation in `jwt.verify()`" as **Critical**. The lead agent checked that claim against the installed `jsonwebtoken` 9 source and **refuted it**: when the secret is a plain string, `verify.js` limits accepted algorithms to the HS family, so `none` or RS256 tokens are rejected. It downgraded the item to optional defence-in-depth (pinning `algorithms: ["HS256"]`). The Security Reviewer agent hit tool refusals and returned no findings, so the lead agent did its own manual pass, which found the real issue fixed in entry 2.
- **What I verified myself:** Read `node_modules/jsonwebtoken/verify.js` (lines 132–144) and confirmed the HS-only default. Confirmed the "no rate limiting" claim is also wrong: `/auth/login` and `/auth/register` already use `express-rate-limit` in `server/src/routes/index.js`. The remaining items (`aud`/`iss` claims, a test-only fallback secret) are hardening suggestions, not vulnerabilities.
- **Outcome:** No code changed from the Bug Hunter's list, because its top finding was a false positive. The review led directly to the email-privacy fix in entry 2.

### 4. Regression tests for the incident workflow (13 Dec 2026)

- **Task:** Find gaps in the backend tests for the incident lifecycle and add regression tests without changing application code.
- **Prompt / agent used:** Lead Code-Zero agent, with CodeZero's **Test Writer** agent drafting candidate tests in parallel (draft only, no file writes). The lead agent compared the draft with its own analysis.
- **How CodeZero helped:** Starting from 47 passing tests, it checked `workflow.js` and `incident.service.js` (`transition()`) against the existing suite. It found the happy path was covered but several boundary and negative branches were not, then added **20 tests** to `server/tests/incidents.test.js` and `server/tests/workflow.test.js`:
  - same-status and backward transitions rejected with 409 `INVALID_TRANSITION`, and unknown or missing status values rejected with 400
  - resolve notes that are too short or only whitespace rejected; the exact 10-character boundary accepted
  - reopen reasons under 5 characters rejected; reopening clears the resolution fields
  - a non-assignee responder cannot resolve; an unrelated responder cannot reopen; unauthenticated status changes get 401
  - **two simultaneous resolves: exactly one succeeds**, the other gets 409, and only one timeline entry is written
  - acknowledging does not overwrite an existing assignee
- **What I verified myself:** Every added line in both files matches CodeZero's own `edit_file` calls in its session log. No application code changed. The new tests found no bugs, which is what you'd expect from regression tests on working code.
- **Verification:** Full backend suite **67 passed, 0 failed** (incidents 29, workflow 26, auth 12); `git diff --check` clean. Committed as `8bf3175`.
