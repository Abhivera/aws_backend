// models/waitlist_users.model.js
module.exports = (sequelize, DataTypes) => {
  const WaitlistUser = sequelize.define(
    "WaitlistUser",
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
      phoneNumber: {
        type: DataTypes.STRING(20),
        allowNull: true,
        field: "phone_number",
        validate: {
          len: [10, 20],
          is: /^[+]?[1-9][\d]{0,15}$/, // E.164-like regex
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
      message: {
        type: DataTypes.TEXT,
        allowNull: true,
        comment: "Optional message from the user",
      },
      isApproved: {
        type: DataTypes.BOOLEAN,
        defaultValue: false,
        field: "is_approved",
      },
      emailVerificationCode: {
        type: DataTypes.STRING(6),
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
      emailVerifiedAt: {
        type: DataTypes.DATE,
        allowNull: true,
        field: "email_verified_at",
        comment: "Timestamp when email was verified",
      },
      statusTracking: {
        type: DataTypes.JSON,
        allowNull: true,
        field: "status_tracking",
        comment: "JSON object tracking status transitions: {1: 'pending', 2: 'approved', 3: 'rejected', 4: 'onboarded'}",
        defaultValue: null,
      },
      currentStatus: {
        type: DataTypes.STRING(20),
        allowNull: false,
        defaultValue: 'pending',
        field: "current_status",
        comment: "Current status of the waitlist user",
        validate: {
          isIn: [['pending', 'approved', 'rejected', 'onboarded']]
        }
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
      waitlistToken: {
        type: DataTypes.STRING(100),
        allowNull: true,
        field: "waitlist_token",
        comment: "Unique token for waitlist signup authentication",
      },
      tokenGeneratedAt: {
        type: DataTypes.DATE,
        allowNull: true,
        field: "token_generated_at",
        comment: "Timestamp when the token was generated",
      },
      tokenExpiresAt: {
        type: DataTypes.DATE,
        allowNull: true,
        field: "token_expires_at",
        comment: "Timestamp when the token expires",
      },
      tokenUsed: {
        type: DataTypes.BOOLEAN,
        defaultValue: false,
        field: "token_used",
        comment: "Flag to indicate if the token has been used for signup",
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
      tableName: "waitlist_users",
      timestamps: true,
      createdAt: "created_at",
      updatedAt: "updated_at",
      indexes: [
        { fields: ["email"] },
        { fields: ["full_name"] },
        { fields: ["phone_number"] },
        { fields: ["is_approved"] },
        { fields: ["created_at"] },
        { fields: ["email_verification_code"] },
        { fields: ["email_verified_at"] },
        { fields: ["current_status"] },
        { fields: ["language"] },
        { fields: ["waitlist_token"] },
        { fields: ["token_used"] },
      ],
    },
  );

  // Helper method to get next sequential number
  WaitlistUser.prototype.getNextStatusNumber = function () {
    if (!this.statusTracking || Object.keys(this.statusTracking).length === 0) {
      return 1;
    }
    const existingNumbers = Object.keys(this.statusTracking).map(Number);
    return Math.max(...existingNumbers) + 1;
  };

  // Instance methods
  WaitlistUser.prototype.approve = async function () {
    this.isApproved = true;
    this.currentStatus = 'approved';
    // Add status with next sequential number
    const nextNumber = this.getNextStatusNumber();
    this.statusTracking = { ...this.statusTracking, [nextNumber]: 'approved' };
    return await this.save();
  };

  WaitlistUser.prototype.disapprove = async function () {
    this.isApproved = false;
    this.currentStatus = 'rejected';
    // Add status with next sequential number
    const nextNumber = this.getNextStatusNumber();
    this.statusTracking = { ...this.statusTracking, [nextNumber]: 'rejected' };
    return await this.save();
  };

  WaitlistUser.prototype.verifyEmail = async function () {
    this.emailVerifiedAt = new Date();
    this.emailVerificationCode = null;
    this.emailVerificationExpiresAt = null;
    this.currentStatus = 'pending';
    // Add status with next sequential number
    const nextNumber = this.getNextStatusNumber();
    this.statusTracking = { ...this.statusTracking, [nextNumber]: 'pending' };
    return await this.save();
  };

  WaitlistUser.prototype.markOnboarded = async function () {
    this.currentStatus = 'onboarded';
    // Add status with next sequential number
    const nextNumber = this.getNextStatusNumber();
    this.statusTracking = { ...this.statusTracking, [nextNumber]: 'onboarded' };
    return await this.save();
  };

  return WaitlistUser;
};
