/**
 * Utility functions for extracting information from JWT tokens
 */

const jwt = require('jsonwebtoken');

/**
 * Extract Cognito sub (user ID) from access token
 * @param {string} token - JWT access token
 * @returns {string|null} - Cognito sub or null if extraction fails
 */
function extractCognitoIdFromToken(token) {
  try {
    // Remove 'Bearer ' prefix if present
    const cleanToken = token.replace(/^Bearer\s+/i, '');
    
    // Decode JWT token without verification (we just need the payload)
    const decoded = jwt.decode(cleanToken, { complete: true });
    
    if (!decoded || !decoded.payload) {
      console.error('Invalid token format - no payload found');
      return null;
    }

    const payload = decoded.payload;
    
    // Extract cognito sub (user ID) from token payload
    // Cognito access tokens contain 'sub' field which is the user's unique identifier
    const cognitoId = payload.sub || payload.username;
    
    if (!cognitoId) {
      console.error('No cognito ID found in token payload:', payload);
      return null;
    }

    return cognitoId;
  } catch (error) {
    console.error('Failed to extract cognito ID from token:', error.message);
    return null;
  }
}

/**
 * Extract user information from access token
 * @param {string} token - JWT access token
 * @returns {object|null} - User information object or null if extraction fails
 */
function extractUserInfoFromToken(token) {
  try {
    const cleanToken = token.replace(/^Bearer\s+/i, '');
    const decoded = jwt.decode(cleanToken, { complete: true });
    
    if (!decoded || !decoded.payload) {
      return null;
    }

    const payload = decoded.payload;
    
    return {
      cognitoId: payload.sub || payload.username,
      username: payload.username,
      clientId: payload.client_id,
      tokenUse: payload.token_use,
      issuedAt: payload.iat,
      expiresAt: payload.exp,
      authTime: payload.auth_time
    };
  } catch (error) {
    console.error('Failed to extract user info from token:', error.message);
    return null;
  }
}

/**
 * Extract token from request headers
 * @param {object} req - Express request object
 * @returns {string|null} - Token string or null if not found
 */
function extractTokenFromRequest(req) {
  const authHeader = req.headers.authorization;
  if (!authHeader) {
    return null;
  }
  
  return authHeader.replace(/^Bearer\s+/i, '');
}

module.exports = {
  extractCognitoIdFromToken,
  extractUserInfoFromToken,
  extractTokenFromRequest
};
