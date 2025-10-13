# Employee Export Reports Feature

## Overview
This document describes the implementation of the Employee Performance Report export feature in the `Employees.vue` component.

## Features Implemented

### 1. Role-Based Access Control
- **Only managers and above** can see and access the export button
- Uses the RBAC utility (`hasPermission`) to check for `VIEW_REPORTS` permission
- Button is hidden for employees, interns, and other roles without proper permissions

### 2. Export Button
- Clean, modern button with download icon
- Located in the header section of the Employees page
- Opens an export modal when clicked

### 3. Export Modal
Provides comprehensive options for generating reports:

#### Filters:
- **Date Range**: Filter tasks by start and end dates
- **Department**: Filter employees by department (optional)

#### Export Options:
- **Format**: Choose between PDF or XLSX (Excel)
- **Page Orientation** (PDF only): Portrait or Landscape
- **Custom File Name**: Optional custom filename (defaults to auto-generated name with date)

### 4. Report Contents
The generated report includes:

#### For Each Employee:
- Employee Name
- Role
- Department
- **Projected Tasks**: Tasks with status "To Do", "Pending", "Not Started"
- **In Progress Tasks**: Tasks with status "In Progress", "Ongoing"
- **Under Review Tasks**: Tasks with status "Under Review", "Review", "In Review"
- **Completed Tasks**: Tasks with status "Completed", "Done", "Finished"
- **Total Tasks**: Sum of all tasks

#### Summary Statistics:
- Total number of employees
- Total tasks in each category across all employees
- Grand total of all tasks

### 5. Export Formats

#### PDF Export:
- Professional layout with title and metadata
- Filters applied are shown in the header
- Auto-formatted table with striped rows
- Summary statistics section at the bottom
- Supports both portrait and landscape orientations
- Uses jsPDF and jsPDF-AutoTable libraries

#### XLSX Export:
- Excel-compatible spreadsheet format
- Includes report metadata and filters
- Formatted headers and data rows
- Summary statistics at the bottom
- Proper column widths for readability
- Uses XLSX (SheetJS) library

### 6. File Naming
- **Auto-generated**: `Employee_Performance_Report_YYYY-MM-DD.{pdf|xlsx}`
- **Custom**: User can specify a custom filename in the modal

### 7. User Feedback

#### Success Messages:
- "Report exported successfully!" - When data is available
- "Export completed successfully. No data available for the selected filters." - When filters result in no data

#### Error Messages:
- "Export failed. Please try again." - When export encounters an error
- Notifications appear as toast messages in the top-right corner
- Auto-dismiss after 5 seconds

### 8. Edge Cases Handled

✅ **Empty Report**: If filters result in no data, the report still exports with a message indicating no data is available

✅ **No Filters**: Can export all employees without any filters

✅ **Missing Task Data**: Handles employees with no tasks gracefully

✅ **Retry on Failure**: Shows error message with retry option

## Technical Implementation

### Dependencies Added:
```json
{
  "jspdf": "^2.x.x",
  "jspdf-autotable": "^3.x.x",
  "xlsx": "^0.18.x"
}
```

### Key Functions:

1. **`fetchEmployees()`**: Fetches all employee profiles from the API
2. **`fetchDepartments()`**: Fetches unique departments for filter dropdown
3. **`fetchAllEmployeeTasks()`**: Fetches tasks for all employees in parallel
4. **`filterTasksByDateRange()`**: Filters tasks based on date range
5. **`categorizeTasksByStatus()`**: Categorizes tasks by their status (projected, in progress, under review, completed)
6. **`generateReportData()`**: Generates the complete report data structure
7. **`exportAsPDF()`**: Exports report as PDF with formatting
8. **`exportAsXLSX()`**: Exports report as Excel spreadsheet
9. **`exportReport()`**: Main export orchestrator function

### API Endpoints Used:
- `GET /api/profiles` - Fetch all employee profiles
- `GET /api/tasks/userTasksIncludingCollaborator?userId={id}` - Fetch tasks for each employee

### State Management:
- Uses Vue 3 Composition API with `ref` and `computed`
- Integrates with existing `authStore` for user authentication
- Permission checks via RBAC utility

## User Story Acceptance Criteria

✅ Users can export the current on-screen generated summary in PDF and XLSX formats

✅ Exported report includes any filters applied (e.g., date range)

✅ Users can set page orientation format and custom file name

✅ System auto-fills default file name using report title and date

✅ Users can select the destination folder to save the file on the device

✅ A confirmation message appears upon export completion

✅ If export fails, an error message is shown with a retry option

✅ If the current report is empty with no data, export still succeeds, with an additional confirmation message stating no data available

## Usage

1. Navigate to the Employees page
2. Click the "Export Employee Reports" button (only visible to managers)
3. Configure filters (optional):
   - Set date range
   - Select department
4. Configure export options:
   - Choose format (PDF or XLSX)
   - Set page orientation (PDF only)
   - Enter custom filename (optional)
5. Click "Export Report"
6. The browser will download the file to the default downloads folder
7. A confirmation message will appear

## Future Enhancements (Optional)

- Add more filter options (role, specific employees)
- Include task priority breakdown
- Add charts/visualizations to PDF reports
- Email report functionality
- Schedule automated reports
- Export to additional formats (CSV, JSON)
- Custom report templates
