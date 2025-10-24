class ApiResponse {
  constructor(statusCode, data, message) {
    this.statusCode = Number(statusCode) || 200;
    this.data = data;
    if (message) this.message = message;
  }

  static success(res, data, statusCode = 200) {
    const response = {
      success: true,
      ...data
    };
    return res.status(statusCode).json(response);
  }

  static created(res, data) {
    return this.success(res, data, 201);
  }

  static message(res, message, statusCode = 200) {
    return res.status(statusCode).json({ message });
  }

  static error(res, message, statusCode = 500, details = null) {
    const response = {
      success: false,
      error: message,
      statusCode: statusCode
    };
    
    if (details) {
      response.details = details;
    }
    
    return res.status(statusCode).json(response);
  }

  static badRequest(res, message, details = null) {
    return this.error(res, message, 400, details);
  }

  static unauthorized(res, message = "Unauthorized") {
    return this.error(res, message, 401);
  }

  static forbidden(res, message = "Forbidden") {
    return this.error(res, message, 403);
  }

  static notFound(res, message = "Not Found") {
    return this.error(res, message, 404);
  }

  static validationError(res, message, validationErrors = null) {
    return this.error(res, message, 422, validationErrors);
  }

  static internalError(res, message = "Internal Server Error", details = null) {
    return this.error(res, message, 500, details);
  }
}

module.exports = ApiResponse;