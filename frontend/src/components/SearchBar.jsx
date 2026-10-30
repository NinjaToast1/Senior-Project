// Search bar with a Name | Genre switch and an autocomplete dropdown.
// Typing only shows suggestions - pressing Enter, the Search button, or
// clicking a suggestion goes to the /search page, which shows the results.
// Used on Home and at the top of the Search page.
import { useEffect, useId, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL

// Wait for a short pause in typing before fetching suggestions, rather
// than sending a request on every keystroke.
const SUGGESTION_DELAY_MS = 250

// Values must match SEARCH_BY_PATTERN in backend/main.py.
const SEARCH_MODES = [
  ['name', 'Name'],
  ['genre', 'Genre'],
]

function SearchBar({ initialQuery = '', initialBy = 'name' }) {
  const navigate = useNavigate()
  const inputRef = useRef(null)
  const listId = useId()

  const [query, setQuery] = useState(initialQuery)
  const [by, setBy] = useState(initialBy) // 'name' | 'genre'
  const [suggestions, setSuggestions] = useState([]) // [{ name, media_type }]
  const [isOpen, setIsOpen] = useState(false)
  const [activeIndex, setActiveIndex] = useState(-1) // highlighted suggestion, -1 = none

  // Fetch suggestions whenever the text or mode changes. The cleanup
  // cancels the pending timer/request when the user keeps typing, so only
  // the latest text's suggestions ever land.
  useEffect(() => {
    const trimmed = query.trim()
    if (!trimmed) return

    const controller = new AbortController()
    const timer = setTimeout(() => {
      const params = new URLSearchParams({ q: trimmed, by })
      fetch(`${API_BASE_URL}/search/suggestions?${params}`, { signal: controller.signal })
        .then((response) => {
          if (!response.ok) throw new Error('Request failed')
          return response.json()
        })
        .then((data) => {
          setSuggestions(data)
          setActiveIndex(-1)
        })
        .catch((error) => {
          if (error.name !== 'AbortError') {
            setSuggestions([])
          }
        })
    }, SUGGESTION_DELAY_MS)

    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [query, by])

  const showDropdown = isOpen && query.trim() !== '' && suggestions.length > 0

  const handleChange = (event) => {
    const value = event.target.value
    setQuery(value)
    setIsOpen(true)
    if (!value.trim()) {
      setSuggestions([])
      setActiveIndex(-1)
    }
  }

  const changeMode = (nextBy) => {
    setBy(nextBy)
    // The old suggestions were for the other mode - clear them until the
    // new mode's ones load, and put the cursor back in the box.
    setSuggestions([])
    setActiveIndex(-1)
    inputRef.current?.focus()
  }

  // Go to the search page for `text`. Shared by Enter, the Search button,
  // and clicking a suggestion.
  const goToSearch = (text) => {
    const trimmed = text.trim()
    if (!trimmed) return

    setQuery(trimmed)
    setIsOpen(false)
    navigate(`/search?${new URLSearchParams({ q: trimmed, by })}`)
  }

  const handleSubmit = (event) => {
    event.preventDefault()
    goToSearch(query)
  }

  // Arrow keys move the highlight through the dropdown, Enter on a
  // highlighted suggestion searches for it, Escape closes the dropdown.
  const handleKeyDown = (event) => {
    if (!showDropdown) return

    if (event.key === 'ArrowDown') {
      event.preventDefault()
      setActiveIndex((index) => (index + 1) % suggestions.length)
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      setActiveIndex((index) => (index <= 0 ? suggestions.length - 1 : index - 1))
    } else if (event.key === 'Enter' && activeIndex >= 0) {
      // Stops the form's own submit, which would search the typed text instead.
      event.preventDefault()
      goToSearch(suggestions[activeIndex].name)
    } else if (event.key === 'Escape') {
      setIsOpen(false)
      setActiveIndex(-1)
    }
  }

  return (
    <form className="search-bar" role="search" onSubmit={handleSubmit}>
      <div className="search-mode" role="group" aria-label="Search by">
        {SEARCH_MODES.map(([value, label]) => (
          <button
            key={value}
            type="button"
            className={by === value ? 'active' : ''}
            aria-pressed={by === value}
            onClick={() => changeMode(value)}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="search-input-wrap">
        <input
          ref={inputRef}
          type="text"
          placeholder={by === 'name' ? 'Search movies and shows by name...' : 'Search by genre...'}
          aria-label={by === 'name' ? 'Search by name' : 'Search by genre'}
          autoComplete="off"
          value={query}
          onChange={handleChange}
          onKeyDown={handleKeyDown}
          onFocus={() => setIsOpen(true)}
          onBlur={() => setIsOpen(false)}
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={showDropdown}
          aria-controls={listId}
          aria-activedescendant={activeIndex >= 0 ? `${listId}-${activeIndex}` : undefined}
        />

        {showDropdown && (
          <ul id={listId} className="search-suggestions" role="listbox">
            {suggestions.map((suggestion, index) => (
              <li
                key={`${suggestion.media_type}-${suggestion.name}`}
                id={`${listId}-${index}`}
                role="option"
                aria-selected={index === activeIndex}
                className={index === activeIndex ? 'active' : ''}
                onMouseEnter={() => setActiveIndex(index)}
                // onMouseDown rather than onClick: a click only fires after
                // the input's blur has already closed (and removed) the
                // dropdown. preventDefault keeps the input from blurring.
                onMouseDown={(event) => {
                  event.preventDefault()
                  goToSearch(suggestion.name)
                }}
              >
                <span className="suggestion-name">{suggestion.name}</span>
                {suggestion.media_type && (
                  <span className="media-type-tag">{suggestion.media_type === 'movie' ? 'Movie' : 'TV'}</span>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>

      <button type="submit" className="search-button">
        Search
      </button>
    </form>
  )
}

export default SearchBar
