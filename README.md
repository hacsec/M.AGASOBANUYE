# SINEMA

SINEMA is a React and TypeScript movie-streaming website prototype built with Vite. This checkout contains the frontend and its in-browser movie/admin demonstration.

> **Scope note:** This checkout does not contain a Node.js/Express backend, MySQL schema or migrations, JWT authentication, or Cloudinary integration. The upload flow is simulated in the browser and is not durable or suitable for production. The sign-in screen is a prototype, not real authentication. Do not deploy it as a production streaming or admin service.

## Features in this checkout

- Movie home, browse, details, watch, profile, and admin screens.
- Movie management UI for draft, published, processing, and failed states.
- Local file selection, drag-and-drop, validation, and simulated upload progress.
- In-memory catalogue updates across screens during the current page session.
- Responsive layouts and client-side movie filtering.

## Technology

- React 18
- TypeScript
- Vite
- Tailwind CSS 4
- React Router, Framer Motion, and Lucide icons

## Project structure

```text
src/
  * .frame/                    Screen components
  dPmSV3ukunS9n7ozaspkWU.frame/ Admin dashboard and upload UI
  shared/sinema/                Shared screens, movie data, and client helpers
  pZ8uLts2NEAX5GZBNPLxCo.prototype/ App entry and global styles
index.html
vite.config.ts
package.json
```

## Requirements and local development

Install Node.js (version supported by the installed Vite release), then run:

```sh
npm ci
npm run dev
```

Create a production build and serve it locally with:

```sh
npm run build
npm run preview
```

There are no environment variables required by the frontend prototype. No `.env.example` is included because there is no backend configuration in this checkout. Never put database passwords, JWT signing keys, or Cloudinary API secrets in frontend environment variables; frontend values are exposed to visitors.

## Admin and uploads

The admin dashboard is a UI prototype. Login is simulated, catalogue changes are held in browser memory, and selected media is represented by temporary browser object URLs. Data and uploaded media are lost when the page is reloaded or the browser session ends. The displayed progress does not represent a server upload.

## Backend, database, media, and API status

No backend source, API routes, API documentation, MySQL configuration/schema, or Cloudinary integration is included in this repository snapshot. Consequently, this frontend does not persist movie records, authenticate users, authorize admin operations, or publish movies to a public API.

Before production use, connect this frontend to a separately configured backend that enforces authentication and authorization, validates uploads server-side, stores movie metadata in a database, and uploads media through a provider using server-side secrets. Document and configure those services in their own backend project; do not commit real credentials or database dumps.

## Deployment

The current frontend can be built as a static Vite site with `npm run build`; the output is written to `dist/`. Deploying this prototype does not provide a backend, persistent storage, secure authentication, or streaming media delivery. Configure those services separately before presenting the application as production-ready.
