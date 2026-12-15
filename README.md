# Docs

A small Google Docs-style editor: create and format documents, import files, and share them with other people.

**Live demo:** https://small-docs.onrender.com (on a free plan, so the first visit can take about a minute)

## Features

- Create, rename, edit and delete documents
- Bold, italic, underline, headings 1-3, bullet and numbered lists, undo and redo
- Autosave about a second after you stop typing, with a "Saving... / Saved / Failed to save, retry" indicator
- Import a file as a new document
- Share with another user as Editor or Viewer, change their role, or remove them
- Separate "Owned by me" and "Shared with me" lists
- Log in with a demo account or create your own

### Supported import types

`.txt`, `.md` and `.docx`, up to 2 MB. Headings, bold, italic, underline and lists are kept. Images are dropped, links keep only their text, and table cells become separate paragraphs.

## Stack

- **Backend:** Python 3.13, Django 5.2, Django REST Framework, PostgreSQL
- **Frontend:** React 19, TypeScript, Vite, Tiptap, Tailwind CSS
- **Hosting:** Render and Neon. Django serves the built React app with WhiteNoise.

## Demo accounts

All three use the password `password123`.

| Account | What to look at |
|---|---|
| alice@test.com | Owns "Project plan (shared)" |
| bob@test.com | Can edit Alice's plan |
| carol@test.com | Can only read it |

## Run it locally

### With Docker (easiest)

```
docker compose up
```

This starts Postgres, the backend and the frontend, and creates the demo accounts. Open http://localhost:5173. The first start takes a few minutes.

### Without Docker

You need Python 3.13, Node 22.12 or newer, and PostgreSQL with an empty database called `docs`.

**Backend** (http://localhost:8000):

```
cd backend
python -m venv .venv
source .venv/bin/activate        # Windows: .venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env             # then set DATABASE_URL to match your Postgres
python manage.py migrate
python manage.py seed_demo
python manage.py runserver
```

To try it without Postgres, remove the `DATABASE_URL` line from `.env`. Development then uses a SQLite file.

**Frontend**, in a second terminal:

```
cd frontend
npm install
npm run dev
```

Open http://localhost:5173. Vite forwards `/api` to the backend.

## Tests

| | With Docker running | Without Docker |
|---|---|---|
| Backend | `docker compose exec backend python manage.py test` | `python manage.py test` in `backend/` |
| Frontend | `docker compose exec frontend npm test` | `npm test` in `frontend/` |

The backend tests cover the permission matrix, sharing rules, file import, HTML sanitization, sign-up and login. The frontend tests cover the dashboard's document card.

## Deploy to Render with Neon

1. Create a project at [neon.tech](https://neon.tech). Under **Connect**, turn connection pooling off and copy the connection string.
2. In [Render](https://dashboard.render.com), choose **New > Blueprint** and select this repository. Paste the connection string when asked for `DATABASE_URL`, then deploy.

`render.yaml` sets everything else, and `build.sh` builds the app, updates the database and creates the demo accounts.

| Variable | Value |
|---|---|
| `DATABASE_URL` | The Neon connection string. Required. |
| `SECRET_KEY` | A long random string. Required; the Blueprint generates it. |
| `DEBUG` | `0` |
| `SEED_DEMO` | `1` creates the demo accounts on each deploy. `0` skips this. |
| `ALLOWED_HOSTS` | Only for a custom domain: `docs.example.com` |
| `CSRF_TRUSTED_ORIGINS` | Only for a custom domain: `https://docs.example.com` |

See [ARCHITECTURE.md](ARCHITECTURE.md) for the design and its trade-offs, and [AI_WORKFLOW.md](AI_WORKFLOW.md) for how AI was used.
