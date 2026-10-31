// One poster card for a movie or show - used by the Home carousel and the
// Search results grid. `media` is a card from /recommendations or /search.
// A <button> (not a <div>) so it can be reached and opened by keyboard too.
function MediaCard({ media, onClick }) {
  return (
    <button type="button" className="media-card" onClick={onClick} title="Click for details">
      {media.poster_url ? (
        <img className="media-card-poster" src={media.poster_url} alt={media.title} />
      ) : (
        <span className="media-card-placeholder" />
      )}
      <span className="media-card-title">{media.title}</span>
      <span className="media-card-rating">
        {media.vote_average != null ? `★ ${media.vote_average.toFixed(1)}` : ''}
      </span>
    </button>
  )
}

export default MediaCard
