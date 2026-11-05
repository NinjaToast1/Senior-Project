# SQLAlchemy ORM models. Mirrors the real tables already in mediaV2.db and
# UsersV2.db (column names, nullability, constraints) rather than a schema
# designed from scratch.
from sqlalchemy import ForeignKey, JSON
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
    # ratings_small has no foreign key to user, so the join condition
    # can't be inferred - see Rating below.
    ratings: Mapped[list["Rating"]] = relationship(
        back_populates="user",
        primaryjoin="User.id == foreign(Rating.user_id)",
    )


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
    """One user's 1-5 rating of one movie, keyed by TMDB id.

    Maps the ratings_small table, which was already populated (79,021 rows)
    and is left exactly as it was found: three columns, camelCase names,
    and no constraints. The snake_case attribute names are mapped onto
    those columns so calling code matches the rest of these models.

    An earlier build wrote to a separate `rating` table here, with
    media_type/media_id/rated_at columns. That table was always empty and
    has been dropped; this is the one place user ratings are stored.

    tmdb_id refers to movies.id over in mediaV2.db - a different SQLite
    file, so it can't be a real foreign key. Every id stored today is a
    movie. Adding TV ratings would need a media_type column back, because
    TMDB numbers movies and shows independently (371 of the ids in here
    are also valid tv_shows ids).
    """
    __tablename__ = "ratings_small"

    # The table has no PRIMARY KEY and no NOT NULL in the database, but
    # SQLAlchemy needs a key to identify a row - so (user_id, tmdb_id) is
    # declared here only. create_all() never alters an existing table, so
    # ratings_small itself stays untouched.
    #
    # The upshot: SQLite is NOT enforcing uniqueness. A re-rating has to
    # look up the existing row and update it (or delete-then-insert);
    # INSERT .. ON CONFLICT won't work without a real unique index.
    user_id: Mapped[int] = mapped_column("userId", primary_key=True)
    tmdb_id: Mapped[int] = mapped_column("tmdbId", primary_key=True)
    rating: Mapped[int] = mapped_column(nullable=False)

    user: Mapped["User"] = relationship(
        back_populates="ratings",
        primaryjoin="User.id == foreign(Rating.user_id)",
    )
