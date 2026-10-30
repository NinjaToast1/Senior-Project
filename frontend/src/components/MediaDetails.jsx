// Full-screen detail overlay for one movie or show - used by Home and the
// Search page. Clicking the dark backdrop or the ✕ calls onClose.
function MediaDetails({ media, onClose }) {
  return (
    <div
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        width: '100vw',
        height: '100vh',
        backgroundColor: 'rgba(0, 0, 0, 0.7)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 1000,
      }}
      onClick={onClose}
    >
      <div
        style={{
          position: 'relative',
          width: 'min(600px, 90vw)',
          maxHeight: '85vh',
          overflowY: 'auto',
          backgroundColor: '#fcf8e9',
          color: '#000000',
          border: '3px solid #000000',
          borderRadius: '12px',
          padding: '24px',
          boxSizing: 'border-box',
        }}
        onClick={(event) => event.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          style={{
            position: 'absolute',
            top: '12px',
            right: '12px',
            width: '32px',
            height: '32px',
            borderRadius: '50%',
            border: 'none',
            backgroundColor: '#040005',
            color: '#ffffff',
            fontSize: '18px',
            lineHeight: 1,
            cursor: 'pointer',
          }}
        >
          ✕
        </button>

        {media.poster_url && (
          <img
            src={media.poster_url}
            alt={media.title}
            style={{
              display: 'block',
              margin: '0 auto 16px',
              maxHeight: '320px',
              borderRadius: '8px',
            }}
          />
        )}

        <h2 style={{ margin: '0 0 8px', color: '#000000' }}>{media.title}</h2>

        {media.vote_average != null && (
          <p style={{ margin: '0 0 8px' }}>★ {media.vote_average.toFixed(1)}</p>
        )}

        {media.genres.length > 0 && (
          <p style={{ margin: '0 0 12px', fontStyle: 'italic' }}>
            {media.genres.join(', ')}
          </p>
        )}

        <p style={{ margin: '0 0 16px' }}>
          {media.overview || 'No description available.'}
        </p>

        {/* Every badge links to the same watch_link - TMDB gives one
            combined page per title, not a deep link per provider. */}
        {media.watch_providers.length > 0 && media.watch_link && (
          <div style={{ marginBottom: '16px' }}>
            <p style={{ margin: '0 0 8px', fontWeight: 'bold' }}>Watch on:</p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
              {media.watch_providers.map((provider) => (
                <a
                  key={provider.provider_name}
                  href={media.watch_link}
                  target="_blank"
                  rel="noopener noreferrer"
                  title={provider.provider_name}
                >
                  <img
                    src={provider.logo_url}
                    alt={provider.provider_name}
                    style={{ width: '40px', height: '40px', borderRadius: '8px' }}
                  />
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
