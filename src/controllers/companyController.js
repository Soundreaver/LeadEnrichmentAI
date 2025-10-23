const { aggregateCompanyData } = require('../services/aggregators/dataAggregator');
const cache = require('../services/cache/cacheService');
const logger = require('../utils/logger');
const { AppError } = require('../middleware/errorHandler');

/**
 * Get company data
 * @route GET /api/scrape/company
 */
async function getCompanyData(req, res, next) {
  try {
    const { query } = req.query;

    logger.info(`Company data request for: ${query}`);

    // Check cache
    const cacheKey = cache.getCompanyCacheKey(query);
    const cached = cache.get(cacheKey);
    
    if (cached) {
      logger.info(`Returning cached data for: ${query}`);
      return res.json({ ...cached, cached: true });
    }

    // Scrape and aggregate
    const data = await aggregateCompanyData(query);

    // Cache result if successful
    if (data.success) {
      cache.set(cacheKey, data);
    }

    res.json(data);
  } catch (error) {
    logger.error('Error in getCompanyData:', error);
    next(error);
  }
}

/**
 * Get enriched domain data
 * @route GET /api/enrich/domain
 */
async function enrichDomain(req, res, next) {
  try {
    const { domain } = req.query;

    logger.info(`Domain enrichment request for: ${domain}`);

    // Check cache
    const cacheKey = cache.getCompanyCacheKey(domain);
    const cached = cache.get(cacheKey);
    
    if (cached) {
      logger.info(`Returning cached data for: ${domain}`);
      return res.json({ ...cached, cached: true });
    }

    // Enrich domain
    const { enrichDomain: enrichDomainFunc } = require('../services/aggregators/dataAggregator');
    const data = await enrichDomainFunc(domain);

    // Cache result if successful
    if (data.success) {
      cache.set(cacheKey, data);
    }

    res.json(data);
  } catch (error) {
    logger.error('Error in enrichDomain:', error);
    next(error);
  }
}

module.exports = {
  getCompanyData,
  enrichDomain,
};
