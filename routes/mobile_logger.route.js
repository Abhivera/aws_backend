const express = require("express");

const {
  createMobileLog,
  getMobileLogs,
} = require("../controllers/mobile_logger.controller");
const {
  validateCreateMobileLog,
  validateGetMobileLogs,
} = require("../middlewares/validators/mobile_logger.validator");

const router = express.Router();

// POST /api/v1/mobile-logs - Create a new mobile log entry
router.post("/", validateCreateMobileLog, createMobileLog);

// GET /api/v1/mobile-logs - Get mobile logs with optional filters
router.get("/", validateGetMobileLogs, getMobileLogs);

module.exports = router;