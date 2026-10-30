# FastAPI application and endpoints.
# This is the entry point for the backend - FastAPI setup, CORS
# configuration, and all API routes.
import json

import bcrypt
from dotenv import load_dotenv

# Must run before `import auth` - auth.py reads JWT_SECRET_KEY from
# os.environ at import time.
load_dotenv()

from fastapi import Depends, FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import and_, bindparam, text
from sqlalchemy.orm import Session

from auth import create_access_token, get_current_user
from database import MediaBase, media_engine, UsersBase, users_engine, get_media_db, get_users_db
import models  # noqa: F401 - import registers the tables on both bases' metadata
from models import Genre, User, UserPreferenceGenre
from schemas import (
    GenreOut,
    GenrePreferenceIn,
    GenrePreferenceOut,
    MediaCard,
    PasswordChange,
    SearchSuggestion,
    Token,
    UserCreate,
    UserLogin,
    UserOut,
    UserProfileUpdate,
)

MediaBase.metadata.create_all(bind=media_engine)
UsersBase.metadata.create_all(bind=users_engine)

app = FastAPI()

# --- CORS -----------------------------------------------------------------
# Frontend (localhost:5173) and backend (127.0.0.1:8000) are different
# origins, so the browser blocks cross-origin fetch() responses unless
# the server explicitly allows it via these headers.
origins = [
    "http://127.0.0.1:8000",
    "http://localhost:5173"
]
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,  # not "*" - required since allow_credentials=True
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/")
async def root():
    return {"message": "Hello World"}


# --- Genres ----------------------------------------------------------------
@app.get("/genres", response_model=list[GenreOut])
def list_genres(db: Session = Depends(get_users_db)):
    return db.query(Genre).order_by(Genre.name).all()

### --- Users -----------------------------------------------------------------
# The following two functions are used to validate genre IDs and retrieve genre preferences for a user. They are shared by the account creation and genre preference update endpoints.
def _validate_genre_ids(db: Session, genre_ids: list[int]) -> None:
    """Shared by create_user and update_my_genres: no genre listed twice,
    and every id must be a real one."""
    if len(genre_ids) != len(set(genre_ids)):
        raise HTTPException(status_code=400, detail="Each genre can only be listed once")

    if not genre_ids:
        return

    found_ids = {row.id for row in db.query(Genre.id).filter(Genre.id.in_(genre_ids)).all()}
    unknown_ids = set(genre_ids) - found_ids
    if unknown_ids:
        raise HTTPException(status_code=400, detail=f"Unknown genre id(s): {sorted(unknown_ids)}")

# Retrieve genre preferences for a specific user - every genre in the genre
# table, with 0 for any genre the user hasn't liked or disliked.
def _genre_preferences_for(db: Session, user_id: int) -> list[dict]:
    # Outer join so genres with no row for this user still come back (with a
    # None preference). The user_id check has to be in the join condition -
    # in a .filter() it would drop those genres again.
    rows = (
        db.query(Genre.id, Genre.name, UserPreferenceGenre.preference)
        .outerjoin(
            UserPreferenceGenre,
            and_(UserPreferenceGenre.genre_id == Genre.id, UserPreferenceGenre.user_id == user_id),
        )
        .order_by(Genre.name)
        .all()
    )
    return [{"genre_id": row.id, "name": row.name, "preference": row.preference or 0} for row in rows]


# Hash the password using bcrypt before storing it in the database. This ensures that even if the database is compromised, the actual passwords are not exposed.
# Shared by create_user and change_my_password.
def _hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")


# --- Account creation -------------------------------------------------
@app.post("/users", response_model=UserOut, status_code=201)
def create_user(payload: UserCreate, db: Session = Depends(get_users_db)):
    # DB also has a UNIQUE constraint on username - this check just
    # returns a clean 400 instead of a raw IntegrityError.
    if db.query(User).filter(User.username == payload.username).first():
        raise HTTPException(status_code=400, detail="Username already taken")

    genre_ids = [item.genre_id for item in payload.genre_preferences]
    _validate_genre_ids(db, genre_ids)

    user = User(
        username=payload.username,
        passhash=_hash_password(payload.password),
        age=payload.age,
        gender=payload.gender,
        location=payload.location,
    )
    db.add(user)
    db.flush()  # assigns user.id before commit, needed for the FK below

    for item in payload.genre_preferences:
        db.add(UserPreferenceGenre(user_id=user.id, genre_id=item.genre_id, preference=item.preference))

    db.commit()
    db.refresh(user)
    return user


# --- Login ---------------------------------------------------------------
@app.post("/login", response_model=Token)
def login(payload: UserLogin, db: Session = Depends(get_users_db)):
    user = db.query(User).filter(User.username == payload.username).first()

    # Same error for "no such username" and "wrong password" - avoids
    # leaking which usernames exist.
    invalid_credentials = HTTPException(status_code=401, detail="Incorrect username or password")

    if not user:
        raise invalid_credentials

    if not bcrypt.checkpw(payload.password.encode("utf-8"), user.passhash.encode("utf-8")):
        raise invalid_credentials

    token = create_access_token(user.id)
    return {"access_token": token}


# --- Current user ----------------------------------------------------------
@app.get("/me", response_model=UserOut)
def read_current_user(current_user: User = Depends(get_current_user)):
    return current_user


# --- Editing the profile ---------------------------------------------------
# get_current_user and these endpoints both depend on get_users_db, and
# FastAPI reuses one dependency result per request - so current_user is
# attached to this same `db` session and can be edited and committed here.
@app.put("/me", response_model=UserOut)
def update_my_profile(
    payload: UserProfileUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_users_db),
):
    # Same reason as in create_user, but the user's own current username
    # doesn't count as taken (saving without renaming has to work).
    taken = db.query(User).filter(User.username == payload.username, User.id != current_user.id).first()
    if taken:
        raise HTTPException(status_code=400, detail="Username already taken")

    # Changing the username doesn't invalidate the login token - the token
    # identifies the user by id, not username (see auth.create_access_token).
    current_user.username = payload.username
    current_user.age = payload.age
    current_user.gender = payload.gender
    current_user.location = payload.location
    db.commit()
    db.refresh(current_user)
    return current_user


@app.put("/me/password", status_code=204)
def change_my_password(
    payload: PasswordChange,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_users_db),
):
    # 400 rather than 401 - the user is logged in fine, they just typed the
    # wrong current password. 401 would read as "your session is invalid."
    if not bcrypt.checkpw(payload.current_password.encode("utf-8"), current_user.passhash.encode("utf-8")):
        raise HTTPException(status_code=400, detail="Current password is incorrect")

    current_user.passhash = _hash_password(payload.new_password)
    db.commit()


# --- Editing genre preferences ---------------------------------------------
@app.get("/me/genres", response_model=list[GenrePreferenceOut])
def get_my_genres(current_user: User = Depends(get_current_user), db: Session = Depends(get_users_db)):
    return _genre_preferences_for(db, current_user.id)


@app.put("/me/genres", response_model=list[GenrePreferenceOut])
def update_my_genres(
    payload: list[GenrePreferenceIn],
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_users_db),
):
    # Replaces the user's entire preference set with whatever was sent -
    # the frontend always sends its full current state, not a diff.
    genre_ids = [item.genre_id for item in payload]
    _validate_genre_ids(db, genre_ids)

    db.query(UserPreferenceGenre).filter(UserPreferenceGenre.user_id == current_user.id).delete()
    for item in payload:
        db.add(UserPreferenceGenre(user_id=current_user.id, genre_id=item.genre_id, preference=item.preference))
    db.commit()

    return _genre_preferences_for(db, current_user.id)


# --- Recommendations --------------------------------------------------
# movies/tv_shows store genres as a JSON array (no join table), so
# filtering uses SQLite's JSON1 functions: json_each() expands the array
# into rows, json_extract(value, '$.name') reads each element's name.
def _select_media(db: Session, table: str, title_column: str, genres: list[str], limit: int):
    # table/title_column are always one of two literal pairs passed by
    # get_recommendations below, never request input - safe to
    # interpolate. genres/limit go through bound parameters.
    params = {"limit": limit}
    where_clause = ""
    if genres:
        where_clause = f"""
            WHERE EXISTS (
                SELECT 1 FROM json_each({table}.genres)
                WHERE json_extract(value, '$.name') IN :genres
            )
        """
        params["genres"] = genres

    stmt = text(f"""
        SELECT id, {title_column} AS title, overview, vote_average,
               poster_path, genres, videos, watch_providers
        FROM {table}
        {where_clause}
        ORDER BY vote_average DESC
        LIMIT :limit
    """)
    if genres:
        stmt = stmt.bindparams(bindparam("genres", expanding=True))
    return db.execute(stmt, params).mappings().all()

# Grabs the first YouTube trailer from the videos JSON, if any. Returns a full YouTube URL or None.
def _first_youtube_trailer(videos_json: str | None) -> str | None:
    if not videos_json:
        return None
    for video in json.loads(videos_json).get("results", []):
        if video.get("site") == "YouTube" and video.get("type") == "Trailer":
            return f"https://www.youtube.com/watch?v={video['key']}"
    return None


WATCH_COUNTRY = "US"  # every location in UsersV2.db is a US state

# Given the watch_providers JSON from TMDB, extract a list of providers and a single link for the country of interest. Returns (list of dicts, link) or ([], None).
def _extract_watch_info(watch_providers_json: str | None) -> tuple[list[dict], str | None]:
    if not watch_providers_json:
        return [], None

    country_data = json.loads(watch_providers_json).get("results", {}).get(WATCH_COUNTRY)
    if not country_data:
        return [], None

    # TMDB gives one attribution link per title/country, not a deep link
    # per provider - every provider badge points at this same link.
    watch_link = country_data.get("link")

    # A provider can appear in multiple categories (e.g. both "buy" and
    # "rent") - dedupe by provider_id, keep TMDB's display_priority order.
    seen_ids = set()
    providers = []
    for category in ("flatrate", "free", "ads", "rent", "buy"):
        for provider in country_data.get(category, []):
            if provider["provider_id"] in seen_ids:
                continue
            seen_ids.add(provider["provider_id"])
            providers.append(provider)
    providers.sort(key=lambda p: p.get("display_priority", 999))
    # To edit, look at where the path links to and send to website instead of tmdb
    watch_providers = [
        {
            "provider_name": provider["provider_name"],
            "logo_url": f"https://image.tmdb.org/t/p/w92{provider['logo_path']}",
        }
        for provider in providers
    ]
    return watch_providers, watch_link


def _build_card(row, media_type: str) -> dict:
    # `row` came from db.execute(...).mappings(), not the ORM, so JSON
    # columns are still raw text here and need json.loads() by hand.
    genre_objects = json.loads(row["genres"]) if row["genres"] else []
    watch_providers, watch_link = _extract_watch_info(row["watch_providers"])
    return {
        "id": row["id"],
        "media_type": media_type,
        "title": row["title"],
        "overview": row["overview"],
        "vote_average": row["vote_average"],
        "poster_url": f"https://image.tmdb.org/t/p/w500{row['poster_path']}" if row["poster_path"] else None,
        "trailer_url": _first_youtube_trailer(row["videos"]),
        "genres": [g["name"] for g in genre_objects if "name" in g],
        "watch_providers": watch_providers,
        "watch_link": watch_link,
    }


@app.get("/recommendations", response_model=list[MediaCard])
def get_recommendations(
    genres: list[str] = Query(default=[]),  # ?genres=Comedy&genres=Horror -> OR match
    media_type: str = Query(default="both", pattern="^(movie|tv|both)$"),
    limit: int = Query(default=50, ge=1, le=100),
    db: Session = Depends(get_media_db),
):
    cards = []
    if media_type in ("movie", "both"):
        cards += [_build_card(row, "movie") for row in _select_media(db, "movies", "title", genres, limit)]
    if media_type in ("tv", "both"):
        cards += [_build_card(row, "tv") for row in _select_media(db, "tv_shows", "name", genres, limit)]

    # Each table query already returned its own top `limit` rows - when
    # both are requested, re-sort the combined set and cut back to one list.
    cards.sort(key=lambda card: card["vote_average"] or 0, reverse=True)
    return cards[:limit]


# --- Search ----------------------------------------------------------------
# Two ways to search, picked by ?by=: "name" matches the movie/show title,
# "genre" matches any of its genres' names. Both are case-insensitive
# "contains" matches (SQLite's LIKE ignores case for ASCII), so a partial
# or lowercase query like "star" or "sci" still finds things.
SEARCH_BY_PATTERN = "^(name|genre)$"


def _search_media(db: Session, table: str, title_column: str, query: str, by: str, limit: int):
    # Same as _select_media: table/title_column are always literals from
    # the endpoints below, never request input. query goes through bound
    # parameters.
    # Escape LIKE's own wildcards so typing "%" or "_" matches that literal
    # character instead of "anything".
    escaped = query.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")
    params = {"query": query, "prefix": f"{escaped}%", "contains": f"%{escaped}%", "limit": limit}

    if by == "name":
        where_clause = f"{title_column} LIKE :contains ESCAPE '\\'"
        # Closest matches first: exact title, then titles starting with the
        # query, then titles that just contain it somewhere.
        match_rank = f"""
            CASE
                WHEN {title_column} = :query COLLATE NOCASE THEN 0
                WHEN {title_column} LIKE :prefix ESCAPE '\\' THEN 1
                ELSE 2
            END
        """
    else:
        # Same json_each() approach as _select_media's genre filter.
        where_clause = f"""
            EXISTS (
                SELECT 1 FROM json_each({table}.genres)
                WHERE json_extract(value, '$.name') LIKE :contains ESCAPE '\\'
            )
        """
        match_rank = "0"  # every genre match counts the same - rating decides

    stmt = text(f"""
        SELECT id, {title_column} AS title, overview, vote_average,
               poster_path, genres, videos, watch_providers,
               {match_rank} AS match_rank
        FROM {table}
        WHERE {where_clause}
        ORDER BY match_rank, vote_average DESC
        LIMIT :limit
    """)
    return db.execute(stmt, params).mappings().all()


def _search_both_tables(db: Session, query: str, by: str, limit: int) -> list[tuple]:
    """Searches movies and tv_shows, returning (row, media_type) pairs
    merged into one best-first list."""
    rows = [(row, "movie") for row in _search_media(db, "movies", "title", query, by, limit)]
    rows += [(row, "tv") for row in _search_media(db, "tv_shows", "name", query, by, limit)]
    # Merge by match quality first, then rating - sorting by rating alone
    # would bury an exact title match under any higher-rated title that
    # just happens to contain the query.
    rows.sort(key=lambda pair: (pair[0]["match_rank"], -(pair[0]["vote_average"] or 0)))
    return rows[:limit]


@app.get("/search", response_model=list[MediaCard])
def search_media(
    q: str = Query(min_length=1, max_length=100),
    by: str = Query(default="name", pattern=SEARCH_BY_PATTERN),
    limit: int = Query(default=50, ge=1, le=100),
    db: Session = Depends(get_media_db),
):
    query = q.strip()
    if not query:
        return []
    return [_build_card(row, media_type) for row, media_type in _search_both_tables(db, query, by, limit)]


@app.get("/search/suggestions", response_model=list[SearchSuggestion])
def search_suggestions(
    q: str = Query(min_length=1, max_length=100),
    by: str = Query(default="name", pattern=SEARCH_BY_PATTERN),
    limit: int = Query(default=8, ge=1, le=20),
    media_db: Session = Depends(get_media_db),
    users_db: Session = Depends(get_users_db),
):
    query = q.strip()
    if not query:
        return []

    if by == "genre":
        # The genre table only has ~24 rows, so filtering in Python is
        # simpler than SQL. Its names match the ones inside the movies/
        # tv_shows genres JSON exactly, so a suggested genre always has media.
        lowered = query.lower()
        names = [name for (name,) in users_db.query(Genre.name).all() if lowered in name.lower()]
        # Genres starting with the query first ("ro" -> Romance before
        # Horror), then alphabetical.
        names.sort(key=lambda name: (not name.lower().startswith(lowered), name))
        return [{"name": name} for name in names[:limit]]

    # The same title can appear more than once (remakes, or a movie and a
    # show sharing a name). Clicking a suggestion runs a name search for
    # that text anyway, so repeats of the same title + type add nothing.
    suggestions = []
    seen = set()
    for row, media_type in _search_both_tables(media_db, query, "name", limit):
        key = (row["title"].lower(), media_type)
        if key not in seen:
            seen.add(key)
            suggestions.append({"name": row["title"], "media_type": media_type})
    return suggestions
