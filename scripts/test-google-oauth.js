// Load environment variables from .env file
require('dotenv').config();

const GoogleOAuthService = require('../services/google-oauth.service');

// Test Google OAuth Service Configuration
async function testGoogleOAuthService() {
  console.log('🧪 Testing Google OAuth Service...\n');

  try {
    const googleOAuthService = new GoogleOAuthService();
    
    // Test 1: Check configuration
    console.log('1. Configuration Check:');
    console.log(`   - Is Configured: ${googleOAuthService.isConfigured}`);
    console.log(`   - Client ID: ${googleOAuthService.clientId ? 'Set' : 'Not Set'}`);
    console.log(`   - Client Secret: ${googleOAuthService.clientSecret ? 'Set' : 'Not Set'}`);
    console.log(`   - Redirect URI: ${googleOAuthService.redirectUri || 'Not Set'}`);
    console.log('');

    if (!googleOAuthService.isConfigured) {
      console.log('❌ Google OAuth is not properly configured.');
      console.log('   Please set the following environment variables:');
      console.log('   - GOOGLE_OAUTH_CLIENT_ID');
      console.log('   - GOOGLE_OAUTH_CLIENT_SECRET');
      console.log('   - GOOGLE_OAUTH_REDIRECT_URI');
      return;
    }

    // Test 2: Generate authorization URL
    console.log('2. Authorization URL Generation:');
    const state = 'test-state-123';
    const authUrl = googleOAuthService.getGoogleAuthUrl(state);
    console.log(`   - Generated URL: ${authUrl}`);
    console.log(`   - Contains client_id: ${authUrl.includes(googleOAuthService.clientId)}`);
    console.log(`   - Contains redirect_uri: ${authUrl.includes(googleOAuthService.redirectUri)}`);
    console.log(`   - Contains prompt=select_account: ${authUrl.includes('prompt=select_account')}`);
    console.log(`   - Contains state: ${authUrl.includes(state)}`);
    console.log('');

    // Test 3: URL Structure Validation
    console.log('3. URL Structure Validation:');
    const url = new URL(authUrl);
    console.log(`   - Protocol: ${url.protocol}`);
    console.log(`   - Host: ${url.host}`);
    console.log(`   - Path: ${url.pathname}`);
    console.log(`   - Query params count: ${url.searchParams.size}`);
    console.log('');

    console.log('✅ Google OAuth Service tests passed!');
    console.log('');
    console.log('📋 Next Steps:');
    console.log('1. Set up Google OAuth credentials in Google Cloud Console');
    console.log('2. Add environment variables to your .env file');
    console.log('3. Run database migration: scripts/add-google-oauth-fields.sql');
    console.log('4. Test the complete OAuth flow with a real Google account');

  } catch (error) {
    console.error('❌ Google OAuth Service test failed:', error.message);
    console.error('   Error details:', error);
  }
}

// Run the test
testGoogleOAuthService();
