// This is the bridge between React and HTML.
// It contains the specific JavaScript commands that
// take your App.jsx code and attach it to the empty <div> inside index.html.
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
