const { normalizeLanguage, getTeamLabel, getTeamTail, COMMON_TRANSLATIONS } = require('./helpers');

/**
 * Generate waitlist approval with signup link email content
 * @param {Object} params - Email parameters
 * @param {string} params.fullName - User's full name
 * @param {string} params.email - User's email
 * @param {string} params.signupLink - Signup link
 * @param {number} params.tokenExpiry - Token expiry in days
 * @param {string} params.language - Language code
 * @param {string} params.appName - Application name
 * @returns {Object} Email subject and HTML content
 */
function getWaitlistApprovalWithSignupLinkEmailContent({ 
  fullName, 
  email: _email, 
  signupLink, 
  tokenExpiry, 
  language, 
  appName: _appName
}) {
  const lang = normalizeLanguage(language);
  
  const subjects = {
    en: 'You\'re Approved! Complete Your Signup',
    ar: 'تمت الموافقة! أكمل التسجيل',
    fr: 'Vous êtes approuvé! Complétez votre inscription',
    ru: 'Вы одобрены! Завершите регистрацию',
    zh: '您已获批准！完成您的注册',
    es: '¡Aprobado! Completa tu registro',
    hi: 'आप स्वीकृत हैं! अपना साइन अप पूरा करें',
    cz: 'Jste schváleni! Dokončete registraci',
    nl: 'U bent goedgekeurd! Voltooi uw aanmelding',
    de: 'Sie sind genehmigt! Schließen Sie Ihre Anmeldung ab',
  };
  
  const congratulations = {
    en: 'Great news! Your waitlist application has been approved.',
    ar: 'أخبار رائعة! تمت الموافقة على طلبك في قائمة الانتظار.',
    fr: 'Bonne nouvelle ! Votre demande d\'inscription sur la liste d\'attente a été approuvée.',
    ru: 'Отличные новости! Ваша заявка из списка ожидания одобрена.',
    zh: '好消息！您的候补名单申请已获批准。',
    es: '¡Buenas noticias! Tu solicitud de lista de espera ha sido aprobada.',
    hi: 'बढ़िया खबर! आपका प्रतीक्षा सूची आवेदन स्वीकृत हो गया है।',
    cz: 'Skvělé zprávy! Vaše žádost z čekacího seznamu byla schválena.',
    nl: 'Goed nieuws! Uw wachtlijstverzoek is goedgekeurd.',
    de: 'Großartige Neuigkeiten! Ihre Wartelistenanmeldung wurde genehmigt.',
  };

  const instructions = {
    en: 'Click the button below to complete your account setup. You\'ll only need to create a password - your email is already confirmed.',
    ar: 'انقر على الزر أدناه لإكمال إعداد حسابك. ستحتاج فقط إلى إنشاء كلمة مرور - تم تأكيد بريدك الإلكتروني بالفعل.',
    fr: 'Cliquez sur le bouton ci-dessous pour terminer la configuration de votre compte. Vous n\'aurez qu\'à créer un mot de passe - votre email est déjà confirmé.',
    ru: 'Нажмите кнопку ниже, чтобы завершить настройку учетной записи. Вам нужно только создать пароль - ваш email уже подтвержден.',
    zh: '点击下面的按钮完成您的账户设置。您只需创建密码 - 您的电子邮件已确认。',
    es: 'Haz clic en el botón de abajo para completar la configuración de tu cuenta. Solo necesitarás crear una contraseña - tu correo electrónico ya está confirmado.',
    hi: 'अपना खाता सेटअप पूरा करने के लिए नीचे बटन पर क्लिक करें। आपको केवल एक पासवर्ड बनाने की आवश्यकता होगी - आपका ईमेल पहले से ही पुष्टि हो गया है।',
    cz: 'Klikněte na tlačítko níže a dokončete nastavení svého účtu. Budete muset pouze vytvořit heslo - váš email je již potvrzen.',
    nl: 'Klik op de knop hieronder om uw account in te stellen. U hoeft alleen een wachtwoord aan te maken - uw e-mail is al bevestigd.',
    de: 'Klicken Sie auf die Schaltfläche unten, um Ihr Konto einzurichten. Sie müssen nur ein Passwort erstellen - Ihre E-Mail ist bereits bestätigt.',
  };

  const buttonText = {
    en: 'Complete Signup',
    ar: 'إكمال التسجيل',
    fr: 'Terminer l\'inscription',
    ru: 'Завершить регистрацию',
    zh: '完成注册',
    es: 'Completar Registro',
    hi: 'साइन अप पूरा करें',
    cz: 'Dokončit registraci',
    nl: 'Aanmelding voltooien',
    de: 'Anmeldung abschließen',
  };

  const linkExpiry = {
    en: `This link will expire in ${tokenExpiry} days.`,
    ar: `ستنتهي صلاحية هذا الرابط خلال ${tokenExpiry} أيام.`,
    fr: `Ce lien expirera dans ${tokenExpiry} jours.`,
    ru: `Эта ссылка истечет через ${tokenExpiry} дней.`,
    zh: `此链接将在 ${tokenExpiry} 天后过期。`,
    es: `Este enlace expirará en ${tokenExpiry} días.`,
    hi: `यह लिंक ${tokenExpiry} दिनों में समाप्त हो जाएगा।`,
    cz: `Tento odkaz vyprší za ${tokenExpiry} dní.`,
    nl: `Deze link verloopt over ${tokenExpiry} dagen.`,
    de: `Dieser Link läuft in ${tokenExpiry} Tagen ab.`,
  };

  const alternativeText = {
    en: 'If the button doesn\'t work, copy and paste this link:',
    ar: 'إذا لم يعمل الزر، انسخ هذا الرابط والصقه:',
    fr: 'Si le bouton ne fonctionne pas, copiez et collez ce lien:',
    ru: 'Если кнопка не работает, скопируйте и вставьте эту ссылку:',
    zh: '如果按钮不起作用，请复制并粘贴此链接：',
    es: 'Si el botón no funciona, copia y pega este enlace:',
    hi: 'यदि बटन काम नहीं करता है, तो इस लिंक को कॉपी करें और पेस्ट करें:',
    cz: 'Pokud tlačítko nefunguje, zkopírujte a vložte tento odkaz:',
    nl: 'Als de knop niet werkt, kopieer en plak deze link:',
    de: 'Wenn die Schaltfläche nicht funktioniert, kopieren Sie diesen Link:',
  };

  const securityNote = {
    en: 'For security reasons, do not share this link with anyone.',
    ar: 'لأسباب أمنية، لا تشارك هذا الرابط مع أي شخص.',
    fr: 'Pour des raisons de sécurité, ne partagez pas ce lien.',
    ru: 'По соображениям безопасности не передавайте эту ссылку никому.',
    zh: '出于安全原因，请勿与任何人分享此链接。',
    es: 'Por razones de seguridad, no compartas este enlace con nadie.',
    hi: 'सुरक्षा कारणों से, इस लिंक को किसी के साथ साझा न करें।',
    cz: 'Z bezpečnostních důvodů nesdílejte tento odkaz s nikým.',
    nl: 'Om veiligheidsredenen, deel deze link met niemand.',
    de: 'Aus Sicherheitsgründen teilen Sie diesen Link nicht.',
  };

  const subject = subjects[lang];
  const _teamLabel = getTeamLabel(lang);
  const _teamTail = getTeamTail(lang);

  const content = `<h1>${subject}</h1>
      
      <p class="greeting">${COMMON_TRANSLATIONS.hello[lang]} ${fullName},</p>
      
      <p>${congratulations[lang]}</p>
      
      <p>${instructions[lang]}</p>
      
      <a href="${signupLink}" class="cta-button">${buttonText[lang]}</a>
      
      <p>${linkExpiry[lang]}</p>
      
      <p>${alternativeText[lang]}<br><span style="color: #666; font-size: 13px; word-break: break-all;">${signupLink}</span></p>
      
      <p>${securityNote[lang]}</p>
      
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
    
    .cta-button {
      display: inline-block;
      padding: 12px 30px;
      background-color: #8b7355;
      color: #ffffff;
      text-decoration: none;
      border-radius: 5px;
      font-size: 16px;
      font-weight: bold;
      margin: 20px 0;
    }
    
    .cta-button:hover {
      background-color: #6d5a43;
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
  getWaitlistApprovalWithSignupLinkEmailContent
};
