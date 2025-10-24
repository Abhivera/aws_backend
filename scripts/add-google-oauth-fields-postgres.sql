-- Migration: Add Google OAuth fields to users table (PostgreSQL)
-- This migration adds Google OAuth support to the users table

-- Add google_id column
ALTER TABLE users 
ADD COLUMN google_id VARCHAR(255) UNIQUE;

-- Add google_oauth_tokens column
ALTER TABLE users 
ADD COLUMN google_oauth_tokens JSONB;

-- Add index for google_id
CREATE INDEX idx_users_google_id ON users(google_id);

-- Add comment to table
COMMENT ON TABLE users IS 'Users table with support for both Cognito and Google OAuth authentication';
COMMENT ON COLUMN users.google_id IS 'Google OAuth user ID';
COMMENT ON COLUMN users.google_oauth_tokens IS 'Google OAuth tokens (access, refresh, id tokens)';
