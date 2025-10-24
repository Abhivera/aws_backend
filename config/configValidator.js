/**
 * Environment Configuration Validation
 * Ensures all required environment variables are present
 */

const logger = require('./config/logger');

class ConfigValidator {
  constructor() {
    this.requiredVars = {
      // Database
      POSTGRES_HOST: 'PostgreSQL host',
      POSTGRES_PORT: 'PostgreSQL port', 
      POSTGRES_DB: 'PostgreSQL database name',
      POSTGRES_USER: 'PostgreSQL username',
      POSTGRES_PASSWORD: 'PostgreSQL password',
      
      // JWT
      JWT_SECRET: 'JWT secret key',
      
      // Email
      SENDER_EMAIL: 'Sender email address',
      TWILIO_SMTP_PASS: 'Twilio SendGrid API key',
      
      // AWS (optional but recommended)
      AWS_REGION: 'AWS region',
      AWS_ACCESS_KEY_ID: 'AWS access key ID',
      AWS_SECRET_ACCESS_KEY: 'AWS secret access key',
      
      // Cognito (optional but recommended)
      COGNITO_USER_POOL_ID: 'Cognito user pool ID',
      COGNITO_CLIENT_ID: 'Cognito client ID',
      
      // Google OAuth (optional)
      GOOGLE_OAUTH_CLIENT_ID: 'Google OAuth client ID',
      GOOGLE_OAUTH_CLIENT_SECRET: 'Google OAuth client secret',
      GOOGLE_OAUTH_REDIRECT_URI: 'Google OAuth redirect URI'
    };
    
    this.optionalVars = {
      NODE_ENV: 'development',
      PORT: '5000',
      APP_NAME: 'AI Tutor',
      FRONTEND_URL: 'http://localhost:5173',
      TWILIO_SMTP_HOST: 'smtp.sendgrid.net',
      TWILIO_SMTP_PORT: '465',
      TWILIO_SMTP_USER: 'apikey',
      DYNAMODB_CHAT_TABLE: 'chat-history',
      ENABLE_CLOUDWATCH: 'false',
      CLOUDWATCH_LOG_GROUP: 'ai-tutor-api-logs',
      CORS_ORIGIN: 'http://localhost:5173',
      DB_SYNC_ALTER: 'false',
      PGSSLMODE: 'require'
    };
  }

  /**
   * Validate all required environment variables
   */
  validate() {
    const missing = [];
    const warnings = [];

    // Check required variables
    for (const [key, description] of Object.entries(this.requiredVars)) {
      if (!process.env[key]) {
        missing.push({ key, description });
      }
    }

    // Check optional variables and set defaults
    for (const [key, defaultValue] of Object.entries(this.optionalVars)) {
      if (!process.env[key]) {
        process.env[key] = defaultValue;
        warnings.push(`Set default value for ${key}: ${defaultValue}`);
      }
    }

    // Log results
    if (missing.length > 0) {
      logger.error('Missing required environment variables:', missing);
      throw new Error(`Missing required environment variables: ${missing.map(m => m.key).join(', ')}`);
    }

    if (warnings.length > 0) {
      logger.warn('Environment variable warnings:', warnings);
    }

    logger.info('Environment configuration validated successfully');
    return true;
  }

  /**
   * Get configuration summary (without sensitive data)
   */
  getConfigSummary() {
    return {
      nodeEnv: process.env.NODE_ENV,
      port: process.env.PORT,
      appName: process.env.APP_NAME,
      database: {
        host: process.env.POSTGRES_HOST,
        port: process.env.POSTGRES_PORT,
        database: process.env.POSTGRES_DB,
        user: process.env.POSTGRES_USER,
        sslMode: process.env.PGSSLMODE
      },
      email: {
        sender: process.env.SENDER_EMAIL,
        smtpHost: process.env.TWILIO_SMTP_HOST,
        smtpPort: process.env.TWILIO_SMTP_PORT,
        smtpUser: process.env.TWILIO_SMTP_USER,
        hasPassword: !!process.env.TWILIO_SMTP_PASS
      },
      aws: {
        region: process.env.AWS_REGION,
        hasAccessKey: !!process.env.AWS_ACCESS_KEY_ID,
        hasSecretKey: !!process.env.AWS_SECRET_ACCESS_KEY
      },
      cognito: {
        hasUserPoolId: !!process.env.COGNITO_USER_POOL_ID,
        hasClientId: !!process.env.COGNITO_CLIENT_ID,
        hasClientSecret: !!process.env.COGNITO_CLIENT_SECRET
      },
      googleOAuth: {
        hasClientId: !!process.env.GOOGLE_OAUTH_CLIENT_ID,
        hasClientSecret: !!process.env.GOOGLE_OAUTH_CLIENT_SECRET,
        redirectUri: process.env.GOOGLE_OAUTH_REDIRECT_URI
      },
      features: {
        cloudWatchEnabled: process.env.ENABLE_CLOUDWATCH === 'true',
        dbSyncAlter: process.env.DB_SYNC_ALTER === 'true'
      }
    };
  }

  /**
   * Check if a specific service is configured
   */
  isServiceConfigured(service) {
    switch (service) {
      case 'database':
        return !!(process.env.POSTGRES_HOST && process.env.POSTGRES_DB && 
                 process.env.POSTGRES_USER && process.env.POSTGRES_PASSWORD);
      
      case 'email':
        return !!(process.env.SENDER_EMAIL && process.env.TWILIO_SMTP_PASS);
      
      case 'aws':
        return !!(process.env.AWS_REGION && process.env.AWS_ACCESS_KEY_ID && 
                 process.env.AWS_SECRET_ACCESS_KEY);
      
      case 'cognito':
        return !!(process.env.COGNITO_USER_POOL_ID && process.env.COGNITO_CLIENT_ID);
      
      case 'googleOAuth':
        return !!(process.env.GOOGLE_OAUTH_CLIENT_ID && process.env.GOOGLE_OAUTH_CLIENT_SECRET);
      
      default:
        return false;
    }
  }
}

module.exports = new ConfigValidator();
