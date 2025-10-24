// models/User.js
module.exports = (sequelize, DataTypes) => {
  const User = sequelize.define(
    "User",
    {
      id: {
        type: DataTypes.BIGINT,
        primaryKey: true,
        autoIncrement: true,
      },
      email: {
        type: DataTypes.STRING(255),
        allowNull: false,
        unique: true,
        validate: {
          isEmail: true,
          len: [1, 255],
        },
      },
      fullName: {
        type: DataTypes.STRING(200),
        allowNull: false,
        field: "full_name",
        validate: {
          len: [1, 200],
        },
      },
      phoneNumber: {
        type: DataTypes.STRING(20),
        allowNull: true, // make not nullable
        unique: true,
        field: "phone_number",
        validate: {
          len: [10, 20],
          is: /^[+]?[1-9][\d]{0,15}$/, // E.164-like regex
        },
      },
      isKycVerified: {
        type: DataTypes.BOOLEAN,
        defaultValue: false,
        field: "is_kyc_verified",
      },
      status: {
        type: DataTypes.ENUM(
          "active",
          "inactive",
          "suspended",
          "pending_verification",
        ),
        defaultValue: "pending_verification",
      },
      emailVerifiedAt: {
        type: DataTypes.DATE,
        field: "email_verified_at",
      },
      lastLoginAt: {
        type: DataTypes.DATE,
        field: "last_login_at",
      },
      roleId: {
        type: DataTypes.BIGINT,
        allowNull: false,
        field: "role_id",
      },
      cognitoSub: {
        type: DataTypes.STRING(255),
        allowNull: true,
        field: "cognito_sub",
      },
      cognitoUsername: {
        type: DataTypes.STRING(255),
        allowNull: true,
        field: "cognito_username",
      },
      cognitoServicePassword: {
        type: DataTypes.STRING(255),
        allowNull: true,
        field: "cognito_service_password",
      },
      cognitoTokens: {
        type: DataTypes.JSON,
        allowNull: true,
        field: "cognito_tokens",
      },
      googleId: {
        type: DataTypes.STRING(255),
        allowNull: true,
        field: "google_id",
        comment: "Google OAuth user ID",
      },
      googleOAuthTokens: {
        type: DataTypes.JSON,
        allowNull: true,
        field: "google_oauth_tokens",
        comment: "Google OAuth tokens (access, refresh, id tokens)",
      },
      password: {
        type: DataTypes.STRING(255),
        allowNull: true,
        validate: {
          len: [8, 255],
        },
      },
      emailVerificationCode: {
        type: DataTypes.STRING(10),
        allowNull: true,
        field: "email_verification_code",
        comment: "6-digit verification code for email verification",
      },
      emailVerificationExpiresAt: {
        type: DataTypes.DATE,
        allowNull: true,
        field: "email_verification_expires_at",
        comment: "Expiration time for email verification code",
      },
      passwordResetCode: {
        type: DataTypes.STRING(10),
        allowNull: true,
        field: "password_reset_code",
        comment: "6-digit reset code for password reset",
      },
      passwordResetExpiresAt: {
        type: DataTypes.DATE,
        allowNull: true,
        field: "password_reset_expires_at",
        comment: "Expiration time for password reset code",
      },
      revokeAccess: {
        type: DataTypes.BOOLEAN,
        defaultValue: false,
        field: "revoke_access",
        comment: "Flag to revoke user access - prevents authentication when true",
      },
      language: {
        type: DataTypes.STRING(10),
        allowNull: true,
        defaultValue: 'en',
        field: "language",
        comment: "Preferred language code (e.g., 'en', 'ar', 'fr')",
        validate: {
          len: [2, 10],
        },
      },
      waitlistTokenUsed: {
        type: DataTypes.STRING(100),
        allowNull: true,
        field: "waitlist_token_used",
        comment: "Token that was used during waitlist signup",
      },
      waitlistSource: {
        type: DataTypes.STRING(50),
        allowNull: true,
        field: "waitlist_source",
        comment: "Source of waitlist signup: waitlist_users or waitlist_partners",
      },
      customView: {
        type: DataTypes.JSON,
        allowNull: true,
        defaultValue: { responsive: "auto" },
        field: "custom_view",
        comment: "User's custom view preferences and settings - dynamic JSON field",
      },
      createdAt: {
        type: DataTypes.DATE,
        defaultValue: DataTypes.NOW,
        field: "created_at",
      },
      updatedAt: {
        type: DataTypes.DATE,
        defaultValue: DataTypes.NOW,
        field: "updated_at",
      },
    },
    {
      tableName: "users",
      timestamps: true,
      createdAt: "created_at",
      updatedAt: "updated_at",
      indexes: [
        { name: "idx_users_email", fields: ["email"] },
        { name: "idx_users_full_name", fields: ["full_name"] },
        { name: "idx_users_phone_number", fields: ["phone_number"] },
        { name: "idx_users_status", fields: ["status"] },
        { name: "idx_users_is_kyc_verified", fields: ["is_kyc_verified"] },
        { name: "idx_users_role_id", fields: ["role_id"] },
        { name: "idx_users_cognito_sub", fields: ["cognito_sub"], unique: true },
        { name: "idx_users_cognito_username", fields: ["cognito_username"] },
        { name: "idx_users_google_id", fields: ["google_id"], unique: true },
        { name: "idx_users_revoke_access", fields: ["revoke_access"] },
        { name: "idx_users_language", fields: ["language"] },
        { name: "idx_users_waitlist_token", fields: ["waitlist_token_used"] },
        { name: "idx_users_waitlist_source", fields: ["waitlist_source"] },
      ],
    },
  );

  // Associations
  User.associate = function (models) {
    User.belongsTo(models.Role, {
      foreignKey: "roleId",
      as: "role",
      onDelete: "RESTRICT",
      onUpdate: "CASCADE",
    });

  };

  // Instance methods
  User.prototype.hasPermission = async function (resource, action) {
    if (!this.roleId) return false;

    const role = await this.getRole({
      include: [
        {
          model: sequelize.models.RolePermission,
          as: "permissions",
          where: { resource, action },
          required: false,
        },
      ],
    });

    return !!(role && role.permissions && role.permissions.length > 0);
  };

  User.prototype.getRolePermissions = async function () {
    if (!this.roleId) return [];

    const role = await this.getRole({
      include: [
        {
          model: sequelize.models.RolePermission,
          as: "permissions",
        },
      ],
    });

    return role ? (role.permissions || []) : [];
  };

  User.prototype.assignRole = async function (roleId) {
    this.roleId = roleId;
    return await this.save();
  };

  User.prototype.isAdmin = async function () {
    const role = await this.getRole();
    return !!(role && ["admin", "super_admin"].includes(role.type));
  };

  User.prototype.isSuperAdmin = async function () {
    const role = await this.getRole();
    return !!(role && role.type === "super_admin");
  };

  User.prototype.isKycReviewer = async function () {
    const role = await this.getRole();
    return !!(role && ["kyc_reviewer", "admin", "super_admin"].includes(role.type));
  };

  // Cognito-related methods
  User.prototype.hasCognitoAccount = function () {
    return !!(this.cognitoSub && this.cognitoSub.trim() !== "");
  };

  User.prototype.updateCognitoTokens = async function (tokens) {
    this.cognitoTokens = tokens;
    return await this.save();
  };

  User.prototype.clearCognitoTokens = async function () {
    this.cognitoTokens = null;
    return await this.save();
  };

  // Google OAuth-related methods
  User.prototype.hasGoogleAccount = function () {
    return !!(this.googleId && this.googleId.trim() !== "");
  };

  User.prototype.updateGoogleOAuthTokens = async function (tokens) {
    this.googleOAuthTokens = tokens;
    return await this.save();
  };

  User.prototype.clearGoogleOAuthTokens = async function () {
    this.googleOAuthTokens = null;
    return await this.save();
  };

  return User;
};