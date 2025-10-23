const { removeDuplicates } = require('../../utils/helpers');
const config = require('../../config');

/**
 * Extract phone numbers from text
 * @param {string} content - Content to extract phone numbers from
 * @returns {Array<string>} - Array of unique phone numbers
 */
function extractPhones(content) {
  if (!content || !config.extraction.extractPhones) return [];

  const phonePatterns = [
    // US/International formats
    /\+?1?\s*\(?([0-9]{3})\)?[-.\s]?([0-9]{3})[-.\s]?([0-9]{4})/g,
    // International format with country code
    /\+([0-9]{1,3})\s*\(?([0-9]{1,4})\)?[-.\s]?([0-9]{1,4})[-.\s]?([0-9]{1,9})/g,
    // UK format
    /\+?44\s*\(?([0-9]{2,5})\)?[-.\s]?([0-9]{3,4})[-.\s]?([0-9]{3,4})/g,
    // Generic format
    /\b\d{3}[-.\s]?\d{3}[-.\s]?\d{4}\b/g,
  ];

  const phones = [];

  for (const pattern of phonePatterns) {
    const matches = content.match(pattern) || [];
    phones.push(...matches);
  }

  // Clean and format phone numbers
  const cleaned = phones.map(phone => {
    // Remove common separators but keep structure
    return phone.trim();
  });

  // Filter out likely false positives
  const valid = cleaned.filter(phone => {
    // Remove phones that are likely dates or IDs
    const digitsOnly = phone.replace(/\D/g, '');
    
    // Should have at least 10 digits
    if (digitsOnly.length < 10) return false;
    
    // Should not have more than 15 digits (max international)
    if (digitsOnly.length > 15) return false;
    
    // Should not be all same digit
    if (/^(\d)\1+$/.test(digitsOnly)) return false;
    
    return true;
  });

  return removeDuplicates(valid);
}

/**
 * Extract phones from tel links in HTML
 * @param {Object} $ - Cheerio object
 * @returns {Array<string>} - Array of phone numbers from tel links
 */
function extractTelLinks($) {
  const phones = [];
  
  $('a[href^="tel:"]').each((i, elem) => {
    const href = $(elem).attr('href');
    if (href) {
      const phone = href.replace('tel:', '').trim();
      phones.push(phone);
    }
  });

  return removeDuplicates(phones);
}

/**
 * Format phone number to standard format
 * @param {string} phone - Phone number to format
 * @returns {string} - Formatted phone number
 */
function formatPhone(phone) {
  if (!phone) return '';
  
  // Extract digits only
  const digits = phone.replace(/\D/g, '');
  
  // US format
  if (digits.length === 10) {
    return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`;
  }
  
  // US with country code
  if (digits.length === 11 && digits[0] === '1') {
    return `+1 (${digits.slice(1, 4)}) ${digits.slice(4, 7)}-${digits.slice(7)}`;
  }
  
  // International format
  if (digits.length > 11) {
    return `+${digits}`;
  }
  
  return phone;
}

module.exports = {
  extractPhones,
  extractTelLinks,
  formatPhone,
};
