/**
 * Conditional Logger
 * 
 * This utility provides conditional logging to avoid duplicate logs.
 * It checks if we're in an HTTP request context and adjusts logging accordingly.
 */

const logger = require('../config/logger');

class ConditionalLogger {
  /**
   * Log error only if not in HTTP request context
   */
  static error(message, error, meta = {}) {
    // Check if we're in an HTTP request context
    const isHttpRequest = meta.method || meta.url || meta.statusCode || meta.ipAddress;
    
    if (isHttpRequest && process.env.DISABLE_APPLICATION_ERROR_LOGGING === 'true') {
      // Don't log individual errors for HTTP requests - they'll be logged by request logger
      logger.warn(`[SKIPPED] ${message} - will be included in HTTP request log`);
      return;
    }
    
    // Log the error normally
    logger.error(message, error, meta);
  }
  
  /**
   * Log warning only if not in HTTP request context
   */
  static warn(message, meta = {}) {
    // Check if we're in an HTTP request context
    const isHttpRequest = meta.method || meta.url || meta.statusCode || meta.ipAddress;
    
    if (isHttpRequest && process.env.DISABLE_APPLICATION_ERROR_LOGGING === 'true') {
      // Don't log individual warnings for HTTP requests - they'll be logged by request logger
      logger.warn(`[SKIPPED] ${message} - will be included in HTTP request log`);
      return;
    }
    
    // Log the warning normally
    logger.warn(message, meta);
  }
  
  /**
   * Always log info and debug
   */
  static info(message, meta = {}) {
    logger.info(message, meta);
  }
  
  static debug(message, meta = {}) {
    logger.debug(message, meta);
  }
}

module.exports = ConditionalLogger;
