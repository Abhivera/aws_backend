# Frontend Authentication Integration Guide

## Overview

This document provides a comprehensive guide to integrating authentication features in the App Demo frontend application. The frontend supports both Google OAuth and Cognito authentication flows with automatic token management and error handling.

## Architecture

The frontend authentication system consists of:

1. **Auth Context** (`contexts/AuthContext.jsx`) - Global authentication state management
2. **Auth Service** (`services/authService.js`) - API communication layer
3. **API Service** (`services/api.js`) - HTTP client with interceptors
4. **Components** - Login, signup, and verification UI components

## Core Components

### Auth Context

The `AuthContext` provides global authentication state and methods:

```javascript
import { useAuth } from '../contexts/AuthContext';

const MyComponent = () => {
  const { 
    user,           // Current user data
    isAuthenticated, // Authentication status
    isLoading,      // Loading state
    login,          // Login function
    logout,         // Logout function
    updateUser,     // Update user data
    refreshAuth     // Refresh authentication
  } = useAuth();

  // Use authentication state and methods
};
```

### Auth Service

The `authService` provides methods for all authentication operations:

```javascript
import { authService } from '../services/authService';

// All authentication methods are available
const response = await authService.signup(userData);
const response = await authService.verifyEmail({ email, otp });
const response = await authService.sendLoginOtp({ email });
const response = await authService.verifyLoginOtp({ email, otp });
const response = await authService.signinViaPassword({ email, password });
const response = await authService.googleSignIn();
const response = await authService.refreshCognitoTokens({ refreshToken });
```

### API Service

The `api` service handles HTTP requests with automatic token management:

```javascript
import api from '../services/api';

// Automatic token attachment and refresh
const response = await api.get('/protected-endpoint');
const response = await api.post('/protected-endpoint', data);
```

## Authentication Flows

### 1. User Registration Flow

```javascript
import { useState } from 'react';
import { authService } from '../services/authService';
import { useAuth } from '../contexts/AuthContext';

const SignupForm = () => {
  const [formData, setFormData] = useState({
    email: '',
    fullName: '',
    phoneNumber: '',
    password: ''
  });
  const [isLoading, setIsLoading] = useState(false);
  const [message, setMessage] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsLoading(true);
    setMessage('');

    try {
      const response = await authService.signup(formData);
      setMessage('Registration successful! Please check your email for verification code.');
      
      // Redirect to verification page
      navigate('/verify-email', { 
        state: { email: formData.email } 
      });
    } catch (error) {
      setMessage(error.message || 'Registration failed. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit}>
      <input
        type="email"
        placeholder="Email"
        value={formData.email}
        onChange={(e) => setFormData({...formData, email: e.target.value})}
        required
      />
      <input
        type="text"
        placeholder="Full Name"
        value={formData.fullName}
        onChange={(e) => setFormData({...formData, fullName: e.target.value})}
        required
      />
      <input
        type="password"
        placeholder="Password"
        value={formData.password}
        onChange={(e) => setFormData({...formData, password: e.target.value})}
        required
      />
      <button type="submit" disabled={isLoading}>
        {isLoading ? 'Signing up...' : 'Sign Up'}
      </button>
      {message && <p>{message}</p>}
    </form>
  );
};
```

### 2. Email Verification Flow

```javascript
import { useState } from 'react';
import { authService } from '../services/authService';
import { useAuth } from '../contexts/AuthContext';
import { useLocation, useNavigate } from 'react-router-dom';

const VerifyEmailForm = () => {
  const [otp, setOtp] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [message, setMessage] = useState('');
  const { login } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  
  const email = location.state?.email || '';

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsLoading(true);
    setMessage('');

    try {
      const response = await authService.verifyEmail({ email, otp });
      
      // Login user with returned tokens
      const { user, cognitoTokens } = response.data.data;
      login(
        cognitoTokens.accessToken,
        cognitoTokens.refreshToken,
        user
      );
      
      setMessage('Email verified successfully! Redirecting...');
      navigate('/dashboard');
    } catch (error) {
      setMessage(error.message || 'Verification failed. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleResendCode = async () => {
    try {
      await authService.resendConfirmationCode({ email });
      setMessage('Verification code resent successfully!');
    } catch (error) {
      setMessage(error.message || 'Failed to resend code.');
    }
  };

  return (
    <div>
      <h2>Verify Your Email</h2>
      <p>Enter the verification code sent to {email}</p>
      
      <form onSubmit={handleSubmit}>
        <input
          type="text"
          placeholder="Verification Code"
          value={otp}
          onChange={(e) => setOtp(e.target.value)}
          maxLength="6"
          required
        />
        <button type="submit" disabled={isLoading}>
          {isLoading ? 'Verifying...' : 'Verify Email'}
        </button>
      </form>
      
      <button onClick={handleResendCode} disabled={isLoading}>
        Resend Code
      </button>
      
      {message && <p>{message}</p>}
    </div>
  );
};
```

### 3. Login with OTP Flow

```javascript
import { useState } from 'react';
import { authService } from '../services/authService';
import { useAuth } from '../contexts/AuthContext';
import { useNavigate } from 'react-router-dom';

const LoginForm = () => {
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [step, setStep] = useState('email'); // 'email' or 'otp'
  const [isLoading, setIsLoading] = useState(false);
  const [message, setMessage] = useState('');
  const { login } = useAuth();
  const navigate = useNavigate();

  const handleSendOtp = async (e) => {
    e.preventDefault();
    setIsLoading(true);
    setMessage('');

    try {
      await authService.sendLoginOtp({ email });
      setMessage('OTP sent successfully! Check your email.');
      setStep('otp');
    } catch (error) {
      setMessage(error.message || 'Failed to send OTP.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    setIsLoading(true);
    setMessage('');

    try {
      const response = await authService.verifyLoginOtp({ email, otp });
      
      // Login user with returned tokens
      const { user, cognitoTokens } = response.data.data;
      login(
        cognitoTokens.accessToken,
        cognitoTokens.refreshToken,
        user
      );
      
      setMessage('Login successful! Redirecting...');
      navigate('/dashboard');
    } catch (error) {
      setMessage(error.message || 'Login failed. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div>
      <h2>Login</h2>
      
      {step === 'email' ? (
        <form onSubmit={handleSendOtp}>
          <input
            type="email"
            placeholder="Email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
          <button type="submit" disabled={isLoading}>
            {isLoading ? 'Sending OTP...' : 'Send OTP'}
          </button>
        </form>
      ) : (
        <form onSubmit={handleVerifyOtp}>
          <p>Enter the OTP sent to {email}</p>
          <input
            type="text"
            placeholder="OTP"
            value={otp}
            onChange={(e) => setOtp(e.target.value)}
            maxLength="6"
            required
          />
          <button type="submit" disabled={isLoading}>
            {isLoading ? 'Verifying...' : 'Verify OTP'}
          </button>
          <button 
            type="button" 
            onClick={() => setStep('email')}
            disabled={isLoading}
          >
            Back to Email
          </button>
        </form>
      )}
      
      {message && <p>{message}</p>}
    </div>
  );
};
```

### 4. Google OAuth Flow

```javascript
import { useState } from 'react';
import { authService } from '../services/authService';
import { useAuth } from '../contexts/AuthContext';

const GoogleSignInButton = () => {
  const [isLoading, setIsLoading] = useState(false);
  const [message, setMessage] = useState('');
  const { login } = useAuth();

  const handleGoogleSignIn = async () => {
    setIsLoading(true);
    setMessage('');

    try {
      // This will redirect to Google OAuth page
      await authService.googleSignIn();
    } catch (error) {
      setMessage(error.message || 'Google sign-in failed.');
      setIsLoading(false);
    }
  };

  // Handle OAuth callback (this would be in a separate callback component)
  const handleOAuthCallback = async (searchParams) => {
    const code = searchParams.get('code');
    const state = searchParams.get('state');
    
    if (code) {
      try {
        // The callback is handled by the backend
        // Frontend just needs to handle the redirect after successful OAuth
        window.location.href = '/dashboard';
      } catch (error) {
        setMessage('OAuth callback failed.');
      }
    }
  };

  return (
    <div>
      <button 
        onClick={handleGoogleSignIn}
        disabled={isLoading}
        className="google-signin-btn"
      >
        {isLoading ? 'Signing in...' : 'Sign in with Google'}
      </button>
      {message && <p>{message}</p>}
    </div>
  );
};
```

### 5. Password Login Flow

```javascript
import { useState } from 'react';
import { authService } from '../services/authService';
import { useAuth } from '../contexts/AuthContext';
import { useNavigate } from 'react-router-dom';

const PasswordLoginForm = () => {
  const [formData, setFormData] = useState({
    email: '',
    password: ''
  });
  const [isLoading, setIsLoading] = useState(false);
  const [message, setMessage] = useState('');
  const { login } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsLoading(true);
    setMessage('');

    try {
      const response = await authService.signinViaPassword(formData);
      
      // Login user with returned tokens
      const { user, cognitoTokens } = response.data.data;
      login(
        cognitoTokens.accessToken,
        cognitoTokens.refreshToken,
        user
      );
      
      setMessage('Login successful! Redirecting...');
      navigate('/dashboard');
    } catch (error) {
      setMessage(error.message || 'Login failed. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit}>
      <input
        type="email"
        placeholder="Email"
        value={formData.email}
        onChange={(e) => setFormData({...formData, email: e.target.value})}
        required
      />
      <input
        type="password"
        placeholder="Password"
        value={formData.password}
        onChange={(e) => setFormData({...formData, password: e.target.value})}
        required
      />
      <button type="submit" disabled={isLoading}>
        {isLoading ? 'Signing in...' : 'Sign In'}
      </button>
      {message && <p>{message}</p>}
    </form>
  );
};
```

## Protected Routes

### Route Protection Component

```javascript
import { useAuth } from '../contexts/AuthContext';
import { Navigate } from 'react-router-dom';

const ProtectedRoute = ({ children }) => {
  const { isAuthenticated, isLoading } = useAuth();

  if (isLoading) {
    return <div>Loading...</div>;
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  return children;
};

// Usage in App.jsx
import { Routes, Route } from 'react-router-dom';
import ProtectedRoute from './components/ProtectedRoute';

const App = () => {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/signup" element={<SignupPage />} />
      <Route 
        path="/dashboard" 
        element={
          <ProtectedRoute>
            <DashboardPage />
          </ProtectedRoute>
        } 
      />
    </Routes>
  );
};
```

### Permission-Based Access

```javascript
import { useAuth } from '../contexts/AuthContext';

const AdminPanel = () => {
  const { user } = useAuth();

  // Check if user has admin role
  if (user?.role?.type !== 'admin') {
    return <div>Access denied. Admin privileges required.</div>;
  }

  return (
    <div>
      <h1>Admin Panel</h1>
      {/* Admin content */}
    </div>
  );
};

const PermissionGate = ({ resource, action, children, fallback }) => {
  const { user } = useAuth();

  const hasPermission = user?.permissions?.some(
    permission => 
      permission.resource === resource && 
      permission.action === action
  );

  if (!hasPermission) {
    return fallback || <div>Access denied.</div>;
  }

  return children;
};

// Usage
<PermissionGate 
  resource="users" 
  action="delete"
  fallback={<div>You don't have permission to delete users.</div>}
>
  <DeleteUserButton />
</PermissionGate>
```

## Token Management

### Automatic Token Refresh

The API service automatically handles token refresh:

```javascript
// api.js - Response interceptor handles 401 errors
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    if (error.response?.status === 401 && !error.config._retry) {
      error.config._retry = true;
      
      try {
        const refreshToken = localStorage.getItem('refreshToken');
        const response = await axios.post('/auth/refresh-cognito', {
          refreshToken
        });
        
        const { accessToken, refreshToken: newRefreshToken } = response.data.data;
        
        // Update tokens
        localStorage.setItem('token', accessToken);
        if (newRefreshToken) {
          localStorage.setItem('refreshToken', newRefreshToken);
        }
        
        // Retry original request
        error.config.headers.Authorization = `Bearer ${accessToken}`;
        return api(error.config);
      } catch (refreshError) {
        // Clear tokens and redirect to login
        localStorage.clear();
        window.dispatchEvent(new CustomEvent('auth:logout'));
        return Promise.reject(refreshError);
      }
    }
    
    return Promise.reject(error);
  }
);
```

### Manual Token Refresh

```javascript
import { authService } from '../services/authService';

const refreshTokens = async () => {
  try {
    const refreshToken = localStorage.getItem('refreshToken');
    if (!refreshToken) {
      throw new Error('No refresh token available');
    }

    const response = await authService.refreshCognitoTokens({ refreshToken });
    const { accessToken, refreshToken: newRefreshToken } = response.data.data;
    
    // Update tokens in localStorage
    localStorage.setItem('token', accessToken);
    if (newRefreshToken) {
      localStorage.setItem('refreshToken', newRefreshToken);
    }
    
    return true;
  } catch (error) {
    console.error('Token refresh failed:', error);
    // Clear tokens and redirect to login
    localStorage.clear();
    window.location.href = '/login';
    return false;
  }
};
```

## Error Handling

### Global Error Handling

```javascript
import { useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';

const ErrorHandler = () => {
  const { logout } = useAuth();

  useEffect(() => {
    const handleAuthLogout = (event) => {
      console.log('Auth logout event:', event.detail);
      logout();
    };

    const handleForbidden = (event) => {
      console.log('Forbidden access:', event.detail);
      // Show notification or redirect
    };

    const handleNetworkError = (event) => {
      console.log('Network error:', event.detail);
      // Show notification
    };

    window.addEventListener('auth:logout', handleAuthLogout);
    window.addEventListener('auth:forbidden', handleForbidden);
    window.addEventListener('api:network-error', handleNetworkError);

    return () => {
      window.removeEventListener('auth:logout', handleAuthLogout);
      window.removeEventListener('auth:forbidden', handleForbidden);
      window.removeEventListener('api:network-error', handleNetworkError);
    };
  }, [logout]);

  return null;
};
```

### Component-Level Error Handling

```javascript
import { useState } from 'react';
import { authService } from '../services/authService';

const AuthForm = () => {
  const [error, setError] = useState(null);
  const [isLoading, setIsLoading] = useState(false);

  const handleAuthAction = async (authFunction, ...args) => {
    setIsLoading(true);
    setError(null);

    try {
      await authFunction(...args);
    } catch (error) {
      // Handle different error types
      if (error.status === 400) {
        setError(error.message || 'Invalid input. Please check your data.');
      } else if (error.status === 401) {
        setError('Authentication failed. Please try again.');
      } else if (error.status === 403) {
        setError('Access denied. Please contact support.');
      } else if (error.status === 429) {
        setError('Too many requests. Please wait a moment.');
      } else if (error.status === 0) {
        setError('Network error. Please check your connection.');
      } else {
        setError('An unexpected error occurred. Please try again.');
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div>
      {/* Form content */}
      {error && (
        <div className="error-message">
          {error}
        </div>
      )}
    </div>
  );
};
```

## State Management

### Auth State Structure

```javascript
// AuthContext state structure
const authState = {
  user: {
    id: 123,
    email: 'user@example.com',
    fullName: 'John Doe',
    phoneNumber: '+1234567890',
    isKycVerified: false,
    status: 'active',
    emailVerifiedAt: '2024-01-15T10:30:00.000Z',
    lastLoginAt: '2024-01-15T10:30:00.000Z',
    roleId: 3,
    cognitoSub: 'cognito-user-sub-uuid',
    createdAt: '2024-01-15T10:30:00.000Z',
    updatedAt: '2024-01-15T10:30:00.000Z',
    role: {
      id: 3,
      name: 'Regular User',
      type: 'user',
      description: 'Regular user role',
      is_active: true
    },
    permissions: [
      {
        id: 1,
        resource: 'profile',
        action: 'read'
      }
    ]
  },
  isAuthenticated: true,
  isLoading: false
};
```

### Local Storage Structure

```javascript
// localStorage structure
const localStorageData = {
  token: 'eyJraWQiOiJ...', // Cognito access token
  refreshToken: 'eyJjdHkiOiJKV1QiLCJlbmMiOiJBMjU2R0NNIiwiYWxnIjoiUlNBLU9BRVAifQ...', // Cognito refresh token
  user: '{"id":123,"email":"user@example.com",...}' // JSON stringified user data
};
```

## Testing

### Unit Tests

```javascript
// authService.test.js
import { authService } from '../services/authService';
import api from '../services/api';

jest.mock('../services/api');

describe('AuthService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('should signup user successfully', async () => {
    const mockResponse = {
      data: {
        success: true,
        message: 'Registration successful',
        data: { userId: 123, email: 'test@example.com' }
      }
    };
    
    api.post.mockResolvedValue(mockResponse);
    
    const result = await authService.signup({
      email: 'test@example.com',
      fullName: 'Test User',
      password: 'TestPassword123!'
    });
    
    expect(api.post).toHaveBeenCalledWith('/auth/signup', {
      email: 'test@example.com',
      fullName: 'Test User',
      password: 'TestPassword123!'
    });
    expect(result).toEqual(mockResponse.data);
  });

  test('should handle signup error', async () => {
    const mockError = {
      response: {
        data: { message: 'User already exists' },
        status: 400
      }
    };
    
    api.post.mockRejectedValue(mockError);
    
    await expect(authService.signup({
      email: 'test@example.com',
      fullName: 'Test User',
      password: 'TestPassword123!'
    })).rejects.toThrow('User already exists');
  });
});
```

### Integration Tests

```javascript
// AuthContext.test.jsx
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { AuthProvider } from '../contexts/AuthContext';
import { authService } from '../services/authService';

jest.mock('../services/authService');

const TestComponent = () => {
  const { user, isAuthenticated, login, logout } = useAuth();
  
  return (
    <div>
      <div data-testid="auth-status">
        {isAuthenticated ? 'Authenticated' : 'Not Authenticated'}
      </div>
      <div data-testid="user-email">{user?.email}</div>
      <button onClick={() => login('token', 'refreshToken', { email: 'test@example.com' })}>
        Login
      </button>
      <button onClick={logout}>Logout</button>
    </div>
  );
};

describe('AuthContext', () => {
  test('should provide authentication state', () => {
    render(
      <AuthProvider>
        <TestComponent />
      </AuthProvider>
    );
    
    expect(screen.getByTestId('auth-status')).toHaveTextContent('Not Authenticated');
  });

  test('should login user successfully', async () => {
    render(
      <AuthProvider>
        <TestComponent />
      </AuthProvider>
    );
    
    fireEvent.click(screen.getByText('Login'));
    
    await waitFor(() => {
      expect(screen.getByTestId('auth-status')).toHaveTextContent('Authenticated');
      expect(screen.getByTestId('user-email')).toHaveTextContent('test@example.com');
    });
  });
});
```

## Best Practices

### Security

1. **Never store sensitive data in localStorage** - Only store tokens and non-sensitive user data
2. **Always validate user input** - Sanitize and validate all form inputs
3. **Use HTTPS in production** - Ensure all API calls use secure connections
4. **Implement proper error handling** - Don't expose sensitive information in error messages
5. **Handle token expiration gracefully** - Implement automatic token refresh

### Performance

1. **Lazy load authentication components** - Only load auth components when needed
2. **Implement proper loading states** - Show loading indicators during auth operations
3. **Cache user data appropriately** - Store user data in context to avoid repeated API calls
4. **Optimize bundle size** - Use code splitting for auth-related components

### User Experience

1. **Provide clear error messages** - Give users actionable feedback
2. **Implement proper form validation** - Validate inputs before submission
3. **Show loading states** - Indicate when operations are in progress
4. **Handle edge cases** - Account for network failures and timeouts
5. **Implement proper navigation** - Redirect users appropriately after auth actions

### Code Organization

1. **Separate concerns** - Keep auth logic separate from UI components
2. **Use custom hooks** - Create reusable hooks for auth operations
3. **Implement proper TypeScript types** - Define interfaces for auth data
4. **Follow consistent patterns** - Use consistent error handling and state management
5. **Write comprehensive tests** - Test all auth flows and edge cases

## Troubleshooting

### Common Issues

1. **"useAuth must be used within an AuthProvider"**
   - Ensure components are wrapped with AuthProvider
   - Check component hierarchy

2. **"Token refresh failed"**
   - Check refresh token validity
   - Verify API endpoint configuration
   - Check network connectivity

3. **"Authentication state not updating"**
   - Verify localStorage is working
   - Check for JavaScript errors
   - Ensure proper event handling

4. **"API calls failing with 401"**
   - Check token format and validity
   - Verify Authorization header
   - Check token expiration

### Debug Mode

Enable debug logging by setting:
```javascript
localStorage.setItem('debug', 'true');
```

This will log detailed authentication information to the console.

## Future Enhancements

1. **Biometric Authentication** - Fingerprint and face recognition support
2. **Multi-device Management** - Track and manage multiple device sessions
3. **Advanced Security Features** - Device fingerprinting and anomaly detection
4. **Offline Support** - Handle authentication when offline
5. **Progressive Web App Features** - Service worker integration for auth
