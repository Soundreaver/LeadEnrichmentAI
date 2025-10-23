const { scrapeWebsiteWithDepth } = require('../services/scrapers/companyWebsiteScraper');
const cache = require('../services/cache/cacheService');
const logger = require('../utils/logger');

/**
 * Scrape a website
 * @route GET /api/scrape/website
 */
async function scrapeWebsite(req, res, next) {
  try {
    const { url, depth = 2 } = req.query;

    logger.info(`Website scrape request for: ${url} with depth: ${depth}`);

    // Check cache
    const cacheKey = cache.getWebsiteCacheKey(url);
    const cached = cache.get(cacheKey);
    
    if (cached) {
      logger.info(`Returning cached data for: ${url}`);
      return res.json({ ...cached, cached: true });
    }

    // Scrape website
    const data = await scrapeWebsiteWithDepth(url, parseInt(depth));

    // Cache result if successful
    if (data.success) {
      cache.set(cacheKey, data);
    }

    res.json(data);
  } catch (error) {
    logger.error('Error in scrapeWebsite:', error);
    next(error);
  }
}

module.exports = {
  scrapeWebsite,
};
