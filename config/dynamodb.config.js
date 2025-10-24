const { DynamoDBClient } = require("@aws-sdk/client-dynamodb");

class DynamoDBConfig {
  constructor() {
    this.client = null;
    this.isConfigured = false;
    this.tableName = process.env.DYNAMODB_CHAT_TABLE || "chat-history";
    this.region = process.env.AWS_REGION || "us-east-1";

    this.initializeClient();
  }

  initializeClient() {
    try {
      // Check if required AWS credentials are available
      if (
        !process.env.AWS_ACCESS_KEY_ID ||
        !process.env.AWS_SECRET_ACCESS_KEY
      ) {
      console.warn(
        "DynamoDB: AWS credentials not found. DynamoDB operations will be disabled."
      );
      console.warn(
        `AWS_ACCESS_KEY_ID: ${process.env.AWS_ACCESS_KEY_ID ? "SET" : "NOT SET"}`
      );
      console.warn(
        `AWS_SECRET_ACCESS_KEY: ${process.env.AWS_SECRET_ACCESS_KEY ? "SET" : "NOT SET"}`
      );
        this.isConfigured = false;
        return;
      }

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
        region: this.region,
        credentials,
        // Add retry configuration
        maxAttempts: 3,
        retryMode: "adaptive",
      });

      this.isConfigured = true;
      console.warn(`DynamoDB client initialized for region: ${this.region}`);
      console.warn(`DynamoDB table name: ${this.tableName}`);
    } catch (error) {
      console.error("Failed to initialize DynamoDB client:", error);
      this.isConfigured = false;
    }
  }

  getClient() {
    if (!this.isConfigured) {
      throw new Error(
        "DynamoDB is not properly configured. Please check your AWS credentials."
      );
    }
    return this.client;
  }

  getTableName() {
    return this.tableName;
  }

  getRegion() {
    return this.region;
  }

  isReady() {
    return this.isConfigured && this.client !== null;
  }

  // Test connection
  async testConnection() {
    if (!this.isConfigured) {
      return { success: false, error: "DynamoDB not configured" };
    }

    try {
      const { DescribeTableCommand } = require("@aws-sdk/client-dynamodb");
      const command = new DescribeTableCommand({ TableName: this.tableName });
      await this.client.send(command);

      console.warn("DynamoDB connection test successful");
      return { success: true };
    } catch (error) {
      console.error("DynamoDB connection test failed:", error);
      return { success: false, error: error.message };
    }
  }
}

// Export singleton instance
module.exports = new DynamoDBConfig();
