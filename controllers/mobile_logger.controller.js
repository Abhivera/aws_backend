const { PutItemCommand, ScanCommand } = require("@aws-sdk/client-dynamodb");

const dynamoDBConfig = require("../config/dynamodb.config");
const logger = require("../config/logger");
const mobileLogsModel = require("../models/mobile_logs.model");
const ApiError = require("../utils/ApiError");
const ApiResponse = require("../utils/ApiResponse");
const asyncHandler = require("../utils/asyncHandler");
const { extractCognitoIdFromToken, extractTokenFromRequest } = require("../utils/tokenExtractor");

/**
 * @desc    Create a new mobile log entry
 * @route   POST /api/v1/mobile-logs
 * @access  Public
 */
const createMobileLog = asyncHandler(async (req, res) => {
  try {
    // Accept any JSON data without schema validation
    const logData = req.body;

    // Extract Cognito ID from access token
    let cognitoId = null;
    try {
      const token = extractTokenFromRequest(req);
      if (token) {
        cognitoId = extractCognitoIdFromToken(token);
        if (cognitoId) {
          logger.info(`Extracted Cognito ID from token: ${cognitoId}`);
        } else {
          logger.warn('Could not extract Cognito ID from token');
        }
      } else {
        logger.warn('No access token found in request headers');
      }
    } catch (tokenError) {
      logger.error('Error extracting Cognito ID from token:', tokenError);
      // Continue without cognito_id - don't fail the request
    }

    // Check if DynamoDB is configured
    if (!dynamoDBConfig.isReady()) {
      throw new ApiError(500, "DynamoDB is not properly configured");
    }

    // Create log item with any JSON data
    const logItem = mobileLogsModel.createLogItem({
      sessionId: logData.session_id || logData.sessionId,
      deviceId: logData.device_id || logData.deviceId,
      userId: logData.user_id || logData.userId,
      cognitoId: cognitoId,
      logData: logData, // Store the entire request body as log data
      logType: 'mobile_log',
      platform: 'mobile',
      metadata: {
        originalData: logData,
        receivedAt: new Date().toISOString()
      }
    });

    // Marshal item for DynamoDB
    const marshalledItem = mobileLogsModel.marshalItem(logItem);

    // Debug: Log the item being sent to DynamoDB
    logger.info('Item being sent to DynamoDB:', {
      originalItem: logItem,
      marshalledItem: marshalledItem,
      hasCognitoId: 'cognitoId' in logItem,
      cognitoIdValue: logItem.cognitoId
    });

    // Put item to DynamoDB
    const putCommand = new PutItemCommand({
      TableName: mobileLogsModel.tableName,
      Item: marshalledItem,
    });

    await dynamoDBConfig.getClient().send(putCommand);

    logger.info(`Mobile log created successfully`, {
      logId: logItem.logId,
      cognitoId: cognitoId,
    });

    res.status(201).json(
      new ApiResponse(201, {
        logId: logItem.logId,
        timestamp: logItem.timestamp,
        message: "Mobile log created successfully",
        data: logData // Include the original data in response
      })
    );
  } catch (error) {
    logger.error("Error creating mobile log:", error);
    throw error;
  }
});

/**
 * @desc    Get mobile logs without filters
 * @route   GET /api/v1/mobile-logs
 * @access  Public
 */
const getMobileLogs = asyncHandler(async (req, res) => {
  try {
    const { 
      limit = 50
    } = req.query;

    if (!dynamoDBConfig.isReady()) {
      throw new ApiError(500, "DynamoDB is not properly configured");
    }

    // Scan all logs without any filters
    const scanParams = mobileLogsModel.getScanParams(
      {}, // No filters
      parseInt(limit)
    );

    const scanCommand = new ScanCommand(scanParams);
    const result = await dynamoDBConfig.getClient().send(scanCommand);

    const logs = mobileLogsModel.formatLogsForResponse(result.Items || []);

    res.status(200).json(
      new ApiResponse(200, {
        logs,
        count: logs.length
      })
    );
  } catch (error) {
    logger.error("Error fetching mobile logs:", error);
    throw error;
  }
});

module.exports = {
  createMobileLog,
  getMobileLogs,
};