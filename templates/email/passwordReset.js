const { normalizeLanguage, COMMON_TRANSLATIONS } = require('./helpers');

/**
 * Generate password reset email content
 * @param {Object} params - Email parameters
 * @param {string} params.fullName - User's full name
 * @param {string} params.resetToken - Reset token
 * @param {string} params.language - Language code
 * @param {string} params.appName - Application name
 * @returns {Object} Email subject and HTML content
 */
function getPasswordResetEmailContent({ fullName, resetToken, language, appName: _appName }) {
  const lang = normalizeLanguage(language);
  
  const subjects = {
    en: 'Password Reset Request',
    ar: 'طلب إعادة تعيين كلمة المرور',
    fr: 'Demande de réinitialisation du mot de passe',
    ru: 'Запрос на сброс пароля',
    zh: '密码重置请求',
    es: 'Solicitud de restablecimiento de contraseña',
    hi: 'पासवर्ड रीसेट अनुरोध',
    cz: 'Požadavek na resetování hesla',
    nl: 'Wachtwoord Reset Verzoek',
    de: 'Passwort-Reset-Anfrage',
  };
  
  const instruction = {
    en: 'You requested a password reset. Click the button below to reset your password:',
    ar: 'لقد طلبت إعادة تعيين كلمة المرور. انقر على الزر أدناه لإعادة تعيين كلمة المرور:',
    fr: 'Vous avez demandé une réinitialisation du mot de passe. Cliquez sur le bouton ci-dessous pour réinitialiser votre mot de passe :',
    ru: 'Вы запросили сброс пароля. Нажмите кнопку ниже, чтобы сбросить пароль:',
    zh: '您请求重置密码。点击下面的按钮重置密码：',
    es: 'Solicitaste un restablecimiento de contraseña. Haz clic en el botón de abajo para restablecer tu contraseña:',
    hi: 'आपने पासवर्ड रीसेट का अनुरोध किया है। अपना पासवर्ड रीसेट करने के लिए नीचे दिए गए बटन पर क्लिक करें:',
    cz: 'Požádali jste o resetování hesla. Klikněte na tlačítko níže pro resetování hesla:',
    nl: 'U heeft een wachtwoord reset aangevraagd. Klik op de onderstaande knop om uw wachtwoord te resetten:',
    de: 'Sie haben eine Passwort-Zurücksetzung angefordert. Klicken Sie auf die Schaltfläche unten, um Ihr Passwort zurückzusetzen:',
  };
  
  const expires = {
    en: 'This link will expire in 1 hour.',
    ar: 'ستنتهي صلاحية هذا الرابط خلال ساعة واحدة.',
    fr: 'Ce lien expirera dans 1 heure.',
    ru: 'Эта ссылка действительна в течение 1 часа.',
    zh: '此链接将在1小时后过期。',
    es: 'Este enlace expirará en 1 hora.',
    hi: 'यह लिंक 1 घंटे में समाप्त हो जाएगा।',
    cz: 'Tento odkaz vyprší za 1 hodinu.',
    nl: 'Deze link verloopt over 1 uur.',
    de: 'Dieser Link läuft in 1 Stunde ab.',
  };
  
  const footer = {
    en: "If you didn't request a password reset, please ignore this email.",
    ar: 'إذا لم تطلب إعادة تعيين كلمة المرور، يرجى تجاهل هذا البريد الإلكتروني.',
    fr: "Si vous n'avez pas demandé de réinitialisation de mot de passe, veuillez ignorer cet e-mail.",
    ru: 'Если вы не запрашивали сброс пароля, пожалуйста, проигнорируйте это письмо.',
    zh: '如果您没有请求密码重置，请忽略此邮件。',
    es: 'Si no solicitaste un restablecimiento de contraseña, por favor ignora este correo.',
    hi: 'यदि आपने पासवर्ड रीसेट का अनुरोध नहीं किया है, तो कृपया इस ईमेल को नजरअंदाज करें।',
    cz: 'Pokud jste nepožádali o resetování hesla, prosím ignorujte tento e-mail.',
    nl: 'Als u geen wachtwoord reset heeft aangevraagd, negeer deze e-mail dan.',
    de: 'Falls Sie keine Passwort-Zurücksetzung angefordert haben, ignorieren Sie bitte diese E-Mail.',
  };

  const subject = subjects[lang];
  
  const content = `<h1>${subject}</h1>
      
      <p class="greeting">${COMMON_TRANSLATIONS.hello[lang]} ${fullName},</p>
      
      <p>${instruction[lang]}</p>
      
      <p class="otp-code"><strong>Reset Token: ${resetToken}</strong></p>
      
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
  getPasswordResetEmailContent
};
