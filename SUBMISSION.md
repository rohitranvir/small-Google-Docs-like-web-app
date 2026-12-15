# Submission

- **Live URL:** https://small-docs.onrender.com
- **Code:** https://github.com/rohitranvir/small-Google-Docs-like-web-app

The live site sleeps when unused, so the first visit can take about a minute.

## Test credentials

All three use the password `password123`. You can also create your own account.

| Email | Role in the demo |
|---|---|
| alice@test.com | Owns "Project plan (shared)" |
| bob@test.com | Editor of that document |
| carol@test.com | Viewer of that document |

To see sharing from both sides, log in as Alice in one window and as Bob in a private window.

## What's included

| Item | Where |
|---|---|
| Django REST API | `backend/` |
| React app | `frontend/` |
| Backend tests (37) | `backend/accounts/tests.py`, `backend/config/tests.py`, `backend/documents/tests/` |
| Frontend tests (6) | `frontend/src/components/DocumentCard.test.tsx` |
| Local setup with Docker | `docker-compose.yml` |
| Deployment | `build.sh`, `render.yaml` |
| Setup and usage | `README.md` |
| Design and trade-offs | `ARCHITECTURE.md` |
| How AI was used | `AI_WORKFLOW.md` |

## What works

- Create, rename, edit, delete and reopen documents, with formatting kept after a refresh
- Bold, italic, underline, headings 1-3, bullet and numbered lists
- Autosave with a visible status and a retry
- Import of `.txt`, `.md` and `.docx` files up to 2 MB, with clear errors for anything else
- Sharing as Editor or Viewer, changing roles and removing people
- "Owned by me" and "Shared with me" lists
- Sign-up, login and logout
- Desktop and phone layouts

## What's incomplete

- **No real-time editing.** If two people edit the same document at once, the last save wins.
- **Role changes need a reload.** Someone who has the document open keeps seeing their old role until they refresh. The server applies the new role immediately.
- **Imports lose some content:** images are dropped, links keep only their text, and tables become paragraphs.
- **Accounts are basic.** Emails aren't verified, and there's no password reset.
- **Not hardened for real users.** There's no login rate limit or Content-Security-Policy.
- **Autosave and the Share dialog have no automated tests.** They were checked in a real browser with temporary scripts that aren't in the repo.
