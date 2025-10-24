/**
 * Comprehensive Email Templates Test Script
 * Tests all email types by sending them to a specific email address
 * 
 * Usage: node test-all-email-types.js
 */

require('dotenv').config();
const emailService = require('./Email');

// Configuration
const TEST_EMAIL = process.env.TEST_EMAIL;
const TEST_USER = {
  fullName: 'Abhijit Test User',
  email: TEST_EMAIL
};

// Test data
const TEST_DATA = {
  verificationToken: 'TEST_TOKEN_' + Math.random().toString(36).substring(7),
  otp: '123456',
  resetToken: 'RESET_TOKEN_' + Math.random().toString(36).substring(7),
  signupLink: `${process.env.FRONTEND_URL}`,
  password: 'TempPass123!',
  companyName: 'Test Company Ltd.',
  partnershipType: 'Strategic Partnership',
  roleName: 'Super Admin'
};

// Language options to test
const _LANGUAGES = ['en', 'ar'];

/**
 * Delay helper function
 */
const delay = (ms) => new Promise(resolve => setTimeout(resolve, ms));

/**
 * Test result tracking
 */
const testResults = {
  passed: [],
  failed: []
};

/**
 * Execute email test with error handling
 */
async function executeTest(testName, testFunction) {
  console.warn(`\n${'='.repeat(60)}`);
  console.warn(`🧪 Testing: ${testName}`);
  console.warn(`${'='.repeat(60)}`);
  
  try {
    await testFunction();
    console.warn(`✅ SUCCESS: ${testName}`);
    testResults.passed.push(testName);
  } catch (error) {
    console.error(`❌ FAILED: ${testName}`);
    console.error('Error details:', error.message);
    testResults.failed.push({ name: testName, error: error.message });
  }
  
  // Delay to avoid rate limiting
  await delay(2000);
}

/**
 * Test 1: Verification Email
 */
async function testVerificationEmail() {
  console.log('📧 Sending Verification Email (English)...');
  await emailService.sendVerificationEmail(
    TEST_EMAIL,
    TEST_USER.fullName,
    TEST_DATA.verificationToken,
    'en'
  );
  
  await delay(1000);
  
  console.log('📧 Sending Verification Email (Arabic)...');
  await emailService.sendVerificationEmail(
    TEST_EMAIL,
    TEST_USER.fullName,
    TEST_DATA.verificationToken,
    'ar'
  );
}

/**
 * Test 2: Welcome Email
 */
async function testWelcomeEmail() {
  console.log('📧 Sending Welcome Email (English)...');
  await emailService.sendWelcomeEmail(
    TEST_EMAIL,
    TEST_USER.fullName,
    'en'
  );
  
  await delay(1000);
  
  console.log('📧 Sending Welcome Email (Arabic)...');
  await emailService.sendWelcomeEmail(
    TEST_EMAIL,
    TEST_USER.fullName,
    'ar'
  );
}

/**
 * Test 3: Login OTP Email
 */
async function testLoginOtpEmail() {
  console.log('📧 Sending Login OTP Email (English)...');
  await emailService.sendLoginOtpEmail(
    TEST_EMAIL,
    TEST_USER.fullName,
    TEST_DATA.otp,
    'en'
  );
  
  await delay(1000);
  
  console.log('📧 Sending Login OTP Email (Arabic)...');
  await emailService.sendLoginOtpEmail(
    TEST_EMAIL,
    TEST_USER.fullName,
    TEST_DATA.otp,
    'ar'
  );
}

/**
 * Test 4: Password Reset Email
 */
async function testPasswordResetEmail() {
  console.log('📧 Sending Password Reset Email (English)...');
  await emailService.sendPasswordResetEmail(
    TEST_EMAIL,
    TEST_USER.fullName,
    TEST_DATA.resetToken,
    'en'
  );
  
  await delay(1000);
  
  console.log('📧 Sending Password Reset Email (Arabic)...');
  await emailService.sendPasswordResetEmail(
    TEST_EMAIL,
    TEST_USER.fullName,
    TEST_DATA.resetToken,
    'ar'
  );
}

/**
 * Test 7: Waitlist Approval with Signup Link
 */
async function testWaitlistApprovalEmail() {
  console.log('📧 Sending Waitlist Approval Email (English)...');
  await emailService.sendWaitlistApprovalWithSignupLink(
    TEST_EMAIL,
    TEST_USER.fullName,
    TEST_DATA.signupLink,
    30,
    'en'
  );
  
  await delay(1000);
  
  console.log('📧 Sending Waitlist Approval Email (Arabic)...');
  await emailService.sendWaitlistApprovalWithSignupLink(
    TEST_EMAIL,
    TEST_USER.fullName,
    TEST_DATA.signupLink,
    30,
    'ar'
  );
}

/**
 * Test 8: Waitlist Disapproval Email
 */
async function testWaitlistDisapprovalEmail() {
  console.log('📧 Sending Waitlist Disapproval Email (English)...');
  await emailService.sendWaitlistDisapprovalEmail(
    TEST_EMAIL,
    TEST_USER.fullName,
    'user',
    'en'
  );
  
  await delay(1000);
  
  console.log('📧 Sending Waitlist Disapproval Email (Arabic)...');
  await emailService.sendWaitlistDisapprovalEmail(
    TEST_EMAIL,
    TEST_USER.fullName,
    'user',
    'ar'
  );
}

// Removed tests for KYC and Partner emails (templates/methods no longer present)

/**
 * Test 11: Admin Password Email
 */
async function testAdminPasswordEmail() {
  console.log('📧 Sending Admin Password Email (English)...');
  await emailService.sendAdminCreatedPasswordEmail(
    TEST_EMAIL,
    TEST_USER.fullName,
    TEST_DATA.password,
    TEST_DATA.roleName,
    'en'
  );
  
  await delay(1000);
  
  console.log('📧 Sending Admin Password Email (Arabic)...');
  await emailService.sendAdminCreatedPasswordEmail(
    TEST_EMAIL,
    TEST_USER.fullName,
    TEST_DATA.password,
    TEST_DATA.roleName,
    'ar'
  );
}

/**
 * Test 12: Access Revocation Email
 */
async function testAccessRevocationEmail() {
  console.log('📧 Sending Access Revocation Email (English)...');
  await emailService.sendAccessRevocationEmail(
    TEST_EMAIL,
    TEST_USER.fullName,
    'en'
  );
  
  await delay(1000);
  
  console.log('📧 Sending Access Revocation Email (Arabic)...');
  await emailService.sendAccessRevocationEmail(
    TEST_EMAIL,
    TEST_USER.fullName,
    'ar'
  );
}

/**
 * Test 13: Access Restoration Email
 */
async function testAccessRestorationEmail() {
  console.log('📧 Sending Access Restoration Email (English)...');
  await emailService.sendAccessRestorationEmail(
    TEST_EMAIL,
    TEST_USER.fullName,
    'en'
  );
  
  await delay(1000);
  
  console.log('📧 Sending Access Restoration Email (Arabic)...');
  await emailService.sendAccessRestorationEmail(
    TEST_EMAIL,
    TEST_USER.fullName,
    'ar'
  );
}

/**
 * Print summary report
 */
function printSummaryReport() {
  console.log('\n\n');
  console.log('='.repeat(80));
  console.log('📊 EMAIL TESTING SUMMARY REPORT');
  console.log('='.repeat(80));
  console.log(`\n🎯 Target Email: ${TEST_EMAIL}`);
  console.log(`⏰ Test Completed: ${new Date().toLocaleString()}`);
  
  console.log(`\n✅ Passed Tests: ${testResults.passed.length}`);
  if (testResults.passed.length > 0) {
    testResults.passed.forEach((test, index) => {
      console.log(`   ${index + 1}. ${test}`);
    });
  }
  
  console.log(`\n❌ Failed Tests: ${testResults.failed.length}`);
  if (testResults.failed.length > 0) {
    testResults.failed.forEach((test, index) => {
      console.log(`   ${index + 1}. ${test.name}`);
      console.log(`      Error: ${test.error}`);
    });
  }
  
  const totalTests = testResults.passed.length + testResults.failed.length;
  const successRate = totalTests > 0 ? ((testResults.passed.length / totalTests) * 100).toFixed(2) : 0;
  
  console.log(`\n📈 Success Rate: ${successRate}% (${testResults.passed.length}/${totalTests})`);
  console.log('='.repeat(80));
  
  // Email count information
  const emailsPerTest = 2; // English and Arabic for each test
  const expectedTotalEmails = totalTests * emailsPerTest;
  const actualSentEmails = testResults.passed.length * emailsPerTest;
  
  console.log(`\n📨 Email Statistics:`);
  console.log(`   - Expected to send: ${expectedTotalEmails} emails`);
  console.log(`   - Successfully sent: ${actualSentEmails} emails`);
  console.log(`   - Languages tested: English (en), Arabic (ar)`);
  console.log('='.repeat(80));
}

/**
 * Main test execution
 */
async function runAllTests() {
  console.log('\n');
  console.log('█'.repeat(80));
  console.log('🚀 APP DEMO EMAIL TEMPLATES COMPREHENSIVE TEST SUITE');
  console.log('█'.repeat(80));
  console.log(`\n📧 Target Email: ${TEST_EMAIL}`);
  console.log(`🕐 Test Started: ${new Date().toLocaleString()}`);
  console.log(`🌍 Testing Languages: English (en), Arabic (ar)`);
  console.log(`⏱️  Estimated Time: ~3-4 minutes`);
  console.log('\n' + '█'.repeat(80) + '\n');

  // Select tests via TEST_EMAIL_TYPES env (comma-separated indexes) or run a default subset
  const selection = (process.env.TEST_EMAIL_TYPES || '3').split(',').map(s => s.trim());
  const tests = [
    ['1. Verification Email', testVerificationEmail],
    ['2. Welcome Email', testWelcomeEmail],
    ['3. Login OTP Email', testLoginOtpEmail],
    ['4. Password Reset Email', testPasswordResetEmail],
    ['5. Waitlist Approval Email', testWaitlistApprovalEmail],
    ['6. Waitlist Disapproval Email', testWaitlistDisapprovalEmail],
    ['7. Admin Password Email', testAdminPasswordEmail],
    ['8. Access Revocation Email', testAccessRevocationEmail],
    ['9. Access Restoration Email', testAccessRestorationEmail],
  ];

  for (const idx of selection) {
    const n = Number(idx);
    if (!Number.isFinite(n) || n < 1 || n > tests.length) continue;
    const [name, fn] = tests[n - 1];
     
    await executeTest(name, fn);
  }

  // Print summary
  printSummaryReport();
  
  // Exit with appropriate code
  process.exit(testResults.failed.length > 0 ? 1 : 0);
}

// Run tests if this script is executed directly
if (require.main === module) {
  runAllTests().catch((error) => {
    console.error('\n❌ FATAL ERROR:', error.message);
    console.error('Stack trace:', error.stack);
    process.exit(1);
  });
}

module.exports = {
  runAllTests,
  testResults
};

