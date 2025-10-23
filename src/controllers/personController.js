const { aggregatePersonData } = require('../services/aggregators/dataAggregator');
const cache = require('../services/cache/cacheService');
const logger = require('../utils/logger');

/**
 * Get person data
 * @route GET /api/scrape/person
 */
async function getPersonData(req, res, next) {
  try {
    const { name, company } = req.query;

    logger.info(`Person data request for: ${name} at ${company}`);

    // Check cache
    const cacheKey = cache.getPersonCacheKey(name, company);
    const cached = cache.get(cacheKey);
    
    if (cached) {
      logger.info(`Returning cached data for: ${name}`);
      return res.json({ ...cached, cached: true });
    }

    // Scrape and aggregate
    const data = await aggregatePersonData(name, company);

    // Cache result if successful
    if (data.success) {
      cache.set(cacheKey, data);
    }

    res.json(data);
  } catch (error) {
    logger.error('Error in getPersonData:', error);
    next(error);
  }
}

module.exports = {
  getPersonData,
};
