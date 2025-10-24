const { Op } = require("sequelize");

const { WaitlistUser, sequelize } = require("../config/db.config");
const logger = require("../config/logger");
const ApiError = require("../utils/ApiError");
const Email = require("../utils/Email");
const { generateWaitlistToken, generateTokenExpiration } = require("../utils/waitlistToken");

// WebSocket service removed

class WaitlistService {
  constructor() {
    this.emailService = Email;
  }

  /**
   * Get all waitlist users with optional filtering (only verified emails) and pagination
   */
  async getAllWaitlistUsers(filters = {}, paginationOptions = {}) {
    try {
      logger.info("Fetching all waitlist users (verified emails only)", { filters, paginationOptions });

      const { page = 1, limit = 10 } = paginationOptions;
      const offset = (page - 1) * limit;

      const whereClause = {
        emailVerifiedAt: { [Op.ne]: null }, // Only verified emails
      };
      
      // Apply filters
      if (filters.isApproved !== undefined) {
        whereClause.isApproved = filters.isApproved;
      }

      if (filters.currentStatus) {
        whereClause.currentStatus = filters.currentStatus;
      }

      if (filters.search) {
        whereClause[Op.and] = [
          { emailVerifiedAt: { [Op.ne]: null } }, // Keep verified email filter
          {
            [Op.or]: [
              { fullName: { [Op.iLike]: `%${filters.search}%` } },
              { email: { [Op.iLike]: `%${filters.search}%` } },
            ],
          },
        ];
        delete whereClause.emailVerifiedAt; // Remove the simple filter since we're using Op.and
      }

      const { count, rows: waitlistUsers } = await WaitlistUser.findAndCountAll({
        where: whereClause,
        limit: parseInt(limit),
        offset: parseInt(offset),
        order: [['createdAt', 'DESC']],
      });

      const pagination = {
        currentPage: parseInt(page),
        totalPages: Math.ceil(count / limit),
        totalUsers: count,
        usersPerPage: parseInt(limit),
        hasNext: offset + waitlistUsers.length < count,
        hasPrev: page > 1,
      };

      logger.info("Successfully fetched verified waitlist users", { 
        count: waitlistUsers.length,
        totalCount: count,
        pagination
      });

      return {
        waitlistUsers,
        pagination,
      };
    } catch (error) {
      logger.error("Error fetching waitlist users", { error: error.message });
      throw new ApiError(500, "Failed to fetch waitlist users");
    }
  }

  /**
   * Get a specific waitlist user by ID
   */
  async getWaitlistUserById(id) {
    try {
      logger.info("Fetching waitlist user by ID", { id });

      const waitlistUser = await WaitlistUser.findByPk(id);
      
      if (!waitlistUser) {
        logger.warn("Waitlist user not found", { id });
        throw new ApiError(404, "Waitlist user not found");
      }

      logger.info("Successfully fetched waitlist user", { id });
      return waitlistUser;
    } catch (error) {
      if (error instanceof ApiError) {
        throw error;
      }
      logger.error("Error fetching waitlist user", { id, error: error.message });
      throw new ApiError(500, "Failed to fetch waitlist user");
    }
  }

  /**
   * Create a new waitlist user
   */
  async createWaitlistUser({ email, phoneNumber, fullName, message, language }) {
    try {
      logger.info("Creating new waitlist user", { 
        email, 
        fullName,
        phoneNumber: phoneNumber ? "provided" : "not provided",
        message: message ? "provided" : "not provided"
      });

      // Check if user already exists
      const existingUser = await WaitlistUser.findOne({ where: { email } });
      if (existingUser) {
        logger.warn("Waitlist user already exists", { email });
        throw new ApiError(400, "User with this email is already on the waitlist");
      }

      const waitlistUser = await WaitlistUser.create({
        email,
        phoneNumber,
        fullName,
        message,
        language,
        isApproved: false,
      });

      // Generate and send verification email
      try {
        const verificationCode = this.generateOtp();
        
        // Set verification code expiration (24 hours from now)
        const verificationExpiresAt = new Date();
        verificationExpiresAt.setHours(verificationExpiresAt.getHours() + 24);
        
        await waitlistUser.update({ 
          emailVerificationCode: verificationCode,
          emailVerificationExpiresAt: verificationExpiresAt
        });

        // Send verification email via Brevo (language-aware)
        await this.emailService.sendVerificationEmail(
          email,
          fullName,
          verificationCode,
          waitlistUser.language || 'en'
        );
        
        logger.info("Verification email sent successfully", {
          email,
          waitlistUserId: waitlistUser.id,
          verificationCodeExpiresAt: verificationExpiresAt,
        });
      } catch (emailError) {
        logger.error("Failed to send verification email", { 
          id: waitlistUser.id, 
          email: waitlistUser.email, 
          error: emailError.message,
          errorCode: emailError.code,
          errorResponse: emailError.response
        });
        
        // Check if it's a domain-related error (like example.com, test.com, etc.)
        const isTestDomain = this.emailService.isTestDomain(email);
        
        if (isTestDomain) {
          logger.warn("Email sending failed for test domain - this is expected", { email });
          console.warn(`⚠️  Email not sent to test domain: ${email}. This is expected behavior.`);
        } else {
          logger.error("Email sending failed for production domain", { email, error: emailError.message });
          console.warn(`⚠️  Waitlist user created but verification email failed to send to: ${email}`);
        }
        
        // Don't fail the creation if email sending fails - user can still use resend endpoint
      }

      logger.info("Successfully created waitlist user", { 
        id: waitlistUser.id, 
        email: waitlistUser.email 
      });

      // WebSocket notification removed

      return waitlistUser;
    } catch (error) {
      if (error instanceof ApiError) {
        throw error;
      }
      logger.error("Error creating waitlist user", { error: error.message });
      throw new ApiError(500, "Failed to create waitlist user");
    }
  }


  /**
   * Approve a waitlist user and send welcome email
   */
  async approveWaitlistUser(id) {
    try {
      logger.info("Approving waitlist user", { id });

      const waitlistUser = await WaitlistUser.findByPk(id);
      
      if (!waitlistUser) {
        logger.warn("Waitlist user not found for approval", { id });
        throw new ApiError(404, "Waitlist user not found");
      }

      if (waitlistUser.isApproved) {
        logger.warn("Waitlist user already approved", { id });
        throw new ApiError(400, "Waitlist user is already approved");
      }

      // Generate waitlist token for signup
      const waitlistToken = generateWaitlistToken(waitlistUser.email);
      const tokenExpiresAt = generateTokenExpiration(30); // 30 days expiration

      // Update approval status and add token
      await waitlistUser.update({
        waitlistToken,
        tokenGeneratedAt: new Date(),
        tokenExpiresAt,
        tokenUsed: false,
      });

      await waitlistUser.approve();

      // Generate signup link with token and email
      const frontendUrl = process.env.FRONTEND_URL || 'http://192.168.1.68:5173';
      const signupLink = `${frontendUrl}/waitlist-signup?token=${encodeURIComponent(waitlistToken)}&email=${encodeURIComponent(waitlistUser.email)}`;

      // Send approval email with signup link
      try {
        await this.emailService.sendWaitlistApprovalWithSignupLink(
          waitlistUser.email,
          waitlistUser.fullName,
          signupLink,
          30, // token expiry in days
          waitlistUser.language || 'en'
        );
        logger.info("Waitlist approval email with signup link sent successfully", { 
          id, 
          email: waitlistUser.email,
          signupLink 
        });
      } catch (emailError) {
        logger.error("Failed to send waitlist approval email with signup link", { 
          id, 
          email: waitlistUser.email, 
          error: emailError.message 
        });
        // Don't throw error here - approval should still succeed even if email fails
      }

      logger.info("Successfully approved waitlist user", { 
        id, 
        email: waitlistUser.email 
      });

      // WebSocket notification removed

      return waitlistUser;
    } catch (error) {
      if (error instanceof ApiError) {
        throw error;
      }
      logger.error("Error approving waitlist user", { id, error: error.message });
      throw new ApiError(500, "Failed to approve waitlist user");
    }
  }

  /**
   * Disapprove a waitlist user
   */
  async disapproveWaitlistUser(id) {
    try {
      logger.info("Disapproving waitlist user", { id });

      const waitlistUser = await WaitlistUser.findByPk(id);
      
      if (!waitlistUser) {
        logger.warn("Waitlist user not found for disapproval", { id });
        throw new ApiError(404, "Waitlist user not found");
      }

      if (!waitlistUser.isApproved) {
        logger.warn("Waitlist user already not approved", { id });
        throw new ApiError(400, "Waitlist user is already not approved");
      }

      // Update status tracking and disapprove
      await waitlistUser.disapprove();

      // Revoke access for any existing users with this email
      const { User } = require("../config/db.config");
      const existingUsers = await User.findAll({
        where: { email: waitlistUser.email }
      });

      let hasExistingUsers = false;
      if (existingUsers.length > 0) {
        logger.info("Revoking access for existing users", { 
          email: waitlistUser.email, 
          userCount: existingUsers.length 
        });
        
        await User.update(
          { revokeAccess: true },
          { where: { email: waitlistUser.email } }
        );

        hasExistingUsers = true;
        logger.info("Successfully revoked access for existing users", { 
          email: waitlistUser.email, 
          userCount: existingUsers.length 
        });
      }

      // Send single disapproval email with 30-day rejoin message
      try {
        await this.emailService.sendWaitlistDisapprovalEmail(
          waitlistUser.email,
          waitlistUser.fullName,
          'user',
          waitlistUser.language || 'en'
        );
        logger.info("Disapproval email sent successfully", { 
          id, 
          email: waitlistUser.email,
          hasExistingUsers
        });
      } catch (emailError) {
        logger.error("Failed to send disapproval email", { 
          id, 
          email: waitlistUser.email, 
          error: emailError.message 
        });
        // Don't throw error here - disapproval should still succeed even if email fails
      }

      logger.info("Successfully disapproved waitlist user", { 
        id, 
        email: waitlistUser.email,
        hasExistingUsers
      });

      // WebSocket notification removed

      return waitlistUser;
    } catch (error) {
      if (error instanceof ApiError) {
        throw error;
      }
      logger.error("Error disapproving waitlist user", { id, error: error.message });
      throw new ApiError(500, "Failed to disapprove waitlist user");
    }
  }

  /**
   * Get waitlist statistics
   */
  async getWaitlistStats() {
    try {
      logger.info("Fetching waitlist statistics");

      const totalCount = await WaitlistUser.count();
      const approvedCount = await WaitlistUser.count({ where: { isApproved: true } });
      const pendingCount = await WaitlistUser.count({ where: { isApproved: false } });
      
      // Get current status breakdown
      const statusStats = await WaitlistUser.findAll({
        attributes: [
          'currentStatus',
          [sequelize.fn('COUNT', sequelize.col('id')), 'count']
        ],
        group: ['currentStatus'],
        raw: true,
      });

      const stats = {
        total: totalCount,
        approved: approvedCount,
        pending: pendingCount,
        approvalRate: totalCount > 0 ? ((approvedCount / totalCount) * 100).toFixed(2) : 0,
        statusBreakdown: statusStats.reduce((acc, item) => {
          acc[item.currentStatus] = parseInt(item.count);
          return acc;
        }, {}),
      };

      logger.info("Successfully fetched waitlist statistics", stats);
      return stats;
    } catch (error) {
      logger.error("Error fetching waitlist statistics", { error: error.message });
      throw new ApiError(500, "Failed to fetch waitlist statistics");
    }
  }

  /**
   * Generate a 6-digit OTP code
   */
  generateOtp() {
    return Math.floor(100000 + Math.random() * 900000).toString();
  }

  /**
   * Resend verification email for waitlist user
   */
  async resendWaitlistVerificationEmail(email) {
    try {
      logger.info("Resending verification email for waitlist user", { email });

      // Find waitlist user by email
      const waitlistUser = await WaitlistUser.findOne({ where: { email } });
      
      if (!waitlistUser) {
        logger.warn("Waitlist user not found for resend verification", { email });
        throw new ApiError(404, "Waitlist user not found");
      }

      // Check if email is already verified
      if (waitlistUser.emailVerifiedAt) {
        logger.warn("Email already verified for waitlist user", { 
          email, 
          emailVerifiedAt: waitlistUser.emailVerifiedAt 
        });
        throw new ApiError(400, "Email is already verified");
      }

      // Generate a new 6-digit verification code
      const verificationCode = this.generateOtp();
      
      // Update verification code in waitlist user record (ensure UTC timezone)
      const verificationExpiresAt = new Date();
      verificationExpiresAt.setHours(verificationExpiresAt.getHours() + 24); // Add 24 hours
      
      await waitlistUser.update({ 
        emailVerificationCode: verificationCode,
        emailVerificationExpiresAt: verificationExpiresAt
      });

      // Send verification email via Brevo
      try {
        await this.emailService.sendVerificationEmail(
          email,
          waitlistUser.fullName,
          verificationCode,
          waitlistUser.language || 'en'
        );
        
        logger.info("Verification email resent successfully", {
          email,
          waitlistUserId: waitlistUser.id,
          verificationCodeExpiresAt: verificationExpiresAt,
        });

        return {
          message: "Verification email sent successfully. Please check your email for the verification code.",
          email,
          expiresAt: verificationExpiresAt,
        };
      } catch (emailError) {
        logger.error("Failed to resend verification email", { 
          email, 
          error: emailError.message,
          errorCode: emailError.code,
          errorResponse: emailError.response
        });
        
        // Check if it's a domain-related error (like example.com, test.com, etc.)
        const isTestDomain = this.emailService.isTestDomain(email);
        
        if (isTestDomain) {
          logger.warn("Email resend failed for test domain - this is expected", { email });
          throw new ApiError(
            400,
            `Email cannot be sent to test domains like ${email.split('@')[1]}. Please use a valid email address for testing.`
          );
        } else {
          logger.error("Email resend failed for production domain", { email, error: emailError.message });
          throw new ApiError(
            500,
            "Failed to send verification email. Please try again later or contact support if the issue persists."
          );
        }
      }
    } catch (error) {
      if (error instanceof ApiError) {
        throw error;
      }
      logger.error("Error resending waitlist verification email", { email, error: error.message });
      throw new ApiError(500, "Failed to resend verification email. Please try again.");
    }
  }

  /**
   * Verify waitlist user email using OTP
   */
  async verifyWaitlistEmail(email, otp) {
    try {
      logger.info("Starting waitlist email verification", { email });

      // Find waitlist user by email
      const waitlistUser = await WaitlistUser.findOne({ where: { email } });
      
      if (!waitlistUser) {
        logger.warn("Waitlist user not found for email verification", { email });
        throw new ApiError(404, "Waitlist user not found");
      }

      // Check if email is already verified
      if (waitlistUser.emailVerifiedAt) {
        logger.warn("Email already verified for waitlist user", { 
          email, 
          emailVerifiedAt: waitlistUser.emailVerifiedAt 
        });
        throw new ApiError(400, "Email is already verified");
      }

      // Check if verification code exists and is not expired
      if (!waitlistUser.emailVerificationCode || !waitlistUser.emailVerificationExpiresAt) {
        logger.warn("No verification code found for waitlist user", { email });
        throw new ApiError(
          400,
          "No verification code found. Please request a new verification email.",
        );
      }

      // Check if the verification code has expired (with 5-minute grace period for timezone issues)
      const now = new Date();
      const expiryTime = new Date(waitlistUser.emailVerificationExpiresAt);
      const gracePeriod = 5 * 60 * 1000; // 5 minutes in milliseconds
      
      if (now.getTime() > (expiryTime.getTime() + gracePeriod)) {
        logger.warn("Verification code expired for waitlist user", { 
          email, 
          expiresAt: waitlistUser.emailVerificationExpiresAt 
        });
        throw new ApiError(
          400,
          "Verification code has expired. Please request a new verification email.",
        );
      }

      // Verify the OTP matches
      if (waitlistUser.emailVerificationCode !== otp) {
        logger.warn("Invalid verification code for waitlist user", { email });
        throw new ApiError(
          400,
          "Invalid verification code. Please check your email and enter the correct code.",
        );
      }

      // Verify the email
      await waitlistUser.verifyEmail();

      logger.info("Waitlist email verified successfully", {
        email,
        waitlistUserId: waitlistUser.id,
        emailVerifiedAt: new Date(),
      });

      return {
        message: "Email verified successfully",
        waitlistUser: {
          id: waitlistUser.id,
          email: waitlistUser.email,
          fullName: waitlistUser.fullName,
          phoneNumber: waitlistUser.phoneNumber,
          isApproved: waitlistUser.isApproved,
          emailVerifiedAt: waitlistUser.emailVerifiedAt,
          statusTracking: waitlistUser.statusTracking,
          createdAt: waitlistUser.createdAt,
          updatedAt: waitlistUser.updatedAt,
        },
      };
    } catch (error) {
      if (error instanceof ApiError) {
        throw error;
      }
      logger.error("Error verifying waitlist email", { email, error: error.message });
      throw new ApiError(500, "Email verification failed. Please try again.");
    }
  }


  /**
   * Update waitlist user status
   */
  async updateWaitlistUserStatus(id, currentStatus) {
    try {
      logger.info("Updating waitlist user status", { id, currentStatus });

      const waitlistUser = await WaitlistUser.findByPk(id);
      
      if (!waitlistUser) {
        logger.warn("Waitlist user not found for status update", { id });
        throw new ApiError(404, "Waitlist user not found");
      }

      // Update the current status
      waitlistUser.currentStatus = currentStatus;
      
      // Update status tracking
      const statusMap = {
        'pending': 'pending',
        'approved': 'approved',
        'rejected': 'rejected',
        'onboarded': 'onboarded'
      };
      
      const statusValue = statusMap[currentStatus];
      if (statusValue) {
        // Get next sequential number for status tracking
        const nextNumber = waitlistUser.getNextStatusNumber();
        waitlistUser.statusTracking = { ...waitlistUser.statusTracking, [nextNumber]: statusValue };
      }
      
      // Update isApproved based on status
      if (currentStatus === 'approved') {
        waitlistUser.isApproved = true;
      } else if (currentStatus === 'rejected') {
        waitlistUser.isApproved = false;
      }

      // Track previous status if needed in future (currently unused)
      await waitlistUser.save();

      logger.info("Successfully updated waitlist user status", { 
        id, 
        email: waitlistUser.email,
        currentStatus: waitlistUser.currentStatus
      });

      // WebSocket notification removed

      return waitlistUser;
    } catch (error) {
      if (error instanceof ApiError) {
        throw error;
      }
      logger.error("Error updating waitlist user status", { id, currentStatus, error: error.message });
      throw new ApiError(500, "Failed to update user status");
    }
  }
}

module.exports = new WaitlistService();
