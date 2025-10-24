const { normalizeLanguage } = require('./helpers');

function getAccessRestorationEmailContent({ fullName, language, appName: _appName }) {
  const lang = normalizeLanguage(language);
  
  const subjects = {
    en: 'Access Restored',
    ar: 'تم استعادة الوصول',
    fr: 'Accès restauré',
    ru: 'Доступ восстановлен',
    zh: '访问已恢复',
    es: 'Acceso restaurado',
    hi: 'पहुंच बहाल',
    cz: 'Přístup obnoven',
    nl: 'Toegang Hersteld',
    de: 'Zugang Wiederhergestellt',
  };
  
  const hello = { 
    en: 'Hello', 
    ar: 'مرحبًا', 
    fr: 'Bonjour',
    ru: 'Привет',
    zh: '你好',
    es: 'Hola',
    hi: 'नमस्ते',
    cz: 'Ahoj',
    nl: 'Hallo',
    de: 'Hallo',
  };
  
  const restored = {
    en: 'Great news! Your access to our platform has been restored.',
    ar: 'أخبار رائعة! تم استعادة وصولك إلى منصتنا.',
    fr: 'Excellente nouvelle ! Votre accès à notre plateforme a été restauré.',
    ru: 'Отличные новости! Ваш доступ к нашей платформе был восстановлен.',
    zh: '好消息！您对我们平台的访问权限已恢复。',
    es: '¡Excelentes noticias! Tu acceso a nuestra plataforma ha sido restaurado.',
    hi: 'बहुत बढ़िया खबर! हमारे प्लेटफॉर्म तक आपकी पहुंच बहाल कर दी गई है।',
    cz: 'Skvělé zprávy! Váš přístup k naší platformě byl obnoven.',
    nl: 'Geweldig nieuws! Uw toegang tot ons platform is hersteld.',
    de: 'Großartige Neuigkeiten! Ihr Zugang zu unserer Plattform wurde wiederhergestellt.',
  };
  
  const contact = {
    en: "If you have any questions, please don't hesitate to contact us.",
    ar: 'إذا كانت لديك أي أسئلة، فلا تتردد في الاتصال بنا.',
    fr: "Si vous avez des questions, n'hésitez pas à nous contacter.",
    ru: 'Если у вас есть вопросы, пожалуйста, не стесняйтесь обращаться к нам.',
    zh: '如果您有任何问题，请随时与我们联系。',
    es: 'Si tienes alguna pregunta, no dudes en contactarnos.',
    hi: 'यदि आपके कोई प्रश्न हैं, तो कृपया हमसे संपर्क करने में संकोच न करें।',
    cz: 'Pokud máte jakékoli otázky, neváhejte nás kontaktovat.',
    nl: 'Als u vragen heeft, aarzel dan niet om contact met ons op te nemen.',
    de: 'Falls Sie Fragen haben, zögern Sie nicht, uns zu kontaktieren.',
  };
  
  const regards = { 
    en: 'Best regards,', 
    ar: 'مع أطيب التحيات،', 
    fr: 'Cordialement,',
    ru: 'С наилучшими пожеланиями,',
    zh: '此致敬礼，',
    es: 'Saludos cordiales,',
    hi: 'सादर,',
    cz: 'S pozdravem,',
    nl: 'Met vriendelijke groet,',
    de: 'Mit freundlichen Grüßen,',
  };

  const subject = subjects[lang];
  const _teamLabel = lang === 'ar' ? 'فريق' : 
                   lang === 'ru' ? 'Команда' :
                   lang === 'zh' ? '团队' :
                   lang === 'es' ? 'El' :
                   lang === 'hi' ? 'टीम' :
                   lang === 'cz' ? 'Tým' :
                   lang === 'nl' ? 'Het' :
                   lang === 'de' ? 'Das' :
                   'The';
  const _teamTail = lang === 'ar' ? '' : 
                  lang === 'ru' ? '' :
                  lang === 'zh' ? '' :
                  lang === 'es' ? ' equipo' :
                  lang === 'hi' ? '' :
                  lang === 'cz' ? '' :
                  lang === 'nl' ? ' team' :
                  lang === 'de' ? ' Team' :
                  ' Team';

  const content = `<h1>${subject}</h1>
      
      <p class="greeting">${hello[lang]} ${fullName},</p>
      
      <p>${restored[lang]}</p>
      
      <p>${contact[lang]}</p>
      
      <div class="signature">
        <p>${regards[lang]}</p>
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
      <img src="https://d1bdc51i9wxf83.cloudfront.net/email_logo.png" alt="App Demo" class="logo">
    </div>

    
    <!-- Hero Image -->
    <img src="https://d1bdc51i9wxf83.cloudfront.net/email_image.webp" alt="App Demo" class="hero-image">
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
  getAccessRestorationEmailContent,
};
