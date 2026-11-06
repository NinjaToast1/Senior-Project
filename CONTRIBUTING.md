# Development Guide

## First-time setup

**Backend**
```
python -m venv venv
venv\Scripts\activate      # Windows
source venv/bin/activate   # macOS/Linux
pip install -r backend/requirements.txt
```

**Frontend**
```
cd frontend
npm install
```

**Config files** (both are gitignored, so each person makes their own)
- Copy `backend/.env.example` to `backend/.env` and fill in `JWT_SECRET_KEY` (the file shows how to generate one).
- Copy `frontend/.env.example` to `frontend/.env`. The default backend URL in it works with the start scripts.

**Databases**

`mediaV2.db` and `UsersV2.db` aren't in git (`*.db` is gitignored). Get copies from a teammate and put them in `backend/`. The backend refuses to start without them, rather than quietly creating empty ones.

## Database schema changes

The `.db` files aren't in git, so a schema change can't travel with a commit the way code does. The way this project handles that: whoever makes the change applies it to their own copy, then **passes the updated `.db` file around for everyone else to drop into `backend/`, replacing theirs**. Nobody else runs anything.

Replacing `UsersV2.db` replaces the accounts in it too, so any local test account you made is gone afterward - sign up again.

Symptom of running against an out-of-date copy: the backend starts fine, but a request fails with `no such column: ...`. That means you're still on the old file and need the newer one. SQLAlchemy's `create_all()` in `main.py` only creates missing *tables* - it never alters an existing one, so starting the server will not fix it.

`backend/migrations/` holds the script for each change that has been made, kept as the record of exactly what was altered (and re-runnable if a copy of the database ever needs it brought up to date). Each one backs the file up before touching it and is safe to run twice.

- `add_media_type_to_ratings.py` - added `media_type` to `ratings_small`, plus a unique index on `(userId, tmdbId, media_type)`. Required by the star-rating feature.

## Starting the dev environment

Run these from the repo root each time you sit down to work — they handle activating the venv / installing missing packages for you:

- Backend: `.\scripts\start-backend.ps1` (Windows) or `./scripts/start-backend.sh` (macOS/Linux) — starts FastAPI on `http://127.0.0.1:8000` with auto-reload.
- Frontend: `.\scripts\start-frontend.ps1` (Windows) or `./scripts/start-frontend.sh` (macOS/Linux) — starts the Vite dev server.

Run both at once in two separate terminals.

To log every SQL statement the backend runs, set `SQL_ECHO=1` in `backend/.env`.

If a `.sh` script won't execute due to permissions, run `chmod +x scripts/*.sh` once.

## Adding a new dependency

Whenever you install a package, update the lockfile/requirements in the same commit so everyone else stays in sync on their next pull.

**Python**
1. Activate the venv.
2. `pip install <package>`
3. `pip freeze > backend/requirements.txt`
4. Commit the code change and the updated `backend/requirements.txt` together.

**Node**
1. `cd frontend`
2. `npm install <package>` — this updates `package.json` and `package-lock.json` automatically.
3. Commit the code change and both updated files together.

## After pulling changes

If the pull touched dependency files, re-sync before running the app again:

- Backend: `pip install -r backend/requirements.txt`
- Frontend: `npm install` (from `frontend/`)

The start scripts above will also auto-install missing frontend packages, but won't auto-update the backend venv — run `pip install -r backend/requirements.txt` manually after pulling backend dependency changes.
