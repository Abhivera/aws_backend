-- Migration: Add Google OAuth fields to users table
-- This migration adds Google OAuth support to the users table

-- Add google_id column
ALTER TABLE users 
ADD COLUMN google_id VARCHAR(255) NULL UNIQUE COMMENT 'Google OAuth user ID';

-- Add google_oauth_tokens column
ALTER TABLE users 
ADD COLUMN google_oauth_tokens JSON NULL COMMENT 'Google OAuth tokens (access, refresh, id tokens)';

-- Add index for google_id
CREATE INDEX idx_users_google_id ON users(google_id);

-- Add comment to table
ALTER TABLE users COMMENT = 'Users table with support for both Cognito and Google OAuth authentication';
