import { useState } from 'react'

// Ten clickable stars for the logged-in user's rating of one movie or show;
// `disabled` renders them inert for logged-out visitors. Clicking a star calls
// onRate(n), except the already-selected star, which calls onClear() so a
// misclick can be undone.

// The one place to change if the widget ever moves to five half-stars; the
// backend accepts 1-10 either way.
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
