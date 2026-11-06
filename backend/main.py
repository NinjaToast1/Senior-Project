# FastAPI entry point: creates the app, sets up CORS, and plugs in the
# route modules from routers/. Run from backend/ with `uvicorn main:app`
# (scripts/start-backend.* does this).
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from config import CORS_ORIGINS
from database import UsersBase, users_engine
import models  # noqa: F401 - registers the ORM tables before create_all below
from routers import media, ratings, users

# Adds any UsersV2.db tables that don't exist yet (e.g. after a new model
# is added). mediaV2.db is a ready-made TMDB import, so it's left alone.
UsersBase.metadata.create_all(bind=users_engine)

app = FastAPI()

# --- CORS -----------------------------------------------------------------
# The frontend (Vite, port 5173) and backend (port 8000) are different
# origins, so the browser blocks cross-origin fetch() responses unless
# the server explicitly allows it via these headers.
app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGINS,  # not "*" - required since allow_credentials=True
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(users.router)
app.include_router(media.router)
app.include_router(ratings.router)
