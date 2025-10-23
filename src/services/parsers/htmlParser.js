const cheerio = require('cheerio');
const { cleanText, isLikelyPersonName } = require('../../utils/helpers');
const { extractEmails, extractMailtoEmails } = require('../extractors/emailExtractor');
const { extractPhones, extractTelLinks } = require('../extractors/phoneExtractor');
const { extractSocialLinks } = require('../extractors/socialLinkExtractor');

/**
 * Parse HTML and extract basic metadata
 * @param {string} html - HTML content
 * @param {string} url - URL of the page
 * @returns {Object} - Parsed metadata
 */
function parseMetadata(html, url) {
  const $ = cheerio.load(html);

  return {
    title: $('title').text().trim() || null,
    description: $('meta[name="description"]').attr('content') || 
                 $('meta[property="og:description"]').attr('content') || 
                 null,
    keywords: $('meta[name="keywords"]').attr('content')?.split(',').map(k => k.trim()) || [],
    ogImage: $('meta[property="og:image"]').attr('content') || null,
    siteName: $('meta[property="og:site_name"]').attr('content') || null,
    url: url,
  };
}

/**
 * Extract contact information from HTML
 * @param {string} html - HTML content
 * @returns {Object} - Contact information
 */
function parseContactInfo(html) {
  const $ = cheerio.load(html);
  const text = $.text();

  // Extract emails
  const textEmails = extractEmails(text);
  const mailtoEmails = extractMailtoEmails($);
  const emails = [...new Set([...textEmails, ...mailtoEmails])];

  // Extract phones
  const textPhones = extractPhones(text);
  const telPhones = extractTelLinks($);
  const phones = [...new Set([...textPhones, ...telPhones])];

  // Extract addresses (look for common patterns)
  const addresses = [];
  const addressSelectors = [
    '[class*="address"]',
    '[id*="address"]',
    '[itemprop="address"]',
    'address',
  ];

  addressSelectors.forEach(selector => {
    $(selector).each((i, elem) => {
      const address = cleanText($(elem).text());
      if (address && address.length > 10) {
        addresses.push(address);
      }
    });
  });

  // Extract social links
  const socialLinks = extractSocialLinks($, html);

  return {
    emails: emails.slice(0, 10), // Limit to 10
    phones: phones.slice(0, 5),  // Limit to 5
    addresses: [...new Set(addresses)].slice(0, 3), // Limit to 3
    socialLinks,
  };
}

/**
 * Find common page URLs
 * @param {Object} $ - Cheerio object
 * @param {string} baseUrl - Base URL of the site
 * @returns {Object} - Common page URLs
 */
function findCommonPages($, baseUrl) {
  const pages = {
    about: null,
    contact: null,
    team: null,
    careers: null,
    blog: null,
  };

  const patterns = {
    about: /\b(about|who-we-are|company|our-story)\b/i,
    contact: /\b(contact|reach-us|get-in-touch)\b/i,
    team: /\b(team|people|leadership|our-team|staff)\b/i,
    careers: /\b(careers|jobs|work-with-us|join-us)\b/i,
    blog: /\b(blog|news|insights|articles)\b/i,
  };

  $('a[href]').each((i, elem) => {
    const href = $(elem).attr('href');
    const text = $(elem).text().toLowerCase();
    
    if (!href) return;

    // Normalize URL
    let url = href;
    if (href.startsWith('/')) {
      url = new URL(href, baseUrl).href;
    } else if (!href.startsWith('http')) {
      return; // Skip relative URLs without /
    }

    // Check against patterns
    for (const [type, pattern] of Object.entries(patterns)) {
      if (!pages[type] && (pattern.test(href) || pattern.test(text))) {
        pages[type] = url;
      }
    }
  });

  return pages;
}

/**
 * Extract company name from page
 * @param {Object} $ - Cheerio object
 * @returns {string|null} - Company name
 */
function extractCompanyName($) {
  // Try meta tags first (most reliable)
  const ogSiteName = $('meta[property="og:site_name"]').attr('content');
  if (ogSiteName && ogSiteName.length < 50) {
    return cleanText(ogSiteName);
  }

  const appName = $('meta[name="application-name"]').attr('content');
  if (appName && appName.length < 50) {
    return cleanText(appName);
  }

  // Try title tag, but clean it heavily
  const title = $('title').text();
  if (title) {
    let name = cleanText(title);
    
    // Remove common patterns
    name = name
      .split('|')[0]  // Take before pipe
      .split('-')[0]  // Take before dash
      .split('–')[0]  // Take before en-dash
      .split('—')[0]  // Take before em-dash
      .split(':')[0]  // Take before colon
      .trim();

    // Remove common suffixes
    name = name.replace(/\s+(Home|Homepage|Official Site|Website)$/i, '');
    
    if (name && name.length > 0 && name.length < 50 && !/^Welcome/.test(name)) {
      return name;
    }
  }

  // Try first h1, but only if it's short
  const h1 = $('h1').first().text();
  if (h1) {
    const name = cleanText(h1);
    if (name.length > 0 && name.length < 50 && !name.includes('\n')) {
      return name;
    }
  }

  return null;
}

/**
 * Detect technologies used on the page
 * @param {string} html - HTML content
 * @returns {Array<string>} - Detected technologies
 */
function detectTechnologies(html) {
  const technologies = [];

  const patterns = {
    'WordPress': /<meta name="generator" content="WordPress/i,
    'Shopify': /cdn\.shopify\.com/i,
    'React': /react(-dom)?\.production\.min\.js/i,
    'Vue.js': /vue(\.min)?\.js/i,
    'Angular': /angular(\.min)?\.js/i,
    'jQuery': /jquery(-[0-9.]+)?(\.min)?\.js/i,
    'Bootstrap': /bootstrap(\.min)?\.css/i,
    'Tailwind CSS': /tailwindcss/i,
    'Next.js': /__NEXT_DATA__/i,
    'Gatsby': /___gatsby/i,
    'Cloudflare': /cloudflare/i,
    'Google Analytics': /google-analytics\.com\/analytics\.js/i,
    'Google Tag Manager': /googletagmanager\.com\/gtm\.js/i,
    'Stripe': /js\.stripe\.com/i,
    'Intercom': /widget\.intercom\.io/i,
  };

  for (const [tech, pattern] of Object.entries(patterns)) {
    if (pattern.test(html)) {
      technologies.push(tech);
    }
  }

  return technologies;
}

/**
 * Extract structured data (JSON-LD)
 * @param {Object} $ - Cheerio object
 * @returns {Array<Object>} - Structured data objects
 */
function extractStructuredData($) {
  const structuredData = [];

  $('script[type="application/ld+json"]').each((i, elem) => {
    try {
      const data = JSON.parse($(elem).html());
      structuredData.push(data);
    } catch (error) {
      // Invalid JSON, skip
    }
  });

  return structuredData;
}

/**
 * Parse HTML for company information
 * @param {string} html - HTML content
 * @param {string} url - Page URL
 * @returns {Object} - Company information
 */
function parseCompanyInfo(html, url) {
  const $ = cheerio.load(html);

  const metadata = parseMetadata(html, url);
  const contact = parseContactInfo(html);
  const commonPages = findCommonPages($, url);
  const technologies = detectTechnologies(html);
  const structuredData = extractStructuredData($);

  // Extract company name using improved logic
  let companyName = extractCompanyName($);
  
  // Fallback to structured data
  if (!companyName && structuredData.length > 0) {
    const org = structuredData.find(d => d['@type'] === 'Organization');
    if (org?.name) {
      companyName = org.name;
    }
  }

  return {
    name: companyName,
    description: metadata.description,
    metadata,
    contact,
    pages: commonPages,
    technologies,
    structuredData,
  };
}

module.exports = {
  parseMetadata,
  parseContactInfo,
  findCommonPages,
  detectTechnologies,
  extractStructuredData,
  parseCompanyInfo,
};
