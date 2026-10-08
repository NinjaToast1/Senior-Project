// Master React component / router. Page content lives in ./pages - this
// file just wires URLs to the page component that renders for them.

import { BrowserRouter, Routes, Route } from 'react-router-dom'
import { AuthProvider } from './auth/AuthProvider'
import Home from './pages/Home'
import Account from './pages/Account'
import Login from './pages/Login'
import Preferences from './pages/Preferences'
import './App.css'

function MainApp() {
  return (
    // Wraps the whole router so any page can read auth state via useAuth().
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/account" element={<Account />} />
          <Route path="/login" element={<Login />} />
          <Route path="/preferences" element={<Preferences />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  )
}

export default MainApp
