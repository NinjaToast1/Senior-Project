# SQLAlchemy ORM models. Mirrors the real tables already in mediaV2.db and
# UsersV2.db (column names, nullability, constraints) rather than a schema
# designed from scratch.
from datetime import datetime
from typing import Optional

from sqlalchemy import CheckConstraint, ForeignKey, JSON
from sqlalchemy.orm import relationship, Mapped, mapped_column

from database import MediaBase, UsersBase

# --- mediaV2.db -------------------------------------------------------
# Flat tables with JSON columns (genres/watch_providers/etc) from a
# one-time TMDB pull. No join tables - genre filtering happens via
# SQLite's json_each()/json_extract() at query time.


class Movie(MediaBase):
    __tablename__ = 'movies'
    id: Mapped[int] = mapped_column(primary_key=True)
    title: Mapped[Optional[str]] = mapped_column()
    overview: Mapped[Optional[str]] = mapped_column()
    release_date: Mapped[Optional[str]] = mapped_column()
    vote_average: Mapped[Optional[float]] = mapped_column()
    runtime: Mapped[Optional[int]] = mapped_column()
    director: Mapped[Optional[str]] = mapped_column()
    poster_path: Mapped[Optional[str]] = mapped_column()
    backdrop_path: Mapped[Optional[str]] = mapped_column()
    external_ids: Mapped[Optional[dict]] = mapped_column(JSON)
    genres: Mapped[Optional[list]] = mapped_column(JSON)
    release_dates: Mapped[Optional[dict]] = mapped_column(JSON)
    videos: Mapped[Optional[dict]] = mapped_column(JSON)
    watch_providers: Mapped[Optional[dict]] = mapped_column(JSON)


class Show(MediaBase):
    __tablename__ = 'tv_shows'
    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[Optional[str]] = mapped_column()
    overview: Mapped[Optional[str]] = mapped_column()
    first_air_date: Mapped[Optional[str]] = mapped_column()
    vote_average: Mapped[Optional[float]] = mapped_column()
    number_of_episodes: Mapped[Optional[int]] = mapped_column()
    creator: Mapped[Optional[str]] = mapped_column()
    poster_path: Mapped[Optional[str]] = mapped_column()
    backdrop_path: Mapped[Optional[str]] = mapped_column()
    external_ids: Mapped[Optional[dict]] = mapped_column(JSON)
    genres: Mapped[Optional[list]] = mapped_column(JSON)
    videos: Mapped[Optional[dict]] = mapped_column(JSON)
    watch_providers: Mapped[Optional[dict]] = mapped_column(JSON)


# --- UsersV2.db ---------------------------------------------------------


class User(UsersBase):
    __tablename__ = 'user'
    id: Mapped[int] = mapped_column(primary_key=True)
    username: Mapped[str] = mapped_column(unique=True, nullable=False)
    passhash: Mapped[str] = mapped_column(nullable=False)
    age: Mapped[int] = mapped_column(nullable=False)
    gender: Mapped[str] = mapped_column(nullable=False)
    location: Mapped[str] = mapped_column(nullable=False)

    preference_links: Mapped[list["UserPreferenceGenre"]] = relationship(back_populates="user")
    ratings: Mapped[list["Rating"]] = relationship(back_populates="user")


class Genre(UsersBase):
    __tablename__ = 'genre'
    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(unique=True, nullable=False)

    preference_links: Mapped[list["UserPreferenceGenre"]] = relationship(back_populates="genre")


class UserPreferenceGenre(UsersBase):
    """How much a user prefers a genre. preference is -1 (dislike), 0 (not selected), or 1 (like)."""
    __tablename__ = 'user_preference_genre'
    user_id: Mapped[int] = mapped_column(ForeignKey("user.id"), primary_key=True)
    genre_id: Mapped[int] = mapped_column(ForeignKey("genre.id"), primary_key=True)
    preference: Mapped[int] = mapped_column(nullable=False)

    user: Mapped["User"] = relationship(back_populates="preference_links")
    genre: Mapped["Genre"] = relationship(back_populates="preference_links")


class Rating(UsersBase):
    """media_id refers to movies.id or tv_shows.id depending on media_type -
    those tables live in mediaV2.db, so this isn't a real foreign key."""
    __tablename__ = 'rating'
    __table_args__ = (
        CheckConstraint("media_type IN ('movie', 'tv')", name="ck_rating_media_type"),
    )
    user_id: Mapped[int] = mapped_column(ForeignKey("user.id"), primary_key=True)
    media_type: Mapped[str] = mapped_column(primary_key=True)
    media_id: Mapped[int] = mapped_column(primary_key=True)
    rating: Mapped[int] = mapped_column(nullable=False)
    rated_at: Mapped[datetime] = mapped_column(nullable=False)

    user: Mapped["User"] = relationship(back_populates="ratings")
