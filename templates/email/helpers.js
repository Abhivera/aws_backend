const SUPPORTED_LANGS = ['en', 'ar', 'fr', 'ru', 'zh', 'es', 'hi', 'cz', 'nl', 'de'];

/**
 * Normalize language code to supported format
 * @param {string} lang - Language code
 * @returns {string} Normalized language code
 */
function normalizeLanguage(lang) {
  if (!lang || typeof lang !== 'string') return 'en';
  const normalized = lang.trim().slice(0, 2).toLowerCase();
  return SUPPORTED_LANGS.includes(normalized) ? normalized : 'en';
}


/**
 * Get team label based on language
 * @param {string} lang - Language code
 * @returns {string} Team label
 */
function getTeamLabel(lang) {
  return lang === 'ar' ? 'فريق' : 
         lang === 'ru' ? 'Команда' :
         lang === 'zh' ? '团队' :
         lang === 'es' ? 'El' :
         lang === 'hi' ? 'टीम' :
         lang === 'cz' ? 'Tým' :
         lang === 'nl' ? 'Het' :
         lang === 'de' ? 'Das' :
         'The';
}

/**
 * Get team tail based on language
 * @param {string} lang - Language code
 * @returns {string} Team tail
 */
function getTeamTail(lang) {
  return lang === 'ar' ? '' : 
         lang === 'ru' ? '' :
         lang === 'zh' ? '' :
         lang === 'es' ? ' equipo' :
         lang === 'hi' ? '' :
         lang === 'cz' ? '' :
         lang === 'nl' ? ' team' :
         lang === 'de' ? ' Team' :
         ' Team';
}


/**
 * Common translations for all templates
 */
const COMMON_TRANSLATIONS = {
  hello: {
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
  },
  regards: {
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
  },
  contact: {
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
  }
};

module.exports = {
  SUPPORTED_LANGS,
  normalizeLanguage,
  getTeamLabel,
  getTeamTail,
  COMMON_TRANSLATIONS
};
