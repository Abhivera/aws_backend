const fs = require("fs");
const http = require("http");
const path = require("path");

const cookieParser = require("cookie-parser");
const cors = require("cors");
const express = require("express");
const yaml = require("js-yaml");
const swaggerUi = require("swagger-ui-express");


require("dotenv").config();
const configValidator = require("./config/configValidator");
const { sequelize } = require("./models");
const logger = require("./config/logger");

// Validate environment configuration
try {
  configValidator.validate();
  logger.info("Configuration summary:", configValidator.getConfigSummary());
} catch (error) {
  logger.error("Configuration validation failed:", error.message);
  process.exit(1);
}


const app = express();
const server = http.createServer(app);
const DEFAULT_PORT = Number(process.env.PORT) || 5000;

// Log CloudWatch configuration for debugging
if (
  process.env.NODE_ENV === "production" ||
  process.env.ENABLE_CLOUDWATCH === "true"
) {
  console.warn("CloudWatch Configuration:");
  console.warn(
    "- LOG_GROUP:",
    process.env.CLOUDWATCH_LOG_GROUP || "ai-tutor-api-logs"
  );
  console.warn("- AWS_REGION:", process.env.AWS_REGION || "us-east-1");
  console.warn(
    "- AWS_ACCESS_KEY_ID:",
    process.env.AWS_ACCESS_KEY_ID ? "SET" : "NOT SET"
  );
  console.warn(
    "- AWS_SECRET_ACCESS_KEY:",
    process.env.AWS_SECRET_ACCESS_KEY ? "SET" : "NOT SET"
  );
  console.warn("- ENABLE_CLOUDWATCH:", process.env.ENABLE_CLOUDWATCH);
  console.warn("- NODE_ENV:", process.env.NODE_ENV);
}

const requestLogger = require("./middlewares/requestLogger");

app.use(requestLogger);

// ===== Middleware =====
const _allowedOrigins = [
  "http://192.168.1.81:5173",
  "http://192.168.1.81:5174",
  "http://192.168.1.68:5173",
  "http://192.168.2.29:5000",
  "http://192.168.0.102:5174",
  
  // PROD SERVER
  "https://main.d25amltmddk6su.amplifyapp.com",
  "https://main.d1mf9u43srateh.amplifyapp.com",
  "https://main.d1kho5ubc7gwfz.amplifyapp.com",

  // DEV SERVER
  "https://dev.d2cmsl6cjmqb9i.amplifyapp.com",
  

  process.env.CORS_ORIGIN,
].filter(Boolean);

// Main CORS configuration - Allow all origins
app.use(
  cors({
    origin: "*", // Allow all origins
    methods: ["GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS"],
    allowedHeaders: [
      "Content-Type",
      "Authorization",
      "X-Requested-With",
      "x-access-token",
      "Accept",
      "Origin",
      "Cache-Control",
      "Pragma",
    ],
    credentials: false // Set to false when using origin: "*"
  })
);

// Special CORS configuration for Swagger UI - allow all origins
app.use("/api-docs", cors({
  origin: "*", // Allow all origins for Swagger UI
  methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
  allowedHeaders: [
    "Content-Type",
    "Authorization", 
    "X-Requested-With",
    "x-access-token",
    "Accept",
    "Origin",
    "Cache-Control",
    "Pragma",
  ],
  credentials: false // Set to false when using origin: "*"
}));

app.use("/swagger.yaml", cors({
  origin: "*", // Allow all origins for swagger.yaml
  methods: ["GET", "OPTIONS"],
  allowedHeaders: [
    "Content-Type",
    "Authorization",
    "X-Requested-With", 
    "Accept",
    "Origin",
    "Cache-Control",
    "Pragma",
  ],
  credentials: false
}));

// Handle preflight requests
app.options("*", cors());

app.use(express.json());
app.use(cookieParser()); // Add cookie parser for other cookies

/// ===== Routes =====
const authRoutes = require("./routes/auth.route");
const userRoutes = require("./routes/user.route");
const roleRoutes = require("./routes/role.route");
const permissionRoutes = require("./routes/permission.route");
const healthRoutes = require("./routes/health.route");
const mobileLoggerRoutes = require("./routes/mobile_logger.route");
const waitlistRoutes = require("./routes/waitlist.routes");

app.use("/api/v1/auth", authRoutes);
app.use("/api/v1/users", userRoutes);
app.use("/api/v1/roles", roleRoutes);
app.use("/api/v1/permissions", permissionRoutes);
app.use("/api/v1/health", healthRoutes);
app.use('/api/v1/mobile-logs', mobileLoggerRoutes);
app.use("/api/v1/waitlist", waitlistRoutes);

// ===== Swagger Documentation =====
const swaggerDocument = yaml.load(
  fs.readFileSync(path.join(__dirname, "swagger.yaml"), "utf8")
);

// Swagger UI setup with relative URLs
app.use(
  "/api-docs",
  swaggerUi.serve,
  swaggerUi.setup(null, {
    customCss: ".swagger-ui .topbar { display: none }",
    customSiteTitle: "App Demo Backend API Documentation",
    swaggerOptions: {
      persistAuthorization: true,
      displayRequestDuration: true,
      tryItOutEnabled: true,
      url: "/swagger.yaml"
    }
  })
);

// Serve the swagger.yaml file directly for Swagger UI with relative URLs
app.get("/swagger.yaml", (req, res) => {
  // Create a copy of the swagger document without servers (forces relative URLs)
  const dynamicSwaggerDoc = {
    ...swaggerDocument,
    servers: [] // Empty servers array forces Swagger UI to use relative URLs
  };
  
  // Prevent caching so clients always fetch the latest spec
  res.setHeader("Content-Type", "application/x-yaml");
  res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");
  res.setHeader("Pragma", "no-cache");
  res.setHeader("Expires", "0");
  res.send(yaml.dump(dynamicSwaggerDoc));
});

// Redirect root to API docs
app.get("/", (req, res) => {
  res.redirect("/api-docs");
});

// ===== Additional Routes =====

// ===== Error Handler (must be after all routes) =====
const errorHandler = require("./middlewares/error.middleware");

app.use(errorHandler);

// ===== Start Server After DB Connection =====
const startServer = async (initialPort = DEFAULT_PORT, maxAttempts = 5) => {
  try {
    await sequelize.authenticate();
    logger.info("Database connected successfully");

    // Test CloudWatch connectivity
    logger.info("Testing CloudWatch connectivity...");
    await logger.testCloudWatchConnection();

    // Sync models with error handling
    try {
      if (process.env.DB_SYNC_ALTER === "true") {
        await sequelize.sync({ alter: true });
        logger.info("Models synchronized with alter (dev mode)");
      } else {
        await sequelize.sync();
        logger.info("Models synchronized");
      }
    } catch (syncError) {
      logger.error("Database sync failed:", syncError.message);
      
      // If sync fails due to enum conflicts or other schema issues, try to fix them
      if (syncError.message.includes("already exists") || 
          syncError.message.includes("duplicate") ||
          syncError.message.includes("enum") ||
          syncError.message.includes("duplicate_object")) {
        logger.info("Attempting to fix schema conflicts...");
        try {
          // Try to drop and recreate problematic enum types
          await sequelize.query(`
            DO $$ 
            BEGIN
              -- Drop enum types if they exist
              DROP TYPE IF EXISTS "public"."enum_waitlist_partners_current_status" CASCADE;
              DROP TYPE IF EXISTS "public"."enum_waitlist_users_current_status" CASCADE;
            EXCEPTION 
              WHEN OTHERS THEN 
                -- Ignore errors if types don't exist
                NULL;
            END $$;
          `);
          
          // Retry sync after cleaning up enum types
          if (process.env.DB_SYNC_ALTER === "true") {
            await sequelize.sync({ alter: true });
          } else {
            await sequelize.sync();
          }
          logger.info("Models synchronized after fixing enum conflicts");
        } catch (fixError) {
          logger.error("Failed to fix database conflicts:", fixError.message);
          // If the fix fails, try a force sync
          try {
            logger.info("Attempting force sync...");
            await sequelize.sync({ force: false, alter: true });
            logger.info("Models synchronized with force alter");
          } catch (forceError) {
            logger.error("Force sync also failed:", forceError.message);
            throw forceError;
          }
        }
      } else {
        throw syncError;
      }
    }

    let currentPort = initialPort;
    let attemptsLeft = Math.max(1, maxAttempts);

    const tryListen = () => {
      const httpServer = server.listen(currentPort, async () => {
        logger.info(`Server running on port ${currentPort}`);
        logger.info(
          `Swagger documentation available at http://localhost:${currentPort}/api-docs`
        );
        
        logger.info("Notification system ready");
      });

      httpServer.on("error", err => {
        if (err && err.code === "EADDRINUSE" && attemptsLeft > 1) {
          logger.warn(
            `Port ${currentPort} is in use. Trying ${currentPort + 1}...`
          );
          attemptsLeft -= 1;
          currentPort += 1;
          setTimeout(tryListen, 250);
        } else if (err && err.code === "EADDRINUSE") {
          logger.error(
            `All attempted ports are in use starting from ${initialPort}. Set PORT env var to an open port.`
          );
          process.exit(1);
        } else {
          logger.error("Server failed to start:", err);
          process.exit(1);
        }
      });

      // Graceful shutdown handling
      const gracefulShutdown = signal => {
        logger.info(`Received ${signal}. Starting graceful shutdown...`);

        httpServer.close(async () => {
          logger.info("HTTP server closed");

          try {
            // Close database connection
            await sequelize.close();
            logger.info("Database connection closed");

            logger.info("Graceful shutdown completed");
            process.exit(0);
          } catch (error) {
            logger.error("Error during graceful shutdown:", error);
            process.exit(1);
          }
        });
      };

      // Handle shutdown signals
      process.on("SIGTERM", () => gracefulShutdown("SIGTERM"));
      process.on("SIGINT", () => gracefulShutdown("SIGINT"));
    };

    tryListen();
  } catch (error) {
    logger.error("Unable to connect to the database:", error);
    process.exit(1); // exit if DB fails
  }
};

// Export app for testing
module.exports = app;



// Global error handlers for unknown errors
process.on("uncaughtException", (error) => {
  logger.error("Uncaught Exception - Server will shut down:", error);
  // Give time for logs to be sent before shutdown
  setTimeout(() => {
    process.exit(1);
  }, 1000);
});

process.on("unhandledRejection", (reason, promise) => {
  logger.error("Unhandled Promise Rejection:", {
    reason: reason,
    promise: promise,
    stack: reason?.stack
  });
  // Don't exit on unhandled rejections, just log them
});

// Only start server if not in test environment
if (process.env.NODE_ENV !== "test") {
  startServer();
}
