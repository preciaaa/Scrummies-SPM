# Test Execution Scripts

Quick reference guide for running functional tests.

## Prerequisites

```powershell
# Install Playwright (first time only)
npm install --save-dev @playwright/test

# Install browsers (first time only)
npx playwright install
```

## Start Application Servers

### Option 1: Manual Start (Recommended for Development)

```powershell
# Terminal 1 - Backend
cd backend
npm start

# Terminal 2 - Frontend
cd frontend
npm run dev

# Terminal 3 - Run tests (from root directory)
npx playwright test
```

### Option 2: Docker Compose

```powershell
# Start all services
docker-compose up

# In another terminal, run tests
npx playwright test
```

## Basic Test Commands

### Run All Functional Tests

```powershell
npx playwright test backend/tests/functional/
```

### Run Specific Test File

```powershell
npx playwright test backend/tests/functional/ProjectService.functional.test.js
```

### Run Tests with UI Mode (Recommended for Debugging)

```powershell
npx playwright test --ui
```

### Run Tests in Headed Mode (See Browser Actions)

```powershell
npx playwright test --headed
```

### Run Tests in Debug Mode (Step Through Tests)

```powershell
npx playwright test --debug
```

## Advanced Commands

### Run Specific Test by Name Pattern

```powershell
# Run all tests matching "create"
npx playwright test -g "create"

# Run specific test
npx playwright test -g "should create a new project with valid title"
```

### Run Tests on Specific Browser

```powershell
npx playwright test --project=chromium
npx playwright test --project=firefox
npx playwright test --project=webkit
```

### Run Tests with Specific Number of Workers

```powershell
# Run sequentially (no parallel)
npx playwright test --workers=1

# Run with 4 parallel workers
npx playwright test --workers=4
```

### Generate and View HTML Report

```powershell
# Run tests and generate report
npx playwright test

# View report
npx playwright show-report
```

### Run Tests with Trace

```powershell
# Always record trace
npx playwright test --trace=on

# Record trace on first retry
npx playwright test --trace=on-first-retry

# View trace
npx playwright show-trace trace.zip
```

### Run Tests with Screenshots

```powershell
# Always take screenshots
npx playwright test --screenshot=on

# Only on failure
npx playwright test --screenshot=only-on-failure
```

### Run Tests with Video Recording

```powershell
# Always record video
npx playwright test --video=on

# Only on failure
npx playwright test --video=retain-on-failure
```

## Test Development Workflow

### 1. Write/Update Test

```powershell
# Open test file
code backend/tests/functional/ProjectService.functional.test.js
```

### 2. Run Test with UI Mode (Interactive)

```powershell
npx playwright test --ui
```

### 3. Debug Failing Test

```powershell
# Run specific test in debug mode
npx playwright test -g "test name" --debug
```

### 4. View Test Results

```powershell
npx playwright show-report
```

## Test Output and Reports

### Console Output

```powershell
# Verbose output
npx playwright test --reporter=list

# JSON output
npx playwright test --reporter=json

# Line-by-line output
npx playwright test --reporter=line
```

### Multiple Reporters

```powershell
npx playwright test --reporter=list,html,json
```

### Custom Reporter Output Location

```powershell
npx playwright test --reporter=html:custom-report/index.html
```

## Filtering and Selecting Tests

### Run Tests in Specific Directory

```powershell
npx playwright test backend/tests/functional/
```

### Run Tests Matching Pattern

```powershell
# Run all "create" tests
npx playwright test -g "create"

# Run all "User Story" tests
npx playwright test -g "User Story"

# Run all tests EXCEPT certain ones
npx playwright test -g "^(?!.*should fail)"
```

### Run Only Failed Tests from Last Run

```powershell
npx playwright test --last-failed
```

### Run Tests by Tag (if implemented)

```powershell
npx playwright test --grep @smoke
npx playwright test --grep @regression
```

## Performance and Optimization

### Measure Test Execution Time

```powershell
# Run with timing information
npx playwright test --reporter=list

# Generate performance report
npx playwright test --reporter=json > results.json
```

### Optimize Test Speed

```powershell
# Use more workers (if tests are independent)
npx playwright test --workers=4

# Run in parallel within files
npx playwright test --fully-parallel

# Skip browser download for faster CI
npx playwright install --with-deps chromium
```

## Continuous Integration

### GitHub Actions Command

```yaml
- name: Run Playwright tests
  run: npx playwright test
  
- name: Upload test results
  if: always()
  uses: actions/upload-artifact@v3
  with:
    name: playwright-report
    path: playwright-report/
```

### CI Environment Variables

```powershell
# Set CI flag
$env:CI = "true"
npx playwright test

# Use specific configuration
$env:PLAYWRIGHT_CONFIG = "playwright.ci.config.js"
npx playwright test
```

## Troubleshooting Commands

### Check Playwright Installation

```powershell
npx playwright --version
```

### List Available Browsers

```powershell
npx playwright install --dry-run
```

### Install Missing Dependencies

```powershell
npx playwright install-deps
```

### Clear Cache

```powershell
# Remove node_modules
Remove-Item -Recurse -Force node_modules

# Reinstall
npm install
npx playwright install
```

### Test Specific Configuration

```powershell
npx playwright test --config=playwright.config.js
```

### Show Available Projects

```powershell
npx playwright test --list
```

## Environment-Specific Commands

### Development

```powershell
# Run with UI for debugging
npx playwright test --ui --headed
```

### Staging

```powershell
# Run full test suite
$env:FRONTEND_URL = "https://staging.example.com"
$env:BACKEND_URL = "https://api-staging.example.com"
npx playwright test
```

### Production (Smoke Tests)

```powershell
# Run critical tests only
npx playwright test -g "@smoke"
```

## Quick Reference

| Command | Description |
|---------|-------------|
| `npx playwright test` | Run all tests |
| `npx playwright test --ui` | Open UI mode |
| `npx playwright test --debug` | Debug mode |
| `npx playwright test --headed` | Show browser |
| `npx playwright test -g "name"` | Run specific test |
| `npx playwright show-report` | View last report |
| `npx playwright codegen` | Generate test code |
| `npx playwright install` | Install browsers |

## Test Data Setup

Before running tests, ensure test users exist:

```sql
-- Create test users in Supabase
INSERT INTO profiles (id, email, fullname, role_id)
VALUES 
  ('uuid-1', 'sarah.williams@company.com', 'Sarah Williams', 'director-role-id'),
  ('uuid-2', 'jane.smith@company.com', 'Jane Smith', 'employee-role-id'),
  ('uuid-3', 'john.doe@company.com', 'John Doe', 'employee-role-id');
```

## Common Issues and Solutions

### Issue: "page.goto: net::ERR_CONNECTION_REFUSED"

**Solution:** Ensure servers are running
```powershell
# Check if backend is running
curl http://localhost:5000

# Check if frontend is running
curl http://localhost:5173
```

### Issue: "Timeout 30000ms exceeded"

**Solution:** Increase timeout
```javascript
test.setTimeout(60000); // In test file
```

Or via command line:
```powershell
npx playwright test --timeout=60000
```

### Issue: "Element not found"

**Solution:** Add wait conditions
```javascript
await page.waitForLoadState('networkidle');
await page.waitForSelector('text=Expected Text');
```

### Issue: Tests are flaky

**Solution:** Add retries
```powershell
npx playwright test --retries=2
```

## Next Steps

1. Review test output: `npx playwright show-report`
2. Add more test cases based on user stories
3. Update selectors if UI changes
4. Configure CI/CD pipeline
5. Document test data requirements

## Resources

- [Playwright Documentation](https://playwright.dev)
- [Project README](./README.md)
- [Test Files](./ProjectService.functional.test.js)
