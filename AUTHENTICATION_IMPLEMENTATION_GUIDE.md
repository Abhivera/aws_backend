# Complete Authentication Implementation Guide

## Table of Contents
1. [Overview](#overview)
2. [Architecture](#architecture)
3. [Backend Implementation](#backend-implementation)
4. [Frontend Implementation](#frontend-implementation)
5. [API Endpoints Reference](#api-endpoints-reference)
6. [Token Management](#token-management)
7. [Step-by-Step Implementation](#step-by-step-implementation)
8. [Security Features](#security-features)
9. [Error Handling](#error-handling)


## Overview

This comprehensive guide covers the complete implementation of authentication systems in the App Demo application, including:

- **AWS Cognito Authentication** - User management, OTP-based login, password authentication
- **Google OAuth Integration** - Direct Google OAuth and Cognito-hosted OAuth flows
- **Token Management** - Access tokens, refresh tokens, and automatic token refresh
- **Frontend Integration** - React-based authentication with context management
- **Security Features** - CSRF protection, token validation, and secure storage

## Architecture

### System Components

```mermaid
graph TB
    subgraph "Frontend (React)"
        A[AuthContext] --> B[AuthService]
        B --> C[API Service]
        C --> D[HTTP Interceptors]
    end
    
    subgraph "Backend (Node.js)"
        E[Auth Controller] --> F[Auth Service]
        F --> G[Cognito Service]
        F --> H[Google OAuth Service]
        G --> I[AWS Cognito]
        H --> J[Google APIs]
    end
    
    subgraph "Database"
        K[PostgreSQL] --> L[Users Table]
        K --> M[Waitlist Table]
        K --> N[Login OTP Table]
    end
    
    C --> E
    F --> K
    G --> I
    H --> J
```

### Authentication Flows

1. **Complete Authentication Flow (Including Waitlist)**
   - Waitlist Registration → Email Verification → Admin Approval → Signup Link
   - User Registration → Email Verification → OTP Login/Password Login
   - Token Generation → Token Storage → Automatic Refresh

2. **Cognito Authentication Flow**
   - User Registration → Email Verification → OTP Login/Password Login
   - Token Generation → Token Storage → Automatic Refresh

3. **Google OAuth Flow**
   - OAuth Initiation → Google Authorization → Callback Handling
   - Token Exchange → User Creation/Login → Token Storage

4. **Token Management Flow**
   - Token Validation → Automatic Refresh → Error Handling
   - Logout → Token Revocation → Cleanup

## Authentication Flow Diagrams

### Complete Waitlist and Authentication Flow

```mermaid
sequenceDiagram
    participant U as User
    participant F as Frontend
    participant B as Backend
    participant W as Waitlist Service
    participant E as Email Service
    participant A as Admin
    participant C as Cognito

    Note over U,C: Phase 1: Waitlist Registration
    U->>F: Fill waitlist form
    F->>B: POST /waitlist
    B->>W: Create waitlist user
    W->>E: Send verification email
    E->>U: Email with OTP
    B->>F: Return success response
    F->>U: Show verification prompt

    Note over U,C: Phase 2: Email Verification
    U->>F: Enter verification OTP
    F->>B: POST /waitlist/verify-email
    B->>W: Verify email with OTP
    W->>B: Email verified
    B->>F: Return success response
    F->>U: Show "waiting for approval" message

    Note over U,C: Phase 3: Admin Approval
    A->>B: PATCH /waitlist/:id/approve
    B->>W: Approve waitlist user
    W->>W: Generate signup token
    W->>E: Send approval email with signup link
    E->>U: Email with signup link

    Note over U,C: Phase 4: User Signup
    U->>F: Click signup link
    F->>B: POST /auth/waitlist-signup
    B->>W: Validate waitlist token
    W->>B: Token valid
    B->>C: Create Cognito user
    C->>B: Return Cognito tokens
    B->>F: Return user data + tokens
    F->>F: Store tokens in localStorage
    F->>U: Redirect to dashboard
```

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

### Google OAuth Flow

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

## Backend Implementation

### 1. Cognito Service (`services/cognito.service.js`)

The `CognitoAuthService` class handles all AWS Cognito operations:

#### Key Methods

- **User Management**
  - `createCognitoUser(email, fullName, phoneNumber)`
  - `createCognitoUserWithEmailVerification(email, fullName, phoneNumber)`
  
- **Authentication**
  - `generateCognitoTokensAdmin(username, servicePassword)`
  - `verifyCognitoToken(token)`
  - `refreshCognitoTokens(refreshToken, username)`
  
- **OTP Operations**
  - `sendCognitoOtp(email)`
  - `verifyCognitoOtp(email, otp)`
  
- **Password Reset**
  - `sendPasswordResetOtp(email)`
  - `confirmPasswordReset(email, otp, newPassword)`
  
- **Google OAuth (Cognito-hosted)**
  - `getGoogleAuthUrl(state)`
  - `exchangeCodeForTokens(code)`
  - `getUserInfo(accessToken)`

#### Configuration

Required environment variables:
```bash
# AWS Cognito Configuration
COGNITO_USER_POOL_ID=us-east-1_XXXXXXXXX
COGNITO_CLIENT_ID=abcdefghijklmnopqrstuvwxyz
COGNITO_CLIENT_SECRET=your_cognito_client_secret
COGNITO_DOMAIN=your-domain.auth.us-east-1.amazoncognito.com
AWS_REGION=us-east-1
AWS_ACCESS_KEY_ID=your_aws_access_key
AWS_SECRET_ACCESS_KEY=your_aws_secret_key
```

### 2. Google OAuth Service (`services/google-oauth.service.js`)

The `GoogleOAuthService` class handles direct Google OAuth integration:

#### Key Methods

- **OAuth Flow**
  - `getGoogleAuthUrl(state)`
  - `exchangeCodeForTokens(code)`
  - `getUserInfo(accessToken)`
  - `verifyIdToken(idToken)`
  
- **Token Management**
  - `refreshAccessToken(refreshToken)`
  - `revokeToken(token)`

#### Configuration

Required environment variables:
```bash
# Google OAuth Configuration
GOOGLE_OAUTH_CLIENT_ID=your_google_client_id
GOOGLE_OAUTH_CLIENT_SECRET=your_google_client_secret
GOOGLE_OAUTH_REDIRECT_URI=http://localhost:5000/api/v1/auth/google/callback
```

### 3. Auth Service (`services/auth.service.js`)

The `AuthService` class provides business logic layer:

#### Key Methods

- **User Registration**
  - `signup(userData)`
  - `verifyEmail(email, otp)`
  
- **Authentication**
  - `sendLoginOtp(email)`
  - `verifyLoginOtp(email, otp)`
  - `signinViaPassword(email, password)`
  
- **Token Management**
  - `refreshCognitoTokens(refreshToken)`
  
- **Password Reset**
  - `sendPasswordResetOtp(email)`
  - `confirmPasswordReset(email, otp, newPassword)`
  
- **Google OAuth**
  - `handleGoogleOAuthCallback(code)`

### 4. Auth Controller (`controllers/auth.controller.js`)

The `AuthController` handles HTTP requests and responses:

#### Key Endpoints

- **User Registration**
  - `signup` - Creates new user account
  - `verifyEmail` - Verifies email with OTP
  
- **Authentication**
  - `sendLoginOtp` - Sends OTP for login
  - `verifyLoginOtp` - Verifies OTP and logs in user
  - `signinViaPassword` - Authenticates with email/password
  
- **Token Management**
  - `refreshCognitoTokens` - Refreshes expired tokens
  
- **Google OAuth**
  - `googleSignIn` - Initiates Google OAuth flow
  - `googleCallback` - Handles OAuth callback

## Frontend Implementation

### 1. Auth Context (`contexts/AuthContext.jsx`)

The `AuthContext` provides global authentication state management:

#### Key Features

- **State Management**
  - `user` - Current user data
  - `isAuthenticated` - Authentication status
  - `isLoading` - Loading state for auth operations

- **Methods**
  - `login(token, refreshToken, userData)` - Login user and store tokens
  - `logout()` - Clear auth data and logout user
  - `updateUser(userData)` - Update user information
  - `refreshAuth()` - Refresh authentication tokens

- **Event Handling**
  - Listens for auth logout events
  - Handles forbidden access events
  - Manages network error events

- **Initialization**
  - Checks localStorage for existing tokens
  - Validates stored user data
  - Sets up event listeners

### 2. Auth Service (`services/authService.js`)

The `authService` provides methods for all authentication operations:

#### Key Methods

- **Signup**
  - `signup(data)` - Register new user
  
- **Email Verification**
  - `verifyEmail(data)` - Verify email with OTP
  
- **Login with OTP**
  - `sendLoginOtp(data)` - Send OTP to user's email
  - `verifyLoginOtp(data)` - Verify OTP and login
  
- **Login with Password**
  - `signinViaPassword(data)` - Authenticate with email/password
  
- **Token Management**
  - `refreshCognitoTokens(data)` - Refresh expired tokens
  
- **Google OAuth**
  - `googleSignIn()` - Initiate Google OAuth flow
  
- **Logout**
  - `logout()` - Clear authentication data

### 3. API Service (`services/api.js`)

The `api` service handles HTTP requests with automatic token management:

#### Key Features

- **Request Interceptor**
  - Automatically adds Authorization header with Bearer token
  - Handles token retrieval from localStorage

- **Response Interceptor**
  - Detects 401 Unauthorized responses
  - Automatically refreshes tokens when expired
  - Retries original request with new token
  - Handles refresh failures by logging out user

- **Error Handling**
  - Network error detection
  - Token refresh failure handling
  - Custom error event dispatching

- **Utility Functions**
  - `handleError(error)` - Standardized error processing
  - `isAuthenticated()` - Check authentication status
  - `getCurrentUser()` - Retrieve user data from storage
  - `clearAuth()` - Clear all authentication data
  - `setAuth(token, refreshToken, user)` - Store authentication data

## API Endpoints Reference

### Waitlist Endpoints

#### 1. Join Waitlist
- **Endpoint:** `POST /api/v1/waitlist`
- **Description:** Creates a new waitlist user entry
- **Request Body:**
  ```json
  {
    "email": "user@example.com",
    "fullName": "John Doe",
    "phoneNumber": "+1234567890",
    "message": "Interested in early access",
    "language": "en"
  }
  ```
- **Response:**
  ```json
  {
    "success": true,
    "message": "Successfully added to waitlist. Please check your email for verification code.",
    "data": {
      "waitlistUser": {
        "id": 123,
        "email": "user@example.com",
        "fullName": "John Doe",
        "phoneNumber": "+1234567890",
        "message": "Interested in early access",
        "language": "en",
        "isApproved": false,
        "emailVerifiedAt": null,
        "createdAt": "2024-01-15T10:30:00.000Z",
        "updatedAt": "2024-01-15T10:30:00.000Z"
      }
    }
  }
  ```

#### 2. Verify Waitlist Email
- **Endpoint:** `POST /api/v1/waitlist/verify-email`
- **Description:** Verifies waitlist user email using OTP
- **Request Body:**
  ```json
  {
    "email": "user@example.com",
    "otp": "123456"
  }
  ```
- **Response:**
  ```json
  {
    "success": true,
    "message": "Email verified successfully",
    "data": {
      "waitlistUser": {
        "id": 123,
        "email": "user@example.com",
        "fullName": "John Doe",
        "phoneNumber": "+1234567890",
        "isApproved": false,
        "emailVerifiedAt": "2024-01-15T10:30:00.000Z"
      }
    }
  }
  ```

#### 3. Resend Verification Email
- **Endpoint:** `POST /api/v1/waitlist/resend-verification`
- **Description:** Resends verification email for waitlist user
- **Request Body:**
  ```json
  {
    "email": "user@example.com"
  }
  ```

#### 4. Get Waitlist Stats (Admin Only)
- **Endpoint:** `GET /api/v1/waitlist/stats`
- **Description:** Retrieves waitlist statistics
- **Response:**
  ```json
  {
    "success": true,
    "data": {
      "stats": {
        "total": 1000,
        "approved": 500,
        "pending": 500,
        "approvalRate": "50.00",
        "statusBreakdown": {
          "pending": 500,
          "approved": 500,
          "rejected": 0,
          "onboarded": 0
        }
      }
    }
  }
  ```

#### 5. Approve Waitlist User (Admin Only)
- **Endpoint:** `PATCH /api/v1/waitlist/:id/approve`
- **Description:** Approves a waitlist user and sends signup link
- **Response:**
  ```json
  {
    "success": true,
    "message": "Waitlist user approved successfully and welcome email sent",
    "data": {
      "waitlistUser": {
        "id": 123,
        "email": "user@example.com",
        "fullName": "John Doe",
        "isApproved": true,
        "waitlistToken": "generated_token_here",
        "tokenExpiresAt": "2024-02-14T10:30:00.000Z"
      }
    }
  }
  ```

### Cognito Authentication Endpoints

#### 1. Waitlist Signup
- **Endpoint:** `POST /api/v1/auth/waitlist-signup`
- **Description:** Creates a new user account for approved waitlist users
- **Request Body:**
  ```json
  {
    "email": "user@example.com",
    "password": "SecurePassword123!",
    "token": "waitlist_approval_token"
  }
  ```
- **Response:**
  ```json
  {
    "success": true,
    "message": "Waitlist signup successful. You are now logged in.",
    "data": {
      "user": { /* user object */ },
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

#### 2. User Registration
- **Endpoint:** `POST /api/v1/auth/signup`
- **Description:** Creates a new user account with Cognito integration
- **Request Body:**
  ```json
  {
    "email": "user@example.com",
    "fullName": "John Doe",
    "phoneNumber": "+1234567890",
    "password": "SecurePassword123!"
  }
  ```
- **Response:**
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

#### 3. Email Verification
- **Endpoint:** `POST /api/v1/auth/verify-email`
- **Description:** Verifies email using OTP and activates user account
- **Request Body:**
  ```json
  {
    "email": "user@example.com",
    "otp": "123456"
  }
  ```
- **Response:**
  ```json
  {
    "success": true,
    "message": "Email verified successfully. You are now logged in.",
    "data": {
      "user": { /* user object */ },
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

#### 4. Send Login OTP
- **Endpoint:** `POST /api/v1/auth/send-login-otp`
- **Description:** Sends OTP to user's email for login
- **Request Body:**
  ```json
  {
    "email": "user@example.com"
  }
  ```

#### 5. Verify Login OTP
- **Endpoint:** `POST /api/v1/auth/verify-login-otp`
- **Description:** Verifies OTP and logs in user
- **Request Body:**
  ```json
  {
    "email": "user@example.com",
    "otp": "123456"
  }
  ```

#### 6. Password Login
- **Endpoint:** `POST /api/v1/auth/signin-via-password`
- **Description:** Authenticates user with email and password
- **Request Body:**
  ```json
  {
    "email": "user@example.com",
    "password": "SecurePassword123!"
  }
  ```

#### 7. Token Refresh
- **Endpoint:** `POST /api/v1/auth/refresh-cognito`
- **Description:** Refreshes expired Cognito tokens
- **Request Body:**
  ```json
  {
    "refreshToken": "eyJjdHkiOiJKV1QiLCJlbmMiOiJBMjU2R0NNIiwiYWxnIjoiUlNBLU9BRVAifQ..."
  }
  ```

### Google OAuth Endpoints

#### 1. Google Sign-In Initiation
- **Endpoint:** `GET /api/v1/auth/google/signin`
- **Description:** Initiates Google OAuth flow by generating authorization URL
- **Response:**
  ```json
  {
    "success": true,
    "message": "Google OAuth authorization URL generated.",
    "data": {
      "authUrl": "https://accounts.google.com/o/oauth2/v2/auth?client_id=...",
      "state": "abc123",
      "accountSelection": true,
      "method": "direct_google_oauth"
    }
  }
  ```

#### 2. Google OAuth Callback
- **Endpoint:** `GET /api/v1/auth/google/callback`
- **Description:** Handles Google OAuth callback and creates/logs in user
- **Query Parameters:** `code`, `state`
- **Response:**
  ```json
  {
    "success": true,
    "message": "Google sign-in successful",
    "data": {
      "user": { /* user object */ },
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

## Token Management

### Token Types

1. **Access Tokens**
   - Short-lived (1 hour)
   - Used for API authentication
   - Contains user permissions and claims

2. **Refresh Tokens**
   - Long-lived (30 days)
   - Used to obtain new access tokens
   - Stored securely in database

3. **ID Tokens**
   - Contains user identity information
   - Used for user identification
   - Short-lived (1 hour)

### Token Storage

#### Backend Storage
```javascript
// User model includes token fields
const user = {
  cognitoTokens: {
    accessToken: "eyJraWQiOiJ...",
    idToken: "eyJraWQiOiJ...",
    refreshToken: "eyJjdHkiOiJKV1QiLCJlbmMiOiJBMjU2R0NNIiwiYWxnIjoiUlNBLU9BRVAifQ...",
    tokenType: "Bearer",
    expiresIn: 3600
  },
  googleOAuthTokens: {
    accessToken: "ya29.a0AfH6SMC...",
    idToken: "eyJhbGciOiJSUzI1NiIs...",
    refreshToken: "1//04...",
    tokenType: "Bearer",
    expiresIn: 3600
  }
};
```

#### Frontend Storage
```javascript
// localStorage structure
const localStorageData = {
  token: 'eyJraWQiOiJ...', // Access token
  refreshToken: 'eyJjdHkiOiJKV1QiLCJlbmMiOiJBMjU2R0NNIiwiYWxnIjoiUlNBLU9BRVAifQ...', // Refresh token
  user: '{"id":123,"email":"user@example.com",...}' // JSON stringified user data
};
```

### Automatic Token Refresh

The system automatically handles token refresh:

1. **API Interceptor** detects 401 errors
2. **Refresh Token** is used to get new access token
3. **Original Request** is retried with new token
4. **Fallback** to logout if refresh fails

## Step-by-Step Implementation

### 1. Waitlist Implementation (First Step)

The waitlist system is the foundation of the authentication flow. Users must first join the waitlist, verify their email, and get approved before they can sign up for the main application.

#### Step 1.1: Waitlist Service Setup

Create the `WaitlistService` class with the following key methods:

- **createWaitlistUser** - Creates new waitlist user and sends verification email
- **verifyWaitlistEmail** - Verifies email using OTP with expiration checking
- **approveWaitlistUser** - Approves user and generates signup token
- **generateOtp** - Generates 6-digit verification code

Key features:
- Email uniqueness validation
- OTP generation and expiration (24 hours)
- Token generation for signup links
- Email service integration
- Error handling with appropriate status codes

#### Step 1.2: Waitlist Controller Setup

Create controller methods for waitlist operations:

- **createWaitlistUser** - Handles waitlist registration requests
- **verifyWaitlistEmail** - Processes email verification with OTP
- **approveWaitlistUser** - Admin endpoint to approve waitlist users

Each method should:
- Validate request data
- Call appropriate service methods
- Return standardized API responses
- Handle errors gracefully

#### Step 1.3: Waitlist Routes Setup

Set up routes for waitlist operations:

**Public Routes** (no authentication required):
- `POST /` - Create waitlist user
- `POST /verify-email` - Verify email with OTP
- `POST /resend-verification` - Resend verification email

**Admin Routes** (require authentication and admin permissions):
- `GET /` - Get all waitlist users
- `GET /stats` - Get waitlist statistics
- `PATCH /:id/approve` - Approve waitlist user
- `PATCH /:id/disapprove` - Disapprove waitlist user

Apply appropriate middleware for validation and authentication.

#### Step 1.4: Waitlist Frontend Components

Create React components for waitlist functionality:

**WaitlistForm Component:**
- Form fields: email, fullName, phoneNumber, message, language
- Form validation and error handling
- Loading states during submission
- Success/error message display

**WaitlistVerificationForm Component:**
- Email and OTP input fields
- OTP verification with backend
- Success message display
- Back navigation option

**WaitlistSignupForm Component:**
- Password input for approved users
- Token validation from URL parameters
- Automatic login after successful signup
- Redirect to dashboard

#### Step 1.5: Waitlist Service Integration

Create frontend service for waitlist operations:

**waitlistService Methods:**
- `createWaitlistUser(data)` - Submit waitlist registration
- `verifyWaitlistEmail(data)` - Verify email with OTP
- `resendVerificationEmail(data)` - Resend verification email
- `getWaitlistStats()` - Get waitlist statistics (admin only)

Each method should:
- Make appropriate API calls
- Handle response data
- Throw errors for frontend handling
- Use consistent error handling patterns

### 2. Backend Setup

#### Step 1: Install Dependencies
Install required packages for authentication:
- `@aws-sdk/client-cognito-identity-provider` - AWS Cognito SDK
- `aws-jwt-verify` - JWT token verification
- `axios` - HTTP client for Google OAuth
- `crypto` - Cryptographic functions

#### Step 2: Configure Environment Variables
```bash
# AWS Cognito
COGNITO_USER_POOL_ID=us-east-1_XXXXXXXXX
COGNITO_CLIENT_ID=abcdefghijklmnopqrstuvwxyz
COGNITO_CLIENT_SECRET=your_cognito_client_secret
COGNITO_DOMAIN=your-domain.auth.us-east-1.amazoncognito.com
AWS_REGION=us-east-1
AWS_ACCESS_KEY_ID=your_aws_access_key
AWS_SECRET_ACCESS_KEY=your_aws_secret_key

# Google OAuth
GOOGLE_OAUTH_CLIENT_ID=your_google_client_id
GOOGLE_OAUTH_CLIENT_SECRET=your_google_client_secret
GOOGLE_OAUTH_REDIRECT_URI=http://localhost:5000/api/v1/auth/google/callback
```

#### Step 3: Create Cognito Service
Create the `CognitoAuthService` class with methods for:
- User creation and management
- Token generation and verification
- OTP operations
- Password reset functionality
- Google OAuth integration

#### Step 4: Create Google OAuth Service
Create the `GoogleOAuthService` class with methods for:
- OAuth URL generation
- Authorization code exchange
- User information retrieval
- Token refresh and revocation

#### Step 5: Create Auth Controller
Create controller methods for authentication operations:
- `signup` - User registration
- `verifyEmail` - Email verification
- `sendLoginOtp` - Send login OTP
- `verifyLoginOtp` - Verify OTP login
- `signinViaPassword` - Password authentication
- `refreshCognitoTokens` - Token refresh
- `googleSignIn` - Google OAuth initiation
- `googleCallback` - OAuth callback handling

#### Step 6: Create Auth Routes
Set up authentication routes with appropriate middleware:

**Public Routes:**
- `POST /signup` - User registration
- `POST /verify-email` - Email verification
- `POST /send-login-otp` - Send login OTP
- `POST /verify-login-otp` - Verify OTP login
- `POST /signin-via-password` - Password login
- `POST /refresh-cognito` - Token refresh
- `GET /google/signin` - Google OAuth initiation
- `GET /google/callback` - OAuth callback

Apply validation middleware for each route.

### 2. Frontend Setup

#### Step 1: Install Dependencies
Install required packages for frontend authentication:
- `axios` - HTTP client with interceptors
- `react-router-dom` - Routing and navigation

#### Step 2: Create API Service
Create the API service with:
- Axios instance configuration
- Request interceptor for auth tokens
- Response interceptor for token refresh
- Error handling utilities

#### Step 3: Create Auth Service
Create the auth service with methods for:
- `signup(data)` - User registration
- `verifyEmail(data)` - Email verification
- `sendLoginOtp(data)` - Send login OTP
- `verifyLoginOtp(data)` - Verify OTP login
- `googleSignIn()` - Google OAuth initiation

#### Step 4: Create Auth Context
Create the AuthContext with:
- State management for user, authentication status, and loading
- Methods for login, logout, and user updates
- Event listeners for auth events
- Initialization logic for checking stored tokens

#### Step 5: Create Authentication Components

##### Signup Component
Create a signup form with:
- Form fields: email, fullName, phoneNumber, password
- Form validation and error handling
- Loading states during submission
- Success/error message display

##### Login Component
Create a login form with:
- Two-step process: email input → OTP input
- OTP sending and verification
- Loading states and error handling
- Navigation between steps

##### Google OAuth Component
Create a Google sign-in button with:
- OAuth flow initiation
- Loading states during authentication
- Error handling for failed authentication

#### Step 6: Create Protected Routes
Create a ProtectedRoute component that:
- Checks authentication status
- Redirects unauthenticated users to login
- Shows loading state during auth check
- Renders protected content for authenticated users

#### Step 7: Create Waitlist Signup Component
Create a WaitlistSignupForm component that:
- Extracts token and email from URL parameters
- Provides password input for approved users
- Validates waitlist token
- Automatically logs in user after successful signup
- Redirects to dashboard

#### Step 8: Setup App with Auth Provider
Set up the main App component with:
- AuthProvider wrapper for global auth state
- Router configuration with all authentication routes
- Protected route implementation
- Public routes for authentication flows

## Security Features

### 1. Token Security
- **Short-lived Access Tokens** (1 hour)
- **Secure Refresh Tokens** (30 days)
- **Automatic Token Rotation**
- **Token Validation** on every request

### 2. CSRF Protection
- **State Parameter** validation for OAuth flows
- **Random State Tokens** for each OAuth request
- **Origin Validation** for requests

### 3. Password Security
- **bcrypt Hashing** with salt rounds of 12
- **Cognito Password Policies** enforcement
- **Service Password Generation** for Cognito authentication

### 4. OTP Security
- **6-digit Random OTPs**
- **30-minute Expiry**
- **Single Use** consumption
- **Rate Limiting** prevention

### 5. Input Validation
- **Joi Schema Validation** for all inputs
- **Sanitization** of user data
- **Type Checking** for all parameters

## Error Handling

### Backend Error Handling
Common error scenarios and their handling:

- **User not found** - 404 status with appropriate message
- **Invalid OTP** - 400 status with retry instructions
- **OTP expired** - 400 status with request new OTP message
- **Cognito configuration error** - 500 status with configuration check message
- **Access revoked** - 403 status with support contact message

### Frontend Error Handling
Global error handling patterns:

- **400 errors** - Invalid input validation messages
- **401 errors** - Authentication failure prompts
- **403 errors** - Access denied with support contact
- **429 errors** - Rate limiting with wait instructions
- **Network errors** - Connection check prompts
- **Generic errors** - Fallback error messages

## Testing

### Manual Testing Commands

#### Backend Testing
Test authentication endpoints using curl commands:

- **User registration** - POST to `/auth/signup` with user data
- **Email verification** - POST to `/auth/verify-email` with OTP
- **Login OTP** - POST to `/auth/send-login-otp` with email
- **Google OAuth** - GET to `/auth/google/signin` for auth URL

#### Frontend Testing
Test complete authentication flow:

1. Register user with signup form
2. Verify email with OTP from email
3. Login with OTP verification
4. Test token refresh functionality
5. Test logout and cleanup


## Troubleshooting

### Common Issues

#### 1. "Cognito is not properly configured"
- **Solution:** Check all required environment variables are set
- **Check:** AWS credentials have proper permissions
- **Verify:** Cognito user pool exists and is active

#### 2. "User not found in Cognito"
- **Solution:** Verify user exists in Cognito user pool
- **Check:** Email format matches exactly
- **Ensure:** User is in CONFIRMED status

#### 3. "Invalid or expired refresh token"
- **Solution:** Check refresh token is valid and not expired
- **Verify:** Token format is correct
- **Ensure:** User account is still active

#### 4. "OTP verification failed"
- **Solution:** Check OTP is correct and not expired
- **Verify:** OTP was not already used
- **Ensure:** Email address matches exactly

#### 5. "Google OAuth is not properly configured"
- **Solution:** Check environment variables are set correctly
- **Verify:** Google Cloud Console configuration
- **Check:** Redirect URI matches exactly

#### 6. "useAuth must be used within an AuthProvider"
- **Solution:** Ensure components are wrapped with AuthProvider
- **Check:** Component hierarchy
- **Verify:** Import statements are correct

### Debug Mode

Enable debug logging by setting:
```bash
NODE_ENV=development
```
---

This comprehensive guide provides everything needed to implement and maintain a robust authentication system with Cognito and Google OAuth integration, including token management and frontend implementation. Follow the step-by-step instructions to set up your authentication system successfully.
