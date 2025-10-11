# Backend Test Suite

This directory contains automated tests for the Scrummies SPM backend API, organized by test type and user stories.

## Directory Structure

```
tests/
├── integration/          # API integration tests
│   ├── projectCreation.test.js
│   ├── viewCollaborators.test.js
│   ├── removeCollaborator.test.js
│   └── inviteCollaborator.test.js
├── unit/                 # Unit tests for services and utilities
├── setup.js             # Jest setup and global test helpers
└── README.md            # This file
```

## User Stories Covered

### 1. Creating a New Project
**File:** `integration/projectCreation.test.js`

Tests the complete project creation workflow including:
- Mandatory field validation (name and description)
- Duplicate project name checking
- Error message display for invalid inputs
- Success confirmation messages

### 2. View Project Collaborator List
**File:** `integration/viewCollaborators.test.js`

Tests the collaborator viewing functionality:
- Display all project collaborators
- Show collaborator names
- Show collaborator roles

### 3. Remove a Collaborator from a Project
**File:** `integration/removeCollaborator.test.js`

Tests the collaborator removal workflow:
- Confirmation before removal
- Access revocation
- Owner-only permissions

### 4. Invite a User to Collaborate on a Project
**File:** `integration/inviteCollaborator.test.js`

Tests the invitation system:
- Search colleagues by name or email
- Pending invitation status
- In-app notifications

## Running Tests

### Run all tests
```bash
npm test
```

### Run tests in watch mode
```bash
npm run test:watch
```

### Run tests with coverage
```bash
npm run test:coverage
```

### Run specific test file
```bash
npm test -- projectCreation.test.js
```

### Run tests matching a pattern
```bash
npm test -- --testNamePattern="AC1"
```

## Test Environment

- **Framework:** Jest
- **HTTP Testing:** Supertest
- **Mocking:** Jest mocks for services and authentication
- **Environment:** Node.js test environment

## Writing Tests

### Test Structure
Each test file follows this structure:
1. User story description in header comments
2. Acceptance criteria as `describe` blocks
3. Individual test cases as `it` blocks
4. Integration tests for complete workflows

### Example Test
```javascript
describe('AC1: Field validation', () => {
  it('should return 400 error when name is missing', async () => {
    const response = await request(app)
      .post('/api/projects')
      .send({ description: 'Test' });

    expect(response.status).toBe(400);
    expect(response.body.error).toBeDefined();
  });
});
```

### Using Global Helpers
Test helpers are available globally:
```javascript
const mockUser = global.testHelpers.mockAuthUser();
const mockProject = global.testHelpers.mockProject({ name: 'Custom Name' });
```

## Coverage Goals

- **Branches:** 70%
- **Functions:** 70%
- **Lines:** 70%
- **Statements:** 70%

## Mocking Strategy

### Services
All service classes are mocked in integration tests to isolate API layer testing.

### Authentication
The `auth.authenticate` middleware is mocked to simulate authenticated requests.

### Database
Supabase client is mocked globally in `setup.js`.

## Best Practices

1. **Clear test names:** Use descriptive test names that explain what is being tested
2. **One assertion per test:** Focus each test on a single behavior
3. **AAA Pattern:** Arrange, Act, Assert
4. **Mock external dependencies:** Keep tests isolated and fast
5. **Clean up:** Use `beforeEach` and `afterEach` for setup/teardown

## Troubleshooting

### Tests failing due to authentication
Ensure `auth.authenticate` is properly mocked in `beforeEach`:
```javascript
auth.authenticate = jest.fn((req, res, next) => {
  req.user = { id: 'test-user', email: 'test@test.com' };
  next();
});
```

### Module not found errors
Check that paths in `require()` statements are correct relative to the test file location.

### Timeout errors
Increase timeout in individual tests or globally in `jest.config.js`:
```javascript
jest.setTimeout(15000);
```

## Continuous Integration

These tests are designed to run in CI/CD pipelines. Ensure the following:
- Set `NODE_ENV=test` environment variable
- Install all dev dependencies
- Run tests before deployment

## Contributing

When adding new features:
1. Write tests based on acceptance criteria
2. Follow existing test patterns
3. Maintain coverage thresholds
4. Update this README if adding new test categories
