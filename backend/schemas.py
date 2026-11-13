# Pydantic request/response shapes for the API.
#
# Kept separate from models.py: models.py describes the database tables,
# this describes the API contract, and the two intentionally differ for
# User - the API takes a plaintext "password" and never returns "passhash".
#
# Validators here mirror the client-side checks in
# frontend/src/profile/profileFields.js. The frontend checks are for UX;
# these are the actual enforcement, since these endpoints can be called
# directly (curl, Postman) bypassing the forms.
import re
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator

# Matches the <select> options in profileFields.js. gender/location have no
# CHECK constraint at the DB level (see models.py), so this is what
# actually stops bad values from reaching the database.
# "NB" is non-binary and "N" is prefer not to say (every seeded user in
# UsersV2.db has "N").
VALID_GENDERS = {"female", "male", "NB", "N"}

VALID_STATE_CODES = {
    "AL", "AK", "AZ", "AR", "CA", "CO", "CT", "DE", "DC", "FL", "GA", "HI",
    "ID", "IL", "IN", "IA", "KS", "KY", "LA", "ME", "MD", "MA", "MI", "MN",
    "MS", "MO", "MT", "NE", "NV", "NH", "NJ", "NM", "NY", "NC", "ND", "OH",
    "OK", "OR", "PA", "RI", "SC", "SD", "TN", "TX", "UT", "VT", "VA", "WA",
    "WV", "WI", "WY",
}

# The two kinds of media - movies and tv_shows in mediaV2.db.
MediaType = Literal["movie", "tv"]


class GenrePreferenceIn(BaseModel):
    genre_id: int
    # Matches the real data in user_preference_genre: -1 (dislike),
    # 0 (not selected), or 1 (like).
    preference: Literal[-1, 0, 1]


class GenrePreferenceOut(BaseModel):
    # Built by hand in routers/users.py rather than from_attributes'd off a
    # UserPreferenceGenre row, so the genre name can be included without
    # a separate GET /genres lookup on the frontend.
    genre_id: int
    name: str
    preference: Literal[-1, 0, 1]


# Shared by UserCreate (sign-up) and PasswordChange (account page), so the
# two can't end up with different password rules.
def _check_password(value: str) -> str:
    if len(value) < 8:
        raise ValueError("Password must be at least 8 characters")
    if not re.search(r"[A-Za-z]", value) or not re.search(r"[0-9]", value):
        raise ValueError("Password must include at least one letter and one number")
    return value


class UserProfileUpdate(BaseModel):
    """The editable profile fields. Used as-is for PUT /me, and as the base
    of UserCreate so sign-up and editing share the same validation."""
    username: str
    # 13 matches the youngest age already in UsersV2.db.
    age: int = Field(ge=13, le=120)
    gender: str
    location: str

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


class UserCreate(UserProfileUpdate):
    password: str
    # At least one genre must be liked or disliked at sign-up - checked in
    # validate_genre_preferences, since a list of only 0s doesn't count.
    genre_preferences: list[GenrePreferenceIn]

    @field_validator("password")
    @classmethod
    def validate_password(cls, value: str) -> str:
        return _check_password(value)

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


class PasswordChange(BaseModel):
    # current_password is only checked against the stored hash (in
    # routers/users.py), not against the password rules - older accounts
    # may predate them.
    current_password: str = Field(min_length=1)
    new_password: str

    @field_validator("new_password")
    @classmethod
    def validate_new_password(cls, value: str) -> str:
        return _check_password(value)


class Token(BaseModel):
    # POST /login's response. The frontend sends access_token back as an
    # "Authorization: Bearer ..." header (see auth.py).
    access_token: str
    token_type: str = "bearer"


class WatchProvider(BaseModel):
    provider_name: str
    logo_url: str
    # Where the badge links: this provider's own search results for the
    # title, or TMDB's watch page for providers we have no search URL for
    # (see PROVIDER_SEARCH_URLS in tmdb.py). None if neither is available,
    # which renders the logo without a link.
    url: str | None = None


class MediaCard(BaseModel):
    # One shape for both movies and tv_shows, built by hand in tmdb.py
    # (build_card) since the two source tables have different column
    # names (title/name, release_date/first_air_date).
    id: int
    media_type: MediaType
    title: str
    overview: str | None = None
    vote_average: float | None = None
    poster_url: str | None = None
    trailer_url: str | None = None
    genres: list[str] = []
    watch_providers: list[WatchProvider] = []
    watch_link: str | None = None


class RatingIn(BaseModel):
    """The body of PUT /me/ratings/{media_type}/{tmdb_id} - just the stars.

    1-10 integers only, matching both the star widget and every rating
    already in ratings_small (the imported 1-5 ratings were doubled onto
    this scale on 2026-11-13). Field(ge=1, le=10) is what turns a 0, an 11,
    or a 7.5 into a 422 instead of a bad row in the database.
    """
    rating: int = Field(ge=1, le=10)


class RatingOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    tmdb_id: int
    media_type: MediaType
    rating: int


class SearchSuggestion(BaseModel):
    # One row in the search bar's autocomplete dropdown - just the text,
    # not a full MediaCard, so suggestions stay light while typing.
    name: str
    # Set for title suggestions; None for genre suggestions, since a genre
    # isn't one or the other.
    media_type: MediaType | None = None
