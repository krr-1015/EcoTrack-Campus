# EcoTrack-Campus
campus sustainability platform

## Local setup

1. Copy the root `.env.example` to `server/.env` and set `JWT_SECRET` and `MONGODB_URI`.
2. In `client/.env`, set `VITE_API_URL=http://localhost:5000` (or leave it unset for Vite's local API default).
3. Start the API from `server` with `npm start`, then start the client from `client` with `npm run dev`.

## Deployment configuration

- Configure the API service with `MONGODB_URI`, a unique strong `JWT_SECRET`, and `CLIENT_ORIGIN` containing the exact deployed frontend origin(s), comma separated. `PORT` is supplied by the host or defaults to `5000` locally.
- Configure `VITE_API_URL` in the frontend build environment to the deployed API origin. If the frontend and API share an origin through a reverse proxy, leave it empty to use `/api` on that origin.
- For password recovery, configure `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`, and `PASSWORD_RESET_URL` on the API service. `GEMINI_API_KEY` is optional and must remain server-side.
- Keep real `.env` files and credentials out of Git; only example files with placeholders are committed.
