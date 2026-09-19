// This is the master React component.
// It acts as the primary container for your web page's layout.
// High-level logic, like fetching the initial data from your Python backend, usually happens here.

import { useState, useRef, useEffect } from 'react'
import { BrowserRouter, Routes, Route, useNavigate } from 'react-router-dom'
import heroImg from './assets/hero.png'
import reactLogo from './assets/react.svg'
import viteLogo from './assets/vite.svg'
import './App.css'

// Number of cards kept loaded at one time
const VISIBLE_CARDS = 4

// Width of each card
const CARD_WIDTH = 200

// Space between cards
const CARD_GAP = 20

// Home page
function Home() {
  const navigate = useNavigate()
  const scrollContainerRef = useRef(null)

  // The first card currently being displayed
  const [startIndex, setStartIndex] = useState(0)

  // Move cards to the left
  const scrollLeft = () => {
    if (startIndex > 0) {
      setStartIndex(startIndex - 1)
    }
  }

  // Move cards to the right
  const scrollRight = () => {
    setStartIndex(startIndex + 1)
  }

  return (
    <>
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

        {/* Account button */}
        <button
          type="button"
          className="counter"
          onClick={() => navigate('/account')}
        >
          Account
        </button>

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
          {/* Left button */}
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

          {/* Cards */}
          <div
            ref={scrollContainerRef}
            style={{
              flex: 1,
              overflow: 'hidden',
            }}
          >
            <div
              style={{
                display: 'flex',
                gap: `${CARD_GAP}px`,
              }}
            >
              {Array.from(
                { length: VISIBLE_CARDS },
                (_, index) => startIndex + index
              ).map((cardIndex) => (
                <div
                  key={cardIndex}
                  style={{
                    flex: `0 0 ${CARD_WIDTH}px`,
                    height: '250px',
                    backgroundColor: '#ffffff',
                    border: '3px solid #5a0081',
                    borderRadius: '8px',
                    cursor: 'pointer',
                    padding: '16px',
                    color: '#000000',
                    fontSize: '30px',
                    textAlign: 'center',
                    boxSizing: 'border-box',
                  }}
                  onClick={() =>
                    alert(`Card ${cardIndex + 1} clicked!`)
                  }
                >
                  Card {cardIndex + 1}
                </div>
              ))}
            </div>
          </div>

          {/* Right button */}
          <button
            type="button"
            onClick={scrollRight}
            style={{
              width: '50px',
              height: '50px',
              flexShrink: 0,
              fontSize: '24px',
              cursor: 'pointer',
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

// Account page
function Account() {
  const navigate = useNavigate()

  return (
    <div>
      <button
        type="button"
        onClick={() => navigate('/')}
        style={{
          position: 'absolute',
          top: '20px',
          right: '20px',
          padding: '10px 20px',
          fontSize: '16px',
          cursor: 'pointer',
        }}
      >
        Home
      </button>

      <h1>Account</h1>

      <div>
        <label>
          Name:
          <input
            type="text"
            placeholder="Enter your name"
          />
        </label>
      </div>

      <div>
        <label>
          Email:
          <input
            type="text"
            placeholder="Enter your email"
          />
        </label>
      </div>

      <div>
        <label>
          Username:
          <input
            type="text"
            placeholder="Enter your username"
          />
        </label>
      </div>
    </div>
  )
}

// React Router setup
function MainApp() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/account" element={<Account />} />
      </Routes>
    </BrowserRouter>
  )
}

export default MainApp
