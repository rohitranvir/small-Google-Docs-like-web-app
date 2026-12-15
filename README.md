# Docs

A small Google Docs-style editor: create and format documents, import files, and share them with other people.

- Rich text: bold, italic, underline, headings, bullet and numbered lists, with autosave
- Import `.txt`, `.md` and `.docx` files (max 2 MB) as new documents
- Share a document with someone as Editor or Viewer
- Separate "Owned by me" and "Shared with me" lists

**Stack:** Django, Django REST Framework, PostgreSQL, React, TypeScript, Vite, Tiptap, Tailwind.

## Demo accounts

All three use the password `password123`. You can also create your own account.

| Account | What to look at |
|---|---|
| alice@test.com | Owns "Project plan (shared)" |
| bob@test.com | Can edit Alice's plan |
| carol@test.com | Can only read it |

## Run it locally

You need Docker.

```
docker compose up
```

Open http://localhost:5173. The first start takes a few minutes.

Run the tests while it's running:

```
docker compose exec backend python manage.py test
docker compose exec frontend npm test
```

## How it works

- **One service in production.** Django serves both the API (`/api/`) and the built React app, so cookies and CSRF protection are same-origin. In development, Vite forwards `/api` to Django.
- **Login** uses Django sessions in an HttpOnly cookie. Every write needs a CSRF token.
- **Permissions** all live in `backend/documents/permissions.py`. Someone without access gets a 404, so they can't tell whether a document exists.

  | Role | Read | Edit | Share, delete |
  |---|---|---|---|
  | Owner | yes | yes | yes |
  | Editor | yes | yes | no |
  | Viewer | yes | no | no |

- **Content** is stored as HTML. The server strips everything the editor can't produce before saving (`backend/documents/sanitize.py`).
- **Imports** are converted to HTML, sanitized the same way, and the original file is discarded (`backend/documents/importers.py`).
- **Autosave** runs one request at a time, about a second after the last change (`frontend/src/hooks/useAutosave.ts`).

## Known limits

- No real-time collaboration: if two people edit at once, the last save wins.
- Emails aren't verified at sign-up, and there's no password reset.
- There's no login rate limit or Content-Security-Policy.
- Images, tables and links in imported files are dropped or reduced to text.

## Deploy to Render with Neon

1. **Database:** create a project at [neon.tech](https://neon.tech). Under **Connect**, turn connection pooling off and copy the connection string. It should end with `sslmode=require` (other options may follow).
2. **Service:** in [Render](https://dashboard.render.com), choose **New > Blueprint** and select this repository. Paste the connection string when asked for `DATABASE_URL`, then apply.
3. Wait for the deploy to finish, then open the `onrender.com` address shown on the service page.

| Variable | Value |
|---|---|
| `DATABASE_URL` | The Neon connection string. Required. |
| `SECRET_KEY` | A long random string. Required; the Blueprint generates it. |
| `DEBUG` | `0` |
| `SEED_DEMO` | `1` creates the demo accounts on each deploy. `0` skips this. |
| `ALLOWED_HOSTS` | Only for a custom domain: `docs.example.com` (no `https://`). |
| `CSRF_TRUSTED_ORIGINS` | Only for a custom domain: `https://docs.example.com`. |

On the free plan the app sleeps after 15 minutes without visitors, and the next visit takes about a minute.
