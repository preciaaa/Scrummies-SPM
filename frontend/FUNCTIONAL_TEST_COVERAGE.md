# Functional Test Coverage Report - Detailed Breakdown

**Generated:** November 3, 2025  
**Total Tests:** 295 passing across 7 test files  
**Overall Coverage:** 68.5% (Statements)

---

## 📊 All 16 Components with Functional Tests

### ❌ BELOW 70% - NEEDS IMPROVEMENT (3 files)

| File | Coverage | Uncovered Lines | Priority |
|------|----------|-----------------|----------|
| **Employees.vue** | 59.06% | 683-711, 883-1033, 1057, 1083 | 🔴 HIGH |
| **Reports.vue** | 58.38% | 2093-2205, 2222 | 🔴 HIGH |
| **TaskDetailsModal.vue** | 59.37% | 108-311, 320-338 | 🔴 HIGH |

---

### ✅ ABOVE 70% - GOOD COVERAGE (13 files)

| File | Coverage | Status |
|------|----------|--------|
| **Login.vue** | 100% | ⭐ Perfect! |
| **Notification.vue** | 99% | ⭐ Excellent! |
| **SignUp.vue** | 97.15% | ⭐ Excellent! |
| **TaskComments.vue** | 92.98% | ✅ Great! |
| **Projects.vue** | 87.77% | ✅ Great! |
| **createProjectModal.vue** | 85.27% | ✅ Great! |
| **TaskEditModal.vue** | 100% | ⭐ Perfect! |
| **TaskForm.vue** | 76.47% | ✅ Good |
| **TaskList.vue** | 70.47% | ✅ Good |
| **SubtaskList.vue** | 100% | ⭐ Perfect! |
| **collaboratorListModal.vue** | 55.73% | ⚠️ Close to 70% |
| **inviteCollaboratorModal.vue** | 51.55% | ⚠️ Needs work |
| **ExportProjectsOverview.vue** | 33.87% | ⚠️ Needs work |

---

## 📁 How to Navigate the HTML Report

The HTML report groups files by directory. Here's the structure:

```
components/                    64.32% overall
├── Employees.vue             59.06% ⬅️ CLICK TO VIEW
├── Login.vue                 100%   ⬅️ CLICK TO VIEW
├── Projects.vue              87.77% ⬅️ CLICK TO VIEW
├── Reports.vue               58.38% ⬅️ CLICK TO VIEW
└── SignUp.vue                97.15% ⬅️ CLICK TO VIEW

components/dashboard/          84.31% overall
├── SubtaskList.vue           100%   ⬅️ CLICK TO VIEW
├── TaskComments.vue          92.98% ⬅️ CLICK TO VIEW
├── TaskDetailsModal.vue      59.37% ⬅️ CLICK TO VIEW
├── TaskEditModal.vue         100%   ⬅️ CLICK TO VIEW
├── TaskForm.vue              76.47% ⬅️ CLICK TO VIEW
└── TaskList.vue              70.47% ⬅️ CLICK TO VIEW

components/notification/       99% overall
└── Notification.vue          99%    ⬅️ CLICK TO VIEW

components/project/            50.91% overall
├── collaboratorListModal.vue  55.73% ⬅️ CLICK TO VIEW
├── createProjectModal.vue     85.27% ⬅️ CLICK TO VIEW
├── ExportProjectsOverview.vue 33.87% ⬅️ CLICK TO VIEW
└── inviteCollaboratorModal.vue 51.55% ⬅️ CLICK TO VIEW
```

---

## 🎯 Priority Actions to Reach 70%

### Immediate Priority (Below 70%)

1. **Employees.vue** (59.06% → 70%)
   - Add tests for export functionality (lines 883-1033)
   - Test department filtering logic
   - Test team member fetching
   - **Gap:** +10.94% needed

2. **Reports.vue** (58.38% → 70%)
   - Add tests for report generation methods (lines 2093-2205)
   - Test report export functionality
   - **Gap:** +11.62% needed

3. **TaskDetailsModal.vue** (59.37% → 70%)
   - Add tests for modal interaction (lines 108-311, 320-338)
   - Test task detail methods
   - **Gap:** +10.63% needed

### Secondary Priority (Just above or below 70%)

4. **TaskForm.vue** (76.47%)
   - Already above 70%, but could improve (lines 490-491, 498-499)

5. **TaskList.vue** (70.47%)
   - Just above threshold, maintain coverage (lines 362-370, 379-398)

---

## 📝 Test File Inventory

| Test File | Tests | Components Tested |
|-----------|-------|-------------------|
| Profile.Functional.test.js | 63 | Employees.vue, SignUp.vue |
| Projects.Functional.test.js | 46 | Projects.vue, createProjectModal.vue |
| Auth.Functional.test.js | ? | Login.vue |
| Task.Functional.test.js | ? | TaskForm, TaskList, TaskDetailsModal, TaskEditModal, SubtaskList |
| Comment.Functional.test.js | ? | TaskComments.vue |
| Notification.Functional.test.js | ? | Notification.vue |
| Reports.Functional.test.js | ? | Reports.vue |

---

## 💡 Tips for Using the HTML Report

1. **Click on folder names** (components, components/dashboard, etc.) to expand them
2. **Click on individual files** to see line-by-line coverage with color coding:
   - ✅ **Green** = Code is covered by tests
   - ❌ **Red** = Code is NOT covered by tests
3. **Hover over line numbers** to see execution counts
4. **Use the breadcrumb navigation** at the top to navigate between directories

---

## 🔄 Regenerate Report

To regenerate this coverage report after adding new tests:

```bash
node node_modules\vitest\vitest.mjs run src/test/functional --coverage
```

Then open: `frontend/coverage/index.html`
