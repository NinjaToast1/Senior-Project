# Password hashing, and JWT issuing and verification for login. The token
# travels in an Authorization header rather than a cookie, which avoids
# cross-origin cookie rules in dev at the cost of no server-side revocation.
from datetime import datetime, timedelta, timezone

import bcrypt
import jwt
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from config import JWT_SECRET_KEY
from database import get_users_db
from models import User

ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 60 * 24

bearer_scheme = HTTPBearer()


def hash_password(password: str) -> str:
    """Bcrypt hash to store in user.passhash, so a leaked database doesn't
    expose anyone's actual password."""
    return bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")


def verify_password(password: str, passhash: str) -> bool:
    return bcrypt.checkpw(password.encode("utf-8"), passhash.encode("utf-8"))


def create_access_token(user_id: int) -> str:
    expire = datetime.now(timezone.utc) + timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    payload = {"sub": str(user_id), "exp": expire}
    return jwt.encode(payload, JWT_SECRET_KEY, algorithm=ALGORITHM)


def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(bearer_scheme),
    db: Session = Depends(get_users_db),
) -> User:
    """FastAPI dependency for protected routes. Raises 401 if the token is
    missing, invalid, expired, or doesn't match a real user."""
    unauthorized = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Invalid or expired token",
        headers={"WWW-Authenticate": "Bearer"},
    )

    try:
        payload = jwt.decode(credentials.credentials, JWT_SECRET_KEY, algorithms=[ALGORITHM])
        user_id = int(payload["sub"])
    except (jwt.InvalidTokenError, KeyError, ValueError):
        raise unauthorized

    user = db.get(User, user_id)
    if user is None:
        raise unauthorized

    return user


# auto_error=False: a missing Authorization header gives None instead of a 403.
optional_bearer_scheme = HTTPBearer(auto_error=False)


def get_optional_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(optional_bearer_scheme),
    db: Session = Depends(get_users_db),
) -> User | None:
    """Like get_current_user, but for public routes that behave differently
    when someone is logged in. No token, or a bad/expired one, gives None
    rather than a 401, so the route still works for anonymous visitors."""
    if credentials is None:
        return None
    try:
        return get_current_user(credentials, db)
    except HTTPException:
        return None
