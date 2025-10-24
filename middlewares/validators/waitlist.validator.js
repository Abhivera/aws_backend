const { body, param, validationResult } = require("express-validator");

const { User, WaitlistUser } = require("../../config/db.config");
const ApiError = require("../../utils/ApiError");

// Helper function to handle validation errors consistently
const handleValidationErrors = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    const errorMessages = errors.array().map((error) => error.msg);
    const errorDetails = errors.array().map((error) => ({
      field: error.path || error.param,
      message: error.msg,
      value: error.value,
    }));

    return next(
      new ApiError(400, errorMessages.join(", "), {
        validationErrors: errorDetails,
        field: "validation",
        code: "VALIDATION_ERROR",
      }),
    );
  }
  next();
};

// Custom validator to check if user already exists in User table and Waitlist Users table
const checkUserNotExists = async (email) => {
  // Check if user exists in users table
  const existingUser = await User.findOne({ where: { email } });
  if (existingUser) {
    throw new Error("You are already a registered user. Please log in instead of joining the waitlist.");
  }
  
  // Check if user exists in waitlist_users table
  const existingWaitlistUser = await WaitlistUser.findOne({ where: { email } });
  if (existingWaitlistUser) {
    throw new Error("You are already on the waitlist. Please wait for approval.");
  }
  
  return true;
};

// Validation for creating a waitlist user
const validateCreateWaitlistUser = [
  body("email")
    .isEmail()
    .withMessage("Please provide a valid email address")
    .normalizeEmail({
      gmail_remove_dots: false,
      gmail_remove_subaddress: false,
      outlookdotcom_remove_subaddress: false,
      yahoo_remove_subaddress: false,
      icloud_remove_subaddress: false,
    })
    .isLength({ max: 255 })
    .withMessage("Email must not exceed 255 characters")
    .custom(checkUserNotExists),
  
  body("fullName")
    .trim()
    .isLength({ min: 1, max: 200 })
    .withMessage("Full name is required and must not exceed 200 characters")
    .matches(/^[a-zA-Z\s\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]+$/)
    .withMessage("Full name can only contain letters and spaces"),
  
  body("phoneNumber")
    .optional()
    .isLength({ min: 8, max: 20 })
    .withMessage("Phone number must be between 8 and 20 characters")
    .matches(/^[+]?[1-9][\d]{0,15}$/)
    .withMessage("Please provide a valid phone number"),
  
  body("message")
    .optional()
    .isLength({ max: 1000 })
    .withMessage("Message must not exceed 1000 characters")
    .trim(),
  
  body("language")
    .optional()
    .isLength({ min: 2, max: 10 })
    .withMessage("Language code must be between 2 and 10 characters")
    .matches(/^[a-z]{2}(-[A-Z]{2})?$/)
    .withMessage("Language must be a valid language code (e.g., 'en', 'ar', 'fr', 'en-US')"),
  
  handleValidationErrors,
];

// Validation for waitlist user ID parameter
const validateWaitlistUserId = [
  param("id")
    .isInt({ min: 1 })
    .withMessage("Invalid waitlist user ID"),
  
  handleValidationErrors,
];

// Validation for email verification
const validateEmailVerification = [
  body("email")
    .isEmail()
    .withMessage("Please provide a valid email address")
    .normalizeEmail({
      gmail_remove_dots: false,
      gmail_remove_subaddress: false,
      outlookdotcom_remove_subaddress: false,
      yahoo_remove_subaddress: false,
      icloud_remove_subaddress: false,
    })
    .isLength({ max: 255 })
    .withMessage("Email must not exceed 255 characters"),
  
  body("otp")
    .isLength({ min: 6, max: 6 })
    .withMessage("OTP must be exactly 6 digits")
    .isNumeric()
    .withMessage("OTP must contain only numbers")
    .trim(),
  
  handleValidationErrors,
];

// Validation for resend verification email
const validateResendVerification = [
  body("email")
    .isEmail()
    .withMessage("Please provide a valid email address")
    .normalizeEmail({
      gmail_remove_dots: false,
      gmail_remove_subaddress: false,
      outlookdotcom_remove_subaddress: false,
      yahoo_remove_subaddress: false,
      icloud_remove_subaddress: false,
    })
    .isLength({ max: 255 })
    .withMessage("Email must not exceed 255 characters"),
  
  handleValidationErrors,
];

// Validation for updating waitlist user status
const validateUpdateWaitlistUserStatus = [
  param("id")
    .isInt({ min: 1 })
    .withMessage("Invalid waitlist user ID"),
  
  body("currentStatus")
    .isIn(['pending', 'approved', 'rejected', 'onboarded'])
    .withMessage("Current status must be one of: pending, approved, rejected, onboarded"),
  
  handleValidationErrors,
];

module.exports = {
  validateCreateWaitlistUser,
  validateWaitlistUserId,
  validateEmailVerification,
  validateResendVerification,
  validateUpdateWaitlistUserStatus,
};
