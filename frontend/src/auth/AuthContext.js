// Raw context object, kept in its own file so AuthProvider.jsx stays
// component-only and useAuth.js stays hook-only (required for Vite Fast Refresh).
import { createContext } from 'react'

export const AuthContext = createContext(null)
