const { normalizeLanguage, getTeamLabel, getTeamTail, COMMON_TRANSLATIONS } = require('./helpers');

/**
 * Generate welcome email content
 * @param {Object} params - Email parameters
 * @param {string} params.fullName - User's full name
 * @param {string} params.language - Language code
 * @param {string} params.appName - Application name
 * @returns {Object} Email subject and HTML content
 */
function getWelcomeEmailContent({ fullName, language, appName: _appName }) {
  const lang = normalizeLanguage(language);
  
  const subjects = {
    en: 'Welcome to Our Platform!',
    ar: 'مرحبًا بك في منصتنا!',
    fr: 'Bienvenue sur notre plateforme !',
    ru: 'Добро пожаловать на нашу платформу!',
    zh: '欢迎来到我们的平台！',
    es: '¡Bienvenido a nuestra plataforma!',
    hi: 'हमारे प्लेटफॉर्म में आपका स्वागत है!',
    cz: 'Vítejte na naší platformě!',
    nl: 'Welkom op ons platform!',
    de: 'Willkommen auf unserer Plattform!',
  };
  
  const welcome = {
    en: 'Welcome to our platform! We are excited to have you on board.',
    ar: 'مرحبًا بك في منصتنا! نحن متحمسون لانضمامك إلينا.',
    fr: 'Bienvenue sur notre plateforme ! Nous sommes ravis de vous compter parmi nous.',
    ru: 'Добро пожаловать на нашу платформу! Мы рады, что вы с нами.',
    zh: '欢迎来到我们的平台！我们很高兴您的加入。',
    es: '¡Bienvenido a nuestra plataforma! Estamos emocionados de tenerte a bordo.',
    hi: 'हमारे प्लेटफॉर्म में आपका स्वागत है! हमें आपके साथ होने की खुशी है।',
    cz: 'Vítejte na naší platformě! Jsme nadšeni, že jste s námi.',
    nl: 'Welkom op ons platform! We zijn blij dat u bij ons bent.',
    de: 'Willkommen auf unserer Plattform! Wir freuen uns, Sie an Bord zu haben.',
  };
  
  const explore = {
    en: 'Feel free to explore all the features we have to offer.',
    ar: 'لا تتردد في استكشاف جميع الميزات التي نقدمها.',
    fr: "N'hésitez pas à explorer toutes les fonctionnalités que nous avons à offrir.",
    ru: 'Не стесняйтесь исследовать все функции, которые мы предлагаем.',
    zh: '请随时探索我们提供的所有功能。',
    es: 'Siéntete libre de explorar todas las características que tenemos para ofrecer.',
    hi: 'हमारे पास उपलब्ध सभी सुविधाओं का पता लगाने के लिए स्वतंत्र महसूस करें।',
    cz: 'Neváhejte prozkoumat všechny funkce, které nabízíme.',
    nl: 'Voel je vrij om alle functies die wij te bieden hebben te verkennen.',
    de: 'Fühlen Sie sich frei, alle Funktionen zu erkunden, die wir zu bieten haben.',
  };

  const subject = subjects[lang];
  const _teamLabel = getTeamLabel(lang);
  const _teamTail = getTeamTail(lang);

  const content = `<h1>${subject}</h1>
      
      <p class="greeting">${COMMON_TRANSLATIONS.hello[lang]} ${fullName},</p>
      
      <p>${welcome[lang]}</p>
      
      <p>${explore[lang]}</p>
      
      <p>${COMMON_TRANSLATIONS.contact[lang]}</p>
      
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
  getWelcomeEmailContent
};
