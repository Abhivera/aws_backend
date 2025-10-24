/**
 * Mobile Logs Model for DynamoDB
 *
 * This model defines the structure and operations for mobile logs stored in DynamoDB.
 * Accepts any JSON data structure without validation or predefined schema.
 *
 * Primary Key:
 * - PK (Partition Key): SESSION#{date} - Groups logs by date
 * - SK (Sort Key): MOBILE#{sessionId} - Ensures unique ordering per session
 *
 * Core Attributes:
 * - logId: Unique identifier for the log entry
 * - logData: The complete JSON data sent by client (any structure)
 * - logType: Type of log (default: mobile_log)
 * - timestamp: ISO timestamp when log was created
 * - platform: Mobile platform (default: mobile)
 * - metadata: Additional metadata including original data
 *
 * Optional Attributes (only included if provided):
 * - sessionId: Mobile session identifier
 * - deviceId: ID of the mobile device
 * - userId: User ID if available
 * - cognitoId: Cognito sub (user ID) extracted from access token
 */

const { marshall, unmarshall } = require("@aws-sdk/util-dynamodb");

class MobileLogsModel {
  constructor() {
    this.tableName = process.env.DYNAMODB_MOBILE_LOGS_TABLE || "mobile_logs";
  }

  /**
   * Generate a unique log ID
   */
  generateLogId() {
    return `log_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * Generate partition key for session log
   */
  getSessionPartitionKey(timestamp) {
    const date = new Date(timestamp);
    const dateStr = date.toISOString().split('T')[0]; // YYYY-MM-DD format
    return `SESSION#${dateStr}`;
  }

  /**
   * Generate sort key for session log
   */
  getSessionSortKey(sessionId) {
    return `MOBILE#${sessionId}`;
  }

  /**
   * Create a mobile log item with any JSON data
   */
  createLogItem({
    sessionId = null,
    deviceId = null,
    userId = null,
    cognitoId = null,
    logData,
    logType = "mobile_log",
    platform = "mobile",
    metadata = {},
  }) {
    const logId = this.generateLogId();
    const timestamp = new Date().toISOString();

    // Generate sessionId if not provided
    const finalSessionId = sessionId || `session_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

    const item = {
      PK: this.getSessionPartitionKey(timestamp),
      SK: this.getSessionSortKey(finalSessionId),
      logId,
      logData: logData, // Store the complete JSON data as-is
      logType,
      timestamp,
      platform,
      metadata: {
        ...metadata,
        originalData: logData,
        receivedAt: timestamp
      },
      createdAt: timestamp,
      updatedAt: timestamp,
    };

    // Only include optional fields if they are provided
    if (sessionId !== null && sessionId !== undefined) {
      item.sessionId = sessionId;
    }

    if (deviceId !== null && deviceId !== undefined) {
      item.deviceId = deviceId;
    }

    if (userId !== null && userId !== undefined) {
      item.userId = userId;
    }

    if (cognitoId !== null && cognitoId !== undefined) {
      item.cognitoId = cognitoId;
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
   * No validation needed - accepts any JSON data
   */
  validateLogData(_data) {
    // No validation - accept any JSON structure
    return {
      isValid: true,
      errors: [],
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

    if (filters.sessionId) {
      filterExpressions.push("sessionId = :sessionId");
      expressionAttributeValues[":sessionId"] = { S: filters.sessionId };
    }

    if (filters.deviceId) {
      filterExpressions.push("deviceId = :deviceId");
      expressionAttributeValues[":deviceId"] = { S: filters.deviceId };
    }

    if (filters.userId) {
      filterExpressions.push("userId = :userId");
      expressionAttributeValues[":userId"] = { S: filters.userId };
    }

    if (filters.cognitoId) {
      filterExpressions.push("cognitoId = :cognitoId");
      expressionAttributeValues[":cognitoId"] = { S: filters.cognitoId };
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
   * Format log for API response
   */
  formatLogForResponse(item) {
    const log = this.unmarshalItem(item);
    const response = {
      logId: log.logId,
      logData: log.logData, // The complete JSON data sent by client
      logType: log.logType,
      timestamp: log.timestamp,
      platform: log.platform,
      metadata: log.metadata,
      createdAt: log.createdAt,
      updatedAt: log.updatedAt,
    };

    // Only include optional fields if they exist
    if (log.sessionId) response.sessionId = log.sessionId;
    if (log.deviceId) response.deviceId = log.deviceId;
    if (log.userId) response.userId = log.userId;
    if (log.cognitoId) response.cognitoId = log.cognitoId;

    return response;
  }

  /**
   * Format multiple logs for API response
   */
  formatLogsForResponse(items) {
    return items.map(item => this.formatLogForResponse(item));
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
        ":startDate": { S: `SESSION#${startDateStr}` },
        ":endDate": { S: `SESSION#${endDateStr}` },
      },
      ScanIndexForward: false,
      Limit: limit,
      ...(lastEvaluatedKey && { ExclusiveStartKey: lastEvaluatedKey }),
    };
  }
}

module.exports = new MobileLogsModel();