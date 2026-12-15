# M.AGASOBANUYE

M.AGASOBANUYE is a React/TypeScript movie platform with a Node.js/Express REST API. Movie records are stored in TiDB Cloud; uploaded video and image assets are stored in Cloudinary.

## Local development

Requirements: Node.js 20 or newer.

```sh
npm ci
npm run dev
```

In another terminal:

```sh
cd backend
npm ci
```

Copy `backend/.env.example` to `backend/.env`, fill in the backend-only credentials, and initialize the schema once:

```sh
npm run db:init
npm run start
```

Vite proxies `/api` to `http://localhost:4000` by default. To use a different local API host, set `VITE_API_PROXY_TARGET` before starting Vite. Existing schema migrations use `CREATE TABLE IF NOT EXISTS`; they do not drop tables or movie records.

## Render deployment

Deploy the backend as a Render Web Service with `backend` as its root directory, `npm ci` as the build command, and `npm start` as the start command. Set these environment variables on the backend service:

| Variable | Purpose |
| --- | --- |
| `NODE_ENV` | `production` |
| `PORT` | Supplied by Render |
| `CLIENT_ORIGIN` | Exact deployed frontend origin (comma-separated if multiple) |
| `JWT_SECRET` | Random signing key of at least 32 characters |
| `JWT_EXPIRES_IN` | Optional; defaults to `7d` |
| `DB_HOST` | TiDB Cloud hostname |
| `DB_PORT` | TiDB Cloud port, normally `4000` |
| `DB_NAME` | TiDB database name |
| `DB_USER` | TiDB database username |
| `DB_PASSWORD` | TiDB database password |
| `DB_SSL` | `true` for TiDB Cloud TLS |
| `DB_CONNECTION_LIMIT` | Optional connection-pool size; defaults to `10` |
| `CLOUDINARY_CLOUD_NAME` | Cloudinary cloud name |
| `CLOUDINARY_API_KEY` | Cloudinary API key |
| `CLOUDINARY_API_SECRET` | Cloudinary API secret |
| `CLOUDINARY_VIDEO_MAX_BYTES` | Optional video upload cap; default is 2 GiB |
| `CLOUDINARY_IMAGE_MAX_BYTES` | Optional image upload cap; default is 15 MiB |
| `UPLOAD_TMP_DIR` | Optional temporary upload directory; files are removed after Cloudinary accepts them |

Set `VITE_API_BASE_URL` on the Vercel frontend build to the actual backend API URL, including `/api` (for example `https://<backend-host>/api`), then redeploy the frontend. The frontend receives only this public API URL; database, JWT, and Cloudinary secrets must stay on the backend. Development may use the Vite `/api` proxy, but production builds do not fall back to the frontend host and will report a configuration error if this variable is missing.

Set backend `CLIENT_ORIGIN` to `https://m-agasobanuye.vercel.app,http://localhost:5173`. The server normalizes trailing slashes and also permits `http://127.0.0.1:5173` for local development.

The database pool uses TLS by default and supports `DB_SSL=false` only for local, non-TiDB development databases. The API checks database connectivity on startup and `/api/health`.

## Persistence and upload flow

Admin login uses the backend JWT API. Upload requests are authenticated and admin-authorized. The backend validates file kind, media type, extension, and size, stages the request only temporarily, and uploads the file to Cloudinary. After all selected assets have permanent Cloudinary URLs, the frontend saves the movie and its asset URLs/public IDs to TiDB through the existing admin movie API. The backend transaction writes the movie and its genre/category relationships; only after that succeeds does the UI confirm and refresh its database-backed catalogue.

The temporary upload directory is not the media store. Render restarts can remove temporary files without removing Cloudinary assets or TiDB rows. If the database save fails after a media upload, the frontend attempts to delete those newly uploaded Cloudinary assets and reports cleanup failures.

All three `CLOUDINARY_*` variables are required in the backend runtime. If they are absent, `/api/upload` returns HTTP 503 and movie creation does not proceed. Keep their values in `backend/.env` locally or the backend host's secret store; never put them in frontend variables or source control.

Registration creates a regular user, and the application has no public admin-promotion or first-admin bootstrap route. Provision an admin account only through the trusted operator workflow before attempting the verification below.

To verify a real upload safely, sign in with that admin account, upload a small valid video plus poster/banner, choose **Publish when the video is ready**, and wait for the success message. Then refresh the admin dashboard and confirm the movie is still listed. Check the movie's `video_url`, `poster_url`, and `backdrop_url` with a read-only query against `movies`; they should be HTTPS Cloudinary URLs. Confirm the public catalog contains the movie, then load it after signing in on another device or restarting the backend. Do not delete the verification movie or its media until persistence is confirmed.

The existing schema already contains the required movie fields and relations; no table recreation or migration is needed for this fix. Run `npm run db:init` only when applying unapplied migrations to a database.

## Validation

```sh
npm run build
cd backend
npm test
```

Do not commit `.env` files. If a database credential was ever stored in source control or shared, rotate it in TiDB Cloud and update the Render environment.
