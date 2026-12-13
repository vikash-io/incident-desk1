# CodeZero (Code0) development notes

This file records **only work that was actually performed with CodeZero**, as the assessment requires.

## Status as of 13 Dec 2026

**No CodeZero-assisted work has been recorded yet.**

- The restructuring and new features in commits `15d726d` (server) and `837a776` (client), plus the documentation, were written by **Claude Code**, not CodeZero. Claude Code could not drive CodeZero: its computer-use access to VS Code allows clicks but not typing into the editor or the CodeZero chat panel.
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

_None yet._
