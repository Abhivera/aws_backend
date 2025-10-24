require('dotenv').config();
const nodemailer = require('nodemailer');

// Resolve SMTP configuration from environment
const SMTP_HOST = process.env.SMTP_HOST || 'smtp.sendgrid.net';
const SMTP_PORT = Number(process.env.SMTP_PORT || 465);
const SMTP_SECURE = String(process.env.SMTP_SECURE || (SMTP_PORT === 465)).toLowerCase() === 'true';

// Prefer explicit SMTP_USER/SMTP_PASS; otherwise fall back to SendGrid style
const SMTP_USER = process.env.SMTP_USER || 'apikey';
const SMTP_PASS = process.env.SMTP_PASS || process.env.SENDGRID_API_KEY || '';

if (!SMTP_PASS) {
  console.error('Missing SMTP credentials. Set SMTP_PASS or SENDGRID_API_KEY in environment.');
  process.exit(1);
}

const SMTP_DEBUG = String(process.env.SMTP_DEBUG || 'false').toLowerCase() === 'true';
const ALLOW_INSECURE_TLS = String(process.env.SMTP_ALLOW_INSECURE || 'false').toLowerCase() === 'true';

const transporter = nodemailer.createTransport({
  host: SMTP_HOST,
  port: SMTP_PORT,
  secure: SMTP_SECURE,
  auth: {
    user: SMTP_USER,
    pass: SMTP_PASS
  },
  tls: {
    rejectUnauthorized: !ALLOW_INSECURE_TLS
  },
  debug: SMTP_DEBUG,
  logger: SMTP_DEBUG
});

// Email options (env-driven)
const FROM_EMAIL = process.env.SMTP_FROM || 'no-reply@example.com';
const TO_EMAIL = process.env.SMTP_TO || process.env.TEST_EMAIL || 'developer@example.com';
const SUBJECT = process.env.SMTP_SUBJECT || 'SMTP Connectivity Test';
const TEXT = process.env.SMTP_TEXT || 'Hello! This is a test email from the backend via SMTP.';
const HTML = process.env.SMTP_HTML || '<h1>SMTP Test</h1><p>This is a test email sent via SMTP.</p>';

const mailOptions = {
  from: FROM_EMAIL,
  to: TO_EMAIL,
  subject: SUBJECT,
  text: TEXT,
  html: HTML
};

transporter.sendMail(mailOptions, (error, info) => {
  if (error) {
    console.error('Error sending email:', error);
    process.exitCode = 1;
    return;
  }
  console.log('Email sent successfully!');
  console.log('Message ID:', info.messageId);
  console.log('Response:', info.response);
});