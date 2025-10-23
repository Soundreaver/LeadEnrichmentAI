const puppeteer = require('puppeteer-extra');
const StealthPlugin = require('puppeteer-extra-plugin-stealth');
const cheerio = require('cheerio');
const axios = require('axios');
const logger = require('../../utils/logger');
const { cleanText, sleep } = require('../../utils/helpers');
const config = require('../../config');

puppeteer.use(StealthPlugin());

/**
 * Scrape AngelList/Wellfound company page
 * @param {string} companyName - Company name
 * @returns {Promise<Object>} - AngelList data
 */
async function scrapeAngelList(companyName) {
  const startTime = Date.now();
  let browser = null;
  
  try {
    // Normalize company name for URL
    const slug = companyName.toLowerCase()
      .replace(/\.(com|io|net|org)$/, '')
      .replace(/[^a-z0-9]+/g, '-');
    
    const angellistUrl = `https://wellfound.com/company/${slug}`;
    
    logger.info(`Scraping AngelList: ${angellistUrl}`);

    // Try axios first
    try {
      const response = await axios.get(angellistUrl, {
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
          url: angellistUrl,
        };
      }

      const $ = cheerio.load(response.data);
      
      // Check if we got actual content
      const title = $('title').text();
      if (title.includes('Just a moment') || title.includes('Attention Required')) {
        throw new Error('Anti-bot detected, switching to Puppeteer');
      }

      const data = extractAngelListData($, angellistUrl);
      
      const duration = ((Date.now() - startTime) / 1000).toFixed(2);

      return {
        success: true,
        data,
        duration: `${duration}s`,
      };

    } catch (axiosError) {
      logger.debug(`Axios failed for AngelList, using Puppeteer: ${axiosError.message}`);
    }

    // Use Puppeteer if axios fails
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

    await page.goto(angellistUrl, {
      waitUntil: 'networkidle2',
      timeout: config.browser.timeout,
    });

    await page.waitForSelector('body', { timeout: 10000 });
    await sleep(2000);

    const html = await page.content();
    const $ = cheerio.load(html);

    const data = extractAngelListData($, angellistUrl);

    const duration = ((Date.now() - startTime) / 1000).toFixed(2);

    return {
      success: true,
      data,
      duration: `${duration}s`,
    };

  } catch (error) {
    logger.error(`Error scraping AngelList for ${companyName}:`, error);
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
 * Extract data from AngelList HTML
 * @param {Object} $ - Cheerio object
 * @param {string} url - Page URL
 * @returns {Object} - Extracted data
 */
function extractAngelListData($, url) {
  const data = {
    url,
    name: null,
    description: null,
    website: null,
    size: null,
    stage: null,
    location: null,
    markets: [],
    teamMembers: [],
    fundingStage: null,
  };

  // Extract company name
  data.name = $('h1').first().text().trim() ||
              $('.company-name').text().trim() ||
              $('[class*="startup-header"]').find('h1').text().trim();

  // Extract description
  data.description = cleanText($('.description').text()) ||
                     cleanText($('[class*="description"]').first().text()) ||
                     cleanText($('.content p').first().text());

  // Extract company size
  const sizeText = $('.company-size, [class*="company-size"]').text().trim();
  if (sizeText) {
    data.size = cleanText(sizeText);
  }

  // Extract location
  data.location = $('.location, [class*="location"]').first().text().trim() ||
                  $('[class*="headquarters"]').text().trim();

  // Extract markets/industries
  $('.tag, .market, [class*="market"], [class*="industry"]').each((i, elem) => {
    const market = $(elem).text().trim();
    if (market && market.length < 50) {
      data.markets.push(market);
    }
  });

  data.markets = [...new Set(data.markets)].slice(0, 5);

  // Extract stage
  const stageText = $('.stage, [class*="stage"]').text().trim();
  if (stageText) {
    data.stage = cleanText(stageText);
    data.fundingStage = cleanText(stageText);
  }

  // Extract team members
  $('.team-member, [class*="team-member"]').slice(0, 10).each((i, elem) => {
    const $member = $(elem);
    const name = $member.find('.name, [class*="name"]').text().trim() ||
                 $member.find('h3, h4').text().trim();
    const title = $member.find('.title, [class*="title"], [class*="role"]').text().trim();
    
    if (name) {
      data.teamMembers.push({
        name: cleanText(name),
        title: cleanText(title),
      });
    }
  });

  // Extract website
  $('a[href]').each((i, elem) => {
    const href = $(elem).attr('href');
    const text = $(elem).text().toLowerCase();
    
    if ((text.includes('website') || text.includes('visit')) && 
        href && 
        !href.includes('wellfound.com') && 
        !href.includes('angellist.com') &&
        (href.startsWith('http') || href.startsWith('www'))) {
      data.website = href;
      return false; // break
    }
  });

  return data;
}

module.exports = {
  scrapeAngelList,
};
