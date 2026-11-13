# Turns a raw movies/tv_shows row into the MediaCard shape the frontend
# uses (see schemas.MediaCard). Everything that knows TMDB's formats -
# image URLs, the videos JSON, the watch_providers JSON - lives here.
import json
from urllib.parse import quote

TMDB_IMAGE_BASE_URL = "https://image.tmdb.org/t/p"
WATCH_COUNTRY = "US"  # every location in UsersV2.db is a US state

# Where a provider badge sends you: that provider's own search page with the
# title as the query, since TMDB's data (licensed from JustWatch) carries no
# per-provider links. Keyed by TMDB provider_id because one service appears
# under several names ("Netflix" / "Netflix Standard with Ads").
_AMAZON_SEARCH = "https://www.amazon.com/s?k={query}&i=instant-video"
_APPLE_SEARCH = "https://tv.apple.com/us/search?term={query}"
_ROKU_SEARCH = "https://therokuchannel.roku.com/search/{query}"

# Written as url -> ids so a service's variants stay together, then inverted
# into PROVIDER_SEARCH_URLS below. Checked 2026-11-05: Amazon, Hulu, Crunchyroll,
# HBO Max, Disney+ and Peacock block scripted requests, so re-verify those in a
# browser if they break.
_SEARCH_URL_PROVIDER_IDS: dict[str, tuple[int, ...]] = {
    _AMAZON_SEARCH: (10, 9, 2100, 613),  # Video, Prime, w/ Ads, Free w/ Ads
    _APPLE_SEARCH: (2, 350),  # TV Store, TV+
    _ROKU_SEARCH: (207,),
    "https://athome.fandango.com/content/browse/search?q={query}": (7, 332),
    "https://play.google.com/store/search?q={query}&c=movies": (3,),
    "https://www.youtube.com/results?search_query={query}": (192, 235),
    "https://watch.plex.tv/search?q={query}": (538, 2077),
    "https://tubitv.com/search/{query}": (73,),
    "https://www.netflix.com/search?q={query}": (8, 1796),
    "https://www.hulu.com/search?q={query}": (15,),
    "https://www.disneyplus.com/search?q={query}": (337,),
    "https://www.hbomax.com/search?q={query}": (1899,),
    "https://www.paramountplus.com/search/?q={query}": (2303, 2616, 531),
    "https://www.crunchyroll.com/search?q={query}": (283,),
    "https://www.peacocktv.com/search?q={query}": (386, 387),
    "https://pluto.tv/us/search/?query={query}": (300,),
}

PROVIDER_SEARCH_URLS: dict[int, str] = {
    provider_id: url
    for url, provider_ids in _SEARCH_URL_PROVIDER_IDS.items()
    for provider_id in provider_ids
}

# Channel add-ons like "AMC+ Amazon Channel" are watched inside the host
# platform, so a name containing one of these suffixes gets the host's search
# URL. Only consulted when the provider_id isn't in PROVIDER_SEARCH_URLS -
# an explicit id always wins.
_CHANNEL_HOST_RULES: tuple[tuple[str, str], ...] = (
    ("amazon channel", _AMAZON_SEARCH),
    ("apple tv channel", _APPLE_SEARCH),
    ("roku premium channel", _ROKU_SEARCH),
)


def build_card(row, media_type: str) -> dict:
    """`row` comes from db.execute(...).mappings(), not the ORM, so JSON
    columns are still raw text here and need json.loads() by hand."""
    genre_objects = json.loads(row["genres"]) if row["genres"] else []
    # The title is needed to build the provider search URLs.
    watch_providers, watch_link = _extract_watch_info(row["watch_providers"], row["title"])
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


def _channel_host_url(provider_name: str) -> str | None:
    """The search URL of the platform a channel add-on is watched through,
    or None if the name isn't one of those."""
    lowered = provider_name.lower()
    for suffix, url in _CHANNEL_HOST_RULES:
        if suffix in lowered:
            return url
    return None


def _provider_url(
    provider_id: int, provider_name: str, title: str | None, watch_link: str | None
) -> str | None:
    """This provider's search results for `title` when we have a URL for it,
    else TMDB's watch link. None if we have neither, which renders the badge
    as a plain logo instead of a link."""
    template = PROVIDER_SEARCH_URLS.get(provider_id) or _channel_host_url(provider_name)
    if template is None or not title:
        return watch_link
    # safe="" so a title's own /, ?, & and # are escaped rather than
    # read as URL syntax - "9/11" or "Fast & Furious" would otherwise
    # break the link. %20 for spaces works in both a path segment and a
    # query string, so one encoding covers both URL shapes above.
    return template.format(query=quote(title, safe=""))


def _extract_watch_info(
    watch_providers_json: str | None, title: str | None = None
) -> tuple[list[dict], str | None]:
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

    watch_providers = [
        {
            "provider_name": provider["provider_name"],
            "logo_url": f"{TMDB_IMAGE_BASE_URL}/w92{provider['logo_path']}",
            "url": _provider_url(
                provider["provider_id"], provider["provider_name"], title, watch_link
            ),
        }
        for provider in providers
    ]
    return watch_providers, watch_link
