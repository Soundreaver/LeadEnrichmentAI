const express = require('express');
const router = express.Router();
const { validate } = require('../middleware/validator');
const { getCompanyData, enrichDomain } = require('../controllers/companyController');
const { scrapeWebsite } = require('../controllers/websiteController');
const { getPersonData } = require('../controllers/personController');

/**
 * @route GET /api/health
 * @desc Health check endpoint
 */
router.get('/health', (req, res) => {
  res.json({
    success: true,
    message: 'Web Scraper API is running',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    environment: process.env.NODE_ENV || 'development',
  });
});

/**
 * @route GET /api/scrape/company
 * @desc Scrape company information
 * @query {string} query - Company name or domain
 */
router.get('/scrape/company', validate('companyQuery'), getCompanyData);

/**
 * @route GET /api/scrape/website
 * @desc Scrape website with customizable depth
 * @query {string} url - Website URL
 * @query {number} [depth=2] - Crawl depth (1-3)
 */
router.get('/scrape/website', validate('websiteQuery'), scrapeWebsite);

/**
 * @route GET /api/scrape/person
 * @desc Scrape person information
 * @query {string} name - Person name
 * @query {string} company - Company domain
 */
router.get('/scrape/person', validate('personQuery'), getPersonData);

/**
 * @route GET /api/enrich/domain
 * @desc Enrich domain with additional information
 * @query {string} domain - Domain to enrich
 */
router.get('/enrich/domain', validate('domainQuery'), enrichDomain);

/**
 * @route GET /api/cache/stats
 * @desc Get cache statistics
 */
router.get('/cache/stats', (req, res) => {
  const cache = require('../services/cache/cacheService');
  const stats = cache.getStats();
  res.json({
    success: true,
    data: stats,
  });
});

/**
 * @route POST /api/cache/flush
 * @desc Flush all cache
 */
router.post('/cache/flush', (req, res) => {
  const cache = require('../services/cache/cacheService');
  cache.flush();
  res.json({
    success: true,
    message: 'Cache flushed successfully',
  });
});

module.exports = router;
