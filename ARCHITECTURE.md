# Architecture

React calls a Django REST API, which stores everything in PostgreSQL. In production one Django service serves both the API (`/api/`) and the built React app. Everything is same-origin, so session cookies and CSRF protection work without cross-origin setup.

## What I prioritized, and why

1. **Not losing work.** An editor that drops text isn't usable. Autosave sends one request at a time, keeps unsaved changes when a request fails, and finishes before logout. Pages wait for running saves before loading a document. (`frontend/src/hooks/useAutosave.ts`)
2. **Permissions in one place.** Every document and sharing endpoint uses the same rules, so they can be read and tested together. (`backend/documents/permissions.py`)
3. **Treating all HTML as untrusted.** Typed and imported content goes through the same server-side allowlist before it's saved. Imports also have limits on size and nesting, because small crafted files could tie up the server. (`sanitize.py`, `importers.py`)
4. **Tests where mistakes hurt most:** permissions, sharing, import and sanitization.

## Data model

| Model | Fields |
|---|---|
| User | Django's built-in user. The username is the lowercase email. |
| Document | title, content (HTML), owner, created_at, updated_at |
| DocumentShare | document, user, role (`editor` or `viewer`). Unique per document and user. |

The owner is a field on the document, not a share, so every document always has exactly one.

I store HTML because the editor reads and writes it directly, and Markdown and Word files convert to it easily. The cost is that it must be sanitized on every write.

## Permission model

| Role | Read | Edit title and content | Share, delete |
|---|---|---|---|
| Owner | yes | yes | yes |
| Editor | yes | yes | no (403) |
| Viewer | yes | no (403) | no (403) |
| Anyone else | no (404) | no (404) | no (404) |

People without access get the same 404 as for a missing document, so they can't find out which documents exist. The interface hides actions you can't use, but the server makes the decision.

## What I intentionally cut

- **Real-time collaboration.** It needs WebSockets and conflict resolution, which is a project of its own. For now, the last save wins.
- **Email verification and password reset.** Both need an email service.
- **Version history, comments, search and folders.**
- **Images, tables and links** in the editor.
- **Login rate limiting and a Content-Security-Policy.** Real users would need both.

## With 2-4 more hours

1. **Warn about conflicting edits.** Send the version being edited with each save, and refuse it if someone else has saved since. This removes the biggest risk without full real-time editing.
2. **Browser tests in the repo** for autosave, sharing and logout, which currently have no automated tests.
3. **Login rate limiting and a Content-Security-Policy.**
4. **Links in the editor**, also kept on import.
