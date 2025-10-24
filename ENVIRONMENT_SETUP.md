# Environment Variables Setup Guide

This guide explains how to properly configure environment variables for the AI Tutor application.

## Quick Setup

1. **Copy the example file:**
   ```bash
   cp .env.example .env
   ```

2. **Edit the .env file** with your actual values:
   ```bash
   nano .env  # or use your preferred editor
   ```

3. **Start the application:**
   ```bash
   npm start
   ```

## Required Environment Variables

### Database Configuration
```env
POSTGRES_HOST=localhost
POSTGRES_PORT=5432
POSTGRES_DB=ai_tutor_db
POSTGRES_USER=postgres
POSTGRES_PASSWORD=your_actual_password
```

### JWT Configuration
```env
JWT_SECRET=your_super_secret_jwt_key_here_make_it_long_and_random
```

### Email Configuration (Twilio SendGrid)
```env
SENDER_EMAIL=noreply@yourdomain.com
TWILIO_SMTP_PASS=your_sendgrid_api_key_here
```

## Optional Environment Variables

### AWS Configuration
```env
AWS_REGION=us-east-1
AWS_ACCESS_KEY_ID=your_aws_access_key_id
AWS_SECRET_ACCESS_KEY=your_aws_secret_access_key
```

### AWS Cognito Configuration
```env
COGNITO_USER_POOL_ID=your_cognito_user_pool_id
COGNITO_CLIENT_ID=your_cognito_client_id
COGNITO_CLIENT_SECRET=your_cognito_client_secret
COGNITO_DOMAIN=your-domain.auth.us-east-1.amazoncognito.com
```

### Google OAuth Configuration
```env
GOOGLE_OAUTH_CLIENT_ID=your_google_oauth_client_id
GOOGLE_OAUTH_CLIENT_SECRET=your_google_oauth_client_secret
GOOGLE_OAUTH_REDIRECT_URI=http://localhost:5000/api/v1/auth/google/callback
```

## Security Best Practices

### 1. Never Commit .env Files
- The `.env` file is already in `.gitignore`
- Only commit `.env.example` as a template

### 2. Use Strong Secrets
- Generate strong, random passwords
- Use different secrets for different environments
- Rotate secrets regularly

### 3. Environment-Specific Values
- **Development**: Use local/test values
- **Staging**: Use staging-specific credentials
- **Production**: Use production credentials

### 4. Secret Management
For production, consider using:
- AWS Secrets Manager
- Azure Key Vault
- HashiCorp Vault
- Kubernetes Secrets

## Validation

The application automatically validates your environment configuration on startup. If any required variables are missing, the application will:

1. Log the missing variables
2. Exit with an error code
3. Provide helpful error messages

## Troubleshooting

### Common Issues

1. **"Missing required environment variables"**
   - Check that all required variables are set in your `.env` file
   - Ensure there are no typos in variable names

2. **Database connection errors**
   - Verify PostgreSQL is running
   - Check database credentials
   - Ensure database exists

3. **Email sending failures**
   - Verify SendGrid API key is correct
   - Check sender email is verified in SendGrid
   - Ensure SMTP settings are correct

### Debug Mode

To see detailed configuration information:
```bash
NODE_ENV=development npm start
```

This will show:
- Which services are configured
- Configuration summary (without sensitive data)
- Detailed error messages

## Environment Variable Reference

| Variable | Required | Description | Default |
|----------|----------|-------------|---------|
| `NODE_ENV` | No | Environment mode | `development` |
| `PORT` | No | Server port | `5000` |
| `APP_NAME` | No | Application name | `AI Tutor` |
| `POSTGRES_HOST` | Yes | PostgreSQL host | - |
| `POSTGRES_PORT` | Yes | PostgreSQL port | - |
| `POSTGRES_DB` | Yes | Database name | - |
| `POSTGRES_USER` | Yes | Database user | - |
| `POSTGRES_PASSWORD` | Yes | Database password | - |
| `JWT_SECRET` | Yes | JWT signing secret | - |
| `SENDER_EMAIL` | Yes | Email sender address | - |
| `TWILIO_SMTP_PASS` | Yes | SendGrid API key | - |

For a complete list, see `.env.example`.
