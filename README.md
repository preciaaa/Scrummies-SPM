## Project Setup

```sh
npm install
```

### Compile and Hot-Reload for Development

```sh
npm run dev
```

### Compile and Minify for Production

```sh
npm run build
```

### Firebase Gmail Account Details

```sh
Email: spmscrummies@gmail.com
Password: scrummies@123
```

### Before running the docker file, remember to do the following:
```sh
# In the frontend folder, run 
npm install @supabase/supabase-js

Download and copy the .env file into the root folder and backend folder
Download and copy the frontend .env file into the frontend folder
```

### Install Calendar packages
```sh
npm install @fullcalendar/vue3 @fullcalendar/core @fullcalendar/daygrid @fullcalendar/timegrid @fullcalendar/interaction
```


### How to run the docker file (run all of these commands in the root directory)
```sh
docker compose build
# If the build command does not work, try the below:
# Build the production image
docker build -t scrummies-spm .

# Or using Docker Compose
docker-compose build

# After building the image, compose up
docker compose up

```

### Run functional tests
```sh
# Frontend tests
cd frontend
npm run test                  # Run tests (auto-exits after completion)
npm run test:watch            # Run tests in watch mode
npm run test:coverage         # Run tests with coverage report
start coverage\index.html     # View coverage report in browser

# Backend tests
cd backend
npm run test                  # Run all tests (auto-exits after completion)
npm run test:coverage         # Run tests with coverage report
start coverage\lcov-report\index.html     # View coverage report in browser
```

### Run backend integration tests
```sh
cd backend
npm install
# ensure TEST_DATABASE_URL points to your Postgres test database
npm run test:integration:prepare
# runs migrations + seeds then executes integration suite
npm run test:integration
# or run both sequentially in CI
npm run test:integration:ci
# include --reset to wipe integration tables before migrations (local only)
npm run test:integration:reset
```

- Covers task creation, collaborator invites/removals, reassignment permissions, and comment notifications end-to-end.
