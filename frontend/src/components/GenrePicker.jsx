import { useEffect, useState } from 'react'

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL

// Controlled tag picker used by Account.jsx and Preferences.jsx.
// `value` is a { [genreId]: 1 | -1 } map owned by the parent; `onChange`
// is called with the next map whenever a chip is clicked.
function GenrePicker({ value, onChange, error }) {
  const [genreOptions, setGenreOptions] = useState([])

  useEffect(() => {
    fetch(`${API_BASE_URL}/genres`)
      .then((response) => response.json())
      .then(setGenreOptions)
      .catch(() => setGenreOptions([]))
  }, [])

  // Cycles a genre through three states: neutral -> like (1) -> dislike (-1) -> neutral.
  const cycleGenre = (genreId) => {
    const current = value[genreId]
    const next = { ...value }

    if (current === undefined) {
      next[genreId] = 1
    } else if (current === 1) {
      next[genreId] = -1
    } else {
      delete next[genreId]
    }

    onChange(next)
  }

  return (
    <div className={`field ${error ? 'has-error' : ''}`}>
      <label>Genres</label>
      <p style={{ fontSize: '13px', margin: '0 0 8px', color: 'var(--text)' }}>
        Tap once to like, twice to dislike, a third time to clear.
      </p>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
        {genreOptions.map((genre) => {
          const preference = value[genre.id]
          const stateClass = preference === 1 ? 'liked' : preference === -1 ? 'disliked' : ''
          return (
            <button
              key={genre.id}
              type="button"
              onClick={() => cycleGenre(genre.id)}
              className={`genre-chip ${stateClass}`}
            >
              {preference === 1 && '+ '}
              {preference === -1 && '− '}
              {genre.name}
            </button>
          )
        })}
      </div>
      {error && <p className="field-error">{error}</p>}
    </div>
  )
}

export default GenrePicker
