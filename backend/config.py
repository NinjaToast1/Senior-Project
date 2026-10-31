# Settings that can differ between machines, read once from backend/.env
# (via python-dotenv) and the environment. Other modules import from here
# instead of reading os.environ, so import order never matters.
import os
from pathlib import Path

from dotenv import load_dotenv

BACKEND_DIR = Path(__file__).resolve().parent
load_dotenv(BACKEND_DIR / ".env")

JWT_SECRET_KEY = os.environ.get("JWT_SECRET_KEY")
if not JWT_SECRET_KEY:
    raise RuntimeError(
        "JWT_SECRET_KEY is not set. Copy backend/.env.example to backend/.env "
        "and fill in a generated secret before starting the server."
    )

# Next to this file rather than relative to the working directory, so the
# server finds them no matter where it's started from.
MEDIA_DB_PATH = BACKEND_DIR / "mediaV2.db"
USERS_DB_PATH = BACKEND_DIR / "UsersV2.db"

# SQL_ECHO=1 in .env logs every SQL statement - handy for debugging, but
# noisy, since search suggestions run a query on every pause in typing.
SQL_ECHO = os.environ.get("SQL_ECHO", "").lower() in ("1", "true", "yes")

# Origins allowed to call the API from a browser: the Vite dev server,
# reached either way.
CORS_ORIGINS = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
]
