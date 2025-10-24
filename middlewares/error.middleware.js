const logger = require("../config/logger");

module.exports = function errorHandler(err, req, res, _next) {
  const requestId = req.requestId || "unknown";
  const status = err.status || err.statusCode || 500;
  const isProd = process.env.NODE_ENV === "production";

  // Enhanced error logging with more context
  logger.error(
    `[ERR ${requestId}] ${req.method} ${req.originalUrl} status=${status} msg=${err.message}`,
    {
      requestId,
      method: req.method,
      url: req.originalUrl,
      status,
      error: err.message,
      stack: !isProd ? err.stack : undefined,
      validationErrors: err.details?.validationErrors,
      fieldErrors: err.details?.fieldErrors,
      errorCode: err.details?.code,
      errorField: err.details?.field,
      ipAddress: req.ip,
      userAgent: req.get("User-Agent"),
      body: req.body,
      query: req.query,
      params: req.params,
    },
  );

  // Include stack only in non-production
  if (!isProd && err.stack) {
    logger.debug(err.stack);
  }

  const response = {
    success: false,
    statusCode: status,
    message: isProd ? "Internal Server Error" : err.message,
    requestId,
  };
  if (!isProd && err.details) response.details = err.details;

  res.status(status).json(response);
};
