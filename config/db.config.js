require("dotenv").config();
const { Sequelize, DataTypes } = require("sequelize");

// Initialize sequelize
const sequelize = new Sequelize(
  process.env.POSTGRES_DB,
  process.env.POSTGRES_USER,
  process.env.POSTGRES_PASSWORD,
  {
    host: process.env.POSTGRES_HOST,
    port: process.env.POSTGRES_PORT,
    dialect: "postgres",
    logging: process.env.NODE_ENV === "test" ? true : console.warn,
    dialectOptions: {
      ssl:
        process.env.PGSSLMODE === "require"
          ? {
              require: true,
              rejectUnauthorized: false,
            }
          : false,
    },
    // Connection Pool Configuration - OPTIMIZED for SQS Consumer
    pool: {
      max: 50,              // Maximum connections in pool (reduced from 100)
      min: 10,              // Minimum connections in pool (increased from 2)
      acquire: 30000,       // Max time to get connection (30s)
      idle: 5000,           // Max idle time before release (5s - faster cleanup)
      evict: 1000,          // Check for idle connections every 1s
      handleDisconnects: true // Handle connection drops gracefully
    },
    // Additional connection management
    retry: {
      max: 3,               // Retry failed connections 3 times
      timeout: 60000,       // 60 seconds timeout for retries
    },
    // Prevent connection leaks
    keepAlive: true,        // Keep connections alive
    keepAliveInitialDelayMillis: 0, // No delay for keep-alive
  }
);

// Import models (only existing models)
const User = require("../models/user.model")(sequelize, DataTypes);
const Role = require("../models/role.model")(sequelize, DataTypes);
const RolePermission = require("../models/role_permission.model")(
  sequelize,
  DataTypes
);
const LoginOtp = require("../models/login_otp.model")(sequelize, DataTypes);
const WaitlistUser = require("../models/waitlist_users.model")(sequelize, DataTypes);

// Note: mobile_logs.model.js and request_logs.model.js are DynamoDB models
// They are not imported here as they don't use Sequelize

// Set up model associations
const models = {
  User,
  Role,
  RolePermission,
  LoginOtp,
  WaitlistUser,
};

// Call associate methods if they exist
Object.keys(models).forEach(modelName => {
  if (models[modelName] && models[modelName].associate) {
    models[modelName].associate(models);
  }
});

// Export both sequelize and models
module.exports = {
  sequelize,
  User,
  Role,
  RolePermission,
  LoginOtp,
  WaitlistUser,
};
