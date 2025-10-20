# Functional Tests

This directory contains end-to-end functional tests for the Scrummies SPM application using Playwright.

## Overview

Functional tests verify complete user workflows and interactions with the application from a user's perspective. These tests:

- Test real user scenarios and user stories
- Interact with both frontend and backend
- Verify the complete application stack
- Ensure features work as expected in production-like environments

## Prerequisites

### 1. Install Playwright

```powershell
npm install --save-dev @playwright/test
npx playwright install
```

### 2. Install Playwright Browsers

```powershell
npx playwright install chromium firefox webkit
```

### 3. Test Environment Setup

- Backend server must be running on `http://localhost:5000`
- Frontend server must be running on `http://localhost:5173`
- Database must be populated with test users

### 4. Test User Accounts

Create the following test accounts in your database:

| Email | Password | Role | Purpose |
|-------|----------|------|---------|
| sarah.williams@company.com | testpassword123 | Director | Project Owner |
| jane.smith@company.com | testpassword123 | Employee | Collaborator |
| john.doe@company.com | testpassword123 | Employee | New Owner |

**Important:** Update the `TEST_USERS` object in test files with your actual test credentials.

## Running Tests

### Run All Functional Tests

```powershell
npx playwright test backend/scripts/functional/
```

### Run Specific Test File

```powershell
npx playwright test backend/scripts/functional/ProjectService.functional.test.js
```

### Run with UI Mode (Interactive)

```powershell
npx playwright test backend/scripts/functional/ --ui
```

### Run Specific Test by Name

```powershell
npx playwright test -g "should create a new project"
```

### Run in Headed Mode (See Browser)

```powershell
npx playwright test backend/scripts/functional/ --headed
```

### Run in Debug Mode

```powershell
npx playwright test backend/scripts/functional/ --debug
```

### Run on Specific Browser

```powershell
npx playwright test backend/scripts/functional/ --project=chromium
npx playwright test backend/scripts/functional/ --project=firefox
npx playwright test backend/scripts/functional/ --project=webkit
```

## Test Reports

### Generate HTML Report

```powershell
npx playwright test backend/scripts/functional/
npx playwright show-report
```

### View Last Test Results

```powershell
npx playwright show-report
```

## Configuration

### Environment Variables

Create a `.env.test` file in the root directory:

```env
FRONTEND_URL=http://localhost:5173
BACKEND_URL=http://localhost:5000
TEST_USER_EMAIL=sarah.williams@company.com
TEST_USER_PASSWORD=testpassword123
```

### Playwright Configuration

Create `playwright.config.js` in the root directory:

```javascript
import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './backend/scripts/functional',
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: 'html',
  use: {
    baseURL: 'http://localhost:5173',
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
    {
      name: 'firefox',
      use: { ...devices['Desktop Firefox'] },
    },
    {
      name: 'webkit',
      use: { ...devices['Desktop Safari'] },
    },
  ],
  webServer: [
    {
      command: 'cd backend && npm start',
      url: 'http://localhost:5000',
      reuseExistingServer: !process.env.CI,
    },
    {
      command: 'cd frontend && npm run dev',
      url: 'http://localhost:5173',
      reuseExistingServer: !process.env.CI,
    },
  ],
});
```

## Test Structure

### ProjectService.functional.test.js

Tests for project management features based on user stories:

1. **Create a New Project**
   - Create with valid title and description
   - Validation for empty title
   - Prevent duplicate project names

2. **View All User Projects**
   - Display owned projects
   - Display collaborated projects
   - Distinguish owner vs collaborator

3. **Invite Collaborators to Project**
   - Invite by email
   - Prevent duplicate invites
   - Send notifications to invited users

4. **Remove Collaborator from Project**
   - Remove collaborator
   - Update collaborator's project list
   - Handle task assignments

5. **Transfer Project Ownership**
   - Transfer to existing collaborator
   - Prevent transfer to non-collaborator
   - Update roles after transfer

6. **View Project Collaborators**
   - Display all collaborators
   - Show roles and status
   - Identify owner

7. **Update Project Details**
   - Edit title and description
   - Restrict editing to owner
   - Reflect changes immediately

8. **Delete Project**
   - Delete with confirmation
   - Prevent accidental deletion
   - Restrict to owner only

9. **Edge Cases and Error Handling**
   - Special characters in names
   - Long descriptions
   - Concurrent operations

10. **Performance and Scalability**
    - Handle many projects
    - Load time verification

## Best Practices

### 1. Use Data Test IDs

Add `data-testid` attributes to your components for reliable selectors:

```vue
<button data-testid="create-project-btn">Create Project</button>
```

Then in tests:
```javascript
await page.click('[data-testid="create-project-btn"]');
```

### 2. Wait for Actions to Complete

```javascript
await page.click('button:has-text("Save")');
await page.waitForTimeout(1000); // Wait for save to complete
await page.waitForLoadState('networkidle'); // Wait for network
```

### 3. Use Meaningful Test Data

```javascript
const projectTitle = `Test Project ${Date.now()}`; // Unique names
const description = 'Automated test - can be deleted';
```

### 4. Clean Up After Tests

```javascript
test.afterEach(async () => {
  // Clean up test data
  // Delete created projects
});
```

### 5. Handle Flaky Tests

```javascript
test.describe.configure({ retries: 2 }); // Retry flaky tests
```

## Troubleshooting

### Tests Fail with Timeout

- Increase timeout in test:
  ```javascript
  test('my test', async ({ page }) => {
    test.setTimeout(60000); // 60 seconds
  });
  ```

### Element Not Found

- Check if UI has loaded: `await page.waitForLoadState('networkidle')`
- Use more specific selectors
- Add `data-testid` attributes
- Check console for errors: `page.on('console', msg => console.log(msg.text()))`

### Login Fails

- Verify test user credentials are correct
- Check if users exist in database
- Ensure backend is running
- Check network tab for API errors

### Backend Not Running

```powershell
# Terminal 1 - Start backend
cd backend
npm start

# Terminal 2 - Start frontend  
cd frontend
npm run dev

# Terminal 3 - Run tests
npx playwright test
```

## Continuous Integration

### GitHub Actions Example

```yaml
name: Functional Tests

on: [push, pull_request]

jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      - uses: actions/setup-node@v3
        with:
          node-version: '20'
      - name: Install dependencies
        run: npm install
      - name: Install Playwright
        run: npx playwright install --with-deps
      - name: Run tests
        run: npx playwright test
      - name: Upload report
        if: always()
        uses: actions/upload-artifact@v3
        with:
          name: playwright-report
          path: playwright-report/
```

## Writing New Tests

### Template

```javascript
test.describe('User Story: [Story Name]', () => {
  /**
   * User Story: As a [role], I want to [action]
   * so that [benefit].
   * 
   * Acceptance Criteria:
   * - [Criterion 1]
   * - [Criterion 2]
   */

  test('should [expected behavior]', async ({ page }) => {
    // Arrange - Set up test data
    await loginUser(page, TEST_USERS.user.email, TEST_USERS.user.password);
    
    // Act - Perform action
    await page.click('button:has-text("Action")');
    
    // Assert - Verify result
    await expect(page.locator('text=Success')).toBeVisible();
  });
});
```

## Resources

- [Playwright Documentation](https://playwright.dev/docs/intro)
- [Playwright API Reference](https://playwright.dev/docs/api/class-playwright)
- [Playwright Best Practices](https://playwright.dev/docs/best-practices)
- [Test Selectors Guide](https://playwright.dev/docs/selectors)

## Support

For issues or questions:
1. Check this README
2. Review Playwright documentation
3. Check test output and screenshots
4. Contact the development team

## Maintenance

- Update test user credentials when they change
- Keep selectors up to date with UI changes
- Add new tests for new features
- Remove or update tests for deprecated features
- Run tests regularly to catch regressions
