// Quick API test script
const ProfileService = require('./services/ProfileService');
const ProjectService = require('./services/ProjectService');

async function testSearch() {
  console.log('\n=== Testing Profile Search ===');
  const profileService = new ProfileService();
  
  try {
    // Test search without projectId
    const results = await profileService.searchProfiles('a', null);
    console.log('✅ Search results (no filter):', results.length, 'users');
    console.log('First result:', results[0]);
    
    // Test with projectId filter (use a UUID if you have one)
    // const filteredResults = await profileService.searchProfiles('a', 'some-project-uuid');
    // console.log('✅ Filtered results:', filteredResults.length, 'users');
  } catch (error) {
    console.error('❌ Search failed:', error.message);
  }
}

async function testGetCollaborators() {
  console.log('\n=== Testing Get Collaborators ===');
  const projectService = new ProjectService();
  
  try {
    // Replace with an actual project ID from your database
    // const collaborators = await projectService.getCollaborators('some-project-uuid');
    // console.log('✅ Collaborators:', collaborators);
    console.log('⚠️ Skipping - need actual project ID');
  } catch (error) {
    console.error('❌ Get collaborators failed:', error.message);
  }
}

async function runTests() {
  await testSearch();
  await testGetCollaborators();
  console.log('\n=== Tests Complete ===\n');
  process.exit(0);
}

runTests();
