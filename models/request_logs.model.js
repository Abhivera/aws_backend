/**
 * Request Error Logs Model for DynamoDB
 *
 * This model defines the structure and operations for request error logs stored in DynamoDB.
 * Stores error and warn level logs from HTTP requests and application errors.
 *
 * Primary Key:
 * - PK (Partition Key): ERROR#{date} - Groups logs by date
 * - SK (Sort Key): REQUEST#{timestamp}#{logId} - Ensures unique ordering per request
 *
 * Core Attributes:
 * - logId: Unique identifier for the log entry
 * - level: Log level (error, warn)
 * - message: Log message
 * - timestamp: ISO timestamp when log was created
 * - requestId: Unique request identifier
 * - method: HTTP method
 * - url: Request URL
 * - statusCode: HTTP status code
 * - responseTime: Response time in milliseconds
 * - userAgent: User agent string
 * - ipAddress: Client IP address
 * - userId: User ID if available
 * - cognitoId: Cognito sub (user ID) if available
 * - error: Error details if available
 * - stack: Error stack trace if available
 * - meta: Additional metadata
 */

const { marshall, unmarshall } = require("@aws-sdk/util-dynamodb");

class RequestErrorLogsModel {
  constructor() {
    this.tableName = process.env.DYNAMODB_LOGS_TABLE || "request_logs";
  }

  /**
   * Generate a unique log ID
   */
  generateLogId() {
    return `log_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * Generate partition key for error log
   */
  getErrorPartitionKey(timestamp) {
    const date = new Date(timestamp);
    const dateStr = date.toISOString().split('T')[0]; // YYYY-MM-DD format
    return `ERROR#${dateStr}`;
  }

  /**
   * Generate sort key for error log
   */
  getErrorSortKey(timestamp, logId) {
    return `REQUEST#${timestamp}#${logId}`;
  }

  /**
   * Create a request error log item
   */
  createLogItem({
    level,
    message,
    requestId = null,
    method = null,
    url = null,
    statusCode = null,
    responseTime = null,
    userAgent = null,
    ipAddress = null,
    userId = null,
    cognitoId = null,
    error = null,
    stack = null,
    meta = {},
    timestamp = null,
  }) {
    const logId = this.generateLogId();
    const logTimestamp = timestamp || new Date().toISOString();
    const requestIdFinal = requestId || `req_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

    const item = {
      PK: this.getErrorPartitionKey(logTimestamp),
      SK: this.getErrorSortKey(logTimestamp, logId),
      logId,
      level,
      message,
      timestamp: logTimestamp,
      requestId: requestIdFinal,
      createdAt: logTimestamp,
      updatedAt: logTimestamp,
    };

    // Add optional fields only if they are provided
    if (method !== null && method !== undefined) {
      item.method = method;
    }

    if (url !== null && url !== undefined) {
      item.url = url;
    }

    if (statusCode !== null && statusCode !== undefined) {
      item.statusCode = statusCode;
    }

    if (responseTime !== null && responseTime !== undefined) {
      item.responseTime = responseTime;
    }

    if (userAgent !== null && userAgent !== undefined) {
      item.userAgent = userAgent;
    }

    if (ipAddress !== null && ipAddress !== undefined) {
      item.ipAddress = ipAddress;
    }

    if (userId !== null && userId !== undefined) {
      item.userId = userId;
    }

    if (cognitoId !== null && cognitoId !== undefined) {
      item.cognitoId = cognitoId;
    }

    if (error !== null && error !== undefined) {
      item.error = error;
    }

    if (stack !== null && stack !== undefined) {
      item.stack = stack;
    }

    if (Object.keys(meta).length > 0) {
      item.meta = meta;
    }

    return item;
  }

  /**
   * Marshal item for DynamoDB
   */
  marshalItem(item) {
    return marshall(item, {
      removeUndefinedValues: true,
      convertEmptyValues: true,
    });
  }

  /**
   * Unmarshal item from DynamoDB
   */
  unmarshalItem(item) {
    return unmarshall(item);
  }

  /**
   * Unmarshal multiple items from DynamoDB
   */
  unmarshalItems(items) {
    return items.map(item => this.unmarshalItem(item));
  }

  /**
   * Validate log data
   */
  validateLogData(data) {
    const errors = [];

    if (!data.level || !['error', 'warn'].includes(data.level)) {
      errors.push('Level must be either "error" or "warn"');
    }

    if (!data.message || typeof data.message !== 'string') {
      errors.push('Message is required and must be a string');
    }

    return {
      isValid: errors.length === 0,
      errors,
    };
  }

  /**
   * Get scan parameters for searching logs
   */
  getScanParams(filters = {}, limit = 50) {
    const params = {
      TableName: this.tableName,
      Limit: limit,
    };

    // Add filter expressions based on provided filters
    const filterExpressions = [];
    const expressionAttributeValues = {};

    if (filters.level) {
      filterExpressions.push("level = :level");
      expressionAttributeValues[":level"] = { S: filters.level };
    }

    if (filters.userId) {
      filterExpressions.push("userId = :userId");
      expressionAttributeValues[":userId"] = { S: filters.userId };
    }

    if (filters.cognitoId) {
      filterExpressions.push("cognitoId = :cognitoId");
      expressionAttributeValues[":cognitoId"] = { S: filters.cognitoId };
    }

    if (filters.method) {
      filterExpressions.push("method = :method");
      expressionAttributeValues[":method"] = { S: filters.method };
    }

    if (filters.statusCode) {
      filterExpressions.push("statusCode = :statusCode");
      expressionAttributeValues[":statusCode"] = { N: filters.statusCode.toString() };
    }

    if (filters.startDate && filters.endDate) {
      filterExpressions.push("timestamp BETWEEN :startDate AND :endDate");
      expressionAttributeValues[":startDate"] = { S: filters.startDate };
      expressionAttributeValues[":endDate"] = { S: filters.endDate };
    }

    if (filterExpressions.length > 0) {
      params.FilterExpression = filterExpressions.join(" AND ");
      params.ExpressionAttributeValues = expressionAttributeValues;
    }

    return params;
  }

  /**
   * Get query parameters for retrieving logs by date range
   */
  getDateRangeLogsQueryParams(startDate, endDate, limit = 50, lastEvaluatedKey = null) {
    const startDateStr = new Date(startDate).toISOString().split('T')[0];
    const endDateStr = new Date(endDate).toISOString().split('T')[0];
    
    return {
      TableName: this.tableName,
      KeyConditionExpression: "PK BETWEEN :startDate AND :endDate",
      ExpressionAttributeValues: {
        ":startDate": { S: `ERROR#${startDateStr}` },
        ":endDate": { S: `ERROR#${endDateStr}` },
      },
      ScanIndexForward: false,
      Limit: limit,
      ...(lastEvaluatedKey && { ExclusiveStartKey: lastEvaluatedKey }),
    };
  }

  /**
   * Format log for API response
   */
  formatLogForResponse(item) {
    const log = this.unmarshalItem(item);
    const response = {
      logId: log.logId,
      level: log.level,
      message: log.message,
      timestamp: log.timestamp,
      requestId: log.requestId,
      createdAt: log.createdAt,
      updatedAt: log.updatedAt,
    };

    // Only include optional fields if they exist
    if (log.method) response.method = log.method;
    if (log.url) response.url = log.url;
    if (log.statusCode) response.statusCode = log.statusCode;
    if (log.responseTime) response.responseTime = log.responseTime;
    if (log.userAgent) response.userAgent = log.userAgent;
    if (log.ipAddress) response.ipAddress = log.ipAddress;
    if (log.userId) response.userId = log.userId;
    if (log.cognitoId) response.cognitoId = log.cognitoId;
    if (log.error) response.error = log.error;
    if (log.stack) response.stack = log.stack;
    if (log.meta) response.meta = log.meta;

    return response;
  }

  /**
   * Format multiple logs for API response
   */
  formatLogsForResponse(items) {
    return items.map(item => this.formatLogForResponse(item));
  }
}

module.exports = new RequestErrorLogsModel();
