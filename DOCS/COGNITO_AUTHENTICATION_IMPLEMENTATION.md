# AWS Cognito Authentication Implementation Guide

## Overview

This document provides a comprehensive guide to the AWS Cognito authentication implementation in the App Demo application. The system uses AWS Cognito for user management, authentication, and token generation.

## Architecture

The Cognito implementation consists of several key components:

1. **Cognito Service** (`services/cognito.service.js`) - Core Cognito integration
2. **Auth Service** (`services/auth.service.js`) - Business logic layer
3. **Auth Controller** (`controllers/auth.controller.js`) - API endpoints
4. **Frontend Integration** (`frontend/src/services/authService.js`) - Client-side integration

## Backend Implementation

### Cognito Service

The `CognitoAuthService` class handles all AWS Cognito operations:

#### Key Methods

- `createCognitoUser(email, fullName, phoneNumber)` - Creates user in Cognito
- `generateCognitoTokensAdmin(username, servicePassword)` - Generates authentication tokens
- `verifyCognitoToken(token)` - Verifies Cognito access tokens
- `refreshCognitoTokens(refreshToken, username)` - Refreshes expired tokens
- `sendCognitoOtp(email)` - Sends OTP for authentication
- `verifyCognitoOtp(email, otp)` - Verifies OTP and generates tokens
- `sendPasswordResetOtp(email)` - Sends password reset OTP
- `confirmPasswordReset(email, otp, newPassword)` - Confirms password reset

#### Configuration

Required environment variables:
```bash
COGNITO_USER_POOL_ID=us-east-1_XXXXXXXXX
COGNITO_CLIENT_ID=abcdefghijklmnopqrstuvwxyz
COGNITO_CLIENT_SECRET=your_cognito_client_secret
AWS_REGION=us-east-1
AWS_ACCESS_KEY_ID=your_aws_access_key
AWS_SECRET_ACCESS_KEY=your_aws_secret_key
```

## API Endpoints

### 1. User Registration

**Endpoint:** `POST /api/v1/auth/signup`

**Description:** Creates a new user account with Cognito integration

**Request Body:**
```json
{
  "email": "user@example.com",
  "fullName": "John Doe",
  "phoneNumber": "+1234567890",
  "password": "SecurePassword123!"
}
```

**Response:**
```json
{
  "success": true,
  "message": "Registration successful. Please check your email for verification code.",
  "data": {
    "message": "Registration successful. Please check your email for verification code.",
    "email": "user@example.com",
    "userId": 123
  }
}
```

### 2. Email Verification

**Endpoint:** `POST /api/v1/auth/verify-email`

**Description:** Verifies email using OTP and activates user account

**Request Body:**
```json
{
  "email": "user@example.com",
  "otp": "123456"
}
```

**Response:**
```json
{
  "success": true,
  "message": "Email verified successfully. You are now logged in.",
  "data": {
    "message": "Email verified and logged in successfully",
    "user": {
      "id": 123,
      "email": "user@example.com",
      "fullName": "John Doe",
      "phoneNumber": "+1234567890",
      "isKycVerified": false,
      "status": "active",
      "emailVerifiedAt": "2024-01-15T10:30:00.000Z",
      "roleId": 3,
      "cognitoSub": "cognito-user-sub-uuid",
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
    "cognitoTokens": {
      "accessToken": "eyJraWQiOiJ...",
      "idToken": "eyJraWQiOiJ...",
      "refreshToken": "eyJjdHkiOiJKV1QiLCJlbmMiOiJBMjU2R0NNIiwiYWxnIjoiUlNBLU9BRVAifQ...",
      "tokenType": "Bearer",
      "expiresIn": 3600
    }
  }
}
```

### 3. Send Login OTP

**Endpoint:** `POST /api/v1/auth/send-login-otp`

**Description:** Sends OTP to user's email for login

**Request Body:**
```json
{
  "email": "user@example.com"
}
```

**Response:**
```json
{
  "success": true,
  "message": "Authentication OTP sent successfully",
  "data": {
    "message": "Authentication OTP generated successfully",
    "email": "user@example.com"
  }
}
```

### 4. Verify Login OTP

**Endpoint:** `POST /api/v1/auth/verify-login-otp`

**Description:** Verifies OTP and logs in user

**Request Body:**
```json
{
  "email": "user@example.com",
  "otp": "123456"
}
```

**Response:**
```json
{
  "success": true,
  "message": "Login successful. Authentication tokens provided.",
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
      "cognitoSub": "cognito-user-sub-uuid",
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
    "cognitoTokens": {
      "accessToken": "eyJraWQiOiJ...",
      "idToken": "eyJraWQiOiJ...",
      "refreshToken": "eyJjdHkiOiJKV1QiLCJlbmMiOiJBMjU2R0NNIiwiYWxnIjoiUlNBLU9BRVAifQ...",
      "tokenType": "Bearer",
      "expiresIn": 3600
    }
  }
}
```

### 5. Password Login

**Endpoint:** `POST /api/v1/auth/signin-via-password`

**Description:** Authenticates user with email and password

**Request Body:**
```json
{
  "email": "user@example.com",
  "password": "SecurePassword123!"
}
```

**Response:**
```json
{
  "success": true,
  "message": "Login successful",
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
      "cognitoSub": "cognito-user-sub-uuid",
      "cognitoUsername": "user@example.com",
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
    "cognitoTokens": {
      "accessToken": "eyJraWQiOiJ...",
      "idToken": "eyJraWQiOiJ...",
      "refreshToken": "eyJjdHkiOiJKV1QiLCJlbmMiOiJBMjU2R0NNIiwiYWxnIjoiUlNBLU9BRVAifQ...",
      "tokenType": "Bearer",
      "expiresIn": 3600
    }
  }
}
```

### 6. Token Refresh

**Endpoint:** `POST /api/v1/auth/refresh-cognito`

**Description:** Refreshes expired Cognito tokens

**Request Body:**
```json
{
  "refreshToken": "eyJjdHkiOiJKV1QiLCJlbmMiOiJBMjU2R0NNIiwiYWxnIjoiUlNBLU9BRVAifQ..."
}
```

**Response:**
```json
{
  "success": true,
  "message": "Tokens refreshed successfully",
  "data": {
    "accessToken": "eyJraWQiOiJ...",
    "idToken": "eyJraWQiOiJ...",
    "refreshToken": "eyJjdHkiOiJKV1QiLCJlbmMiOiJBMjU2R0NNIiwiYWxnIjoiUlNBLU9BRVAifQ...",
    "tokenType": "Bearer",
    "expiresIn": 3600
  }
}
```

### 7. Password Reset - Send OTP

**Endpoint:** `POST /api/v1/auth/send-password-reset-otp`

**Description:** Sends OTP for password reset

**Request Body:**
```json
{
  "email": "user@example.com"
}
```

**Response:**
```json
{
  "success": true,
  "message": "Password reset OTP sent successfully",
  "data": {
    "message": "Password reset OTP sent to email",
    "email": "user@example.com"
  }
}
```

### 8. Password Reset - Confirm

**Endpoint:** `POST /api/v1/auth/confirm-password-reset`

**Description:** Confirms password reset with OTP

**Request Body:**
```json
{
  "email": "user@example.com",
  "otp": "123456",
  "newPassword": "NewSecurePassword123!"
}
```

**Response:**
```json
{
  "success": true,
  "message": "Password reset successfully",
  "data": {
    "message": "Password reset successfully",
    "email": "user@example.com"
  }
}
```

## Frontend Implementation

### Auth Service Integration

The frontend `authService` provides methods for Cognito authentication:

```javascript
// User registration
const signup = async (userData) => {
  try {
    const response = await authService.signup(userData);
    return response.data;
  } catch (error) {
    throw error;
  }
};

// Email verification
const verifyEmail = async (email, otp) => {
  try {
    const response = await authService.verifyEmail({ email, otp });
    return response.data;
  } catch (error) {
    throw error;
  }
};

// Login with OTP
const loginWithOtp = async (email, otp) => {
  try {
    const response = await authService.verifyLoginOtp({ email, otp });
    return response.data;
  } catch (error) {
    throw error;
  }
};

// Password login
const loginWithPassword = async (email, password) => {
  try {
    const response = await authService.signinViaPassword({ email, password });
    return response.data;
  } catch (error) {
    throw error;
  }
};

// Token refresh
const refreshTokens = async (refreshToken) => {
  try {
    const response = await authService.refreshCognitoTokens({ refreshToken });
    return response.data;
  } catch (error) {
    throw error;
  }
};
```

### Auth Context Integration

The `AuthContext` manages authentication state and token handling:

```javascript
const { user, isAuthenticated, login, logout } = useAuth();

// After successful authentication
if (response.data.success) {
  const { user, cognitoTokens } = response.data.data;
  login(
    cognitoTokens.accessToken,
    cognitoTokens.refreshToken,
    user
  );
}
```

## Authentication Flow Diagrams

### User Registration Flow

```mermaid
sequenceDiagram
    participant U as User
    participant F as Frontend
    participant B as Backend
    participant C as Cognito
    participant E as Email Service

    U->>F: Submit registration form
    F->>B: POST /auth/signup
    B->>B: Validate waitlist approval
    B->>B: Create local user record
    B->>C: Create Cognito user
    C->>B: Return Cognito user info
    B->>E: Send verification email
    E->>U: Email with verification code
    B->>F: Return success response
    F->>U: Show verification prompt
```

### Email Verification Flow

```mermaid
sequenceDiagram
    participant U as User
    participant F as Frontend
    participant B as Backend
    participant C as Cognito

    U->>F: Enter verification code
    F->>B: POST /auth/verify-email
    B->>B: Validate verification code
    B->>B: Activate user account
    B->>C: Generate Cognito tokens
    C->>B: Return access/refresh tokens
    B->>F: Return user data + tokens
    F->>F: Store tokens in localStorage
    F->>U: Redirect to dashboard
```

### Login with OTP Flow

```mermaid
sequenceDiagram
    participant U as User
    participant F as Frontend
    participant B as Backend
    participant C as Cognito
    participant E as Email Service

    U->>F: Enter email for login
    F->>B: POST /auth/send-login-otp
    B->>E: Send OTP email
    E->>U: Email with OTP
    B->>F: Return success response
    F->>U: Show OTP input
    U->>F: Enter OTP
    F->>B: POST /auth/verify-login-otp
    B->>B: Validate OTP
    B->>C: Generate Cognito tokens
    C->>B: Return access/refresh tokens
    B->>F: Return user data + tokens
    F->>F: Store tokens in localStorage
    F->>U: Redirect to dashboard
```

### Token Refresh Flow

```mermaid
sequenceDiagram
    participant F as Frontend
    participant B as Backend
    participant C as Cognito

    F->>B: API request with expired token
    B->>F: Return 401 Unauthorized
    F->>B: POST /auth/refresh-cognito
    B->>C: Refresh tokens
    C->>B: Return new tokens
    B->>F: Return new tokens
    F->>F: Update localStorage
    F->>B: Retry original request
    B->>F: Return successful response
```

## Security Features

### Token Management

1. **Access Tokens**: Short-lived (1 hour) for API authentication
2. **Refresh Tokens**: Long-lived for token renewal
3. **ID Tokens**: Contains user identity information
4. **Automatic Refresh**: Tokens are refreshed automatically when expired

### Password Security

1. **Service Passwords**: Generated passwords for Cognito authentication
2. **Password Hashing**: bcrypt with salt rounds of 12
3. **Password Requirements**: Enforced by Cognito user pool policies

### OTP Security

1. **6-digit OTP**: Randomly generated verification codes
2. **30-minute Expiry**: OTPs expire after 30 minutes
3. **Single Use**: OTPs are consumed after successful verification
4. **Rate Limiting**: Prevents OTP spam

## Error Handling

### Common Error Scenarios

1. **User not found:**
```json
{
  "success": false,
  "message": "User not found",
  "status": 404
}
```

2. **Invalid OTP:**
```json
{
  "success": false,
  "message": "Invalid OTP. Please try again.",
  "status": 400
}
```

3. **OTP expired:**
```json
{
  "success": false,
  "message": "No valid OTP found. Please request a new OTP.",
  "status": 400
}
```

4. **Cognito configuration error:**
```json
{
  "success": false,
  "message": "Cognito is not properly configured. Please check your environment variables.",
  "status": 500
}
```

5. **Access revoked:**
```json
{
  "success": false,
  "message": "Your access has been revoked. Please contact support for assistance.",
  "status": 403
}
```

## Testing

### Manual Testing

1. **Test User Registration:**
   ```bash
   curl -X POST http://localhost:5000/api/v1/auth/signup \
     -H "Content-Type: application/json" \
     -d '{
       "email": "test@example.com",
       "fullName": "Test User",
       "password": "TestPassword123!"
     }'
   ```

2. **Test Email Verification:**
   ```bash
   curl -X POST http://localhost:5000/api/v1/auth/verify-email \
     -H "Content-Type: application/json" \
     -d '{
       "email": "test@example.com",
       "otp": "123456"
     }'
   ```

3. **Test Login OTP:**
   ```bash
   curl -X POST http://localhost:5000/api/v1/auth/send-login-otp \
     -H "Content-Type: application/json" \
     -d '{
       "email": "test@example.com"
     }'
   ```

### Frontend Testing

```javascript
// Test complete authentication flow
const testAuthFlow = async () => {
  try {
    // 1. Register user
    const signupResponse = await authService.signup({
      email: 'test@example.com',
      fullName: 'Test User',
      password: 'TestPassword123!'
    });
    console.log('Signup successful:', signupResponse);

    // 2. Verify email (use OTP from email)
    const verifyResponse = await authService.verifyEmail({
      email: 'test@example.com',
      otp: '123456' // Replace with actual OTP
    });
    console.log('Email verification successful:', verifyResponse);

    // 3. Login with OTP
    const loginResponse = await authService.sendLoginOtp({
      email: 'test@example.com'
    });
    console.log('OTP sent:', loginResponse);

    // 4. Verify OTP and login
    const verifyLoginResponse = await authService.verifyLoginOtp({
      email: 'test@example.com',
      otp: '123456' // Replace with actual OTP
    });
    console.log('Login successful:', verifyLoginResponse);

  } catch (error) {
    console.error('Auth flow test failed:', error);
  }
};
```

## Configuration Examples

### Development Environment

```bash
# .env
COGNITO_USER_POOL_ID=us-east-1_XXXXXXXXX
COGNITO_CLIENT_ID=abcdefghijklmnopqrstuvwxyz
COGNITO_CLIENT_SECRET=your_cognito_client_secret
AWS_REGION=us-east-1
AWS_ACCESS_KEY_ID=your_aws_access_key
AWS_SECRET_ACCESS_KEY=your_aws_secret_key
SKIP_EMAIL_VERIFICATION=false
```

### Production Environment

```bash
# .env
COGNITO_USER_POOL_ID=us-east-1_XXXXXXXXX
COGNITO_CLIENT_ID=abcdefghijklmnopqrstuvwxyz
COGNITO_CLIENT_SECRET=your_cognito_client_secret
AWS_REGION=us-east-1
AWS_ACCESS_KEY_ID=your_aws_access_key
AWS_SECRET_ACCESS_KEY=your_aws_secret_key
SKIP_EMAIL_VERIFICATION=false
```

## Troubleshooting

### Common Issues

1. **"Cognito is not properly configured"**
   - Check all required environment variables are set
   - Verify AWS credentials have proper permissions
   - Ensure Cognito user pool exists and is active

2. **"User not found in Cognito"**
   - Verify user exists in Cognito user pool
   - Check email format matches exactly
   - Ensure user is in CONFIRMED status

3. **"Invalid or expired refresh token"**
   - Check refresh token is valid and not expired
   - Verify token format is correct
   - Ensure user account is still active

4. **"OTP verification failed"**
   - Check OTP is correct and not expired
   - Verify OTP was not already used
   - Ensure email address matches exactly

### Debug Mode

Enable debug logging by setting:
```bash
NODE_ENV=development
```

This will log detailed Cognito operations to the console.

## Best Practices

1. **Always validate user input** before sending to Cognito
2. **Handle all Cognito error types** with appropriate user messages
3. **Implement proper token refresh** to maintain user sessions
4. **Use HTTPS in production** for secure token transmission
5. **Monitor Cognito usage** for security and performance insights
6. **Implement rate limiting** to prevent abuse
7. **Store tokens securely** using appropriate storage mechanisms
8. **Handle network failures** gracefully with retry logic

## Future Enhancements

1. **Multi-factor Authentication** - SMS and TOTP support
2. **Social Login Integration** - Additional OAuth providers
3. **Advanced Security Features** - Device fingerprinting, anomaly detection
4. **Analytics Integration** - Track authentication patterns and success rates
5. **Custom Authentication Flows** - Customizable authentication workflows
