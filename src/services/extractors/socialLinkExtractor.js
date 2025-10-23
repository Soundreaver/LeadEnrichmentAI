const { removeDuplicates } = require('../../utils/helpers');
const config = require('../../config');

/**
 * Extract social media links from HTML
 * @param {Object} $ - Cheerio object
 * @param {string} html - HTML content
 * @returns {Object} - Social media links
 */
function extractSocialLinks($, html) {
  if (!config.extraction.extractSocialLinks) return {};

  const socialPatterns = {
    twitter: [
      /twitter\.com\/([a-zA-Z0-9_]{1,15})/gi,
      /x\.com\/([a-zA-Z0-9_]{1,15})/gi,
    ],
    linkedin: [
      /linkedin\.com\/company\/([a-zA-Z0-9-]+)/gi,
      /linkedin\.com\/in\/([a-zA-Z0-9-]+)/gi,
    ],
    facebook: [
      /facebook\.com\/([a-zA-Z0-9.]+)/gi,
      /fb\.com\/([a-zA-Z0-9.]+)/gi,
    ],
    github: [
      /github\.com\/([a-zA-Z0-9-]+)/gi,
    ],
    instagram: [
      /instagram\.com\/([a-zA-Z0-9._]+)/gi,
    ],
    youtube: [
      /youtube\.com\/(channel|c|user)\/([a-zA-Z0-9_-]+)/gi,
      /youtube\.com\/@([a-zA-Z0-9_-]+)/gi,
    ],
    medium: [
      /medium\.com\/@([a-zA-Z0-9_-]+)/gi,
    ],
  };

  const socialLinks = {};
  
  // Extract from anchor tags
  $('a[href]').each((i, elem) => {
    const href = $(elem).attr('href');
    if (!href) return;

    for (const [platform, patterns] of Object.entries(socialPatterns)) {
      for (const pattern of patterns) {
        const match = href.match(pattern);
        if (match) {
          // Clean and normalize URL
          let url = href.startsWith('http') ? href : `https://${href}`;
          url = url.split('?')[0]; // Remove query params
          url = url.replace(/\/$/, ''); // Remove trailing slash
          
          if (!socialLinks[platform]) {
            socialLinks[platform] = url;
          }
          break;
        }
      }
    }
  });

  // Also search in raw HTML for patterns not in anchor tags
  if (html) {
    for (const [platform, patterns] of Object.entries(socialPatterns)) {
      if (socialLinks[platform]) continue; // Skip if already found
      
      for (const pattern of patterns) {
        const matches = html.match(pattern);
        if (matches && matches[0]) {
          let url = matches[0];
          if (!url.startsWith('http')) {
            url = `https://${url}`;
          }
          url = url.split('?')[0];
          url = url.replace(/\/$/, '');
          socialLinks[platform] = url;
          break;
        }
      }
    }
  }

  return socialLinks;
}

/**
 * Extract all social links from text/HTML using regex
 * @param {string} content - Content to extract from
 * @returns {Object} - Social media links
 */
function extractSocialLinksFromText(content) {
  if (!content || !config.extraction.extractSocialLinks) return {};

  const socialPatterns = {
    twitter: /https?:\/\/(www\.)?(twitter|x)\.com\/[a-zA-Z0-9_]{1,15}/gi,
    linkedin: /https?:\/\/(www\.)?linkedin\.com\/(company|in)\/[a-zA-Z0-9-]+/gi,
    facebook: /https?:\/\/(www\.)?(facebook|fb)\.com\/[a-zA-Z0-9.]+/gi,
    github: /https?:\/\/(www\.)?github\.com\/[a-zA-Z0-9-]+/gi,
    instagram: /https?:\/\/(www\.)?instagram\.com\/[a-zA-Z0-9._]+/gi,
    youtube: /https?:\/\/(www\.)?youtube\.com\/(channel|c|user|@)[\/a-zA-Z0-9_-]+/gi,
    medium: /https?:\/\/(www\.)?medium\.com\/@[a-zA-Z0-9_-]+/gi,
  };

  const socialLinks = {};

  for (const [platform, pattern] of Object.entries(socialPatterns)) {
    const matches = content.match(pattern);
    if (matches && matches[0]) {
      // Get the first match and clean it
      let url = matches[0];
      url = url.split('?')[0]; // Remove query params
      url = url.replace(/\/$/, ''); // Remove trailing slash
      socialLinks[platform] = url;
    }
  }

  return socialLinks;
}

/**
 * Validate social media URL
 * @param {string} url - URL to validate
 * @param {string} platform - Platform name
 * @returns {boolean} - Whether URL is valid for platform
 */
function validateSocialUrl(url, platform) {
  if (!url) return false;

  const patterns = {
    twitter: /^https?:\/\/(www\.)?(twitter|x)\.com\/[a-zA-Z0-9_]{1,15}\/?$/,
    linkedin: /^https?:\/\/(www\.)?linkedin\.com\/(company|in)\/[a-zA-Z0-9-]+\/?$/,
    facebook: /^https?:\/\/(www\.)?(facebook|fb)\.com\/[a-zA-Z0-9.]+\/?$/,
    github: /^https?:\/\/(www\.)?github\.com\/[a-zA-Z0-9-]+\/?$/,
    instagram: /^https?:\/\/(www\.)?instagram\.com\/[a-zA-Z0-9._]+\/?$/,
    youtube: /^https?:\/\/(www\.)?youtube\.com\/(channel|c|user|@)[\/a-zA-Z0-9_-]+\/?$/,
    medium: /^https?:\/\/(www\.)?medium\.com\/@[a-zA-Z0-9_-]+\/?$/,
  };

  const pattern = patterns[platform];
  return pattern ? pattern.test(url) : false;
}

/**
 * Normalize social media URL
 * @param {string} url - URL to normalize
 * @param {string} platform - Platform name
 * @returns {string} - Normalized URL
 */
function normalizeSocialUrl(url, platform) {
  if (!url) return null;

  // Remove protocol and www
  let normalized = url.replace(/^https?:\/\/(www\.)?/, '');
  
  // Remove trailing slash
  normalized = normalized.replace(/\/$/, '');
  
  // Add back https://
  normalized = `https://${normalized}`;
  
  // Platform-specific normalization
  if (platform === 'twitter') {
    normalized = normalized.replace('x.com', 'twitter.com');
  } else if (platform === 'facebook') {
    normalized = normalized.replace('fb.com', 'facebook.com');
  }
  
  return normalized;
}

module.exports = {
  extractSocialLinks,
  extractSocialLinksFromText,
  validateSocialUrl,
  normalizeSocialUrl,
};
