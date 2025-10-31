/**
 * Test script for Organization Summary Report API
 * 
 * To run this test:
 * 1. Make sure your backend server is running (npm start)
 * 2. Run: node test-organization-report.js
 * 
 * Requirements:
 * - A user with department_id = 3 (HR and Admin)
 * - Replace USER_ID below with an actual HR user ID from your database
 */

const TEST_CONFIG = {
  apiUrl: 'http://localhost:5000/api/reports/organization',
  
  hrUserId: '5136f61d-da03-4b0a-a191-0f90fb02530c',
  
  // Test date range (last 30 days)
  fromDate: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
  toDate: new Date().toISOString().split('T')[0],
  
  outputFormat: 'pdf'
};

async function testOrganizationReport() {
  console.log('🧪 Testing Organization Summary Report API\n');
  console.log('Configuration:');
  console.log('  API URL:', TEST_CONFIG.apiUrl);
  console.log('  HR User ID:', TEST_CONFIG.hrUserId);
  console.log('  Date Range:', `${TEST_CONFIG.fromDate} to ${TEST_CONFIG.toDate}`);
  console.log('  Output Format:', TEST_CONFIG.outputFormat);
  console.log('\n' + '='.repeat(60) + '\n');

  if (TEST_CONFIG.hrUserId === 'REPLACE_WITH_ACTUAL_HR_USER_ID') {
    console.error('❌ ERROR: Please update TEST_CONFIG.hrUserId with an actual HR user ID');
    console.log('\nTo find an HR user ID, run this query in your database:');
    console.log('  SELECT id, fullname FROM profiles WHERE department_id = 3;\n');
    return;
  }

  try {
    console.log('📡 Sending POST request to:', TEST_CONFIG.apiUrl);
    
    const requestBody = {
      fromDate: TEST_CONFIG.fromDate,
      toDate: TEST_CONFIG.toDate,
      outputFormat: TEST_CONFIG.outputFormat,
      requestingUserId: TEST_CONFIG.hrUserId
    };

    console.log('📦 Request Body:', JSON.stringify(requestBody, null, 2));
    console.log('\n⏳ Waiting for response...\n');

    const response = await fetch(TEST_CONFIG.apiUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(requestBody)
    });

    console.log('📥 Response Status:', response.status, response.statusText);

    const result = await response.json();

    if (!response.ok) {
      console.error('\n❌ Request Failed!');
      console.error('Error:', result.message || 'Unknown error');
      return;
    }

    console.log('\n✅ Request Successful!\n');
    console.log('='.repeat(60));
    console.log('ORGANIZATION SUMMARY REPORT RESULTS');
    console.log('='.repeat(60) + '\n');

    const data = result.data;

    // Executive Summary
    console.log('📊 EXECUTIVE SUMMARY');
    console.log('-'.repeat(60));
    console.log(`Total Employees:              ${data.executiveSummary.totalEmployees}`);
    console.log(`Total Projects:               ${data.executiveSummary.totalProjects}`);
    console.log(`Total Tasks:                  ${data.executiveSummary.totalTasks}`);
    console.log(`Completed Tasks:              ${data.executiveSummary.completedTasks}`);
    console.log(`In Progress Tasks:            ${data.executiveSummary.inProgressTasks}`);
    console.log(`Overdue Tasks:                ${data.executiveSummary.overdueTasks}`);
    console.log(`Completion Rate:              ${data.executiveSummary.completionRate}%`);
    console.log(`Avg Tasks per Employee:       ${data.executiveSummary.averageTasksPerEmployee}`);
    console.log('');

    // Department Breakdown
    console.log('🏢 DEPARTMENT BREAKDOWN');
    console.log('-'.repeat(60));
    if (data.departmentBreakdown.length > 0) {
      data.departmentBreakdown.forEach((dept, index) => {
        console.log(`\n${index + 1}. ${dept.name}`);
        console.log(`   Employees:         ${dept.employeeCount}`);
        console.log(`   Total Tasks:       ${dept.totalTasks}`);
        console.log(`   Completed:         ${dept.completedTasks}`);
        console.log(`   Completion Rate:   ${dept.completionRate}%`);
        console.log(`   Tasks/Employee:    ${dept.tasksPerEmployee}`);
      });
    } else {
      console.log('No department data available');
    }
    console.log('');

    // Employee Utilization
    console.log('👥 EMPLOYEE UTILIZATION ANALYSIS');
    console.log('-'.repeat(60));
    console.log(`Average Tasks per Employee:   ${data.employeeUtilization.averageTasksPerEmployee}`);
    console.log(`\nUnder-Utilized:               ${data.employeeUtilization.statistics.underUtilizedCount} (${data.employeeUtilization.statistics.underUtilizedPercentage}%)`);
    console.log(`Normal Workload:              ${data.employeeUtilization.statistics.normalCount} (${data.employeeUtilization.statistics.normalPercentage}%)`);
    console.log(`Overloaded:                   ${data.employeeUtilization.statistics.overloadedCount} (${data.employeeUtilization.statistics.overloadedPercentage}%)`);
    console.log('');

    // Project Portfolio
    console.log('📁 PROJECT PORTFOLIO');
    console.log('-'.repeat(60));
    console.log(`Total Projects:               ${data.projectPortfolio.summary.totalProjects}`);
    console.log(`Total Tasks (Projects):       ${data.projectPortfolio.summary.totalTasks}`);
    console.log(`Completed Tasks:              ${data.projectPortfolio.summary.totalCompleted}`);
    console.log(`Overall Completion Rate:      ${data.projectPortfolio.summary.completionRate}%`);
    
    if (data.projectPortfolio.projectsByDepartment.length > 0) {
      console.log('\nProjects by Department:');
      data.projectPortfolio.projectsByDepartment.forEach((dept, index) => {
        console.log(`  ${index + 1}. ${dept.departmentName}: ${dept.projectCount} projects`);
      });
    }
    console.log('');

    // Trends
    if (data.trends) {
      console.log('📈 PRODUCTIVITY TRENDS');
      console.log('-'.repeat(60));
      console.log(`Analysis Period:              ${data.trends.dateRangeDays} days`);
      console.log(`Total Tasks in Period:        ${data.trends.totalTasksInPeriod}`);
      console.log(`Most Active Day:              ${data.trends.peakActivityDays.mostActiveDay.day} (${data.trends.peakActivityDays.mostActiveDay.count} tasks)`);
      console.log('');
    } else {
      console.log('📈 PRODUCTIVITY TRENDS');
      console.log('-'.repeat(60));
      console.log('Trend data not available (requires 30+ day date range)');
      console.log('');
    }

    // Metadata
    console.log('='.repeat(60));
    console.log(`Report Generated At: ${new Date(data.generatedAt).toLocaleString()}`);
    console.log(`Generated For: ${data.generatedFor}`);
    console.log(`Date Range: ${data.filters.fromDate} to ${data.filters.toDate}`);
    console.log('='.repeat(60) + '\n');

    console.log('✅ Test completed successfully!');
    
  } catch (error) {
    console.error('\n❌ Test Failed!');
    console.error('Error:', error.message);
    console.error('\nStack:', error.stack);
  }
}

// Run the test
console.log('\n' + '='.repeat(60));
console.log('  ORGANIZATION SUMMARY REPORT API TEST');
console.log('='.repeat(60) + '\n');

testOrganizationReport().then(() => {
  console.log('\n' + '='.repeat(60));
  console.log('  TEST COMPLETED');
  console.log('='.repeat(60) + '\n');
});
