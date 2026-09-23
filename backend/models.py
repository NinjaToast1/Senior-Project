# SQLAlchemy database tables
# This file defines the structure of your data. 
# You will use SQLAlchemy here to write Python classes (like Movie, User, or Preference)
# that automatically translate into the tables and columns inside your SQLite database.
from sqlalchemy import create_engine, ForeignKey, Date
from sqlalchemy.orm import DeclarativeBase, sessionmaker, relationship, Mapped, mapped_column
from datetime import date

engine = create_engine("sqlite:///media.db",echo=True)

"""
The base class for all the tables.
It lets you declare a class without having to manually setup an __init__ because it is handed by DeclarativeBase.
"""
class Base(DeclarativeBase):
    pass


"""
NOTE: The current classes do not have the needed relationships set up. This will be fixed in the next push.

Classes for the database tables

primary_key -> think of it as a unique identifier for the rows in a table.
ForeignKeys -> keys that link class attributes to other tables.
nullable -> if False it means that the field cannot be empty.
unique -> the field must be unique in the table, so no copies.

***-Make user profile to cluster users based on user features (age, gender,location, etc.)
***-will be used in doing collaborative filtering for recommendations later on.

Regression algorithm for recommending based on score
"""


class User(Base):
    __tablename__= 'user'
    id : Mapped[int] = mapped_column(primary_key=True)
    username : Mapped[str] = mapped_column(unique=True, nullable=False)
    passhash : Mapped[str] = mapped_column(nullable=False) 
    age : Mapped[int] = mapped_column(nullable=False)
    gender : Mapped[str] = mapped_column(nullable=False)
    # location : Mapped[str] = mapped_column(nullable=False)


class UserPreferenceGenre(Base):
    __tablename__ = 'user_preference_genre'
    user_id : Mapped[int] =  mapped_column(ForeignKey("user.id"))
    genre_id : Mapped[int] = mapped_column(ForeignKey("genre.id"))


"""
Table were user ratings for media are stored.
Some of the columns are both ForeignKeys and primary_keys,
    - this is because they need to be linked to another table and also need to be unique.
"""
class Rating(Base):
    __tablename__ = 'rating'
    user_id : Mapped[int] = mapped_column(ForeignKey("user.id"),primary_key=True)
    media_id : Mapped[int] = mapped_column(ForeignKey("media.id"),primary_key=True)
    rating : Mapped[int] = mapped_column()


"""
Probably what you think it is.
"""
class Genre(Base):
    __tablename__ = 'genre'
    id : Mapped[int] = mapped_column(primary_key=True)
    name : Mapped[str] =mapped_column(unique=True, nullable=False)


"""
Media table that will eventually contain both movies and tv shows.
This table contains all the columns that are shared between the two.
media_type_id -> used by the table to tell if the selected media is a movie=1 or show=2. 
"""
class Media(Base):
    __tablename__ = 'media'
    id : Mapped[int] = mapped_column(primary_key=True)
    media_type_id : Mapped[int] = mapped_column(ForeignKey("media_type.id"))
    title : Mapped[str] = mapped_column(nullable=False)
    videos : Mapped[str] = mapped_column()
    vote_average : Mapped[float] = mapped_column()
    overview : Mapped[str] = mapped_column()
    poster_path : Mapped[str] = mapped_column(nullable=False)


"""
Honestly will contain only 4 items, ids=1,2 and name=movie,show
But will be used by Media to identify what media type.
"""
class MediaType(Base):
    __tablename__ = 'media_type'
    id : Mapped[int] = mapped_column(primary_key=True)
    name : Mapped[str] = mapped_column(unique=True, nullable=False)


"""
Connects genre table to the media table.
"""
class MediaGenre(Base):
    __tablename__ = 'media_genre'
    media_id : Mapped[int] = mapped_column(ForeignKey("media.id"),primary_key=True)
    genre_id : Mapped[int] = mapped_column(ForeignKey("genre.id"),primary_key=True)


""""
Features unique to movies
"""
class Movie(Base):
    __tablename__ = 'movie'
    media_id : Mapped[int] = mapped_column(ForeignKey("media.id"),primary_key=True)
    director :  Mapped[str] = mapped_column()
    release_date : Mapped[date] = mapped_column(Date)
    runtime : Mapped[float] = mapped_column()


"""
Pretty much the same as Movie but for shows
"""
class Show(Base):
    __tablename__ = 'tv_show'
    media_id : Mapped[int] = mapped_column(ForeignKey("media.id"),primary_key=True)
    creator : Mapped[str] = mapped_column()
    first_air_date : Mapped[date] = mapped_column(Date)
    number_of_episodes : Mapped[int] = mapped_column()