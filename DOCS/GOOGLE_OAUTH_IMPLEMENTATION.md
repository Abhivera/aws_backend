# Google OAuth Implementation Guide

## Overview

This document provides a comprehensive guide to the Google OAuth implementation in the App Demo application. The system supports both direct Google OAuth and Cognito-hosted Google OAuth flows.

## Architecture

The Google OAuth implementation consists of three main components:

1. **Google OAuth Service** (`services/google-oauth.service.js`) - Direct Google OAuth integration
2. **Cognito Service** (`services/cognito.service.js`) - Cognito-hosted Google OAuth integration  
3. **Auth Controller** (`controllers/auth.controller.js`) - API endpoints for OAuth flows
4. **Frontend Integration** (`frontend/src/services/authService.js`) - Client-side OAuth handling

## Backend Implementation

### Google OAuth Service

The `GoogleOAuthService` class handles direct Google OAuth integration:

#### Key Methods

- `getGoogleAuthUrl(state)` - Generates Google OAuth authorization URL
- `exchangeCodeForTokens(code)` - Exchanges authorization code for tokens
- `getUserInfo(accessToken)` - Retrieves user information from Google
- `verifyIdToken(idToken)` - Verifies Google ID token
- `refreshAccessToken(refreshToken)` - Refreshes expired access tokens
- `revokeToken(token)` - Revokes tokens for logout

#### Configuration

Required environment variables:
```bash
GOOGLE_OAUTH_CLIENT_ID=your_google_client_id
GOOGLE_OAUTH_CLIENT_SECRET=your_google_client_secret
GOOGLE_OAUTH_REDIRECT_URI=http://localhost:5000/api/v1/auth/google/callback
```

### Cognito Service Google OAuth Methods

The `CognitoAuthService` class includes methods for Cognito-hosted Google OAuth:

#### Key Methods

- `getGoogleAuthUrl(state)` - Generates Cognito-hosted Google OAuth URL
- `exchangeCodeForTokens(code)` - Exchanges code for Cognito tokens
- `getUserInfo(accessToken)` - Retrieves user info from Cognito

#### Configuration

Required environment variables:
```bash
COGNITO_DOMAIN=your-domain.auth.us-east-1.amazoncognito.com
GOOGLE_OAUTH_REDIRECT_URI=http://localhost:5000/api/v1/auth/google/callback
COGNITO_USER_POOL_ID=your_user_pool_id
COGNITO_CLIENT_ID=your_cognito_client_id
```

## API Endpoints

### 1. Google Sign-In Initiation

**Endpoint:** `GET /api/v1/auth/google/signin`

**Description:** Initiates Google OAuth flow by generating authorization URL

**Request:**
```http
GET /api/v1/auth/google/signin
```

**Response:**
```json
{
  "success": true,
  "message": "Google OAuth authorization URL generated. You will be redirected directly to Google to select your account.",
  "data": {
    "authUrl": "https://accounts.google.com/o/oauth2/v2/auth?client_id=...&redirect_uri=...&response_type=code&scope=email%20profile%20openid&access_type=offline&prompt=select_account&include_granted_scopes=true&state=abc123",
    "state": "abc123",
    "accountSelection": true,
    "method": "direct_google_oauth"
  }
}
```

### 2. Google OAuth Callback

**Endpoint:** `GET /api/v1/auth/google/callback`

**Description:** Handles Google OAuth callback and creates/logs in user

**Request:**
```http
GET /api/v1/auth/google/callback?code=4/0AX4XfWh...&state=abc123
```

**Response:**
```json
{
  "success": true,
  "message": "Google sign-in successful",
  "data": {
    "user": {
      "id": 123,
      "email": "user@example.com",
      "fullName": "John Doe",
      "phoneNumber": "+1234567890",
      "isKycVerified": false,
      "status": "active",
      "emailVerifiedAt": "2024-01-15T10:30:00.000Z",
      "lastLoginAt": "2024-01-15T10:30:00.000Z",
      "roleId": 3,
      "cognitoSub": "cognito-user-sub",
      "createdAt": "2024-01-15T10:30:00.000Z",
      "updatedAt": "2024-01-15T10:30:00.000Z",
      "role": {
        "id": 3,
        "name": "Regular User",
        "type": "user",
        "description": "Regular user role",
        "is_active": true
      },
      "permissions": [
        {
          "id": 1,
          "resource": "profile",
          "action": "read"
        }
      ]
    },
    "googleOAuthTokens": {
      "accessToken": "ya29.a0AfH6SMC...",
      "idToken": "eyJhbGciOiJSUzI1NiIs...",
      "refreshToken": "1//04...",
      "tokenType": "Bearer",
      "expiresIn": 3600
    }
  }
}
```

## Frontend Implementation

### Auth Service Integration

The frontend `authService` provides methods for Google OAuth:

```javascript
// Initiate Google OAuth
const initiateGoogleAuth = async () => {
  try {
    await authService.googleSignIn();
    // User will be redirected to Google OAuth page
  } catch (error) {
    console.error('Google OAuth initiation failed:', error);
  }
};
```

### Auth Context Integration

The `AuthContext` manages authentication state:

```javascript
const { user, isAuthenticated, login, logout } = useAuth();

// After successful OAuth callback
if (response.data.success) {
  const { user, googleOAuthTokens } = response.data.data;
  login(
    googleOAuthTokens.accessToken,
    googleOAuthTokens.refreshToken,
    user
  );
}
```

## OAuth Flow Diagram

```mermaid
sequenceDiagram
    participant U as User
    participant F as Frontend
    participant B as Backend
    participant G as Google
    participant C as Cognito (Optional)

    U->>F: Click "Sign in with Google"
    F->>B: GET /auth/google/signin
    B->>F: Return authUrl
    F->>G: Redirect to Google OAuth
    G->>U: Show Google login page
    U->>G: Enter credentials
    G->>F: Redirect with authorization code
    F->>B: GET /auth/google/callback?code=...
    B->>G: Exchange code for tokens
    G->>B: Return access/refresh tokens
    B->>G: Get user info
    G->>B: Return user profile
    B->>B: Check waitlist approval
    B->>B: Create/update user account
    B->>F: Return user data + tokens
    F->>F: Store tokens in localStorage
    F->>U: Redirect to dashboard
```

## Security Considerations

### CSRF Protection
- State parameter is generated and validated to prevent CSRF attacks
- Random state tokens are created for each OAuth request

### Token Management
- Access tokens are stored securely in localStorage
- Refresh tokens are used to maintain session without re-authentication
- Tokens are automatically refreshed when expired

### Waitlist Integration
- Users must be approved in the waitlist before OAuth login
- Email verification is handled automatically for OAuth users
- Welcome emails are sent after successful OAuth registration

## Error Handling

### Common Error Scenarios

1. **User not in waitlist:**
```json
{
  "success": false,
  "message": "Your email is not on our waitlist. Please join the waitlist first.",
  "status": 403
}
```

2. **Waitlist not approved:**
```json
{
  "success": false,
  "message": "Your waitlist application is still pending approval. Please wait for approval before signing in.",
  "status": 403
}
```

3. **OAuth configuration error:**
```json
{
  "success": false,
  "message": "Google OAuth is not properly configured. Please check your environment variables.",
  "status": 500
}
```

## Testing

### Manual Testing Steps

1. **Test OAuth Initiation:**
   ```bash
   curl -X GET http://localhost:5000/api/v1/auth/google/signin
   ```

2. **Test OAuth Callback:**
   ```bash
   curl -X GET "http://localhost:5000/api/v1/auth/google/callback?code=test_code&state=test_state"
   ```

### Frontend Testing

```javascript
// Test OAuth initiation
const testGoogleAuth = async () => {
  try {
    const response = await authService.googleSignIn();
    console.log('OAuth URL generated:', response.data.authUrl);
  } catch (error) {
    console.error('OAuth test failed:', error);
  }
};
```

## Configuration Examples

### Development Environment

```bash
# .env
GOOGLE_OAUTH_CLIENT_ID=123456789-abcdefghijklmnop.apps.googleusercontent.com
GOOGLE_OAUTH_CLIENT_SECRET=GOCSPX-abcdefghijklmnopqrstuvwxyz
GOOGLE_OAUTH_REDIRECT_URI=http://localhost:5000/api/v1/auth/google/callback
```

### Production Environment

```bash
# .env
GOOGLE_OAUTH_CLIENT_ID=123456789-abcdefghijklmnop.apps.googleusercontent.com
GOOGLE_OAUTH_CLIENT_SECRET=GOCSPX-abcdefghijklmnopqrstuvwxyz
GOOGLE_OAUTH_REDIRECT_URI=https://yourdomain.com/api/v1/auth/google/callback
```

## Troubleshooting

### Common Issues

1. **"Google OAuth is not properly configured"**
   - Check environment variables are set correctly
   - Verify Google Cloud Console configuration

2. **"Invalid redirect URI"**
   - Ensure redirect URI matches exactly in Google Cloud Console
   - Check for trailing slashes or protocol mismatches

3. **"User not found in waitlist"**
   - Verify user email exists in waitlist_users table
   - Check waitlist approval status

### Debug Mode

Enable debug logging by setting:
```bash
NODE_ENV=development
```

This will log detailed OAuth flow information to the console.

## Best Practices

1. **Always validate state parameter** to prevent CSRF attacks
2. **Store tokens securely** using appropriate storage mechanisms
3. **Implement proper error handling** for all OAuth scenarios
4. **Use HTTPS in production** for secure token transmission
5. **Monitor OAuth usage** for security and performance insights
6. **Implement token refresh** to maintain user sessions
7. **Handle edge cases** like network failures and expired tokens

## Future Enhancements

1. **Multi-provider OAuth** - Support for additional OAuth providers
2. **OAuth scopes management** - Dynamic scope selection based on user needs
3. **Advanced security features** - Device fingerprinting, anomaly detection
4. **Analytics integration** - Track OAuth usage patterns and success rates
