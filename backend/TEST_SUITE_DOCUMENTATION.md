# Automated Test Suite Documentation

## Overview

This document describes the automated test suite created for the Scrummies SPM Projects functionality. The tests are based on four user stories and implemented using the Jest testing framework.

## Test Framework

- **Framework:** Jest 29.7.0
- **HTTP Testing:** Supertest 7.0.0
- **Test Type:** Integration tests with mocked dependencies
- **Environment:** Node.js

## Installation

### Install Test Dependencies

```bash
cd backend
npm install --save-dev jest supertest
```

The following dependencies have been added to `package.json`:
- `jest`: ^29.7.0 (Testing framework)
- `supertest`: ^7.0.0 (HTTP assertion library)

## Running Tests

### All Tests
```bash
npm test
```

### Watch Mode (runs tests on file changes)
```bash
npm run test:watch
```

### Coverage Report
```bash
npm run test:coverage
```

### Verbose Output
```bash
npm run test:verbose
```

### Specific Test File
```bash
npm test -- projectCreation.test.js
```

### Tests Matching Pattern
```bash
npm test -- --testNamePattern="duplicate"
```

## Test Structure

### Directory Organization
```
backend/
├── tests/
│   ├── integration/
│   │   ├── projectCreation.test.js       # User Story 1
│   │   ├── viewCollaborators.test.js     # User Story 2
│   │   ├── removeCollaborator.test.js    # User Story 3
│   │   └── inviteCollaborator.test.js    # User Story 4
│   ├── unit/                             # Unit tests (future)
│   ├── setup.js                          # Global test configuration
│   └── README.md                         # Test documentation
├── jest.config.js                        # Jest configuration
└── package.json                          # Updated with test scripts
```

## User Story Test Coverage

### User Story 1: Creating a New Project

**File:** `tests/integration/projectCreation.test.js`

**Scenario:** As a Manager, I want to be able to create a new project by specifying the project name, description, and collaborators.

**Acceptance Criteria Tested:**

1. **AC1: Project name and description fields are mandatory**
   - ✅ Returns 400 error when project name is missing
   - ✅ Returns 400 error when project name is empty string
   - ✅ Returns 400 error when description is missing
   - ✅ Returns 400 error when description is empty string

2. **AC2: System should check for duplicate project names**
   - ✅ Returns 409 conflict when project name already exists
   - ✅ Allows project creation when name is unique
   - ✅ Checks duplicates case-insensitively

3. **AC3: Error messages should be displayed for invalid inputs**
   - ✅ Returns descriptive error message for missing required fields
   - ✅ Returns error message when name exceeds maximum length
   - ✅ Returns error message for invalid collaborator IDs
   - ✅ Returns specific error message for database connection issues

4. **AC4: Confirmation message when project is successfully created**
   - ✅ Returns 201 status and project data on successful creation
   - ✅ Returns created project with all specified details
   - ✅ Includes created timestamp in success response

**Total Tests:** 14

---

### User Story 2: View Project Collaborator List

**File:** `tests/integration/viewCollaborators.test.js`

**Scenario:** As a Member/Contributor, I want to view a list of staff working on a project so that I can see the names and roles of everyone involved.

**Acceptance Criteria Tested:**

1. **AC1: Display a list of all collaborators assigned to the project**
   - ✅ Returns list of all project collaborators
   - ✅ Returns empty array when project has no collaborators
   - ✅ Includes project owner in the collaborators list
   - ✅ Returns 404 when project does not exist

2. **AC2: Show each collaborator's name**
   - ✅ Includes full_name field for each collaborator
   - ✅ Displays names in readable format
   - ✅ Handles names with special characters

3. **AC3: Show each collaborator's role on the project**
   - ✅ Includes role field for each collaborator
   - ✅ Displays different role types correctly
   - ✅ Displays role for owner as well

**Total Tests:** 10

---

### User Story 3: Remove a Collaborator from a Project

**File:** `tests/integration/removeCollaborator.test.js`

**Scenario:** As a Staff member, I want to be able to remove a collaborator from a project so that only relevant team members have access.

**Acceptance Criteria Tested:**

1. **AC1: Confirmation dialog appears before removing collaborator**
   - ✅ Requires explicit DELETE request to remove collaborator
   - ✅ Does not remove collaborator on GET request
   - ✅ Provides clear success message after removal

2. **AC2: System revokes collaborator's access to the project**
   - ✅ Successfully removes collaborator from project
   - ✅ Returns 404 when trying to remove non-existent collaborator
   - ✅ Returns 404 when project does not exist
   - ✅ Handles removal of multiple different collaborators
   - ✅ Verifies collaborator is actually removed from database

3. **AC3: Only the project owner can remove collaborators**
   - ✅ Allows project owner to remove collaborators
   - ✅ Denies non-owner from removing collaborators
   - ✅ Denies unauthenticated requests
   - ✅ Prevents owner from removing themselves
   - ✅ Verifies ownership before allowing removal

**Total Tests:** 13

---

### User Story 4: Invite a User to Collaborate on a Project

**File:** `tests/integration/inviteCollaborator.test.js`

**Scenario:** As a Staff member, I want to invite colleagues to collaborate on a project so that they can contribute to the work.

**Acceptance Criteria Tested:**

1. **AC1: Users can search for colleagues by name or email**
   - ✅ Searches for users by full name
   - ✅ Searches for users by email
   - ✅ Searches for users by partial name match
   - ✅ Returns empty array when no matches found
   - ✅ Filters search results by department
   - ✅ Handles case-insensitive search

2. **AC2: Invited collaborators appear in a pending list**
   - ✅ Successfully invites a collaborator to project
   - ✅ Tracks invitation status as pending
   - ✅ Prevents duplicate invitations to same user
   - ✅ Allows inviting multiple different users
   - ✅ Includes invited_by information in invitation

3. **AC3: Users receive an in-app notification when invited**
   - ✅ Creates notification when user is invited
   - ✅ Includes project details in notification
   - ✅ Handles notification creation failure gracefully
   - ✅ Sends notification to correct user

**Total Tests:** 15

---

## Total Test Coverage

- **Total Test Suites:** 4
- **Total Test Cases:** 52
- **Coverage Target:** 70% (branches, functions, lines, statements)

## Test Implementation Details

### Mocking Strategy

1. **Service Layer Mocking**
   - All service classes (`ProjectService`, `ProfileService`) are mocked
   - This isolates API layer testing from database operations
   - Allows testing of error scenarios without database

2. **Authentication Mocking**
   - `auth.authenticate` middleware is mocked in each test
   - Can simulate different user contexts (owner, member, unauthorized)
   - Tests can verify authorization logic

3. **Database Mocking**
   - Supabase client is globally mocked in `setup.js`
   - Prevents actual database calls during testing
   - Ensures tests are fast and repeatable

### Test Patterns

Each test file follows a consistent pattern:

```javascript
describe('User Story X: [Story Name]', () => {
  let app;

  beforeEach(() => {
    // Setup Express app
    app = express();
    app.use(express.json());
    
    // Mock authentication
    auth.authenticate = jest.fn((req, res, next) => {
      req.user = { id: 'test-user', email: 'test@test.com' };
      next();
    });
    
    // Mount routes
    app.use('/api/projects', projectsRouter);
    
    // Clear mocks
    jest.clearAllMocks();
  });

  describe('AC1: [Acceptance Criterion]', () => {
    it('should [expected behavior]', async () => {
      // Arrange: Setup test data and mocks
      // Act: Make HTTP request
      // Assert: Verify response
    });
  });
});
```

### Global Test Helpers

Available in `tests/setup.js`:

```javascript
// Create mock authenticated user
const mockUser = global.testHelpers.mockAuthUser('user-123', 'user@test.com');

// Create mock project
const mockProject = global.testHelpers.mockProject({ name: 'Custom Name' });

// Create mock profile
const mockProfile = global.testHelpers.mockProfile({ role: 'Manager' });

// Create mock collaborator
const mockCollaborator = global.testHelpers.mockCollaborator({ status: 'pending' });
```

## Configuration

### jest.config.js

Key configuration settings:

```javascript
{
  testEnvironment: 'node',           // Node.js test environment
  testMatch: ['**/tests/**/*.test.js'], // Test file pattern
  coverageThresholds: {              // Minimum coverage requirements
    global: {
      branches: 70,
      functions: 70,
      lines: 70,
      statements: 70
    }
  },
  setupFilesAfterEnv: ['<rootDir>/tests/setup.js'], // Global setup
  clearMocks: true,                  // Clear mocks between tests
  verbose: true                      // Detailed output
}
```

### Environment Variables

Tests run with `NODE_ENV=test` automatically set in `setup.js`.

## Best Practices Implemented

1. **AAA Pattern (Arrange-Act-Assert)**
   - Each test clearly separates setup, execution, and verification
   - Makes tests easier to read and maintain

2. **Descriptive Test Names**
   - Test names describe what is being tested
   - Uses "should" statements for clarity

3. **One Assertion Per Test**
   - Most tests focus on a single behavior
   - Makes failures easier to diagnose

4. **Isolation**
   - Tests don't depend on each other
   - Mock clearing between tests prevents state leakage

5. **Comprehensive Error Testing**
   - Tests both success and failure scenarios
   - Verifies error messages and status codes

6. **Integration Tests**
   - Each user story includes an integration test
   - Tests complete workflows end-to-end

## Running Tests in CI/CD

### GitHub Actions Example

```yaml
name: Backend Tests

on: [push, pull_request]

jobs:
  test:
    runs-on: ubuntu-latest
    
    steps:
      - uses: actions/checkout@v2
      
      - name: Setup Node.js
        uses: actions/setup-node@v2
        with:
          node-version: '18'
      
      - name: Install dependencies
        run: |
          cd backend
          npm install
      
      - name: Run tests
        run: |
          cd backend
          npm test
      
      - name: Generate coverage report
        run: |
          cd backend
          npm run test:coverage
      
      - name: Upload coverage
        uses: codecov/codecov-action@v2
        with:
          directory: ./backend/coverage
```

## Troubleshooting

### Common Issues

**Issue:** Tests fail with "Cannot find module" errors
- **Solution:** Check that relative paths in `require()` statements are correct
- Paths are relative to the test file location

**Issue:** Timeout errors
- **Solution:** Increase timeout in `jest.config.js` or individual tests
- Default timeout is 10000ms (10 seconds)

**Issue:** Mocks not working
- **Solution:** Ensure `jest.clearAllMocks()` is called in `beforeEach`
- Verify mock paths match actual module paths

**Issue:** Authentication failures
- **Solution:** Check that `auth.authenticate` is properly mocked
- Ensure `req.user` is set correctly

### Debug Mode

Run tests with Node debugger:
```bash
node --inspect-brk node_modules/.bin/jest --runInBand
```

## Future Enhancements

1. **Unit Tests**
   - Add unit tests for individual service methods
   - Test utility functions in isolation

2. **E2E Tests**
   - Add end-to-end tests with real database
   - Test complete user workflows

3. **Performance Tests**
   - Add load testing for API endpoints
   - Measure response times under load

4. **Frontend Tests**
   - Add Vue component tests using @vue/test-utils
   - Test UI interactions and state management

## Maintenance

### Updating Tests

When modifying the API:
1. Update relevant test files
2. Run tests to verify changes
3. Update coverage if needed
4. Document breaking changes

### Adding New Tests

1. Create test file in appropriate directory
2. Follow existing test patterns
3. Update this documentation
4. Ensure coverage thresholds are met

## Contact

For questions or issues with the test suite, please contact the development team.

---

**Last Updated:** January 2024  
**Test Framework Version:** Jest 29.7.0  
**Total Test Cases:** 52
