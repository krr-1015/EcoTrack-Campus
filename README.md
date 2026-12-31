# EcoTrack-Campus
campus sustainability platform

## Local setup

1. Copy the root `.env.example` to `server/.env` and set `JWT_SECRET` and `MONGODB_URI`.
2. In `client/.env`, set `VITE_API_URL=http://localhost:5000` (or leave it unset for Vite's local API default).
3. Start the API from `server` with `npm start`, then start the client from `client` with `npm run dev`.

## Vercel deployment

Deploy this repository as two Vercel projects so the existing client and Express API keep their separate package manifests:

1. Create the API project from the GitHub repository and set **Root Directory** to `server`. Vercel detects the Node.js function from `server/vercel.json`; no build command or output directory is needed.
2. Create the frontend project from the same repository and set **Root Directory** to `client`. Use `npm run build` as the build command and `dist` as the output directory. `client/vercel.json` routes browser deep links back to the Vite entry point.
3. On the API project, set `MONGODB_URI`, `JWT_SECRET`, and `CLIENT_ORIGIN`. `CLIENT_ORIGIN` must include the exact deployed frontend origin, such as `https://ecotrack-campus.vercel.app` (no path). For multiple allowed origins, separate them with commas.
4. On the frontend project, set `VITE_API_URL` to the API origin, such as `https://ecotrack-campus-api.vercel.app`, with no trailing slash. This value is public and must not contain secrets.
5. Redeploy the frontend after setting `VITE_API_URL`; Vite embeds it into the production bundle at build time.

### Environment variables

**API project (server only):**

- `MONGODB_URI` — required MongoDB Atlas connection string. Allow the Vercel deployment’s outbound access in Atlas Network Access; use `0.0.0.0/0` only if your deployment/network policy requires it.
- `JWT_SECRET` — required, unique, high-entropy signing secret. Changing it invalidates existing tokens.
- `CLIENT_ORIGIN` — required exact frontend origin(s), comma separated.
- `GEMINI_API_KEY` — optional for Gemini assistant and waste image recognition; keep it server-side.
- `GEMINI_MODEL` — optional; defaults to `gemini-3.5-flash-lite`.
- `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`, `PASSWORD_RESET_URL` — optional as a complete set for password recovery. Set `PASSWORD_RESET_URL` to the frontend `/reset-password` URL. Recovery reports configuration unavailable when this set is incomplete.
- `PORT` — local server only; Vercel supplies its own function runtime.
- `DEMO_PASSWORD` — only needed when intentionally running `npm run seed`; do not use a production account password.

**Frontend project:**

- `VITE_API_URL` — required when deploying frontend and API as separate Vercel projects. It is the public API origin, not a secret. Never put backend credentials in any `VITE_` variable.

For local development, copy the root `.env.example` to `server/.env` and set local values. Set `client/.env` `VITE_API_URL=http://localhost:5000`, or leave it unset to use the existing local default. Keep real `.env` files and credentials out of Git. The `.vercel` directories contain project identifiers and should remain untracked.

### Verify deployment

After both projects deploy, open `https://<api-project>.vercel.app/api/health`; the JSON response should show `status: "ok"` and `database: "connected"`. Then open the frontend’s `/login` and refresh a dashboard deep link to confirm the SPA rewrite. Check Vercel function logs if the health route reports a database error.

The QR camera needs HTTPS and user permission, which Vercel provides on deployed domains. Password recovery needs working SMTP settings. Gemini features need a valid API key. Vercel’s function request-size limits can be lower than the scanner’s current 5 MB image limit, so large image uploads may need resizing or a smaller selected file.
