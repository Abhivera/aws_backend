/* eslint-disable no-unused-vars */

const bcrypt = require("bcrypt");

const { User, LoginOtp, WaitlistUser } = require("../config/db.config");
const logger = require("../config/logger");
const ApiError = require("../utils/ApiError");
const Email = require("../utils/Email");
const { validateWaitlistToken, getEmailFromToken } = require("../utils/waitlistToken");

const CognitoAuthService = require("./cognito.service");
const GoogleOAuthService = require("./google-oauth.service");

class AuthService {
  constructor() {
    this.cognitoService = new CognitoAuthService();
    this.googleOAuthService = new GoogleOAuthService();
  }

  /**
   * User signup - creates user in Cognito and sends verification email via Twilio (SendGrid SMTP)

   */
  async signup({ email, fullName, phoneNumber, password }, clientInfo = null) {
    logger.info("Starting user signup process", {
      email,
      fullName,
      phoneNumber: phoneNumber ? "provided" : "not provided",
    });

    // Check if user already exists
    const existingUser = await User.findOne({ where: { email } });
    if (existingUser) {
      logger.warn("Signup attempt with existing email", {
        email,
        existingUserId: existingUser.id,
      });
      throw new ApiError(400, "User with this email already exists");
    }

    // Check if phone number is taken (if provided)
    if (phoneNumber) {
      const existingPhone = await User.findOne({ where: { phoneNumber } });
      if (existingPhone) {
        logger.warn("Signup attempt with existing phone number", {
          phoneNumber,
          existingUserId: existingPhone.id,
        });
        throw new ApiError(400, "Phone number is already registered");
      }
    }

    // Check if user email exists in waitlist_users and is approved
    const waitlistUser = await WaitlistUser.findOne({ where: { email } });
    
    // User must be in waitlist
    if (!waitlistUser) {
      logger.warn("Signup attempt with email not in any waitlist", {
        email,
        ipAddress: clientInfo?.ipAddress,
      });
      throw new ApiError(403, "Your email is not on our waitlist. Please join the waitlist first.");
    }

    // Check approval status - user must be approved
    const isUserApproved = waitlistUser?.isApproved || false;
    
    if (!isUserApproved) {
      logger.warn("Signup attempt with unapproved waitlist email", {
        email,
        waitlistUserId: waitlistUser?.id,
        isUserApproved,
        ipAddress: clientInfo?.ipAddress,
      });
      throw new ApiError(403, "Your waitlist application is still pending approval. Please wait for approval before signing up.");
    }

    logger.info("Waitlist validation passed", {
      email,
      waitlistUserId: waitlistUser?.id,
      isUserApproved,
    });

    // Hash the password
    const hashedPassword = await bcrypt.hash(password, 12);

    // Determine language preference from waitlist records
    let languagePreference = 'en'; // Default to English
    if (waitlistUser?.language) {
      languagePreference = waitlistUser.language;
      logger.info("Using language from waitlist_user", {
        email,
        language: languagePreference,
        waitlistUserId: waitlistUser.id,
      });
    }

    // Create user in local database first
    const user = await User.create({
      email,
      fullName,
      phoneNumber,
      password: hashedPassword,
      language: languagePreference, // Transfer language preference from waitlist
      roleId: 3, // Default to Regular User role
      status:
        process.env.SKIP_EMAIL_VERIFICATION === "true"
          ? "active"
          : "pending_verification",
    });

    logger.info("User created in local database", {
      userId: user.id,
      email,
      status: user.status,
    });

    // Create user in Cognito without email verification (we'll handle it ourselves)
    let cognitoResult = null;

    try {
      if (!this.cognitoService.isConfigured) {
        logger.error("Cognito service not configured during signup", {
          userId: user.id,
          email,
        });
        throw new ApiError(500, "Cognito is not properly configured");
      }

      logger.info("Creating Cognito user without email verification", {
        userId: user.id,
        email,
      });

      // Check if user already exists in Cognito
      const userExists = await this.cognitoService.checkUserExists(user.email);
      if (userExists.exists) {
        logger.info("User already exists in Cognito", {
          userId: user.id,
          email,
          cognitoStatus: userExists.userStatus,
        });
        if (userExists.userStatus === "CONFIRMED") {
          throw new ApiError(
            400,
            "User with this email already exists and is verified",
          );
        } else if (userExists.userStatus === "UNCONFIRMED") {
          // User exists but not confirmed, we can still proceed
          logger.info(
            "User exists but unconfirmed, will proceed with verification",
            { userId: user.id, email },
          );
        }
      }

      // Create Cognito user without email verification (using existing method that suppresses email)
      try {
        cognitoResult = await this.cognitoService.createCognitoUserAndSendVerification(
          user.email,
          user.fullName,
          user.phoneNumber,
        );
        logger.info("Cognito user created without email verification", {
          userId: user.id,
          email,
        });
      } catch (cognitoError) {
        logger.error("Cognito user creation failed", cognitoError, {
          userId: user.id,
          email,
          error: cognitoError.message,
        });
        throw cognitoError;
      }

      if (cognitoResult && cognitoResult.success) {
        logger.info("Cognito user created successfully", {
          userId: user.id,
          email,
          cognitoSub: cognitoResult.cognitoSub,
        });

        // Update user with Cognito info (but keep status as pending_verification)
        await user.update({
          cognitoSub: cognitoResult.cognitoSub,
          cognitoUsername: cognitoResult.cognitoUsername,
          // Don't set emailVerifiedAt - user needs to verify email first
        });

        logger.info("User signup completed successfully", {
          userId: user.id,
          email,
          cognitoSub: cognitoResult.cognitoSub,
        });
      }
    } catch (cognitoError) {
      logger.error(
        "Cognito user creation failed, cleaning up local user",
        cognitoError,
        { userId: user.id, email },
      );
      // Clean up local user if Cognito creation fails
      await user.destroy();
      logger.info("Local user cleaned up after Cognito failure", { email });

      // Handle specific Cognito errors with proper error messages
      if (cognitoError instanceof ApiError) {
        // Re-throw ApiError instances as they already have proper error messages
        throw cognitoError;
      }

      // Handle specific Cognito error types
      if (cognitoError.name === "UsernameExistsException") {
        throw new ApiError(
          400,
          "User with this email already exists. Please try logging in or use a different email.",
        );
      }

      if (cognitoError.name === "InvalidParameterException") {
        if (cognitoError.message.includes("email")) {
          throw new ApiError(
            400,
            "Invalid email format. Please provide a valid email address.",
          );
        }
        if (cognitoError.message.includes("password")) {
          throw new ApiError(
            400,
            "Password does not meet requirements. Please use a stronger password.",
          );
        }
        throw new ApiError(
          400,
          "Invalid input parameters. Please check your information and try again.",
        );
      }

      if (cognitoError.name === "LimitExceededException") {
        throw new ApiError(
          429,
          "Too many registration attempts. Please wait a few minutes before trying again.",
        );
      }

      if (cognitoError.name === "UserNotFoundException") {
        throw new ApiError(
          404,
          "User not found. Please check your email address.",
        );
      }

      if (cognitoError.name === "NotAuthorizedException") {
        throw new ApiError(
          401,
          "Authentication failed. Please check your credentials.",
        );
      }

      if (cognitoError.name === "TooManyRequestsException") {
        throw new ApiError(
          429,
          "Too many requests. Please wait a moment and try again.",
        );
      }

      // For any other Cognito errors, provide a more specific message
      if (cognitoError.message) {
        throw new ApiError(500, `Registration failed: ${cognitoError.message}`);
      }

      // Fallback for unknown errors
      throw new ApiError(
        500,
        "Failed to create user account. Please try again later.",
      );
    }

    // Send verification email via Twilio instead of Cognito
    try {
      if (process.env.SKIP_EMAIL_VERIFICATION !== "true") {
        // Generate a 6-digit verification code
        const verificationCode = this.generateOtp();
        
        // Store verification code in user record (ensure UTC timezone)
        const verificationExpiresAt = new Date();
        verificationExpiresAt.setHours(verificationExpiresAt.getHours() + 24); // Add 24 hours
        
        await user.update({ 
          emailVerificationCode: verificationCode,
          emailVerificationExpiresAt: verificationExpiresAt
        });

        // Send verification email (language-aware)
        console.warn('🔍 Auth Service Language Debug:', {
          email,
          userLanguage: user.language,
          fallbackLanguage: user.language || 'en',
          userId: user.id
        });
        
        await Email.sendVerificationEmail(
          email,
          fullName,
          verificationCode,
          user.language || 'en'
        );
        
        logger.info("Verification email sent via email service", {
          userId: user.id,
          email,
        });
      }
    } catch (emailError) {
      logger.error("Failed to send verification email", emailError, {
        userId: user.id,
        email,
      });
      // Don't fail the signup if email sending fails, but log it
      console.warn("Signup completed but verification email failed to send");
    }

    return {
      message:
        "Registration successful. Please check your email for verification code.",
      email,
      userId: user.id,
    };
  }

  /**
   * Waitlist signup - simplified signup for waitlist users with only email, password, and token
   * This method allows waitlist users to signup with minimal information
   */
  async waitlistSignup({ email, password, token }, clientInfo = null) {
    logger.info("Starting waitlist signup process", {
      email,
      token: token ? "provided" : "not provided",
    });

    // Check if user already exists
    const existingUser = await User.findOne({ where: { email } });
    if (existingUser) {
      logger.warn("Waitlist signup attempt with existing email", {
        email,
        existingUserId: existingUser.id,
      });
      throw new ApiError(400, "User with this email already exists");
    }

    // Check if user email exists in waitlist_users and is approved
    const waitlistUser = await WaitlistUser.findOne({ where: { email } });
    
    // User must be in waitlist
    if (!waitlistUser) {
      logger.warn("Waitlist signup attempt with email not in any waitlist", {
        email,
        ipAddress: clientInfo?.ipAddress,
      });
      throw new ApiError(403, "Your email is not on our waitlist. Please join the waitlist first.");
    }

    // Check approval status - user must be approved
    const isUserApproved = waitlistUser?.isApproved || false;
    
    if (!isUserApproved) {
      logger.warn("Waitlist signup attempt with unapproved email", {
        email,
        waitlistUserApproved: isUserApproved,
        ipAddress: clientInfo?.ipAddress,
      });
      throw new ApiError(403, "Your waitlist application is still pending approval. Please wait for approval before signing up.");
    }

    // Determine which waitlist record to use for token validation
    const activeWaitlistRecord = waitlistUser;
    const waitlistSource = 'waitlist_users';

    // Validate token
    const tokenValidation = await validateWaitlistToken(token, email, activeWaitlistRecord);
    if (!tokenValidation.valid) {
      logger.warn("Waitlist signup attempt with invalid token", {
        email,
        error: tokenValidation.error,
        ipAddress: clientInfo?.ipAddress,
      });
      throw new ApiError(400, tokenValidation.error);
    }

    // Hash the password
    const hashedPassword = await bcrypt.hash(password, 12);

    // Get language preference from waitlist user/partner
    let languagePreference = 'en'; // Default language
    if (waitlistUser?.language) {
      languagePreference = waitlistUser.language;
    }

    // Create user in local database first
    const user = await User.create({
      email,
      fullName: waitlistUser?.fullName || email.split('@')[0], // Use email prefix if no name
      phoneNumber: waitlistUser?.phoneNumber || null,
      password: hashedPassword,
      language: languagePreference,
      roleId: 3, // Default to Regular User role
      status: "active", // Waitlist users are immediately active
      emailVerifiedAt: new Date(), // Consider waitlist users as email verified
      waitlistTokenUsed: token, // Store the token that was used
      waitlistSource: waitlistSource, // Store the source table
    });

    logger.info("Waitlist user created in local database", {
      userId: user.id,
      email,
      status: user.status,
    });

    // Create user in Cognito
    let cognitoResult = null;

    try {
      if (!this.cognitoService.isConfigured) {
        logger.error("Cognito service not configured during waitlist signup", {
          userId: user.id,
          email,
        });
        throw new ApiError(500, "Cognito is not properly configured");
      }

      logger.info("Creating Cognito user for waitlist signup", {
        userId: user.id,
        email,
      });

      // Check if user already exists in Cognito
      const userExists = await this.cognitoService.checkUserExists(user.email);
      if (userExists.exists) {
        logger.info("User already exists in Cognito", {
          userId: user.id,
          email,
          cognitoStatus: userExists.userStatus,
        });
        if (userExists.userStatus === "CONFIRMED") {
          throw new ApiError(
            400,
            "User with this email already exists and is verified",
          );
        }
      }

      // Create Cognito user
      try {
        cognitoResult = await this.cognitoService.createCognitoUserAndSendVerification(
          user.email,
          user.fullName,
          user.phoneNumber,
        );
        logger.info("Cognito user created for waitlist signup", {
          userId: user.id,
          email,
        });
      } catch (cognitoError) {
        logger.error("Cognito user creation failed for waitlist signup", cognitoError, {
          userId: user.id,
          email,
          error: cognitoError.message,
        });
        throw cognitoError;
      }

      if (cognitoResult && cognitoResult.success) {
        logger.info("Cognito user created successfully for waitlist signup", {
          userId: user.id,
          email,
          cognitoSub: cognitoResult.cognitoSub,
        });

        // Update user with Cognito info
        await user.update({
          cognitoSub: cognitoResult.cognitoSub,
          cognitoUsername: cognitoResult.cognitoUsername,
        });

        logger.info("Waitlist signup completed successfully", {
          userId: user.id,
          email,
          cognitoSub: cognitoResult.cognitoSub,
        });

        // Mark the token as used in the waitlist record
        await activeWaitlistRecord.update({
          tokenUsed: true,
        });

        logger.info("Waitlist token marked as used", {
          userId: user.id,
          email,
          waitlistSource,
        });
      }
    } catch (cognitoError) {
      logger.error(
        "Cognito user creation failed for waitlist signup, cleaning up local user",
        cognitoError,
        { userId: user.id, email },
      );
      // Clean up local user if Cognito creation fails
      await user.destroy();
      logger.info("Local user cleaned up after Cognito failure", { email });

      // Handle specific Cognito errors with proper error messages
      if (cognitoError instanceof ApiError) {
        throw cognitoError;
      }

      // Handle specific Cognito error types
      if (cognitoError.name === "UsernameExistsException") {
        throw new ApiError(
          400,
          "User with this email already exists. Please try logging in or use a different email.",
        );
      }

      if (cognitoError.name === "InvalidParameterException") {
        if (cognitoError.message.includes("email")) {
          throw new ApiError(
            400,
            "Invalid email format. Please provide a valid email address.",
          );
        }
        if (cognitoError.message.includes("password")) {
          throw new ApiError(
            400,
            "Password does not meet requirements. Please use a stronger password.",
          );
        }
        throw new ApiError(
          400,
          "Invalid input parameters. Please check your information and try again.",
        );
      }

      // For any other Cognito errors, provide a more specific message
      if (cognitoError.message) {
        throw new ApiError(500, `Waitlist signup failed: ${cognitoError.message}`);
      }

      // Fallback for unknown errors
      throw new ApiError(
        500,
        "Failed to create user account. Please try again later.",
      );
    }

    return {
      message: "Waitlist signup successful. You are now logged in.",
      email,
      userId: user.id,
      user: {
        id: user.id,
        email: user.email,
        fullName: user.fullName,
        language: user.language,
        status: user.status,
      },
    };
  }

  /**
   * Waitlist signup with link - only requires token and password
   * Email is extracted from the token
   */
  async waitlistSignupWithLink({ token, password }, clientInfo = null) {
    logger.info("Starting waitlist signup with link", {
      token: token ? "provided" : "not provided",
    });

    // Extract email from token
    const { email, source, record } = await getEmailFromToken(token);
    
    if (!email) {
      logger.warn("Waitlist signup attempt with invalid token", {
        token,
        ipAddress: clientInfo?.ipAddress,
      });
      throw new ApiError(400, "Invalid or expired token");
    }

    logger.info("Email extracted from token", {
      email,
      source,
    });

    // Only support waitlist_users source
    if (source !== 'waitlist_users') {
      logger.warn("Waitlist signup via link attempted with unsupported source", {
        email,
        source,
        ipAddress: clientInfo?.ipAddress,
      });
      throw new ApiError(403, "Your email is not on our waitlist. Please join the waitlist first.");
    }

    // Check if user already exists
    const existingUser = await User.findOne({ where: { email } });
    if (existingUser) {
      logger.warn("Waitlist signup attempt with existing email", {
        email,
        existingUserId: existingUser.id,
      });
      throw new ApiError(400, "User with this email already exists");
    }

    // Check approval status
    if (!record.isApproved) {
      logger.warn("Waitlist signup attempt with unapproved email", {
        email,
        ipAddress: clientInfo?.ipAddress,
      });
      throw new ApiError(403, "Your waitlist application is still pending approval. Please wait for approval before signing up.");
    }

    // Validate token
    const tokenValidation = await validateWaitlistToken(token, email, record);
    if (!tokenValidation.valid) {
      logger.warn("Waitlist signup attempt with invalid token", {
        email,
        error: tokenValidation.error,
        ipAddress: clientInfo?.ipAddress,
      });
      throw new ApiError(400, tokenValidation.error);
    }

    // Hash the password
    const hashedPassword = await bcrypt.hash(password, 12);

    // Get language preference
    const languagePreference = record.language || 'en';

    // Create user in local database
    const user = await User.create({
      email,
      fullName: record.fullName || email.split('@')[0],
      phoneNumber: record.phoneNumber || null,
      password: hashedPassword,
      language: languagePreference,
      roleId: 3, // Default to Regular User role
      status: "active", // Waitlist users are immediately active
      emailVerifiedAt: new Date(), // Consider waitlist users as email verified
      waitlistTokenUsed: token, // Store the token that was used
      waitlistSource: 'waitlist_users', // Store the source table
    });

    logger.info("Waitlist user created in local database", {
      userId: user.id,
      email,
      status: user.status,
    });

    // Create user in Cognito
    let cognitoResult = null;

    try {
      if (!this.cognitoService.isConfigured) {
        logger.error("Cognito service not configured during waitlist signup", {
          userId: user.id,
          email,
        });
        throw new ApiError(500, "Cognito is not properly configured");
      }

      logger.info("Creating Cognito user for waitlist signup", {
        userId: user.id,
        email,
      });

      // Check if user already exists in Cognito
      const userExists = await this.cognitoService.checkUserExists(user.email);
      if (userExists.exists) {
        logger.info("User already exists in Cognito", {
          userId: user.id,
          email,
          cognitoStatus: userExists.userStatus,
        });
        if (userExists.userStatus === "CONFIRMED") {
          throw new ApiError(
            400,
            "User with this email already exists and is verified",
          );
        }
      }

      // Create Cognito user
      try {
        cognitoResult = await this.cognitoService.createCognitoUserAndSendVerification(
          user.email,
          user.fullName,
          user.phoneNumber,
        );
        logger.info("Cognito user created for waitlist signup", {
          userId: user.id,
          email,
        });
      } catch (cognitoError) {
        logger.error("Cognito user creation failed for waitlist signup", cognitoError, {
          userId: user.id,
          email,
          error: cognitoError.message,
        });
        throw cognitoError;
      }

      if (cognitoResult && cognitoResult.success) {
        logger.info("Cognito user created successfully for waitlist signup", {
          userId: user.id,
          email,
          cognitoSub: cognitoResult.cognitoSub,
        });

        // Update user with Cognito info
        await user.update({
          cognitoSub: cognitoResult.cognitoSub,
          cognitoUsername: cognitoResult.cognitoUsername,
        });

        logger.info("Waitlist signup with link completed successfully", {
          userId: user.id,
          email,
          cognitoSub: cognitoResult.cognitoSub,
        });

        // Mark the token as used
        await record.update({
          tokenUsed: true,
        });

        logger.info("Waitlist token marked as used", {
          userId: user.id,
          email,
          waitlistSource: 'waitlist_users',
        });
      }
    } catch (cognitoError) {
      logger.error(
        "Cognito user creation failed for waitlist signup, cleaning up local user",
        cognitoError,
        { userId: user.id, email },
      );
      // Clean up local user if Cognito creation fails
      await user.destroy();
      logger.info("Local user cleaned up after Cognito failure", { email });

      // Handle specific Cognito errors
      if (cognitoError instanceof ApiError) {
        throw cognitoError;
      }

      if (cognitoError.name === "UsernameExistsException") {
        throw new ApiError(
          400,
          "User with this email already exists. Please try logging in or use a different email.",
        );
      }

      if (cognitoError.name === "InvalidParameterException") {
        if (cognitoError.message.includes("email")) {
          throw new ApiError(
            400,
            "Invalid email format. Please provide a valid email address.",
          );
        }
        if (cognitoError.message.includes("password")) {
          throw new ApiError(
            400,
            "Password does not meet requirements. Please use a stronger password.",
          );
        }
        throw new ApiError(
          400,
          "Invalid input parameters. Please check your information and try again.",
        );
      }

      // For any other Cognito errors
      if (cognitoError.message) {
        throw new ApiError(500, `Waitlist signup failed: ${cognitoError.message}`);
      }

      // Fallback for unknown errors
      throw new ApiError(
        500,
        "Failed to create user account. Please try again later.",
      );
    }

    return {
      message: "Waitlist signup successful. You are now logged in.",
      email,
      userId: user.id,
      user: {
        id: user.id,
        email: user.email,
        fullName: user.fullName,
        language: user.language,
        status: user.status,
      },
    };
  }

  

  /**
   * Verify email using custom verification code sent via email
   * This method verifies the verification code sent by our email service
   */
  async verifyEmailByEmailOtp(email, otp) {
    logger.info("Starting email verification process", { email });

    // Find user in pending verification status with role and permissions
    const user = await User.findOne({
      where: { email, status: "pending_verification" },
      include: [
        {
          model: require("../config/db.config").Role,
          as: "role",
          include: [
            {
              model: require("../config/db.config").RolePermission,
              as: "permissions",
            },
          ],
        },
      ],
    });

    if (!user) {
      logger.warn(
        "Email verification attempt for non-existent or already verified user",
        { email },
      );
      throw new ApiError(400, "User not found or already verified");
    }

    // Check if verification code exists and is not expired
    if (!user.emailVerificationCode || !user.emailVerificationExpiresAt) {
      throw new ApiError(
        400,
        "No verification code found. Please request a new verification email.",
      );
    }

    // Check if the verification code has expired (with 5-minute grace period for timezone issues)
    const now = new Date();
    const expiryTime = new Date(user.emailVerificationExpiresAt);
    const gracePeriod = 5 * 60 * 1000; // 5 minutes in milliseconds
    
    if (now.getTime() > (expiryTime.getTime() + gracePeriod)) {
      throw new ApiError(
        400,
        "Verification code has expired. Please request a new verification email.",
      );
    }

    // Verify the OTP matches
    if (user.emailVerificationCode !== otp) {
      throw new ApiError(
        400,
        "Invalid verification code. Please check your email and enter the correct code.",
      );
    }

    logger.info("User found for email verification", {
      userId: user.id,
      email,
      cognitoSub: user.cognitoSub,
    });

    try {
      // Set the service password for the user after successful verification
      // This ensures the user can authenticate for OTP sending
      if (user.cognitoSub && this.cognitoService.isConfigured) {
        await this.cognitoService.setUserPermanentPassword(user.email, null);
      }

      // Activate user in local database and clear verification code
      await user.update({
        status: "active",
        emailVerifiedAt: new Date(),
        lastLoginAt: new Date(),
        emailVerificationCode: null,
        emailVerificationExpiresAt: null,
      });

      logger.info("User email verified and activated", {
        userId: user.id,
        email,
        emailVerifiedAt: new Date(),
      });

      // Automatically mark waitlist users as onboarded after successful email verification
      try {
        const { WaitlistUser } = require("../config/db.config");
        
        // Check if user exists in waitlist_users and mark as onboarded
        const waitlistUser = await WaitlistUser.findOne({ where: { email } });
        if (waitlistUser && waitlistUser.isApproved) {
          await waitlistUser.markOnboarded();
          logger.info("Waitlist user automatically marked as onboarded", {
            userId: user.id,
            waitlistUserId: waitlistUser.id,
            email,
          });
        }
      } catch (onboardError) {
        // Log error but don't fail the verification process
        logger.error("Failed to automatically mark waitlist users as onboarded", onboardError, {
          userId: user.id,
          email,
        });
      }

      // Generate Cognito tokens for automatic login
      if (!this.cognitoService.isConfigured) {
        logger.error(
          "Cognito service not configured during email verification",
          { userId: user.id, email },
        );
        throw new ApiError(500, "Cognito is not properly configured");
      }

      // Generate Cognito tokens using the user's service password
      // Use email as username since that's how Cognito is configured
      const servicePassword = this.cognitoService.generateServicePassword(
        user.email,
      );
      let cognitoResult;

      try {
        cognitoResult = await this.cognitoService.generateCognitoTokensAdmin(
          user.email,
          servicePassword,
        );
      } catch (cognitoError) {
        logger.error(
          "Cognito token generation failed during email verification",
          cognitoError,
          { userId: user.id, email },
        );

        // If the error is "Incorrect username or password", try to set the permanent password
        if (
          cognitoError.name === "NotAuthorizedException" ||
          (cognitoError.message &&
            cognitoError.message.includes("Incorrect username or password"))
        ) {
          logger.info(
            "Attempting to set permanent password for user during email verification",
            { userId: user.id, email },
          );
          try {
            // Set the permanent password in Cognito
            await this.cognitoService.setUserPermanentPassword(
              user.email,
              null,
            );
            logger.info(
              "Permanent password set successfully during email verification, retrying token generation",
              { userId: user.id, email },
            );

            // Retry token generation
            cognitoResult =
              await this.cognitoService.generateCognitoTokensAdmin(
                user.email,
                servicePassword,
              );
          } catch (passwordError) {
            logger.error(
              "Failed to set permanent password during email verification",
              passwordError,
              { userId: user.id, email },
            );
            throw new ApiError(500, "Failed to generate authentication tokens");
          }
        } else {
          throw new ApiError(500, "Failed to generate authentication tokens");
        }
      }

      if (!cognitoResult) {
        throw new ApiError(500, "Failed to generate authentication tokens");
      }

      // Store Cognito tokens
      await user.updateCognitoTokens({
        accessToken: cognitoResult.accessToken,
        idToken: cognitoResult.idToken,
        refreshToken: cognitoResult.refreshToken,
        tokenType: cognitoResult.tokenType,
        expiresIn: cognitoResult.expiresIn,
      });

      logger.info(
        "Cognito tokens generated and stored for user during email verification",
        { userId: user.id, email },
      );

      // Send welcome email after successful verification
      try {
        const EmailService = require("../utils/Email");
        await EmailService.sendWelcomeEmail(user.email, user.fullName, user.language || 'en');
        logger.info("Welcome email sent successfully", { userId: user.id, email });
      } catch (emailError) {
        // Log the error but don't fail the verification process
        logger.error("Failed to send welcome email", emailError, { 
          userId: user.id, 
          email,
          fullName: user.fullName 
        });
      }

      // Format user data with role and permissions
      const userData = user.toJSON();
      const formattedUser = {
        id: userData.id,
        email: userData.email,
        fullName: userData.fullName,
        phoneNumber: userData.phoneNumber,
        isKycVerified: userData.isKycVerified,
        status: userData.status,
        emailVerifiedAt: userData.emailVerifiedAt,
        roleId: userData.roleId,
        cognitoSub: userData.cognitoSub,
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

      return {
        message: "Email verified and logged in successfully",
        user: formattedUser,
        cognitoTokens: {
          accessToken: cognitoResult.accessToken,
          idToken: cognitoResult.idToken,
          refreshToken: cognitoResult.refreshToken,
          tokenType: cognitoResult.tokenType,
          expiresIn: cognitoResult.expiresIn,
        },
      };
    } catch (error) {
      console.error("Email verification failed:", error);
      throw new ApiError(500, "Email verification failed. Please try again.");
    }
  }

  /**
   * Resend email verification code using email service
   */
  async resendEmailVerification(email) {
    // Find user in pending verification status
    const user = await User.findOne({
      where: { email, status: "pending_verification" },
      attributes: ['id', 'email', 'fullName', 'language', 'status', 'emailVerificationCode', 'emailVerificationExpiresAt']
    });

    if (!user) {
      throw new ApiError(400, "User not found or already verified");
    }

    try {
      // Generate a new 6-digit verification code
      const verificationCode = this.generateOtp();
      
      // Update verification code in user record (ensure UTC timezone)
      const verificationExpiresAt = new Date();
      verificationExpiresAt.setHours(verificationExpiresAt.getHours() + 24); // Add 24 hours
      
      await user.update({ 
        emailVerificationCode: verificationCode,
        emailVerificationExpiresAt: verificationExpiresAt
      });

      // Send verification email (language-aware)
      console.warn('🔍 Resend Auth Service Language Debug:', {
        email,
        userLanguage: user.language,
        fallbackLanguage: user.language || 'en',
        userId: user.id
      });
      
      await Email.sendVerificationEmail(
        email,
        user.fullName,
        verificationCode,
        user.language || 'en'
      );
      
      logger.info("Verification email resent via email service", {
        userId: user.id,
        email,
      });

      return {
        message:
          "Verification email resent successfully. Please check your email.",
        email,
      };
    } catch (emailError) {
      logger.error("Failed to resend verification email", emailError, {
        userId: user.id,
        email,
      });
      throw new ApiError(500, "Failed to resend verification email. Please try again.");
    }
  }

  /**
   * Send login OTP using custom OTP generation (like Cognito UI)
   */
  async sendLoginOtp(email) {
    const user = await User.findOne({ 
      where: { email, status: "active", revokeAccess: false },
      attributes: ['id', 'email', 'fullName', 'language', 'status', 'revokeAccess']
    });
    if (!user) {
      throw new ApiError(404, "User not found");
    }


    try {
      // Clean up any existing OTP records for this email
      await LoginOtp.destroy({ where: { email } });

      // Generate a 6-digit OTP
      const otp = this.generateOtp();

      // Store the OTP record in database
      await LoginOtp.create({
        email,
        otp,
        otpExpiresAt: new Date(Date.now() + 30 * 60 * 1000), // 30 minutes
        session: null,
      });

      // Try to send OTP via email, but don't fail if email sending fails
      try {
        await Email.sendLoginOtpEmail(email, user.fullName, otp, user.language || 'en');
        console.warn(`✅ Authentication OTP sent via email to ${email}`);
      } catch (emailError) {
        console.warn(
          `⚠️  Email sending failed for ${email}:`,
          emailError.message,
        );
        console.warn(`📱 Authentication OTP for ${email}: ${otp}`);
        console.warn(
          `⏰ OTP expires at: ${new Date(Date.now() + 30 * 60 * 1000).toISOString()}`,
        );
      }

      return {
        message: "Authentication OTP generated successfully",
        email,
        // OTP should never be returned in response for security reasons
        // OTP is sent via email and logged to console for development
      };
    } catch (error) {
      console.error("Custom OTP generation failed:", error);
      throw new ApiError(
        500,
        "Failed to generate login OTP. Please try again.",
      );
    }
  }

  /**
   * Verify login OTP using custom OTP verification
   */
  async verifyLoginOtp(email, otp) {
    // First check if user exists (without revokeAccess filter)
    const userExists = await User.findOne({
      where: { email, status: "active" },
    });

    if (!userExists) {
      throw new ApiError(404, "User not found");
    }

    // Check if user access is revoked
    if (userExists.revokeAccess) {
      throw new ApiError(403, "Your access has been revoked. Please contact support for assistance.");
    }

    // Find user with role and permissions (now we know access is not revoked)
    const user = await User.findOne({
      where: { email, status: "active", revokeAccess: false },
      include: [
        {
          model: require("../config/db.config").Role,
          as: "role",
          include: [
            {
              model: require("../config/db.config").RolePermission,
              as: "permissions",
            },
          ],
        },
      ],
    });


    // For admin-created users who might not have Cognito accounts yet,
    // we'll check if they exist in Cognito and link them, or create a new one
    if (!user.cognitoSub) {
      console.warn(
        "User does not have Cognito account, checking if one exists:",
        user.email,
      );

      try {
        if (!this.cognitoService.isConfigured) {
          throw new ApiError(500, "Cognito is not properly configured");
        }

        // First, check if user already exists in Cognito
        const userExists = await this.cognitoService.checkUserExists(
          user.email,
        );

        if (userExists.exists) {
          console.warn(
            "User already exists in Cognito, linking to local account:",
            userExists.userStatus,
          );

          // Link the existing Cognito user to our local user
          await user.update({
            cognitoSub: userExists.cognitoSub || user.email, // Use cognitoSub if available, otherwise use email
            cognitoUsername: user.email,
          });

          // Set up permanent password for the existing Cognito user
          try {
            await this.cognitoService.setUserPermanentPassword(
              user.email,
              null,
            );
            console.warn("Permanent password set for existing Cognito user");
          } catch (passwordError) {
            console.error(
              "Failed to set permanent password for existing user:",
              passwordError,
            );
            // Continue with login even if password setup fails
          }
        } else {
          console.warn("User does not exist in Cognito, creating new account");

          // Create new Cognito account for the user
          const cognitoResult =
            await this.cognitoService.createCognitoUserAndSendVerification(
              user.email,
              user.fullName,
              user.phoneNumber,
            );

          if (cognitoResult && cognitoResult.success) {
            console.warn(
              "Cognito user created successfully during login:",
              cognitoResult.cognitoSub,
            );

            // Update user with Cognito info
            await user.update({
              cognitoSub: cognitoResult.cognitoSub,
              cognitoUsername: cognitoResult.cognitoUsername,
            });

            // Set up permanent password for the newly created Cognito user
            try {
              await this.cognitoService.setUserPermanentPassword(
                user.email,
                null,
              );
              console.warn(
                "Permanent password set for newly created Cognito user",
              );
            } catch (passwordError) {
              console.error(
                "Failed to set permanent password for newly created user:",
                passwordError,
              );
              // Continue with login even if password setup fails
            }
          } else {
            throw new ApiError(
              500,
              "Failed to create Cognito account during login",
            );
          }
        }
      } catch (cognitoError) {
        console.error(
          "Failed to set up Cognito account during login:",
          cognitoError,
        );

        // Handle specific Cognito errors with proper error messages
        if (cognitoError.name === "InvalidParameterException") {
          if (cognitoError.message.includes("phone number")) {
            throw new ApiError(
              400,
              "Invalid phone number format. Please contact support to update your phone number.",
            );
          }
          if (cognitoError.message.includes("email")) {
            throw new ApiError(
              400,
              "Invalid email format. Please contact support.",
            );
          }
          throw new ApiError(
            400,
            "Invalid user information. Please contact support.",
          );
        }

        if (cognitoError.name === "UsernameExistsException") {
          // This shouldn't happen now since we check first, but handle it gracefully
          console.warn("User exists in Cognito, attempting to link...");
          try {
            const userExists = await this.cognitoService.checkUserExists(
              user.email,
            );
            if (userExists.exists) {
              await user.update({
                cognitoSub: userExists.cognitoSub || user.email,
                cognitoUsername: user.email,
              });
              await this.cognitoService.setUserPermanentPassword(
                user.email,
                null,
              );
            }
          } catch (linkError) {
            throw new ApiError(
              400,
              "User account already exists. Please contact support to resolve authentication issues.",
            );
          }
        }

        if (cognitoError.name === "LimitExceededException") {
          throw new ApiError(
            429,
            "Too many authentication attempts. Please wait a few minutes before trying again.",
          );
        }

        // For any other Cognito errors, provide a more specific message
        if (cognitoError.message) {
          throw new ApiError(
            500,
            `Authentication setup failed: ${cognitoError.message}`,
          );
        }

        throw new ApiError(
          500,
          "Failed to set up authentication. Please contact support.",
        );
      }
    }

    // Find the stored OTP record for this email
    const loginOtpRecord = await LoginOtp.findOne({
      where: {
        email,
        otpExpiresAt: {
          [require("sequelize").Op.gt]: new Date(),
        },
        consumedAt: null,
      },
    });

    if (!loginOtpRecord) {
      throw new ApiError(400, "No valid OTP found. Please request a new OTP.");
    }

    // Verify the OTP matches
    if (loginOtpRecord.otp !== otp) {
      throw new ApiError(400, "Invalid OTP. Please try again.");
    }

    try {
      if (!this.cognitoService.isConfigured) {
        throw new ApiError(500, "Cognito is not properly configured");
      }

      // Mark OTP as consumed
      await loginOtpRecord.update({ consumedAt: new Date() });

      // Update last login
      await user.update({ lastLoginAt: new Date() });

      // Generate Cognito tokens using the user's service password
      // Use email as username since that's how Cognito is configured
      const servicePassword = this.cognitoService.generateServicePassword(
        user.email,
      );
      let cognitoResult;

      try {
        cognitoResult = await this.cognitoService.generateCognitoTokensAdmin(
          user.email,
          servicePassword,
        );
      } catch (cognitoError) {
        console.error(
          "Cognito token generation failed during OTP login:",
          cognitoError,
        );

        // If the error is "Incorrect username or password", try to set the permanent password
        if (
          cognitoError.name === "NotAuthorizedException" ||
          (cognitoError.message &&
            cognitoError.message.includes("Incorrect username or password"))
        ) {
          console.warn(
            "Attempting to set permanent password for user during OTP login:",
            user.email,
          );
          try {
            // Set the permanent password in Cognito
            await this.cognitoService.setUserPermanentPassword(
              user.email,
              null,
            );
            console.warn(
              "Permanent password set successfully during OTP login, retrying token generation...",
            );

            // Retry token generation
            cognitoResult =
              await this.cognitoService.generateCognitoTokensAdmin(
                user.email,
                servicePassword,
              );
          } catch (passwordError) {
            console.error(
              "Failed to set permanent password during OTP login:",
              passwordError,
            );
            throw new ApiError(500, "Failed to generate authentication tokens");
          }
        } else {
          throw new ApiError(500, "Failed to generate authentication tokens");
        }
      }

      if (!cognitoResult) {
        throw new ApiError(500, "Failed to generate authentication tokens");
      }

      // Store Cognito tokens
      await user.updateCognitoTokens({
        accessToken: cognitoResult.accessToken,
        idToken: cognitoResult.idToken,
        refreshToken: cognitoResult.refreshToken,
        tokenType: cognitoResult.tokenType,
        expiresIn: cognitoResult.expiresIn,
      });

      // Format user data with role and permissions
      const userData = user.toJSON();
      const formattedUser = {
        id: userData.id,
        email: userData.email,
        fullName: userData.fullName,
        phoneNumber: userData.phoneNumber,
        isKycVerified: userData.isKycVerified,
        status: userData.status,
        emailVerifiedAt: userData.emailVerifiedAt,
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

      return {
        user: formattedUser,
        cognitoTokens: {
          accessToken: cognitoResult.accessToken,
          idToken: cognitoResult.idToken,
          refreshToken: cognitoResult.refreshToken,
          tokenType: cognitoResult.tokenType,
          expiresIn: cognitoResult.expiresIn,
        },
      };
    } catch (cognitoError) {
      console.error("Cognito token generation failed:", cognitoError);

      // Handle specific Cognito error types for login
      if (cognitoError.name === "NotAuthorizedException") {
        throw new ApiError(
          401,
          "Authentication failed. Please check your credentials and try again.",
        );
      }

      if (cognitoError.name === "UserNotFoundException") {
        throw new ApiError(
          404,
          "User not found. Please check your email address.",
        );
      }

      if (cognitoError.name === "UserNotConfirmedException") {
        throw new ApiError(
          400,
          "Email not verified. Please verify your email before logging in.",
        );
      }

      if (cognitoError.name === "PasswordResetRequiredException") {
        throw new ApiError(
          400,
          "Password reset required. Please reset your password before logging in.",
        );
      }

      if (cognitoError.name === "TooManyRequestsException") {
        throw new ApiError(
          429,
          "Too many login attempts. Please wait a moment and try again.",
        );
      }

      if (cognitoError.name === "LimitExceededException") {
        throw new ApiError(
          429,
          "Login limit exceeded. Please wait a few minutes before trying again.",
        );
      }

      // For any other Cognito errors, provide a more specific message
      if (cognitoError.message) {
        throw new ApiError(500, `Login failed: ${cognitoError.message}`);
      }

      throw new ApiError(
        500,
        "Failed to generate authentication tokens. Please try again.",
      );
    }
  }

  // JWT methods removed - using Cognito tokens only

  /**
   * Generate OTP
   */
  generateOtp() {
    return Math.floor(100000 + Math.random() * 900000).toString();
  }

  /**
   * Sign in user with email and password
   */
  async signinViaPassword(email, password) {
    // First check if user exists (without revokeAccess filter)
    const userExists = await User.findOne({
      where: { email, status: "active" },
    });

    if (!userExists) {
      throw new ApiError(401, "Invalid email or password");
    }

    // Check if user access is revoked
    if (userExists.revokeAccess) {
      throw new ApiError(403, "Your access has been revoked. Please contact support for assistance.");
    }

    // Find user with role and permissions (now we know access is not revoked)
    const user = await User.findOne({
      where: { email, status: "active", revokeAccess: false },
      include: [
        {
          model: require("../config/db.config").Role,
          as: "role",
          include: [
            {
              model: require("../config/db.config").RolePermission,
              as: "permissions",
            },
          ],
        },
      ],
    });


    // Check if user has a password set
    if (!user.password) {
      throw new ApiError(
        401,
        "Password not set for this user. Please use OTP login or contact support.",
      );
    }

    // Verify password
    const isPasswordValid = await bcrypt.compare(password, user.password);
    if (!isPasswordValid) {
      throw new ApiError(401, "Invalid email or password");
    }

    try {
      // Update last login
      await user.update({ lastLoginAt: new Date() });

      // For users with Cognito accounts, generate Cognito tokens
      if (user.cognitoSub && this.cognitoService.isConfigured) {
        try {
          // Generate Cognito tokens using the user's service password
          // Use email as username since that's how Cognito is configured
          const servicePassword = this.cognitoService.generateServicePassword(
            user.email,
          );
          let cognitoResult;

          try {
            cognitoResult =
              await this.cognitoService.generateCognitoTokensAdmin(
                user.email,
                servicePassword,
              );
          } catch (cognitoError) {
            console.error(
              "Cognito token generation failed during password login:",
              cognitoError,
            );
            console.error("Error name:", cognitoError.name);
            console.error("Error message:", cognitoError.message);

            // If the error is "Incorrect username or password", try to set the permanent password
            if (
              cognitoError.name === "NotAuthorizedException" ||
              (cognitoError.message &&
                cognitoError.message.includes("Incorrect username or password"))
            ) {
              console.warn(
                "Attempting to set permanent password for user:",
                user.email,
              );
              try {
                // Set the permanent password in Cognito
                await this.cognitoService.setUserPermanentPassword(
                  user.email,
                  null,
                );
                console.warn(
                  "Permanent password set successfully, retrying token generation...",
                );

                // Retry token generation
                cognitoResult =
                  await this.cognitoService.generateCognitoTokensAdmin(
                    user.email,
                    servicePassword,
                  );
              } catch (passwordError) {
                console.error(
                  "Failed to set permanent password and retry token generation:",
                  passwordError,
                );
                cognitoResult = null; // Set to null to continue with basic login
              }
            } else {
              cognitoResult = null; // Set to null to continue with basic login
            }
          }

          if (cognitoResult) {
            // Store Cognito tokens
            await user.updateCognitoTokens({
              accessToken: cognitoResult.accessToken,
              idToken: cognitoResult.idToken,
              refreshToken: cognitoResult.refreshToken,
              tokenType: cognitoResult.tokenType,
              expiresIn: cognitoResult.expiresIn,
            });

            // Format user data with role and permissions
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

            return {
              user: formattedUser,
              cognitoTokens: {
                accessToken: cognitoResult.accessToken,
                idToken: cognitoResult.idToken,
                refreshToken: cognitoResult.refreshToken,
                tokenType: cognitoResult.tokenType,
                expiresIn: cognitoResult.expiresIn,
              },
            };
          }
        } catch (outerError) {
          console.error(
            "Unexpected error during Cognito token generation:",
            outerError,
          );
          // Continue with basic login
        }
      }

      // For users without Cognito accounts or if Cognito fails, return basic user info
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

      return {
        user: formattedUser,
        message: "Login successful",
      };
    } catch (error) {
      console.error("Password login error:", error);
      throw new ApiError(500, "Login failed. Please try again.");
    }
  }

  /**
   * Send password reset OTP using email service
   */
  async sendPasswordResetOtp(email) {
    const user = await User.findOne({ 
      where: { email, status: "active", revokeAccess: false },
      attributes: ['id', 'email', 'fullName', 'language', 'status', 'revokeAccess']
    });
    if (!user) {
      throw new ApiError(404, "User not found");
    }

    // Decide provider: Cognito vs Local (Brevo)
    const useCognito = ((process.env.PASSWORD_RESET_PROVIDER || '').toLowerCase() === 'cognito')
      || process.env.USE_COGNITO_PASSWORD_RESET === 'true';

    if (useCognito) {
      try {
        const result = await this.cognitoService.sendPasswordResetOtp(email);
        logger.info("Password reset OTP initiated via Cognito", {
          userId: user.id,
          email,
        });
        return {
          message: result?.message || "Password reset OTP sent to email",
          email,
        };
      } catch (cognitoError) {
        logger.error("Failed to send password reset OTP via Cognito", cognitoError, {
          userId: user.id,
          email,
        });
        // Surface specific errors when available
        throw new ApiError(cognitoError.statusCode || 500, cognitoError.message || "Failed to send password reset OTP. Please try again.");
      }
    }

    try {
      // Generate a 6-digit password reset code
      const resetCode = this.generateOtp();
      
      // Store reset code in user record (ensure UTC timezone)
      const expiresAt = new Date();
      expiresAt.setHours(expiresAt.getHours() + 1); // Add 1 hour
      
      await user.update({ 
        passwordResetCode: resetCode,
        passwordResetExpiresAt: expiresAt
      });

      // Send password reset email
      await Email.sendPasswordResetEmail(email, user.fullName, resetCode, user.language || 'en');
      
      logger.info("Password reset email sent via email service", {
        userId: user.id,
        email,
      });

      return {
        message: "Password reset OTP sent successfully",
        email,
      };
    } catch (emailError) {
      logger.error("Failed to send password reset email", emailError, {
        userId: user.id,
        email,
      });
      throw new ApiError(500, "Failed to send password reset OTP. Please try again.");
    }
  }

  /**
   * Handle Google OAuth callback - verify waitlist approval and create/login user
   */
  async handleGoogleOAuthCallback(code) {
    try {
      logger.info("Starting Google OAuth callback handling");

      // Exchange code for tokens using direct Google OAuth
      const tokens = await this.googleOAuthService.exchangeCodeForTokens(code);
      
      // Get user info from Google
      const userInfo = await this.googleOAuthService.getUserInfo(tokens.accessToken);

      logger.info("Google OAuth user info retrieved", {
        email: userInfo.email,
        googleId: userInfo.googleId,
        name: userInfo.name,
      });

      // Check if user exists in waitlist and is approved
      const waitlistUser = await WaitlistUser.findOne({ 
        where: { email: userInfo.email } 
      });

      if (!waitlistUser) {
        logger.warn("Google OAuth login attempt - email not in waitlist", {
          email: userInfo.email,
        });
        throw new ApiError(403, "Your email is not on our waitlist. Please join the waitlist first.");
      }

      if (!waitlistUser.isApproved) {
        logger.warn("Google OAuth login attempt - waitlist not approved", {
          email: userInfo.email,
          waitlistUserId: waitlistUser.id,
        });
        throw new ApiError(403, "Your waitlist application is still pending approval. Please wait for approval before signing in.");
      }

      logger.info("Waitlist validation passed for Google OAuth", {
        email: userInfo.email,
        waitlistUserId: waitlistUser.id,
      });

      // Check if user already exists in our database
      let user = await User.findOne({
        where: { email: userInfo.email },
        include: [
          {
            model: require("../config/db.config").Role,
            as: "role",
            include: [
              {
                model: require("../config/db.config").RolePermission,
                as: "permissions",
              },
            ],
          },
        ],
      });

      if (user) {
        // Existing user - update Google OAuth info and last login
        logger.info("Existing user found for Google OAuth login", {
          userId: user.id,
          email: user.email,
        });

        // Update Google ID if not set
        if (!user.googleId || user.googleId !== userInfo.googleId) {
          await user.update({
            googleId: userInfo.googleId,
          });
          logger.info("Updated user Google ID", {
            userId: user.id,
            googleId: userInfo.googleId,
          });
        }

        // Update last login and store Google OAuth tokens
        await user.update({ lastLoginAt: new Date() });
        await user.updateGoogleOAuthTokens(tokens);

        logger.info("Google OAuth login successful for existing user", {
          userId: user.id,
          email: user.email,
        });
      } else {
        // New user - create account
        logger.info("Creating new user from Google OAuth", {
          email: userInfo.email,
          name: userInfo.name,
        });

        // Get language preference from waitlist
        const languagePreference = waitlistUser.language || 'en';

        user = await User.create({
          email: userInfo.email,
          fullName: userInfo.name || waitlistUser.fullName || userInfo.email.split('@')[0],
          phoneNumber: waitlistUser.phoneNumber || null,
          password: null, // No password for OAuth users
          language: languagePreference,
          roleId: 3, // Default to Regular User role
          status: "active", // OAuth users are immediately active
          emailVerifiedAt: userInfo.emailVerified ? new Date() : null,
          googleId: userInfo.googleId,
          waitlistSource: 'waitlist_users',
        });

        logger.info("New user created from Google OAuth", {
          userId: user.id,
          email: user.email,
        });

        // Store Google OAuth tokens
        await user.updateGoogleOAuthTokens(tokens);

        // Mark waitlist user as onboarded
        try {
          await waitlistUser.markOnboarded();
          logger.info("Waitlist user marked as onboarded", {
            userId: user.id,
            waitlistUserId: waitlistUser.id,
          });
        } catch (onboardError) {
          logger.error("Failed to mark waitlist user as onboarded", onboardError, {
            userId: user.id,
            waitlistUserId: waitlistUser.id,
          });
        }

        // Send welcome email
        try {
          const EmailService = require("../utils/Email");
          await EmailService.sendWelcomeEmail(user.email, user.fullName, user.language || 'en');
          logger.info("Welcome email sent successfully", { 
            userId: user.id, 
            email: user.email 
          });
        } catch (emailError) {
          logger.error("Failed to send welcome email", emailError, { 
            userId: user.id, 
            email: user.email 
          });
        }

        // Reload user with role and permissions
        user = await User.findOne({
          where: { id: user.id },
          include: [
            {
              model: require("../config/db.config").Role,
              as: "role",
              include: [
                {
                  model: require("../config/db.config").RolePermission,
                  as: "permissions",
                },
              ],
            },
          ],
        });
      }

      // Format user data with role and permissions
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

      return {
        user: formattedUser,
        googleOAuthTokens: {
          accessToken: tokens.accessToken,
          idToken: tokens.idToken,
          refreshToken: tokens.refreshToken,
          tokenType: tokens.tokenType,
          expiresIn: tokens.expiresIn,
        },
      };
    } catch (error) {
      logger.error("Google OAuth callback handling failed", error);
      
      // Re-throw ApiError instances
      if (error instanceof ApiError) {
        throw error;
      }

      // Handle other errors
      throw new ApiError(500, "Google OAuth login failed. Please try again.");
    }
  }

  /**
   * Confirm password reset using custom reset code sent via email
   */
  async confirmPasswordReset(email, otp, newPassword) {
    const user = await User.findOne({ 
      where: { email, status: "active", revokeAccess: false },
      attributes: ['id', 'email', 'fullName', 'language', 'status', 'revokeAccess', 'passwordResetCode', 'passwordResetExpiresAt']
    });
    if (!user) {
      throw new ApiError(404, "User not found");
    }

    // Decide provider: Cognito vs Local (Brevo)
    const useCognito = ((process.env.PASSWORD_RESET_PROVIDER || '').toLowerCase() === 'cognito')
      || process.env.USE_COGNITO_PASSWORD_RESET === 'true';

    if (useCognito) {
      try {
        // Confirm in Cognito first
        await this.cognitoService.confirmPasswordReset(email, otp, newPassword);

        // Also update local password to keep parity with Cognito
        const hashedPassword = await bcrypt.hash(newPassword, 12);
        await user.update({
          password: hashedPassword,
          passwordResetCode: null,
          passwordResetExpiresAt: null,
        });

        logger.info("Password reset confirmed via Cognito and synced locally", {
          userId: user.id,
          email,
        });

        return {
          message: "Password reset successfully",
          email,
        };
      } catch (cognitoError) {
        logger.error("Password reset confirmation failed via Cognito", cognitoError, {
          userId: user.id,
          email,
        });
        throw new ApiError(cognitoError.statusCode || 500, cognitoError.message || "Password reset failed. Please try again.");
      }
    }

    // Local (Brevo) path
    // Check if reset code exists and is not expired
    if (!user.passwordResetCode || !user.passwordResetExpiresAt) {
      throw new ApiError(
        400,
        "No password reset code found. Please request a new password reset.",
      );
    }

    // Verify the OTP matches
    if (user.passwordResetCode !== otp) {
      throw new ApiError(
        400,
        "Invalid password reset code. Please check your email and enter the correct code.",
      );
    }

    try {
      // Hash the new password
      const hashedPassword = await bcrypt.hash(newPassword, 12);
      
      // Update user password and clear reset code
      await user.update({ 
        password: hashedPassword,
        passwordResetCode: null,
        passwordResetExpiresAt: null
      });

      logger.info("Password reset successfully", {
        userId: user.id,
        email,
      });

      return {
        message: "Password reset successfully",
        email,
      };
    } catch (error) {
      logger.error("Password reset failed", error, {
        userId: user.id,
        email,
      });
      throw new ApiError(500, "Password reset failed. Please try again.");
    }
  }
}

module.exports = new AuthService();
