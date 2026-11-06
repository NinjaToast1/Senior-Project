import { useState } from 'react'

// Five clickable stars, used by MediaDetails to show and set the logged-in
// user's rating of one movie or show.
//
// `value` is the saved rating (1-5, or null if unrated). Clicking a star
// calls onRate(n) - except clicking the star that's already selected,
// which calls onClear() instead, so a misclick can be undone.
//
// When `disabled` is true the stars still render (so the feature is
// visible to someone who isn't logged in) but nothing fires.
const STARS = [1, 2, 3, 4, 5]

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
      // rather than reading five separate buttons with no context.
      role="group"
      aria-label={value ? `Your rating: ${value} of 5 stars` : 'Not rated yet'}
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
