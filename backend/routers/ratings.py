# Star-rating endpoints: the logged-in user's 1-10 rating of one movie or
# show. Every rating lives in ratings_small over in UsersV2.db, keyed by
# (userId, tmdbId, media_type) - see the Rating model for why media_type
# is part of that key.
#
# All four routes depend on get_current_user, so an anonymous request gets
# a 401 and never reaches the database. The frontend also hides the widget
# when nobody is logged in, but that's only for looks - this is the
# enforcement, since these URLs can be called directly with curl.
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
    """404 unless `tmdb_id` is really a row in the matching mediaV2.db table.

    ratings_small can't have a foreign key to it (different SQLite file),
    so without this check a typo'd URL would store a rating for a title
    that doesn't exist, and nothing would ever notice. The table name is
    interpolated, but only ever from MEDIA_TABLES - never from the request.
    """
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

    Null rather than a 404: "you haven't rated this yet" is the normal
    state for almost every card, and the frontend shouldn't have to treat
    the normal state as an error.
    """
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

    PUT, not POST: sending the same stars twice leaves the same single row,
    which is what PUT promises. Changing from 8 stars to 9 is an edit of
    one rating, not a second rating.
    """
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

    No 404 when there was nothing to delete: the end state the caller
    asked for ("I have no rating on this") is true either way, and the
    star widget would do nothing differently with the error.
    """
    existing = db.get(Rating, (current_user.id, tmdb_id, media_type))
    if existing is not None:
        db.delete(existing)
        db.commit()
