# Media endpoints: recommendations and search over the movies/tv_shows
# tables in mediaV2.db. Each returns MediaCards built by tmdb.build_card.
from typing import Literal

from fastapi import APIRouter, Depends, Query
from sqlalchemy import bindparam, text
from sqlalchemy.orm import Session

import recommender
from auth import get_current_user
from database import get_media_db, get_users_db
from models import Genre, User
from schemas import MediaCard, MediaType, SearchSuggestion
from tmdb import build_card

router = APIRouter()

# media_type -> (table, title column); the two tables name their title
# column differently. Table and column names can't be bound parameters, so
# they get interpolated into the SQL below - safe because they only ever
# come from this dict, never from the request.
MEDIA_TABLES: dict[MediaType, tuple[str, str]] = {
    "movie": ("movies", "title"),
    "tv": ("tv_shows", "name"),
}

# What ?by= on the search endpoints can be. The frontend's SearchBar.jsx
# has the same two values.
SearchBy = Literal["name", "genre"]


def _card_columns(title_column: str) -> str:
    """The columns build_card reads, with the title column renamed to "title"."""
    return f"id, {title_column} AS title, overview, vote_average, poster_path, genres, videos, watch_providers"


def _genre_matches(table: str, condition: str) -> str:
    """SQL that's true when any of a row's genre names passes `condition`
    (e.g. "IN :genres"). movies/tv_shows store genres as a JSON array (no
    join table), so this uses SQLite's JSON1 functions: json_each() expands
    the array into rows, json_extract(value, '$.name') reads each name."""
    return f"""EXISTS (
        SELECT 1 FROM json_each({table}.genres)
        WHERE json_extract(value, '$.name') {condition}
    )"""


# --- Recommendations -----------------------------------------------------------
def _select_media(db: Session, media_type: MediaType, genres: list[str], limit: int):
    """The top-rated `limit` rows of one media type, optionally only those
    with at least one of `genres`. genres/limit go through bound parameters."""
    table, title_column = MEDIA_TABLES[media_type]
    params = {"limit": limit}
    where_clause = ""
    if genres:
        where_clause = "WHERE " + _genre_matches(table, "IN :genres")
        params["genres"] = genres

    stmt = text(f"""
        SELECT {_card_columns(title_column)}
        FROM {table}
        {where_clause}
        ORDER BY vote_average DESC
        LIMIT :limit
    """)
    if genres:
        stmt = stmt.bindparams(bindparam("genres", expanding=True))
    return db.execute(stmt, params).mappings().all()


@router.get("/recommendations", response_model=list[MediaCard])
def get_recommendations(
    genres: list[str] = Query(default=[]),  # ?genres=Comedy&genres=Horror -> OR match
    media_type: Literal["movie", "tv", "both"] = "both",
    limit: int = Query(default=50, ge=1, le=100),
    db: Session = Depends(get_media_db),
):
    media_types = list(MEDIA_TABLES) if media_type == "both" else [media_type]
    cards = [
        build_card(row, each_type)
        for each_type in media_types
        for row in _select_media(db, each_type, genres, limit)
    ]

    # Each table query already returned its own top `limit` rows - when
    # both are requested, re-sort the combined set and cut back to one list.
    cards.sort(key=lambda card: card["vote_average"] or 0, reverse=True)
    return cards[:limit]


@router.get("/recommendations/me", response_model=list[MediaCard])
def get_my_recommendations(
    limit: int = Query(default=20, ge=1, le=100),
    media_type: Literal["movie", "tv", "both"] = "both",
    current_user: User = Depends(get_current_user),
    media_db: Session = Depends(get_media_db),
    users_db: Session = Depends(get_users_db),
):
    """The logged-in user's personal picks from recommender.py: a model of
    their ratings plus saved genre preferences. Already-rated titles and
    disliked genres are left out."""
    preferences = {link.genre.name: link.preference for link in current_user.preference_links}
    media_types = list(MEDIA_TABLES) if media_type == "both" else [media_type]
    picks = recommender.recommend(media_db, users_db, current_user.id, preferences, limit, media_types)

    # One query per table for the picked ids, then back into the
    # recommender's best-first order.
    rows_by_key = {}
    for each_type in media_types:
        ids = [media_id for pick_type, media_id, _ in picks if pick_type == each_type]
        if not ids:
            continue
        table, title_column = MEDIA_TABLES[each_type]
        stmt = text(f"SELECT {_card_columns(title_column)} FROM {table} WHERE id IN :ids").bindparams(
            bindparam("ids", expanding=True)
        )
        for row in media_db.execute(stmt, {"ids": ids}).mappings():
            rows_by_key[(each_type, row["id"])] = row
    return [
        build_card(rows_by_key[(pick_type, media_id)], pick_type)
        for pick_type, media_id, _ in picks
        if (pick_type, media_id) in rows_by_key
    ]


# --- Search --------------------------------------------------------------------
# Two ways to search, picked by ?by=: "name" matches the movie/show title,
# "genre" matches any of its genres' names. Both are case-insensitive
# "contains" matches (SQLite's LIKE ignores case for ASCII), so a partial
# or lowercase query like "star" or "sci" still finds things.
def _search_media(db: Session, media_type: MediaType, query: str, by: SearchBy, limit: int):
    """One media type's matches for `query`, best match first. The query
    goes through bound parameters."""
    table, title_column = MEDIA_TABLES[media_type]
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
        where_clause = _genre_matches(table, "LIKE :contains ESCAPE '\\'")
        match_rank = "0"  # every genre match counts the same - rating decides

    stmt = text(f"""
        SELECT {_card_columns(title_column)},
               {match_rank} AS match_rank
        FROM {table}
        WHERE {where_clause}
        ORDER BY match_rank, vote_average DESC
        LIMIT :limit
    """)
    return db.execute(stmt, params).mappings().all()


def _search_both_tables(db: Session, query: str, by: SearchBy, limit: int) -> list[tuple]:
    """Searches movies and tv_shows, returning (row, media_type) pairs
    merged into one best-first list."""
    rows = [
        (row, media_type)
        for media_type in MEDIA_TABLES
        for row in _search_media(db, media_type, query, by, limit)
    ]
    # Merge by match quality first, then rating - sorting by rating alone
    # would bury an exact title match under any higher-rated title that
    # just happens to contain the query.
    rows.sort(key=lambda pair: (pair[0]["match_rank"], -(pair[0]["vote_average"] or 0)))
    return rows[:limit]


@router.get("/search", response_model=list[MediaCard])
def search_media(
    q: str = Query(min_length=1, max_length=100),
    by: SearchBy = "name",
    limit: int = Query(default=50, ge=1, le=100),
    db: Session = Depends(get_media_db),
):
    query = q.strip()
    if not query:
        return []
    return [build_card(row, media_type) for row, media_type in _search_both_tables(db, query, by, limit)]


@router.get("/search/suggestions", response_model=list[SearchSuggestion])
def search_suggestions(
    q: str = Query(min_length=1, max_length=100),
    by: SearchBy = "name",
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
