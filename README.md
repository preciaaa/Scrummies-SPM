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
   npm run dev:test  # run test database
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


## Login Credentials
| fullname	| role_id |	department_id | email |	password |
| --- | :--- | --- | --- | --- |
| Jack Sim | 1 | 0 | jacksim@company.com | Jack123! |
| Derek Tan | 1 | 1 | derektan@company.com | Derek123! |
| Lisa Garcia | 2 | 1 | lisagarcia@company.com | Lisa123! |
| Robert Johnson | 3 | 1 | robertjohnson@company.com | Robert123! |
| Ernst Sim | 1 | 2 | ernstsim@company.com | Ernst123! |
| Mike Chen | 2 | 2 | mikechen@company.com | Mike123! |
| Sarah Williams | 3 | 2 | sarahwilliams@company.com | Sarah123! |
| Sally Loh | 1 | 3 | sallyloh@company.com | Sally123! |
| James Lee | 2 | 3 | jameslee@company.com | James123! |
| Harry Tan | 3 | 3 | harrytan@company.com | Harry123! |
| David Yap | 1 | 4 | davidyap@company.com | David123! |
| Cheryl Loh | 2 | 4 | cherylloh@company.com | Cheryl123! |
| Oscar Piastri | 3 | 4 | oscarpiastri@company.com | Oscar123! |
| Peter Yap | 1 | 5 | peteryap@company.com | Peter123! |
| John Doe | 2 | 5 | johndoe@company.com | John123! |
| Jane Smith | 3 | 5 | janesmith@company.com | Jane123! |
| Philip Lee | 1 | 6 | philiplee@company.com | Philip123! |
| Alex Albon | 2 | 6 | alexalbon@company.com | Alex123! |
| Carlos Sainz | 3 | 6 | carlossainz@company.com | Carlos123! |
| Eric Loh | 1 | 7 | ericloh@company.com | Eric123! |
| George Russell | 2 | 7 | georgerussell@company.com | George123! |
| Lucy Tan | 3 | 7 | lucytan@company.com | Lucy123! |