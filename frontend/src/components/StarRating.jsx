import { useState } from 'react'

// Ten clickable stars, used by MediaDetails to show and set the logged-in
// user's rating of one movie or show.
//
// `value` is the saved rating (1-10, or null if unrated). Clicking a star
// calls onRate(n) - except clicking the star that's already selected,
// which calls onClear() instead, so a misclick can be undone.
//
// When `disabled` is true the stars still render (so the feature is
// visible to someone who isn't logged in) but nothing fires.
//
// Ten whole stars. The backend's RatingIn (schemas.py) accepts the same
// 1-10 range, so this is the one place to change if the widget ever moves
// to five half-stars - the stored values would stay 1-10 either way.
const MAX_STARS = 10
const STARS = Array.from({ length: MAX_STARS }, (_, i) => i + 1)

function StarRating({ value, onRate, onClear, disabled = false }) {
  // Which star the mouse is over, so hovering previews what a click would
  // set. Cleared on mouse-out, which drops the display back to `value`.
  const [hovered, setHovered] = useState(null)

  // Hover wins over the saved rating while the mouse is on the widget.
  const shown = hovered ?? value ?? 0

  const handleClick = (star) => {
    if (disabled) return
    if (star === value) onClear()
    else onRate(star)
  }

  return (
    <div
      className={`star-rating${disabled ? ' star-rating-disabled' : ''}`}
      onMouseLeave={() => setHovered(null)}
      // One group label, so a screen reader announces the saved rating
      // rather than reading ten separate buttons with no context.
      role="group"
      aria-label={value ? `Your rating: ${value} of ${MAX_STARS} stars` : 'Not rated yet'}
    >
      {STARS.map((star) => (
        <button
          key={star}
          type="button"
          className={`star${star <= shown ? ' star-filled' : ''}`}
          onClick={() => handleClick(star)}
          onMouseEnter={() => !disabled && setHovered(star)}
          // Keyboard focus previews too, so tabbing through behaves like hovering.
          onFocus={() => !disabled && setHovered(star)}
          onBlur={() => setHovered(null)}
          disabled={disabled}
          aria-label={
            star === value ? `Clear your ${star}-star rating` : `Rate ${star} star${star === 1 ? '' : 's'}`
          }
          aria-pressed={value != null && star <= value}
        >
          ★
        </button>
      ))}
    </div>
  )
}

export default StarRating
