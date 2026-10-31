# What2Watch frontend

React + Vite. First-time setup and the start scripts are in [CONTRIBUTING.md](../CONTRIBUTING.md).

- `npm run dev` — dev server at http://localhost:5173 (needs the backend running too)
- `npm run lint` — ESLint
- `npm run build` — production build into `dist/`

The backend's URL comes from `VITE_API_BASE_URL` in `frontend/.env` — copy `.env.example` to create it.
All requests go through `src/api.js`.
