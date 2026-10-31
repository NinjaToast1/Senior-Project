// Home page - login/account links, the search bar, and a carousel of
// top-rated recommendations.
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { apiFetch } from '../api'
import { useAuth } from '../auth/useAuth'
import MediaCard from '../components/MediaCard'
import MediaDetails from '../components/MediaDetails'
import SearchBar from '../components/SearchBar'

const VISIBLE_CARDS = 4 // cards shown in the carousel at once

function Home() {
  const { user, token, logout } = useAuth()

  const [startIndex, setStartIndex] = useState(0)

  const [recommendations, setRecommendations] = useState([])
  const [status, setStatus] = useState('loading') // loading | loaded | error

  // Movie/show shown in the full-screen detail overlay - null = closed.
  const [selectedMedia, setSelectedMedia] = useState(null)

  useEffect(() => {
    const controller = new AbortController()

    // Re-runs on login/logout, since that switches which list to show.
    const path = token ? '/recommendations/me?limit=20' : '/recommendations?limit=20'
    apiFetch(path, { token, signal: controller.signal })
      .then((data) => {
        setRecommendations(data)
        setStartIndex(0)
        setStatus('loaded')
      })
      .catch((error) => {
        if (error.name !== 'AbortError') {
          setStatus('error')
        }
      })

    return () => controller.abort()
  }, [token])

  const atStart = startIndex === 0
  const atEnd = startIndex + VISIBLE_CARDS >= recommendations.length

  return (
    <>
      {selectedMedia && (
        <MediaDetails media={selectedMedia} onClose={() => setSelectedMedia(null)} />
      )}

      <section id="center">
        <h1>What2Watch</h1>

        {user ? (
          <div className="auth-actions">
            <span>Hi, {user.username}</span>
            <Link to="/account" className="nav-button">
              Account
            </Link>
            <button type="button" className="nav-button" onClick={logout}>
              Logout
            </button>
          </div>
        ) : (
          <div className="auth-actions">
            <Link to="/login" className="nav-button">
              Login
            </Link>
            <Link to="/signup" className="nav-button">
              Sign up
            </Link>
          </div>
        )}

        <SearchBar />

        <div className="carousel">
          <button
            type="button"
            className="carousel-arrow"
            aria-label="Previous"
            onClick={() => setStartIndex(startIndex - 1)}
            disabled={atStart}
          >
            ←
          </button>

          <div className="carousel-viewport">
            {status === 'loading' && <p>Loading recommendations...</p>}
            {status === 'error' && (
              <p>Couldn't load recommendations. Is the backend running?</p>
            )}
            {status === 'loaded' && recommendations.length === 0 && (
              <p>No recommendations found.</p>
            )}

            {status === 'loaded' && recommendations.length > 0 && (
              <div className="carousel-track">
                {recommendations.slice(startIndex, startIndex + VISIBLE_CARDS).map((media) => (
                  <MediaCard
                    key={`${media.media_type}-${media.id}`}
                    media={media}
                    onClick={() => setSelectedMedia(media)}
                  />
                ))}
              </div>
            )}
          </div>

          <button
            type="button"
            className="carousel-arrow"
            aria-label="Next"
            onClick={() => setStartIndex(startIndex + 1)}
            disabled={atEnd}
          >
            →
          </button>
        </div>
      </section>
    </>
  )
}

export default Home
