# SQLite connection setup.
# mediaV2.db and UsersV2.db are two separate SQLite files, so each gets its
# own engine, session factory, and declarative base - SQLite can't
# enforce foreign keys across two different files.
from sqlalchemy import create_engine
from sqlalchemy.orm import DeclarativeBase, sessionmaker

from config import MEDIA_DB_PATH, SQL_ECHO, USERS_DB_PATH

# SQLite quietly creates an empty database when the file is missing, and
# the app would start up and just find nothing - fail loudly instead.
for db_path in (MEDIA_DB_PATH, USERS_DB_PATH):
    if not db_path.exists():
        raise RuntimeError(
            f"Database file not found: {db_path}. The .db files aren't in git - "
            "see the first-time setup steps in CONTRIBUTING.md."
        )

media_engine = create_engine(f"sqlite:///{MEDIA_DB_PATH}", echo=SQL_ECHO)
users_engine = create_engine(f"sqlite:///{USERS_DB_PATH}", echo=SQL_ECHO)

MediaSessionLocal = sessionmaker(bind=media_engine, autoflush=False, autocommit=False)
UsersSessionLocal = sessionmaker(bind=users_engine, autoflush=False, autocommit=False)


class MediaBase(DeclarativeBase):
    pass


class UsersBase(DeclarativeBase):
    pass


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
