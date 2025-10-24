/**
 * DynamoDB Transport for Winston Logger
 * 
 * This transport logs error and warn level messages to DynamoDB table 'request_error_logs'.
 * It filters logs to only include HTTP request logs and application errors.
 */

const { PutItemCommand } = require("@aws-sdk/client-dynamodb");
const Transport = require("winston-transport");

const dynamoDBConfig = require("../config/dynamodb.config");
const requestErrorLogsModel = require("../models/request_logs.model");

class DynamoDBTransport extends Transport {
  constructor(options = {}) {
    super(options);
    
    this.name = "dynamodb";
    this.level = options.level || "warn";
    this.silent = options.silent || false;
    this.tableName = options.tableName || process.env.DYNAMODB_LOGS_TABLE || "request_error_logs";
    
    // Initialize DynamoDB client
    this.dynamoDB = dynamoDBConfig;
    
    // Batch processing for better performance
    this.batchSize = options.batchSize || 10;
    this.batchTimeout = options.batchTimeout || 5000; // 5 seconds
    this.batch = [];
    this.batchTimer = null;
  }

  /**
   * Check if this transport should handle the log entry
   */
  shouldLog(info) {
    // Only log error and warn levels
    if (!['error', 'warn'].includes(info.level)) {
      return false;
    }

    // Prioritize HTTP request logs - they contain the most complete information
    if (info.message && info.message.includes("HTTP request completed")) {
      return true;
    }

    // Log validation errors and API errors with request context
    if (info.level === 'error' && 
        (info.message.includes("ERR") || 
         info.message.includes("validation") ||
         info.message.includes("VALIDATION_ERROR") ||
         info.validationErrors ||
         info.fieldErrors ||
         info.errorCode === "VALIDATION_ERROR")) {
      return true;
    }

    // Only log standalone application errors (not part of HTTP request flow)
    // Skip if this looks like it's part of an HTTP request context
    if (info.level === 'error' && !info.message.includes("HTTP request completed")) {
      // Check if this error is likely part of an HTTP request (has request context)
      const hasRequestContext = info.method || info.url || info.statusCode || info.ipAddress;
      
      // If it has request context, it's likely part of an HTTP request flow
      // and will be logged by the HTTP request logger, so skip this one
      if (hasRequestContext) {
        return false;
      }
      
      // Log standalone application errors (not part of HTTP requests)
      return true;
    }

    return false;
  }

  /**
   * Extract request information from log data
   */
  extractRequestInfo(info) {
    const requestInfo = {
      level: info.level,
      message: info.message,
      timestamp: info.timestamp || new Date().toISOString(),
      meta: {},
    };

    // Extract from HTTP request log data
    if (info.method) requestInfo.method = info.method;
    if (info.url) requestInfo.url = info.url;
    if (info.statusCode) requestInfo.statusCode = info.statusCode;
    if (info.responseTime) requestInfo.responseTime = info.responseTime;
    if (info.userAgent) requestInfo.userAgent = info.userAgent;
    if (info.ipAddress) requestInfo.ipAddress = info.ipAddress;
    if (info.userId) requestInfo.userId = info.userId;
    if (info.cognitoId) requestInfo.cognitoId = info.cognitoId;

    // Extract error information
    if (info.error) requestInfo.error = info.error;
    if (info.stack) requestInfo.stack = info.stack;

    // Extract validation error information
    if (info.validationErrors) requestInfo.validationErrors = info.validationErrors;
    if (info.fieldErrors) requestInfo.fieldErrors = info.fieldErrors;
    if (info.errorCode) requestInfo.errorCode = info.errorCode;
    if (info.errorField) requestInfo.errorField = info.errorField;

    // Extract additional metadata
    if (info.request) requestInfo.meta.request = info.request;
    if (info.response) requestInfo.meta.response = info.response;
    if (info.upload) requestInfo.meta.upload = info.upload;
    if (info.application_errors) requestInfo.meta.application_errors = info.application_errors;

    // Add any other metadata
    Object.keys(info).forEach(key => {
      if (!['level', 'message', 'timestamp', 'method', 'url', 'statusCode', 
            'responseTime', 'userAgent', 'ipAddress', 'userId', 'cognitoId', 
            'error', 'stack', 'validationErrors', 'fieldErrors', 'errorCode', 
            'errorField', 'request', 'response', 'upload'].includes(key)) {
        requestInfo.meta[key] = info[key];
      }
    });

    return requestInfo;
  }

  /**
   * Process a single log entry
   */
  async processLog(info) {
    try {
      if (!this.dynamoDB.isReady()) {
        // Using warn is allowed by ESLint
        console.warn("DynamoDB not ready, skipping log entry");
        return;
      }

      const requestInfo = this.extractRequestInfo(info);
      const logItem = requestErrorLogsModel.createLogItem(requestInfo);
      const marshalledItem = requestErrorLogsModel.marshalItem(logItem);

      const command = new PutItemCommand({
        TableName: this.tableName,
        Item: marshalledItem,
      });

      await this.dynamoDB.getClient().send(command);
      
      // Intentionally no console.log to respect ESLint rule
    } catch (error) {
      console.error("Failed to log to DynamoDB:", error.message);
      console.error("DynamoDB error details:", error);
    }
  }

  /**
   * Add log to batch
   */
  addToBatch(info) {
    this.batch.push(info);

    // Process batch if it reaches the batch size
    if (this.batch.length >= this.batchSize) {
      this.processBatch();
    } else if (!this.batchTimer) {
      // Set timer to process batch after timeout
      this.batchTimer = setTimeout(() => {
        this.processBatch();
      }, this.batchTimeout);
    }
  }

  /**
   * Process the current batch
   */
  async processBatch() {
    if (this.batch.length === 0) return;

    const currentBatch = [...this.batch];
    this.batch = [];
    
    if (this.batchTimer) {
      clearTimeout(this.batchTimer);
      this.batchTimer = null;
    }

    // Process all logs in the batch
    const promises = currentBatch.map(info => this.processLog(info));
    await Promise.allSettled(promises);
  }

  /**
   * Winston transport log method
   */
  log(info, callback) {
    if (this.silent) {
      return callback();
    }

    if (!this.shouldLog(info)) {
      return callback();
    }

    // Add to batch for processing
    this.addToBatch(info);
    
    // Call callback immediately for Winston
    if (callback) {
      callback();
    }
  }

  /**
   * Close the transport and process any remaining logs
   */
  async close() {
    if (this.batchTimer) {
      clearTimeout(this.batchTimer);
      this.batchTimer = null;
    }

    // Process any remaining logs in the batch
    await this.processBatch();
  }

  /**
   * Test DynamoDB connection
   */
  async testConnection() {
    try {
      if (!this.dynamoDB.isReady()) {
        return { success: false, error: "DynamoDB not configured" };
      }

      const testInfo = {
        level: "warn",
        message: "DynamoDB transport test",
        timestamp: new Date().toISOString(),
        method: "TEST",
        url: "/test",
        statusCode: 200,
      };

      await this.processLog(testInfo);
      return { success: true };
    } catch (error) {
      return { success: false, error: error.message };
    }
  }
}

module.exports = DynamoDBTransport;
