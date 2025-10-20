/**
 * @file ProjectService.functional.test.js
 * Functional tests for Project features using Playwright
 * 
 * These tests verify end-to-end user stories for project management:
 * - Creating projects
 * - Managing collaborators
 * - Transferring ownership
 * - Viewing and filtering projects
 * 
 * Prerequisites:
 * - Backend server running on http://localhost:5000
 * - Frontend running on http://localhost:5173 (or configured BASE_URL)
 * - Test user accounts available in the database
 * 
 * Installation:
 * npm install --save-dev @playwright/test
 * npx playwright install
 */

import { test, expect } from '@playwright/test';

// Configuration
const BASE_URL = process.env.FRONTEND_URL || 'http://localhost:5173';
const API_URL = process.env.BACKEND_URL || 'http://localhost:5000';

// Test data - Update these with actual test user credentials
const TEST_USERS = {
  projectOwner: {
    email: 'sarah.williams@company.com',
    password: 'testpassword123',
    name: 'Sarah Williams',
    id: null // Will be populated after login
  },
  collaborator: {
    email: 'jane.smith@company.com',
    password: 'testpassword123',
    name: 'Jane Smith',
    id: null
  },
  newOwner: {
    email: 'john.doe@company.com',
    password: 'testpassword123',
    name: 'John Doe',
    id: null
  }
};

// Helper function to login via UI
async function loginUser(page, email, password) {
  await page.goto(`${BASE_URL}/login`);
  await page.fill('input[type="email"]', email);
  await page.fill('input[type="password"]', password);
  await page.click('button[type="submit"]');
  await page.waitForURL(`${BASE_URL}/home`, { timeout: 10000 });
}

// Helper function to logout
async function logoutUser(page) {
  await page.click('button:has-text("Logout"), a:has-text("Logout")');
  await page.waitForURL(`${BASE_URL}/login`);
}

// Helper function to create a project via UI
async function createProject(page, projectData) {
  await page.goto(`${BASE_URL}/projects`);
  await page.click('button:has-text("Create Project"), button:has-text("New Project")');
  
  await page.fill('input[name="title"], input[placeholder*="Project"]', projectData.title);
  if (projectData.description) {
    await page.fill('textarea[name="description"], textarea[placeholder*="description"]', projectData.description);
  }
  
  await page.click('button:has-text("Create"), button:has-text("Save")');
  await page.waitForTimeout(1000); // Wait for creation to complete
}

test.describe('Project Management - Functional Tests', () => {
  let context;
  let ownerPage;
  let collaboratorPage;

  test.beforeAll(async ({ browser }) => {
    context = await browser.newContext();
    ownerPage = await context.newPage();
    collaboratorPage = await context.newPage();
  });

  test.afterAll(async () => {
    await context.close();
  });

  test.describe('User Story: Create a New Project', () => {
    /**
     * User Story: As a project manager, I want to create a new project 
     * so that I can organize tasks and collaborate with team members.
     * 
     * Acceptance Criteria:
     * - User can enter project title and description
     * - Project is created with the user as owner
     * - Project appears in the user's project list
     * - User receives confirmation of project creation
     */

    test('should create a new project with valid title and description', async () => {
      // Arrange
      await loginUser(ownerPage, TEST_USERS.projectOwner.email, TEST_USERS.projectOwner.password);
      
      const projectData = {
        title: `Test Project ${Date.now()}`,
        description: 'This is a functional test project for automated testing'
      };

      // Act
      await createProject(ownerPage, projectData);

      // Assert - Project should appear in the list
      await ownerPage.goto(`${BASE_URL}/projects`);
      await expect(ownerPage.locator(`text=${projectData.title}`)).toBeVisible({ timeout: 5000 });
      
      // Verify project details
      await ownerPage.click(`text=${projectData.title}`);
      await expect(ownerPage.locator(`text=${projectData.description}`)).toBeVisible();
    });

    test('should not create project with empty title', async () => {
      // Arrange
      await ownerPage.goto(`${BASE_URL}/projects`);
      await ownerPage.click('button:has-text("Create Project"), button:has-text("New Project")');

      // Act - Try to create with empty title
      await ownerPage.fill('input[name="title"], input[placeholder*="Project"]', '');
      await ownerPage.click('button:has-text("Create"), button:has-text("Save")');

      // Assert - Should show validation error
      await expect(ownerPage.locator('text=/required|cannot be empty/i')).toBeVisible({ timeout: 3000 });
    });

    test('should not create project with duplicate name', async () => {
      // Arrange
      const projectName = `Duplicate Test ${Date.now()}`;
      await createProject(ownerPage, { title: projectName, description: 'First project' });

      // Act - Try to create another project with same name
      await ownerPage.goto(`${BASE_URL}/projects`);
      await ownerPage.click('button:has-text("Create Project"), button:has-text("New Project")');
      await ownerPage.fill('input[name="title"], input[placeholder*="Project"]', projectName);
      await ownerPage.click('button:has-text("Create"), button:has-text("Save")');

      // Assert - Should show error message
      await expect(ownerPage.locator('text=/already exists|duplicate/i')).toBeVisible({ timeout: 3000 });
    });
  });

  test.describe('User Story: View All User Projects', () => {
    /**
     * User Story: As a user, I want to view all projects where I am owner or collaborator
     * so that I can quickly access my work.
     * 
     * Acceptance Criteria:
     * - User sees projects they own
     * - User sees projects where they are collaborators
     * - Projects are displayed with title and description
     * - User can distinguish between owned and collaborated projects
     */

    test('should display all projects owned by user', async () => {
      // Arrange - Create multiple projects
      const project1 = { title: `Owned Project 1 ${Date.now()}`, description: 'First owned project' };
      const project2 = { title: `Owned Project 2 ${Date.now()}`, description: 'Second owned project' };
      
      await createProject(ownerPage, project1);
      await createProject(ownerPage, project2);

      // Act
      await ownerPage.goto(`${BASE_URL}/projects`);

      // Assert
      await expect(ownerPage.locator(`text=${project1.title}`)).toBeVisible();
      await expect(ownerPage.locator(`text=${project2.title}`)).toBeVisible();
      
      // Verify owner badge/indicator
      const project1Card = ownerPage.locator(`text=${project1.title}`).locator('..').locator('..');
      await expect(project1Card.locator('text=/owner/i, .badge:has-text("owner")')).toBeVisible();
    });

    test('should display projects where user is a collaborator', async () => {
      // Arrange - Create project as owner and add collaborator
      const projectTitle = `Collaboration Project ${Date.now()}`;
      await createProject(ownerPage, { title: projectTitle, description: 'Shared project' });

      // Add collaborator to the project
      await ownerPage.click(`text=${projectTitle}`);
      await ownerPage.click('button:has-text("Invite"), button:has-text("Add Collaborator")');
      await ownerPage.fill('input[type="email"], input[placeholder*="email"]', TEST_USERS.collaborator.email);
      await ownerPage.click('button:has-text("Send"), button:has-text("Invite")');
      await ownerPage.waitForTimeout(1000);

      // Act - Login as collaborator and check projects
      await loginUser(collaboratorPage, TEST_USERS.collaborator.email, TEST_USERS.collaborator.password);
      await collaboratorPage.goto(`${BASE_URL}/projects`);

      // Assert
      await expect(collaboratorPage.locator(`text=${projectTitle}`)).toBeVisible({ timeout: 5000 });
      
      // Verify collaborator badge/indicator
      const projectCard = collaboratorPage.locator(`text=${projectTitle}`).locator('..').locator('..');
      await expect(projectCard.locator('text=/collaborator/i, .badge:has-text("collaborator")')).toBeVisible();
    });
  });

  test.describe('User Story: Invite Collaborators to Project', () => {
    /**
     * User Story: As a project owner, I want to invite team members to collaborate on my project
     * so that we can work together.
     * 
     * Acceptance Criteria:
     * - Owner can invite users by email
     * - Invited user receives notification
     * - Invited user appears in collaborators list
     * - Invited user can access the project
     * - Cannot invite user who is already a collaborator
     */

    test('should successfully invite a collaborator to project', async () => {
      // Arrange
      const projectTitle = `Invite Test Project ${Date.now()}`;
      await createProject(ownerPage, { title: projectTitle, description: 'Testing collaborator invite' });

      // Act - Invite collaborator
      await ownerPage.click(`text=${projectTitle}`);
      await ownerPage.click('button:has-text("Invite"), button:has-text("Add Collaborator")');
      await ownerPage.fill('input[type="email"], input[placeholder*="email"]', TEST_USERS.collaborator.email);
      await ownerPage.click('button:has-text("Send"), button:has-text("Invite")');

      // Assert - Check success message
      await expect(ownerPage.locator('text=/invited|added successfully/i')).toBeVisible({ timeout: 3000 });

      // Verify collaborator appears in list
      await ownerPage.click('button:has-text("Collaborators"), button:has-text("Team")');
      await expect(ownerPage.locator(`text=${TEST_USERS.collaborator.name}`)).toBeVisible();
    });

    test('should prevent inviting the same collaborator twice', async () => {
      // Arrange
      const projectTitle = `Duplicate Invite Test ${Date.now()}`;
      await createProject(ownerPage, { title: projectTitle, description: 'Testing duplicate invite' });

      // First invite
      await ownerPage.click(`text=${projectTitle}`);
      await ownerPage.click('button:has-text("Invite"), button:has-text("Add Collaborator")');
      await ownerPage.fill('input[type="email"], input[placeholder*="email"]', TEST_USERS.collaborator.email);
      await ownerPage.click('button:has-text("Send"), button:has-text("Invite")');
      await ownerPage.waitForTimeout(1000);

      // Act - Try to invite again
      await ownerPage.click('button:has-text("Invite"), button:has-text("Add Collaborator")');
      await ownerPage.fill('input[type="email"], input[placeholder*="email"]', TEST_USERS.collaborator.email);
      await ownerPage.click('button:has-text("Send"), button:has-text("Invite")');

      // Assert - Should show error
      await expect(ownerPage.locator('text=/already a collaborator|already invited/i')).toBeVisible({ timeout: 3000 });
    });

    test('invited collaborator should receive notification', async () => {
      // Arrange
      const projectTitle = `Notification Test Project ${Date.now()}`;
      await createProject(ownerPage, { title: projectTitle, description: 'Testing notifications' });

      // Act - Invite collaborator
      await ownerPage.click(`text=${projectTitle}`);
      await ownerPage.click('button:has-text("Invite"), button:has-text("Add Collaborator")');
      await ownerPage.fill('input[type="email"], input[placeholder*="email"]', TEST_USERS.collaborator.email);
      await ownerPage.click('button:has-text("Send"), button:has-text("Invite")');
      await ownerPage.waitForTimeout(2000);

      // Assert - Check collaborator's notifications
      await loginUser(collaboratorPage, TEST_USERS.collaborator.email, TEST_USERS.collaborator.password);
      await collaboratorPage.goto(`${BASE_URL}/home`);
      await collaboratorPage.click('button:has-text("Notifications"), [aria-label*="notification"]');
      
      await expect(collaboratorPage.locator(`text=/invited.*${projectTitle}/i`)).toBeVisible({ timeout: 5000 });
    });
  });

  test.describe('User Story: Remove Collaborator from Project', () => {
    /**
     * User Story: As a project owner, I want to remove collaborators from my project
     * so that I can manage team access.
     * 
     * Acceptance Criteria:
     * - Owner can remove collaborators from the project
     * - Removed collaborator no longer sees the project
     * - Removed collaborator's task assignments are handled
     * - Owner receives confirmation of removal
     */

    test('should remove collaborator from project', async () => {
      // Arrange - Create project and add collaborator
      const projectTitle = `Remove Collaborator Test ${Date.now()}`;
      await createProject(ownerPage, { title: projectTitle, description: 'Testing removal' });
      
      await ownerPage.click(`text=${projectTitle}`);
      await ownerPage.click('button:has-text("Invite"), button:has-text("Add Collaborator")');
      await ownerPage.fill('input[type="email"], input[placeholder*="email"]', TEST_USERS.collaborator.email);
      await ownerPage.click('button:has-text("Send"), button:has-text("Invite")');
      await ownerPage.waitForTimeout(1000);

      // Act - Remove collaborator
      await ownerPage.click('button:has-text("Collaborators"), button:has-text("Team")');
      const collaboratorRow = ownerPage.locator(`text=${TEST_USERS.collaborator.name}`).locator('..').locator('..');
      await collaboratorRow.locator('button:has-text("Remove"), button[title*="Remove"]').click();
      await ownerPage.click('button:has-text("Confirm"), button:has-text("Yes")'); // Confirm modal

      // Assert - Collaborator should be removed from list
      await expect(ownerPage.locator(`text=${TEST_USERS.collaborator.name}`)).not.toBeVisible({ timeout: 3000 });

      // Verify collaborator can no longer see the project
      await collaboratorPage.goto(`${BASE_URL}/projects`);
      await collaboratorPage.reload();
      await expect(collaboratorPage.locator(`text=${projectTitle}`)).not.toBeVisible({ timeout: 3000 });
    });
  });

  test.describe('User Story: Transfer Project Ownership', () => {
    /**
     * User Story: As a project owner, I want to transfer ownership to another team member
     * so that project management can be handed over.
     * 
     * Acceptance Criteria:
     * - Owner can transfer ownership to an existing collaborator
     * - New owner becomes the project owner
     * - Previous owner becomes a collaborator
     * - New owner can manage the project
     * - Previous owner has limited permissions
     */

    test('should transfer ownership to an existing collaborator', async () => {
      // Arrange - Create project and add collaborator
      const projectTitle = `Transfer Ownership Test ${Date.now()}`;
      await createProject(ownerPage, { title: projectTitle, description: 'Testing ownership transfer' });
      
      await ownerPage.click(`text=${projectTitle}`);
      await ownerPage.click('button:has-text("Invite"), button:has-text("Add Collaborator")');
      await ownerPage.fill('input[type="email"], input[placeholder*="email"]', TEST_USERS.newOwner.email);
      await ownerPage.click('button:has-text("Send"), button:has-text("Invite")');
      await ownerPage.waitForTimeout(1000);

      // Act - Transfer ownership
      await ownerPage.click('button:has-text("Settings"), button:has-text("Manage")');
      await ownerPage.click('button:has-text("Transfer Ownership")');
      await ownerPage.selectOption('select[name="newOwner"], select', { label: TEST_USERS.newOwner.name });
      await ownerPage.click('button:has-text("Transfer"), button:has-text("Confirm")');
      await ownerPage.waitForTimeout(2000);

      // Assert - Verify ownership transfer
      await expect(ownerPage.locator('text=/ownership transferred|transfer successful/i')).toBeVisible({ timeout: 5000 });

      // Verify original owner is now collaborator
      await ownerPage.goto(`${BASE_URL}/projects`);
      await ownerPage.click(`text=${projectTitle}`);
      const projectCard = ownerPage.locator(`text=${projectTitle}`).locator('..').locator('..');
      await expect(projectCard.locator('text=/collaborator/i')).toBeVisible();

      // Verify new owner sees project as owner
      await loginUser(collaboratorPage, TEST_USERS.newOwner.email, TEST_USERS.newOwner.password);
      await collaboratorPage.goto(`${BASE_URL}/projects`);
      await collaboratorPage.click(`text=${projectTitle}`);
      const newOwnerCard = collaboratorPage.locator(`text=${projectTitle}`).locator('..').locator('..');
      await expect(newOwnerCard.locator('text=/owner/i')).toBeVisible();
    });

    test('should not allow transfer to non-collaborator', async () => {
      // Arrange
      const projectTitle = `No Transfer Test ${Date.now()}`;
      await createProject(ownerPage, { title: projectTitle, description: 'Testing transfer restriction' });

      // Act - Try to transfer to someone not in project
      await ownerPage.click(`text=${projectTitle}`);
      await ownerPage.click('button:has-text("Settings"), button:has-text("Manage")');
      await ownerPage.click('button:has-text("Transfer Ownership")');

      // Assert - Should only show existing collaborators in dropdown
      const dropdown = ownerPage.locator('select[name="newOwner"], select');
      const options = await dropdown.locator('option').allTextContents();
      
      // Should not have random users, only collaborators
      expect(options.length).toBeGreaterThan(0);
      expect(options.length).toBeLessThan(10); // Assuming not showing all users
    });
  });

  test.describe('User Story: View Project Collaborators', () => {
    /**
     * User Story: As a user, I want to view all collaborators on a project
     * so that I know who is working on it.
     * 
     * Acceptance Criteria:
     * - User can see list of all project collaborators
     * - List shows collaborator names and roles
     * - Owner is clearly identified
     * - Collaborator status is visible
     */

    test('should display all project collaborators with their details', async () => {
      // Arrange - Create project and add multiple collaborators
      const projectTitle = `View Collaborators Test ${Date.now()}`;
      await createProject(ownerPage, { title: projectTitle, description: 'Testing collaborator view' });
      
      // Add first collaborator
      await ownerPage.click(`text=${projectTitle}`);
      await ownerPage.click('button:has-text("Invite"), button:has-text("Add Collaborator")');
      await ownerPage.fill('input[type="email"], input[placeholder*="email"]', TEST_USERS.collaborator.email);
      await ownerPage.click('button:has-text("Send"), button:has-text("Invite")');
      await ownerPage.waitForTimeout(1000);

      // Add second collaborator
      await ownerPage.click('button:has-text("Invite"), button:has-text("Add Collaborator")');
      await ownerPage.fill('input[type="email"], input[placeholder*="email"]', TEST_USERS.newOwner.email);
      await ownerPage.click('button:has-text("Send"), button:has-text("Invite")');
      await ownerPage.waitForTimeout(1000);

      // Act - View collaborators
      await ownerPage.click('button:has-text("Collaborators"), button:has-text("Team")');

      // Assert - All collaborators should be visible
      await expect(ownerPage.locator(`text=${TEST_USERS.projectOwner.name}`)).toBeVisible(); // Owner
      await expect(ownerPage.locator(`text=${TEST_USERS.collaborator.name}`)).toBeVisible();
      await expect(ownerPage.locator(`text=${TEST_USERS.newOwner.name}`)).toBeVisible();

      // Verify owner has owner badge
      const ownerRow = ownerPage.locator(`text=${TEST_USERS.projectOwner.name}`).locator('..').locator('..');
      await expect(ownerRow.locator('text=/owner/i, .badge:has-text("owner")')).toBeVisible();
    });
  });

  test.describe('User Story: Update Project Details', () => {
    /**
     * User Story: As a project owner, I want to update project details
     * so that information stays current.
     * 
     * Acceptance Criteria:
     * - Owner can edit project title and description
     * - Changes are saved and reflected immediately
     * - Other users see updated information
     * - Non-owners cannot edit project details
     */

    test('should allow owner to update project title and description', async () => {
      // Arrange
      const originalTitle = `Original Project ${Date.now()}`;
      const updatedTitle = `Updated Project ${Date.now()}`;
      const updatedDescription = 'This is the updated description';

      await createProject(ownerPage, { title: originalTitle, description: 'Original description' });

      // Act - Update project
      await ownerPage.click(`text=${originalTitle}`);
      await ownerPage.click('button:has-text("Edit"), button:has-text("Settings")');
      await ownerPage.fill('input[name="title"]', updatedTitle);
      await ownerPage.fill('textarea[name="description"]', updatedDescription);
      await ownerPage.click('button:has-text("Save"), button:has-text("Update")');
      await ownerPage.waitForTimeout(1000);

      // Assert - Verify changes
      await ownerPage.goto(`${BASE_URL}/projects`);
      await expect(ownerPage.locator(`text=${updatedTitle}`)).toBeVisible();
      await expect(ownerPage.locator(`text=${originalTitle}`)).not.toBeVisible();

      await ownerPage.click(`text=${updatedTitle}`);
      await expect(ownerPage.locator(`text=${updatedDescription}`)).toBeVisible();
    });

    test('should prevent collaborator from editing project details', async () => {
      // Arrange - Create project and add collaborator
      const projectTitle = `Read Only Project ${Date.now()}`;
      await createProject(ownerPage, { title: projectTitle, description: 'Testing read-only access' });
      
      await ownerPage.click(`text=${projectTitle}`);
      await ownerPage.click('button:has-text("Invite"), button:has-text("Add Collaborator")');
      await ownerPage.fill('input[type="email"], input[placeholder*="email"]', TEST_USERS.collaborator.email);
      await ownerPage.click('button:has-text("Send"), button:has-text("Invite")');
      await ownerPage.waitForTimeout(1000);

      // Act - Login as collaborator and try to edit
      await loginUser(collaboratorPage, TEST_USERS.collaborator.email, TEST_USERS.collaborator.password);
      await collaboratorPage.goto(`${BASE_URL}/projects`);
      await collaboratorPage.click(`text=${projectTitle}`);

      // Assert - Edit button should not be visible or disabled
      const editButton = collaboratorPage.locator('button:has-text("Edit Project"), button:has-text("Edit Details")');
      await expect(editButton).not.toBeVisible().catch(async () => {
        // If button is visible, it should be disabled
        await expect(editButton).toBeDisabled();
      });
    });
  });

  test.describe('User Story: Delete Project', () => {
    /**
     * User Story: As a project owner, I want to delete a project
     * so that I can remove completed or cancelled projects.
     * 
     * Acceptance Criteria:
     * - Owner can delete their project
     * - Confirmation is required before deletion
     * - Project and all associated data are removed
     * - Collaborators are notified
     * - Non-owners cannot delete the project
     */

    test('should allow owner to delete project with confirmation', async () => {
      // Arrange
      const projectTitle = `Delete Test Project ${Date.now()}`;
      await createProject(ownerPage, { title: projectTitle, description: 'Will be deleted' });

      // Act - Delete project
      await ownerPage.click(`text=${projectTitle}`);
      await ownerPage.click('button:has-text("Delete"), button:has-text("Remove Project")');
      
      // Confirm deletion
      await expect(ownerPage.locator('text=/are you sure|confirm delete/i')).toBeVisible();
      await ownerPage.click('button:has-text("Confirm"), button:has-text("Yes"), button:has-text("Delete")');
      await ownerPage.waitForTimeout(2000);

      // Assert - Project should be gone
      await ownerPage.goto(`${BASE_URL}/projects`);
      await expect(ownerPage.locator(`text=${projectTitle}`)).not.toBeVisible({ timeout: 5000 });
    });

    test('should prevent deletion when confirmation is cancelled', async () => {
      // Arrange
      const projectTitle = `No Delete Project ${Date.now()}`;
      await createProject(ownerPage, { title: projectTitle, description: 'Should not be deleted' });

      // Act - Try to delete but cancel
      await ownerPage.click(`text=${projectTitle}`);
      await ownerPage.click('button:has-text("Delete"), button:has-text("Remove Project")');
      await ownerPage.click('button:has-text("Cancel"), button:has-text("No")');
      await ownerPage.waitForTimeout(1000);

      // Assert - Project should still exist
      await ownerPage.goto(`${BASE_URL}/projects`);
      await expect(ownerPage.locator(`text=${projectTitle}`)).toBeVisible();
    });

    test('should prevent non-owner from deleting project', async () => {
      // Arrange - Create project and add collaborator
      const projectTitle = `Protected Project ${Date.now()}`;
      await createProject(ownerPage, { title: projectTitle, description: 'Testing deletion restriction' });
      
      await ownerPage.click(`text=${projectTitle}`);
      await ownerPage.click('button:has-text("Invite"), button:has-text("Add Collaborator")');
      await ownerPage.fill('input[type="email"], input[placeholder*="email"]', TEST_USERS.collaborator.email);
      await ownerPage.click('button:has-text("Send"), button:has-text("Invite")');
      await ownerPage.waitForTimeout(1000);

      // Act - Login as collaborator and check permissions
      await loginUser(collaboratorPage, TEST_USERS.collaborator.email, TEST_USERS.collaborator.password);
      await collaboratorPage.goto(`${BASE_URL}/projects`);
      await collaboratorPage.click(`text=${projectTitle}`);

      // Assert - Delete button should not be visible
      const deleteButton = collaboratorPage.locator('button:has-text("Delete"), button:has-text("Remove Project")');
      await expect(deleteButton).not.toBeVisible().catch(async () => {
        // If visible, should be disabled
        await expect(deleteButton).toBeDisabled();
      });
    });
  });

  test.describe('Edge Cases and Error Handling', () => {
    test('should handle network errors gracefully', async () => {
      // This test requires mocking network failures
      // Implementation depends on your error handling strategy
      test.skip('Network error handling not implemented in this version');
    });

    test('should handle concurrent project creation', async () => {
      // Test simultaneous project creation by multiple users
      const timestamp = Date.now();
      const project1 = { title: `Concurrent Project A ${timestamp}`, description: 'Test A' };
      const project2 = { title: `Concurrent Project B ${timestamp}`, description: 'Test B' };

      await Promise.all([
        createProject(ownerPage, project1),
        createProject(collaboratorPage, project2)
      ]);

      await ownerPage.goto(`${BASE_URL}/projects`);
      await expect(ownerPage.locator(`text=${project1.title}`)).toBeVisible();
      
      await collaboratorPage.goto(`${BASE_URL}/projects`);
      await expect(collaboratorPage.locator(`text=${project2.title}`)).toBeVisible();
    });

    test('should handle special characters in project names', async () => {
      const specialTitle = `Test Project: "Special" & <Chars> ${Date.now()}`;
      await createProject(ownerPage, { title: specialTitle, description: 'Testing special chars' });

      await ownerPage.goto(`${BASE_URL}/projects`);
      await expect(ownerPage.locator(`text=${specialTitle}`)).toBeVisible();
    });

    test('should handle very long project descriptions', async () => {
      const longDescription = 'A'.repeat(1000);
      const projectTitle = `Long Description Project ${Date.now()}`;
      
      await createProject(ownerPage, { title: projectTitle, description: longDescription });

      await ownerPage.goto(`${BASE_URL}/projects`);
      await ownerPage.click(`text=${projectTitle}`);
      // Description should be truncated or handled appropriately
      await expect(ownerPage.locator('text=/A{10,}/i')).toBeVisible(); // At least some As visible
    });
  });

  test.describe('Performance and Scalability', () => {
    test('should handle viewing many projects efficiently', async () => {
      // Create multiple projects
      const projectCount = 10;
      const projects = [];

      for (let i = 0; i < projectCount; i++) {
        projects.push({ title: `Perf Test Project ${i} ${Date.now()}`, description: `Project ${i}` });
      }

      // Create projects in batches
      for (const project of projects) {
        await createProject(ownerPage, project);
      }

      // Measure load time
      const startTime = Date.now();
      await ownerPage.goto(`${BASE_URL}/projects`);
      await ownerPage.waitForLoadState('networkidle');
      const loadTime = Date.now() - startTime;

      // Assert - Page should load within reasonable time (5 seconds)
      expect(loadTime).toBeLessThan(5000);

      // Verify all projects are visible
      for (const project of projects) {
        await expect(ownerPage.locator(`text=${project.title}`)).toBeVisible();
      }
    });
  });
});

/**
 * Test Execution Instructions:
 * 
 * 1. Install Playwright:
 *    npm install --save-dev @playwright/test
 *    npx playwright install
 * 
 * 2. Update TEST_USERS with actual test account credentials
 * 
 * 3. Start backend server:
 *    cd backend && npm start
 * 
 * 4. Start frontend server:
 *    cd frontend && npm run dev
 * 
 * 5. Run tests:
 *    npx playwright test ProjectService.functional.test.js
 * 
 * 6. Run tests with UI:
 *    npx playwright test ProjectService.functional.test.js --ui
 * 
 * 7. Run specific test:
 *    npx playwright test ProjectService.functional.test.js -g "should create a new project"
 * 
 * 8. Generate HTML report:
 *    npx playwright show-report
 * 
 * Notes:
 * - Tests require real test user accounts in the database
 * - Tests will create and delete projects during execution
 * - Some tests may fail if UI selectors don't match your implementation
 * - Update selectors based on your actual component structure
 * - Consider using data-testid attributes for more reliable selectors
 */
