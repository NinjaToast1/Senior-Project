# Turns a raw movies/tv_shows row into the MediaCard shape the frontend
# uses (see schemas.MediaCard). Everything that knows TMDB's formats -
# image URLs, the videos JSON, the watch_providers JSON - lives here.
import json

TMDB_IMAGE_BASE_URL = "https://image.tmdb.org/t/p"
WATCH_COUNTRY = "US"  # every location in UsersV2.db is a US state


def build_card(row, media_type: str) -> dict:
    """`row` comes from db.execute(...).mappings(), not the ORM, so JSON
    columns are still raw text here and need json.loads() by hand."""
    genre_objects = json.loads(row["genres"]) if row["genres"] else []
    watch_providers, watch_link = _extract_watch_info(row["watch_providers"])
    return {
        "id": row["id"],
        "media_type": media_type,
        "title": row["title"],
        "overview": row["overview"],
        "vote_average": row["vote_average"],
        "poster_url": f"{TMDB_IMAGE_BASE_URL}/w500{row['poster_path']}" if row["poster_path"] else None,
        "trailer_url": _first_youtube_trailer(row["videos"]),
        "genres": [g["name"] for g in genre_objects if "name" in g],
        "watch_providers": watch_providers,
        "watch_link": watch_link,
    }


def _first_youtube_trailer(videos_json: str | None) -> str | None:
    """Full YouTube URL of the first trailer in the videos JSON, or None."""
    if not videos_json:
        return None
    for video in json.loads(videos_json).get("results", []):
        if video.get("site") == "YouTube" and video.get("type") == "Trailer":
            return f"https://www.youtube.com/watch?v={video['key']}"
    return None


def _extract_watch_info(watch_providers_json: str | None) -> tuple[list[dict], str | None]:
    """The providers for WATCH_COUNTRY plus TMDB's watch link for it, or
    ([], None) when there's nothing for that country."""
    if not watch_providers_json:
        return [], None

    country_data = json.loads(watch_providers_json).get("results", {}).get(WATCH_COUNTRY)
    if not country_data:
        return [], None

    # TMDB gives one attribution link per title/country, not a deep link
    # per provider - every provider badge points at this same link.
    watch_link = country_data.get("link")

    # A provider can appear in multiple categories (e.g. both "buy" and
    # "rent") - dedupe by provider_id, keep TMDB's display_priority order.
    seen_ids = set()
    providers = []
    for category in ("flatrate", "free", "ads", "rent", "buy"):
        for provider in country_data.get(category, []):
            if provider["provider_id"] in seen_ids:
                continue
            seen_ids.add(provider["provider_id"])
            providers.append(provider)
    providers.sort(key=lambda p: p.get("display_priority", 999))

    # TODO: badges all go to TMDB's page (watch_link above) - send people
    # to each provider's own site instead.
    watch_providers = [
        {
            "provider_name": provider["provider_name"],
            "logo_url": f"{TMDB_IMAGE_BASE_URL}/w92{provider['logo_path']}",
        }
        for provider in providers
    ]
    return watch_providers, watch_link
