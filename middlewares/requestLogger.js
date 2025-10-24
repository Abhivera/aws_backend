const logger = require("../config/logger");

function summarizeFiles(req) {
  const oneMB = 1024 * 1024;
  let files = [];

  // Support popular upload middlewares like multer
  if (req.file) {
    files.push(req.file);
  }
  if (Array.isArray(req.files)) {
    files = files.concat(req.files);
  } else if (req.files && typeof req.files === "object") {
    for (const key of Object.keys(req.files)) {
      const entry = req.files[key];
      if (Array.isArray(entry)) files = files.concat(entry);
      else if (entry) files.push(entry);
    }
  }

  if (files.length === 0) {
    const contentLength = Number(req.headers && req.headers["content-length"]);
    if (!Number.isNaN(contentLength) && contentLength > oneMB) {
      return {
        payload_bytes: contentLength,
        payload_mb: Number((contentLength / oneMB).toFixed(2)),
      };
    }
    return null;
  }

  const totalBytes = files.reduce((sum, f) => sum + (Number(f.size) || 0), 0);
  if (totalBytes <= oneMB) return null;

  const details = files.map((f) => {
    const base = {
      fieldname: f.fieldname || null,
      originalname: f.originalname || null,
      mimetype: f.mimetype || null,
      size: Number(f.size) || 0,
    };

    // Optionally estimate rows for small text/CSV buffers to avoid heavy processing
    try {
      if (
        f.buffer &&
        typeof f.buffer === "object" &&
        (f.mimetype || "").includes("csv")
      ) {
        const content = f.buffer.toString("utf8");
        const rows = content.split(/\r?\n/).filter(Boolean).length;
        return { ...base, rows };
      }
    } catch {
      // Ignore parsing errors
    }

    return base;
  });

  return {
    total_bytes: totalBytes,
    total_mb: Number((totalBytes / oneMB).toFixed(2)),
    file_count: files.length,
    files: details,
  };
}

function parseResponseBody(responseData) {
  try {
    // Try to parse as JSON first
    const parsed = JSON.parse(responseData);
    return parsed;
  } catch {
    // If not JSON, check if it's a large response
    if (responseData.length > 10000) {
      return {
        type: "large_response",
        size_bytes: responseData.length,
        preview: responseData.substring(0, 200) + "...",
      };
    }
    return responseData;
  }
}

module.exports = function requestLogger(req, res, next) {
  // Exclude noisy requests (preflight and docs/static assets)
  const excludedPathPatterns = [
    /^\/api-docs/,
    /^\/swagger-ui/,
    /^\/favicon\.ico$/,
    /^\/swagger-resources/,
    /^\/v3\/api-docs/,
  ];
  const isExcluded =
    req.method === "OPTIONS" ||
    excludedPathPatterns.some((re) => re.test(req.originalUrl || req.url));
  if (isExcluded) {
    return next();
  }
  const startTimeMs = Date.now();

  // Extract user_id, cognito_id and ip_address
  const userId =
    (req.body && req.body.user_id) ||
    (req.user && req.user.id) || // if you have auth middleware
    null;

  let cognitoId = null;
  
  // Try to get cognito_id from authenticated user first
  if (req.user && req.user.cognitoSub) {
    cognitoId = req.user.cognitoSub;
  } else {
    // If user is not authenticated, try to extract cognito_id from token directly
    const token = req.headers.authorization?.replace("Bearer ", "");
    if (token) {
      try {
        // Decode JWT token without verification to extract sub
        const base64Url = token.split('.')[1];
        const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
        const jsonPayload = Buffer.from(base64, 'base64').toString('utf8');
        const payload = JSON.parse(jsonPayload);
        cognitoId = payload.sub || payload.username;
      } catch (error) {
        // Token parsing failed, cognitoId remains null
        console.warn('Failed to parse token for cognito_id:', error.message);
      }
    }
  }

  const ipAddress =
    req.ip ||
    req.connection.remoteAddress ||
    req.socket.remoteAddress ||
    (req.connection.socket && req.connection.socket.remoteAddress) ||
    null;

  // Set context for this request
  const contextData = {};
  if (userId) contextData.user_id = userId;
  if (cognitoId) contextData.cognito_id = cognitoId;
  if (ipAddress) contextData.ip_address = ipAddress;

  // Set the context in the logger
  logger.setContext(contextData);
  
  // Track application errors that occur during request processing
  let applicationErrors = [];

  // Override the logger methods to capture application errors for this request
  const originalError = logger.error;
  const originalWarn = logger.warn;
  
  logger.error = function(message, error, meta) {
    // Capture application errors for this request
    applicationErrors.push({
      level: 'error',
      message: message,
      error: error,
      meta: meta,
      timestamp: new Date().toISOString()
    });
    
    // Call the original error method
    return originalError.call(this, message, error, meta);
  };
  
  logger.warn = function(message, meta) {
    // Only capture warn messages that are not HTTP request logs
    if (!message.includes("HTTP request completed")) {
      applicationErrors.push({
        level: 'warn',
        message: message,
        meta: meta,
        timestamp: new Date().toISOString()
      });
    }
    
    // Call the original warn method
    return originalWarn.call(this, message, meta);
  };

  // Track response payload size and capture response body
  const originalWrite = res.write;
  const originalEnd = res.end;
  let responseBytes = 0;
  const responseChunks = [];
  
  

  res.write = function (chunk, encoding, callback) {
    try {
      if (chunk) {
        const buffer = Buffer.isBuffer(chunk)
          ? chunk
          : Buffer.from(String(chunk), encoding);
        responseBytes += buffer.length;
        responseChunks.push(buffer);
      }
    } catch {
      // Ignore parsing errors
    }
    return originalWrite.call(this, chunk, encoding, callback);
  };

  res.end = function (chunk, encoding, callback) {
    try {
      if (chunk) {
        const buffer = Buffer.isBuffer(chunk)
          ? chunk
          : Buffer.from(String(chunk), encoding);
        responseBytes += buffer.length;
        responseChunks.push(buffer);
      }
    } catch {
      // Ignore parsing errors
    }
    return originalEnd.call(this, chunk, encoding, callback);
  };

  // Handle both successful and error responses
  const logRequest = () => {
    const durationMs = Date.now() - startTimeMs;

    const uploadInfo = summarizeFiles(req);

    // Combine response chunks to get full response body
    let responseBody = null;
    try {
      if (responseChunks.length > 0) {
        const fullResponse = Buffer.concat(responseChunks).toString("utf8");
        responseBody = parseResponseBody(fullResponse);
      }
    } catch {
      responseBody = {
        error: "Failed to parse response body",
        size_bytes: responseBytes,
      };
    }

    const logData = {
      method: req.method,
      url: req.originalUrl,
      status: res.statusCode,
      statusCode: res.statusCode,
      duration_ms: durationMs,
      response_size_bytes: responseBytes,
      // Only include essential request data
      request: {
        body: req.body,
        params: req.params,
        query: req.query,
        user_agent: req.get("User-Agent"),
      },
      // Only include response body for errors
      response:
        res.statusCode >= 400
          ? {
              body: responseBody,
            }
          : undefined,
    };

    if (uploadInfo) {
      logData.upload = uploadInfo;
    }

    // Add error details if available
    if (res.locals && res.locals.error) {
      logData.response.error = res.locals.error;
    }
    
    // Add captured application errors
    if (applicationErrors.length > 0) {
      logData.application_errors = applicationErrors;
    }

    const level =
      res.statusCode >= 500 ? "error" : res.statusCode >= 400 ? "warn" : "info";

    logger[level]("HTTP request completed", logData);
    
    // Restore original logger methods
    logger.error = originalError;
    logger.warn = originalWarn;

    logger.clearContext();
  };

  // Log on finish event only to avoid duplicates
  res.on("finish", logRequest);

  // Add timeout to ensure logging happens even if response doesn't complete
  const timeout = setTimeout(() => {
    if (!res.headersSent) {
      logger.warn("Request timeout - logging incomplete request", {
        method: req.method,
        url: req.originalUrl,
        duration_ms: Date.now() - startTimeMs,
        ipAddress: req.ip,
        userAgent: req.get("User-Agent"),
      });
    }
  }, 30000); // 30 second timeout

  // Clear timeout when response completes
  res.on("finish", () => clearTimeout(timeout));
  res.on("close", () => clearTimeout(timeout));

  next();
};