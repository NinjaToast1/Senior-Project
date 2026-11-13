# Star-rating endpoints: the logged-in user's 1-10 rating of one movie or
# show, stored in ratings_small keyed by (userId, tmdbId, media_type). Every
# route depends on get_current_user, so an anonymous request gets a 401.
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import text
from sqlalchemy.dialects.sqlite import insert
from sqlalchemy.orm import Session

from auth import get_current_user
from database import get_media_db, get_users_db
from models import Rating, User
from routers.media import MEDIA_TABLES
from schemas import MediaType, RatingIn, RatingOut

router = APIRouter()


def _ensure_media_exists(media_db: Session, media_type: MediaType, tmdb_id: int) -> None:
    """404 unless `tmdb_id` is really a row in the matching mediaV2.db table,
    since ratings_small can't have a foreign key into a different file. The
    table name is interpolated, but only ever from MEDIA_TABLES."""
    table, _ = MEDIA_TABLES[media_type]
    exists = media_db.execute(
        text(f"SELECT 1 FROM {table} WHERE id = :tmdb_id"), {"tmdb_id": tmdb_id}
    ).first()
    if not exists:
        raise HTTPException(status_code=404, detail=f"No {media_type} with TMDB id {tmdb_id}")


@router.get("/me/ratings", response_model=list[RatingOut])
def list_my_ratings(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_users_db),
):
    """Everything this user has rated. The detail overlay only needs one
    rating at a time (the route below), but this is what an account page
    or a recommender would read."""
    return (
        db.query(Rating)
        .filter(Rating.user_id == current_user.id)
        .order_by(Rating.rating.desc(), Rating.tmdb_id)
        .all()
    )


@router.get("/me/ratings/{media_type}/{tmdb_id}", response_model=RatingOut | None)
def get_my_rating(
    media_type: MediaType,
    tmdb_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_users_db),
):
    """This user's rating of one title, or null if they haven't rated it.
    Null rather than a 404, because "not rated yet" is the normal state."""
    return db.get(Rating, (current_user.id, tmdb_id, media_type))


@router.put("/me/ratings/{media_type}/{tmdb_id}", response_model=RatingOut)
def rate_media(
    media_type: MediaType,
    tmdb_id: int,
    payload: RatingIn,
    current_user: User = Depends(get_current_user),
    users_db: Session = Depends(get_users_db),
    media_db: Session = Depends(get_media_db),
):
    """Saves this user's rating, replacing their old one if they had one.
    PUT rather than POST because re-rating edits that one row instead of adding another."""
    _ensure_media_exists(media_db, media_type, tmdb_id)

    # One statement instead of SELECT-then-UPDATE-or-INSERT, so a
    # double-click can't race itself into two rows. This needs the UNIQUE
    # index ix_ratings_small_user_tmdb_type on (userId, tmdbId, media_type):
    # ON CONFLICT has to name a real uniqueness constraint to work.
    statement = insert(Rating).values(
        user_id=current_user.id,
        tmdb_id=tmdb_id,
        media_type=media_type,
        rating=payload.rating,
    )
    users_db.execute(
        statement.on_conflict_do_update(
            index_elements=[Rating.user_id, Rating.tmdb_id, Rating.media_type],
            set_={"rating": payload.rating},
        )
    )
    users_db.commit()

    return {"tmdb_id": tmdb_id, "media_type": media_type, "rating": payload.rating}


@router.delete("/me/ratings/{media_type}/{tmdb_id}", status_code=204)
def clear_my_rating(
    media_type: MediaType,
    tmdb_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_users_db),
):
    """Removes this user's rating - what clicking your current star does.
    No 404 when there was nothing to delete, since the end state is the same either way."""
    existing = db.get(Rating, (current_user.id, tmdb_id, media_type))
    if existing is not None:
        db.delete(existing)
        db.commit()
