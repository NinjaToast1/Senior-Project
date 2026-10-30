# SQLite connection setup.
# mediaV2.db and UsersV2.db are two separate SQLite files, so each gets its
# own engine, session factory, and declarative base - SQLite can't
# enforce foreign keys across two different files.
from sqlalchemy import create_engine
from sqlalchemy.orm import DeclarativeBase, sessionmaker

media_engine = create_engine("sqlite:///mediaV2.db", echo=True)
users_engine = create_engine("sqlite:///UsersV2.db", echo=True)

MediaSessionLocal = sessionmaker(bind=media_engine, autoflush=False, autocommit=False)
UsersSessionLocal = sessionmaker(bind=users_engine, autoflush=False, autocommit=False)


class MediaBase(DeclarativeBase):
    pass

# Pass is used here because we don't need to add any additional functionality to the base class. The import come from SQLAlchemy's DeclarativeBase,
# which provides the necessary functionality for defining ORM models. By creating a subclass of DeclarativeBase, we can define our own models that will be mapped to the mediaV2.db and UsersV2.db databases.
class UsersBase(DeclarativeBase):
    pass

# FastAPI dependencies for database sessions. These functions yield a database session and ensure that it is closed after use, even if an error occurs.
# This is important for resource management and preventing database connection leaks.
def get_media_db():
    """FastAPI dependency: yields a mediaV2.db session and always closes it."""
    db = MediaSessionLocal()
    try:
        yield db
    finally:
        db.close()


def get_users_db():
    """FastAPI dependency: yields a UsersV2.db session and always closes it."""
    db = UsersSessionLocal()
    try:
        yield db
    finally:
        db.close()
