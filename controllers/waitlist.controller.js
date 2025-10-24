const waitlistService = require("../services/waitlist.service");
const ApiResponse = require("../utils/ApiResponse");
const asyncHandler = require("../utils/asyncHandler");

/**
 * Get all waitlist users
 * GET /api/waitlist
 */
const getAllWaitlistUsers = asyncHandler(async (req, res) => {
  const { isApproved, search, currentStatus, page = 1, limit = 10 } = req.query;
  
  const filters = {};
  if (isApproved !== undefined) {
    filters.isApproved = isApproved === 'true';
  }
  if (currentStatus) {
    filters.currentStatus = currentStatus;
  }
  if (search) {
    filters.search = search;
  }

  const paginationOptions = {
    page: parseInt(page),
    limit: parseInt(limit),
  };

  const result = await waitlistService.getAllWaitlistUsers(filters, paginationOptions);

  return ApiResponse.success(res, {
    success: true,
    message: "Waitlist users retrieved successfully",
    data: {
      waitlistUsers: result.waitlistUsers,
      pagination: result.pagination,
    },
  });
});

/**
 * Get a specific waitlist user by ID
 * GET /api/waitlist/:id
 */
const getWaitlistUserById = asyncHandler(async (req, res) => {
  const { id } = req.params;

  const waitlistUser = await waitlistService.getWaitlistUserById(id);

  return ApiResponse.success(res, {
    waitlistUser,
  });
});

/**
 * Create a new waitlist user
 * POST /api/waitlist
 */
const createWaitlistUser = asyncHandler(async (req, res) => {
  const { email, phoneNumber, fullName, message, language } = req.body;

  const waitlistUser = await waitlistService.createWaitlistUser({
    email,
    phoneNumber,
    fullName,
    message,
    language,
  });

  return ApiResponse.success(res, {
    waitlistUser,
    message: "Successfully added to waitlist. Please check your email for verification code.",
  }, 201);
});


/**
 * Approve a waitlist user
 * PATCH /api/waitlist/:id/approve
 */
const approveWaitlistUser = asyncHandler(async (req, res) => {
  const { id } = req.params;

  const waitlistUser = await waitlistService.approveWaitlistUser(id);

  return ApiResponse.success(res, {
    waitlistUser,
    message: "Waitlist user approved successfully and welcome email sent",
  });
});

/**
 * Disapprove a waitlist user
 * PATCH /api/waitlist/:id/disapprove
 */
const disapproveWaitlistUser = asyncHandler(async (req, res) => {
  const { id } = req.params;

  const waitlistUser = await waitlistService.disapproveWaitlistUser(id);

  return ApiResponse.success(res, {
    waitlistUser,
    message: "Waitlist user disapproved successfully, access revoked for existing users, and notification email sent with 30-day rejoin information",
  });
});

/**
 * Get waitlist statistics
 * GET /api/waitlist/stats
 */
const getWaitlistStats = asyncHandler(async (req, res) => {
  const stats = await waitlistService.getWaitlistStats();

  return ApiResponse.success(res, {
    stats,
  });
});

/**
 * Resend verification email for waitlist user
 * POST /api/waitlist/resend-verification
 */
const resendWaitlistVerificationEmail = asyncHandler(async (req, res) => {
  const { email } = req.body;

  const result = await waitlistService.resendWaitlistVerificationEmail(email);

  return ApiResponse.success(res, result);
});

/**
 * Verify waitlist user email using OTP
 * POST /api/waitlist/verify-email
 */
const verifyWaitlistEmail = asyncHandler(async (req, res) => {
  const { email, otp } = req.body;

  const result = await waitlistService.verifyWaitlistEmail(email, otp);

  return ApiResponse.success(res, result);
});


/**
 * Update waitlist user status
 * PATCH /api/waitlist/:id/status
 */
const updateWaitlistUserStatus = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { currentStatus } = req.body;

  const waitlistUser = await waitlistService.updateWaitlistUserStatus(id, currentStatus);

  return ApiResponse.success(res, {
    waitlistUser,
    message: `Waitlist user status updated to ${currentStatus} successfully`,
  });
});

module.exports = {
  getAllWaitlistUsers,
  getWaitlistUserById,
  createWaitlistUser,
  approveWaitlistUser,
  disapproveWaitlistUser,
  getWaitlistStats,
  resendWaitlistVerificationEmail,
  verifyWaitlistEmail,
  updateWaitlistUserStatus,
};
