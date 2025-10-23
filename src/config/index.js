require('dotenv').config();

module.exports = {
  // Server Configuration
  port: process.env.PORT || 3000,
  nodeEnv: process.env.NODE_ENV || 'development',

  // Scraping Configuration
  scraping: {
    userAgent: process.env.USER_AGENT || 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
    requestTimeout: parseInt(process.env.REQUEST_TIMEOUT) || 30000,
    maxCrawlDepth: parseInt(process.env.MAX_CRAWL_DEPTH) || 3,
    maxConcurrentRequests: parseInt(process.env.MAX_CONCURRENT_REQUESTS) || 5,
    requestDelayMs: parseInt(process.env.REQUEST_DELAY_MS) || 1000,
    respectRobotsTxt: process.env.RESPECT_ROBOTS_TXT !== 'false',
  },

  // Browser Configuration (for Puppeteer)
  browser: {
    headless: process.env.HEADLESS !== 'false',
    timeout: parseInt(process.env.BROWSER_TIMEOUT) || 60000,
    viewport: {
      width: parseInt(process.env.VIEWPORT_WIDTH) || 1920,
      height: parseInt(process.env.VIEWPORT_HEIGHT) || 1080,
    },
  },

  // Rate Limiting
  rateLimit: {
    windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS) || 900000, // 15 minutes
    maxRequests: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS) || 100,
  },

  // Caching
  cache: {
    enabled: process.env.CACHE_ENABLED !== 'false',
    ttlSeconds: parseInt(process.env.CACHE_TTL_SECONDS) || 86400, // 24 hours
    redisUrl: process.env.REDIS_URL || null,
  },

  // Proxy Configuration
  proxy: {
    enabled: process.env.USE_PROXY === 'true',
    url: process.env.PROXY_URL || null,
    rotate: process.env.ROTATE_PROXIES === 'true',
  },

  // Data Extraction
  extraction: {
    extractEmails: process.env.EXTRACT_EMAILS !== 'false',
    extractPhones: process.env.EXTRACT_PHONES !== 'false',
    extractSocialLinks: process.env.EXTRACT_SOCIAL_LINKS !== 'false',
    validateEmails: process.env.VALIDATE_EMAILS !== 'false',
  },

  // Anti-Detection
  antiDetection: {
    rotateUserAgents: process.env.ROTATE_USER_AGENTS === 'true',
    randomDelays: process.env.RANDOM_DELAYS === 'true',
    minDelayMs: parseInt(process.env.MIN_DELAY_MS) || 500,
    maxDelayMs: parseInt(process.env.MAX_DELAY_MS) || 2000,
  },
};
