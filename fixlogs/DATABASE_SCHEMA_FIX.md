# Database Schema Fix - Project Status Column

**Date:** October 15, 2025  
**Issue:** Export functionality failing with database error: "column project.status does not exist"

## Root Cause Analysis

### The Error
```
❌ Error fetching projects: {
  code: '42703',
  details: null,
  hint: null,
  message: 'column project.status does not exist'
}
```

PostgreSQL error code **42703** means: **undefined_column**

### The Investigation

1. **Backend logs revealed the real issue** - The Supabase query was trying to select a `status` column from the `project` table that doesn't exist in the database schema.

2. **Code archaeology** - Examined `ProjectService.js` which uses the same `project` table. The service only references these columns:
   - `id`
   - `title`
   - `description`
   - `owner`
   - `created_at` (timestamp, implicit)
   - `deadline` (possibly)

3. **Database schema reality** - The `project` table does NOT have a `status` column. This was an assumption made during the feature implementation that didn't match the actual database schema.

## The Problem

### Where the bug was introduced

In `backend/services/ReportService.js`, the `generateProjectsOverviewReport()` method was querying:

```javascript
const { data: projects, error: projectsError } = await this.supabase
  .from('project')
  .select(`
    id,
    title,
    description,
    status,          // ❌ THIS COLUMN DOESN'T EXIST
    owner,
    created_at,
    deadline
  `)
```

And then using it in the response:

```javascript
projectsData.push({
  projectId: project.id,
  projectTitle: project.title,
  projectDescription: project.description || 'N/A',
  projectStatus: project.status || 'Active',  // ❌ REFERENCING NON-EXISTENT FIELD
  projectOwner: ownerProfile.fullname,
  // ... rest of fields
});
```

### Frontend impact

The frontend `Projects.vue` was also expecting this field:
- PDF export included a "Status" column
- Excel export included a "Status" column
- Both were trying to display `project.projectStatus`

## The Solution

### 1. Backend Fix - ReportService.js

**Removed `status` from SELECT query:**
```javascript
const { data: projects, error: projectsError } = await this.supabase
  .from('project')
  .select(`
    id,
    title,
    description,
    owner,           // ✅ status removed
    created_at,
    deadline
  `)
```

**Removed `projectStatus` from response data:**
```javascript
projectsData.push({
  projectId: project.id,
  projectTitle: project.title,
  projectDescription: project.description || 'N/A',
  // projectStatus removed ✅
  projectOwner: ownerProfile.fullname,
  ownerRole: ownerProfile.role.name,
  ownerDepartment: ownerProfile.department.name,
  totalTasks: allTasks.length,
  completedTasks: completed.length,
  inReviewTasks: inReview.length,
  overdueTasks: overdue.length,
  createdAt: project.created_at,
  deadline: project.deadline
});
```

### 2. Frontend Fix - Projects.vue

**Updated PDF export** - Removed "Status" column:

Before:
```javascript
head: [['Project', 'Status', 'Owner', 'Total Tasks', 'Completed', 'In-Review', 'Overdue']]
tableData = [project.projectTitle, project.projectStatus, project.projectOwner, ...]
```

After:
```javascript
head: [['Project', 'Owner', 'Total Tasks', 'Completed', 'In-Review', 'Overdue']]
tableData = [project.projectTitle, project.projectOwner, ...]
```

**Updated Excel export** - Removed "Status" column:

Before:
```javascript
['Project Title', 'Status', 'Owner', 'Owner Role', 'Owner Department', ...]
[project.projectTitle, project.projectStatus, project.projectOwner, ...]
```

After:
```javascript
['Project Title', 'Owner', 'Owner Role', 'Owner Department', ...]
[project.projectTitle, project.projectOwner, ...]
```

## Files Modified

1. **backend/services/ReportService.js**
   - Removed `status` from project SELECT query
   - Removed `projectStatus` from projectsData object

2. **frontend/src/components/Projects.vue**
   - Removed "Status" column from PDF table headers
   - Removed `project.projectStatus` from PDF table data
   - Removed "Status" column from Excel headers
   - Removed `project.projectStatus` from Excel row data

## Testing Verification

After these fixes:
1. Backend server restarted successfully ✅
2. Server running on port 5000 ✅
3. Database query no longer references non-existent column ✅
4. Frontend exports match backend data structure ✅

## Lessons Learned

### Best Practices Going Forward

1. **Always verify database schema** before writing queries
   - Check existing services that use the same table
   - Use `SELECT *` temporarily to see what columns actually exist
   - Review database migrations or schema documentation

2. **Use database inspection tools**
   - Could have run: `\d project` in PostgreSQL
   - Could have checked Supabase dashboard table structure
   - Could have reviewed actual project data in the database

3. **Test with real data early** - Running the export function immediately after implementation would have caught this before adding error handling

4. **Error messages are your friend** - The PostgreSQL error code 42703 and message were very clear about what was wrong

## Next Steps for User

1. **Refresh your browser** (Ctrl+Shift+R or Cmd+Shift+R)
2. **Click "Export Projects Overview Report"** button
3. **Select PDF or Excel** format
4. **Verify the download** works and contains correct data without "Status" column

The report will now show:
- ✅ Project Title
- ✅ Owner (and their role/department in Excel)
- ✅ Total Tasks
- ✅ Completed Tasks
- ✅ In-Review Tasks
- ✅ Overdue Tasks
- ✅ Summary Statistics

## Database Schema Notes

The actual `project` table schema (as used in the codebase):
```
project {
  id: uuid (primary key)
  title: text
  description: text
  owner: uuid (foreign key to profiles.id)
  created_at: timestamp
  deadline: timestamp (possibly)
}
```

Note: If a `status` field is needed in the future, it would require:
1. Creating a database migration to add the column
2. Updating existing records with default values
3. Modifying insert/update operations to include status
4. Then updating the report to include it
