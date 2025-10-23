const axios = require('axios');
const cheerio = require('cheerio');
const robotsParser = require('robots-parser');
const config = require('../../config');
const logger = require('../../utils/logger');
const { sleep, getRandomDelay, ensureProtocol, normalizeDomain, retryWithBackoff } = require('../../utils/helpers');
const { parseCompanyInfo } = require('../parsers/htmlParser');
const { parseTeamMembers, enrichTeamMember } = require('../parsers/teamParser');

/**
 * Check robots.txt for a URL
 * @param {string} domain - Domain to check
 * @param {string} userAgent - User agent to check
 * @returns {Promise<boolean>} - Whether scraping is allowed
 */
async function checkRobotsTxt(domain, userAgent) {
  if (!config.scraping.respectRobotsTxt) return true;

  try {
    const robotsUrl = `https://${domain}/robots.txt`;
    const response = await axios.get(robotsUrl, {
      timeout: 5000,
      validateStatus: () => true, // Accept any status
    });

    if (response.status === 200) {
      const robots = robotsParser(robotsUrl, response.data);
      return robots.isAllowed('/', userAgent) !== false;
    }

    // If no robots.txt, allow scraping
    return true;
  } catch (error) {
    // If robots.txt fetch fails, allow scraping
    return true;
  }
}

/**
 * Fetch HTML content from a URL
 * @param {string} url - URL to fetch
 * @returns {Promise<string>} - HTML content
 */
async function fetchHtml(url) {
  const response = await axios.get(url, {
    timeout: config.scraping.requestTimeout,
    headers: {
      'User-Agent': config.scraping.userAgent,
      'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
      'Accept-Language': 'en-US,en;q=0.5',
      'Accept-Encoding': 'gzip, deflate, br',
      'DNT': '1',
      'Connection': 'keep-alive',
      'Upgrade-Insecure-Requests': '1',
    },
    maxRedirects: 5,
  });

  return response.data;
}

/**
 * Scrape a specific page from company website
 * @param {string} url - URL to scrape
 * @returns {Promise<Object|null>} - Scraped data or null
 */
async function scrapePage(url) {
  try {
    const html = await retryWithBackoff(() => fetchHtml(url), 3, 1000);
    return { html, url };
  } catch (error) {
    logger.debug(`Failed to scrape ${url}: ${error.message}`);
    return null;
  }
}

/**
 * Scrape company website for information
 * @param {string} domain - Company domain
 * @returns {Promise<Object>} - Scraped company data
 */
async function scrapeCompanyWebsite(domain) {
  const startTime = Date.now();
  const normalizedDomain = normalizeDomain(domain);
  
  logger.info(`Scraping company website: ${normalizedDomain}`);

  try {
    // Check robots.txt
    const allowedToScrape = await checkRobotsTxt(normalizedDomain, config.scraping.userAgent);
    
    if (!allowedToScrape) {
      logger.warn(`Blocked by robots.txt: ${normalizedDomain}`);
      return {
        success: false,
        error: 'Blocked by robots.txt',
        domain: normalizedDomain,
      };
    }

    // Define pages to scrape
    const pagesToScrape = [
      { path: '/', type: 'home' },
      { path: '/about', type: 'about' },
      { path: '/about-us', type: 'about' },
      { path: '/company', type: 'about' },
      { path: '/team', type: 'team' },
      { path: '/our-team', type: 'team' },
      { path: '/leadership', type: 'team' },
      { path: '/people', type: 'team' },
      { path: '/contact', type: 'contact' },
      { path: '/contact-us', type: 'contact' },
    ];

    const scrapedPages = {};
    const baseUrl = ensureProtocol(normalizedDomain);

    // Scrape pages
    for (const page of pagesToScrape) {
      const url = `${baseUrl}${page.path}`;
      
      // Skip if we already have a page of this type
      if (scrapedPages[page.type]) continue;

      const result = await scrapePage(url);
      
      if (result) {
        scrapedPages[page.type] = result;
      }

      // Delay between requests
      if (config.antiDetection.randomDelays) {
        await sleep(getRandomDelay());
      } else {
        await sleep(config.scraping.requestDelayMs);
      }
    }

    // Parse home page for general info
    let companyInfo = {};
    if (scrapedPages.home) {
      companyInfo = parseCompanyInfo(scrapedPages.home.html, scrapedPages.home.url);
    }

    // Parse about page if available
    if (scrapedPages.about) {
      const aboutInfo = parseCompanyInfo(scrapedPages.about.html, scrapedPages.about.url);
      // Merge about info (it might have better description)
      if (aboutInfo.description && !companyInfo.description) {
        companyInfo.description = aboutInfo.description;
      }
      if (aboutInfo.contact && Object.keys(aboutInfo.contact).length > 0) {
        companyInfo.contact = { ...companyInfo.contact, ...aboutInfo.contact };
      }
    }

    // Parse team page
    let team = [];
    if (scrapedPages.team) {
      const $team = cheerio.load(scrapedPages.team.html);
      team = parseTeamMembers($team, normalizedDomain);
    }

    // Parse contact page
    if (scrapedPages.contact) {
      const contactInfo = parseCompanyInfo(scrapedPages.contact.html, scrapedPages.contact.url);
      if (contactInfo.contact) {
        companyInfo.contact = { ...companyInfo.contact, ...contactInfo.contact };
      }
    }

    const duration = ((Date.now() - startTime) / 1000).toFixed(2);

    return {
      success: true,
      domain: normalizedDomain,
      data: {
        name: companyInfo.name || null,
        description: companyInfo.description || null,
        contact: companyInfo.contact || {},
        socialMedia: companyInfo.contact?.socialLinks || {},
        team: team.slice(0, 20), // Limit to 20 team members
        technologies: companyInfo.technologies || [],
        pages: companyInfo.pages || {},
      },
      scrapedPages: Object.keys(scrapedPages),
      duration: `${duration}s`,
    };

  } catch (error) {
    logger.error(`Error scraping company website ${normalizedDomain}:`, error);
    return {
      success: false,
      error: error.message,
      domain: normalizedDomain,
    };
  }
}

/**
 * Scrape a website with depth (crawl multiple pages)
 * @param {string} url - Starting URL
 * @param {number} depth - Crawl depth
 * @returns {Promise<Object>} - Scraped data
 */
async function scrapeWebsiteWithDepth(url, depth = 2) {
  const startTime = Date.now();
  const normalizedUrl = ensureProtocol(url);
  
  logger.info(`Scraping website with depth ${depth}: ${normalizedUrl}`);

  try {
    const domain = new URL(normalizedUrl).hostname;
    
    // Check robots.txt
    const allowedToScrape = await checkRobotsTxt(domain, config.scraping.userAgent);
    
    if (!allowedToScrape) {
      return {
        success: false,
        error: 'Blocked by robots.txt',
        url: normalizedUrl,
      };
    }

    // Scrape the main page
    const html = await fetchHtml(normalizedUrl);
    const $ = cheerio.load(html);
    
    // Parse main page
    const mainPageData = parseCompanyInfo(html, normalizedUrl);

    // Extract links for crawling
    const links = [];
    if (depth > 1) {
      $('a[href]').each((i, elem) => {
        if (links.length >= 20) return false; // Limit to 20 links
        
        const href = $(elem).attr('href');
        if (!href) return;

        try {
          let linkUrl;
          if (href.startsWith('http')) {
            linkUrl = href;
          } else if (href.startsWith('/')) {
            linkUrl = new URL(href, normalizedUrl).href;
          } else {
            return;
          }

          // Only same domain
          const linkDomain = new URL(linkUrl).hostname;
          if (linkDomain === domain) {
            links.push(linkUrl);
          }
        } catch (error) {
          // Invalid URL, skip
        }
      });
    }

    const duration = ((Date.now() - startTime) / 1000).toFixed(2);

    return {
      success: true,
      url: normalizedUrl,
      data: mainPageData,
      links: [...new Set(links)].slice(0, 20),
      duration: `${duration}s`,
    };

  } catch (error) {
    logger.error(`Error scraping website ${normalizedUrl}:`, error);
    return {
      success: false,
      error: error.message,
      url: normalizedUrl,
    };
  }
}

module.exports = {
  scrapeCompanyWebsite,
  scrapeWebsiteWithDepth,
  checkRobotsTxt,
  fetchHtml,
};
