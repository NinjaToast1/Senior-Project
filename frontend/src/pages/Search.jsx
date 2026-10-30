// Search results page - /search?q=star&by=name (or by=genre). The search
// bar sends people here; this page shows every match as a card, and
// clicking one opens the same detail overlay as Home.
import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import MediaCard from '../components/MediaCard'
import MediaDetails from '../components/MediaDetails'
import SearchBar from '../components/SearchBar'

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL

const RESULT_LIMIT = 50

function Search() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()

  // The search lives in the URL (not state) so refresh, the back button,
  // and shared links all show the same results.
  const query = (searchParams.get('q') || '').trim()
  // Anything other than "genre" - including a missing or hand-edited
  // value - falls back to a name search.
  const by = searchParams.get('by') === 'genre' ? 'genre' : 'name'
  const searchKey = `${by}:${query}`

  // Results are tagged with the search they belong to. When the URL moves
  // to a new search, the old results no longer match searchKey, so the
  // page shows "Searching..." instead of the previous search's cards.
  const [result, setResult] = useState({ key: null, status: 'loading', cards: [] })
  const status = result.key === searchKey ? result.status : 'loading' // loading | loaded | error

  // Movie/show shown in the full-screen detail overlay - null = closed.
  const [selectedMedia, setSelectedMedia] = useState(null)

  useEffect(() => {
    if (!query) return

    const controller = new AbortController()
    const key = `${by}:${query}`
    const params = new URLSearchParams({ q: query, by, limit: RESULT_LIMIT })

    fetch(`${API_BASE_URL}/search?${params}`, { signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error('Request failed')
        return response.json()
      })
      .then((data) => setResult({ key, status: 'loaded', cards: data }))
      .catch((error) => {
        if (error.name !== 'AbortError') {
          setResult({ key, status: 'error', cards: [] })
        }
      })

    return () => controller.abort()
  }, [query, by])

  return (
    <>
      {selectedMedia && (
        <MediaDetails media={selectedMedia} onClose={() => setSelectedMedia(null)} />
      )}

      <section className="search-page">
        <button type="button" className="home-link" onClick={() => navigate('/')}>
          Home
        </button>

        {/* key remounts the bar whenever the search changes (e.g. the back
            button), so its text and mode always match the URL. */}
        <SearchBar key={searchKey} initialQuery={query} initialBy={by} />

        {!query ? (
          <p>Type in the search bar to find movies and shows.</p>
        ) : (
          <>
            <h1 className="search-heading">
              {by === 'genre' ? 'Genres' : 'Titles'} matching “{query}”
            </h1>

            {status === 'loading' && <p>Searching...</p>}
            {status === 'error' && <p>Couldn't load results. Is the backend running?</p>}
            {status === 'loaded' && result.cards.length === 0 && (
              <p>No matches. Try a different spelling, or switch between Name and Genre.</p>
            )}

            {status === 'loaded' && result.cards.length > 0 && (
              <div className="search-results">
                {result.cards.map((media) => (
                  <MediaCard
                    key={`${media.media_type}-${media.id}`}
                    media={media}
                    onClick={() => setSelectedMedia(media)}
                  />
                ))}
              </div>
            )}
          </>
        )}
      </section>
    </>
  )
}

export default Search
