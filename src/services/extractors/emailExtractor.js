const validator = require('email-validator');
const { removeDuplicates } = require('../../utils/helpers');
const config = require('../../config');

/**
 * Extract emails from text or HTML
 * @param {string} content - Content to extract emails from
 * @returns {Array<string>} - Array of unique emails
 */
function extractEmails(content) {
  if (!content || !config.extraction.extractEmails) return [];

  // Enhanced email regex pattern
  const emailRegex = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}\b/g;
  
  const matches = content.match(emailRegex) || [];
  
  // Filter out common false positives and validate
  const validEmails = matches.filter(email => {
    // Remove common placeholders
    const lowerEmail = email.toLowerCase();
    if (
      lowerEmail.includes('example.com') ||
      lowerEmail.includes('test@') ||
      lowerEmail.includes('email@') ||
      lowerEmail.includes('user@') ||
      lowerEmail.includes('name@') ||
      lowerEmail.includes('your@') ||
      lowerEmail.includes('placeholder')
    ) {
      return false;
    }

    // Validate email format if enabled
    if (config.extraction.validateEmails) {
      return validator.validate(email);
    }

    return true;
  });

  return removeDuplicates(validEmails.map(e => e.toLowerCase()));
}

/**
 * Extract emails from mailto links in HTML
 * @param {Object} $ - Cheerio object
 * @returns {Array<string>} - Array of emails from mailto links
 */
function extractMailtoEmails($) {
  const emails = [];
  
  $('a[href^="mailto:"]').each((i, elem) => {
    const href = $(elem).attr('href');
    if (href) {
      const email = href.replace('mailto:', '').split('?')[0].trim();
      if (validator.validate(email)) {
        emails.push(email.toLowerCase());
      }
    }
  });

  return removeDuplicates(emails);
}

/**
 * Detect email pattern from a list of emails
 * @param {Array<string>} emails - List of emails
 * @returns {string|null} - Detected pattern
 */
function detectEmailPattern(emails) {
  if (!emails || emails.length === 0) return null;

  const patterns = {
    'firstname.lastname@domain': 0,
    'firstname@domain': 0,
    'firstnamelastname@domain': 0,
    'firstname_lastname@domain': 0,
    'flastname@domain': 0,
    'firstname.l@domain': 0,
    'lastname@domain': 0,
  };

  for (const email of emails) {
    const localPart = email.split('@')[0];
    
    if (localPart.includes('.') && localPart.split('.').length === 2) {
      patterns['firstname.lastname@domain']++;
    } else if (localPart.includes('_') && localPart.split('_').length === 2) {
      patterns['firstname_lastname@domain']++;
    } else if (localPart.length <= 10 && !localPart.includes('.') && !localPart.includes('_')) {
      if (localPart.length > 1) {
        patterns['firstname@domain']++;
      }
    }
  }

  // Find most common pattern
  let maxCount = 0;
  let detectedPattern = null;

  for (const [pattern, count] of Object.entries(patterns)) {
    if (count > maxCount) {
      maxCount = count;
      detectedPattern = pattern;
    }
  }

  return maxCount > 0 ? detectedPattern : null;
}

module.exports = {
  extractEmails,
  extractMailtoEmails,
  detectEmailPattern,
};
