const { User, Role, RolePermission } = require("../config/db.config");
const logger = require("../config/logger");
const ApiError = require("../utils/ApiError");
const ApiResponse = require("../utils/ApiResponse");
const asyncHandler = require("../utils/asyncHandler");
const Email = require("../utils/Email");

/**
 * Get current user's profile information
 * Uses the authenticated user from req.user (set by auth middleware)
 */
const getCurrentUser = asyncHandler(async (req, res) => {
  if (!req.user) {
    throw new ApiError(401, "User not authenticated");
  }

  // Format user data with role and permissions
  const userData = req.user.toJSON();
  const formattedUser = {
    id: userData.id,
    email: userData.email,
    fullName: userData.fullName,
    phoneNumber: userData.phoneNumber,
    isKycVerified: userData.isKycVerified,
    status: userData.status,
    emailVerifiedAt: userData.emailVerifiedAt,
    lastLoginAt: userData.lastLoginAt,
    roleId: userData.roleId,
    cognitoSub: userData.cognitoSub,
    cognitoUsername: userData.cognitoUsername,
    revokeAccess: userData.revokeAccess,
    customView: userData.customView || { responsive: "auto" },
    createdAt: userData.createdAt,
    updatedAt: userData.updatedAt,
    role: userData.role
      ? {
          id: userData.role.id,
          name: userData.role.name,
          type: userData.role.type,
          description: userData.role.description,
          is_active: userData.role.is_active,
        }
      : null,
    permissions:
      userData.role && userData.role.permissions
        ? userData.role.permissions.map((permission) => ({
            id: permission.id,
            resource: permission.resource,
            action: permission.action,
          }))
        : [],
  };

  return ApiResponse.success(res, {
    success: true,
    message: "User profile retrieved successfully",
    data: formattedUser,
  });
});

/**
 * Get current user's ID token from stored Cognito tokens
 */
const getCurrentUserTokens = asyncHandler(async (req, res) => {
  if (!req.user) {
    throw new ApiError(401, "User not authenticated");
  }

  // Get user with fresh data from database
  const user = await User.findByPk(req.user.id);
  if (!user) {
    throw new ApiError(404, "User not found");
  }

  // Parse stored Cognito tokens
  let cognitoTokens = null;
  if (user.cognitoTokens) {
    try {
      cognitoTokens =
        typeof user.cognitoTokens === "string"
          ? JSON.parse(user.cognitoTokens)
          : user.cognitoTokens;
    } catch (error) {
      logger.error("Error parsing stored Cognito tokens", { error: error.message, userId: user.id });
      cognitoTokens = null;
    }
  }

  if (!cognitoTokens) {
    throw new ApiError(
      404,
      "No Cognito tokens found for user. Please login again.",
    );
  }

  // Return tokens (excluding sensitive data)
  const tokenInfo = {
    hasAccessToken: !!cognitoTokens.accessToken,
    hasIdToken: !!cognitoTokens.idToken,
    hasRefreshToken: !!cognitoTokens.refreshToken,
    tokenType: cognitoTokens.tokenType || "Bearer",
    expiresIn: cognitoTokens.expiresIn,
    // Include actual tokens for client use
    tokens: {
      accessToken: cognitoTokens.accessToken,
      idToken: cognitoTokens.idToken,
      refreshToken: cognitoTokens.refreshToken,
      tokenType: cognitoTokens.tokenType || "Bearer",
      expiresIn: cognitoTokens.expiresIn,
    },
  };

  return ApiResponse.success(res, {
    success: true,
    message: "User tokens retrieved successfully",
    data: tokenInfo,
  });
});

/**
 * Get user by ID (admin only)
 */
const getUserById = asyncHandler(async (req, res) => {
  const { id } = req.params;

  const user = await User.findByPk(id, {
    include: [
      {
        model: Role,
        as: "role",
        include: [{ model: RolePermission, as: "permissions" }],
      },
    ],
  });

  if (!user) {
    throw new ApiError(404, "User not found");
  }

  // Format user data
  const userData = user.toJSON();
  const formattedUser = {
    id: userData.id,
    email: userData.email,
    fullName: userData.fullName,
    phoneNumber: userData.phoneNumber,
    isKycVerified: userData.isKycVerified,
    status: userData.status,
    emailVerifiedAt: userData.emailVerifiedAt,
    lastLoginAt: userData.lastLoginAt,
    roleId: userData.roleId,
    cognitoSub: userData.cognitoSub,
    cognitoUsername: userData.cognitoUsername,
    revokeAccess: userData.revokeAccess,
    customView: userData.customView || { responsive: "auto" },
    createdAt: userData.createdAt,
    updatedAt: userData.updatedAt,
    role: userData.role
      ? {
          id: userData.role.id,
          name: userData.role.name,
          type: userData.role.type,
          description: userData.role.description,
          is_active: userData.role.is_active,
        }
      : null,
    permissions:
      userData.role && userData.role.permissions
        ? userData.role.permissions.map((permission) => ({
            id: permission.id,
            resource: permission.resource,
            action: permission.action,
          }))
        : [],
  };

  return ApiResponse.success(res, {
    success: true,
    message: "User retrieved successfully",
    data: formattedUser,
  });
});

/**
 * Get all users (admin only)
 */
const getAllUsers = asyncHandler(async (req, res) => {
  const { page = 1, limit = 10, status, role, search } = req.query;
  const offset = (page - 1) * limit;

  // Build where clause
  const whereClause = {};
  if (status) whereClause.status = status;
  if (role) whereClause.roleId = role;

  // Build search clause
  const searchClause = search
    ? {
        [require("sequelize").Op.or]: [
          { email: { [require("sequelize").Op.iLike]: `%${search}%` } },
          { fullName: { [require("sequelize").Op.iLike]: `%${search}%` } },
        ],
      }
    : {};

  const { count, rows: users } = await User.findAndCountAll({
    where: { 
      ...whereClause, 
      ...searchClause
    },
    include: [
      {
        model: Role,
        as: "role",
        include: [{ model: RolePermission, as: "permissions" }],
      },
    ],
    limit: parseInt(limit),
    offset: parseInt(offset),
    order: [["createdAt", "DESC"]],
  });

  // Format users data
  const formattedUsers = users.map((user) => {
    const userData = user.toJSON();
    return {
      id: userData.id,
      email: userData.email,
      fullName: userData.fullName,
      phoneNumber: userData.phoneNumber,
      isKycVerified: userData.isKycVerified,
      status: userData.status,
      emailVerifiedAt: userData.emailVerifiedAt,
      lastLoginAt: userData.lastLoginAt,
      roleId: userData.roleId,
      cognitoSub: userData.cognitoSub,
      cognitoUsername: userData.cognitoUsername,
      revokeAccess: userData.revokeAccess,
      customView: userData.customView || { responsive: "auto" },
      createdAt: userData.createdAt,
      updatedAt: userData.updatedAt,
      role: userData.role
        ? {
            id: userData.role.id,
            name: userData.role.name,
            type: userData.role.type,
            description: userData.role.description,
            is_active: userData.role.is_active,
          }
        : null,
      permissions:
        userData.role && userData.role.permissions
          ? userData.role.permissions.map((permission) => ({
              id: permission.id,
              resource: permission.resource,
              action: permission.action,
            }))
          : [],
    };
  });

  const pagination = {
    currentPage: parseInt(page),
    totalPages: Math.ceil(count / limit),
    totalUsers: count,
    usersPerPage: parseInt(limit),
  };

  return ApiResponse.success(res, {
    success: true,
    message: "Users retrieved successfully",
    data: {
      users: formattedUsers,
      pagination,
    },
  });
});

/**
 * Update current user's profile
 */
const updateCurrentUser = asyncHandler(async (req, res) => {
  if (!req.user) {
    throw new ApiError(401, "User not authenticated");
  }

  const { fullName, phoneNumber } = req.body;
  const allowedUpdates = {};

  if (fullName !== undefined) allowedUpdates.fullName = fullName;
  if (phoneNumber !== undefined) allowedUpdates.phoneNumber = phoneNumber;

  if (Object.keys(allowedUpdates).length === 0) {
    throw new ApiError(400, "No valid fields to update");
  }

  await req.user.update(allowedUpdates);

  // Get updated user with role and permissions
  const updatedUser = await User.findByPk(req.user.id, {
    include: [
      {
        model: Role,
        as: "role",
        include: [{ model: RolePermission, as: "permissions" }],
      },
    ],
  });

  // Format user data
  const userData = updatedUser.toJSON();
  const formattedUser = {
    id: userData.id,
    email: userData.email,
    fullName: userData.fullName,
    phoneNumber: userData.phoneNumber,
    isKycVerified: userData.isKycVerified,
    status: userData.status,
    emailVerifiedAt: userData.emailVerifiedAt,
    lastLoginAt: userData.lastLoginAt,
    roleId: userData.roleId,
    cognitoSub: userData.cognitoSub,
    cognitoUsername: userData.cognitoUsername,
    customView: userData.customView || { responsive: "auto" },
    createdAt: userData.createdAt,
    updatedAt: userData.updatedAt,
    role: userData.role
      ? {
          id: userData.role.id,
          name: userData.role.name,
          type: userData.role.type,
          description: userData.role.description,
          is_active: userData.role.is_active,
        }
      : null,
    permissions:
      userData.role && userData.role.permissions
        ? userData.role.permissions.map((permission) => ({
            id: permission.id,
            resource: permission.resource,
            action: permission.action,
          }))
        : [],
  };

  return ApiResponse.success(res, {
    success: true,
    message: "User profile updated successfully",
    data: formattedUser,
  });
});

/**
 * Change user role (admin only)
 */
const changeUserRole = asyncHandler(async (req, res) => {
  const { userId } = req.params;
  const { roleId } = req.body;

  // Validate required fields
  if (!roleId) {
    throw new ApiError(400, "Role ID is required");
  }

  // Check if user exists
  const user = await User.findByPk(userId, {
    include: [
      {
        model: Role,
        as: "role",
        include: [{ model: RolePermission, as: "permissions" }],
      },
    ],
  });

  if (!user) {
    throw new ApiError(404, "User not found");
  }

  // Check if role exists and is active
  const role = await Role.findByPk(roleId);
  if (!role) {
    throw new ApiError(404, "Role not found");
  }

  if (!role.is_active) {
    throw new ApiError(400, "Cannot assign inactive role");
  }

  // Prevent users from changing their own role
  if (req.user && req.user.id === parseInt(userId)) {
    throw new ApiError(400, "You cannot change your own role");
  }

  // Store old role for logging
  const oldRole = user.role ? user.role.name : "No Role";

  // Update user role
  await user.update({ roleId });

  // Get updated user with new role and permissions
  const updatedUser = await User.findByPk(userId, {
    include: [
      {
        model: Role,
        as: "role",
        include: [{ model: RolePermission, as: "permissions" }],
      },
    ],
  });

  // Format user data
  const userData = updatedUser.toJSON();
  const formattedUser = {
    id: userData.id,
    email: userData.email,
    fullName: userData.fullName,
    phoneNumber: userData.phoneNumber,
    isKycVerified: userData.isKycVerified,
    status: userData.status,
    emailVerifiedAt: userData.emailVerifiedAt,
    lastLoginAt: userData.lastLoginAt,
    roleId: userData.roleId,
    cognitoSub: userData.cognitoSub,
    cognitoUsername: userData.cognitoUsername,
    customView: userData.customView || { responsive: "auto" },
    createdAt: userData.createdAt,
    updatedAt: userData.updatedAt,
    role: userData.role
      ? {
          id: userData.role.id,
          name: userData.role.name,
          type: userData.role.type,
          description: userData.role.description,
          is_active: userData.role.is_active,
        }
      : null,
    permissions:
      userData.role && userData.role.permissions
        ? userData.role.permissions.map((permission) => ({
            id: permission.id,
            resource: permission.resource,
            action: permission.action,
          }))
        : [],
  };

  return ApiResponse.success(res, {
    success: true,
    message: `User role changed from "${oldRole}" to "${role.name}" successfully`,
    data: {
      user: formattedUser,
      roleChange: {
        oldRole,
        newRole: role.name,
        changedBy: req.user ? req.user.id : null,
        changedAt: new Date().toISOString(),
      },
    },
  });
});

/**
 * Create a new user (admin only)
 */
const createUser = asyncHandler(async (req, res) => {
  const { email, fullName, phoneNumber, roleId, password, language = 'en' } = req.body;

  // Validate required fields
  if (!email || !fullName || !roleId || !password) {
    throw new ApiError(400, "Email, full name, role ID, and password are required");
  }

  // Validate password strength
  if (password.length < 8) {
    throw new ApiError(400, "Password must be at least 8 characters long");
  }

  // Check if user already exists
  const existingUser = await User.findOne({ where: { email } });
  if (existingUser) {
    throw new ApiError(400, "User with this email already exists");
  }

  // Check if phone number is taken (if provided)
  if (phoneNumber) {
    const existingPhone = await User.findOne({ where: { phoneNumber } });
    if (existingPhone) {
      throw new ApiError(400, "Phone number is already registered");
    }
  }

  // Validate role exists and is active
  const role = await Role.findByPk(roleId);
  if (!role) {
    throw new ApiError(404, "Role not found");
  }

  if (!role.is_active) {
    throw new ApiError(400, "Cannot assign inactive role");
  }

  // Hash the password
  const bcrypt = require("bcrypt");
  const hashedPassword = await bcrypt.hash(password, 12);

  // Create user in local database
  const user = await User.create({
    email,
    fullName,
    phoneNumber,
    password: hashedPassword,
    roleId,
    language, // Include language preference
    status: "active", // Admin-created users are immediately active
    emailVerifiedAt: new Date(), // Admin-created users are considered email verified
    // Clear any verification codes since admin-created users are immediately verified
    emailVerificationCode: null,
    emailVerificationExpiresAt: null,
    passwordResetCode: null,
    passwordResetExpiresAt: null,
  });

  // Create Cognito account for the user
  try {
    const CognitoAuthService = require("../services/cognito.service");
    const cognitoService = new CognitoAuthService();

    if (cognitoService.isConfigured) {
      logger.info("Creating Cognito account for admin-created user", { email: user.email });

      // Create user in Cognito using AdminCreateUser (creates confirmed user)
      const cognitoResult =
        await cognitoService.createCognitoUserAndSendVerification(
          user.email,
          user.fullName,
          user.phoneNumber,
        );

      if (cognitoResult && cognitoResult.success) {
        logger.info("Cognito user created successfully", { 
          cognitoSub: cognitoResult.cognitoSub,
          email: user.email 
        });

        // Update user with Cognito info
        await user.update({
          cognitoSub: cognitoResult.cognitoSub,
          cognitoUsername: cognitoResult.cognitoUsername,
        });

        // Set up permanent password for the newly created Cognito user
        try {
          await cognitoService.setUserPermanentPassword(
            cognitoResult.cognitoSub,
            null,
          );
          logger.info("Permanent password set for admin-created Cognito user", { email: user.email });
        } catch (passwordError) {
          logger.error("Failed to set permanent password for admin-created user", { 
            email: user.email, 
            error: passwordError.message 
          });
          // Continue with user creation even if password setup fails
        }
      }
    } else {
      logger.warn("Cognito is not configured, user created without Cognito account", { email: user.email });
    }
  } catch (cognitoError) {
    logger.error("Failed to create Cognito account for admin-created user", { 
      email: user.email, 
      error: cognitoError.message 
    });

    // Log specific error details for debugging
    if (cognitoError.name === "InvalidParameterException") {
      if (cognitoError.message.includes("phone number")) {
        logger.error("Phone number format error", { error: cognitoError.message, email: user.email });
      }
    }

    // Don't fail user creation if Cognito creation fails
    // The user can still be created and use alternative authentication methods
    logger.warn("User created successfully but Cognito account creation failed. Authentication will be set up on first login.", { email: user.email });
  }

  // Get created user with role and permissions
  const createdUser = await User.findByPk(user.id, {
    include: [
      {
        model: Role,
        as: "role",
        include: [{ model: RolePermission, as: "permissions" }],
      },
    ],
  });

  // Format user data
  const userData = createdUser.toJSON();
  const formattedUser = {
    id: userData.id,
    email: userData.email,
    fullName: userData.fullName,
    phoneNumber: userData.phoneNumber,
    isKycVerified: userData.isKycVerified,
    status: userData.status,
    emailVerifiedAt: userData.emailVerifiedAt,
    lastLoginAt: userData.lastLoginAt,
    roleId: userData.roleId,
    cognitoSub: userData.cognitoSub,
    cognitoUsername: userData.cognitoUsername,
    customView: userData.customView || { responsive: "auto" },
    createdAt: userData.createdAt,
    updatedAt: userData.updatedAt,
    role: userData.role
      ? {
          id: userData.role.id,
          name: userData.role.name,
          type: userData.role.type,
          description: userData.role.description,
          is_active: userData.role.is_active,
        }
      : null,
    permissions:
      userData.role && userData.role.permissions
        ? userData.role.permissions.map((permission) => ({
            id: permission.id,
            resource: permission.resource,
            action: permission.action,
          }))
        : [],
  };

  // Send admin-created password email to the created user
  try {
    const Email = require("../utils/Email");
    
    await Email.sendAdminCreatedPasswordEmail(
      user.email,
      user.fullName,
      password, // Send the plain text password
      role.name,
      user.language || 'en'
    );
    logger.info(`Admin-created password email sent to ${user.email}`);
  } catch (emailError) {
    logger.warn(`Failed to send admin-created password email to ${user.email}`, { 
      email: user.email, 
      error: emailError.message 
    });
    // Don't fail the user creation if email fails
  }

  return ApiResponse.created(res, {
    success: true,
    message: "User created successfully and login credentials sent via email",
    data: {
      user: formattedUser,
      createdBy: req.user ? req.user.id : null,
      createdAt: new Date().toISOString(),
    },
  });
});

/**
 * Toggle user access (admin only)
 * Unified endpoint to revoke or restore user access based on current state
 * PUT /api/v1/users/{userId}/active-inactive
 */
const toggleUserAccess = asyncHandler(async (req, res) => {
  const { userId } = req.params;

  // Check if user exists
  const user = await User.findByPk(userId, {
    attributes: ['id', 'email', 'fullName', 'language', 'status', 'revokeAccess'],
    include: [
      {
        model: Role,
        as: "role",
        include: [{ model: RolePermission, as: "permissions" }],
      },
    ],
  });

  if (!user) {
    throw new ApiError(404, "User not found");
  }

  // Prevent admins from revoking their own access
  if (req.user && req.user.id === parseInt(userId)) {
    throw new ApiError(400, "You cannot modify your own access");
  }

  // Determine action based on current state
  const isCurrentlyRevoked = user.revokeAccess;
  const newRevokeAccessState = !isCurrentlyRevoked;
  const action = isCurrentlyRevoked ? "restore" : "revoke";

  // Update user access state
  await user.update({ revokeAccess: newRevokeAccessState });

  // Get updated user with role and permissions
  const updatedUser = await User.findByPk(userId, {
    include: [
      {
        model: Role,
        as: "role",
        include: [{ model: RolePermission, as: "permissions" }],
      },
    ],
  });

  // Send appropriate email notification
  try {
    if (action === "revoke") {
      const _revokedByAdmin = req.user ? `${req.user.fullName} (ID: ${req.user.id})` : 'System Administrator';
      await Email.sendAccessRevocationEmail(user.email, user.fullName, user.language || 'en');
      console.warn(`Access revocation email sent to ${user.email}`);
    } else {
      await Email.sendAccessRestorationEmail(user.email, user.fullName, user.language || 'en');
      console.warn(`Access restoration email sent to ${user.email}`);
    }
  } catch (emailError) {
    console.error(`Failed to send access ${action} email to ${user.email}:`, emailError.message);
    // Don't throw error - email failure shouldn't prevent access change
  }

  // Format user data
  const userData = updatedUser.toJSON();
  const formattedUser = {
    id: userData.id,
    email: userData.email,
    fullName: userData.fullName,
    phoneNumber: userData.phoneNumber,
    isKycVerified: userData.isKycVerified,
    status: userData.status,
    emailVerifiedAt: userData.emailVerifiedAt,
    lastLoginAt: userData.lastLoginAt,
    roleId: userData.roleId,
    cognitoSub: userData.cognitoSub,
    cognitoUsername: userData.cognitoUsername,
    revokeAccess: userData.revokeAccess,
    customView: userData.customView || { responsive: "auto" },
    createdAt: userData.createdAt,
    updatedAt: userData.updatedAt,
    role: userData.role
      ? {
          id: userData.role.id,
          name: userData.role.name,
          type: userData.role.type,
          description: userData.role.description,
          is_active: userData.role.is_active,
        }
      : null,
    permissions:
      userData.role && userData.role.permissions
        ? userData.role.permissions.map((permission) => ({
            id: permission.id,
            resource: permission.resource,
            action: permission.action,
          }))
        : [],
  };

  const actionMessage = action === "revoke" 
    ? `Access revoked successfully for user ${user.email}`
    : `Access restored successfully for user ${user.email}`;

  return ApiResponse.success(res, {
    success: true,
    message: actionMessage,
    data: {
      user: formattedUser,
      action: action === "revoke" ? "access_revoked" : "access_restored",
      performedBy: req.user ? req.user.id : null,
      performedAt: new Date().toISOString(),
      previousState: isCurrentlyRevoked ? "revoked" : "active",
      newState: newRevokeAccessState ? "revoked" : "active",
    },
  });
});

/**
 * Change user's language preference
 * Uses the authenticated user from req.user (set by auth middleware)
 */
const changeUserLanguage = asyncHandler(async (req, res) => {
  if (!req.user) {
    throw new ApiError(401, "User not authenticated");
  }

  const { language } = req.body;

  if (!language) {
    throw new ApiError(400, "Language is required");
  }

  // Validate language format (2-10 characters, lowercase with optional country code)
  const languageRegex = /^[a-z]{2}(-[A-Z]{2})?$/;
  if (!languageRegex.test(language)) {
    throw new ApiError(400, "Language must be a valid language code (e.g., 'en', 'ar', 'fr', 'en-US')");
  }

  // Update user's language preference
  await req.user.update({ language });

  // Get updated user with role and permissions
  const updatedUser = await User.findByPk(req.user.id, {
    include: [
      {
        model: Role,
        as: "role",
        include: [{ model: RolePermission, as: "permissions" }],
      },
    ],
  });

  // Format user data
  const userData = updatedUser.toJSON();
  const formattedUser = {
    id: userData.id,
    email: userData.email,
    fullName: userData.fullName,
    phoneNumber: userData.phoneNumber,
    isKycVerified: userData.isKycVerified,
    status: userData.status,
    emailVerifiedAt: userData.emailVerifiedAt,
    lastLoginAt: userData.lastLoginAt,
    roleId: userData.roleId,
    cognitoSub: userData.cognitoSub,
    cognitoUsername: userData.cognitoUsername,
    language: userData.language,
    customView: userData.customView || { responsive: "auto" },
    createdAt: userData.createdAt,
    updatedAt: userData.updatedAt,
    role: userData.role
      ? {
          id: userData.role.id,
          name: userData.role.name,
          type: userData.role.type,
          description: userData.role.description,
          is_active: userData.role.is_active,
        }
      : null,
    permissions:
      userData.role && userData.role.permissions
        ? userData.role.permissions.map((permission) => ({
            id: permission.id,
            resource: permission.resource,
            action: permission.action,
          }))
        : [],
  };

  return ApiResponse.success(res, {
    user: formattedUser,
    message: `Language preference updated to ${language}`,
  });
});

/**
 * Update user's custom view settings
 * PUT /api/v1/users/me/custom-view
 */
const updateCustomView = asyncHandler(async (req, res) => {
  if (!req.user) {
    throw new ApiError(401, "User not authenticated");
  }

  const { customView } = req.body;

  if (!customView) {
    throw new ApiError(400, "Custom view settings are required");
  }

  // Validate that customView is an object
  if (typeof customView !== 'object' || Array.isArray(customView)) {
    throw new ApiError(400, "Custom view must be a valid JSON object");
  }

  // Update user's custom view
  await req.user.update({ customView });

  // Get updated user
  const updatedUser = await User.findByPk(req.user.id, {
    attributes: ['id', 'email', 'customView', 'updatedAt'],
  });

  return ApiResponse.success(res, {
    success: true,
    message: "Custom view settings updated successfully",
    data: {
      customView: updatedUser.customView,
      updatedAt: updatedUser.updatedAt,
    },
  });
});

module.exports = {
  getCurrentUser,
  getCurrentUserTokens,
  getUserById,
  getAllUsers,
  updateCurrentUser,
  changeUserRole,
  createUser,
  toggleUserAccess,
  changeUserLanguage,
  updateCustomView,
};
