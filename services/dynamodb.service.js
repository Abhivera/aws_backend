/**
 * DynamoDB Service
 *
 * This service handles DynamoDB operations for chat messages and sessions.
 * It provides methods to save, retrieve, and manage chat data.
 */

const { DynamoDBClient } = require("@aws-sdk/client-dynamodb");
const {
  DynamoDBDocumentClient,
  PutCommand,
  QueryCommand,
  DeleteCommand,
  ScanCommand,
} = require("@aws-sdk/lib-dynamodb");

const logger = require("../config/logger");

class DynamoDBService {
  constructor() {
    // Initialize DynamoDB client with session token support
    const credentials = {
      accessKeyId: process.env.AWS_ACCESS_KEY_ID,
      secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
    };

    // Add session token if provided (for temporary credentials)
    if (process.env.AWS_SESSION_TOKEN) {
      credentials.sessionToken = process.env.AWS_SESSION_TOKEN;
    }

    this.client = new DynamoDBClient({
      region: process.env.AWS_REGION || "ap-south-1",
      credentials,
    });

    this.docClient = DynamoDBDocumentClient.from(this.client);
    this.tableName = process.env.DYNAMODB_CHAT_TABLE || "chat-messages";
  }

  /**
   * Save a chat message to DynamoDB
   */
  async saveMessage(messageData) {
    try {
      // Normalize incoming payload from callers
      const messageId =
        messageData.messageId || `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
      const timestamp = messageData.timestamp || new Date().toISOString();
      const normalizedItem = {
        messageId,
        userId: messageData.userId,
        sessionId: messageData.sessionId,
        // Support both { message } and { content }
        message: messageData.message ?? messageData.content,
        // Support both { role } and { messageType }
        role:
          messageData.role ?? (messageData.messageType === "assistant" ? "assistant" : "user"),
        timestamp,
        metadata: messageData.metadata || {},
      };

      const params = {
        TableName: this.tableName,
        Item: normalizedItem,
      };

      await this.docClient.send(new PutCommand(params));
      logger.info("Message saved to DynamoDB:", { messageId });
      return normalizedItem;
    } catch (error) {
      logger.error("Error saving message to DynamoDB:", error);
      throw error;
    }
  }

  /**
   * Get chat messages for a specific session
   */
  async getSessionMessages(userId, sessionId, limit = 50) {
    try {
      // Query by partition key (userId) and filter by sessionId, then sort by timestamp desc
      const params = {
        TableName: this.tableName,
        KeyConditionExpression: "userId = :userId",
        FilterExpression: "sessionId = :sessionId",
        ExpressionAttributeValues: {
          ":userId": userId,
          ":sessionId": sessionId,
        },
      };

      const result = await this.docClient.send(new QueryCommand(params));
      const items = result.Items || [];
      items.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
      return items.slice(0, limit);
    } catch (error) {
      logger.error("Error getting session messages from DynamoDB:", error);
      throw error;
    }
  }

  /**
   * Get all chat sessions for a user
   */
  async getUserChatSessions(userId, limit = 20) {
    try {
      const params = {
        TableName: this.tableName,
        FilterExpression: "userId = :userId",
        ExpressionAttributeValues: {
          ":userId": userId,
        },
        ProjectionExpression: "sessionId, timestamp, message",
        Limit: limit,
      };

      const result = await this.docClient.send(new ScanCommand(params));

      // Group by sessionId and get the latest message for each session
      const sessions = {};
      result.Items.forEach((item) => {
        if (
          !sessions[item.sessionId] ||
          new Date(item.timestamp) >
            new Date(sessions[item.sessionId].timestamp)
        ) {
          sessions[item.sessionId] = {
            sessionId: item.sessionId,
            lastMessage: item.message,
            timestamp: item.timestamp,
          };
        }
      });

      return Object.values(sessions).sort(
        (a, b) => new Date(b.timestamp) - new Date(a.timestamp),
      );
    } catch (error) {
      logger.error("Error getting user chat sessions from DynamoDB:", error);
      throw error;
    }
  }

  /**
   * Search chat messages
   */
  async searchChatMessages(userId, searchTerm, limit = 20) {
    try {
      const params = {
        TableName: this.tableName,
        FilterExpression: "userId = :userId AND contains(message, :searchTerm)",
        ExpressionAttributeValues: {
          ":userId": userId,
          ":searchTerm": searchTerm,
        },
        Limit: limit,
      };

      const result = await this.docClient.send(new ScanCommand(params));
      return result.Items || [];
    } catch (error) {
      logger.error("Error searching chat messages in DynamoDB:", error);
      throw error;
    }
  }

  /**
   * Delete a chat session
   */
  async deleteChatSession(userId, sessionId) {
    try {
      // First, get all messages in the session
      const messages = await this.getSessionMessages(userId, sessionId);

      // Delete each message
      const deletePromises = messages.map((message) => {
        const params = {
          TableName: this.tableName,
          Key: {
            userId: message.userId,
            messageId: message.messageId,
          },
        };
        return this.docClient.send(new DeleteCommand(params));
      });

      await Promise.all(deletePromises);
      logger.info(`Deleted chat session ${sessionId} for user ${userId}`);
      return { success: true, deletedCount: messages.length };
    } catch (error) {
      logger.error("Error deleting chat session from DynamoDB:", error);
      throw error;
    }
  }

  /**
   * Delete all chat history for a user
   */
  async deleteUserChatHistory(userId) {
    try {
      // Get all messages for the user
      const params = {
        TableName: this.tableName,
        FilterExpression: "userId = :userId",
        ExpressionAttributeValues: {
          ":userId": userId,
        },
        ProjectionExpression: "messageId",
      };

      const result = await this.docClient.send(new ScanCommand(params));

      // Delete each message
      const deletePromises = result.Items.map((message) => {
        const deleteParams = {
          TableName: this.tableName,
          Key: {
            userId: userId,
            messageId: message.messageId,
          },
        };
        return this.docClient.send(new DeleteCommand(deleteParams));
      });

      await Promise.all(deletePromises);
      logger.info(`Deleted all chat history for user ${userId}`);
      return { success: true, deletedCount: result.Items.length };
    } catch (error) {
      logger.error("Error deleting user chat history from DynamoDB:", error);
      throw error;
    }
  }
}

module.exports = new DynamoDBService();
