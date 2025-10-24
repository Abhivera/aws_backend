const crypto = require('crypto');

const logger = require('../config/logger');

/**
 * Generate a unique waitlist token
 * Format: WL-{timestamp}-{random}-{checksum}
 * Example: WL-1699564800000-a1b2c3d4-e5f6
 */
function generateWaitlistToken(email) {
  try {
    const timestamp = Date.now();
    const randomBytes = crypto.randomBytes(4).toString('hex');
    
    // Create checksum from email and timestamp
    const checksum = crypto
      .createHash('sha256')
      .update(`${email}-${timestamp}`)
      .digest('hex')
      .substring(0, 4);
    
    const token = `WL-${timestamp}-${randomBytes}-${checksum}`;
    
    logger.info('Generated waitlist token', {
      email,
      tokenPrefix: 'WL',
      timestamp,
    });
    
    return token;
  } catch (error) {
    logger.error('Error generating waitlist token', { error: error.message, email });
    throw new Error('Failed to generate waitlist token');
  }
}

/**
 * Validate waitlist token format
 * Token format: WL-{timestamp}-{random}-{checksum}
 */
function validateTokenFormat(token) {
  if (!token || typeof token !== 'string') {
    return { valid: false, error: 'Token is required' };
  }
  
  const tokenPattern = /^WL-\d{13}-[a-f0-9]{8}-[a-f0-9]{4}$/;
  
  if (!tokenPattern.test(token)) {
    return { valid: false, error: 'Invalid token format' };
  }
  
  return { valid: true };
}

/**
 * Check if token is expired
 * Tokens expire after 30 days by default
 */
function isTokenExpired(tokenExpiresAt) {
  if (!tokenExpiresAt) {
    return false; // If no expiration set, consider it not expired
  }
  
  const now = new Date();
  const expiresAt = new Date(tokenExpiresAt);
  
  return now > expiresAt;
}

/**
 * Generate token expiration date
 * Default: 30 days from now
 */
function generateTokenExpiration(daysFromNow = 30) {
  const expiresAt = new Date();
  expiresAt.setDate(expiresAt.getDate() + daysFromNow);
  return expiresAt;
}

/**
 * Validate token against email
 * Extracts timestamp from token and verifies checksum
 */
function validateTokenChecksum(token, email) {
  try {
    const parts = token.split('-');
    if (parts.length !== 4) {
      return { valid: false, error: 'Invalid token structure' };
    }
    
    const [_prefix, timestamp, _random, providedChecksum] = parts;
    
    // Recreate checksum
    const expectedChecksum = crypto
      .createHash('sha256')
      .update(`${email}-${timestamp}`)
      .digest('hex')
      .substring(0, 4);
    
    if (providedChecksum !== expectedChecksum) {
      return { valid: false, error: 'Token checksum validation failed' };
    }
    
    return { valid: true, timestamp: parseInt(timestamp) };
  } catch (error) {
    logger.error('Error validating token checksum', { error: error.message, token });
    return { valid: false, error: 'Token validation error' };
  }
}

/**
 * Extract email from token by finding matching record
 * Returns email if token is found in database
 */
async function getEmailFromToken(token) {
  try {
    const { WaitlistUser, WaitlistPartner } = require('../config/db.config');
    
    // Search in waitlist_users
    const waitlistUser = await WaitlistUser.findOne({ 
      where: { waitlistToken: token } 
    });
    
    if (waitlistUser) {
      return { 
        email: waitlistUser.email, 
        source: 'waitlist_users',
        record: waitlistUser 
      };
    }
    
    // Search in waitlist_partners
    const waitlistPartner = await WaitlistPartner.findOne({ 
      where: { waitlistToken: token } 
    });
    
    if (waitlistPartner) {
      return { 
        email: waitlistPartner.email, 
        source: 'waitlist_partners',
        record: waitlistPartner 
      };
    }
    
    return { email: null, source: null, record: null };
  } catch (error) {
    logger.error('Error extracting email from token', { error: error.message, token });
    return { email: null, source: null, record: null };
  }
}

/**
 * Complete token validation
 * Validates format, checksum, expiration, and usage
 */
async function validateWaitlistToken(token, email, waitlistRecord) {
  // Validate format
  const formatValidation = validateTokenFormat(token);
  if (!formatValidation.valid) {
    return { valid: false, error: formatValidation.error };
  }
  
  // Check if token exists in waitlist record
  if (!waitlistRecord || !waitlistRecord.waitlistToken) {
    return { valid: false, error: 'No token found for this email' };
  }
  
  // Check if token matches
  if (waitlistRecord.waitlistToken !== token) {
    return { valid: false, error: 'Invalid token for this email' };
  }
  
  // Check if token has been used
  if (waitlistRecord.tokenUsed) {
    return { valid: false, error: 'Token has already been used' };
  }
  
  // Check if token is expired
  if (isTokenExpired(waitlistRecord.tokenExpiresAt)) {
    return { valid: false, error: 'Token has expired' };
  }
  
  // Validate checksum
  const checksumValidation = validateTokenChecksum(token, email);
  if (!checksumValidation.valid) {
    return { valid: false, error: checksumValidation.error };
  }
  
  logger.info('Waitlist token validated successfully', {
    email,
    tokenTimestamp: checksumValidation.timestamp,
  });
  
  return { valid: true };
}

module.exports = {
  generateWaitlistToken,
  validateTokenFormat,
  isTokenExpired,
  generateTokenExpiration,
  validateTokenChecksum,
  validateWaitlistToken,
  getEmailFromToken,
};

