import { useEffect, useState } from 'react'
import { apiFetch } from '../api'

// Controlled tag picker used by Signup.jsx and Account.jsx.
// `value` is a { [genreId]: 1 | -1 } map owned by the parent; `onChange`
// is called with the next map whenever a chip is clicked.
function GenrePicker({ value, onChange, error }) {
  const [genreOptions, setGenreOptions] = useState([])
  // Without the genre list there's nothing to pick - and sign-up requires
  // a pick - so say why instead of just showing no chips.
  const [loadFailed, setLoadFailed] = useState(false)

  useEffect(() => {
    apiFetch('/genres')
      .then(setGenreOptions)
      .catch(() => setLoadFailed(true))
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
      <p className="genre-hint">Tap once to like, twice to dislike, a third time to clear.</p>
      {loadFailed && (
        <p className="field-error">Couldn't load the genre list. Is the backend running?</p>
      )}
      <div className="genre-chips">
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
