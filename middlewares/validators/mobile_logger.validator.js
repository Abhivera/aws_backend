const { body, query, validationResult } = require("express-validator");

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

// Validation for creating a mobile log entry
const validateCreateMobileLog = [
  body("level")
    .notEmpty()
    .withMessage("Log level is required")
    .isIn(["error", "warn", "info", "debug"])
    .withMessage("Log level must be one of: error, warn, info, debug"),

  body("message")
    .notEmpty()
    .withMessage("Log message is required")
    .isLength({ min: 1, max: 1000 })
    .withMessage("Log message must be between 1 and 1000 characters")
    .trim(),

  body("timestamp")
    .optional()
    .isISO8601()
    .withMessage("Timestamp must be a valid ISO 8601 date"),

  body("userId")
    .optional()
    .isInt({ min: 1 })
    .withMessage("User ID must be a positive integer"),

  body("deviceInfo")
    .optional()
    .isObject()
    .withMessage("Device info must be an object"),

  body("appVersion")
    .optional()
    .isLength({ min: 1, max: 50 })
    .withMessage("App version must be between 1 and 50 characters"),

  body("platform")
    .optional()
    .isIn(["ios", "android", "web"])
    .withMessage("Platform must be one of: ios, android, web"),

  body("metadata")
    .optional()
    .isObject()
    .withMessage("Metadata must be an object"),

  handleValidationErrors,
];

// Validation for getting mobile logs with filters
const validateGetMobileLogs = [
  query("level")
    .optional()
    .isIn(["error", "warn", "info", "debug"])
    .withMessage("Log level must be one of: error, warn, info, debug"),

  query("userId")
    .optional()
    .isInt({ min: 1 })
    .withMessage("User ID must be a positive integer"),

  query("platform")
    .optional()
    .isIn(["ios", "android", "web"])
    .withMessage("Platform must be one of: ios, android, web"),

  query("startDate")
    .optional()
    .isISO8601()
    .withMessage("Start date must be a valid ISO 8601 date"),

  query("endDate")
    .optional()
    .isISO8601()
    .withMessage("End date must be a valid ISO 8601 date"),

  query("page")
    .optional()
    .isInt({ min: 1 })
    .withMessage("Page must be a positive integer"),

  query("limit")
    .optional()
    .isInt({ min: 1, max: 100 })
    .withMessage("Limit must be between 1 and 100"),

  handleValidationErrors,
];

module.exports = {
  validateCreateMobileLog,
  validateGetMobileLogs,
  handleValidationErrors,
};
