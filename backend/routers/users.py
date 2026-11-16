# Account endpoints: the genre list, sign-up, login, and the logged-in
# user's profile, password, genre preferences, and account deletion. All of
# it lives in UsersV2.db.
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import and_
from sqlalchemy.orm import Session

from auth import create_access_token, get_current_user, hash_password, verify_password
from database import get_users_db
from models import Genre, Rating, User, UserPreferenceGenre
from schemas import (
    AccountDelete,
    GenreOut,
    GenrePreferenceIn,
    GenrePreferenceOut,
    PasswordChange,
    Token,
    UserCreate,
    UserLogin,
    UserOut,
    UserProfileUpdate,
)

router = APIRouter()


# --- Helpers -----------------------------------------------------------------
def _ensure_username_available(db: Session, username: str, current_user_id: int | None = None) -> None:
    """400 if someone else already has `username`. When editing, pass the
    user's own id so keeping their current name still works."""
    query = db.query(User).filter(User.username == username)
    if current_user_id is not None:
        query = query.filter(User.id != current_user_id)
    if query.first():
        raise HTTPException(status_code=400, detail="Username already taken")


def _validate_genre_preferences(db: Session, preferences: list[GenrePreferenceIn]) -> None:
    """No genre listed twice, and every genre_id must be a real one."""
    genre_ids = [item.genre_id for item in preferences]
    if len(genre_ids) != len(set(genre_ids)):
        raise HTTPException(status_code=400, detail="Each genre can only be listed once")

    if not genre_ids:
        return

    found_ids = {row.id for row in db.query(Genre.id).filter(Genre.id.in_(genre_ids)).all()}
    unknown_ids = set(genre_ids) - found_ids
    if unknown_ids:
        raise HTTPException(status_code=400, detail=f"Unknown genre id(s): {sorted(unknown_ids)}")


def _save_genre_preferences(db: Session, user_id: int, preferences: list[GenrePreferenceIn]) -> None:
    """Replaces the user's saved preferences with `preferences` (validate
    them first). Doesn't commit - the caller does."""
    db.query(UserPreferenceGenre).filter(UserPreferenceGenre.user_id == user_id).delete()
    for item in preferences:
        db.add(UserPreferenceGenre(user_id=user_id, genre_id=item.genre_id, preference=item.preference))


def _genre_preferences_for(db: Session, user_id: int) -> list[dict]:
    """Every genre in the genre table, with the user's preference for it -
    0 for any genre they haven't liked or disliked."""
    # Outer join so genres with no row for this user still come back (with a
    # None preference). The user_id check has to be in the join condition -
    # in a .filter() it would drop those genres again.
    rows = (
        db.query(Genre.id, Genre.name, UserPreferenceGenre.preference)
        .outerjoin(
            UserPreferenceGenre,
            and_(UserPreferenceGenre.genre_id == Genre.id, UserPreferenceGenre.user_id == user_id),
        )
        .order_by(Genre.name)
        .all()
    )
    return [{"genre_id": row.id, "name": row.name, "preference": row.preference or 0} for row in rows]


# --- Genres ------------------------------------------------------------------
@router.get("/genres", response_model=list[GenreOut])
def list_genres(db: Session = Depends(get_users_db)):
    return db.query(Genre).order_by(Genre.name).all()


# --- Account creation --------------------------------------------------------
@router.post("/users", response_model=UserOut, status_code=201)
def create_user(payload: UserCreate, db: Session = Depends(get_users_db)):
    _ensure_username_available(db, payload.username)
    _validate_genre_preferences(db, payload.genre_preferences)

    user = User(
        username=payload.username,
        passhash=hash_password(payload.password),
        age=payload.age,
        gender=payload.gender,
        location=payload.location,
    )
    db.add(user)
    db.flush()  # assigns user.id before commit, needed for the preference rows
    _save_genre_preferences(db, user.id, payload.genre_preferences)

    db.commit()
    db.refresh(user)
    return user


# --- Login -------------------------------------------------------------------
@router.post("/login", response_model=Token)
def login(payload: UserLogin, db: Session = Depends(get_users_db)):
    user = db.query(User).filter(User.username == payload.username).first()

    # Same error for "no such username" and "wrong password" - avoids
    # leaking which usernames exist.
    if not user or not verify_password(payload.password, user.passhash):
        raise HTTPException(status_code=401, detail="Incorrect username or password")

    return {"access_token": create_access_token(user.id)}


# --- Current user ------------------------------------------------------------
@router.get("/me", response_model=UserOut)
def read_current_user(current_user: User = Depends(get_current_user)):
    return current_user


# --- Editing the profile -----------------------------------------------------
# get_current_user and these endpoints both depend on get_users_db, and
# FastAPI reuses one dependency result per request - so current_user is
# attached to this same `db` session and can be edited and committed here.
@router.put("/me", response_model=UserOut)
def update_my_profile(
    payload: UserProfileUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_users_db),
):
    _ensure_username_available(db, payload.username, current_user_id=current_user.id)

    # Changing the username doesn't invalidate the login token - the token
    # identifies the user by id, not username (see auth.create_access_token).
    current_user.username = payload.username
    current_user.age = payload.age
    current_user.gender = payload.gender
    current_user.location = payload.location
    db.commit()
    db.refresh(current_user)
    return current_user


@router.put("/me/password", status_code=204)
def change_my_password(
    payload: PasswordChange,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_users_db),
):
    # 400 rather than 401 - the user is logged in fine, they just typed the
    # wrong current password. 401 would read as "your session is invalid."
    if not verify_password(payload.current_password, current_user.passhash):
        raise HTTPException(status_code=400, detail="Current password is incorrect")

    current_user.passhash = hash_password(payload.new_password)
    db.commit()


# --- Deleting the account ----------------------------------------------------
@router.delete("/me", status_code=204)
def delete_my_account(
    payload: AccountDelete,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_users_db),
):
    if not verify_password(payload.current_password, current_user.passhash):
        raise HTTPException(status_code=400, detail="Password is incorrect")

    user_id = current_user.id
    db.query(Rating).filter(Rating.user_id == user_id).delete()
    db.query(UserPreferenceGenre).filter(UserPreferenceGenre.user_id == user_id).delete()
    db.delete(current_user)
    db.commit()


# --- Editing genre preferences -----------------------------------------------
@router.get("/me/genres", response_model=list[GenrePreferenceOut])
def get_my_genres(current_user: User = Depends(get_current_user), db: Session = Depends(get_users_db)):
    return _genre_preferences_for(db, current_user.id)


@router.put("/me/genres", response_model=list[GenrePreferenceOut])
def update_my_genres(
    payload: list[GenrePreferenceIn],
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_users_db),
):
    # Replaces the user's entire preference set with whatever was sent -
    # the frontend always sends its full current state, not a diff.
    _validate_genre_preferences(db, payload)
    _save_genre_preferences(db, current_user.id, payload)
    db.commit()

    return _genre_preferences_for(db, current_user.id)
