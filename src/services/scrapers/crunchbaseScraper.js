const puppeteer = require('puppeteer-extra');
const StealthPlugin = require('puppeteer-extra-plugin-stealth');
const cheerio = require('cheerio');
const axios = require('axios');
const logger = require('../../utils/logger');
const { cleanText, sleep } = require('../../utils/helpers');
const config = require('../../config');

puppeteer.use(StealthPlugin());

/**
 * Scrape Crunchbase company page
 * @param {string} companyName - Company name
 * @returns {Promise<Object>} - Crunchbase data
 */
async function scrapeCrunchbase(companyName) {
  const startTime = Date.now();
  let browser = null;
  
  try {
    // Normalize company name for URL
    const slug = companyName.toLowerCase()
      .replace(/\.(com|io|net|org)$/, '')
      .replace(/[^a-z0-9]+/g, '-');
    
    const crunchbaseUrl = `https://www.crunchbase.com/organization/${slug}`;
    
    logger.info(`Scraping Crunchbase: ${crunchbaseUrl}`);

    // Try simple axios first (faster)
    try {
      const response = await axios.get(crunchbaseUrl, {
        timeout: config.scraping.requestTimeout,
        headers: {
          'User-Agent': config.scraping.userAgent,
          'Accept': 'text/html,application/xhtml+xml',
        },
        validateStatus: (status) => status === 200 || status === 404,
      });

      if (response.status === 404) {
        return {
          success: false,
          error: 'Company not found',
          url: crunchbaseUrl,
        };
      }

      // If we get HTML, try to parse it
      const $ = cheerio.load(response.data);
      
      // Check if page loaded (not blocked by Cloudflare)
      const title = $('title').text();
      if (title.includes('Just a moment') || title.includes('Attention Required')) {
        throw new Error('Cloudflare detected, switching to Puppeteer');
      }

      const data = extractCrunchbaseData($, crunchbaseUrl);
      
      const duration = ((Date.now() - startTime) / 1000).toFixed(2);

      return {
        success: true,
        data,
        duration: `${duration}s`,
      };

    } catch (axiosError) {
      // If axios fails, fall back to Puppeteer
      logger.debug(`Axios failed for Crunchbase, using Puppeteer: ${axiosError.message}`);
    }

    // Launch Puppeteer for JavaScript-rendered content
    browser = await puppeteer.launch({
      headless: config.browser.headless,
      args: [
        '--no-sandbox',
        '--disable-setuid-sandbox',
        '--disable-dev-shm-usage',
        '--disable-accelerated-2d-canvas',
        '--disable-gpu',
      ],
    });

    const page = await browser.newPage();
    
    await page.setViewport({
      width: config.browser.viewport.width,
      height: config.browser.viewport.height,
    });

    await page.setUserAgent(config.scraping.userAgent);

    // Navigate to the page
    await page.goto(crunchbaseUrl, {
      waitUntil: 'networkidle2',
      timeout: config.browser.timeout,
    });

    // Wait for content to load
    await page.waitForSelector('body', { timeout: 10000 });
    await sleep(2000); // Give time for JS to render

    const html = await page.content();
    const $ = cheerio.load(html);

    const data = extractCrunchbaseData($, crunchbaseUrl);

    const duration = ((Date.now() - startTime) / 1000).toFixed(2);

    return {
      success: true,
      data,
      duration: `${duration}s`,
    };

  } catch (error) {
    logger.error(`Error scraping Crunchbase for ${companyName}:`, error);
    return {
      success: false,
      error: error.message,
    };
  } finally {
    if (browser) {
      await browser.close();
    }
  }
}

/**
 * Extract data from Crunchbase HTML
 * @param {Object} $ - Cheerio object
 * @param {string} url - Page URL
 * @returns {Object} - Extracted data
 */
function extractCrunchbaseData($, url) {
  const data = {
    url,
    name: null,
    description: null,
    website: null,
    founded: null,
    employeeCount: null,
    headquarters: null,
    funding: {
      total: null,
      lastRound: null,
      lastRoundDate: null,
      numRounds: null,
      investors: [],
    },
    valuation: null,
    status: null,
    industries: [],
  };

  // Extract company name
  data.name = $('h1').first().text().trim() ||
              $('.profile-name').text().trim();

  // Extract description
  data.description = cleanText($('.description').text()) ||
                     cleanText($('[class*="description"]').first().text()) ||
                     cleanText($('p').first().text());

  // Extract fields from definition lists or card sections
  $('dt, label, .label-text, [class*="field-label"]').each((i, elem) => {
    const label = $(elem).text().trim().toLowerCase();
    let value = $(elem).next().text().trim() ||
                $(elem).parent().find('dd, .field-value, [class*="field-value"]').text().trim();

    if (!value) {
      // Try sibling
      value = $(elem).siblings().text().trim();
    }

    value = cleanText(value);

    if (label.includes('website') && value) {
      data.website = value;
    } else if (label.includes('founded') && value) {
      data.founded = value;
    } else if ((label.includes('employee') || label.includes('team size')) && value) {
      data.employeeCount = value;
    } else if ((label.includes('headquarters') || label.includes('location')) && value) {
      data.headquarters = value;
    } else if (label.includes('total funding') && value) {
      data.funding.total = value;
    } else if (label.includes('last funding') && value) {
      data.funding.lastRound = value;
    } else if (label.includes('valuation') && value) {
      data.valuation = value;
    } else if (label.includes('status') && value) {
      data.status = value;
    } else if (label.includes('industries') && value) {
      data.industries = value.split(',').map(i => i.trim());
    }
  });

  // Try alternative selectors
  if (!data.headquarters) {
    data.headquarters = $('.location').text().trim() ||
                       $('[class*="location"]').first().text().trim();
  }

  if (!data.founded) {
    data.founded = $('.founded-date').text().trim() ||
                   $('[class*="founded"]').first().text().trim();
  }

  // Extract funding rounds (if available)
  $('.funding-round, [class*="funding-round"]').slice(0, 5).each((i, elem) => {
    const round = $(elem).text().trim();
    if (round) {
      data.funding.investors.push(round);
    }
  });

  return data;
}

module.exports = {
  scrapeCrunchbase,
};
