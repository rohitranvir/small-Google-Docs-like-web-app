# AI workflow

I built this project with **Claude Code** (Anthropic's coding agent, running Claude Opus 5.5 for most of the work). The AI wrote nearly all of the code, tests and documentation. I set the requirements and made the decisions below.

## How the work was split

| Me | AI |
|---|---|
| Chose the stack, and switched from Next.js to Django and React after seeing the first plan | Proposed plans, then wrote the code |
| Specified the features, API endpoints, roles and error codes | Filled in the details and pointed out trade-offs |
| Asked for a security and reliability review | Reproduced the problems, then fixed them |
| Asked for sign-up and a new visual design | Designed and built both |
| Created the Neon database and deployed on Render | Wrote the build and deployment config, then tested the live site |

## The process

1. **Plan before code.** I asked for a folder structure, data model, API and list of cuts before anything was written.
2. **One piece at a time:** backend and login, documents API, sharing, import, frontend, editor, tests, review, deployment. Each prompt gave specific requirements, for example "no access = 404 (don't leak existence)".
3. **Run it, don't assume.** The AI ran the backend tests against PostgreSQL and used the app in a real browser through scripts.
4. **A separate review step.** I asked it to review the whole app "as a skeptical senior reviewer", listing problems before fixing them.

## What the review found in the AI's own code

All of these were in code that already passed its tests:

- Logging out just after typing lost the last edit.
- Quickly reopening a document could show old text, which the next save would then keep.
- Renaming a document could undo someone else's edit made at the same moment.
- A 28 KB Word file could use over 800 MB of memory.
- Lists starting at 3 restarted at 1 after a refresh.

One of the fixes caused a new bug: wrapped lines in imported Markdown became hard line breaks. Re-testing caught it, and it now has a test.

## How the results were checked

- 37 backend and 6 frontend tests.
- The code was broken on purpose in seven ways, such as letting editors share. The tests failed each time, as they should.
- The production build was rehearsed in a container before the first deployment.
- The live site was tested as all three demo users.

## Limits of this approach

- The AI wrote both the code and the tests, so they can share the same blind spots.
- The browser checks were temporary scripts and aren't in the repo. Autosave and the Share dialog have no automated tests.
