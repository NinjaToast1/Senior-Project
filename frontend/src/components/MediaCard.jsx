// One poster card for a movie or show - used by the Home carousel and the
// Search results grid. `media` is a card from /recommendations or /search.
const CARD_WIDTH = 200

function MediaCard({ media, onClick }) {
  return (
    <div
      style={{
        // flex for the Home carousel's flex row, width for the Search
        // page's grid - each layout ignores the other one's property.
        flex: `0 0 ${CARD_WIDTH}px`,
        width: `${CARD_WIDTH}px`,
        height: '250px',
        backgroundColor: '#fcf8e9',
        border: '3px solid #706f7085',
        borderRadius: '8px',
        cursor: 'pointer',
        padding: '10px',
        color: '#000000',
        textAlign: 'center',
        boxSizing: 'border-box',
        display: 'flex',
        flexDirection: 'column',
        gap: '6px',
      }}
      onClick={onClick}
      title="Click for details"
    >
      {media.poster_url ? (
        <img
          src={media.poster_url}
          alt={media.title}
          style={{
            width: '100%',
            height: '160px',
            objectFit: 'cover',
            borderRadius: '6px',
          }}
        />
      ) : (
        <div
          style={{
            width: '100%',
            height: '160px',
            borderRadius: '6px',
            backgroundColor: '#ffffff',
          }}
        />
      )}
      <div
        style={{
          fontSize: '14px',
          fontWeight: 'bold',
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          whiteSpace: 'nowrap',
        }}
      >
        {media.title}
      </div>
      <div style={{ fontSize: '12px' }}>
        {media.vote_average != null ? `★ ${media.vote_average.toFixed(1)}` : ''}
      </div>
    </div>
  )
}

export default MediaCard
