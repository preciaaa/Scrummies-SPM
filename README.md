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
# Depending on which folder you want to run your functional tests, cd into frontend/backend accordingly
cd frontend

# Running the test itself
npm run test

# Running normal coverage test
npm run test:coverage

# Running the coverage report in html
start frontend\coverage\index.html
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
