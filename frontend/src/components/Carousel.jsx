import { useEffect, useRef, useState } from 'react'
import { apiFetch } from '../api'
import MediaCard from './MediaCard'

function Carousel({ title, path, token, onSelect, id, className = 'genre-section' }) {
  const [requestedStart, setStartIndex] = useState(0)
  const [items, setItems] = useState([])
  const [status, setStatus] = useState('loading')
  const viewportRef = useRef(null)
  const [cardsThatFit, setCardsThatFit] = useState(1)

  useEffect(() => {
    const viewport = viewportRef.current
    if (!viewport) return
    const resizeObserver = new ResizeObserver((entries) => {
      const width = entries[0].contentRect.width
      setCardsThatFit(Math.max(1, Math.floor((width + 20) / 220)))
    })
    resizeObserver.observe(viewport)
    return () => resizeObserver.disconnect()
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    apiFetch(path, { token, signal: controller.signal })
      .then((data) => {
        setItems(data)
        setStartIndex(0)
        setStatus('loaded')
      })
      .catch((error) => {
        if (error.name !== 'AbortError') setStatus('error')
      })
    return () => controller.abort()
  }, [path, token])

  const maxStartIndex = Math.max(0, items.length - cardsThatFit)
  const startIndex = Math.min(requestedStart, maxStartIndex)
  const atStart = startIndex === 0
  const atEnd = startIndex >= maxStartIndex
  const cardsToRender = atEnd ? cardsThatFit : cardsThatFit + 1

  return (
    <section id={id} className={className}>
      <h2 className="recommendations-heading">{title}</h2>
      <div className="carousel">
        <button type="button" className="carousel-arrow" aria-label={`Previous ${title}`}
                onClick={() => setStartIndex(Math.max(0, startIndex - 1))} disabled={atStart}>
          ←
        </button>
        <div className="carousel-viewport" ref={viewportRef}>
          {status === 'loading' && <p>Loading...</p>}
          {status === 'error' && <p>Couldn't load this row. Is the backend running?</p>}
          {status === 'loaded' && items.length === 0 && <p>Nothing to show here yet.</p>}
          {status === 'loaded' && items.length > 0 && (
            <div className="carousel-track">
              {items.slice(startIndex, startIndex + cardsToRender).map((media) => (
                <MediaCard key={`${media.media_type}-${media.id}`} media={media}
                           onClick={() => onSelect(media)} />
              ))}
            </div>
          )}
        </div>
        <button type="button" className="carousel-arrow" aria-label={`Next ${title}`}
                onClick={() => setStartIndex(Math.min(startIndex + 1, maxStartIndex))} disabled={atEnd}>
          →
        </button>
      </div>
    </section>
  )
}

export default Carousel