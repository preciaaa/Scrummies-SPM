# Playwright Setup Fix - Resolution

## Problem
The error `"Requiring @playwright/test second time"` occurred because Playwright was installed in both:
- Root `node_modules/@playwright/test`
- Backend `node_modules/@playwright/test`

This caused a conflict where Playwright was being loaded twice.

## Solution Applied

### 1. Updated Root package.json
Added:
- `"type": "module"` - Enables ES modules
- `"name"` and `"version"` fields
- Test scripts for easy execution

### 2. Removed Playwright from Backend
Removed `@playwright/test` from `backend/package.json` devDependencies since functional tests run from the root level.

### 3. Cleaned Up Dependencies
Removed Playwright from backend node_modules to eliminate the duplicate installation.

## Verification

The tests are now properly detected:

```powershell
PS D:\GitHub\Scrummies-SPM> npx playwright test backend/scripts/functional/ --list
Listing tests:
Total: 22 tests in 1 file
```

## How to Run Tests Now

### From Root Directory (Recommended)

```powershell
# Navigate to root
cd d:\GitHub\Scrummies-SPM

# Run all functional tests
npm run test:functional

# Run with UI mode
npm run test:functional:ui

# Run in headed mode
npm run test:functional:headed

# Run specific test
npm run test:projects

# View report
npm run test:functional:report
```

### Or Use npx Directly

```powershell
# From root directory
cd d:\GitHub\Scrummies-SPM

npx playwright test backend/scripts/functional/
npx playwright test --ui
npx playwright show-report
```

## Important Notes

1. **Always run Playwright tests from the ROOT directory**, not from backend
2. Backend tests (Jest) still run from backend directory: `cd backend && npm test`
3. Functional tests are at root level, unit tests are in backend

## Project Structure

```
d:\GitHub\Scrummies-SPM\
├── package.json                    # ← Playwright installed here (root level)
├── playwright.config.js            # ← Playwright config (root level)
├── node_modules/
│   └── @playwright/                # ← Playwright here
├── backend/
│   ├── package.json                # ← Jest only (no Playwright)
│   ├── node_modules/
│   │   └── jest/                   # ← Jest here
│   └── scripts/
│       ├── functional/             # ← Functional tests (use root Playwright)
│       │   └── ProjectService.functional.test.js
│       └── service/                # ← Unit tests (use backend Jest)
└── frontend/
    ├── package.json                # ← Vitest for frontend tests
    └── src/test/
```

## Next Steps

1. ✅ **Fixed** - Dependencies cleaned up
2. ✅ **Fixed** - Tests are detected
3. **TODO** - Update test credentials in ProjectService.functional.test.js
4. **TODO** - Start backend and frontend servers
5. **TODO** - Run first test

## Running Your First Test

### Step 1: Start Servers

**Terminal 1 - Backend:**
```powershell
cd d:\GitHub\Scrummies-SPM\backend
npm start
```

**Terminal 2 - Frontend:**
```powershell
cd d:\GitHub\Scrummies-SPM\frontend
npm run dev
```

### Step 2: Update Test Users

Edit `backend/scripts/functional/ProjectService.functional.test.js` (lines 14-34) with your test user credentials.

### Step 3: Run Tests

**Terminal 3 - Tests:**
```powershell
cd d:\GitHub\Scrummies-SPM
npm run test:functional:ui
```

## Troubleshooting

### If you still get the duplicate error:

```powershell
# Remove all node_modules
Remove-Item -Recurse -Force node_modules
Remove-Item -Recurse -Force backend/node_modules
Remove-Item -Recurse -Force frontend/node_modules

# Reinstall from root
npm install

# Reinstall backend
cd backend
npm install

# Reinstall frontend
cd ../frontend
npm install

# Return to root for tests
cd ..
```

### If tests aren't found:

```powershell
# Make sure you're in root directory
cd d:\GitHub\Scrummies-SPM

# List tests to verify
npx playwright test --list

# Check config
npx playwright test --config=playwright.config.js --list
```

## Summary

✅ **Fixed** - Playwright no longer installed in two locations  
✅ **Fixed** - Configuration conflict resolved  
✅ **Fixed** - Tests are now detected (22 tests in 1 file)  
✅ **Ready** - Can now run tests from root directory  

The functional tests are now ready to run! Just make sure to:
1. Start your backend server
2. Start your frontend server
3. Update test user credentials
4. Run: `npm run test:functional:ui`

---

**Fixed:** October 19, 2025  
**Solution:** Single Playwright installation at root level  
**Status:** ✅ Resolved
