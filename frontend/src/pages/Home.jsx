// Home page - account dropdown, centered logo, search bar,
// and multiple recommendation carousels.

import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../auth/useAuth'
import Carousel from '../components/Carousel'
import MediaDetails from '../components/MediaDetails'
import SearchBar from '../components/SearchBar'

function Home() {
  const { user, token, logout } = useAuth()

  const [selectedMedia, setSelectedMedia] = useState(null)

  return (
    <div className="home-page">
      {selectedMedia && (
        <MediaDetails
          media={selectedMedia}
          onClose={() => setSelectedMedia(null)}
        />
      )}

      <header className="home-header">

        {/* Account dropdown and login recommendation message */}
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

          {!user && (
            <p className="login-recommendation-message">
              <Link to="/login">Log in</Link>
              {' or '}
              <Link to="/signup">Signup</Link>
              {' to rate media and get recommendations for media you’ll like.'}
            </p>
          )}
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

      {/* Personal picks when logged in, top-rated otherwise. */}
      <Carousel
        id="center"
        className=""
        title="General Recommended"
        path={token ? '/recommendations/me?limit=20' : '/recommendations?limit=20'}
        token={token}
        onSelect={setSelectedMedia}
      />

      {/* Released in the last 12 months, by TMDB popularity. */}
      <Carousel
        title="Recently Popular"
        path="/recommendations?sort=popularity&recent=true&limit=20"
        token={token}
        onSelect={setSelectedMedia}
      />

      <Carousel
        title="Top Movies"
        path="/recommendations?media_type=movie&limit=20"
        token={token}
        onSelect={setSelectedMedia}
      />

      <Carousel
        title="Top TV Shows"
        path="/recommendations?media_type=tv&limit=20"
        token={token}
        onSelect={setSelectedMedia}
      />

      {/* Needs a login - there's no "worst for you" without a user. */}
      {token && (
        <Carousel
          title="Evil Recommended"
          path="/recommendations/me?worst=true&limit=20"
          token={token}
          onSelect={setSelectedMedia}
        />
      )}
    </div>
  )
}

export default Home