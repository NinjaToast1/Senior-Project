# Content-based recommendations: one ridge regression model per user that
# predicts the user's 1-10 rating for any movie or show from its content
# features - which genres it has, its TMDB score, and its release year.
#
# Ratings come from UsersV2.db's ratings_small table. Each row's
# media_type says whether tmdbId is a movies.id or a tv_shows.id - TMDB
# numbers the two independently, so the same id can be a different title
# in each table, and ratings are always keyed by (media_type, id). The
# imported rows are nearly all movies; TV shows share the movie genre
# names, so the same model scores both. The TV-only genres (Kids,
# Reality, Soap, Talk, News) only get a learned weight from TV ratings.
#
# Instead of shrinking weights toward zero, each user's ridge model shrinks
# toward a "prior": the average user's weights (fit once on everyone's
# ratings) plus a nudge for each genre the user liked or disliked. So a
# user with few ratings gets mostly the prior, one with many gets mostly
# their own fit, and a user with no ratings gets the prior alone.
import json
from dataclasses import dataclass

import numpy as np
from scipy.stats import rankdata
from sklearn.linear_model import Ridge
from sklearn.preprocessing import MultiLabelBinarizer, StandardScaler
from sqlalchemy import text
from sqlalchemy.orm import Session

from schemas import MediaType

# How strongly a user's own weights are pulled toward the prior. Higher
# means the user needs more ratings before their own taste shows through.
# Picked with evaluate_recommender.py.
RIDGE_ALPHA = 50.0

# Stars added to the prior's prediction for each liked genre an item has
# (and taken off for each disliked one). The grid search picked 0.3 when
# ratings were 1-5; doubling it along with the ratings keeps the nudge the
# same size relative to everything else, so recommendations rank exactly
# as before. RIDGE_ALPHA didn't need to change: ridge's error and penalty
# are both squared terms, so doubling the ratings just doubles the fitted
# weights and leaves the ranking alone.
PREFERENCE_WEIGHT = 0.6

# media_type -> (table, release date column)
_DATE_COLUMNS: dict[MediaType, tuple[str, str]] = {
    "movie": ("movies", "release_date"),
    "tv": ("tv_shows", "first_air_date"),
}


@dataclass
class Catalog:
    """Every movie and show in mediaV2.db as one feature matrix. Row i of
    `features` is the item keys[i]; columns are one 0/1 column per genre
    (in `genre_names` order) followed by scaled vote_average and year."""
    keys: list[tuple[MediaType, int]]
    row_of: dict[tuple[MediaType, int], int]
    genre_names: list[str]
    genre_column: dict[str, int]
    features: np.ndarray


def build_catalog(media_db: Session, rated_keys: set[tuple[MediaType, int]]) -> Catalog:
    """`rated_keys` are the (media_type, id) items that appear in the training
    ratings - numeric features are clipped to the range those cover (see below)."""
    keys, genre_lists, numeric = [], [], []
    for media_type, (table, date_column) in _DATE_COLUMNS.items():
        rows = media_db.execute(text(f"SELECT id, genres, vote_average, vote_count, {date_column} AS date FROM {table}")).all()
        # TMDB score as a percentile within its own table (0 = lowest, 1 = highest) rather than the raw 0-10 number: 
        # TV scores run higher than movie scores overall, so raw numbers would boost every show.
        scores = np.array([row.vote_average if row.vote_average is not None else np.nan for row in rows], dtype=float)
        scores = np.where(np.isnan(scores), np.nanmedian(scores), scores)
        counts = np.array([row.vote_count or 0 for row in rows], dtype=float)
        m = max(np.quantile(counts, 0.8), 1.0)
        weighted = counts / (counts + m) * scores + m / (counts + m) * scores.mean()
        percentiles = rankdata(weighted) / len(weighted)
        for row, percentile in zip(rows, percentiles):
            keys.append((media_type, row.id))
            genre_lists.append([g["name"] for g in json.loads(row.genres or "[]") if "name" in g])
            year = int(row.date[:4]) if row.date and row.date[:4].isdigit() else np.nan
            numeric.append([percentile, year])

    genre_binarizer = MultiLabelBinarizer()
    genre_matrix = genre_binarizer.fit_transform(genre_lists)

    numeric = np.array(numeric, dtype=float)
    numeric = np.where(np.isnan(numeric), np.nanmedian(numeric, axis=0), numeric)

    # A linear model keeps extrapolating past the inputs it was trained on -
    # e.g. a 2026 show is newer than every rated movie. Clip each numeric
    # feature to the range the rated items cover, so nothing gets a
    # prediction from beyond the edge of the training data.
    rated_rows = [i for i, key in enumerate(keys) if key in rated_keys]
    numeric = np.clip(numeric, numeric[rated_rows].min(axis=0), numeric[rated_rows].max(axis=0))

    # Scaled to mean 0 / std 1 so ridge penalizes them on the same scale as
    # the 0/1 genre columns.
    numeric = StandardScaler().fit_transform(numeric)

    genre_names = list(genre_binarizer.classes_)
    return Catalog(
        keys=keys,
        row_of={key: i for i, key in enumerate(keys)},
        genre_names=genre_names,
        genre_column={name: i for i, name in enumerate(genre_names)},
        features=np.hstack([genre_matrix, numeric]),
    )


def fit_population_model(catalog: Catalog, ratings: list[tuple[int, MediaType, int, int]]) -> Ridge:
    """The "average user": one ridge model over every (user_id, media_type,
    media_id, rating) row. Its weights are the starting point for each
    user's model."""
    rows, targets = [], []
    for _, media_type, media_id, rating in ratings:
        row = catalog.row_of.get((media_type, media_id))
        if row is not None:
            rows.append(row)
            targets.append(rating)
    return Ridge(alpha=1.0).fit(catalog.features[rows], targets)


def _prior_weights(catalog: Catalog, population: Ridge, preferences: dict[str, int]) -> np.ndarray:
    weights = population.coef_.copy()
    for genre, preference in preferences.items():
        column = catalog.genre_column.get(genre)
        if column is not None:
            weights[column] += PREFERENCE_WEIGHT * preference
    return weights


def predict_ratings(
    catalog: Catalog,
    population: Ridge,
    ratings: list[tuple[MediaType, int, int]],
    preferences: dict[str, int],
) -> np.ndarray:
    """Predicted rating for every catalog row, for one user with these
    (media_type, media_id, rating) rows and {genre name: -1/0/1} preferences.

    Ridge's penalty is alpha * |w|^2, i.e. it pulls w toward 0. Fitting on
    y - X @ prior instead of y and adding X @ prior back afterwards moves
    that pull to "toward the prior" without changing the math otherwise."""
    prior = _prior_weights(catalog, population, preferences)
    prior_prediction = catalog.features @ prior

    known = [(catalog.row_of[(media_type, media_id)], rating) for media_type, media_id, rating in ratings
             if (media_type, media_id) in catalog.row_of]
    if not known:
        return population.intercept_ + prior_prediction

    rows = [row for row, _ in known]
    targets = np.array([rating for _, rating in known], dtype=float)
    residual_model = Ridge(alpha=RIDGE_ALPHA).fit(catalog.features[rows], targets - prior_prediction[rows])
    return prior_prediction + residual_model.predict(catalog.features)


# --- Cached model state ---------------------------------------------------------
# mediaV2.db is a fixed TMDB import, so the catalog and the population model
# are built on first use and reused until the server restarts. The app now
# writes new ratings (routers/ratings.py), and those only reach the
# population model on the next restart - but each user's own model is fit
# fresh per request, so a user's new ratings take effect immediately.
_catalog: Catalog | None = None
_population: Ridge | None = None


def _load(media_db: Session, users_db: Session) -> tuple[Catalog, Ridge]:
    global _catalog, _population
    if _catalog is None:
        all_ratings = users_db.execute(text("SELECT userId, media_type, tmdbId, rating FROM ratings_small")).all()
        catalog = build_catalog(media_db, {(media_type, media_id) for _, media_type, media_id, _ in all_ratings})
        _population = fit_population_model(catalog, all_ratings)
        _catalog = catalog
    return _catalog, _population


def recommend(
    media_db: Session,
    users_db: Session,
    user_id: int,
    preferences: dict[str, int],
    limit: int,
    media_types: list[MediaType],
) -> list[tuple[MediaType, int, float]]:
    """The user's top `limit` (media_type, id, predicted rating) items of
    `media_types`, best first. Skips anything they've already rated and
    anything with a genre they disliked."""
    catalog, population = _load(media_db, users_db)
    ratings = users_db.execute(
        text("SELECT media_type, tmdbId, rating FROM ratings_small WHERE userId = :user_id"), {"user_id": user_id}
    ).all()

    scores = predict_ratings(catalog, population, ratings, preferences)

    excluded = np.array([media_type not in media_types for media_type, _ in catalog.keys])
    for media_type, media_id, _ in ratings:
        row = catalog.row_of.get((media_type, media_id))
        if row is not None:
            excluded[row] = True
    disliked_columns = [catalog.genre_column[g] for g, p in preferences.items() if p == -1 and g in catalog.genre_column]
    if disliked_columns:
        excluded |= catalog.features[:, disliked_columns].any(axis=1)
    scores = np.where(excluded, -np.inf, scores)

    top = np.argsort(-scores)[:limit]
    return [(*catalog.keys[i], float(scores[i])) for i in top if np.isfinite(scores[i])]
