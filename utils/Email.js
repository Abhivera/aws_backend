// Load environment variables
require('dotenv').config();

const nodemailer = require('nodemailer');

const logger = require('../config/logger');
const templates = require('../templates/email');


class EmailService {
  constructor() {
    // Validate required email configuration
    if (!process.env.SENDER_EMAIL) {
      throw new Error('SENDER_EMAIL environment variable is required');
    }
    if (!process.env.TWILIO_SMTP_PASS) {
      throw new Error('TWILIO_SMTP_PASS environment variable is required');
    }

    // Debug environment variables
    logger.info('Email Service Environment Variables', {
      SENDER_EMAIL: process.env.SENDER_EMAIL,
      TWILIO_SMTP_HOST: process.env.TWILIO_SMTP_HOST,
      TWILIO_SMTP_PORT: process.env.TWILIO_SMTP_PORT,
      TWILIO_SMTP_USER: process.env.TWILIO_SMTP_USER,
      TWILIO_SMTP_PASS: process.env.TWILIO_SMTP_PASS ? '***SET***' : '***NOT SET***',
      APP_NAME: process.env.APP_NAME,
      NODE_ENV: process.env.NODE_ENV,
      FRONTEND_URL: process.env.FRONTEND_URL
    });
    
    // Initialize Twilio SendGrid SMTP transporter
    this.transporter = nodemailer.createTransport({
      host: process.env.TWILIO_SMTP_HOST || 'smtp.sendgrid.net',
      port: parseInt(process.env.TWILIO_SMTP_PORT) || 465,
      secure: true, // true for 465, false for other ports
      auth: {
        user: process.env.TWILIO_SMTP_USER || 'apikey',
        pass: process.env.TWILIO_SMTP_PASS
      },
      tls: {
        rejectUnauthorized: false // Accept self-signed certificates
      },
      debug: process.env.NODE_ENV === 'development', // Enable debug in development
      logger: process.env.NODE_ENV === 'development' // Log to console in development
    });
  }

  // Language helper
  getLanguageSafe(lang) {
    if (!lang || typeof lang !== 'string') return 'en';
    const normalized = lang.trim().slice(0, 2).toLowerCase();
    return ['en', 'ar', 'fr', 'ru', 'zh', 'es', 'hi'].includes(normalized) ? normalized : 'en';
  }


  /**
   * Check if email is from a test domain that might be rejected by email providers
   */
  isTestDomain(email) {
    const testDomainPattern = /@(example|test|localhost|invalid|dummy|fake)\.(com|org|net|test|local)$/i;
    return testDomainPattern.test(email);
  }

  async sendVerificationEmail(email, fullName, verificationToken, language = 'en') {
    const lang = this.getLanguageSafe(language);
    const appName = process.env.APP_NAME || 'App Demo';
    
    // Debug logging for language flow
    logger.debug('Email Language Debug', {
      email,
      originalLanguage: language,
      normalizedLanguage: lang,
      fullName,
      verificationToken
    });
    
    const { subject, html } = templates.getVerificationEmailContent({
      fullName,
      verificationToken,
      language: lang,
      appName,
    });

    const mailOptions = {
      from: `"${appName}" <${process.env.SENDER_EMAIL }>`,
      to: email,
      subject,
      html,
    };

    try {
      const result = await this.transporter.sendMail(mailOptions);
      logger.info('Verification email sent', { messageId: result.messageId, email });
      return result;
    } catch (error) {
      logger.error('Twilio SendGrid SMTP Error', { error: error.message, email });
      
      // Provide more specific error information
      let errorMessage = 'Failed to send verification email';
      
      if (error.code === 'EENVELOPE') {
        errorMessage = 'Invalid email address format';
      } else if (error.code === 'ECONNECTION') {
        errorMessage = 'Email service connection failed';
      } else if (error.responseCode === 550) {
        errorMessage = 'Email address rejected by server (possibly invalid domain)';
      } else if (error.responseCode === 554) {
        errorMessage = 'Email rejected due to spam policy';
      }
      
      const enhancedError = new Error(errorMessage);
      enhancedError.code = error.code;
      enhancedError.responseCode = error.responseCode;
      enhancedError.response = error.response;
      enhancedError.originalError = error;
      
      throw enhancedError;
    }
  }

  // Removed unused: sendKycStatusEmail

  async sendLoginOtpEmail(email, fullName, otp, language = 'en') {
    const lang = this.getLanguageSafe(language);
    const appName = process.env.APP_NAME || 'App Demo';
    const { subject, html } = templates.getLoginOtpEmailContent({
      fullName,
      otp,
      language: lang,
      appName,
    });

    const mailOptions = {
      from: `"${appName}" <${process.env.SENDER_EMAIL }>`,
      to: email,
      subject: subject,
      html: html
    };

    try {
      const result = await this.transporter.sendMail(mailOptions);
      logger.info("Login OTP email sent", { messageId: result.messageId, email });
      return result;
    } catch (error) {
      logger.error("Twilio SendGrid SMTP Error", { error: error.message, email });
      throw new Error("Failed to send login OTP email");
    }
  }

  async sendPasswordResetEmail(email, fullName, resetToken, language = 'en') {
    const lang = this.getLanguageSafe(language);
    const appName = process.env.APP_NAME || 'App Demo';
    const { subject, html } = templates.getPasswordResetEmailContent({
      fullName,
      resetToken,
      language: lang,
      appName,
    });

    const mailOptions = {
      from: `"${appName}" <${process.env.SENDER_EMAIL }>`,
      to: email,
      subject: subject,
      html: html
    };

    try {
      const result = await this.transporter.sendMail(mailOptions);
      logger.info("Password reset email sent", { messageId: result.messageId, email });
      return result;
    } catch (error) {
      logger.error("Twilio SendGrid SMTP Error", { error: error.message, email });
      throw new Error("Failed to send password reset email");
    }
  }

  /**
   * Send welcome email after successful email verification
   */
  async sendWelcomeEmail(email, fullName, language = 'en') {
    const lang = this.getLanguageSafe(language);
    const appName = process.env.APP_NAME || 'App Demo';
    
    // Debug logging for language flow
    logger.debug('Welcome Email Language Debug', {
      email,
      originalLanguage: language,
      normalizedLanguage: lang,
      fullName
    });
    
    const { subject, html } = templates.getWelcomeEmailContent({
      fullName,
      language: lang,
      appName,
    });

    const mailOptions = {
      from: `"${appName}" <${process.env.SENDER_EMAIL }>`,
      to: email,
      subject: subject,
      html: html
    };

    try {
      const result = await this.transporter.sendMail(mailOptions);
      logger.info("Welcome email sent", { messageId: result.messageId, email });
      return result;
    } catch (error) {
      logger.error("Twilio SendGrid SMTP Error", { error: error.message, email });
      throw new Error("Failed to send welcome email");
    }
  }

  async sendWaitlistApprovalWithSignupLink(email, fullName, signupLink, tokenExpiry = 30, language = 'en') {
    const lang = this.getLanguageSafe(language);
    const appName = process.env.APP_NAME || 'App Demo';
    const { subject, html } = templates.getWaitlistApprovalWithSignupLinkEmailContent({
      fullName,
      email,
      signupLink,
      tokenExpiry,
      language: lang,
      appName,
    });

    const mailOptions = {
      from: `"${appName}" <${process.env.SENDER_EMAIL }>`,
      to: email,
      subject: subject,
      html: html
    };

    try {
      const result = await this.transporter.sendMail(mailOptions);
      logger.info("Waitlist approval with signup link email sent", { 
        messageId: result.messageId,
        email 
      });
      return result;
    } catch (error) {
      logger.error("Failed to send waitlist approval email with signup link", { 
        error: error.message, 
        email 
      });
      throw new Error("Failed to send waitlist approval email");
    }
  }


  /**
   * Send waitlist disapproval notification with 30-day rejoin message
   */
  async sendWaitlistDisapprovalEmail(email, fullName, _userType = 'user', language = 'en') {
    const lang = this.getLanguageSafe(language);
    const appName = process.env.APP_NAME || 'App Demo';
    const subjects = {
      en: 'Waitlist Application Update',
      ar: 'تحديث طلب قائمة الانتظار'
    };
    const greetings = {
      en: `Hello ${fullName},`,
      ar: `مرحبًا ${fullName},`
    };
    const bodies = {
      en: `Thank you for your interest in ${appName}. After careful review, we’re unable to proceed at this time. You may reapply in 30 days.`,
      ar: `شكرًا لاهتمامك بـ ${appName}. بعد المراجعة، لا يمكننا المتابعة في الوقت الحالي. يمكنك إعادة التقديم بعد 30 يومًا.`
    };
    const subject = subjects[lang] || subjects.en;
    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <div style="padding: 16px 0; color: #333;">${greetings[lang] || greetings.en}</div>
        <p style="color:#555; line-height:1.6;">${bodies[lang] || bodies.en}</p>
        <p style="color:#555; line-height:1.6;">— ${appName} Team</p>
      </div>
    `;

    const mailOptions = {
      from: `"${appName}" <${process.env.SENDER_EMAIL }>`,
      to: email,
      subject,
      html,
    };

    try {
      const result = await this.transporter.sendMail(mailOptions);
      logger.info("Waitlist disapproval email sent", { messageId: result.messageId, email });
      return result;
    } catch (error) {
      logger.error("Twilio SendGrid SMTP Error", { error: error.message, email });
      throw new Error("Failed to send waitlist disapproval email");
    }
  }

  /**
   * Send waitlist partner confirmation email
   */
  // Removed unused: sendWaitlistPartnerConfirmationEmail

  /**
   * Send waitlist partner welcome email (after approval)
   */
  // Removed unused: sendWaitlistPartnerWelcomeEmail


  /**
   * Send admin-created password email
   */
  async sendAdminCreatedPasswordEmail(email, fullName, password, roleName, language = 'en') {
    const lang = this.getLanguageSafe(language);
    const appName = process.env.APP_NAME || 'App Demo';
    const { subject, html } = templates.getAdminPasswordEmailContent({
      fullName,
      password,
      roleName,
      language: lang,
      appName,
    });

    const mailOptions = {
      from: `"${appName}" <${process.env.SENDER_EMAIL }>`,
      to: email,
      subject,
      html,
    };

    try {
      const result = await this.transporter.sendMail(mailOptions);
      console.warn("Admin-created password email sent:", result.messageId);
      return result;
    } catch (error) {
      logger.error("Twilio SendGrid SMTP Error", { error: error.message, email });
      throw new Error("Failed to send admin-created password email");
    }
  }

  /**
   * Send access revocation notification email
   */
  async sendAccessRevocationEmail(email, fullName, language = 'en') {
    const lang = this.getLanguageSafe(language);
    const appName = process.env.APP_NAME || 'App Demo';
    const { subject, html } = templates.getAccessRevocationEmailContent({
      fullName,
      language: lang,
      appName,
    });

    const mailOptions = {
      from: `"${appName}" <${process.env.SENDER_EMAIL }>`,
      to: email,
      subject,
      html,
    };

    try {
      const result = await this.transporter.sendMail(mailOptions);
      logger.info("Access revocation email sent", { messageId: result.messageId, email });
      return result;
    } catch (error) {
      logger.error("Twilio SendGrid SMTP Error", { error: error.message, email });
      throw new Error("Failed to send access revocation email");
    }
  }

  /**
   * Send access restoration notification email
   */
  async sendAccessRestorationEmail(email, fullName, language = 'en') {
    const lang = this.getLanguageSafe(language);
    const appName = process.env.APP_NAME || 'App Demo';
    const { subject, html } = templates.getAccessRestorationEmailContent({
      fullName,
      language: lang,
      appName,
    });

    const mailOptions = {
      from: `"${appName}" <${process.env.SENDER_EMAIL }>`,
      to: email,
      subject,
      html,
    };

    try {
      const result = await this.transporter.sendMail(mailOptions);
      logger.info("Access restoration email sent", { messageId: result.messageId, email });
      return result;
    } catch (error) {
      logger.error("Twilio SendGrid SMTP Error", { error: error.message, email });
      throw new Error("Failed to send access restoration email");
    }
  }

  /**
   * Send booking confirmation email
   */
  // Removed unused: sendBookingConfirmationEmail

  /**
   * Generic email sending method
   */
  async sendEmail(email, subject, message) {
    const mailOptions = {
      from: `"${process.env.APP_NAME || "App Demo"}" <${process.env.SENDER_EMAIL}>`,
      to: email,
      subject: subject,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <div style="background-color: #f8f9fa; padding: 20px; border-radius: 8px;">
            <h2 style="color: #333; margin-bottom: 20px;">${subject}</h2>
            <div style="color: #555; line-height: 1.6;">
              ${message.replace(/\n/g, "<br>")}
            </div>
            <hr style="border: 1px solid #eee; margin: 20px 0;">
            <p style="color: #666; font-size: 12px;">
              This is an automated message from ${process.env.APP_NAME || "App Demo"}.
            </p>
          </div>
        </div>
      `
    };

    try {
      const result = await this.transporter.sendMail(mailOptions);
      logger.info("Email sent", { messageId: result.messageId, email });
      return result;
    } catch (error) {
      logger.error("Twilio SendGrid SMTP Error", { error: error.message, email });
      throw new Error("Failed to send email");
    }
  }
}

module.exports = new EmailService();
