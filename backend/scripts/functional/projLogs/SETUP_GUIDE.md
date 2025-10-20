# Playwright Installation and Setup Guide

## Step 1: Install Playwright

Run this command from the root directory of your project:

```powershell
npm install --save-dev @playwright/test
```

## Step 2: Install Browsers

```powershell
npx playwright install chromium
```

Or install all browsers:

```powershell
npx playwright install
```

## Step 3: Add Test Scripts to package.json

Add these scripts to your root `package.json`:

```json
{
  "scripts": {
    "test:functional": "playwright test backend/scripts/functional/",
    "test:functional:ui": "playwright test backend/scripts/functional/ --ui",
    "test:functional:headed": "playwright test backend/scripts/functional/ --headed",
    "test:functional:debug": "playwright test backend/scripts/functional/ --debug",
    "test:functional:report": "playwright show-report",
    "test:projects": "playwright test backend/scripts/functional/ProjectService.functional.test.js"
  }
}
```

## Step 4: Create Test Users in Database

You need to create test users in your Supabase database. Run these SQL commands in Supabase SQL Editor:

```sql
-- Note: Replace UUIDs with actual values from your auth.users table
-- These users must exist in auth.users first (create them via your signup page)

-- Update profiles with test data
UPDATE profiles 
SET fullname = 'Sarah Williams', role_id = (SELECT role_id FROM role WHERE name = 'Director' LIMIT 1)
WHERE email = 'sarah.williams@company.com';

UPDATE profiles 
SET fullname = 'Jane Smith', role_id = (SELECT role_id FROM role WHERE name = 'Employee' LIMIT 1)
WHERE email = 'jane.smith@company.com';

UPDATE profiles 
SET fullname = 'John Doe', role_id = (SELECT role_id FROM role WHERE name = 'Employee' LIMIT 1)
WHERE email = 'john.doe@company.com';
```

## Step 5: Update Test Configuration

Edit `backend/scripts/functional/ProjectService.functional.test.js` and update the `TEST_USERS` object with your actual test user credentials:

```javascript
const TEST_USERS = {
  projectOwner: {
    email: 'your-test-owner@company.com',
    password: 'your-test-password',
    name: 'Test Owner Name',
  },
  collaborator: {
    email: 'your-test-collaborator@company.com',
    password: 'your-test-password',
    name: 'Test Collaborator Name',
  },
  newOwner: {
    email: 'your-test-new-owner@company.com',
    password: 'your-test-password',
    name: 'Test New Owner Name',
  }
};
```

## Step 6: Start Your Application

Before running tests, start both backend and frontend servers:

### Terminal 1 - Backend
```powershell
cd backend
npm start
```

### Terminal 2 - Frontend
```powershell
cd frontend
npm run dev
```

## Step 7: Run Tests

### Terminal 3 - Tests

From the root directory:

```powershell
# Run all functional tests
npm run test:functional

# Run with UI mode (recommended for first time)
npm run test:functional:ui

# Run in headed mode (see browser actions)
npm run test:functional:headed

# Run specific test file
npm run test:projects
```

## Verification Steps

1. **Verify Installation:**
   ```powershell
   npx playwright --version
   ```

2. **Verify Servers are Running:**
   ```powershell
   # Check backend
   curl http://localhost:5000
   
   # Check frontend
   curl http://localhost:5173
   ```

3. **Verify Test Users:**
   - Try logging in manually with each test user
   - Ensure passwords are correct
   - Verify users have appropriate roles

4. **Run Sample Test:**
   ```powershell
   npx playwright test backend/scripts/functional/ProjectService.functional.test.js -g "should create a new project"
   ```

## Troubleshooting

### Error: "Cannot find module '@playwright/test'"

**Solution:** Install Playwright
```powershell
npm install --save-dev @playwright/test
```

### Error: "Executable doesn't exist"

**Solution:** Install browsers
```powershell
npx playwright install
```

### Error: "page.goto: net::ERR_CONNECTION_REFUSED"

**Solution:** Start servers
- Ensure backend is running on port 5000
- Ensure frontend is running on port 5173

### Error: "Timeout 30000ms exceeded"

**Solution:** Check server health
```powershell
# Test backend
curl http://localhost:5000/api/projects

# If servers are slow, increase timeout in playwright.config.js
```

### Error: Login fails during tests

**Solution:** Verify test users
- Check user exists in database
- Verify password is correct
- Try logging in manually first
- Check if users are active (not disabled)

## Next Steps

1. ✅ Install Playwright
2. ✅ Install browsers
3. ✅ Create test users
4. ✅ Update test configuration
5. ✅ Start servers
6. ✅ Run tests
7. 📝 Review test results: `npm run test:functional:report`
8. 📝 Fix any failing tests
9. 📝 Add more tests for additional features
10. 📝 Set up CI/CD integration

## Additional Resources

- **Playwright Documentation:** https://playwright.dev/docs/intro
- **Test Examples:** backend/scripts/functional/ProjectService.functional.test.js
- **Test Scripts Guide:** backend/scripts/functional/projLogs/TEST_SCRIPTS.md
- **Functional Tests README:** backend/scripts/functional/projLogs/README.md

## Support

If you encounter issues:

1. Check the error message carefully
2. Review this setup guide
3. Check Playwright documentation
4. Verify all prerequisites are met
5. Contact the development team

## Environment Variables (Optional)

Create a `.env.test` file in the root directory:

```env
FRONTEND_URL=http://localhost:5173
BACKEND_URL=http://localhost:5000
```

Then reference in tests:
```javascript
const BASE_URL = process.env.FRONTEND_URL || 'http://localhost:5173';
```

## CI/CD Integration (Future)

For automated testing in CI/CD:

```yaml
# .github/workflows/functional-tests.yml
name: Functional Tests
on: [push, pull_request]

jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      - uses: actions/setup-node@v3
      - run: npm install
      - run: npx playwright install --with-deps
      - run: npm run test:functional
      - uses: actions/upload-artifact@v3
        if: always()
        with:
          name: playwright-report
          path: playwright-report/
```

---

**Last Updated:** October 19, 2025  
**Playwright Version:** Latest  
**Compatible with:** Node.js 18+
