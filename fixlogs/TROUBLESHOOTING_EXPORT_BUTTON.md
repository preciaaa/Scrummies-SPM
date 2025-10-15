# Troubleshooting: Export Button Not Showing

## Current Status
✅ API returns `role_id: 1` correctly  
❌ Button not showing in UI  
❌ Debug section not visible

## Most Likely Cause: Browser Cache

### Solution 1: Hard Refresh (Try This First)
1. **Windows/Linux**: Press `Ctrl + Shift + R` or `Ctrl + F5`
2. **Mac**: Press `Cmd + Shift + R`
3. This will force the browser to reload all JavaScript files

### Solution 2: Clear Browser Cache
1. Open DevTools (F12)
2. Right-click on the refresh button
3. Select "Empty Cache and Hard Reload"

### Solution 3: Verify the Code is Running
1. Open browser DevTools (F12)
2. Go to Console tab
3. Look for these logs when you load the Projects page:
   ```
   🔍 Loading current user...
   ✅ User loaded from sessionStorage: {...}
   🔍 Fetching full profile for user ID: ...
   📦 Full API response: {...}
   ✅ User profile loaded: { id: ..., fullname: ..., role_id: 1, isDirector: true }
   🔍 Checking director status: { userProfile: {...}, role_id: 1 }
   ```

### Solution 4: Check Vite Dev Server
If you're running a development server:

1. **Stop the frontend dev server** (if running)
2. **Clear Vite cache:**
   ```bash
   cd frontend
   rm -rf node_modules/.vite
   npm run dev
   ```

3. **Or restart with force:**
   ```bash
   cd frontend
   npm run dev -- --force
   ```

### Solution 5: Manual Debug
1. After hard refresh, you should see a **yellow debug box** at the top
2. If you don't see it, open Console and run:
   ```javascript
   // Check if component is loaded
   document.querySelector('.projects-container')
   
   // Check sessionStorage
   JSON.parse(sessionStorage.getItem('profile'))
   
   // Manual fetch
   fetch('http://localhost:5000/api/profiles/72555928-bcad-438e-a624-7911e2ed24d7')
     .then(r => r.json())
     .then(console.log)
   ```

### Solution 6: Check for JavaScript Errors
1. Open DevTools Console
2. Look for any red error messages
3. Common issues:
   - Syntax errors in Vue template
   - Import errors for jsPDF or XLSX
   - API endpoint not reachable

## What Should Happen

After hard refresh, you should see:

1. **Yellow debug box** at the top with:
   ```
   🔍 Debug Info:
   Current User ID: 72555928-bcad-438e-a624-7911e2ed24d7
   User Profile Loaded: Yes ✅
   User Profile Role ID: 1
   Is Director Check: Yes ✅
   Button Should Show: YES ✅
   [🔄 Refresh Profile] button
   ```

2. **Export button** in the header next to "Create Project"

## Testing the Refresh Button

If the debug box shows but role_id is "Not available":
1. Click the "🔄 Refresh Profile" button in the debug box
2. Watch the console for logs
3. The debug info should update

## Verify Backend is Running

Make sure backend server is running:
```bash
cd backend
npm start
```

Should see:
```
Server running on http://localhost:5000
```

## Check Network Tab

1. Open DevTools → Network tab
2. Refresh the page
3. Look for request: `profiles/72555928-bcad-438e-a624-7911e2ed24d7`
4. Check the response:
   ```json
   {
     "success": true,
     "profile": {
       "role_id": 1,
       ...
     }
   }
   ```

## Temporary Fix: Force Show Button

If nothing works, temporarily force the button to show for testing:

Edit `Projects.vue`, find this line:
```vue
<button 
  v-if="isDirector" 
```

Change to:
```vue
<button 
  v-if="true" 
```

This will always show the button regardless of role (for testing only!).

## Files to Check

1. `frontend/src/components/Projects.vue` - Should have the updated code
2. Check file modified timestamp - should be recent
3. If using Git: `git status` should show Projects.vue as modified

## Common Issues

### Issue: Old code still running
**Fix**: Hard refresh browser (Ctrl+Shift+R)

### Issue: API call fails
**Fix**: Check backend is running on port 5000

### Issue: sessionStorage empty
**Fix**: Log in again to populate sessionStorage

### Issue: role_id is null or undefined
**Fix**: Update database:
```sql
UPDATE profiles SET role_id = 1 WHERE id = '72555928-bcad-438e-a624-7911e2ed24d7';
```

### Issue: Vue not detecting changes
**Fix**: 
1. Save the file
2. Check terminal running `npm run dev` for errors
3. Hard refresh browser

## Quick Checklist

- [ ] Backend server running on port 5000
- [ ] Hard refresh browser (Ctrl+Shift+R)
- [ ] No errors in browser console
- [ ] sessionStorage has profile with id
- [ ] API returns role_id: 1
- [ ] Debug box visible on page
- [ ] Debug box shows "Is Director: Yes ✅"

If all checked and button still not showing, check:
- [ ] Browser DevTools → Elements → Search for "export-report-btn"
- [ ] If found but hidden: CSS issue
- [ ] If not found: Vue conditional rendering issue

## Last Resort

If nothing works:
1. Copy your current Projects.vue to a backup
2. Delete Projects.vue
3. Recreate it with the new code
4. Hard refresh browser

## Contact Points

Console log should show:
```
✅ User profile loaded: { id: ..., role_id: 1, isDirector: true }
```

If you see `isDirector: true` in the console but button doesn't show:
- This is a Vue reactivity issue
- Try clicking the "🔄 Refresh Profile" button
- Or add `this.$forceUpdate()` after setting userProfile
