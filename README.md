## Environment & Secrets

Download/copy your environment files before running anything:

| File | Notes |
| --- | --- |
| `/.env` | Used by Docker Compose and functional tests. Include Supabase keys and shared config if you want `docker compose` to auto-populate containers. |
| `backend/.env` | Primary API config. Minimum keys: `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `PORT=5000`, `HOST=0.0.0.0`, `DATABASE_URL`, `TEST_DATABASE_URL` (for scripts), optional `REPORT_ORG_ALLOWED_DEPARTMENT`, `FUNCTIONAL_TEST_RESPONSE_TIMEOUT_MS`, `FUNCTIONAL_TEST_DEADLINE_TIMEOUT_MS`, `CORS_ORIGIN`. |
| `backend/.env.test` | Overrides for integration/unit tests. Points `TEST_DATABASE_URL` to an isolated database and can lower cron noise. |
| `frontend/.env` | Vite environment. Set `VITE_API_BASE_URL=http://localhost:5000/api`, `VITE_SUPABASE_URL`, and `VITE_SUPABASE_ANON_KEY`. |

## Installation & Local Development

1. **Install dependencies**

   ```sh
   npm install                     # root (Playwright + shared tooling)
   cd backend && npm install
   cd ../frontend && npm install
   ```

2. **Run the backend API**

   ```sh
   cd backend
   npm run dev       # nodemon + Express on http://localhost:5000
   # npm start       # production build
   ```

3. **Run the frontend**

   ```sh
   cd frontend
   npm run dev       # Vite dev server on http://localhost:5173
   npm run build     # production build in dist/
   npm run preview   # preview the built assets
   ```

## Testing Matrix

| Scope | Command(s) | Details |
| --- | --- | --- |
| Frontend unit/component | `cd frontend && npm run test` | Headless Vitest + Vue Test Utils suites under `src/test/components`. |
| Frontend watch/UI mode | `npm run test:watch`, `npm run test:ui` | Watcher or in-browser Vitest UI for debugging. |
| Frontend coverage | `npm run test:coverage` | Generates `frontend/coverage/` (open `start coverage\index.html`). Summary files live in `COVERAGE_SUMMARY.md` and `FUNCTIONAL_TEST_COVERAGE.md`. |
| Backend unit | `cd backend && npm run test` | Jest with `NODE_OPTIONS=--experimental-vm-modules`, includes services/controllers. |
| Backend coverage | `npm run test:coverage` | Outputs to `backend/coverage/lcov-report/index.html` (open with `start coverage\lcov-report\index.html`). |
| Backend integration | `npm run test:integration:prepare` -> `npm run test:integration` | Seeds Postgres, then runs suites in `backend/tests/integration`. `npm run test:integration:ci` chains both. |
| Backend cron verification | `npm run test:integration:reset` | Resets + re-runs integration tests, helpful when recurring/due task tables get dirty. |
| Functional API scripts | `node backend/scripts/testNotifications.js`, files in `backend/scripts/{service,controller}` | Targeted scripts for debugging notifications, controllers, and services. |
| Playwright end-to-end | From repo root:<br>`npm run test:functional`<br>`npm run test:functional:ui`<br>`npm run test:functional:headed`<br>`npm run test:functional:debug`<br>`npm run test:functional:report` | Tests live in `backend/scripts/functional`. Set `FRONTEND_URL`/`BACKEND_URL` if you do not use the default `http://localhost:{5173,5000}`. Reports go to `playwright-report/` and `test-results/results.json`. |

