# SQLAlchemy ORM models for UsersV2.db, mirroring the real tables rather
# than a schema designed from scratch. mediaV2.db has no models because its
# genre filtering needs SQLite's json_each(), so routers/media.py queries it
# with raw SQL.
from sqlalchemy import ForeignKey
from sqlalchemy.orm import relationship, Mapped, mapped_column

from database import UsersBase


class User(UsersBase):
    __tablename__ = "user"
    id: Mapped[int] = mapped_column(primary_key=True)
    username: Mapped[str] = mapped_column(unique=True, nullable=False)
    passhash: Mapped[str] = mapped_column(nullable=False)
    age: Mapped[int] = mapped_column(nullable=False)
    gender: Mapped[str] = mapped_column(nullable=False)
    location: Mapped[str] = mapped_column(nullable=False)

    preference_links: Mapped[list["UserPreferenceGenre"]] = relationship(back_populates="user")


class Genre(UsersBase):
    __tablename__ = "genre"
    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(unique=True, nullable=False)

    preference_links: Mapped[list["UserPreferenceGenre"]] = relationship(back_populates="genre")


class UserPreferenceGenre(UsersBase):
    """How much a user prefers a genre: -1 (dislike), 0 (not selected), or 1 (like)."""
    __tablename__ = "user_preference_genre"
    user_id: Mapped[int] = mapped_column(ForeignKey("user.id"), primary_key=True)
    genre_id: Mapped[int] = mapped_column(ForeignKey("genre.id"), primary_key=True)
    preference: Mapped[int] = mapped_column(nullable=False)

    user: Mapped["User"] = relationship(back_populates="preference_links")
    genre: Mapped["Genre"] = relationship(back_populates="preference_links")


class Rating(UsersBase):
    """One user's 1-10 rating of one movie or show, in the pre-existing
    ratings_small table (hence the camelCase column names). The imported
    rows were rated 1-5 and doubled on 2026-11-13, so they are all even."""
    __tablename__ = "ratings_small"

    # (userId, tmdbId, media_type) is the real key, backed by the UNIQUE
    # index ix_ratings_small_user_tmdb_type that the upsert in
    # routers/ratings.py relies on. The table itself has no PRIMARY KEY.
    user_id: Mapped[int] = mapped_column("userId", primary_key=True)
    # movies.id or tv_shows.id in mediaV2.db - a different file, so it can't
    # be a real foreign key; routers/ratings.py checks it exists instead.
    tmdb_id: Mapped[int] = mapped_column("tmdbId", primary_key=True)
    # "movie" or "tv" (MediaType in schemas.py). TMDB numbers the two
    # independently, so the same id can be a different title in each table.
    media_type: Mapped[str] = mapped_column(nullable=False, default="movie", primary_key=True)
    # 1-10, enforced by RatingIn in schemas.py rather than a CHECK constraint.
    rating: Mapped[int] = mapped_column(nullable=False)
