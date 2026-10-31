import { useEffect } from 'react'

// Full-screen detail overlay for one movie or show - used by Home and the
// Search page. Clicking the dark backdrop or the ✕, or pressing Escape,
// calls onClose.
function MediaDetails({ media, onClose }) {
  useEffect(() => {
    const closeOnEscape = (event) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', closeOnEscape)
    return () => window.removeEventListener('keydown', closeOnEscape)
  }, [onClose])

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

        <p className="media-details-overview">
          {media.overview || 'No description available.'}
        </p>

        {/* Every badge links to the same watch_link - TMDB gives one
            combined page per title, not a deep link per provider. */}
        {media.watch_providers.length > 0 && media.watch_link && (
          <div className="watch-providers">
            <p className="watch-providers-label">Watch on:</p>
            <div className="watch-providers-logos">
              {media.watch_providers.map((provider) => (
                <a
                  key={provider.provider_name}
                  href={media.watch_link}
                  target="_blank"
                  rel="noopener noreferrer"
                  title={provider.provider_name}
                >
                  <img src={provider.logo_url} alt={provider.provider_name} />
                </a>
              ))}
            </div>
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
