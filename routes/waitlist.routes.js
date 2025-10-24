const express = require("express");

const waitlistController = require("../controllers/waitlist.controller");
const {
  authenticate,
  requireRole,
} = require("../middlewares/auth.middleware");
const {
  validateCreateWaitlistUser,
  validateWaitlistUserId,
  validateEmailVerification,
  validateResendVerification,
  validateUpdateWaitlistUserStatus,
} = require("../middlewares/validators/waitlist.validator");

const router = express.Router();

// GET /api/waitlist - Get all waitlist users (admin only)
router.get(
  "/",
  authenticate,
  requireRole(["admin", "super_admin"]),
  waitlistController.getAllWaitlistUsers,
);

// GET /api/waitlist/stats - Get waitlist statistics (admin only)
router.get(
  "/stats",
  authenticate,
  requireRole(["admin", "super_admin"]),
  waitlistController.getWaitlistStats,
);

// POST /api/waitlist - Create a new waitlist user (public endpoint)
router.post(
  "/",
  validateCreateWaitlistUser,
  waitlistController.createWaitlistUser,
);

// POST /api/waitlist/verify-email - Verify waitlist user email (public endpoint)
router.post(
  "/verify-email",
  validateEmailVerification,
  waitlistController.verifyWaitlistEmail,
);

// POST /api/waitlist/resend-verification - Resend verification email (public endpoint)
router.post(
  "/resend-verification",
  validateResendVerification,
  waitlistController.resendWaitlistVerificationEmail,
);

// GET /api/waitlist/:id - Get a specific waitlist user by ID (admin only)
router.get(
  "/:id",
  authenticate,
  requireRole(["admin", "super_admin"]),
  validateWaitlistUserId,
  waitlistController.getWaitlistUserById,
);


// PATCH /api/waitlist/:id/approve - Approve a waitlist user (admin only)
router.patch(
  "/:id/approve",
  authenticate,
  requireRole(["admin", "super_admin"]),
  validateWaitlistUserId,
  waitlistController.approveWaitlistUser,
);

// PATCH /api/waitlist/:id/disapprove - Disapprove a waitlist user (admin only)
router.patch(
  "/:id/disapprove",
  authenticate,
  requireRole(["admin", "super_admin"]),
  validateWaitlistUserId,
  waitlistController.disapproveWaitlistUser,
);


// PATCH /api/waitlist/:id/status - Update waitlist user status (admin only)
router.patch(
  "/:id/status",
  authenticate,
  requireRole(["admin", "super_admin"]),
  validateUpdateWaitlistUserStatus,
  waitlistController.updateWaitlistUserStatus,
);

module.exports = router;