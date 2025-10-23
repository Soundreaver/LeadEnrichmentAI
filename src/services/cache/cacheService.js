const NodeCache = require('node-cache');
const config = require('../../config');
const logger = require('../../utils/logger');

// Initialize in-memory cache
const cache = new NodeCache({
  stdTTL: config.cache.ttlSeconds,
  checkperiod: config.cache.ttlSeconds * 0.2,
  useClones: false,
});

/**
 * Get data from cache
 * @param {string} key - Cache key
 * @returns {*} - Cached data or undefined
 */
function get(key) {
  if (!config.cache.enabled) return undefined;
  
  try {
    const value = cache.get(key);
    if (value) {
      logger.debug(`Cache hit: ${key}`);
      return value;
    }
    logger.debug(`Cache miss: ${key}`);
    return undefined;
  } catch (error) {
    logger.error(`Cache get error: ${error.message}`);
    return undefined;
  }
}

/**
 * Set data in cache
 * @param {string} key - Cache key
 * @param {*} value - Data to cache
 * @param {number} ttl - Time to live in seconds (optional)
 * @returns {boolean} - Success status
 */
function set(key, value, ttl) {
  if (!config.cache.enabled) return false;
  
  try {
    const success = cache.set(key, value, ttl || config.cache.ttlSeconds);
    if (success) {
      logger.debug(`Cache set: ${key}`);
    }
    return success;
  } catch (error) {
    logger.error(`Cache set error: ${error.message}`);
    return false;
  }
}

/**
 * Delete data from cache
 * @param {string} key - Cache key
 * @returns {number} - Number of deleted entries
 */
function del(key) {
  if (!config.cache.enabled) return 0;
  
  try {
    const deleted = cache.del(key);
    logger.debug(`Cache delete: ${key}`);
    return deleted;
  } catch (error) {
    logger.error(`Cache delete error: ${error.message}`);
    return 0;
  }
}

/**
 * Clear all cache
 */
function flush() {
  if (!config.cache.enabled) return;
  
  try {
    cache.flushAll();
    logger.info('Cache flushed');
  } catch (error) {
    logger.error(`Cache flush error: ${error.message}`);
  }
}

/**
 * Get cache statistics
 * @returns {Object} - Cache stats
 */
function getStats() {
  return cache.getStats();
}

/**
 * Generate cache key for company query
 * @param {string} query - Company query
 * @returns {string} - Cache key
 */
function getCompanyCacheKey(query) {
  return `company:${query.toLowerCase()}`;
}

/**
 * Generate cache key for website query
 * @param {string} url - Website URL
 * @returns {string} - Cache key
 */
function getWebsiteCacheKey(url) {
  return `website:${url.toLowerCase()}`;
}

/**
 * Generate cache key for person query
 * @param {string} name - Person name
 * @param {string} company - Company domain
 * @returns {string} - Cache key
 */
function getPersonCacheKey(name, company) {
  return `person:${name.toLowerCase()}:${company.toLowerCase()}`;
}

module.exports = {
  get,
  set,
  del,
  flush,
  getStats,
  getCompanyCacheKey,
  getWebsiteCacheKey,
  getPersonCacheKey,
};
