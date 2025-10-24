const express = require("express");

const userController = require("../controllers/user.controller");
const {
  authenticate,
  requireRole,
} = require("../middlewares/auth.middleware");
const {
  validateGetUserById,
  validateCreateUser,
  validateChangeUserLanguage,
  validateToggleUserAccess,
} = require("../middlewares/validators/user.validator");

const router = express.Router();

// GET /api/v1/users/me - Get current user's profile
router.get("/me", authenticate, userController.getCurrentUser);

// PUT /api/v1/users/me/language - Change current user's language preference
router.put(
  "/me/language",
  authenticate,
  validateChangeUserLanguage,
  userController.changeUserLanguage,
);

// PUT /api/v1/users/me/custom-view - Update current user's custom view settings
router.put("/me/custom-view", authenticate, userController.updateCustomView);

// GET /api/v1/users/all - Get all users (admin only)
router.get(
  "/all",
  authenticate,
  requireRole(["admin", "super_admin"]),
  userController.getAllUsers,
);


// GET /api/v1/users/:id - Get user by ID (admin only)
router.get(
  "/:id",
  authenticate,
  requireRole(["admin", "super_admin"]),
  validateGetUserById,
  userController.getUserById,
);

// POST /api/v1/users - Create a new user (admin only)
router.post(
  "/",
  authenticate,
  requireRole(["admin", "super_admin"]),
  validateCreateUser,
  userController.createUser,
);

// PUT /api/v1/users/:userId/active-inactive - Toggle user access (admin only)
router.put(
  "/:userId/active-inactive",
  authenticate,
  requireRole(["admin", "super_admin"]),
  validateToggleUserAccess,
  userController.toggleUserAccess,
);

module.exports = router;
