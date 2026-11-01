
// Home page - account dropdown, centered logo, search bar,
// and multiple recommendation carousels.

import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { apiFetch } from '../api'
import { useAuth } from '../auth/useAuth'
import MediaCard from '../components/MediaCard'
import MediaDetails from '../components/MediaDetails'
import SearchBar from '../components/SearchBar'

const VISIBLE_CARDS = 5

const GENRE_SECTIONS = [
  {
    title: 'Action',
    description: 'Action movies will appear here.'
  },
  {
    title: 'Comedy',
    description: 'Comedy movies will appear here.'
  },
  {
    title: 'Drama',
    description: 'Drama movies will appear here.'
  },
  {
    title: 'Horror',
    description: 'Horror movies will appear here.'
  },
  {
    title: 'Sci-Fi',
    description: 'Science fiction movies will appear here.'
  },
  {
    title: 'Animation',
    description: 'Animated movies will appear here.'
  }
]

function GenreCarousel({ title, description }) {
  return (
    <section className="genre-section">
      <h2 className="recommendations-heading">
        {title}
      </h2>

      <div className="carousel">
        <button
          type="button"
          className="carousel-arrow"
          aria-label={`Previous ${title} movies`}
          disabled
        >
          ←
        </button>

        <div className="carousel-viewport">
          <div className="genre-placeholder">
            <p>{description}</p>
          </div>
        </div>

        <button
          type="button"
          className="carousel-arrow"
          aria-label={`Next ${title} movies`}
          disabled
        >
          →
        </button>
      </div>
    </section>
  )
}

function Home() {
  const { user, token, logout } = useAuth()

  const [startIndex, setStartIndex] = useState(0)

  const [recommendations, setRecommendations] = useState([])
  const [status, setStatus] = useState('loading')

  const [selectedMedia, setSelectedMedia] = useState(null)

  useEffect(() => {
    const controller = new AbortController()

    const path = token
      ? '/recommendations/me?limit=20'
      : '/recommendations?limit=20'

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
    <div className="home-page">
      {selectedMedia && (
        <MediaDetails
          media={selectedMedia}
          onClose={() => setSelectedMedia(null)}
        />
      )}

      <header className="home-header">
        {/* Account dropdown */}
        <div className="header-left">
          <details className="account-menu">
            <summary
              className="account-circle"
              aria-label="Account options"
            >
              <span className="account-icon-head"></span>
              <span className="account-icon-body"></span>
            </summary>

            <div className="account-dropdown">
              {user ? (
                <>
                  <span className="account-greeting">
                    Hi, {user.username}
                  </span>

                  <Link to="/account">
                    Account
                  </Link>

                  <button type="button" onClick={logout}>
                    Logout
                  </button>
                </>
              ) : (
                <>
                  <Link to="/login">
                    Login
                  </Link>

                  <Link to="/signup">
                    Sign up
                  </Link>
                </>
              )}
            </div>
          </details>
        </div>

        {/* Centered logo */}
        <div className="header-center">
          <h1>What2Watch</h1>
        </div>

        {/* Search bar */}
        <div className="header-right">
          <SearchBar />
        </div>
      </header>

      {/* General recommendations carousel */}
      <section id="center">
        <h2 className="recommendations-heading">
          General Recommended
        </h2>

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
            {status === 'loading' && (
              <p>Loading recommendations...</p>
            )}

            {status === 'error' && (
              <p>
                Couldn't load recommendations. Is the backend running?
              </p>
            )}

            {status === 'loaded' && recommendations.length === 0 && (
              <p>No recommendations found.</p>
            )}

            {status === 'loaded' && recommendations.length > 0 && (
              <div className="carousel-track">
                {recommendations
                  .slice(startIndex, startIndex + VISIBLE_CARDS)
                  .map((media) => (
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

      {/* Genre recommendation carousels */}
      {GENRE_SECTIONS.map((genre) => (
        <GenreCarousel
          key={genre.title}
          title={genre.title}
          description={genre.description}
        />
      ))}
    </div>
  )
}

export default Home
