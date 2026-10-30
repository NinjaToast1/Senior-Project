// Home page - landing page with the hero section and card carousel.
import { useState, useRef, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/useAuth'
import MediaCard from '../components/MediaCard'
import MediaDetails from '../components/MediaDetails'
import SearchBar from '../components/SearchBar'
import heroImg from '../assets/hero.png'
import reactLogo from '../assets/react.svg'
import viteLogo from '../assets/vite.svg'

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL

const VISIBLE_CARDS = 4 // cards kept loaded at one time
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
        <MediaDetails media={selectedMovie} onClose={() => setSelectedMovie(null)} />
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
            <button type="button" className="counter" onClick={() => navigate('/account')}>
              Account
            </button>
            <button type="button" className="counter" onClick={logout}>
              Logout
            </button>
          </div>
        ) : (
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <button
              type="button"
              className="counter"
              onClick={() => navigate('/login')}
            >
              Login
            </button>
            <button
              type="button"
              className="counter"
              onClick={() => navigate('/signup')}
            >
              Sign up
            </button>
          </div>
        )}

        <SearchBar />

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
                  <MediaCard
                    key={`${movie.media_type}-${movie.id}`}
                    media={movie}
                    onClick={() => openDetails(movie)}
                  />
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


    </>
  )
}

export default Home
