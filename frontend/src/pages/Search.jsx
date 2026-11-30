// Search results page - /search?q=star&by=name (or by=genre).
import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { apiFetch } from '../api'
import { useAuth } from '../auth/useAuth'
import MediaCard from '../components/MediaCard'
import MediaDetails from '../components/MediaDetails'
import SearchBar from '../components/SearchBar'

const RESULT_LIMIT = 50

function Search() {
  const [searchParams] = useSearchParams()
  const { user } = useAuth()

  // The search lives in the URL so refresh, the back button,
  // and shared links all show the same results.
  const query = (searchParams.get('q') || '').trim()
  const by = searchParams.get('by') === 'genre' ? 'genre' : 'name'
  const searchKey = `${by}:${query}`

  // Results are tagged with the search they belong to.
  const [result, setResult] = useState({
    key: null,
    status: 'loading',
    cards: [],
  })

  const status =
    result.key === searchKey ? result.status : 'loading'

  // Movie/show shown in the detail overlay.
  const [selectedMedia, setSelectedMedia] = useState(null)

  useEffect(() => {
    if (!query) return

    const controller = new AbortController()
    const key = `${by}:${query}`
    const params = new URLSearchParams({
      q: query,
      by,
      limit: RESULT_LIMIT,
    })

    apiFetch(`/search?${params}`, { signal: controller.signal })
      .then((data) =>
        setResult({ key, status: 'loaded', cards: data })
      )
      .catch((error) => {
        if (error.name !== 'AbortError') {
          setResult({ key, status: 'error', cards: [] })
        }
      })

    return () => controller.abort()
  }, [query, by])

  return (
    <div className="account-page">
      {selectedMedia && (
        <MediaDetails
          media={selectedMedia}
          onClose={() => setSelectedMedia(null)}
        />
      )}

      {/* Header matching the Account page */}
      <header className="home-header">
        <div className="header-left">
          <Link to="/" className="home-button">
            Home
          </Link>
        </div>

        <div className="header-center">
          <Link to="/" className="header-logo">
            <h1>What2Watch</h1>
          </Link>
        </div>

        <div className="header-right">
          {/* Keeps the search bar synchronized with the URL. */}
          <SearchBar
            key={searchKey}
            initialQuery={query}
            initialBy={by}
          />
        </div>
      </header>

      {/* Search results */}
      <section className="search-page">
        {!query ? (
          <p>Type in the search bar to find movies and shows.</p>
        ) : (
          <>
            {/* Login/signup message above the search heading */}
            {!user && (
              <p className="search-login-message">
                <Link to="/login">Log in</Link>
                {' or '}
                <Link to="/signup">Signup</Link>
                {' to get recommendations for media you’ll like.'}
              </p>
            )}

            <h1 className="search-heading">
              {by === 'genre' ? 'Genres' : 'Titles'} matching “{query}”
            </h1>

            {status === 'loading' && <p>Searching...</p>}

            {status === 'error' && (
              <p>Couldn't load results. Is the backend running?</p>
            )}

            {status === 'loaded' && result.cards.length === 0 && (
              <p>
                No matches. Try a different spelling, or switch between
                Name and Genre.
              </p>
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
    </div>
  )
}

export default Search
