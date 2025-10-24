# User Soft Delete and Restoration Guide

## Overview

This guide explains how to implement user soft deletion with Cognito integration, allowing for user restoration and clean signup after deletion.

## Table of Contents

1. [Implementation Strategy](#implementation-strategy)
2. [User Model Configuration](#user-model-configuration)
3. [Service Methods](#service-methods)
4. [Controller Implementation](#controller-implementation)
5. [Flow Scenarios](#flow-scenarios)
6. [Cognito Recreation Strategy](#cognito-recreation-strategy)
7. [API Endpoints](#api-endpoints)
8. [Database Considerations](#database-considerations)

## Implementation Strategy

### Core Concepts

- **Soft Delete**: User record marked as deleted but preserved in database
- **Cognito Deletion**: AWS Cognito user removed from User Pool
- **Restoration**: Admin can restore soft deleted users
- **Clean Signup**: Deleted users can signup as new users

## User Model Configuration

### Enable Soft Delete

```javascript
// In models/user.model.js
module.exports = (sequelize, DataTypes) => {
  const User = sequelize.define(
    "User",
    {
      // ... existing fields
    },
    {
      tableName: "users",
      timestamps: true,
      paranoid: true, // Enable soft delete
      deletedAt: 'deletedAt',
      createdAt: "created_at",
      updatedAt: "updated_at",
      // ... rest of config
    }
  );
  
  return User;
};
```

## Service Methods

### User Service

```javascript
// In services/user.service.js

/**
 * Soft delete user and remove from Cognito
 */
const softDeleteUser = async (userId) => {
  const user = await User.findByPk(userId);
  
  if (!user) {
    throw new ApiError(404, "User not found");
  }
  
  // Delete from Cognito User Pool
  if (user.cognitoSub) {
    await cognitoService.deleteUser(user.cognitoSub);
  }
  
  // Soft delete in database
  await user.destroy();
  
  return { message: "User soft deleted and Cognito user removed" };
};

/**
 * Restore soft deleted user
 */
const restoreUser = async (userId) => {
  const user = await User.findOne({
    where: { id: userId },
    paranoid: false // Include soft deleted records
  });
  
  if (!user || !user.deletedAt) {
    throw new ApiError(404, "Soft deleted user not found");
  }
  
  // Restore user
  await user.restore();
  
  // Check if Cognito user exists
  let cognitoUser = null;
  if (user.cognitoSub) {
    try {
      cognitoUser = await cognitoService.getUser(user.cognitoSub);
    } catch (error) {
      // Cognito user doesn't exist
      cognitoUser = null;
    }
  }
  
  // If Cognito user doesn't exist, recreate it
  if (!cognitoUser) {
    const newCognitoUser = await cognitoService.createUser({
      email: user.email,
      fullName: user.fullName,
      phoneNumber: user.phoneNumber,
      temporaryPassword: true
    });
    
    // Update user with new Cognito data
    await user.update({
      cognitoSub: newCognitoUser.sub,
      cognitoUsername: newCognitoUser.username,
      status: 'pending_verification',
      emailVerifiedAt: null,
      lastLoginAt: null,
      cognitoTokens: null
    });
    
    return { 
      message: "User restored with new Cognito account", 
      user,
      requiresPasswordReset: true,
      temporaryPassword: newCognitoUser.temporaryPassword
    };
  }
  
  // If Cognito user exists, just reset status
  await user.update({
    status: 'pending_verification',
    emailVerifiedAt: null,
    lastLoginAt: null,
    cognitoTokens: null
  });
  
  return { 
    message: "User restored with existing Cognito account", 
    user,
    requiresPasswordReset: false
  };
};

/**
 * Check if user can signup
 */
const canUserSignup = async (email) => {
  const existingUser = await User.findOne({
    where: { email },
    paranoid: false
  });
  
  if (existingUser && !existingUser.deletedAt) {
    return { canSignup: false, reason: "User already exists" };
  }
  
  return { canSignup: true };
};

/**
 * Get soft deleted users
 */
const getSoftDeletedUsers = async () => {
  return await User.findAll({
    where: { deletedAt: { [Op.ne]: null } },
    paranoid: false,
    attributes: ['id', 'email', 'fullName', 'deletedAt', 'status'],
    order: [['deletedAt', 'DESC']]
  });
};
```

### Cognito Service

```javascript
// In services/cognito.service.js

/**
 * Create new Cognito user
 */
const createUser = async (userData) => {
  const { email, fullName, phoneNumber, temporaryPassword = true } = userData;
  
  const params = {
    UserPoolId: process.env.COGNITO_USER_POOL_ID,
    Username: email,
    UserAttributes: [
      { Name: 'email', Value: email },
      { Name: 'name', Value: fullName },
      { Name: 'email_verified', Value: 'false' }
    ],
    TemporaryPassword: temporaryPassword ? generateTemporaryPassword() : undefined,
    MessageAction: 'SUPPRESS' // Don't send welcome email
  };
  
  if (phoneNumber) {
    params.UserAttributes.push({ Name: 'phone_number', Value: phoneNumber });
  }
  
  const result = await cognitoClient.adminCreateUser(params).promise();
  
  return {
    sub: result.User.Username,
    username: result.User.Username,
    temporaryPassword: result.User.TemporaryPassword
  };
};

/**
 * Get Cognito user
 */
const getUser = async (cognitoSub) => {
  const params = {
    UserPoolId: process.env.COGNITO_USER_POOL_ID,
    Username: cognitoSub
  };
  
  const result = await cognitoClient.adminGetUser(params).promise();
  return result;
};

/**
 * Delete Cognito user
 */
const deleteUser = async (cognitoSub) => {
  const params = {
    UserPoolId: process.env.COGNITO_USER_POOL_ID,
    Username: cognitoSub
  };
  
  await cognitoClient.adminDeleteUser(params).promise();
};

/**
 * Generate temporary password
 */
const generateTemporaryPassword = () => {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$%^&*';
  let password = '';
  for (let i = 0; i < 12; i++) {
    password += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return password;
};
```

### Auth Service

```javascript
// In services/auth.service.js

/**
 * Handle user registration
 */
const registerNewUser = async (userData) => {
  const { email } = userData;
  
  // Check if soft deleted user exists
  const softDeletedUser = await User.findOne({
    where: { email },
    paranoid: false
  });
  
  if (softDeletedUser && softDeletedUser.deletedAt) {
    // Soft deleted user exists - create new Cognito user
    const cognitoUser = await cognitoService.createUser(userData);
    
    // Create new user record
    const user = await User.create({
      ...userData,
      cognitoSub: cognitoUser.sub,
      cognitoUsername: cognitoUser.username,
      status: 'pending_verification'
    });
    
    return user;
  }
  
  // No soft deleted user - create normally
  const cognitoUser = await cognitoService.createUser(userData);
  const user = await User.create({
    ...userData,
    cognitoSub: cognitoUser.sub,
    cognitoUsername: cognitoUser.username,
    status: 'pending_verification'
  });
  
  return user;
};
```

## Controller Implementation

### User Controller

```javascript
// In controllers/user.controller.js

/**
 * Soft delete user (admin only)
 */
const softDeleteUser = asyncHandler(async (req, res) => {
  const { userId } = req.params;
  
  const result = await userService.softDeleteUser(userId);
  
  return ApiResponse.success(res, {
    success: true,
    message: result.message
  });
});

/**
 * Restore user (admin only)
 */
const restoreUser = asyncHandler(async (req, res) => {
  const { userId } = req.params;
  
  const result = await userService.restoreUser(userId);
  
  const response = {
    success: true,
    message: result.message,
    data: {
      user: result.user,
      requiresPasswordReset: result.requiresPasswordReset
    }
  };
  
  // Include temporary password if needed (admin only)
  if (result.requiresPasswordReset && result.temporaryPassword) {
    response.data.temporaryPassword = result.temporaryPassword;
  }
  
  return ApiResponse.success(res, response);
});

/**
 * Get soft deleted users (admin only)
 */
const getSoftDeletedUsers = asyncHandler(async (req, res) => {
  const users = await userService.getSoftDeletedUsers();
  
  return ApiResponse.success(res, {
    success: true,
    data: users
  });
});
```

### Auth Controller

```javascript
// In controllers/auth.controller.js

/**
 * Check if user can signup
 */
const checkSignupAvailability = asyncHandler(async (req, res) => {
  const { email } = req.body;
  
  const result = await userService.canUserSignup(email);
  
  return ApiResponse.success(res, {
    success: true,
    data: result
  });
});

/**
 * Register new user
 */
const register = asyncHandler(async (req, res) => {
  const userData = req.body;
  
  const user = await authService.registerNewUser(userData);
  
  return ApiResponse.created(res, {
    success: true,
    message: "User registered successfully",
    data: user
  });
});
```

## Flow Scenarios

### Scenario 1: User Soft Deleted + Cognito Deleted

1. **Admin soft deletes user**:
   ```javascript
   // User soft deleted + Cognito user deleted
   await user.destroy();
   await cognitoService.deleteUser(user.cognitoSub);
   ```

2. **User tries to signup**:
   ```javascript
   // Can signup because email is available (soft deleted)
   // Creates new user record + new Cognito user
   const newUser = await authService.registerNewUser(userData);
   ```

3. **Admin restores user**:
   ```javascript
   // Restores user record
   // Recreates Cognito user with temporary password
   const result = await userService.restoreUser(userId);
   ```

### Scenario 2: User Soft Deleted + Cognito Kept

1. **Admin soft deletes user**:
   ```javascript
   // User soft deleted + Cognito user kept
   await user.destroy();
   // Cognito user remains active
   ```

2. **User tries to signup**:
   ```javascript
   // Cannot signup (email still exists in Cognito)
   // Admin must restore user
   ```

3. **Admin restores user**:
   ```javascript
   // Restores user record
   // Uses existing Cognito user
   const result = await userService.restoreUser(userId);
   ```

## Cognito Recreation Strategy

### When Cognito User Doesn't Exist

1. **Check Cognito User**: Verify if user exists in Cognito
2. **Create New User**: If not exists, create new Cognito user
3. **Generate Temporary Password**: Create secure temporary password
4. **Update User Record**: Link new Cognito data to user
5. **Reset Status**: Set user status to pending verification

### When Cognito User Exists

1. **Check Cognito User**: Verify if user exists in Cognito
2. **Use Existing User**: If exists, use existing Cognito user
3. **Reset Status**: Set user status to pending verification
4. **Clear Tokens**: Remove stored Cognito tokens

## API Endpoints

### Admin Endpoints

```javascript
// Soft delete user
DELETE /admin/users/:userId/soft-delete
Authorization: Bearer <admin-token>

// Restore user
POST /admin/users/:userId/restore
Authorization: Bearer <admin-token>

// Get soft deleted users
GET /admin/users/soft-deleted
Authorization: Bearer <admin-token>
```

### User Endpoints

```javascript
// Check signup availability
POST /auth/check-signup
Body: { email: "user@example.com" }

// Register new user
POST /auth/register
Body: { email, fullName, phoneNumber, password }
```

## Database Considerations

### Soft Delete Benefits

- **Data Preservation**: User data remains intact
- **Referential Integrity**: Related data (bookings, notifications) preserved
- **Audit Trail**: Clear record of deletions and restorations
- **Recovery**: Users can be restored when needed

### Query Considerations

```javascript
// Normal queries (exclude soft deleted)
const users = await User.findAll();

// Include soft deleted users
const allUsers = await User.findAll({ paranoid: false });

// Only soft deleted users
const deletedUsers = await User.findAll({
  where: { deletedAt: { [Op.ne]: null } },
  paranoid: false
});
```

### Index Considerations

```javascript
// Add index for soft deleted users
{
  fields: ['deletedAt'],
  name: 'idx_users_deleted_at'
}
```

## Security Considerations

### Temporary Passwords

- **Secure Generation**: Use cryptographically secure random generation
- **Expiration**: Set expiration time for temporary passwords
- **Admin Only**: Temporary passwords only visible to admins
- **Force Reset**: Require password change on first login

### Access Control

- **Admin Only**: Soft delete and restore operations restricted to admins
- **Audit Logging**: Log all soft delete and restore operations
- **Permission Checks**: Verify admin permissions before operations

## Best Practices

### Implementation

1. **Consistent Naming**: Use consistent naming for soft delete operations
2. **Error Handling**: Proper error handling for all operations
3. **Logging**: Log all soft delete and restore operations
4. **Testing**: Comprehensive testing for all scenarios

### User Experience

1. **Clear Messaging**: Provide clear messages for all operations
2. **Status Updates**: Update user status appropriately
3. **Email Notifications**: Notify users of account changes
4. **Support**: Provide support for restored users

## Troubleshooting

### Common Issues

1. **Cognito User Not Found**: Handle gracefully when Cognito user doesn't exist
2. **Email Conflicts**: Properly handle email uniqueness constraints
3. **Related Data**: Ensure related data is handled appropriately
4. **Permissions**: Verify admin permissions for all operations

### Debugging

1. **Logging**: Enable detailed logging for all operations
2. **Error Tracking**: Track errors in soft delete and restore operations
3. **Monitoring**: Monitor soft delete and restore operations
4. **Testing**: Regular testing of all scenarios

## Conclusion

This implementation provides a comprehensive solution for user soft deletion with Cognito integration, allowing for flexible user management while maintaining data integrity and providing a clean user experience.
