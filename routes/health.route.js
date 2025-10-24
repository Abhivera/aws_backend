const express = require("express");

const { sequelize } = require("../config/db.config");
const ApiError = require("../utils/ApiError");
const ApiResponse = require("../utils/ApiResponse");
const asyncHandler = require("../utils/asyncHandler");

const router = express.Router();

router.get("/", asyncHandler(async (req, res) => {
  try {
    // Simple database check
    await sequelize.query("SELECT 1");

    return ApiResponse.success(res, {
      status: "OK",
      database: "Connected",
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    throw new ApiError(500, "Database connection failed", {
      database: "Disconnected",
      error: error.message,
    });
  }
}));

module.exports = router;
