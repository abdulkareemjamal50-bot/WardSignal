# WardSignal

**WardSignal** – civic infrastructure reporting & community accountability platform.

This repository is a monorepo that contains three connected experiences:

- **Resident Web** – public-facing website (`apps/resident-web`).
- **Agency/Admin Web** – staff operational dashboard (`apps/agency-web`).
- **Resident Mobile** – Expo React Native app (`packages/mobile`).

Shared libraries:

- `packages/api` – TypeScript Express/Fastify backend, Prisma ORM, PostgreSQL + PostGIS.
- `packages/design-system` – Tailwind‑CSS based UI component library (used by web and mobile).

## Quick Start (development)

```bash
# Clone the repo and install dependencies
git clone <repo-url>
cd WardSignal
npm install   # installs workspace root deps and all packages

# Start the backend API (default port 4000)
cd packages/api
npm run dev

# Start Resident Web
cd ../../apps/resident-web
npm run dev

# Start Agency Web (admin UI)
cd ../../apps/agency-web
npm run dev

# Start Mobile app (Expo)
cd ../../packages/mobile
npx expo start
```

## Project Structure

```
.
├─ apps/
│  ├─ resident-web/      # Next.js app for residents
│  └─ agency-web/        # Next.js app for agency staff
├─ packages/
│  ├─ api/               # Express/Fastify backend, Prisma schema
│  ├─ design-system/     # Tailwind component library
│  └─ mobile/            # Expo React Native app
├─ .gitignore
├─ package.json          # workspace config
├─ tsconfig.json         # base TypeScript config
├─ eslint.config.js
└─ prettier.config.cjs
```