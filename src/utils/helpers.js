const userAgents = require('user-agents');
const config = require('../config');

/**
 * Sleep for a specified duration
 * @param {number} ms - Milliseconds to sleep
 */
function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * Get a random delay between min and max
 */
function getRandomDelay() {
  const { minDelayMs, maxDelayMs } = config.antiDetection;
  return Math.floor(Math.random() * (maxDelayMs - minDelayMs + 1)) + minDelayMs;
}

/**
 * Get a random user agent
 */
function getRandomUserAgent() {
  if (config.antiDetection.rotateUserAgents) {
    const userAgent = new userAgents();
    return userAgent.toString();
  }
  return config.scraping.userAgent;
}

/**
 * Normalize a domain (remove www, protocol, trailing slash, etc.)
 * @param {string} domain - Domain or URL to normalize
 */
function normalizeDomain(domain) {
  if (!domain) return null;
  
  // Remove protocol
  let normalized = domain.replace(/^https?:\/\//, '');
  
  // Remove www
  normalized = normalized.replace(/^www\./, '');
  
  // Remove trailing slash and path
  normalized = normalized.split('/')[0];
  
  // Remove port
  normalized = normalized.split(':')[0];
  
  return normalized.toLowerCase();
}

/**
 * Extract domain from URL
 * @param {string} url - URL to extract domain from
 */
function extractDomain(url) {
  try {
    const urlObj = new URL(url.startsWith('http') ? url : `https://${url}`);
    return normalizeDomain(urlObj.hostname);
  } catch (error) {
    return normalizeDomain(url);
  }
}

/**
 * Check if a URL is valid
 * @param {string} url - URL to validate
 */
function isValidUrl(url) {
  try {
    new URL(url);
    return true;
  } catch (error) {
    return false;
  }
}

/**
 * Ensure URL has protocol
 * @param {string} url - URL to format
 */
function ensureProtocol(url) {
  if (!url) return null;
  if (url.startsWith('http://') || url.startsWith('https://')) {
    return url;
  }
  return `https://${url}`;
}

/**
 * Remove duplicates from array
 * @param {Array} arr - Array to deduplicate
 */
function removeDuplicates(arr) {
  return [...new Set(arr)];
}

/**
 * Clean and normalize text
 * @param {string} text - Text to clean
 */
function cleanText(text) {
  if (!text) return '';
  return text
    .replace(/\s+/g, ' ')  // Replace multiple spaces with single space
    .replace(/\n+/g, ' ')  // Replace newlines with space
    .trim();
}

/**
 * Retry a function with exponential backoff
 * @param {Function} fn - Function to retry
 * @param {number} maxRetries - Maximum number of retries
 * @param {number} delay - Initial delay in ms
 */
async function retryWithBackoff(fn, maxRetries = 3, delay = 1000) {
  for (let i = 0; i < maxRetries; i++) {
    try {
      return await fn();
    } catch (error) {
      if (i === maxRetries - 1) throw error;
      const waitTime = delay * Math.pow(2, i);
      await sleep(waitTime);
    }
  }
}

/**
 * Sanitize filename or path component
 * @param {string} str - String to sanitize
 */
function sanitizeFilename(str) {
  return str.replace(/[^a-zA-Z0-9-_]/g, '_').toLowerCase();
}

/**
 * Parse company name from domain
 * @param {string} domain - Domain to parse
 */
function parseCompanyNameFromDomain(domain) {
  const normalized = normalizeDomain(domain);
  if (!normalized) return null;
  
  // Remove TLD
  const parts = normalized.split('.');
  if (parts.length > 1) {
    parts.pop(); // Remove TLD
  }
  
  // Capitalize first letter
  const name = parts.join(' ');
  return name.charAt(0).toUpperCase() + name.slice(1);
}

/**
 * Check if a string is likely a person's name
 * @param {string} str - String to check
 */
function isLikelyPersonName(str) {
  if (!str || str.length < 2) return false;
  
  // Should have at least first and last name
  const parts = str.trim().split(/\s+/);
  if (parts.length < 2) return false;
  
  // Each part should start with capital letter
  for (const part of parts) {
    if (!/^[A-Z]/.test(part)) return false;
  }
  
  return true;
}

/**
 * Generate email patterns for a person at a domain
 * @param {string} firstName - First name
 * @param {string} lastName - Last name
 * @param {string} domain - Domain
 */
function generateEmailPatterns(firstName, lastName, domain) {
  if (!firstName || !lastName || !domain) return [];
  
  const f = firstName.toLowerCase();
  const l = lastName.toLowerCase();
  const d = normalizeDomain(domain);
  
  return [
    `${f}.${l}@${d}`,
    `${f}@${d}`,
    `${f}${l}@${d}`,
    `${f}_${l}@${d}`,
    `${f[0]}${l}@${d}`,
    `${f}.${l[0]}@${d}`,
    `${l}@${d}`,
  ];
}

/**
 * Calculate confidence score for extracted data
 * @param {Object} data - Data to calculate confidence for
 */
function calculateConfidence(data) {
  let score = 0;
  let total = 0;
  
  // Check various data fields
  if (data.name) { score += 1; total += 1; }
  if (data.email) { score += 1; total += 1; }
  if (data.phone) { score += 1; total += 1; }
  if (data.description) { score += 1; total += 1; }
  if (data.location) { score += 1; total += 1; }
  
  return total > 0 ? (score / total) * 100 : 0;
}

module.exports = {
  sleep,
  getRandomDelay,
  getRandomUserAgent,
  normalizeDomain,
  extractDomain,
  isValidUrl,
  ensureProtocol,
  removeDuplicates,
  cleanText,
  retryWithBackoff,
  sanitizeFilename,
  parseCompanyNameFromDomain,
  isLikelyPersonName,
  generateEmailPatterns,
  calculateConfidence,
};
