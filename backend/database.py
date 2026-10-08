# SQLite connection setup.
# media.db and users.db are two separate SQLite files, so each gets its
# own engine, session factory, and declarative base - SQLite can't
# enforce foreign keys across two different files.
from sqlalchemy import create_engine
from sqlalchemy.orm import DeclarativeBase, sessionmaker

media_engine = create_engine("sqlite:///media.db", echo=True)
users_engine = create_engine("sqlite:///users.db", echo=True)

MediaSessionLocal = sessionmaker(bind=media_engine, autoflush=False, autocommit=False)
UsersSessionLocal = sessionmaker(bind=users_engine, autoflush=False, autocommit=False)


class MediaBase(DeclarativeBase):
    pass


class UsersBase(DeclarativeBase):
    pass


def get_media_db():
    """FastAPI dependency: yields a media.db session and always closes it."""
    db = MediaSessionLocal()
    try:
        yield db
    finally:
        db.close()


def get_users_db():
    """FastAPI dependency: yields a users.db session and always closes it."""
    db = UsersSessionLocal()
    try:
        yield db
    finally:
        db.close()
