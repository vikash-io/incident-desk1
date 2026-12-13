# CodeZero (Code0) development notes

This file records **only work that was actually performed with CodeZero**, as the assessment requires.

## Status as of 13 Dec 2026 (latest documentation update)

**One verified CodeZero implementation is recorded below (entry 2).**

- The restructuring and new features in commits `15d726d` (server) and `837a776` (client), plus the documentation, were written by **Claude Code**, not CodeZero.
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
- **Verification:** 47 backend tests passed, 0 failed; `git diff --check` passed. The change is in the working tree only — not committed or pushed as part of this entry.
- **Outcome:** This is a genuine CodeZero implementation completed on **13 December 2026**. CodeZero did not implement the earlier application features recorded in the status note above.
