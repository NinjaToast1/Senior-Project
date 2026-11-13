# Offline check of recommender.py against ratings_small. Run from backend/:
#     python evaluate_recommender.py
#
# Holds out 20% of each user's ratings, trains on the rest, and reports:
#   RMSE         - how far predicted ratings are from the held-out ones
#                  (in stars, lower is better)
#   precision@10 - of the 10 held-out movies the model ranks highest for a
#                  user, the fraction they actually rated 8 or more (higher is
#                  better; users with fewer than 10 held-out ratings skipped)
# for a grid of RIDGE_ALPHA / PREFERENCE_WEIGHT values, plus baselines.
import random
from collections import defaultdict

import numpy as np

import recommender
from database import MediaSessionLocal, UsersSessionLocal
from models import Genre, UserPreferenceGenre

TEST_FRACTION = 0.2
TOP_K = 10
LIKED = 8  # a held-out rating >= this counts as a hit for precision@k (4 of 5 on the old scale)


def split_ratings(all_ratings, seed=0):
    by_user = defaultdict(list)
    for user_id, media_type, media_id, rating in all_ratings:
        by_user[user_id].append((media_type, media_id, rating))
    rng = random.Random(seed)
    splits = {}
    for user_id, rows in by_user.items():
        rng.shuffle(rows)
        cut = int(len(rows) * (1 - TEST_FRACTION))
        splits[user_id] = (rows[:cut], rows[cut:])
    return splits


def score(splits, predict):
    """predict(user_id, train) -> function(keys) -> predicted ratings, where
    keys are (media_type, media_id) pairs."""
    squared_errors, precisions = [], []
    for user_id, (train, test) in splits.items():
        keys = [(media_type, media_id) for media_type, media_id, _ in test]
        actual = np.array([rating for _, _, rating in test], dtype=float)
        predicted = np.clip(predict(user_id, train)(keys), 1, 10)
        squared_errors.extend((predicted - actual) ** 2)
        if len(test) >= TOP_K:
            top = np.argsort(-predicted, kind="stable")[:TOP_K]
            precisions.append(np.mean(actual[top] >= LIKED))
    return np.sqrt(np.mean(squared_errors)), np.mean(precisions)


def main():
    with MediaSessionLocal() as media_db, UsersSessionLocal() as users_db:
        all_ratings = users_db.execute(
            recommender.text("SELECT userId, media_type, tmdbId, rating FROM ratings_small")
        ).all()
        catalog = recommender.build_catalog(media_db, {(row.media_type, row.tmdbId) for row in all_ratings})
        all_ratings = [row for row in all_ratings if (row.media_type, row.tmdbId) in catalog.row_of]
        preferences = defaultdict(dict)
        for user_id, name, preference in (
            users_db.query(UserPreferenceGenre.user_id, Genre.name, UserPreferenceGenre.preference).join(Genre)
        ):
            preferences[user_id][name] = preference

    splits = split_ratings(all_ratings)
    train_rows = [(user_id, *row) for user_id, (train, _) in splits.items() for row in train]
    population = recommender.fit_population_model(catalog, train_rows)
    rows_for = lambda keys: [catalog.row_of[key] for key in keys]
    vote_column = catalog.features[:, len(catalog.genre_names)]

    def baseline_user_mean(user_id, train):
        mean = np.mean([rating for _, _, rating in train])
        # Every item ties, so precision@k is just the user's hit rate.
        return lambda keys: np.full(len(keys), mean)

    def baseline_vote_average(user_id, train):
        # Ranks by TMDB score only. Not a rating prediction, so ignore its RMSE.
        # 5.5 is the midpoint of the 1-10 scale.
        return lambda keys: 5.5 + vote_column[rows_for(keys)]

    def model(user_id, train):
        predictions = recommender.predict_ratings(catalog, population, train, preferences[user_id])
        return lambda keys: predictions[rows_for(keys)]

    def cold_start(user_id, train):
        # A new user: saved genre preferences, no ratings at all.
        predictions = recommender.predict_ratings(catalog, population, [], preferences[user_id])
        return lambda keys: predictions[rows_for(keys)]

    print(f"{len(splits)} users, {len(all_ratings)} ratings\n")
    print(f"{'':40s}  {'RMSE':>6s}  {'precision@' + str(TOP_K):>12s}")
    report = lambda name, fn: print(f"{name:40s}  {'%.4f' % fn[0]:>6s}  {'%.4f' % fn[1]:>12s}")
    report("baseline: user's mean rating", score(splits, baseline_user_mean))
    report("baseline: rank by vote_average", score(splits, baseline_vote_average))

    for preference_weight in (0.0, 0.6, 1.2):
        recommender.PREFERENCE_WEIGHT = preference_weight
        report(f"cold start, pref_weight={preference_weight}", score(splits, cold_start))
    for alpha in (5.0, 20.0, 50.0):
        for preference_weight in (0.0, 0.6, 1.2):
            recommender.RIDGE_ALPHA, recommender.PREFERENCE_WEIGHT = alpha, preference_weight
            report(f"ridge alpha={alpha}, pref_weight={preference_weight}", score(splits, model))


if __name__ == "__main__":
    main()
