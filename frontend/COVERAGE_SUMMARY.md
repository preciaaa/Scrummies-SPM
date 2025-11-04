# Coverage Report Summary - Functional Tests

**Generated:** November 3, 2025  
**Total Coverage:** 38.9%

## 📊 Files Below 70% Coverage (Need Improvement)

### Components (src/components)

| File | Coverage | Status | Priority |
|------|----------|--------|----------|
| **Employees.vue** | **59.06%** | 🟡 Needs +10.94% | HIGH |
| **Reports.vue** | **58.38%** | 🟡 Needs +11.62% | HIGH |
| **Activity.vue** | **0%** | 🔴 Critical | MEDIUM |
| **CalendarModal.vue** | **0%** | 🔴 Critical | MEDIUM |
| **Dashboard.vue** | **0%** | 🔴 Critical | HIGH |
| **Home.vue** | **0%** | 🔴 Critical | HIGH |
| **Landing.vue** | **0%** | 🔴 Critical | HIGH |
| **MiniCalendarWidget.vue** | **0%** | 🔴 Critical | LOW |
| **ProjectTeamCalendar.vue** | **0%** | 🔴 Critical | MEDIUM |
| **RoleAccessTest.vue** | **0%** | 🔴 Critical | LOW |
| **RoleTestWrapper.vue** | **0%** | 🔴 Critical | LOW |

### Dashboard Components (src/components/dashboard)

| File | Coverage | Status | Priority |
|------|----------|--------|----------|
| **TaskDetailsModal.vue** | **59.37%** | 🟡 Needs +10.63% | HIGH |
| **TaskList.vue** | **70.47%** | ✅ Above 70% | - |
| **ActivityLog.vue** | **0%** | 🔴 Critical | MEDIUM |
| **DeleteTaskModal.vue** | **0%** | 🔴 Critical | MEDIUM |
| **HeaderBar.vue** | **0%** | 🔴 Critical | MEDIUM |
| **ProjectsList.vue** | **0%** | 🔴 Critical | MEDIUM |
| **TaskSidebar.vue** | **0%** | 🔴 Critical | MEDIUM |
| **TaskStats.vue** | **0%** | 🔴 Critical | MEDIUM |
| **TeamTasks.vue** | **0%** | 🔴 Critical | MEDIUM |

### Project Components (src/components/project)

| File | Coverage | Status | Priority |
|------|----------|--------|----------|
| **ExportProjectsOverview.vue** | **33.87%** | 🔴 Needs +36.13% | HIGH |
| **collaboratorListModal.vue** | **55.73%** | 🟡 Needs +14.27% | MEDIUM |
| **inviteCollaboratorModal.vue** | **51.55%** | 🟡 Needs +18.45% | MEDIUM |
| **[id].vue** | **0%** | 🔴 Critical | HIGH |
| **projectView.vue** | **0%** | 🔴 Critical | MEDIUM |
| **viewProjectDetails.vue** | **0%** | 🔴 Critical | MEDIUM |

### Services & Utils (All at 0%)

| Category | Files | Status |
|----------|-------|--------|
| **Router** | index.js | 🔴 0% Coverage |
| **Services** | apiService.js, authStore.js, calendarService.js, supabase.js | 🔴 0% Coverage |
| **Utils** | rbac.js | 🔴 0% Coverage |
| **Views** | HomeView.vue, LoginView.vue, SignUpView.vue | 🔴 0% Coverage |
| **Calendar Views** | DepartmentCalendar.vue, PersonalCalendar.vue, TeamCalendar.vue | 🔴 0% Coverage |

## ✅ Files Above 70% Coverage (Good!)

| File | Coverage | Status |
|------|----------|--------|
| **Login.vue** | **100%** | ✅ Excellent |
| **SignUp.vue** | **97.15%** | ✅ Excellent |
| **Notification.vue** | **99%** | ✅ Excellent |
| **Projects.vue** | **87.77%** | ✅ Good |
| **createProjectModal.vue** | **85.27%** | ✅ Good |
| **TaskComments.vue** | **92.98%** | ✅ Excellent |
| **TaskForm.vue** | **76.47%** | ✅ Good |
| **TaskList.vue** | **70.47%** | ✅ Good |
| **SubtaskList.vue** | **100%** | ✅ Excellent |
| **TaskEditModal.vue** | **100%** | ✅ Excellent |

## 🎯 Priority Action Items

### Immediate (To reach 70% minimum)
1. **Employees.vue** - Add 11% more coverage (export, HR, team member features)
2. **Reports.vue** - Add 12% more coverage
3. **TaskDetailsModal.vue** - Add 11% more coverage
4. **Home.vue** - Create basic test suite
5. **Landing.vue** - Create basic test suite
6. **Dashboard.vue** - Create basic test suite

### High Priority (Critical Components)
- ExportProjectsOverview.vue (34% → 70%)
- collaboratorListModal.vue (56% → 70%)
- inviteCollaboratorModal.vue (52% → 70%)

### Medium Priority (0% Coverage)
- All Dashboard sub-components
- All Project detail components
- Calendar components

### Low Priority (Test/Debug Components)
- RoleAccessTest.vue
- RoleTestWrapper.vue

## 📂 HTML Coverage Report

The detailed HTML coverage report is available at:
```
frontend/coverage/index.html
```

Open this file in your browser to:
- View line-by-line coverage for each file
- See which specific lines are not covered
- Navigate through the codebase interactively
- Identify untested code paths

## 🔧 How to Generate Coverage Report

```bash
# Run all functional tests with coverage
npm run test:coverage -- src/test/functional

# Open HTML report
start coverage\index.html
```

## 📝 Current Test Files

1. **Profile.Functional.test.js** - 63 tests (Employees, SignUp)
2. **Auth.Functional.test.js** - Tests Login/SignUp components
3. **Task.Functional.test.js** - Tests Task components
4. **Projects.Functional.test.js** - 46 tests
5. **Comment.Functional.test.js** - Tests Comment functionality
6. **Notification.Functional.test.js** - Tests Notification component
7. **Reports.Functional.test.js** - Tests Reports component

**Total:** 295 tests passing ✅

---

**Next Steps:**
1. Open `coverage/index.html` to view detailed line-by-line coverage
2. Focus on bringing Employees.vue, Reports.vue, and TaskDetailsModal.vue above 70%
3. Create test suites for critical 0% coverage components (Home, Landing, Dashboard)
