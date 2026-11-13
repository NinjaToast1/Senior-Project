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
    """One user's 1-10 star rating of one movie or show.

    Maps the ratings_small table, which arrived already populated (79,021
    rows, rated 1-5) with three camelCase columns and no constraints. The
    snake_case attribute names are mapped onto those columns so calling
    code matches the rest of these models.

    The scale was changed from 1-5 to 1-10 on 2026-11-13 by doubling every
    existing rating, so the imported rows are all even; odd values only
    come from the widget. A copy of UsersV2.db from before that has no
    error symptom with this code - its ratings just read as half of what
    the user meant.

    An earlier build wrote to a separate `rating` table here, with
    media_type/media_id/rated_at columns. That table was always empty and
    has been dropped; this is the one place user ratings are stored.

    tmdb_id refers to movies.id or tv_shows.id over in mediaV2.db - a
    different SQLite file, so it can't be a real foreign key. Which of the
    two tables is what media_type says, and the API checks the id really
    exists there before saving (see routers/ratings.py).

    media_type and the unique index the upsert below relies on were added
    after the import. Before that the table could only describe movies:
    TMDB numbers movies and shows in independent sequences, so 423 ids in
    mediaV2.db are valid in both tables and none of those pairs is the same
    title (id 105 is the movie "Back to the Future" and the show "Sex and
    the City").
    """
    __tablename__ = "ratings_small"

    # (userId, tmdbId, media_type) is the real key - the UNIQUE index
    # ix_ratings_small_user_tmdb_type backs it, which is what lets
    # routers/ratings.py save a re-rating as one INSERT .. ON CONFLICT
    # instead of a read-then-write.
    # Declaring it primary_key here is also what lets db.get(Rating, (...))
    # look a row up by that tuple; the table itself still has no PRIMARY KEY.
    user_id: Mapped[int] = mapped_column("userId", primary_key=True)
    tmdb_id: Mapped[int] = mapped_column("tmdbId", primary_key=True)
    # "movie" or "tv", matching MediaType in schemas.py. No CHECK constraint
    # in the database (adding one to an existing SQLite table means rebuilding
    # it) - the Literal in RatingIn is what rejects anything else.
    media_type: Mapped[str] = mapped_column(nullable=False, default="movie", primary_key=True)
    # 1-10. No CHECK constraint on the table; RatingIn in schemas.py is
    # what enforces the range.
    rating: Mapped[int] = mapped_column(nullable=False)

    user: Mapped["User"] = relationship(
        back_populates="ratings",
        primaryjoin="User.id == foreign(Rating.user_id)",
    )
