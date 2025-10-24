const { Op } = require("sequelize");
const crypto = require("crypto");

const { User } = require("../config/db.config");
const logger = require("../config/logger");
const AuthService = require("../services/auth.service");
const ApiError = require("../utils/ApiError");
const ApiResponse = require("../utils/ApiResponse");
const asyncHandler = require("../utils/asyncHandler");


/**
 * Extract client info from request for session tracking
 */
const getClientInfo = (req) => {
  const ipAddress =
    req.ip || req.connection.remoteAddress || req.socket.remoteAddress;
  const userAgent = req.get("User-Agent");

  // Parse device info from user agent (basic parsing)
  const deviceInfo = {
    userAgent,
    platform: req.get("sec-ch-ua-platform") || "unknown",
    mobile: req.get("sec-ch-ua-mobile") === "?1",
    timestamp: new Date().toISOString(),
  };

  return { ipAddress, userAgent, deviceInfo };
};

const signup = asyncHandler(async (req, res) => {
  const { email, fullName, phoneNumber, password } = req.body;
  const clientInfo = getClientInfo(req);

  logger.info("Signup request received", {
    email,
    fullName,
    phoneNumber: phoneNumber ? "provided" : "not provided",
    ipAddress: clientInfo.ipAddress,
    userAgent: clientInfo.userAgent,
  });

  if (!email || !fullName || !password) {
    logger.warn("Signup request with missing required fields", {
      email: !!email,
      fullName: !!fullName,
      password: !!password,
      ipAddress: clientInfo.ipAddress,
    });
    throw new ApiError(400, "Email, full name, and password are required");
  }

  const result = await AuthService.signup({
    email: email.toLowerCase().trim(),
    fullName: fullName.trim(),
    phoneNumber: phoneNumber?.trim() || null,
    password: password,
  }, clientInfo);

  logger.info("Signup completed successfully", {
    email: result.email,
    userId: result.userId,
    ipAddress: clientInfo.ipAddress,
  });

  return ApiResponse.success(res, {
    success: true,
    message: "Registration successful. Please check your email for verification code.",
    data: result,
  }, 201);
});

const verifyEmail = asyncHandler(async (req, res) => {
  const { email, otp } = req.body;
  const clientInfo = getClientInfo(req);

  logger.info("Email verification request received", {
    email,
    ipAddress: clientInfo.ipAddress,
    userAgent: clientInfo.userAgent,
  });

  if (!email || !otp) {
    logger.warn("Email verification request with missing fields", {
      email: !!email,
      otp: !!otp,
      ipAddress: clientInfo.ipAddress,
    });
    throw new ApiError(400, "Email and confirmation code are required");
  }

  // The 'otp' parameter is actually the confirmation code sent by Cognito via email
  const result = await AuthService.verifyEmailByEmailOtp(
    email.toLowerCase().trim(),
    otp.trim(),
  );

  logger.info("Email verification completed successfully", {
    email: result.user?.email,
    userId: result.user?.id,
    ipAddress: clientInfo.ipAddress,
  });

  return ApiResponse.success(res, {
    success: true,
    message: "Email verified successfully. You are now logged in.",
    data: result,
  });
});

const resendConfirmationCode = asyncHandler(async (req, res) => {
  const { email } = req.body;
  const clientInfo = getClientInfo(req);

  logger.info("Resend confirmation code request received", {
    email,
    ipAddress: clientInfo.ipAddress,
    userAgent: clientInfo.userAgent,
  });

  if (!email) {
    logger.warn("Resend confirmation code request without email", {
      ipAddress: clientInfo.ipAddress,
    });
    throw new ApiError(400, "Email is required");
  }

  const result = await AuthService.resendEmailVerification(
    email.toLowerCase().trim(),
  );

  logger.info("Confirmation code resent successfully", {
    email,
    ipAddress: clientInfo.ipAddress,
  });

  return ApiResponse.success(res, {
    success: true,
    message: "Verification email resent successfully",
    data: result,
  });
});

const login = asyncHandler(async (_req, _res) => {
  throw new ApiError(
    400,
    "Password login disabled. Use email verification OTP to sign in.",
  );
});

const signinViaPassword = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    throw new ApiError(400, "Email and password are required");
  }

  const result = await AuthService.signinViaPassword(
    email.toLowerCase().trim(),
    password,
  );

  return ApiResponse.success(res, {
    success: true,
    message: "Login successful",
    data: result,
  });
});

const cleanupExpired = asyncHandler(async (req, res) => {
  const deletedCount = await AuthService.cleanupExpiredRegistrations();

  return ApiResponse.success(res, {
    success: true,
    message: "Cleanup completed",
    data: { deletedCount },
  });
});

const sendLoginOtp = asyncHandler(async (req, res) => {
  const { email } = req.body;
  if (!email) throw new ApiError(400, "Email is required");
  const result = await AuthService.sendLoginOtp(email.toLowerCase().trim());
  return ApiResponse.success(res, {
    success: true,
    message: "Authentication OTP sent successfully",
    data: result,
  });
});

const verifyLoginOtp = asyncHandler(async (req, res) => {
  const { email, otp } = req.body;
  if (!email || !otp) throw new ApiError(400, "Email and OTP are required");

  const result = await AuthService.verifyLoginOtp(
    email.toLowerCase().trim(),
    otp.trim(),
  );

  return ApiResponse.success(res, {
    success: true,
    message: "Login successful. Authentication tokens provided.",
    data: result,
  });
});

// Cognito token management endpoints

const refreshCognitoTokens = asyncHandler(async (req, res) => {
  const { refreshToken } = req.body;

  if (!refreshToken) {
    throw new ApiError(400, "Refresh token is required");
  }

  try {
    // Find user by refresh token stored in cognito_tokens or google_oauth_tokens JSON field
    const users = await User.findAll({
      where: {
        status: "active",
        revokeAccess: false, // Check that user access is not revoked
        [Op.or]: [
          { cognitoTokens: { [Op.ne]: null } },
          { googleOAuthTokens: { [Op.ne]: null } }
        ],
      },
    });

    // Find the user with matching refresh token
    const user = users.find(
      (u) =>
        (u.cognitoTokens &&
         u.cognitoTokens.refreshToken &&
         u.cognitoTokens.refreshToken === refreshToken) ||
        (u.googleOAuthTokens &&
         u.googleOAuthTokens.refreshToken &&
         u.googleOAuthTokens.refreshToken === refreshToken)
    );

    if (!user) {
      throw new ApiError(404, "User not found or invalid refresh token");
    }

    let result;
    
    // Check if it's a Cognito token or Google OAuth token
    if (user.cognitoTokens && user.cognitoTokens.refreshToken === refreshToken) {
      // Handle Cognito token refresh
      const CognitoAuthService = require("../services/cognito.service");
      const cognitoService = new CognitoAuthService();
      
      const username = user.cognitoSub || user.cognitoUsername || user.email;
      result = await cognitoService.refreshCognitoTokens(refreshToken, username);
      
      // Update user's stored Cognito tokens with new tokens
      await user.updateCognitoTokens(result);
    } else if (user.googleOAuthTokens && user.googleOAuthTokens.refreshToken === refreshToken) {
      // Handle Google OAuth token refresh
      const GoogleOAuthService = require("../services/google-oauth.service");
      const googleOAuthService = new GoogleOAuthService();
      
      result = await googleOAuthService.refreshAccessToken(refreshToken);
      
      // Update user's stored Google OAuth tokens with new tokens
      await user.updateGoogleOAuthTokens(result);
    } else {
      throw new ApiError(404, "Invalid refresh token");
    }

    return ApiResponse.success(res, {
      success: true,
      message: "Tokens refreshed successfully",
      data: result,
    });
  } catch (error) {
    console.error("Refresh tokens error:", error);

    // Handle specific error types with appropriate status codes
    if (error.message.includes("Invalid or expired refresh token")) {
      throw new ApiError(401, "Invalid or expired refresh token");
    } else if (error.message.includes("User not found")) {
      throw new ApiError(404, "User not found");
    } else if (error.message.includes("Invalid refresh token format")) {
      throw new ApiError(400, "Invalid refresh token format");
    } else if (error.message.includes("Too many requests")) {
      throw new ApiError(429, "Too many requests. Please try again later");
    } else if (error.message.includes("Invalid response")) {
      throw new ApiError(502, "Authentication service temporarily unavailable");
    }

    // Generic error for unexpected issues
    throw new ApiError(500, "Failed to refresh tokens");
  }
});

const sendPasswordResetOtp = asyncHandler(async (req, res) => {
  const { email } = req.body;
  if (!email) throw new ApiError(400, "Email is required");

  const result = await AuthService.sendPasswordResetOtp(
    email.toLowerCase().trim(),
  );
  return ApiResponse.success(res, {
    success: true,
    message: "Password reset OTP sent successfully",
    data: result,
  });
});

const confirmPasswordReset = asyncHandler(async (req, res) => {
  const { email, otp, newPassword } = req.body;
  if (!email || !otp || !newPassword) {
    throw new ApiError(400, "Email, OTP, and new password are required");
  }

  const result = await AuthService.confirmPasswordReset(
    email.toLowerCase().trim(),
    otp.trim(),
    newPassword,
  );
  return ApiResponse.success(res, {
    success: true,
    message: "Password reset successfully",
    data: result,
  });
});

const waitlistSignup = asyncHandler(async (req, res) => {
  const { email, password, token } = req.body;
  const clientInfo = getClientInfo(req);

  logger.info("Waitlist signup request received", {
    email,
    token: token ? "provided" : "not provided",
    ipAddress: clientInfo.ipAddress,
    userAgent: clientInfo.userAgent,
  });

  if (!email || !password || !token) {
    logger.warn("Waitlist signup request with missing required fields", {
      email: !!email,
      password: !!password,
      token: !!token,
      ipAddress: clientInfo.ipAddress,
    });
    throw new ApiError(400, "Email, password, and token are required");
  }

  const result = await AuthService.waitlistSignup({
    email: email.toLowerCase().trim(),
    password: password,
    token: token.trim(),
  }, clientInfo);

  logger.info("Waitlist signup completed successfully", {
    email: result.email,
    userId: result.userId,
    ipAddress: clientInfo.ipAddress,
  });

  return ApiResponse.success(res, {
    success: true,
    message: "Waitlist signup successful. You are now logged in.",
    data: result,
  }, 201);
});

const waitlistSignupWithLink = asyncHandler(async (req, res) => {
  const { token, password } = req.body;
  const clientInfo = getClientInfo(req);

  logger.info("Waitlist signup with link request received", {
    token: token ? "provided" : "not provided",
    ipAddress: clientInfo.ipAddress,
    userAgent: clientInfo.userAgent,
  });

  if (!token || !password) {
    logger.warn("Waitlist signup with link request with missing required fields", {
      token: !!token,
      password: !!password,
      ipAddress: clientInfo.ipAddress,
    });
    throw new ApiError(400, "Token and password are required");
  }

  const result = await AuthService.waitlistSignupWithLink({
    token: token.trim(),
    password: password,
  }, clientInfo);

  logger.info("Waitlist signup with link completed successfully", {
    email: result.email,
    userId: result.userId,
    ipAddress: clientInfo.ipAddress,
  });

  return ApiResponse.success(res, {
    success: true,
    message: "Waitlist signup successful. You are now logged in.",
    data: result,
  }, 201);
});

// Google OAuth endpoints

const googleSignIn = asyncHandler(async (req, res) => {
  const clientInfo = getClientInfo(req);

  logger.info("Google OAuth sign-in request received", {
    ipAddress: clientInfo.ipAddress,
    userAgent: clientInfo.userAgent,
  });

  const GoogleOAuthService = require("../services/google-oauth.service");
  const googleOAuthService = new GoogleOAuthService();

  // Generate state parameter for CSRF protection (optional but recommended)
  const state = crypto.randomBytes(16).toString('hex');

  try {
    // Get Google OAuth authorization URL - Direct Google OAuth
    const authUrl = googleOAuthService.getGoogleAuthUrl(state);

    logger.info("Google OAuth authorization URL generated", {
      ipAddress: clientInfo.ipAddress,
      hasState: !!state,
      urlGenerated: !!authUrl,
      method: 'direct_google_oauth'
    });

    return ApiResponse.success(res, {
      success: true,
      message: "Google OAuth authorization URL generated. You will be redirected directly to Google to select your account.",
      data: {
        authUrl,
        state,
        accountSelection: true, // Flag to indicate account selection should appear
        method: 'direct_google_oauth' // Always direct Google OAuth now
      },
    });
  } catch (error) {
    logger.error("Error generating Google OAuth URL", {
      error: error.message,
      ipAddress: clientInfo.ipAddress,
    });

    throw new ApiError(500, "Failed to generate Google OAuth URL. Please check your configuration.");
  }
});

const googleCallback = asyncHandler(async (req, res) => {
  const { code, state: _state } = req.query;
  const clientInfo = getClientInfo(req);

  logger.info("Google OAuth callback received", {
    code: code ? "provided" : "missing",
    ipAddress: clientInfo.ipAddress,
    userAgent: clientInfo.userAgent,
  });

  if (!code) {
    logger.warn("Google OAuth callback missing authorization code", {
      ipAddress: clientInfo.ipAddress,
    });
    throw new ApiError(400, "Authorization code is required");
  }

  // Handle the OAuth callback and create/login user
  const result = await AuthService.handleGoogleOAuthCallback(code);

  logger.info("Google OAuth callback completed successfully", {
    email: result.user.email,
    userId: result.user.id,
    ipAddress: clientInfo.ipAddress,
  });

  return ApiResponse.success(res, {
    success: true,
    message: "Google sign-in successful",
    data: result,
  });
});

module.exports = {
  signup,
  verifyEmail,
  resendConfirmationCode,
  login,
  signinViaPassword,
  cleanupExpired,
  sendLoginOtp,
  verifyLoginOtp,
  refreshCognitoTokens,
  sendPasswordResetOtp,
  confirmPasswordReset,
  waitlistSignup,
  waitlistSignupWithLink,
  googleSignIn,
  googleCallback,
};
