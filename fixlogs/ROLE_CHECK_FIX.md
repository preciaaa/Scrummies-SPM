# Role-Based Access Fix for Projects Export Button

## Issue
The "Export Projects Overview Report" button was not visible because:
- `role_id` is not stored in sessionStorage
- The component was checking `currentUser.role_id` which doesn't exist in session data
- Need to fetch full profile from backend API to get `role_id`

## Solution

### What Changed
Modified `Projects.vue` to fetch the full user profile from the backend API using the user ID from sessionStorage.

### Implementation Details

#### 1. Added `userProfile` Data Property
```javascript
data() {
  return {
    // ... existing properties
    userProfile: null, // Full user profile with role_id
  }
}
```

#### 2. Updated `isDirector` Computed Property
```javascript
computed: {
  isDirector() {
    if (!this.userProfile) return false;
    console.log('🔍 Checking director status:', {
      userProfile: this.userProfile,
      role_id: this.userProfile.role_id
    });
    return this.userProfile.role_id === 1;
  }
}
```

#### 3. Added `fetchUserProfile()` Method
```javascript
async fetchUserProfile() {
  try {
    // Get user ID from sessionStorage
    const userStr = sessionStorage.getItem('profile');
    if (!userStr) {
      console.warn('⚠️ No user profile in sessionStorage');
      return;
    }

    const user = JSON.parse(userStr);
    const userId = user.id;

    if (!userId) {
      console.warn('⚠️ No user ID found in sessionStorage');
      return;
    }

    console.log('🔍 Fetching full profile for user ID:', userId);

    // Fetch full profile from backend API
    const response = await fetch(`/api/profiles/${userId}`);
    if (!response.ok) {
      throw new Error('Failed to fetch user profile');
    }

    const data = await response.json();
    if (data.success && data.profile) {
      this.userProfile = data.profile;
      console.log('✅ User profile loaded:', {
        id: this.userProfile.id,
        fullname: this.userProfile.fullname,
        role_id: this.userProfile.role_id
      });
    } else {
      console.warn('⚠️ Failed to load profile data:', data);
    }
  } catch (error) {
    console.error('❌ Error fetching user profile:', error);
  }
}
```

#### 4. Called in `mounted()` Hook
```javascript
mounted() {
  this.loadCurrentUser();
  this.fetchUserProfile(); // Fetch full profile with role_id
  this.fetchProjects();
}
```

#### 5. Added Debug Info (Temporary)
Added a debug section at the top of the page to help verify:
- User ID
- Profile loaded status
- Role ID value
- Is Director check result
- Button visibility status

## How It Works

### Flow:
1. Component mounts
2. `loadCurrentUser()` - Gets basic user info from sessionStorage
3. `fetchUserProfile()` - Calls API to get full profile including `role_id`
4. `isDirector` computed property checks if `userProfile.role_id === 1`
5. Button renders if user is a director

### API Call:
```http
GET /api/profiles/{userId}
```

### Expected Response:
```json
{
  "success": true,
  "profile": {
    "id": "user-id",
    "fullname": "John Doe",
    "role_id": 1,
    "department_id": 1,
    "email": "john@example.com",
    // ... other profile fields
  }
}
```

## Testing

### 1. Check Debug Info
The debug section shows:
- ✅ User ID from sessionStorage
- ✅ Whether profile is loaded
- ✅ The actual role_id value
- ✅ Director check result
- ✅ Button visibility

### 2. Check Console Logs
Look for these messages in browser console:
```
🔍 Loading current user...
✅ User loaded from sessionStorage: {...}
🔍 Fetching full profile for user ID: xxx
✅ User profile loaded: { id: xxx, fullname: xxx, role_id: 1 }
🔍 Checking director status: { userProfile: {...}, role_id: 1 }
```

### 3. Verify Button Appears
- If logged in as Director (role_id = 1): Button should be visible
- If logged in as other role: Button should NOT be visible

## Troubleshooting

### Button Still Not Visible?

1. **Check sessionStorage has user ID:**
   ```javascript
   // In browser console:
   JSON.parse(sessionStorage.getItem('profile'))
   // Should return object with 'id' property
   ```

2. **Check API endpoint works:**
   ```javascript
   // In browser console:
   fetch('/api/profiles/YOUR_USER_ID')
     .then(r => r.json())
     .then(console.log)
   // Should return profile with role_id
   ```

3. **Check role_id value:**
   - Look at debug section
   - Role ID should be `1` for directors
   - Role ID `2` = Manager, `3` = Employee, `4` = Intern

4. **Check Vue reactivity:**
   - Open Vue DevTools
   - Check component data: `userProfile` should have `role_id: 1`
   - Check computed: `isDirector` should be `true`

## Database Setup

Ensure the `profiles` table has the correct `role_id`:

```sql
-- Check your role_id
SELECT id, fullname, role_id FROM profiles WHERE id = 'your-user-id';

-- Update role_id to Director (if needed)
UPDATE profiles SET role_id = 1 WHERE id = 'your-user-id';
```

## Role IDs Reference
- `1` = Director (can see export button)
- `2` = Manager
- `3` = Employee  
- `4` = Intern

## Cleanup

Once verified working, remove the debug section:
```vue
<!-- Remove this entire div -->
<div v-if="userProfile" style="background: #f0f0f0; ...">
  ...debug info...
</div>
```

## Files Modified
- `frontend/src/components/Projects.vue`

## Security Note
This is frontend-only validation. For production, also add backend role verification in the `/api/reports/projects` endpoint to ensure only directors can access the data.
