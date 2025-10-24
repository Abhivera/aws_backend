const axios = require("axios");
const crypto = require("crypto");

const logger = require("../config/logger");
const ApiError = require("../utils/ApiError");

class GoogleOAuthService {
  constructor() {
    this.clientId = process.env.GOOGLE_OAUTH_CLIENT_ID;
    this.clientSecret = process.env.GOOGLE_OAUTH_CLIENT_SECRET;
    this.redirectUri = process.env.GOOGLE_OAUTH_REDIRECT_URI;
    
    // Check if Google OAuth is properly configured
    this.isConfigured = this.checkConfiguration();
    
    if (!this.isConfigured) {
      logger.warn("Google OAuth is not properly configured. Some features may not work.");
    }
  }

  // Check if Google OAuth configuration is complete
  checkConfiguration() {
    const required = [
      "GOOGLE_OAUTH_CLIENT_ID",
      "GOOGLE_OAUTH_CLIENT_SECRET", 
      "GOOGLE_OAUTH_REDIRECT_URI"
    ];
    const missing = required.filter((key) => !process.env[key]);

    if (missing.length > 0) {
      logger.warn("Missing Google OAuth configuration:", missing);
      return false;
    }

    return true;
  }

  // Generate Google OAuth authorization URL
  getGoogleAuthUrl(state = null) {
    try {
      if (!this.isConfigured) {
        throw new ApiError(500, "Google OAuth is not properly configured. Please check your environment variables.");
      }

      const baseUrl = "https://accounts.google.com/o/oauth2/v2/auth";
      const params = new URLSearchParams({
        client_id: this.clientId,
        redirect_uri: this.redirectUri,
        response_type: "code",
        scope: "email profile openid",
        access_type: "offline",
        prompt: "select_account", // Force account selection
        include_granted_scopes: "true"
      });

      // Add state parameter if provided (for CSRF protection)
      if (state) {
        params.append("state", state);
      }

      const authUrl = `${baseUrl}?${params.toString()}`;
      
      logger.info("Generated direct Google OAuth authorization URL", {
        clientId: this.clientId,
        redirectUri: this.redirectUri,
        hasState: !!state,
      });

      return authUrl;
    } catch (error) {
      logger.error("Error generating Google OAuth URL:", error);
      throw error;
    }
  }

  // Exchange authorization code for tokens
  async exchangeCodeForTokens(code) {
    try {
      if (!this.isConfigured) {
        throw new ApiError(500, "Google OAuth is not properly configured");
      }

      const tokenEndpoint = "https://oauth2.googleapis.com/token";
      
      const params = new URLSearchParams({
        client_id: this.clientId,
        client_secret: this.clientSecret,
        code: code,
        grant_type: "authorization_code",
        redirect_uri: this.redirectUri,
      });

      logger.info("Exchanging authorization code for tokens", {
        tokenEndpoint,
        redirectUri: this.redirectUri,
      });

      const response = await axios.post(tokenEndpoint, params.toString(), {
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
        },
      });

      if (response.status !== 200) {
        logger.error("Token exchange failed", {
          status: response.status,
          error: response.data,
        });
        throw new ApiError(response.status, `Token exchange failed: ${JSON.stringify(response.data)}`);
      }

      const tokens = response.data;

      logger.info("Successfully exchanged code for tokens", {
        hasAccessToken: !!tokens.access_token,
        hasIdToken: !!tokens.id_token,
        hasRefreshToken: !!tokens.refresh_token,
        expiresIn: tokens.expires_in,
      });

      return {
        accessToken: tokens.access_token,
        idToken: tokens.id_token,
        refreshToken: tokens.refresh_token,
        tokenType: tokens.token_type,
        expiresIn: tokens.expires_in,
        scope: tokens.scope,
      };
    } catch (error) {
      logger.error("Error exchanging code for tokens:", error);
      
      if (error.response) {
        logger.error("Google API error response:", {
          status: error.response.status,
          data: error.response.data,
        });
        throw new ApiError(error.response.status, `Google OAuth error: ${JSON.stringify(error.response.data)}`);
      }
      
      throw error;
    }
  }

  // Get user info from Google using access token
  async getUserInfo(accessToken) {
    try {
      const userInfoEndpoint = "https://www.googleapis.com/oauth2/v2/userinfo";
      
      logger.info("Fetching user info from Google");

      const response = await axios.get(userInfoEndpoint, {
        headers: {
          "Authorization": `Bearer ${accessToken}`,
        },
      });

      if (response.status !== 200) {
        logger.error("User info fetch failed", {
          status: response.status,
          error: response.data,
        });
        throw new ApiError(response.status, `User info fetch failed: ${JSON.stringify(response.data)}`);
      }

      const userInfo = response.data;

      logger.info("Successfully fetched user info from Google", {
        id: userInfo.id,
        email: userInfo.email,
        verifiedEmail: userInfo.verified_email,
        name: userInfo.name,
        hasPicture: !!userInfo.picture,
      });

      return {
        googleId: userInfo.id,
        email: userInfo.email,
        emailVerified: userInfo.verified_email,
        name: userInfo.name,
        givenName: userInfo.given_name,
        familyName: userInfo.family_name,
        picture: userInfo.picture,
        locale: userInfo.locale,
      };
    } catch (error) {
      logger.error("Error fetching user info from Google:", error);
      
      if (error.response) {
        logger.error("Google API error response:", {
          status: error.response.status,
          data: error.response.data,
        });
        throw new ApiError(error.response.status, `Google API error: ${JSON.stringify(error.response.data)}`);
      }
      
      throw error;
    }
  }

  // Verify Google ID token (optional - for additional security)
  async verifyIdToken(idToken) {
    try {
      const tokenInfoEndpoint = "https://oauth2.googleapis.com/tokeninfo";
      
      const response = await axios.get(tokenInfoEndpoint, {
        params: {
          id_token: idToken,
        },
      });

      if (response.status !== 200) {
        logger.error("ID token verification failed", {
          status: response.status,
          error: response.data,
        });
        throw new ApiError(response.status, `ID token verification failed: ${JSON.stringify(response.data)}`);
      }

      const tokenInfo = response.data;

      // Verify the token is for our client
      if (tokenInfo.aud !== this.clientId) {
        throw new ApiError(400, "Invalid ID token audience");
      }

      logger.info("Successfully verified Google ID token", {
        aud: tokenInfo.aud,
        sub: tokenInfo.sub,
        email: tokenInfo.email,
        emailVerified: tokenInfo.email_verified,
      });

      return {
        googleId: tokenInfo.sub,
        email: tokenInfo.email,
        emailVerified: tokenInfo.email_verified === "true",
        name: tokenInfo.name,
        picture: tokenInfo.picture,
        issuedAt: tokenInfo.iat,
        expiresAt: tokenInfo.exp,
      };
    } catch (error) {
      logger.error("Error verifying Google ID token:", error);
      
      if (error.response) {
        logger.error("Google API error response:", {
          status: error.response.status,
          data: error.response.data,
        });
        throw new ApiError(error.response.status, `Google API error: ${JSON.stringify(error.response.data)}`);
      }
      
      throw error;
    }
  }

  // Refresh access token using refresh token
  async refreshAccessToken(refreshToken) {
    try {
      if (!this.isConfigured) {
        throw new ApiError(500, "Google OAuth is not properly configured");
      }

      const tokenEndpoint = "https://oauth2.googleapis.com/token";
      
      const params = new URLSearchParams({
        client_id: this.clientId,
        client_secret: this.clientSecret,
        refresh_token: refreshToken,
        grant_type: "refresh_token",
      });

      logger.info("Refreshing Google access token");

      const response = await axios.post(tokenEndpoint, params.toString(), {
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
        },
      });

      if (response.status !== 200) {
        logger.error("Token refresh failed", {
          status: response.status,
          error: response.data,
        });
        throw new ApiError(response.status, `Token refresh failed: ${JSON.stringify(response.data)}`);
      }

      const tokens = response.data;

      logger.info("Successfully refreshed Google access token", {
        hasAccessToken: !!tokens.access_token,
        expiresIn: tokens.expires_in,
        hasRefreshToken: !!tokens.refresh_token,
      });

      return {
        accessToken: tokens.access_token,
        refreshToken: tokens.refresh_token || refreshToken, // Keep existing refresh token if new one not provided
        tokenType: tokens.token_type,
        expiresIn: tokens.expires_in,
        scope: tokens.scope,
      };
    } catch (error) {
      logger.error("Error refreshing Google access token:", error);
      
      if (error.response) {
        logger.error("Google API error response:", {
          status: error.response.status,
          data: error.response.data,
        });
        throw new ApiError(error.response.status, `Google API error: ${JSON.stringify(error.response.data)}`);
      }
      
      throw error;
    }
  }

  // Revoke token (for logout)
  async revokeToken(token) {
    try {
      const revokeEndpoint = "https://oauth2.googleapis.com/revoke";
      
      const params = new URLSearchParams({
        token: token,
      });

      logger.info("Revoking Google token");

      const response = await axios.post(revokeEndpoint, params.toString(), {
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
        },
      });

      if (response.status !== 200) {
        logger.error("Token revocation failed", {
          status: response.status,
          error: response.data,
        });
        throw new ApiError(response.status, `Token revocation failed: ${JSON.stringify(response.data)}`);
      }

      logger.info("Successfully revoked Google token");
      return true;
    } catch (error) {
      logger.error("Error revoking Google token:", error);
      
      if (error.response) {
        logger.error("Google API error response:", {
          status: error.response.status,
          data: error.response.data,
        });
        throw new ApiError(error.response.status, `Google API error: ${JSON.stringify(error.response.data)}`);
      }
      
      throw error;
    }
  }
}

module.exports = GoogleOAuthService;
