# SQLAlchemy ORM models. Mirrors the real tables already in mediaV2.db and
# UsersV2.db (column names, nullability, constraints) rather than a schema
# designed from scratch.
from datetime import datetime

from sqlalchemy import CheckConstraint, ForeignKey, JSON
from sqlalchemy.orm import relationship, Mapped, mapped_column

from database import MediaBase, UsersBase

# --- mediaV2.db -------------------------------------------------------
# Flat tables with JSON columns (genres/watch_providers/etc) from a
# one-time TMDB pull. No join tables - genre filtering happens via
# SQLite's json_each()/json_extract() at query time.
#
# Nothing queries these two classes: the json_each() filtering needs raw
# SQL (see routers/media.py). They're kept as a record of the table layout.


class Movie(MediaBase):
    __tablename__ = "movies"
    id: Mapped[int] = mapped_column(primary_key=True)
    title: Mapped[str | None] = mapped_column()
    overview: Mapped[str | None] = mapped_column()
    release_date: Mapped[str | None] = mapped_column()
    vote_average: Mapped[float | None] = mapped_column()
    runtime: Mapped[int | None] = mapped_column()
    director: Mapped[str | None] = mapped_column()
    poster_path: Mapped[str | None] = mapped_column()
    backdrop_path: Mapped[str | None] = mapped_column()
    external_ids: Mapped[dict | None] = mapped_column(JSON)
    genres: Mapped[list | None] = mapped_column(JSON)
    release_dates: Mapped[dict | None] = mapped_column(JSON)
    videos: Mapped[dict | None] = mapped_column(JSON)
    watch_providers: Mapped[dict | None] = mapped_column(JSON)


class Show(MediaBase):
    __tablename__ = "tv_shows"
    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str | None] = mapped_column()
    overview: Mapped[str | None] = mapped_column()
    first_air_date: Mapped[str | None] = mapped_column()
    vote_average: Mapped[float | None] = mapped_column()
    number_of_episodes: Mapped[int | None] = mapped_column()
    creator: Mapped[str | None] = mapped_column()
    poster_path: Mapped[str | None] = mapped_column()
    backdrop_path: Mapped[str | None] = mapped_column()
    external_ids: Mapped[dict | None] = mapped_column(JSON)
    genres: Mapped[list | None] = mapped_column(JSON)
    videos: Mapped[dict | None] = mapped_column(JSON)
    watch_providers: Mapped[dict | None] = mapped_column(JSON)


# --- UsersV2.db ---------------------------------------------------------


class User(UsersBase):
    __tablename__ = "user"
    id: Mapped[int] = mapped_column(primary_key=True)
    username: Mapped[str] = mapped_column(unique=True, nullable=False)
    passhash: Mapped[str] = mapped_column(nullable=False)
    age: Mapped[int] = mapped_column(nullable=False)
    gender: Mapped[str] = mapped_column(nullable=False)
    location: Mapped[str] = mapped_column(nullable=False)

    preference_links: Mapped[list["UserPreferenceGenre"]] = relationship(back_populates="user")
    ratings: Mapped[list["Rating"]] = relationship(back_populates="user")


class Genre(UsersBase):
    __tablename__ = "genre"
    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(unique=True, nullable=False)

    preference_links: Mapped[list["UserPreferenceGenre"]] = relationship(back_populates="genre")


class UserPreferenceGenre(UsersBase):
    """How much a user prefers a genre. preference is -1 (dislike), 0 (not selected), or 1 (like)."""
    __tablename__ = "user_preference_genre"
    user_id: Mapped[int] = mapped_column(ForeignKey("user.id"), primary_key=True)
    genre_id: Mapped[int] = mapped_column(ForeignKey("genre.id"), primary_key=True)
    preference: Mapped[int] = mapped_column(nullable=False)

    user: Mapped["User"] = relationship(back_populates="preference_links")
    genre: Mapped["Genre"] = relationship(back_populates="preference_links")


class Rating(UsersBase):
    """media_id refers to movies.id or tv_shows.id depending on media_type -
    those tables live in mediaV2.db, so this isn't a real foreign key."""
    __tablename__ = "rating"
    __table_args__ = (
        CheckConstraint("media_type IN ('movie', 'tv')", name="ck_rating_media_type"),
    )
    user_id: Mapped[int] = mapped_column(ForeignKey("user.id"), primary_key=True)
    media_type: Mapped[str] = mapped_column(primary_key=True)
    media_id: Mapped[int] = mapped_column(primary_key=True)
    rating: Mapped[int] = mapped_column(nullable=False)
    rated_at: Mapped[datetime] = mapped_column(nullable=False)

    user: Mapped["User"] = relationship(back_populates="ratings")
