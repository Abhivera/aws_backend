const { normalizeLanguage, COMMON_TRANSLATIONS } = require('./helpers');

/**
 * Generate verification email content
 * @param {Object} params - Email parameters
 * @param {string} params.fullName - User's full name
 * @param {string} params.verificationToken - Verification token/OTP
 * @param {string} params.language - Language code
 * @param {string} params.appName - Application name
 * @returns {Object} Email subject and HTML content
 */
function getVerificationEmailContent({ fullName, verificationToken, language, appName }) {
  const lang = normalizeLanguage(language);
  const otp = `${verificationToken}`;

  const subjects = {
    en: 'Verify Your Email Address',
    ar: 'تحقق من عنوان بريدك الإلكتروني',
    fr: 'Vérifiez votre adresse e-mail',
    ru: 'Подтвердите ваш адрес электронной почты',
    zh: '验证您的电子邮件地址',
    es: 'Verifica tu dirección de correo electrónico',
    hi: 'अपना ईमेल पता सत्यापित करें',
    cz: 'Ověřte svou e-mailovou adresu',
    nl: 'Verifieer uw e-mailadres',
    de: 'Bestätigen Sie Ihre E-Mail-Adresse',
  };

  const headings = {
    en: `Welcome to ${appName}!`,
    ar: `مرحبًا بك في ${appName}!`,
    fr: `Bienvenue sur ${appName} !`,
    ru: `Добро пожаловать в ${appName}!`,
    zh: `欢迎来到 ${appName}！`,
    es: `¡Bienvenido a ${appName}!`,
    hi: `${appName} में आपका स्वागत है!`,
    cz: `Vítejte v ${appName}!`,
    nl: `Welkom bij ${appName}!`,
    de: `Willkommen bei ${appName}!`,
  };

  const instruction = {
    en: 'Thank you for signing up! Please use the OTP below to verify your email address:',
    ar: 'شكرًا لتسجيلك! يرجى استخدام رمز التحقق أدناه لتأكيد بريدك الإلكتروني:',
    fr: "Merci pour votre inscription ! Veuillez utiliser le code ci-dessous pour vérifier votre adresse e-mail :",
    ru: 'Спасибо за регистрацию! Пожалуйста, используйте код ниже для подтверждения вашего адреса электронной почты:',
    zh: '感谢您的注册！请使用下面的验证码来验证您的电子邮件地址：',
    es: '¡Gracias por registrarte! Por favor usa el código de abajo para verificar tu dirección de correo electrónico:',
    hi: 'साइन अप करने के लिए धन्यवाद! कृपया अपना ईमेल पता सत्यापित करने के लिए नीचे दिए गए कोड का उपयोग करें:',
    cz: 'Děkujeme za registraci! Pro ověření vaší e-mailové adresy použijte prosím níže uvedený kód:',
    nl: 'Bedankt voor uw aanmelding! Gebruik de onderstaande code om uw e-mailadres te verifiëren:',
    de: 'Vielen Dank für Ihre Anmeldung! Bitte verwenden Sie den unten stehenden Code zur Bestätigung Ihrer E-Mail-Adresse:',
  };

  const expires = {
    en: 'This OTP will expire in 24 hours.',
    ar: 'ستنتهي صلاحية رمز التحقق خلال 24 ساعة.',
    fr: 'Ce code expirera dans 24 heures.',
    ru: 'Этот код действителен в течение 24 часов.',
    zh: '此验证码将在24小时后过期。',
    es: 'Este código expirará en 24 horas.',
    hi: 'यह कोड 24 घंटे में समाप्त हो जाएगा।',
    cz: 'Tento kód vyprší za 24 hodin.',
    nl: 'Deze code verloopt over 24 uur.',
    de: 'Dieser Code läuft in 24 Stunden ab.',
  };

  const footer = {
    en: "If you didn't create an account, please ignore this email.",
    ar: 'إذا لم تنشئ حسابًا، يرجى تجاهل هذا البريد الإلكتروني.',
    fr: "Si vous n'avez pas créé de compte, veuillez ignorer cet e-mail.",
    ru: 'Если вы не создавали аккаунт, пожалуйста, проигнорируйте это письмо.',
    zh: '如果您没有创建账户，请忽略此邮件。',
    es: 'Si no creaste una cuenta, por favor ignora este correo.',
    hi: 'यदि आपने कोई खाता नहीं बनाया है, तो कृपया इस ईमेल को नजरअंदाज करें।',
    cz: 'Pokud jste nevytvořili účet, prosím ignorujte tento e-mail.',
    nl: 'Als u geen account heeft aangemaakt, negeer deze e-mail dan.',
    de: 'Falls Sie kein Konto erstellt haben, ignorieren Sie bitte diese E-Mail.',
  };

  const subject = subjects[lang];
  
  const content = `<h1>${headings[lang]}</h1>
      
      <p class="greeting">${COMMON_TRANSLATIONS.hello[lang]} ${fullName},</p>
      
      <p>${instruction[lang]}</p>
      
      <p class="otp-code"><strong>Verification Code: ${otp}</strong></p>
      
      <p>${expires[lang]}</p>
      
      <p>${footer[lang]}</p>
      
      <div class="signature">
        <p>${COMMON_TRANSLATIONS.regards[lang]}</p>
        <p>App Demo Team</p>
        <p style="font-style: italic; color: #666;">Designed for the world.</p>
      </div>`;

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Email Template</title>
  <style>
    * {
      margin: 0;
      padding: 0;
      box-sizing: border-box;
    }
    
    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
      background-color: #f5f5f5;
      padding: 20px;
    }
    
    .email-container {
      max-width: 600px;
      margin: 0 auto;
      background-color: #ffffff;
      box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
    }
    
    .header {
      text-align: center;
      padding: 30px 20px 20px;
      background-color: #ffffff;
    }
    
    .logo {
      width: 20%;
      height: auto;
    }
    
   .hero-image {
      width: 80%;
      height: auto;
      display: block;
      margin: 0 auto;
    }
    
    .content {
      padding: 40px 40px 50px;
      color: #333333;
      line-height: 1.6;
    }
    
    .content h1 {
      font-size: 22px;
      font-weight: 600;
      margin-bottom: 25px;
      color: #1a1a1a;
    }
    
    .content p {
      margin-bottom: 18px;
      font-size: 15px;
      color: #4a4a4a;
    }
    
    .greeting {
      font-weight: 500;
      color: #1a1a1a;
    }
    
    .otp-code {
      font-weight: 600;
      color: #1a1a1a;
      font-size: 18px;
    }
    
    .signature {
      margin-top: 30px;
    }
    
    .signature p {
      margin-bottom: 5px;
    }
    
    .footer {
      background-color: #8b7355;
      color: #ffffff;
      text-align: center;
      padding: 15px 20px;
      font-size: 13px;
    }
    .brown-header {
      background-color: #8b7355;
      color: #ffffff;
      text-align: center;
      padding: 30px 40px;
    
    }
    
    .footer p {
      margin-bottom: 10px;
      color: #ffffff;
    }
    
    .footer a {
      color: #ffffff;
      text-decoration: none;
      margin: 0 8px;
    }
    
    .footer a:hover {
      text-decoration: underline;
    }
    
    .footer-links {
      margin-top: 15px;
    }
    
    @media only screen and (max-width: 600px) {
      .content {
        padding: 30px 25px 40px;
      }
      
      .content h1 {
        font-size: 20px;
      }
      
      .content p {
        font-size: 14px;
      }
      
      .footer {
        padding: 25px 25px;
      }
    }
  </style>
</head>
<body>
  <div class="email-container">
    <!-- Header with Logo -->
        <div class="brown-header"> </div>
    <div class="header">
      <img src="https://d1bdc51i9wxf83.cloudfront.net/email_logo.png" alt="App Demo" class="logo">
    </div>

    
    <!-- Hero Image -->
    <img src="https://d1bdc51i9wxf83.cloudfront.net/email_image.webp" alt="App Demo" class="hero-image">
    
    <!-- Email Content -->
    <div class="content">
      ${content}
    </div>
    
    <!-- Footer -->
    <div class="footer">
      <p>© 2025 App Demo. All rights reserved.</p>
      <div class="footer-links">
        <a href="#">Privacy Policy</a>
        <span>•</span>
        <a href="#">Terms of Service</a>
      </div>
    </div>
  </div>
</body>
</html>`;

  return { subject, html };
}

module.exports = {
  getVerificationEmailContent
};
