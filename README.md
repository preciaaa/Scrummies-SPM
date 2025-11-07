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
| Jack Sim | director | MD | jacksim@company.com | Jack123! |
| Derek Tan | director | Sales | derektan@company.com | Derek123! |
| Lisa Garcia | manager | Sales | lisagarcia@company.com | Lisa123! |
| Robert Johnson | employee | Sales | robertjohnson@company.com | Robert123! |
| Ernst Sim | director | Consultancy | ernstsim@company.com | Ernst123! |
| Mike Chen | manager | Consultancy | mikechen@company.com | Mike123! |
| Sarah Williams | employee | Consultancy | sarahwilliams@company.com | Sarah123! |
| Sally Loh | director | HR and Admin | sallyloh@company.com | Sally123! |
| James Lee | manager | HR and Admin | jameslee@company.com | James123! |
| Harry Tan | employee | HR and Admin | harrytan@company.com | Harry123! |
| David Yap | director | Finance | davidyap@company.com | David123! |
| Cheryl Loh | manager | Finance | cherylloh@company.com | Cheryl123! |
| Oscar Piastri | employee | Finance | oscarpiastri@company.com | Oscar1s3! |
| Peter Yap | director | IT | peteryap@company.com | Peter123! |
| John Doe | manager | IT | johndoe@company.com | John123! |
| Jane Smith | employee | IT | janesmith@company.com | Jane123! |
| Philip Lee | director | Engineering Operation | philiplee@company.com | Philip123! |
| Alex Albon | manager | Engineering Operation | alexalbon@company.com | Alex123! |
| Carlos Sainz | employee | Engineering Operation | carlossainz@company.com | Carlos123! |
| Eric Loh | director | System Solutioning | ericloh@company.com | Eric123! |
| George Russell | manager | System Solutioning | georgerussell@company.com | George123! |
| Lucy Tan | employee | System Solutioning | lucytan@company.com | Lucy123! |