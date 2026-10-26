# Pydantic request/response shapes for the API.
#
# Kept separate from models.py: models.py describes the database tables,
# this describes the API contract, and the two intentionally differ for
# User - the API takes a plaintext "password" and never returns "passhash".
#
# Validators here mirror the client-side checks in Account.jsx. The
# frontend checks are for UX; these are the actual enforcement, since
# this endpoint can be called directly (curl, Postman) bypassing the form.
import re
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator

# Matches the <select> options in Account.jsx. gender/location have no
# CHECK constraint at the DB level (see models.py), so this is what
# actually stops bad values from reaching the database.
VALID_GENDERS = {"female", "male", "nonbinary", "prefer_not_to_say"}

VALID_STATE_CODES = {
    "AL", "AK", "AZ", "AR", "CA", "CO", "CT", "DE", "DC", "FL", "GA", "HI",
    "ID", "IL", "IN", "IA", "KS", "KY", "LA", "ME", "MD", "MA", "MI", "MN",
    "MS", "MO", "MT", "NE", "NV", "NH", "NJ", "NM", "NY", "NC", "ND", "OH",
    "OK", "OR", "PA", "RI", "SC", "SD", "TN", "TX", "UT", "VT", "VA", "WA",
    "WV", "WI", "WY",
}


class GenrePreferenceIn(BaseModel):
    genre_id: int
    # Matches the real data in user_preference_genre: -1 (dislike),
    # 0 (not selected), or 1 (like).
    preference: Literal[-1, 0, 1]


class GenrePreferenceOut(BaseModel):
    # Built by hand in main.py rather than from_attributes'd off a
    # UserPreferenceGenre row, so the genre name can be included without
    # a separate GET /genres lookup on the frontend.
    genre_id: int
    name: str
    preference: Literal[-1, 0, 1]


class UserCreate(BaseModel):
    username: str
    password: str
    # 13 matches the youngest age already in users.db.
    age: int = Field(ge=13, le=120)
    gender: str
    location: str
    # At least one genre must be liked or disliked at sign-up - checked in
    # validate_genre_preferences, since a list of only 0s doesn't count.
    genre_preferences: list[GenrePreferenceIn]

    @field_validator("username")
    @classmethod
    def validate_username(cls, value: str) -> str:
        value = value.strip()
        if len(value) < 3:
            raise ValueError("Username must be at least 3 characters")
        if len(value) > 20:
            raise ValueError("Username must be 20 characters or fewer")
        if not re.fullmatch(r"[A-Za-z0-9_]+", value):
            raise ValueError("Username can only contain letters, numbers, and underscores")
        return value

    @field_validator("password")
    @classmethod
    def validate_password(cls, value: str) -> str:
        if len(value) < 8:
            raise ValueError("Password must be at least 8 characters")
        if not re.search(r"[A-Za-z]", value) or not re.search(r"[0-9]", value):
            raise ValueError("Password must include at least one letter and one number")
        return value

    @field_validator("gender")
    @classmethod
    def validate_gender(cls, value: str) -> str:
        if value not in VALID_GENDERS:
            raise ValueError(f"Gender must be one of: {', '.join(sorted(VALID_GENDERS))}")
        return value

    @field_validator("location")
    @classmethod
    def validate_location(cls, value: str) -> str:
        if value not in VALID_STATE_CODES:
            raise ValueError("Location must be a valid two-letter US state code")
        return value

    @field_validator("genre_preferences")
    @classmethod
    def validate_genre_preferences(cls, value: list[GenrePreferenceIn]) -> list[GenrePreferenceIn]:
        if not any(item.preference != 0 for item in value):
            raise ValueError("Pick at least one genre (like or dislike)")
        return value


class UserOut(BaseModel):
    # from_attributes=True lets this read fields off a SQLAlchemy User
    # instance instead of a dict.
    model_config = ConfigDict(from_attributes=True)

    id: int
    username: str
    age: int
    gender: str
    location: str
    # passhash is deliberately not listed - fields not declared here are
    # dropped from the response, which is what keeps it out of the API reply.


class GenreOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str


class UserLogin(BaseModel):
    username: str = Field(min_length=1)
    password: str = Field(min_length=1)

# Token is needed for the OAuth2PasswordBearer dependency in main.py, which expects a response with an access_token and token_type. The token_type is always "bearer" for this application.
class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"


class WatchProvider(BaseModel):
    provider_name: str
    logo_url: str


class MediaCard(BaseModel):
    # One shape for both movies and tv_shows, built by hand in main.py
    # (_build_card) since the two source tables have different column
    # names (title/name, release_date/first_air_date).
    id: int
    media_type: str  # "movie" | "tv"
    title: str
    overview: str | None = None
    vote_average: float | None = None
    poster_url: str | None = None
    trailer_url: str | None = None
    genres: list[str] = []
    watch_providers: list[WatchProvider] = []
    watch_link: str | None = None
