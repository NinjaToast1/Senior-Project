// Home page - landing page with the hero section and card carousel.
import { useState, useRef, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/useAuth'
import heroImg from '../assets/hero.png'
import reactLogo from '../assets/react.svg'
import viteLogo from '../assets/vite.svg'

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL

const VISIBLE_CARDS = 4 // cards kept loaded at one time
const CARD_WIDTH = 200
const CARD_GAP = 20

function Home() {
  const navigate = useNavigate()
  const scrollContainerRef = useRef(null)
  const { user, logout } = useAuth()

  const [startIndex, setStartIndex] = useState(0)

  const [movies, setMovies] = useState([])
  const [status, setStatus] = useState('loading') // loading | loaded | error

  // Movie/show shown in the full-screen detail overlay - null = closed.
  const [selectedMovie, setSelectedMovie] = useState(null)

  useEffect(() => {
    const controller = new AbortController()

    fetch(`${API_BASE_URL}/recommendations?limit=20`, { signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error('Request failed')
        return response.json()
      })
      .then((data) => {
        setMovies(data)
        setStatus('loaded')
      })
      .catch((error) => {
        if (error.name !== 'AbortError') {
          setStatus('error')
        }
      })

    return () => controller.abort()
  }, [])

  const scrollLeft = () => {
    if (startIndex > 0) {
      setStartIndex(startIndex - 1)
    }
  }

  const scrollRight = () => {
    if (startIndex + VISIBLE_CARDS < movies.length) {
      setStartIndex(startIndex + 1)
    }
  }

  const openDetails = (movie) => {
    setSelectedMovie(movie)
  }

  return (
    <>
      {/* Full-screen detail overlay */}
      {selectedMovie && (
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
          onClick={() => setSelectedMovie(null)}
        >
          <div
            style={{
              position: 'relative',
              width: 'min(600px, 90vw)',
              maxHeight: '85vh',
              overflowY: 'auto',
              backgroundColor: '#ffffff',
              color: '#000000',
              border: '3px solid #5a0081',
              borderRadius: '12px',
              padding: '24px',
              boxSizing: 'border-box',
            }}
            onClick={(event) => event.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setSelectedMovie(null)}
              aria-label="Close"
              style={{
                position: 'absolute',
                top: '12px',
                right: '12px',
                width: '32px',
                height: '32px',
                borderRadius: '50%',
                border: 'none',
                backgroundColor: '#5a0081',
                color: '#ffffff',
                fontSize: '18px',
                lineHeight: 1,
                cursor: 'pointer',
              }}
            >
              ✕
            </button>

            {selectedMovie.poster_url && (
              <img
                src={selectedMovie.poster_url}
                alt={selectedMovie.title}
                style={{
                  display: 'block',
                  margin: '0 auto 16px',
                  maxHeight: '320px',
                  borderRadius: '8px',
                }}
              />
            )}

            <h2 style={{ margin: '0 0 8px' }}>{selectedMovie.title}</h2>

            {selectedMovie.vote_average != null && (
              <p style={{ margin: '0 0 8px' }}>★ {selectedMovie.vote_average.toFixed(1)}</p>
            )}

            {selectedMovie.genres.length > 0 && (
              <p style={{ margin: '0 0 12px', fontStyle: 'italic' }}>
                {selectedMovie.genres.join(', ')}
              </p>
            )}

            <p style={{ margin: '0 0 16px' }}>
              {selectedMovie.overview || 'No description available.'}
            </p>

            {/* Every badge links to the same watch_link - TMDB gives one
                combined page per title, not a deep link per provider. */}
            {selectedMovie.watch_providers.length > 0 && selectedMovie.watch_link && (
              <div style={{ marginBottom: '16px' }}>
                <p style={{ margin: '0 0 8px', fontWeight: 'bold' }}>Watch on:</p>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                  {selectedMovie.watch_providers.map((provider) => (
                    <a
                      key={provider.provider_name}
                      href={selectedMovie.watch_link}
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

            {selectedMovie.trailer_url && (
              <a href={selectedMovie.trailer_url} target="_blank" rel="noopener noreferrer">
                Watch trailer ↗
              </a>
            )}
          </div>
        </div>
      )}

      <section id="center">
        <div className="hero">
          <img
            src={heroImg}
            className="base"
            width="170"
            height="179"
            alt=""
          />

          <img
            src={reactLogo}
            className="framework"
            alt="React logo"
          />

          <img
            src={viteLogo}
            className="vite"
            alt="Vite logo"
          />
        </div>

        <div>
          <h1>Get started</h1>

          <p>
            Edit <code>src/App.jsx</code> and save to test <code>HMR</code>
          </p>
        </div>

        {user ? (
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <span>Hi, {user.username}</span>
            <button type="button" className="counter" onClick={() => navigate('/preferences')}>
              Edit Preferences
            </button>
            <button type="button" className="counter" onClick={logout}>
              Logout
            </button>
          </div>
        ) : (
          <button
            type="button"
            className="counter"
            onClick={() => navigate('/login')}
          >
            Login
          </button>
        )}

        {/* Card navigation area */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            width: '100%',
            padding: '20px',
            boxSizing: 'border-box',
            gap: '10px',
          }}
        >
          <button
            type="button"
            onClick={scrollLeft}
            disabled={startIndex === 0}
            style={{
              width: '50px',
              height: '50px',
              flexShrink: 0,
              fontSize: '24px',
              cursor: startIndex === 0 ? 'default' : 'pointer',
            }}
          >
            ←
          </button>

          <div
            ref={scrollContainerRef}
            style={{
              flex: 1,
              overflow: 'hidden',
            }}
          >
            {status === 'loading' && <p>Loading recommendations...</p>}
            {status === 'error' && (
              <p>Couldn't load recommendations. Is the backend running?</p>
            )}
            {status === 'loaded' && movies.length === 0 && (
              <p>No recommendations found.</p>
            )}

            {status === 'loaded' && movies.length > 0 && (
              <div
                style={{
                  display: 'flex',
                  gap: `${CARD_GAP}px`,
                }}
              >
                {movies.slice(startIndex, startIndex + VISIBLE_CARDS).map((movie) => (
                  <div
                    key={`${movie.media_type}-${movie.id}`}
                    style={{
                      flex: `0 0 ${CARD_WIDTH}px`,
                      height: '250px',
                      backgroundColor: '#ffffff',
                      border: '3px solid #5a0081',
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
                    onClick={() => openDetails(movie)}
                    title="Click for details"
                  >
                    {movie.poster_url ? (
                      <img
                        src={movie.poster_url}
                        alt={movie.title}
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
                          backgroundColor: '#eee',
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
                      {movie.title}
                    </div>
                    <div style={{ fontSize: '12px' }}>
                      {movie.vote_average != null ? `★ ${movie.vote_average.toFixed(1)}` : ''}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={scrollRight}
            disabled={startIndex + VISIBLE_CARDS >= movies.length}
            style={{
              width: '50px',
              height: '50px',
              flexShrink: 0,
              fontSize: '24px',
              cursor: startIndex + VISIBLE_CARDS >= movies.length ? 'default' : 'pointer',
            }}
          >
            →
          </button>
        </div>
      </section>

      <div className="ticks"></div>

      <section id="next-steps">
        <div id="docs">
          <svg
            className="icon"
            role="presentation"
            aria-hidden="true"
          >
            <use href="/icons.svg#documentation-icon"></use>
          </svg>

          <h2>Documentation</h2>
          <p>Your questions, answered</p>

          <ul>
            <li>
              <a href="https://vite.dev/" target="_blank">
                <img
                  className="logo"
                  src={viteLogo}
                  alt=""
                />
                Explore Vite
              </a>
            </li>

            <li>
              <a href="https://react.dev/" target="_blank">
                <img
                  className="button-icon"
                  src={reactLogo}
                  alt=""
                />
                Learn more
              </a>
            </li>
          </ul>
        </div>

        <div id="social">
          <svg
            className="icon"
            role="presentation"
            aria-hidden="true"
          >
            <use href="/icons.svg#social-icon"></use>
          </svg>

          <h2>Connect with us</h2>
          <p>Join the Vite community</p>

          <ul>
            <li>
              <a
                href="https://github.com/vitejs/vite"
                target="_blank"
              >
                <svg
                  className="button-icon"
                  role="presentation"
                  aria-hidden="true"
                >
                  <use href="/icons.svg#github-icon"></use>
                </svg>
                GitHub
              </a>
            </li>

            <li>
              <a
                href="https://chat.vite.dev/"
                target="_blank"
              >
                <svg
                  className="button-icon"
                  role="presentation"
                  aria-hidden="true"
                >
                  <use href="/icons.svg#discord-icon"></use>
                </svg>
                Discord
              </a>
            </li>

            <li>
              <a
                href="https://x.com/vite_js"
                target="_blank"
              >
                <svg
                  className="button-icon"
                  role="presentation"
                  aria-hidden="true"
                >
                  <use href="/icons.svg#x-icon"></use>
                </svg>
                X.com
              </a>
            </li>

            <li>
              <a
                href="https://bsky.app/profile/vite.dev"
                target="_blank"
              >
                <svg
                  className="button-icon"
                  role="presentation"
                  aria-hidden="true"
                >
                  <use href="/icons.svg#bluesky-icon"></use>
                </svg>
                Bluesky
              </a>
            </li>
          </ul>
        </div>
      </section>

      <div className="ticks"></div>

      <section id="spacer"></section>
    </>
  )
}

export default Home
