const accessRestoration = require('./accessRestoration');
const accessRevocation = require('./accessRevocation');
const adminPassword = require('./adminPassword');
const loginOtp = require('./loginOtp');
const passwordReset = require('./passwordReset');
const verification = require('./verification');
const waitlistApproval = require('./waitlistApproval');
const welcome = require('./welcome');

module.exports = {
  // Verification and authentication emails
  getVerificationEmailContent: verification.getVerificationEmailContent,
  getLoginOtpEmailContent: loginOtp.getLoginOtpEmailContent,
  getPasswordResetEmailContent: passwordReset.getPasswordResetEmailContent,
  
  // Welcome and onboarding emails
  getWelcomeEmailContent: welcome.getWelcomeEmailContent,
  
  // Waitlist related emails
  getWaitlistApprovalWithSignupLinkEmailContent: waitlistApproval.getWaitlistApprovalWithSignupLinkEmailContent,
  
  // Admin related emails
  getAdminPasswordEmailContent: adminPassword.getAdminPasswordEmailContent,
  
  // Access control emails
  getAccessRevocationEmailContent: accessRevocation.getAccessRevocationEmailContent,
  getAccessRestorationEmailContent: accessRestoration.getAccessRestorationEmailContent,
};
