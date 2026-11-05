import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { apiFetch } from '../api'
import { useAuth } from '../auth/useAuth'
import StarRating from './StarRating'

// Full-screen detail overlay for one movie or show - used by Home and the
// Search page. Clicking the dark backdrop or the ✕, or pressing Escape,
// calls onClose.
function MediaDetails({ media, onClose }) {
  const { token } = useAuth()

  // The rating endpoints are keyed by both, since TMDB numbers movies and
  // shows separately - id 105 is a different title in each.
  const ratingPath = `/me/ratings/${media.media_type}/${media.id}`

  // The logged-in user's own rating of this title - separate from
  // media.vote_average, which is everyone's TMDB average.
  //
  // Tagged with the path it belongs to, the same way Search.jsx tags its
  // results. When the overlay switches to a different title, `key` no
  // longer matches and the derived values below fall back to "loading"
  // instead of briefly showing the previous title's stars.
  const [saved, setSaved] = useState({ key: null, status: 'ready', value: null, error: '' })
  const isCurrent = saved.key === ratingPath

  // Derived, not stored: a logged-out visitor has nothing to fetch and
  // nothing to show, so there's no state to set for that case.
  // 'loading' | 'ready' | 'error'
  const ratingStatus = !token ? 'ready' : isCurrent ? saved.status : 'loading'
  const myRating = token && isCurrent ? saved.value : null
  const ratingError = isCurrent ? saved.error : ''

  useEffect(() => {
    const closeOnEscape = (event) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', closeOnEscape)
    return () => window.removeEventListener('keydown', closeOnEscape)
  }, [onClose])

  // Load this user's saved rating when the overlay opens. Nothing to fetch
  // when logged out - the endpoint would just 401.
  useEffect(() => {
    if (!token) return

    const controller = new AbortController()
    const key = ratingPath

    apiFetch(key, { token, signal: controller.signal })
      // The endpoint answers null for an unrated title, so there's no
      // "not found" case to handle separately here.
      .then((row) => setSaved({ key, status: 'ready', value: row ? row.rating : null, error: '' }))
      .catch((error) => {
        if (error.name !== 'AbortError') {
          setSaved({ key, status: 'error', value: null, error: '' })
        }
      })

    return () => controller.abort()
  }, [ratingPath, token])

  // Shared by rating and clearing, which differ only in the request and
  // the value to show. Both update the stars immediately and put the old
  // value back if the request fails, so the widget never shows a rating
  // the database didn't actually accept.
  const writeRating = async (stars, request) => {
    const key = ratingPath
    const previous = myRating
    setSaved({ key, status: 'ready', value: stars, error: '' })
    try {
      await apiFetch(key, { token, ...request })
    } catch (error) {
      setSaved({ key, status: 'ready', value: previous, error: error.message })
    }
  }

  const saveRating = (stars) =>
    writeRating(stars, {
      method: 'PUT',
      body: { rating: stars },
      fallbackError: 'Could not save your rating',
    })

  const clearRating = () =>
    writeRating(null, {
      method: 'DELETE',
      fallbackError: 'Could not clear your rating',
    })

  return (
    <div className="media-details-backdrop" onClick={onClose}>
      <div className="media-details" onClick={(event) => event.stopPropagation()}>
        <button type="button" className="media-details-close" onClick={onClose} aria-label="Close">
          ✕
        </button>

        {media.poster_url && (
          <img className="media-details-poster" src={media.poster_url} alt={media.title} />
        )}

        <h2>{media.title}</h2>

        {media.vote_average != null && (
          <p className="media-details-rating">★ {media.vote_average.toFixed(1)}</p>
        )}

        {media.genres.length > 0 && (
          <p className="media-details-genres">{media.genres.join(', ')}</p>
        )}

        {/* Your own rating. Labelled separately from the ★ above so the
            two numbers don't read as one. */}
        <div className="my-rating">
          <p className="my-rating-label">
            {token ? 'Your rating' : 'Rate this'}
          </p>

          {ratingStatus === 'error' ? (
            <p className="my-rating-message">Couldn't load your rating.</p>
          ) : (
            <>
              {/* Shown greyed out and inert when logged out, so the feature
                  is visible before anyone has an account. The backend
                  rejects anonymous writes regardless. */}
              <StarRating
                value={myRating}
                onRate={saveRating}
                onClear={clearRating}
                disabled={!token || ratingStatus === 'loading'}
              />

              {!token && (
                <p className="my-rating-message">
                  <Link to="/login">Log in</Link> to rate this.
                </p>
              )}

              {token && ratingStatus === 'ready' && myRating != null && (
                <p className="my-rating-message">
                  Click the same star again to clear it.
                </p>
              )}

              {ratingError && <p className="my-rating-error">{ratingError}</p>}
            </>
          )}
        </div>

        <p className="media-details-overview">
          {media.overview || 'No description available.'}
        </p>

        {/* Each badge goes to that provider's own search results for this
            title (provider.url, built in tmdb.py). Providers we have no
            search URL for fall back to TMDB's watch page, which lists the
            title across every service. */}
        {media.watch_providers.length > 0 && (
          <div className="watch-providers">
            <p className="watch-providers-label">Watch on:</p>
            <div className="watch-providers-logos">
              {media.watch_providers.map((provider) =>
                // url is null only if a provider had no search URL *and*
                // TMDB sent no watch link - then show the logo unlinked
                // rather than a link that goes nowhere.
                provider.url ? (
                  <a
                    key={provider.provider_name}
                    href={provider.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    title={`Search ${provider.provider_name} for ${media.title}`}
                  >
                    <img src={provider.logo_url} alt={provider.provider_name} />
                  </a>
                ) : (
                  <img
                    key={provider.provider_name}
                    src={provider.logo_url}
                    alt={provider.provider_name}
                    title={provider.provider_name}
                  />
                ),
              )}
            </div>

            {/* Kept deliberately: TMDB licenses this availability data from
                JustWatch on the condition that it's attributed back to
                their page, and it's also the most useful catch-all link -
                every provider for this title, with working deep links. */}
            {media.watch_link && (
              <a
                className="watch-providers-tmdb"
                href={media.watch_link}
                target="_blank"
                rel="noopener noreferrer"
              >
                See all options on TMDB ↗
              </a>
            )}
          </div>
        )}

        {media.trailer_url && (
          <a href={media.trailer_url} target="_blank" rel="noopener noreferrer">
            Watch trailer ↗
          </a>
        )}
      </div>
    </div>
  )
}

export default MediaDetails
